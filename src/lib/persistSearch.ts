import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  JevCandidateResult, LlmMode, RankedCandidate, RankSettings, RetrievalHit, Retriever, RoleSpec, Weights,
} from './types';

export interface PersistSearchInput {
  spec: RoleSpec;
  hits: RetrievalHit[];
  jevResults: (JevCandidateResult & { candidate_id: string })[];
  ranked: RankedCandidate[];
  queryText: string;
  presetKey: string | null;
  cost: number;
  retriever: Retriever;
  k: number;
  llmMode: LlmMode;
  weights: Weights;
  settings: RankSettings;
}

/** Browser write path for searches and search_results. Returns the new search id. */
export async function persistSearchRecord(
  client: SupabaseClient,
  input: PersistSearchInput,
): Promise<string | null> {
  const { data: searchData, error } = await client
    .from('searches')
    .insert({
      query_text: input.queryText,
      preset: input.presetKey,
      role_spec: input.spec,
      retriever: input.retriever,
      k: input.k,
      llm_mode: input.llmMode,
      weights: input.weights,
      settings: input.settings as unknown as Record<string, unknown>,
      jev_cost_usd: input.cost,
    })
    .select('id')
    .maybeSingle();
  if (error || !searchData) return null;
  const searchId = (searchData as { id: string }).id;
  const byId = new Map(input.ranked.map((r) => [r.candidate.id, r]));
  const rows = input.hits.map((h) => {
    const jev = input.jevResults.find((j) => j.candidate_id === h.candidate_id);
    const r = byId.get(h.candidate_id);
    return {
      search_id: searchId,
      candidate_id: h.candidate_id,
      retrieval_rank: h.retrieval_rank,
      retrieval_score: h.retrieval_score,
      jev_request: jev?.jev_request ?? null,
      jev_response: jev ? { answers: jev.answers } : null,
      model: r?.model ?? null,
      latency_ms: r?.latency_ms ?? null,
      input_tokens: r?.usage?.input_tokens ?? null,
      cost_usd: r?.cost_usd ?? null,
      subscores: r?.subscores ?? null,
      composite: r?.composite ?? null,
      final_rank: r?.final_rank ?? null,
      flags: r?.flags ?? null,
    };
  });
  if (rows.length) {
    const { error: resultsError } = await client.from('search_results').insert(rows);
    if (resultsError) return null;
  }
  return searchId;
}
