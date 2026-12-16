import { Editor } from "@tiptap/react";
import { expect, test } from "vitest";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";

function load(markdown: string): Editor {
  return new Editor({
    extensions: editorExtensions,
    content: fromMarkdownFile(markdown),
    contentType: "markdown",
  });
}

// "Veja url fim": paragraph starts at 1, so "url" spans 6..9.
const LINK_DOC = "Veja [url](www.asd.com) fim\n";

test("cursor inside a link shows its Markdown syntax", () => {
  const editor = load(LINK_DOC);
  editor.commands.setTextSelection(7);
  expect(editor.getText()).toBe("Veja [url](www.asd.com) fim");
});

test("leaving the link hides the syntax again", () => {
  const editor = load(LINK_DOC);
  editor.commands.setTextSelection(7);
  editor.commands.setTextSelection(1);
  expect(editor.getText()).toBe("Veja url fim");
  expect(toMarkdownFile(editor)).toBe(LINK_DOC);
});

test("editing the revealed URL updates the link", () => {
  const editor = load(LINK_DOC);
  editor.commands.setTextSelection(7);
  // "Veja [url](www.asd.com) fim": the URL spans 12..23 while revealed.
  editor.commands.insertContentAt({ from: 12, to: 23 }, "ogam.dev");
  editor.commands.setTextSelection(1);
  expect(toMarkdownFile(editor)).toBe("Veja [url](ogam.dev) fim\n");
});

test("breaking the syntax leaves plain text", () => {
  const editor = load(LINK_DOC);
  editor.commands.setTextSelection(7);
  editor.commands.deleteRange({ from: 6, to: 7 }); // removes "["
  editor.commands.setTextSelection(1);
  expect(editor.getText()).toBe("Veja url](www.asd.com) fim");
  expect(editor.isActive("link")).toBe(false);
});

test("saving while a link is revealed writes the link, not escaped text", () => {
  const editor = load(LINK_DOC);
  editor.commands.setTextSelection(7);
  expect(toMarkdownFile(editor)).toBe(LINK_DOC);
});

test("formatting inside the link survives reveal and hide", () => {
  const bold = "Veja [**url**](www.asd.com) fim\n";
  const editor = load(bold);
  editor.commands.setTextSelection(7);
  editor.commands.setTextSelection(1);
  expect(toMarkdownFile(editor)).toBe(bold);
});

test("revealing and hiding a link is not an undo step", () => {
  const editor = load(LINK_DOC);
  editor.commands.setTextSelection(7);
  editor.commands.setTextSelection(1);
  expect(editor.can().undo()).toBe(false);
});
