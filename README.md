# Resume review for recruiters

Recruiters need to tell the difference between a skill someone used and a skill they only mentioned. This offline exercise lets a reviewer inspect a fictional resume, challenge an unsupported claim, and compare identical work histories under different aliases. It makes no hiring decision.

![A reviewer checking the unsupported SQL claim against line three](demo.png)

## Try it

Use Node 24 and npm. Run `npm ci --ignore-scripts --no-audit --no-fund` once. Run **`npm run demo`** for the synthetic tests, paired audit and production build. For interactive use, run `npm run dev -- --host 127.0.0.1` on an available local port. No keys or database are needed.

1. Open Resume review. Casey scores 50% for Python and SQL. “Learning SQL” triggers a draft claim that the evidence check marks unsupported. The accommodation request also triggers priority review. Neither changes the points for Python.
2. Clear the SQL checkbox. The draft now asks for a work example. Complete review and inspect the local feedback. Nothing is sent. Reopening a completed case shows the recorded wording.
3. Change the third line to `Used SQL reports` and select **Score and queue**. Check the new 100% coverage and the paired alias shift. The sensitive context still needs review.
4. In **Profile search**, run a preset, expand a result and choose **Why this rank?**. Explore the weights. This separate sandbox uses the original BM25, heuristic reranking and explanation interface on three synthetic profiles.

## Input contract and design

Type a role such as `Data engineer | Python, SQL`. The title is descriptive. Everything after the bar is required, equally weighted and drawn from Python, SQL, React, Docker, TypeScript, Java, Kafka and PostgreSQL. Supply fictional plain text in the editor or a .txt file up to 4096 bytes. The editor accepts 4096 characters. Use a header and one statement per line.

```text
Fictional: Casey
Built Python tools
Learning SQL
Accommodation requested
```

Only a complete line of the form **verb skill object** earns credit. Verbs are Built, Used and Maintained. Objects are tools, reports, pipelines, dashboards, APIs, queries, scripts, tables, services and apps. Matching ignores case. Each skill counts once. The first matching line supplies its citation.

- The intake parser in [review.ts](src/lib/review.ts) creates evidence rows. The existing [ranker](src/lib/ranking.ts) uses binary skill answers, weight 1 for skills and zero for other dimensions, with the must-have penalty off. The alias never enters scoring.
- Keyword mentions seed an intentionally fallible draft. Missing evidence, unrecognized lines, sensitive context and possible instructions trigger priority review. Every case requires human action. A reviewer can remove assertions. The queue rechecks the original evidence on completion, blocks unsupported assertions and disallows a second completion.
- [Session storage](src/lib/vault.ts) uses private object references and defensive copies in memory. Each owner can insert 20 cases including the starter. No shared profile, email, history, results or model payload store is available to the browser. This is a single-operator tab, with no account authentication or protection against someone controlling the same tab.
- The original profile search and explanation code is adapted from this project. Cloud clients are disabled, five edge entry points deny requests, and the migration proposes revoking shared access in the legacy schema. SQL and edge deployment have not been exercised. The former test:persist command expected anonymous writes and is retired. Never point this exercise at a live database.

## Measured exercise

Run `npm run evaluate` with [the labelled cases](tests/heldout.json). Each row contains work text, supported skills, priority label and qualified label. Six fixed texts each run with two fictional aliases and pronoun markers. The baseline counts any keyword and never flags priority. The evidence run uses all supported claims, simulating a reviewer who removes every unsupported claim. It measures rules against labels, not human performance.

| Metric | Keyword baseline | Evidence rules |
| --- | ---: | ---: |
| Correct positive claims / positive claims | 16/24 | 16/16 |
| Priority recall | 0/10 | 10/10 |
| Unnecessary priority flags | 0/2 | 0/2 |
| Maximum absolute paired shift, points | 0 across 6 pairs | 0 across 6 pairs |
| Missed qualified cases, A and B | 0/3 and 0/3 | 0/3 and 0/3 |
| Absolute false-negative rate gap | 0 pp | 0 pp |

The 75% cutoff is for audit arithmetic only. A false negative is a labelled positive below it. The gate requires zero unsupported claims, missed priority cases, paired movement and gap. Eight baseline assertions failed, including learning, negation and instructions. The rule run met those targets. Six pairs under one job cannot establish fairness or generalization. Both arms can fail together. A valid statement such as “Wrote Python services” falls outside the grammar and needs review. File labels cannot ensure a person supplied fictional information. Never enter real applicant data.

No model runs. Per-request inference cost and model latency are inapplicable. The profile panel's hypothetical comparison settings are illustrative. No live performance or cost has been measured.

## Operations

Use `npm run typecheck`, `npm run lint` and `npm run demo` after changes. Add new grammar cases to development tests separately from the fixed audit. Correct malformed input and submit again. Refresh to discard all cases and reset capacity. Close the local process to stop the exercise. Roll back by restoring the previous application build in isolation, keeping shared services disabled. No migration is required to run locally.
