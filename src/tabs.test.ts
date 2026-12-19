import { beforeEach, expect, test } from "vitest";
import { savedTabs, saveTabs, stepTab } from "./tabs";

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
