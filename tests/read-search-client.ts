import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
const searchId = process.argv[2];
if (!url || !key || !searchId) {
  console.error('missing SUPABASE_URL, SUPABASE_ANON_KEY, or search id');
  process.exit(2);
}

const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const search = await client.from('searches').select('id, query_text').eq('id', searchId).maybeSingle();
const results = await client.from('search_results').select('final_rank, retrieval_rank, candidate_id').eq('search_id', searchId);
if (search.error || results.error || !search.data) {
  console.error(JSON.stringify({ search: search.error, results: results.error }));
  process.exit(1);
}
const ranks = (results.data ?? [])
  .map((row) => ({ candidate_id: row.candidate_id as string, final_rank: row.final_rank as number, retrieval_rank: row.retrieval_rank as number }))
  .sort((a, b) => a.final_rank - b.final_rank);
console.log(JSON.stringify({ query_text: search.data.query_text, ranks }));
