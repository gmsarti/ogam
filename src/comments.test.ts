import { Editor } from "@tiptap/react";
import { afterEach, expect, test } from "vitest";
import {
  commentAnchors,
  findAnchor,
  quoteSelection,
  relativeTime,
  setComments,
} from "./comments";
import type { Comment } from "./documents";
import { editorExtensions, toMarkdownFile } from "./markdown-editor";

const editors: Editor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
});

test("findAnchor picks the occurrence whose surroundings match best", () => {
  const text = "o vidro frio; o vidro quente";
  expect(findAnchor(text, "vidro", "", "")).toBe(2);
  expect(findAnchor(text, "vidro", "; o ", " quente")).toBe(16);
  expect(findAnchor(text, "vidro", "", " q")).toBe(16);
  expect(findAnchor(text, "pedra", "", "")).toBeNull();
  expect(findAnchor(text, "", "", "")).toBeNull();
});

test("relativeTime reads like the mockup", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  expect(relativeTime("2026-12-16T11:59:40Z", now)).toBe("agora");
  expect(relativeTime("2026-12-16T11:55:00Z", now)).toBe("há 5 min");
  expect(relativeTime("2026-12-16T09:00:00Z", now)).toBe("há 3 h");
});

test("a quoted selection is found again after edits, without changing the Markdown", () => {
  const markdown = "# Vigília\n\nO vidro frio.\n\nO vidro **quente**.\n";
  const editor = new Editor({
    extensions: editorExtensions,
    content: markdown,
    contentType: "markdown",
  });
  editors.push(editor);
  // The second "vidro": heading 0–9, first paragraph 9–24, then "O " at 25.
  const from = 27;
  editor.commands.setTextSelection({ from, to: from + 5 });
  const quote = quoteSelection(editor.state);
  expect(quote).toEqual({
    quote: "vidro",
    prefix: "Vigília\nO vidro frio.\nO ",
    suffix: " quente.",
  });
  const comment: Comment = {
    id: "a",
    file: "f.md",
    ...quote,
    body: "b",
    author: "Você",
    created: "2026-12-16T12:00:00Z",
    resolved: false,
  };
  editor.view.dispatch(setComments(editor.state, [comment]));
  expect(commentAnchors(editor.state).get("a")).toEqual({ from, to: from + 5 });

  editor.commands.insertContentAt(1, "A ");
  expect(commentAnchors(editor.state).get("a")).toEqual({
    from: from + 2,
    to: from + 7,
  });
  expect(editor.view.dom.querySelectorAll(".ogam-comment")).toHaveLength(1);
  expect(toMarkdownFile(editor)).toBe(
    "# A Vigília\n\nO vidro frio.\n\nO vidro **quente**.\n",
  );
});
