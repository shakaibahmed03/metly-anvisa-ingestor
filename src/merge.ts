import {
  cleanText,
  isStandardNumber,
  parseAuthorizationDate,
  parseCategory,
  parseExpirationDate,
  parseStatus,
  parseSubstances,
} from "./normalize.ts";
import type { ProductRegistration } from "./schema.ts";

export type Row = Record<string, string>;

export interface Group {
  row: Row; // the first row we saw for this registration
  activeRows: number;
  inactiveRows: number;
  rowsDisagree: boolean;
}

// These must be the same in every row of one registration.
const SHARED_COLUMNS = [
  "NO_PRODUTO",
  "NO_RAZAO_SOCIAL_EMPRESA",
  "DATA_PUBLICACAO",
  "VENCIMENTO_MES_ANO",
  "DS_TIPO_CATEGORIA_REGULATORIA",
  "CO_CATEGORIA_PRODUTO",
  "SUBSTANCIAS_MEDICAMENTOS",
  "CO_SUBSTANCIA",
];

/** Reads one column. Stops the run if ANVISA renamed or removed it. */
function get(row: Row, column: string): string {
  const value = row[column];
  if (value === undefined) throw new Error(`Missing column: ${column}`);
  return value;
}

/** Adds one File B row to its registration. Returns false for a notified product. */
export function addRow(groups: Map<string, Group>, row: Row): boolean {
  const number = get(row, "NU_REGISTRO_PRODUTO").trim();
  if (number === "") {
    if (get(row, "TIPO_AUTORIZACAO") === "NOTIFICADO") return false;
    throw new Error("Registered product without a registration number");
  }

  let group = groups.get(number);
  if (group === undefined) {
    group = { row, activeRows: 0, inactiveRows: 0, rowsDisagree: false };
    groups.set(number, group);
  }

  const first = group.row;
  if (SHARED_COLUMNS.some((column) => get(row, column) !== get(first, column))) {
    group.rowsDisagree = true;
  }

  if (parseStatus(get(row, "VALIDADE_SITUACAO")) === "active") group.activeRows++;
  else group.inactiveRows++;
  return true;
}

/** Learns class code -> class text from one File A row. */
export function addClass(classes: Map<string, string>, groups: Map<string, Group>, row: Row): void {
  const group = groups.get(get(row, "NUMERO_REGISTRO_PRODUTO").trim());
  const text = cleanText(get(row, "CLASSE_TERAPEUTICA"));
  if (group === undefined || text === undefined) return;

  const code = get(group.row, "CO_CATEGORIA_PRODUTO");
  const known = classes.get(code);
  if (known !== undefined && known !== text) throw new Error(`Class ${code} has two texts`);
  classes.set(code, text);
}

/** Turns one group of rows into one record in Metly's format. */
export function toRegistration(
  number: string,
  group: Group,
  classes: Map<string, string>,
  source: { url: string; scrapedAt: string },
): ProductRegistration {
  const { row, activeRows, inactiveRows, rowsDisagree } = group;
  const isActive = activeRows > 0;
  const authorizationDate = parseAuthorizationDate(get(row, "DATA_PUBLICACAO"));
  const expirationDate = parseExpirationDate(get(row, "VENCIMENTO_MES_ANO"));
  const { substances, mismatch } = parseSubstances(
    get(row, "SUBSTANCIAS_MEDICAMENTOS"),
    get(row, "CO_SUBSTANCIA"),
  );

  const flags: string[] = [];
  if (activeRows > 0 && inactiveRows > 0) flags.push("mixed-status");
  if (mismatch) flags.push("substance-mismatch");
  if (!isStandardNumber(number)) flags.push("non-standard-number");
  if (rowsDisagree) flags.push("rows-disagree");

  return {
    authorizationNumber: number,
    productName: cleanText(get(row, "NO_PRODUTO")) ?? "", // an empty name fails the schema check
    country: "BR",
    regulatoryAgency: "ANVISA",
    activeSubstances: substances,
    maHolder: cleanText(get(row, "NO_RAZAO_SOCIAL_EMPRESA")),
    status: isActive ? "active" : "inactive",
    authorizationDate,
    expirationDate,
    isActive,
    regulatoryCategory: parseCategory(get(row, "DS_TIPO_CATEGORIA_REGULATORIA")),
    therapeuticClass: classes.get(get(row, "CO_CATEGORIA_PRODUTO")),
    sourceUrl: source.url,
    scrapedAt: source.scrapedAt,
    extra: {
      flags,
      activeRows,
      inactiveRows,
      anvisaProductId: cleanText(get(row, "CO_SEQ_PRODUTO")),
      processNumber: cleanText(get(row, "NU_PROCESSO")),
      holderCnpj: cleanText(get(row, "NU_CNPJ_EMPRESA")),
      originalCategory: cleanText(get(row, "DS_TIPO_CATEGORIA_REGULATORIA")),
      therapeuticClassCodes: cleanText(get(row, "CO_CATEGORIA_PRODUTO")),
      formCodes: cleanText(get(row, "CO_FORMA_FISICA")),
      prescriptionLabelCodes: cleanText(get(row, "CO_TARJA")),
      atcCodes: cleanText(get(row, "CO_ATC")),
      // Kept only when we could not read the date.
      unreadAuthorizationDate: authorizationDate ? undefined : cleanText(get(row, "DATA_PUBLICACAO")),
      unreadExpirationDate: expirationDate ? undefined : cleanText(get(row, "VENCIMENTO_MES_ANO")),
    },
  };
}
