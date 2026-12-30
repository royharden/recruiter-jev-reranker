-- Offline edition. No browser principal may access legacy shared records.
begin;
do $$
declare t text;
begin
  foreach t in array array['candidates','jobs','relevance_labels','searches','search_results','usage_counters'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('create policy offline_only on public.%I as restrictive for all to anon, authenticated using (false) with check (false)', t);
  end loop;
end $$;
revoke insert (query_text, preset, role_spec, retriever, k, llm_mode, weights, settings, jev_cost_usd)
  on public.searches from public, anon, authenticated;
revoke insert (search_id, candidate_id, retrieval_rank, retrieval_score, jev_request, jev_response,
              model, latency_ms, input_tokens, cost_usd, subscores, composite, final_rank, flags)
  on public.search_results from public, anon, authenticated;
commit;
