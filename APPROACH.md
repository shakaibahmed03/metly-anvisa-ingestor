# Brazil’s medicine register

I grouped **230,660 source rows into 32,996 registrations** using ANVISA’s files from 25 December 2026.

## Why I chose these sources

| Source | What I used it for |
|---|---|
| [File B · Consultation export](https://dados.anvisa.gov.br/dados/CONSULTAS/PRODUTOS/TA_CONSULTA_MEDICAMENTOS.CSV) | Main register. It preserves longer names, separates notifications and includes dates and status. |
| [File A · Open data](https://dados.anvisa.gov.br/dados/DADOS_ABERTOS_MEDICAMENTOS.csv) | Therapeutic class names only. I matched B’s codes to A’s labels. |
| [Consultas](https://consultas.anvisa.gov.br/#/medicamentos/) | I checked LOTAR by hand. Two bulk downloads covered the full register. |
| Price and restrictions files | Prices covered 28% of registrations. The restrictions file lacked a registration number for matching. |

For registration `172870367`, File A cuts the last word of the product name to `GUAIFENESI`. File B gives the full word, `guaifenesina`.

### Can I use this data?

| What I checked | What I found |
|---|---|
| Permission | Decree 8.777/2016 allows free use of federal open data. I couldn't confirm the exact licence on dados.gov.br. |
| `robots.txt` | The open data site has none. I download one file at a time and reuse saved copies. |
| Consultas website | It loads a bot check (Cloudflare Turnstile), so I didn't automate it. |

## What counts as one registration?

Rows roughly follow presentations (strengths or pack sizes). Counts matched distinct presentation IDs in 95.7% of registrations. LOTAR’s 12 rows each list all 12 IDs, so I couldn’t link one row to one pack.

I grouped by the official registration number, `NU_REGISTRO_PRODUTO`, keeping it as text to preserve leading zeros. File B had **zero identical rows** across all 45 columns, yet 27,658 registration numbers appeared more than once.

| File B | Rows |
|---|---:|
| Starting count | 230,660 |
| Notifications excluded | −21,566 |
| Additional rows merged under existing numbers | −176,098 |
| **Unique registrations written** | **32,996** |

## Three cases that changed how I handled the data

| What I found | How I handled it |
|---|---|
| **CLIFEMIN** · `118600007` had 2 active and 4 inactive rows. | ANVISA allows [individual presentations to be cancelled](https://www.gov.br/pt-br/servicos/cancelar-registro-de-medicamentos). My rule counts a registration as active if any row is active. I flagged all 2,390 mixed groups and kept both counts. |
| **SUPOSITORIO DE GLICERINA TEUTO** had a blank number and the label `NOTIFICADO`. | All 21,566 rows without a number shared that label. I excluded and counted them separately. |
| **QDENGA** · `126270010` listed `vacina dengue 1, 2, 3 e 4 (atenuada)` under one code. | I kept the name whole. With multiple codes, I split on comma and space. I flagged 50 records where the counts still differed. |

My status rule produced **10,406 active and 22,590 inactive** registrations. I used `inactive` only when every row said `Inativo`. I would check mixed cases in Consultas next.

## How complete was the output?

| Field | Filled |
|---|---:|
| Number, name, country, agency, holder, status, `isActive`, `sourceUrl`, `scrapedAt`, `extra` | 100% each |
| Authorization date, using B’s publication date | 99.9% |
| Expiration date | 99.4% |
| Therapeutic class | 97.8% |
| Regulatory category | 94.5% |
| Active substances with at least one entry | 89.4% |
| Name within each ingredient entry | 100% |
| Strength, unit, pharmaceutical form and legal status | 0% each |

## Bonus: where to get the missing fields

The price file covers 80% of active registrations and could supply prescription labels. I would decode strength, unit and form separately for each pack because strengths can vary within a registration.

## Bonus: the Zilbrysq bug

The problem is that the code skips every row after finding the first matching registration number (`EU/1/23/1764`).

I would keep one record per registration and store all its presentations in an array instead of skipping them. This preserves different strengths and dosage forms while avoiding duplicate registrations.
