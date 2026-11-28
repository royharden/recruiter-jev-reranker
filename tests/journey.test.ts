import assert from 'node:assert/strict';
import test from 'node:test';
import { Bm25Index } from '../src/lib/bm25.ts';
import { HEURISTIC_NOT_JEV_LABEL, heuristicRank } from '../src/lib/heuristic.ts';
import { parseQueryMock } from '../src/lib/mockParse.ts';
import { DEFAULT_SETTINGS, DEFAULT_WEIGHTS, rankCandidates } from '../src/lib/ranking.ts';
import type { Candidate, JevAnswer, RetrievalHit, Weights } from '../src/lib/types.ts';

const QUERY = 'Senior full-stack engineer, React + TypeScript + Node + Postgres, remote United States, 5 years, B2B SaaS.';

function candidate(id: string, skills: string[], country: string, remote: Candidate['remote_preference']): Candidate {
  return {
    id,
    slug: id,
    full_name: `Fictional ${id}`,
    initials: id.slice(0, 2).toUpperCase(),
    headline: `${skills[0]} engineer`,
    city: country === 'USA' ? 'Austin' : 'Berlin',
    country,
    utc_offset: country === 'USA' ? -6 : 1,
    remote_preference: remote,
    open_to_relocate: false,
    work_authorization: 'fictional',
    skills,
    experience: [
      { title: 'Engineer', company: 'Northwind Labs', start: '2018-01', end: null, summary: skills.join(' ') },
    ],
    education: 'Fictional Institute',
    summary: `Fictional profile for ${skills.join(', ')}.`,
    email: `${id}@example.com`,
  };
}

function noul(noulValue: number): JevAnswer {
  return { type: 'noul', noul: noulValue };
}

function choice(name: string): JevAnswer {
  return { type: 'choice', choice: name, confidence: 0.95, probabilities: { [name]: 1 } };
}

function hit(person: Candidate, retrievalRank: number, retrievalScore: number): RetrievalHit {
  return { candidate_id: person.id, retrieval_rank: retrievalRank, retrieval_score: retrievalScore, candidate: person };
}

test('mock parse, BM25 shortlist, and rankCandidates run with no network', () => {
  let networkCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (() => {
    networkCalls += 1;
    throw new Error('network forbidden');
  }) as typeof fetch;
  try {
    const spec = parseQueryMock(QUERY);
    assert.ok(spec.must_have.includes('React'));
    assert.ok(spec.must_have.includes('TypeScript'));

    const skillful = candidate('skillful', ['React', 'TypeScript', 'Node.js', 'PostgreSQL'], 'USA', 'remote');
    const local = candidate('local-berlin', ['Python', 'Kubernetes'], 'Germany', 'hybrid');
    local.summary = 'Fictional profile that mentions React TypeScript only in prose, not as a skill hit.';
    const unrelated = candidate('unrelated', ['Accounting'], 'Canada', 'onsite');
    const index = new Bm25Index([skillful, local, unrelated]);
    const found = index.search(`${spec.must_have.join(' ')} ${spec.domain}`, 5);
    assert.ok(found.length > 0);
    assert.equal(found[0].candidate_id, 'skillful');

    const byId = new Map([skillful, local].map((person) => [person.id, person]));
    const shortlist = found
      .filter((row) => byId.has(row.candidate_id))
      .map((row, i) => hit(byId.get(row.candidate_id)!, i + 1, row.score));
    assert.ok(shortlist.length > 0);

    const answersFor = (person: Candidate): Record<string, JevAnswer> => {
      const strongSkills = person.id === 'skillful';
      const answers: Record<string, JevAnswer> = {
        seniority: choice(strongSkills ? 'matches' : 'below'),
        location: choice(person.country === 'Germany' ? 'works_now' : 'mismatch'),
        domain: { type: 'score', score: strongSkills ? 3 : 1, confidence: 0.9, legend: ['0', '1', '2', '3'], probabilities: { [strongSkills ? '3' : '1']: 1 } },
        injection: noul(0.05),
      };
      spec.must_have.forEach((skill, i) => {
        answers[`must_${i}`] = noul(person.skills.includes(skill) ? 0.95 : 0.05);
      });
      return answers;
    };

    const inputs = shortlist.map((row) => ({
      hit: row,
      answers: answersFor(row.candidate),
      model: 'stored-answers',
      usage: { input_tokens: 0 },
      latency_ms: 0,
      cost_usd: 0,
      heuristic: false,
    }));

    const skillsFirst: Weights = { ...DEFAULT_WEIGHTS, skills: 0.7, seniority: 0.1, location: 0.1, domain: 0.1, retrieval_prior: 0 };
    const locationFirst: Weights = { ...DEFAULT_WEIGHTS, skills: 0.1, seniority: 0.1, location: 0.7, domain: 0.1, retrieval_prior: 0 };
    const bySkills = rankCandidates(inputs, spec, skillsFirst, DEFAULT_SETTINGS);
    const byLocation = rankCandidates(inputs, spec, locationFirst, DEFAULT_SETTINGS);
    assert.ok(bySkills.length > 0);
    assert.equal(bySkills[0].heuristic, false);
    assert.notEqual(bySkills[0].model, 'heuristic');
    const orderChanged = bySkills.map((row) => row.candidate.id).join(',') !== byLocation.map((row) => row.candidate.id).join(',');
    const scoresChanged = bySkills.some((row) => {
      const other = byLocation.find((candidateRow) => candidateRow.candidate.id === row.candidate.id);
      return other !== undefined && other.composite !== row.composite;
    });
    assert.ok(orderChanged || scoresChanged);

    const heuristic = heuristicRank(shortlist, spec, DEFAULT_WEIGHTS, DEFAULT_SETTINGS);
    assert.ok(heuristic.length > 0);
    for (const row of heuristic) {
      assert.equal(row.heuristic, true);
      assert.equal(row.model, 'heuristic');
      assert.notEqual(row.model.toLowerCase(), 'jev');
    }
    assert.match(HEURISTIC_NOT_JEV_LABEL, /not Jev/);
    assert.equal(networkCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
