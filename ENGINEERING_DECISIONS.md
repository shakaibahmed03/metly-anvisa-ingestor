# Engineering decisions

## 1. Get and read the data

| # | Decision | Example | Why |
|---|---|---|---|
| 1 | Use File B as the main source and File A for therapeutic class names. | A cuts `guaifenesina` to `GUAIFENESI`. | B has the full text, dates and status. |
| 2 | Download one file at a time. Reuse saved files unless `--refresh` is used. | File B, then File A. | Avoid unnecessary requests to ANVISA's server. |
| 3 | Read as Windows-1252 and use a CSV parser with `relax_quotes`. | `Genérico`, `OMCILON A "M"` | Preserve accented characters, handle misplaced quotes and read multiline fields correctly. |
| 4 | Keep registration numbers as text. | `057600510` | Converting to a number would remove the leading zero. |

## 2. Filter and group

| # | Decision | Example | Why |
|---|---|---|---|
| 5 | Exclude and count notified products without registration numbers. | SUPOSITORIO DE GLICERINA TEUTO has no number. | There is no registration number to use as a unique key. |
| 6 | Create one record per `NU_REGISTRO_PRODUTO`. | 12 LOTAR rows → 1 record | Metly requires unique registrations. |
| 7 | Keep unusual registration numbers and flag them. | PERFEITO DIGESTIVO (`125`) | Changing the number would change the published identifier. |
| 8 | Get therapeutic class names using class codes. | `0905011` → `NEUROLEPTICOS` | Reuse class names across products with the same code and avoid duplicate rows from a direct join. |

## 3. Status

| # | Decision | Example | Why |
|---|---|---|---|
| 9 | Any active row → `active`. All rows inactive → `inactive`. Flag mixed groups. | DESLORATADINA has 11 active and 6 inactive rows → `active`. | Individual presentations can be cancelled separately. |
| 10 | Trust ANVISA's reported status over the expiry date. | MYCAMINE is `Ativo` with expiry `042025`. | A past expiry date alone does not establish the registration's status. |
| 11 | Output only `active` or `inactive`. | `Inativo` → `inactive` | ANVISA's status label does not specify expiry, withdrawal or suspension. |

## 4. Clean the fields

| # | Decision | Example | Why |
|---|---|---|---|
| 12 | Convert dates to ISO format (year first). | `072028` → `2028-07` | Match Metly's format and preserve the precision of the original date. |
| 13 | Omit invalid or suspicious dates and preserve the original in `extra`. | `09200`, `05/10/0990`, `01/01/1901` | Fixing malformed dates or assuming the meaning of a suspected placeholder would require guessing. |
| 14 | Keep single-code substance names whole. Otherwise split on comma and space. | QDENGA stays one substance. | A substance name can contain commas. |
| 15 | Flag mismatches between substance names and codes. | NEUTROFER has 3 names and 2 codes. | The correct split is uncertain. |
| 16 | Use an empty list if no substance name is provided. | `activeSubstances: []` | The schema requires a list. |
| 17 | Translate regulatory categories and preserve the original. | `Genérico` → `Generic` | Match Metly's format while keeping the source value. |
| 18 | Omit strength, unit, pharmaceutical form and `legalStatus`. | Form code `956` stays in `extra`. | Reliable values are missing or available only as codes. Strength can vary by presentation. |

## 5. Check and save

| # | Decision | Example | Why |
|---|---|---|---|
| 19 | Validate every record using Zod. | `status: "hello"` fails validation. | Prevent invalid records from being saved. The run stops and names the registration. |
| 20 | Keep useful raw details and flags in `extra`. | Active and inactive row counts, invalid dates, shared-field conflicts. | Make the original data and aggregation decisions easy to check. |
| 21 | Write the registrations and quality report as separate files. | `registrations.jsonl` contains 32,996 records in the 25 December 2026 run. `quality-report.json` contains the counts. | Make the output and data quality results easy to review. |
