import { Editor } from "@tiptap/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";
import { DEFAULT_SETTINGS, updateSettings } from "./settings";
import { setSpellcheck, spellcheckOn } from "./spellcheck";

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
    element: document.createElement("div"),
    extensions: editorExtensions,
    content: fromMarkdownFile(markdown),
    contentType: "markdown",
  });
  editors.push(editor);
  return editor;
}

test("the editor is spell-checked in pt-BR by default", () => {
  const dom = load("Texto\n").view.dom;
  expect(dom.getAttribute("spellcheck")).toBe("true");
  expect(dom.getAttribute("lang")).toBe("pt-BR");
});

test("the frontmatter lang sets the language and follows edits", () => {
  const editor = load("---\ntitle: X\nlang: en\n---\n\nText\n");
  expect(editor.view.dom.getAttribute("lang")).toBe("en");

  editor.commands.setContent(fromMarkdownFile("---\nlang: 'en_US'\n---\n"), {
    contentType: "markdown",
  });
  expect(editor.view.dom.getAttribute("lang")).toBe("en-US");

  editor.commands.setContent(fromMarkdownFile("---\ntitle: X\n---\n"), {
    contentType: "markdown",
  });
  expect(editor.view.dom.getAttribute("lang")).toBe("pt-BR");
});

test("code blocks, inline code and the frontmatter are not spell-checked", () => {
  const markdown =
    "---\nlang: en\n---\n\nTexto `codigo`\n\n```ts\nconst x = 1;\n```\n";
  const dom = load(markdown).view.dom;
  const pres = dom.querySelectorAll("pre");
  expect(pres).toHaveLength(2);
  for (const pre of pres) expect(pre.getAttribute("spellcheck")).toBe("false");
  expect(dom.querySelector("p code")?.getAttribute("spellcheck")).toBe("false");
});

test("the attributes do not leak into the saved Markdown", () => {
  const markdown =
    "---\nlang: en\n---\n\nTexto `codigo`\n\n```ts\nconst x = 1;\n```\n";
  expect(toMarkdownFile(load(markdown))).toBe(markdown);
});

test("turning the checker off is remembered by the next editor", () => {
  const editor = load("Texto\n");
  editor.view.dispatch(setSpellcheck(editor.state, false));
  expect(spellcheckOn(editor.state)).toBe(false);
  expect(editor.view.dom.getAttribute("spellcheck")).toBe("false");
  expect(editor.can().undo()).toBe(false);

  const next = load("Texto\n");
  expect(next.view.dom.getAttribute("spellcheck")).toBe("false");
  next.view.dispatch(setSpellcheck(next.state, true));
  expect(load("Texto\n").view.dom.getAttribute("spellcheck")).toBe("true");
});
