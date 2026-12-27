import assert from "node:assert/strict";
import { test } from "node:test";
import { addRow, toRegistration, type Group, type Row } from "../src/merge.ts";
import { registrationSchema } from "../src/schema.ts";

/** A small File B row. Each test changes only what it needs. */
function makeRow(changes: Row = {}): Row {
  return {
    NU_REGISTRO_PRODUTO: "102351426",
    TIPO_AUTORIZACAO: "REGISTRADO",
    NO_PRODUTO: "DESLORATADINA",
    NO_RAZAO_SOCIAL_EMPRESA: "EMS S/A",
    VALIDADE_SITUACAO: "Ativo",
    DATA_PUBLICACAO: "14/01/2019",
    VENCIMENTO_MES_ANO: "072028",
    DS_TIPO_CATEGORIA_REGULATORIA: "Genérico",
    CO_CATEGORIA_PRODUTO: "",
    SUBSTANCIAS_MEDICAMENTOS: "desloratadina",
    CO_SUBSTANCIA: "1",
    CO_SEQ_PRODUTO: "",
    NU_PROCESSO: "",
    NU_CNPJ_EMPRESA: "",
    CO_FORMA_FISICA: "",
    CO_TARJA: "",
    CO_ATC: "",
    ...changes,
  };
}

function merge(rows: Row[]) {
  const groups = new Map<string, Group>();
  for (const row of rows) addRow(groups, row);
  const source = { url: "https://example.com/file.csv", scrapedAt: "2026-12-25T23:11:47Z" };
  return [...groups].map(([number, group]) => toRegistration(number, group, new Map(), source));
}

test("many rows with one number become one valid record", () => {
  const records = merge([makeRow(), makeRow(), makeRow()]);
  assert.equal(records.length, 1);
  assert.equal(records[0]?.extra?.activeRows, 3);
  assert.equal(registrationSchema.safeParse(records[0]).success, true);
});

test("one active row makes the registration active, with a flag", () => {
  const [record] = merge([makeRow({ VALIDADE_SITUACAO: "Inativo" }), makeRow()]);
  assert.equal(record?.status, "active");
  assert.deepEqual(record?.extra?.flags, ["mixed-status"]);
});

test("rows that disagree are flagged, not hidden", () => {
  const [record] = merge([makeRow(), makeRow({ NO_PRODUTO: "OTHER NAME" })]);
  assert.deepEqual(record?.extra?.flags, ["rows-disagree"]);
});

test("a leading zero is kept", () => {
  const [record] = merge([makeRow({ NU_REGISTRO_PRODUTO: "057600510" })]);
  assert.equal(record?.authorizationNumber, "057600510");
});

test("notified products are left out", () => {
  const notified = makeRow({ NU_REGISTRO_PRODUTO: "", TIPO_AUTORIZACAO: "NOTIFICADO" });
  assert.equal(merge([notified]).length, 0);
});

test("a registered product without a number stops the run", () => {
  assert.throws(() => merge([makeRow({ NU_REGISTRO_PRODUTO: "" })]), /without a registration number/);
});
