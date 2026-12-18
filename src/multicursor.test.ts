import { Editor } from "@tiptap/react";
import { afterEach, expect, test } from "vitest";
import { editorExtensions, toMarkdownFile } from "./markdown-editor";
import { extraRanges } from "./multicursor";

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

const key = (editor: Editor, init: KeyboardEventInit) =>
  editor.view.dom.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }),
  );
const cmdD = (editor: Editor) =>
  key(editor, { code: "KeyD", key: "d", metaKey: true });

const type = (editor: Editor, text: string) => {
  const { from, to } = editor.state.selection;
  const handled = editor.view.someProp("handleTextInput", (f) =>
    f(editor.view, from, to, text, () => editor.state.tr),
  );
  if (handled !== true) editor.view.dispatch(editor.state.tr.insertText(text));
};

/** Every selected passage, extra ranges and the real selection, in document order. */
const selected = (editor: Editor) =>
  [...extraRanges(editor.state), editor.state.selection]
    .map((r) => editor.state.doc.textBetween(r.from, r.to))
    .sort();

// "gato" appears in the 1st paragraph (twice) and the 2nd; "Gato" differs in case.
const DOC = "O gato e o gato.\n\nGato, gato **gato**.\n";

test("Cmd+D selects the word at the cursor, then adds next occurrences with wraparound", () => {
  const editor = editorWith(DOC);
  editor.commands.setTextSelection(14); // inside the second "gato"
  cmdD(editor);
  expect(editor.state.selection.from).toBe(12);
  expect(editor.state.doc.textBetween(12, 16)).toBe("gato");
  expect(extraRanges(editor.state)).toEqual([]);

  cmdD(editor);
  cmdD(editor);
  cmdD(editor); // wraps around to the first "gato"
  expect(extraRanges(editor.state)).toHaveLength(3);
  expect(editor.state.selection.from).toBe(3);
  expect(selected(editor)).toEqual(["gato", "gato", "gato", "gato"]);
  const dom = editor.view.dom;
  expect(dom.querySelectorAll(".ogam-multi-selection")).toHaveLength(3);
  expect(dom.querySelectorAll(".ogam-multi-caret")).toHaveLength(3);

  cmdD(editor); // only "Gato" is left, and the search is case-sensitive
  expect(extraRanges(editor.state)).toHaveLength(3);
});

test("typing replaces every range in one undoable step", () => {
  const editor = editorWith(DOC);
  editor.commands.setTextSelection(4);
  cmdD(editor);
  cmdD(editor);
  cmdD(editor);
  type(editor, "cão");
  expect(toMarkdownFile(editor)).toBe(
    "O cão e o cão.\n\nGato, cão **gato**.\n",
  );
  expect(extraRanges(editor.state)).toHaveLength(2);
  editor.commands.undo();
  expect(toMarkdownFile(editor)).toBe(DOC);
});

test("Backspace edits every caret and Esc goes back to one selection", () => {
  const editor = editorWith(DOC);
  editor.commands.setTextSelection(4);
  cmdD(editor);
  cmdD(editor);
  cmdD(editor);
  type(editor, "cão");

  key(editor, { key: "Backspace" });
  expect(toMarkdownFile(editor)).toBe("O cã e o cã.\n\nGato, cã **gato**.\n");

  key(editor, { key: "Escape" });
  expect(extraRanges(editor.state)).toEqual([]);
  type(editor, "o");
  expect(toMarkdownFile(editor)).toBe("O cã e o cã.\n\nGato, cão **gato**.\n");
});

test("multi-edits inside marks keep the Markdown round-trip", () => {
  const editor = editorWith("**gato** e _gato_ e `gato`\n");
  editor.commands.setTextSelection(3);
  cmdD(editor);
  cmdD(editor);
  cmdD(editor);
  type(editor, "rato");
  const saved = toMarkdownFile(editor);
  expect(saved).toBe("**rato** e *rato* e `rato`\n");
  expect(toMarkdownFile(editorWith(saved))).toBe(saved);
});

test("Delete removes forward on every caret but never joins blocks", () => {
  const editor = editorWith("ab\n\nab\n");
  editor.commands.setTextSelection(2);
  cmdD(editor);
  cmdD(editor);
  key(editor, { key: "Backspace" });
  expect(editor.state.doc.textContent).toBe("");
  // Both paragraphs are empty now, so neither Backspace nor Delete has anything to remove.
  expect(editor.state.doc.childCount).toBe(2);
  key(editor, { key: "Delete" });
  key(editor, { key: "Backspace" });
  expect(editor.state.doc.childCount).toBe(2);
});

test("arrows, clicks and other shortcuts go back to one selection", () => {
  const editor = editorWith(DOC);
  const multi = () => {
    editor.commands.setTextSelection(4);
    cmdD(editor);
    cmdD(editor);
    expect(extraRanges(editor.state)).toHaveLength(1);
  };
  multi();
  key(editor, { key: "ArrowLeft" });
  expect(extraRanges(editor.state)).toEqual([]);

  multi();
  editor.view.dom.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  expect(extraRanges(editor.state)).toEqual([]);

  multi();
  key(editor, { key: "Meta", metaKey: true }); // holding Cmd alone keeps them
  expect(extraRanges(editor.state)).toHaveLength(1);
  key(editor, { code: "KeyB", key: "b", ctrlKey: true });
  expect(extraRanges(editor.state)).toEqual([]);
  expect(toMarkdownFile(editor)).toBe(
    "O gato e o **gato**.\n\nGato, gato **gato**.\n",
  );
});
