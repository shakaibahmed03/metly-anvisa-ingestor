import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
import { getFile } from "./download.ts";
import { addClass, addRow, toRegistration, type Group, type Row } from "./merge.ts";
import { registrationSchema, type ProductRegistration } from "./schema.ts";

// File B: the main source. File A: only gives the therapeutic class names.
const FILE_B = {
  url: "https://dados.anvisa.gov.br/dados/CONSULTAS/PRODUTOS/TA_CONSULTA_MEDICAMENTOS.CSV",
  path: "data/TA_CONSULTA_MEDICAMENTOS.CSV",
};
const FILE_A = {
  url: "https://dados.anvisa.gov.br/dados/DADOS_ABERTOS_MEDICAMENTOS.csv",
  path: "data/DADOS_ABERTOS_MEDICAMENTOS.csv",
};
const OUTPUT = "output/registrations.jsonl";
const REPORT = "output/quality-report.json";

/** Reads a CSV and gives each row to onRow. Returns the number of rows. */
async function readRows(path: string, onRow: (row: Row) => void): Promise<number> {
  // Without "stream", some Node versions read a few characters wrongly, like the ™ in PNEUMOVAX™ 23.
  const text = new TextDecoder("windows-1252").decode(await readFile(path), { stream: true });
  let count = 0;
  parse(text, {
    delimiter: ";",
    columns: true,
    relax_quotes: true, // some names contain quotes, like OMCILON A "M"
    on_record: (row: Row) => {
      count++;
      onRow(row);
      return null; // we already used the row, so do not keep it in memory
    },
  });
  return count;
}

/** Stops the run if a record does not match Metly's format. */
function check(record: ProductRegistration): void {
  const result = registrationSchema.safeParse(record);
  if (result.success) return;
  const problems = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  throw new Error(`Registration ${record.authorizationNumber} is not valid. ${problems.join("; ")}`);
}

/** Counts how many records have each value. */
function countBy(values: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}

/** Counts how many records have a value in each field of the schema. */
function countFilled(records: ProductRegistration[]) {
  const fields = Object.keys(registrationSchema.shape) as (keyof ProductRegistration)[];
  return Object.fromEntries(
    fields.map((field) => {
      const filled = records.filter((record) => {
        const value = record[field];
        return Array.isArray(value) ? value.length > 0 : value !== undefined;
      }).length;
      return [field, { filled, percent: Number(((filled / records.length) * 100).toFixed(1)) }];
    }),
  );
}

/** Writes under a temporary name first, so a failed run never leaves half a file. */
async function save(path: string, content: string): Promise<void> {
  await writeFile(`${path}.part`, content);
  await rename(`${path}.part`, path);
}

// 1. Get the files, one at a time.
const refresh = process.argv.includes("--refresh");
const downloadedB = await getFile(FILE_B.url, FILE_B.path, refresh);
const downloadedA = await getFile(FILE_A.url, FILE_A.path, refresh);

// 2. Group File B's rows by registration, then learn the class names from File A.
const groups = new Map<string, Group>();
const classes = new Map<string, string>();
let notifiedRows = 0;
const rowsB = await readRows(FILE_B.path, (row) => {
  if (!addRow(groups, row)) notifiedRows++;
});
const rowsA = await readRows(FILE_A.path, (row) => addClass(classes, groups, row));
if (groups.size === 0) throw new Error("No registrations found, so nothing was saved");

// 3. Build and check every record.
const source = { url: FILE_B.url, scrapedAt: downloadedB.toISOString() };
const records: ProductRegistration[] = [];
const flags: string[] = [];
let repeatedRegistrations = 0;
for (const [number, group] of groups) {
  const record = toRegistration(number, group, classes, source);
  check(record);
  records.push(record);
  flags.push(...(record.extra?.flags as string[]));
  if (group.activeRows + group.inactiveRows > 1) repeatedRegistrations++;
}

// 4. Save the records and the numbers.
const report = {
  sources: [
    { ...FILE_B, downloadedAt: downloadedB.toISOString(), rows: rowsB },
    { ...FILE_A, downloadedAt: downloadedA.toISOString(), rows: rowsA },
  ],
  notifiedRowsLeftOut: notifiedRows,
  registrations: records.length,
  registrationsWithSeveralRows: repeatedRegistrations,
  repeatedRowsMerged: rowsB - notifiedRows - records.length,
  status: countBy(records.map((record) => record.status)),
  flags: countBy(flags),
  fields: countFilled(records),
};
await mkdir("output", { recursive: true });
await save(OUTPUT, records.map((record) => JSON.stringify(record) + "\n").join(""));
await save(REPORT, JSON.stringify(report, null, 2) + "\n");
console.log(`Saved ${records.length} registrations to ${OUTPUT}`);
console.log(`Saved the numbers to ${REPORT}`);
