import { Editor } from "@tiptap/react";
import { afterEach, expect, test } from "vitest";
import {
  foldAll,
  foldHeading,
  foldRange,
  foldedHeadings,
  headings,
} from "./folds";
import { editorExtensions, toMarkdownFile } from "./markdown-editor";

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

const DOC =
  "# Um\n\nA\n\n## Dois\n\nB\n\n### Três\n\nC\n\n## Quatro\n\nD\n\n# Cinco\n\nE\n";

const pos = (editor: Editor, text: string) =>
  headings(editor.state.doc).find((h) => h.text === text)?.pos ?? -1;

const hiddenText = (editor: Editor) =>
  [...editor.view.dom.querySelectorAll(".ogam-folded")].map(
    (el) => el.textContent,
  );

test("a fold reaches the next heading of the same or higher level", () => {
  const editor = editorWith(DOC);
  const { doc } = editor.state;
  const text = (name: string) => {
    const range = foldRange(doc, pos(editor, name));
    return doc.textBetween(range.from, range.to, "|");
  };
  expect(text("Um")).toBe("A|Dois|B|Três|C|Quatro|D");
  expect(text("Dois")).toBe("B|Três|C");
  expect(text("Três")).toBe("C");
  expect(text("Cinco")).toBe("E");
});

test("folded blocks are hidden and the Markdown is unchanged", () => {
  const editor = editorWith(DOC);
  const before = toMarkdownFile(editor);
  editor.view.dispatch(foldHeading(editor.state, pos(editor, "Dois"), true));

  expect(hiddenText(editor)).toEqual(["B", "Três", "C"]);
  expect(editor.view.dom.querySelector(".ogam-fold-closed")?.textContent).toBe(
    "Dois",
  );
  expect(toMarkdownFile(editor)).toBe(before);

  editor.view.dispatch(foldAll(editor.state, true));
  expect(foldedHeadings(editor.state)).toHaveLength(5);
  expect(toMarkdownFile(editor)).toBe(before);
  editor.view.dispatch(foldAll(editor.state, false));
  expect(hiddenText(editor)).toEqual([]);
});

test("folds follow edits and drop when their heading is gone", () => {
  const editor = editorWith(DOC);
  editor.view.dispatch(foldHeading(editor.state, pos(editor, "Quatro"), true));
  editor.chain().setTextSelection(2).insertContent("Novo ").run();

  expect(foldedHeadings(editor.state)).toEqual([pos(editor, "Quatro")]);
  expect(hiddenText(editor)).toEqual(["D"]);

  const at = pos(editor, "Quatro");
  editor
    .chain()
    .setTextSelection(at + 1)
    .setParagraph()
    .run();
  expect(foldedHeadings(editor.state)).toEqual([]);
});

test("folding moves the cursor out, and moving it in unfolds", () => {
  const editor = editorWith(DOC);
  const dois = pos(editor, "Dois");
  const c = pos(editor, "Três") + 7; // in the paragraph "C"
  editor.commands.setTextSelection(c);
  editor.view.dispatch(foldHeading(editor.state, dois, true));
  expect(foldedHeadings(editor.state)).toEqual([dois]);
  expect(editor.state.selection.head).toBe(dois + 1 + "Dois".length);

  editor.commands.setTextSelection(c);
  expect(foldedHeadings(editor.state)).toEqual([]);
});

test("opening another document clears the folds", () => {
  const editor = editorWith(DOC);
  editor.view.dispatch(foldAll(editor.state, true));
  editor.commands.setContent("# Outro\n\nX\n", { contentType: "markdown" });
  expect(foldedHeadings(editor.state)).toEqual([]);
});

test("the chevron and Cmd+Alt+[ / ] fold the heading", () => {
  const editor = editorWith(DOC);
  const cinco = pos(editor, "Cinco");
  const toggles = () => [
    ...editor.view.dom.querySelectorAll<HTMLElement>(".ogam-fold-toggle"),
  ];
  expect(toggles()).toHaveLength(5);
  toggles()[4]?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  expect(foldedHeadings(editor.state)).toEqual([cinco]);
  toggles()[4]?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  expect(foldedHeadings(editor.state)).toEqual([]);

  editor.commands.setTextSelection(pos(editor, "Dois") + 8); // in "B"
  const key = (code: string) =>
    editor.view.dom.dispatchEvent(
      new KeyboardEvent("keydown", { code, metaKey: true, altKey: true }),
    );
  key("BracketLeft");
  expect(foldedHeadings(editor.state)).toEqual([pos(editor, "Dois")]);
  key("BracketRight");
  expect(foldedHeadings(editor.state)).toEqual([]);
});
