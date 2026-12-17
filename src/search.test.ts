import { Editor } from "@tiptap/react";
import { afterEach, expect, test } from "vitest";
import { editorExtensions, toMarkdownFile } from "./markdown-editor";
import {
  findMatches,
  replaceAll,
  replaceCurrent,
  searchState,
  setSearch,
  stepSearch,
} from "./search";

const editors: Editor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
});

function editorWith(markdown: string): Editor {
  const editor = new Editor({
    extensions: editorExtensions,
    content: markdown,
    contentType: "markdown",
  });
  editors.push(editor);
  return editor;
}

const query = (
  text: string,
  opts: Partial<{ caseSensitive: boolean; wholeWord: boolean }> = {},
) => ({
  text,
  caseSensitive: false,
  wholeWord: false,
  ...opts,
});

test("finds text across paragraphs with case and whole-word options", () => {
  const { state } = editorWith("Vidro e vidraça.\n\nO **vidro** frio (1+1).\n");
  const texts = (q: ReturnType<typeof query>) =>
    findMatches(state.doc, q).map((m) => state.doc.textBetween(m.from, m.to));

  expect(texts(query("vidr"))).toEqual(["Vidr", "vidr", "vidr"]);
  expect(texts(query("vidro", { caseSensitive: true }))).toEqual(["vidro"]);
  expect(texts(query("vidr", { wholeWord: true }))).toEqual([]);
  expect(texts(query("vidro", { wholeWord: true }))).toEqual([
    "Vidro",
    "vidro",
  ]);
  expect(texts(query("(1+1)"))).toEqual(["(1+1)"]);
  expect(texts(query(""))).toEqual([]);
});

test("steps through matches and replaces one or all, undoable at once", () => {
  const editor = editorWith("gato, gato e gato\n");
  const run = (tr: Parameters<typeof editor.view.dispatch>[0]) =>
    editor.view.dispatch(tr);
  editor.commands.setTextSelection(1);
  run(setSearch(editor.state, query("gato")));
  expect(searchState(editor.state).matches).toHaveLength(3);

  run(stepSearch(editor.state, 1));
  expect(searchState(editor.state).current).toBe(1);
  run(stepSearch(editor.state, -1));
  run(stepSearch(editor.state, -1));
  expect(searchState(editor.state).current).toBe(2);

  run(replaceCurrent(editor.state, "cão"));
  expect(toMarkdownFile(editor)).toBe("gato, gato e cão\n");

  run(replaceAll(editor.state, "rato"));
  expect(toMarkdownFile(editor)).toBe("rato, rato e cão\n");
  expect(searchState(editor.state).matches).toHaveLength(0);
  editor.commands.undo();
  expect(toMarkdownFile(editor)).toBe("gato, gato e cão\n");
});
