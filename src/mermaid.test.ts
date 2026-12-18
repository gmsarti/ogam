import { Editor } from "@tiptap/react";
import { waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { editorExtensions, toMarkdownFile } from "./markdown-editor";
import { DIAGRAM_EXAMPLE, insertDiagram } from "./mermaid";

const mermaid = vi.hoisted(() => ({
  initialize: vi.fn(),
  render: vi.fn<(id: string, code: string) => Promise<{ svg: string }>>(() =>
    Promise.resolve({ svg: "<svg data-test='diagram'></svg>" }),
  ),
}));
vi.mock("mermaid", () => ({ default: mermaid }));

const editors: Editor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
  vi.clearAllMocks();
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

const DOC = "# Fluxo\n\n```mermaid\ngraph TD\n  A --> B\n```\n\nFim\n";

test("a mermaid block round-trips unchanged", () => {
  expect(toMarkdownFile(editorWith(DOC))).toBe(DOC);
});

test("the diagram renders the block's code and hides it", async () => {
  const editor = editorWith(DOC);
  const dom = editor.view.dom;
  await waitFor(() => expect(dom.querySelector("[data-test]")).not.toBeNull());
  expect(mermaid.render).toHaveBeenCalledTimes(1);
  expect(mermaid.render.mock.calls[0]?.[1]).toBe("graph TD\n  A --> B");
  expect(
    dom.querySelector("pre")?.classList.contains("ogam-mermaid-source-hidden"),
  ).toBe(true);
});

test("clicking the diagram puts the cursor in the code to edit it", async () => {
  const editor = editorWith(DOC);
  const diagram = editor.view.dom.querySelector(".ogam-mermaid") as HTMLElement;
  diagram.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  expect(editor.state.selection.$from.parent.attrs.language).toBe("mermaid");
  expect(
    editor.view.dom
      .querySelector("pre")
      ?.classList.contains("ogam-mermaid-source-hidden"),
  ).toBe(false);
  expect(toMarkdownFile(editor)).toBe(DOC);
});

test("a render error shows the message and keeps the code", async () => {
  mermaid.render.mockRejectedValueOnce(new Error("Parse error on line 2"));
  const editor = editorWith(DOC);
  const dom = editor.view.dom;
  await waitFor(() =>
    expect(dom.querySelector(".ogam-mermaid-error")?.textContent).toBe(
      "Parse error on line 2",
    ),
  );
  expect(dom.querySelector(".ogam-mermaid")?.classList).toContain("is-error");
});

test("insertDiagram adds a mermaid block with an example", () => {
  const editor = editorWith("Texto");
  editor.commands.setTextSelection(editor.state.doc.content.size);
  insertDiagram(editor);
  expect(toMarkdownFile(editor)).toContain(
    "```mermaid\n" + DIAGRAM_EXAMPLE + "\n```",
  );
});

test("typing renders once, after a pause, with the latest code", async () => {
  const editor = editorWith(DOC);
  const end = editor.state.doc.child(0).nodeSize + 1 + DIAGRAM_EXAMPLE.length;
  editor.chain().setTextSelection(end).insertContent("C").run();
  editor.chain().insertContent("D").run();
  await waitFor(() => expect(mermaid.render).toHaveBeenCalled());
  expect(mermaid.render).toHaveBeenCalledTimes(1);
  expect(mermaid.render.mock.calls[0]?.[1]).toBe(DIAGRAM_EXAMPLE + "CD");
});
