import { expect, test } from "vitest";
import type { ProjectEntry } from "./documents";
import { filterTree, tagList } from "./tags";

test("groups files by tag ignoring case, keeping the first spelling", () => {
  const tags = tagList([
    { path: "/p/a.md", tags: ["Ideia", "zeta"] },
    { path: "/p/b.md", tags: ["ideia"] },
  ]);
  expect(tags).toEqual([
    { name: "Ideia", key: "ideia", files: ["/p/a.md", "/p/b.md"] },
    { name: "zeta", key: "zeta", files: ["/p/a.md"] },
  ]);
});

test("keeps only matching files and the folders that contain them", () => {
  const entries: ProjectEntry[] = [
    {
      kind: "folder",
      name: "notas",
      path: "/p/notas",
      children: [
        { kind: "file", name: "a.md", path: "/p/notas/a.md" },
        { kind: "file", name: "b.md", path: "/p/notas/b.md" },
      ],
    },
    { kind: "folder", name: "vazia", path: "/p/vazia", children: [] },
    { kind: "file", name: "c.md", path: "/p/c.md" },
  ];
  expect(filterTree(entries, ["/p/notas/b.md"])).toEqual([
    {
      kind: "folder",
      name: "notas",
      path: "/p/notas",
      children: [{ kind: "file", name: "b.md", path: "/p/notas/b.md" }],
    },
  ]);
});
