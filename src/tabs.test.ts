import { beforeEach, expect, test } from "vitest";
import { moveTab, resizePanes, savedTabs, saveTabs, stepTab } from "./tabs";

beforeEach(() => localStorage.clear());

test("titled tabs are saved per project, untitled ones are not", () => {
  saveTabs(
    "/p",
    [
      { id: 1, path: "/p/a.md" },
      { id: 2, path: null },
      { id: 3, path: "/p/b.md" },
    ],
    "/p/b.md",
  );
  expect(savedTabs("/p")).toEqual({
    paths: ["/p/a.md", "/p/b.md"],
    active: "/p/b.md",
  });
  expect(savedTabs("/other")).toEqual({ paths: [], active: null });
});

test("a corrupted entry reopens no tabs", () => {
  localStorage.setItem("ogam.tabs:/p", "{not json");
  expect(savedTabs("/p")).toEqual({ paths: [], active: null });
  localStorage.setItem(
    "ogam.tabs:/p",
    JSON.stringify({ paths: [1, "/p/a.md"] }),
  );
  expect(savedTabs("/p")).toEqual({ paths: ["/p/a.md"], active: null });
});

test("stepping wraps around both ways", () => {
  const tabs = [1, 2, 3].map((id) => ({ id, path: null }));
  expect(stepTab(tabs, 3, 1)?.id).toBe(1);
  expect(stepTab(tabs, 1, -1)?.id).toBe(3);
  expect(stepTab(tabs, 2, 1)?.id).toBe(3);
  expect(stepTab([], null, 1)).toBeUndefined();
});

test("moving a tab places it before the tab at the index", () => {
  const tabs = [1, 2, 3].map((id) => ({ id, path: null }));
  const ids = (list: { id: number }[]) => list.map((t) => t.id);
  expect(ids(moveTab(tabs, 1, 3))).toEqual([2, 3, 1]);
  expect(ids(moveTab(tabs, 3, 0))).toEqual([3, 1, 2]);
  expect(ids(moveTab(tabs, 1, 2))).toEqual([2, 1, 3]);
  expect(ids(moveTab(tabs, 2, 2))).toEqual([1, 2, 3]);
  expect(ids(moveTab(tabs, 9, 0))).toEqual([1, 2, 3]);
});

test("resizing keeps the pair's total and a minimum width", () => {
  expect(resizePanes([0.5, 0.5], 0, 0.1)).toEqual([0.6, 0.5 - 0.1]);
  expect(resizePanes([0.5, 0.5], 0, 0.9)).toEqual([0.85, 0.15000000000000002]);
  const three = resizePanes([0.4, 0.3, 0.3], 1, -0.5);
  expect(three[0]).toBe(0.4);
  expect(three[1]).toBe(0.15);
  expect(three[1] + three[2]).toBeCloseTo(0.6);
});
