import { Editor } from "@tiptap/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";
import { DEFAULT_SETTINGS, updateSettings } from "./settings";
import {
  centeredScrollTop,
  toggleWritingMode,
  writingModes,
} from "./writing-modes";

const editors: Editor[] = [];
vi.mock(import("./documents"), async (original) => ({
  ...(await original()),
  writeSettings: vi.fn(() => Promise.resolve()),
}));
beforeEach(() => updateSettings(DEFAULT_SETTINGS));
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
});

function load(markdown: string): Editor {
  const editor = new Editor({
    extensions: editorExtensions,
    content: fromMarkdownFile(markdown),
    contentType: "markdown",
  });
  editors.push(editor);
  return editor;
}

/** Types text one character at a time, as the browser would, so input rules run. */
function type(editor: Editor, text: string) {
  const { view } = editor;
  for (const char of text) {
    const { from, to } = view.state.selection;
    const handled = view.someProp("handleTextInput", (f) =>
      f(view, from, to, char, () => view.state.tr.insertText(char, from, to)),
    );
    if (handled !== true) view.dispatch(view.state.tr.insertText(char));
  }
}

function lastParagraph(editor: Editor): string {
  return editor.state.doc.lastChild?.textContent ?? "";
}

test("focus mode marks only the block holding the cursor", () => {
  const editor = load("Um\n\nDois\n\nTrês\n");
  const current = () =>
    [...editor.view.dom.querySelectorAll(".is-current")].map(
      (el) => el.textContent,
    );
  expect(current()).toEqual([]);
  toggleWritingMode(editor.view, "focus");
  expect(editor.view.dom.classList).toContain("focus-mode");
  editor.commands.setTextSelection(1);
  expect(current()).toEqual(["Um"]);
  editor.commands.setTextSelection(editor.state.doc.content.size - 1);
  expect(current()).toEqual(["Três"]);
});

test("modes persist and start with typography on, the others off", () => {
  const editor = load("");
  expect(writingModes(editor.state)).toEqual({
    focus: false,
    typewriter: false,
    typography: true,
  });
  toggleWritingMode(editor.view, "typewriter");
  toggleWritingMode(editor.view, "typography");
  expect(writingModes(load("").state)).toEqual({
    focus: false,
    typewriter: true,
    typography: false,
  });
});

test("typography curls quotes, apostrophes, dashes and ellipses", () => {
  const editor = load("");
  type(editor, `"Olha" -- disse -- 'ok' d'água...`);
  expect(lastParagraph(editor)).toBe("“Olha” — disse — ‘ok’ d’água…");
});

test("Backspace right after a replacement restores the typed text", () => {
  const editor = load("");
  type(editor, "a--");
  editor.view.dom.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }),
  );
  expect(lastParagraph(editor)).toBe("a--");
});

test("typography leaves code and turned-off mode alone", () => {
  const code = load("```\nx\n```\n");
  code.commands.setTextSelection(2); // after the x
  type(code, `"a"...`);
  expect(code.state.doc.firstChild?.textContent).toBe(`x"a"...`);

  const inline = load("`x`\n");
  inline.commands.setTextSelection(2);
  type(inline, `"--`);
  expect(toMarkdownFile(inline)).toBe('`x"--`\n');

  const off = load("");
  toggleWritingMode(off.view, "typography");
  type(off, `"a"--`);
  expect(lastParagraph(off)).toBe(`"a"--`);
});

test("straight quotes already in a file are saved unchanged", () => {
  const file = `Ele disse "oi" e 'tchau' -- não... d'água.\n`;
  expect(toMarkdownFile(load(file))).toBe(file);
});

test("typewriter scroll centres the caret in the scroller", () => {
  const scroller = { top: 50, height: 600 };
  // Caret at the scroller's middle: no change.
  expect(centeredScrollTop(200, 350, scroller)).toBe(200);
  // Caret 100px below the middle: scroll down by 100.
  expect(centeredScrollTop(200, 450, scroller)).toBe(300);
  // Never above the top.
  expect(centeredScrollTop(0, 60, scroller)).toBe(0);
});
