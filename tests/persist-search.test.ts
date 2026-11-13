import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { persistSearchRecord } from '../src/lib/persistSearch.ts';
import { DEFAULT_SETTINGS, DEFAULT_WEIGHTS } from '../src/lib/ranking.ts';
import type { RankedCandidate, RetrievalHit, RoleSpec } from '../src/lib/types.ts';

const QUERY = 'Fictional staff platform engineer, React and TypeScript, Lisbon onsite.';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for the real-store persistence test`);
  return value;
}

test('persistSearchRecord is readable from a new process after store restart', async () => {
  const url = requireEnv('SUPABASE_URL');
  const key = requireEnv('SUPABASE_ANON_KEY');
  const writer = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const existing = await writer.from('candidates').select('id, slug').eq('slug', 'mateo-alvarez').maybeSingle();
  assert.equal(existing.error, null);
  assert.ok(existing.data?.id);

  const spec: RoleSpec = {
    title: 'Staff Engineer',
    must_have: ['React', 'TypeScript'],
    nice_to_have: [],
    seniority: 'staff',
    seniority_description: 'owns systems',
    min_years: 8,
    location: { text: 'Lisbon onsite', accepted_countries: ['Portugal'], remote: 'onsite', overlap_window: null },
    domain: 'B2B SaaS',
  };
  const hit: RetrievalHit = {
    candidate_id: existing.data.id,
    retrieval_rank: 1,
    retrieval_score: 3.5,
    candidate: {
      id: existing.data.id,
      slug: 'mateo-alvarez',
      full_name: 'Mateo Alvarez',
      initials: 'MA',
      headline: 'Staff engineer',
      city: 'Lisbon',
      country: 'Portugal',
      utc_offset: 0,
      remote_preference: 'onsite',
      open_to_relocate: false,
      work_authorization: 'EU citizen',
      skills: ['React', 'TypeScript'],
      experience: [],
      education: '',
      summary: 'Fictional seed row.',
      email: 'mateo.alvarez@example.com',
    },
  };
  const ranked: RankedCandidate[] = [{
    candidate: hit.candidate,
    retrieval_rank: 1,
    retrieval_score: 3.5,
    answers: {},
    model: 'stored-answers',
    usage: { input_tokens: 0 },
    latency_ms: 0,
    cost_usd: 0,
    subscores: { skills: 0.9, seniority: 0.8, location: 1, domain: 0.5, total_years: 8 },
    composite: 88.2,
    final_rank: 1,
    rank_delta: 0,
    flags: { gate_skills: [], timezone: false, uncertain: [], flagged: false },
    heuristic: false,
  }];

  const searchId = await persistSearchRecord(writer, {
    spec,
    hits: [hit],
    jevResults: [],
    ranked,
    queryText: QUERY,
    presetKey: null,
    cost: 0,
    retriever: 'bm25',
    k: 10,
    llmMode: 'mock',
    weights: DEFAULT_WEIGHTS,
    settings: DEFAULT_SETTINGS,
  });
  assert.ok(searchId);

  const composeFile = process.env.RECRUITER_COMPOSE_FILE;
  if (composeFile) {
    const restarted = await run('docker', ['compose', '-f', composeFile, 'restart', 'db', 'api']);
    assert.equal(restarted, 0);
    await waitForApi(url, key);
  }

  const child = spawn(process.execPath, ['--import', 'tsx', 'tests/read-search-client.ts', searchId], {
    cwd: process.cwd(),
    env: { ...process.env, SUPABASE_URL: url, SUPABASE_ANON_KEY: key },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  const [code] = await once(child, 'exit') as [number];
  assert.equal(code, 0, stderr);
  const body = JSON.parse(stdout) as { query_text: string; ranks: { final_rank: number; retrieval_rank: number }[] };
  assert.equal(body.query_text, QUERY);
  assert.equal(body.ranks.length, 1);
  assert.equal(body.ranks[0].final_rank, 1);
  assert.equal(body.ranks[0].retrieval_rank, 1);
});

async function run(command: string, args: string[]): Promise<number> {
  const child = spawn(command, args, { stdio: 'inherit' });
  const [code] = await once(child, 'exit') as [number];
  return code ?? 1;
}

async function waitForApi(url: string, key: string): Promise<void> {
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  let last = 'not ready';
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const probe = await client.from('candidates').select('id').limit(1);
    if (!probe.error) return;
    last = probe.error.message;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(last);
}
