# ANVISA medicine register

This TypeScript program turns Brazil’s public medicine register into one JSON line per registration. For example, LOTAR appears 12 times in the source and once in the output.

**25 December 2026** · 32,996 registrations · 10,406 active · 22,590 inactive

## Run it

Use **Node.js 24** and npm. From the project root, run

```bash
npm ci
npm run ingest
```

The first run downloads any missing files into `data/`. It requests [File B](https://dados.anvisa.gov.br/dados/CONSULTAS/PRODUTOS/TA_CONSULTA_MEDICAMENTOS.CSV) first, then [File A](https://dados.anvisa.gov.br/dados/DADOS_ABERTOS_MEDICAMENTOS.csv). Later runs reuse the saved copies.

| To do this | Run |
|---|---|
| Download fresh data and rebuild | `npm run ingest -- --refresh` |
| Run the 13 cleaning and grouping tests | `npm test` |
| Check TypeScript types | `npx tsc` |
| Count output lines on macOS or Linux | `wc -l output/registrations.jsonl` |

A refresh may change the numbers. Keep the original CSVs if you want to reproduce a particular run.

## Open the results

| File | What to check |
|---|---|
| `output/registrations.jsonl` | Search for `105730577`. LOTAR should appear once. |
| `output/quality-report.json` | Check the source dates, totals, warnings and percentage filled for each field. |

## Walk through the code

Start in `src/ingest.ts`. Follow these four steps in order.

| Step | Where to look | What happens |
|---|---|---|
| 1. Read | `download.ts` and `ingest.ts` | Get both CSVs and read their rows. |
| 2. Group | `merge.ts` | Count notifications separately. Group the rest by registration number and look up class names. |
| 3. Clean | `normalize.ts` | Convert dates, translate categories and separate ingredient names. |
| 4. Save | `schema.ts` and `ingest.ts` | Check each record with Zod, then write the two output files. |

## Why is CLIFEMIN marked active?

Search for `118600007` in the output. In `extra`, you’ll see two active rows, four inactive rows and the flag `mixed-status`. The program treats any active row as enough to mark the registration active. The flag tells you where that decision mattered.

## Documentation

- [Approach](APPROACH.md) — why I chose the sources and how I counted registrations.
- [Data investigation](DATA_INVESTIGATION.md) — examples from the CSVs and the quality report.
- [Engineering decisions](ENGINEERING_DECISIONS.md) — the 21 rules, with examples and reasons.

## AI use

I used AI toold to explore the CSVs, and draft tests, and edit the documentation. I chose the rules and ran the project locally.
