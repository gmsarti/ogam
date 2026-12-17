import { expect, test } from "vitest";
import type { ProjectEntry } from "./documents";
import { reorder, sortByOrder } from "./order";

const file = (name: string): ProjectEntry => ({
  kind: "file",
  name,
  path: `/p/livro/parte/${name}`,
});

test("listed entries come first, unlisted keep their order after", () => {
  const entries = [file("a.md"), file("b.md"), file("c.md"), file("d.md")];
  const sorted = sortByOrder(entries, "parte/", ["parte/c.md", "parte/a.md"]);
  expect(sorted.map((e) => e.name)).toEqual(["c.md", "a.md", "b.md", "d.md"]);
});

test("reorder moves an item and keeps entries of other folders", () => {
  const siblings = ["a.md", "b.md", "c.md"];
  const order = ["parte/x.md", "b.md"];
  expect(reorder(order, siblings, "c.md", "a.md", "before")).toEqual([
    "parte/x.md",
    "c.md",
    "a.md",
    "b.md",
  ]);
  expect(reorder([], siblings, "a.md", "c.md", "after")).toEqual([
    "b.md",
    "c.md",
    "a.md",
  ]);
});
