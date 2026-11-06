# Recruiter phase B handoff

Logical project `bolt-recruiter-jev-reranker`. This inner repository is the product source. The private wrapper is `C:\Users\Roy Harden\OneDrive\PJ-OD\Bolt.New\recruiter-jev-reranker`. Chat exports belong there, not in this repository.

Service work `recruiter-jev-reranker-phase-b-001` depends on accepted activation `recruiter-jev-reranker-activation-001` at `dc07e881a776a0562049409fbe49a223d4cb3fb5`. That acceptance is the local activation slice only. Builder `paired-grok-20261106-gdl42-recruiter-01`. Reviewer `paired-grok-20261106-grv22-recruiter-01`. Integrator acceptance of this phase B commit is separate.

The carried behavior check is `npm run lint`. There is no `test` script. `src/components/Toasts.tsx` still has the `react-refresh/only-export-components` warning. `rrf` still scores with `1 / (60 + i + 1)` and does not use its `k` argument. `RankSettings` remains unused in `heuristicRank` and both `computeFlags` copies.

Not in this slice: push, eval, held-out, live or paid model calls, Deno deploy, Supabase, browser gold, a dev server, and `bolt-agent-arena`. No hook is installed in this public tree. Exact-session autosave is the `AGENTS.md` boot policy, with `--format both` and the wrapper destination above.
