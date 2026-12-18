import { beforeEach, expect, test } from "vitest";
import {
  forgetProject,
  recentProjects,
  rememberProject,
} from "./recent-projects";

beforeEach(() => localStorage.clear());

test("keeps the most recent first, without duplicates, and forgets", () => {
  rememberProject("/a", ["livro"]);
  rememberProject("/b", []);
  rememberProject("/a", ["livro", "diario", "livro"]);
  expect(recentProjects().map((p) => [p.root, p.kinds])).toEqual([
    ["/a", ["livro", "diario"]],
    ["/b", []],
  ]);
  forgetProject("/a");
  expect(recentProjects().map((p) => p.root)).toEqual(["/b"]);
});

test("a corrupt entry reads as an empty list", () => {
  localStorage.setItem("ogam.recentProjects", "{ quebrado");
  expect(recentProjects()).toEqual([]);
  localStorage.setItem("ogam.recentProjects", '[{"root": 1}]');
  expect(recentProjects()).toEqual([]);
});
