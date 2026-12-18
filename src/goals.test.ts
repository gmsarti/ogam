import { Editor } from "@tiptap/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";
import {
  addWordsToday,
  dailyGoal,
  documentGoal,
  setDailyGoal,
  setDocumentGoal,
  wordsToday,
} from "./goals";

const editors: Editor[] = [];
beforeEach(() => localStorage.clear());
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
});

function load(markdown: string): Editor {
  const editor = new Editor({
    element: document.createElement("div"),
    extensions: editorExtensions,
    content: fromMarkdownFile(markdown),
    contentType: "markdown",
  });
  editors.push(editor);
  return editor;
}

function setGoal(editor: Editor, goal: number) {
  editor.view.dispatch(setDocumentGoal(editor.state, goal));
}

test("reads the meta of the frontmatter", () => {
  expect(documentGoal(load("---\nmeta: 2000\n---\n\nTexto\n").state.doc)).toBe(
    2000,
  );
  expect(documentGoal(load("Texto\n").state.doc)).toBeNull();
  expect(documentGoal(load("---\nmeta: 0\n---\n").state.doc)).toBeNull();
  expect(documentGoal(load("```yaml\nmeta: 10\n```\n").state.doc)).toBeNull();
});

test("sets and replaces meta keeping the other lines byte-identical", () => {
  const editor = load("---\ntitle:  'X'\ntags: [a, b]\n---\n\nTexto\n");
  setGoal(editor, 2000);
  expect(toMarkdownFile(editor)).toBe(
    "---\ntitle:  'X'\ntags: [a, b]\nmeta: 2000\n---\n\nTexto\n",
  );
  setGoal(editor, 500);
  expect(toMarkdownFile(editor)).toBe(
    "---\ntitle:  'X'\ntags: [a, b]\nmeta: 500\n---\n\nTexto\n",
  );
  setGoal(editor, 0);
  expect(toMarkdownFile(editor)).toBe(
    "---\ntitle:  'X'\ntags: [a, b]\n---\n\nTexto\n",
  );
});

test("creates the frontmatter when missing and removes it when emptied", () => {
  const editor = load("# Título\n\nTexto\n");
  setGoal(editor, 1000);
  const saved = toMarkdownFile(editor);
  expect(saved).toBe("---\nmeta: 1000\n---\n\n# Título\n\nTexto\n");
  expect(toMarkdownFile(load(saved))).toBe(saved);
  expect(documentGoal(editor.state.doc)).toBe(1000);

  setGoal(editor, 0);
  expect(toMarkdownFile(editor)).toBe("# Título\n\nTexto\n");
});

test("setting the goal is one undoable change", () => {
  const editor = load("---\ntitle: X\n---\n\nTexto\n");
  setGoal(editor, 300);
  editor.commands.undo();
  expect(toMarkdownFile(editor)).toBe("---\ntitle: X\n---\n\nTexto\n");
});

test("the daily goal is a preference; 0 removes it", () => {
  expect(dailyGoal()).toBe(0);
  setDailyGoal(1000);
  expect(dailyGoal()).toBe(1000);
  setDailyGoal(0);
  expect(localStorage.getItem("ogam.prefs.dailyGoal")).toBeNull();
});

test("words today add up, never go below 0 and restart each day", () => {
  const day = new Date(2026, 11, 18, 23, 59);
  const next = new Date(2026, 11, 19, 0, 1);
  expect(addWordsToday(5, day)).toBe(5);
  expect(addWordsToday(3, day)).toBe(8);
  expect(addWordsToday(-20, day)).toBe(0);
  expect(addWordsToday(4, day)).toBe(4);
  expect(wordsToday(next)).toBe(0);
  expect(addWordsToday(2, next)).toBe(2);
  expect(JSON.parse(localStorage.getItem("ogam.goals.today") ?? "")).toEqual({
    date: "2026-12-19",
    words: 2,
  });
});
