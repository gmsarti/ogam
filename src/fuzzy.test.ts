import { expect, test } from "vitest";
import { fuzzyScore, matchedChars } from "./fuzzy";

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

test("marks the matched characters, preferring a contiguous run", () => {
  expect([...matchedChars("um", "ultimo um")]).toEqual([7, 8]);
});

test("maps matches through accents back to the original characters", () => {
  expect([...matchedChars("dia", "Diário")]).toEqual([0, 1, 2]);
  expect([...matchedChars("rio", "Diário")]).toEqual([3, 4, 5]);
});

test("marks nothing for an empty query or a match only in the path", () => {
  expect(matchedChars("", "ideias").size).toBe(0);
  expect(matchedChars("notid", "ideias").size).toBe(0);
});
