import { expect, test } from "vitest";
import { fuzzyScore } from "./fuzzy";

test("matches a subsequence ignoring case and accents", () => {
  expect(fuzzyScore("CAPITULO", "Capítulo 1", "livro/Capítulo 1")).toBe(0);
  expect(fuzzyScore("cpt", "Capítulo", "Capítulo")).not.toBeNull();
  expect(fuzzyScore("xyz", "Capítulo", "livro/Capítulo")).toBeNull();
});

test("an empty query matches everything", () => {
  expect(fuzzyScore("  ", "a", "a")).toBe(0);
});

test("contiguous matches rank before scattered ones", () => {
  const contiguous = fuzzyScore("um", "capitulo um", "capitulo um");
  const scattered = fuzzyScore("um", "ultimo", "ultimo");
  expect(contiguous).toBe(0);
  expect(scattered).toBeGreaterThan(contiguous ?? 0);
});

test("name matches rank before matches across the folder path", () => {
  const byName = fuzzyScore("ideias", "ideias", "notas/ideias");
  const byPath = fuzzyScore("notid", "ideias", "notas/ideias");
  expect(byPath).not.toBeNull();
  expect(byName).toBeLessThan(byPath ?? 0);
});

test("ignores spaces in the query", () => {
  expect(fuzzyScore("livro cap", "cap", "livro/cap")).not.toBeNull();
});
