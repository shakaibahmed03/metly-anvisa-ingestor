import { z } from "zod";
import type { ActiveSubstance } from "./schema.ts";

const CATEGORIES = new Map([
  ["Similar", "Similar"],
  ["Genérico", "Generic"],
  ["Novo", "New"],
  ["Biológico", "Biological"],
  ["Específico", "Specific"],
  ["Fitoterápico", "Herbal"],
  ["Dinamizado", "Dynamized"],
  ["Radiofármaco", "Radiopharmaceutical"],
  ["Produto de Terapia Avançada", "Advanced Therapy Product"],
]);

/** Collapses spaces and line breaks. Empty text becomes undefined. */
export function cleanText(value: string): string | undefined {
  const text = value.replace(/\s+/g, " ").trim();
  return text === "" ? undefined : text;
}

/** "Ativo" -> "active". An unknown value stops the run. */
export function parseStatus(value: string): "active" | "inactive" {
  const text = cleanText(value);
  if (text === "Ativo") return "active";
  if (text === "Inativo") return "inactive";
  throw new Error(`Unknown ANVISA status: "${value}"`);
}

/** "14/01/2019 00:00:00" -> "2019-01-14". Impossible dates become undefined. */
export function parseAuthorizationDate(value: string): string | undefined {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(value.trim());
  if (!match) return undefined;
  const [, day, month, year] = match;
  const date = `${year}-${month}-${day}`;
  if (Number(year) < 1900 || date === "1901-01-01") return undefined;
  return z.iso.date().safeParse(date).success ? date : undefined;
}

/** "072028" or "07/2028" -> "2028-07". Unreadable values become undefined. */
export function parseExpirationDate(value: string): string | undefined {
  const match = /^(0[1-9]|1[0-2])\/?((?:19|20)\d{2})$/.exec(value.trim());
  if (!match) return undefined;
  const [, month, year] = match;
  return `${year}-${month}`;
}

/** "Genérico" -> "Generic". A new category keeps ANVISA's own text. */
export function parseCategory(value: string): string | undefined {
  const text = cleanText(value);
  return text === undefined ? undefined : (CATEGORIES.get(text) ?? text);
}

/** Splits names on comma + space, unless ANVISA lists only one substance code. */
export function parseSubstances(names: string, codes: string) {
  const text = cleanText(names);
  if (text === undefined) return { substances: [], mismatch: false };

  const codeCount = codes.split(",").filter((code) => code.trim() !== "").length;
  const parts = codeCount === 1 ? [text] : text.split(/\s*, /);
  const substances: ActiveSubstance[] = parts.map((name) => ({ name }));
  return { substances, mismatch: parts.length !== codeCount };
}

/** ANVISA registration numbers normally have 9 digits. */
export function isStandardNumber(value: string): boolean {
  return /^\d{9}$/.test(value);
}
