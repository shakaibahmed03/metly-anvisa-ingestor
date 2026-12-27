# Data investigation

ANVISA data downloaded on 25 December 2026.

## Investigation at a glance

| Investigation | What I looked at | What I concluded |
|---|---|---|
| 1. Source comparison | File A vs. File B | Use B as the main source and A for therapeutic class names. |
| 2. Row meaning | Rows, presentation IDs and registration numbers | Rows do not always match presentations. Group by registration number. |
| 3. Registration grouping | Missing numbers and repeated registrations | 230,660 rows become 32,996 registrations. |
| 4. Status conflicts | 2,390 registrations with both active and inactive rows | Any active row makes the registration active. Flag mixed groups. |
| 5. Data quality | Unusual numbers, dates and ingredient names | Normalize reliable values, preserve raw values and flag uncertain cases. |
| 6. Field completeness | Filled and missing fields | Measure coverage across all 32,996 registrations. |
| 7. Price file | Registration coverage and presentation details | Useful for future enrichment. |
| 8. Open questions | What the files do not explain | Say so, and do not guess. |

## 1. Source comparison

| What I checked | File A | File B |
|---|---|---|
| Rows | 230,660 | 230,660 |
| Columns | 11 | 45 |
| Product name ending (172870367) | GUAIFENESI | guaifenesina |
| TALCO ALÍVIO registration | 57600510 | 057600510 |
| NOVAPIRID registration | 19101280 | 019101280 |
| Missing registration numbers | Reason unclear | Marked NOTIFICADO |
| Therapeutic class | Readable name | Code |

| Finding | Why it matters |
|---|---|
| B preserves full names and leading zeros. | Keep B as the main source and treat registration numbers as strings. |
| A has readable class names. | Learn a code-to-name lookup from registrations that match across A and B. For example, code `0905011` maps to `NEUROLEPTICOS`. This also supplies NOVAPIRID's class despite its different number in A. |

## 2. Row meaning

| Medicine | Rows | Distinct presentation IDs | Reported presentation count |
|---|---:|---:|---:|
| LOTAR | 12 | 12 | 24 |
| ERITROMAX | 240 | 240 | 240 |
| LORATADINA | 26 | 10 | 10 |
| ENERVIT | 2 | 2 | 10 |

| Finding | Conclusion |
|---|---|
| LOTAR (`105730577`) has 12 rows, each containing the same 12 presentation IDs. Only `ORDEM` (row sequence) changes. | I cannot reliably link each row to one pack. |
| Row and distinct ID counts match for 31,575 registrations (95.7%). | Rows roughly follow presentations. |
| Counts differ for 1,421 registrations (4.3%). | Use `NU_REGISTRO_PRODUTO` as the unique registration key. |

## 3. Registration grouping

| Step | Rows remaining |
|---|---:|
| File B source rows | 230,660 |
| Exclude 21,566 rows without registration numbers | 209,094 |
| Merge 176,098 extra rows under existing registration numbers | **32,996** |

| What I checked | Finding | Conclusion |
|---|---|---|
| Missing registration numbers | All 21,566 marked NOTIFICADO. Example: SUPOSITORIO DE GLICERINA TEUTO. | Exclude and count notified rows. |
| Completely identical rows | 0 in File B across all columns. | Exact duplicates and repeated registration numbers are different. |
| Repeated registration numbers | 27,658 numbers appear more than once. | Merge by registration number. LOTAR contributes one record and 11 extra rows merged. |

## 4. Status conflicts

| Medicine | Active rows | Inactive rows | Output |
|---|---:|---:|---|
| LOTAR | 12 | 0 | Active |
| DESLORATADINA | 11 | 6 | Active, flagged |
| CLIFEMIN | 2 | 4 | Active, flagged |
| LORATADINA | 10 | 16 | Active, flagged |

| Group | Registrations | Output status |
|---|---:|---|
| Active only | 8,016 | Active |
| Mixed | 2,390 | Active, flagged |
| Inactive only | 22,590 | Inactive |
| Total | **32,996** | **10,406 active / 22,590 inactive** |

| Finding | Conclusion |
|---|---|
| Individual presentations can be cancelled separately. | My aggregation rule is any active row means active, even when most rows are inactive. |
| Mixed groups may include inactive packs. | Keep both counts. Verify CLIFEMIN and LORATADINA in Consultas as a follow-up. |

## 5. Data-quality issues

| What I checked | Real example | Finding | How I handled it |
|---|---|---|---|
| Registration number | PERFEITO DIGESTIVO (`125`) | Only 3 digits. | Keep original number and flag. |
| Status vs. expiry | MYCAMINE (`100470661`) | Ativo, expiry `042025`. | Keep active and expiry `2025-04`. |
| Date format | RIFALDIN (`113000175`) | Expiry `07/2021`. | Normalize to `2021-07`. |
| Incomplete date | ASTAFLUORILA (`121170127`) | Expiry `09200`. | Omit date and preserve raw value in `extra`. |
| Impossible date | FOL SANG B 12 (`106030015`) | Approval date `05/10/0990`. Years like this occur on 7 registrations. | Omit date and preserve raw value in `extra`. |
| Suspicious date | NOVALGINA (`113000058`) | `01/01/1901` occurs on 11 registrations. | Treat as suspected placeholder, preserve raw value. |
| Commas in substance names | QDENGA (`126270010`) | One code (`32074`) for `vacina dengue 1, 2, 3 e 4 (atenuada)`. | Keep the whole name as one substance. |
| Substance name/code mismatch | NEUTROFER (`135690626`) | 3 parsed names, 2 codes. | Keep parsed names and flag mismatch. |
| Special characters | PNEUMOVAX™ 23 (`100290022`) | Some Node versions misread `™` in Windows-1252 files. 7 values were affected. | Use a decoder setting that reads them correctly. |
| Documentation vs. file | ANVISA's data dictionary | It says only valid registrations are included. The file has 144,657 `Inativo` rows. | Trust what the file contains. |

## 6. Field completeness

Coverage is measured across 32,996 unique registrations.

| Field | Filled | Missing | Coverage |
|---|---:|---:|---:|
| Authorization date | 32,978 | 18 | 99.9% |
| Expiration date | 32,810 | 186 | 99.4% |
| Therapeutic class | 32,281 | 715 | 97.8% |
| Regulatory category | 31,174 | 1,822 | 94.5% |
| At least one active substance | 29,483 | 3,513 | 89.4% |
| Strength, unit, pharmaceutical form, legal status | 0 | 32,996 | 0% |

| Finding | Conclusion |
|---|---|
| 3,513 registrations have no substance name. | Use an empty array because the field is required. |
| 661 of 715 missing therapeutic classes have combined codes without readable labels. | Leave them unfilled. Avoid guessing their names. |

## 7. Price file investigation

| What I checked | Result |
|---|---|
| All registrations matched | 9,080 of 32,996 (28%) |
| Active registrations matched | 8,321 of 10,406 (80%) |
| LOTAR presentation example | `5,0 MG + 100,0 MG CAP DURA CT STR X 14` |

| Missing field | Where I could get it | What it takes |
|---|---|---|
| Strength | Presentation text (5 and 100) | Parse ingredient amounts and associate with substances. |
| Unit | Presentation text (MG) | Normalize units. |
| Pharmaceutical form | Presentation text (CAP DURA) | Decode abbreviations, e.g. hard capsule. |
| Legal status | Prescription column | Map prescription labels. |

**Conclusion:** Add price data as optional enrichment in the future. Store strength and form per presentation because different packs under the same registration can have different strengths.

## 8. Open questions

| What I don't know | What I did |
|---|---|
| What the presentation codes `DE`, `CA` and `CD` mean. I found no official definition. | Did not use them for status. |
| Why 1,421 registrations have different row and presentation ID counts. | Grouped by registration number, which is not affected. |
| Whether `01/01/1901` is really a placeholder. | Omitted it and kept the raw value. This is my judgement. |
| Whether the website agrees on mixed-status registrations. | Only LOTAR has been checked by hand so far. |
