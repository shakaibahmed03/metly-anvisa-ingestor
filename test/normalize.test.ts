import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseAuthorizationDate,
  parseCategory,
  parseExpirationDate,
  parseStatus,
  parseSubstances,
} from "../src/normalize.ts";

test("status: translates ANVISA's two words and rejects anything else", () => {
  assert.equal(parseStatus("Ativo"), "active");
  assert.equal(parseStatus("Inativo"), "inactive");
  assert.throws(() => parseStatus("Suspenso"));
});

test("approval date: converts good dates and leaves out bad ones", () => {
  assert.equal(parseAuthorizationDate("14/01/2019"), "2019-01-14");
  assert.equal(parseAuthorizationDate("05/10/0990"), undefined); // FOL SANG B 12
  assert.equal(parseAuthorizationDate("01/01/1901"), undefined); // looks like a filler date
});

test("expiry date: reads both formats and never guesses", () => {
  assert.equal(parseExpirationDate("072028"), "2028-07"); // LOTAR
  assert.equal(parseExpirationDate("07/2021"), "2021-07"); // RIFALDIN
  assert.equal(parseExpirationDate("09200"), undefined);
  assert.equal(parseExpirationDate("000000"), undefined);
});

test("category: translates to English", () => {
  assert.equal(parseCategory("Genérico"), "Generic");
  assert.equal(parseCategory(""), undefined);
});

test("substances: splits a list of two", () => {
  const result = parseSubstances("besilato de anlodipino, losartana potássica", "1, 2");
  assert.deepEqual(result.substances, [
    { name: "besilato de anlodipino" },
    { name: "losartana potássica" },
  ]);
  assert.equal(result.mismatch, false);
});

test("substances: keeps commas that are part of one name (QDENGA)", () => {
  const name = "vacina dengue 1, 2, 3 e 4 (atenuada)";
  assert.deepEqual(parseSubstances(name, "1").substances, [{ name }]);
});

test("substances: gives an empty list when ANVISA has none", () => {
  assert.deepEqual(parseSubstances("", ""), { substances: [], mismatch: false });
});
