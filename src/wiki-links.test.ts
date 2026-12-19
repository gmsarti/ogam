import { Editor } from "@tiptap/react";
import { afterEach, expect, test } from "vitest";
import { editorExtensions, toMarkdownFile } from "./markdown-editor";
import {
  linkQuery,
  previewText,
  resolveLink,
  setLinkTargets,
} from "./wiki-links";

const editors: Editor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
});

const files = ["/p/mundo/povos/Ana.md", "/p/x/ana.md", "/p/mundo/Bruno.md"];

function load(markdown: string, from: string | null = "/p/mundo/c.md") {
  const editor = new Editor({
    extensions: editorExtensions,
    content: markdown,
    contentType: "markdown",
  });
  editors.push(editor);
  editor.view.dispatch(setLinkTargets(editor.state, { files, from }));
  return editor;
}

test("resolves ignoring case, the same folder first, then the shortest path", () => {
  expect(resolveLink({ files, from: "/p/mundo/povos/z.md" }, " ANA ")).toBe(
    files[0],
  );
  expect(resolveLink({ files, from: "/p/c.md" }, "ana")).toBe(files[1]);
  expect(resolveLink({ files, from: null }, "bruno")).toBe(files[2]);
  expect(resolveLink({ files, from: null }, "nada")).toBeNull();
});

test("[[links]] round-trip unchanged, brackets unescaped", () => {
  const markdown =
    "Ver [[Bruno]], [[ana|a Ana]] e [[nome_x]] mas *a* [b].\n\n- [[Bruno]] na lista\n";
  expect(toMarkdownFile(load(markdown))).toBe(markdown);
});

test("links are decorated, unresolved ones muted, brackets dimmed", () => {
  const editor = load("Ver [[Bruno]] e [[Nada|outro]].");
  const links = [
    ...editor.view.dom.querySelectorAll<HTMLElement>("[data-wikilink]"),
  ];
  const names = [...new Set(links.map((l) => l.dataset.wikilink))];
  expect(names).toEqual(["Bruno", "Nada"]);
  const missing = links.filter((l) =>
    l.classList.contains("ogam-wikilink-missing"),
  );
  expect(missing.map((l) => l.textContent).join("")).toBe("[[Nada|outro]]");
  const brackets = editor.view.dom.querySelectorAll(".ogam-wikilink-bracket");
  expect([...brackets].map((b) => b.textContent).join("")).toBe("[[]][[]]");
});

test("outside a project links are plain text", () => {
  const editor = load("Ver [[Bruno]].");
  editor.view.dispatch(setLinkTargets(editor.state, null));
  expect(editor.view.dom.querySelector("[data-wikilink]")).toBeNull();
  expect(linkQuery(editor.state)).toBeNull();
});

test("the query is the name typed after [[", () => {
  const editor = load("Ver [[Br");
  editor.commands.setTextSelection(editor.state.doc.content.size - 1);
  expect(linkQuery(editor.state)).toEqual({ from: 7, query: "Br" });
  editor.commands.insertContent("]] ");
  expect(linkQuery(editor.state)).toBeNull();
});

test("previewText is the start of the file as plain text", () => {
  const markdown =
    "---\ntags: [x]\n---\n\n# Helena\n\nCartógrafa, irmã de **[[Tomás|Tomé]]**.\n\n- Vê o [rio](http://x).\n\n```js\ncode()\n```\nFim.\n";
  expect(previewText(markdown)).toBe(
    "Cartógrafa, irmã de Tomé. Vê o rio. Fim.",
  );
  expect(previewText("a ".repeat(200), 10)).toBe("a a a a a…");
});
