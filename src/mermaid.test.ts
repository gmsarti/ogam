import { Editor } from "@tiptap/react";
import { waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { editorExtensions, toMarkdownFile } from "./markdown-editor";
import { DIAGRAM_EXAMPLE, diagramError, insertDiagram } from "./mermaid";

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

// jsdom has no showModal; the dialog only needs to be open and to emit "close".
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

function mousedown(element: Element | null | undefined) {
  element?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
}

function expectEditing(editor: Editor) {
  expect(editor.state.selection.$from.parent.attrs.language).toBe("mermaid");
  expect(
    editor.view.dom
      .querySelector("pre")
      ?.classList.contains("ogam-mermaid-source-hidden"),
  ).toBe(false);
  expect(toMarkdownFile(editor)).toBe(DOC);
}

test("the Editar button puts the cursor in the code to edit it", () => {
  const editor = editorWith(DOC);
  const edit =
    editor.view.dom.querySelector<HTMLButtonElement>(".ogam-mermaid-edit");
  mousedown(edit);
  edit?.click();
  expectEditing(editor);
  expect(document.querySelector("dialog")).toBeNull();
});

test("the Ampliar button opens the viewer from the keyboard", async () => {
  const editor = editorWith(DOC);
  const dom = editor.view.dom;
  await waitFor(() => expect(dom.querySelector("[data-test]")).not.toBeNull());
  dom.querySelector<HTMLButtonElement>(".ogam-mermaid-open")?.click();
  expect(document.querySelector("dialog")?.open).toBe(true);
  document.querySelector("dialog")?.close();
});

test("clicking the diagram opens it in a viewer", async () => {
  const editor = editorWith(DOC);
  const dom = editor.view.dom;
  await waitFor(() => expect(dom.querySelector("[data-test]")).not.toBeNull());
  mousedown(dom.querySelector("[data-test]"));
  const dialog = document.querySelector("dialog");
  expect(dialog?.open).toBe(true);
  expect(dialog?.querySelector("svg[data-test]")).not.toBeNull();
  // The diagram stays in the editor; the viewer shows a copy.
  expect(dom.querySelector("[data-test]")).not.toBeNull();
  expect(editor.state.selection.$from.parent.attrs.language).not.toBe(
    "mermaid",
  );

  const fechar = [...(dialog?.querySelectorAll("button") ?? [])].find(
    (b) => b.textContent === "Fechar",
  );
  fechar?.click();
  expect(document.querySelector("dialog")).toBeNull();
});

test("Editar in the viewer closes it and edits the code", async () => {
  const editor = editorWith(DOC);
  const dom = editor.view.dom;
  await waitFor(() => expect(dom.querySelector("[data-test]")).not.toBeNull());
  mousedown(dom.querySelector("[data-test]"));
  const editar = [
    ...(document.querySelector("dialog")?.querySelectorAll("button") ?? []),
  ].find((b) => b.textContent === "Editar");
  editar?.click();
  expect(document.querySelector("dialog")).toBeNull();
  expectEditing(editor);
});

test("clicking a broken diagram goes straight to its code", async () => {
  mermaid.render.mockRejectedValueOnce(new Error("boom"));
  const editor = editorWith(DOC);
  const dom = editor.view.dom;
  await waitFor(() =>
    expect(dom.querySelector(".ogam-mermaid-error")).not.toBeNull(),
  );
  mousedown(dom.querySelector(".ogam-mermaid-error"));
  expect(document.querySelector("dialog")).toBeNull();
  expect(editor.state.selection.$from.parent.attrs.language).toBe("mermaid");
});

// The message mermaid 13 throws for "B --> " at the end of the code.
const SYNTAX_ERROR =
  "Error at line 3, column 9: Expected a node id, got the end of the text.\n" +
  "3 |   B --> \n" +
  "  |         ^\n" +
  "Expected: a node id";

test("a render error shows it in portuguese and keeps the code", async () => {
  mermaid.render.mockRejectedValueOnce(new Error(SYNTAX_ERROR));
  const editor = editorWith(DOC);
  const dom = editor.view.dom;
  await waitFor(() =>
    expect(dom.querySelector(".ogam-mermaid-error pre")?.textContent).toBe(
      "3 |   B --> \n  |         ^",
    ),
  );
  expect(
    dom.querySelector(".ogam-mermaid-error")?.firstChild?.textContent,
  ).toBe("Erro de sintaxe na linha 3.");
  expect(dom.querySelector(".ogam-mermaid")?.classList).toContain("is-error");
});

test("diagramError drops mermaid's english and keeps the excerpt", () => {
  expect(diagramError(SYNTAX_ERROR)).toEqual({
    title: "Erro de sintaxe na linha 3.",
    excerpt: "3 |   B --> \n  |         ^",
  });
  expect(
    diagramError("No diagram type detected matching given configuration"),
  ).toEqual({
    title:
      "Tipo de diagrama não reconhecido. A primeira linha diz o tipo (ex.: graph TD).",
    excerpt: "",
  });
  expect(diagramError("boom").title).toBe(
    "Não foi possível desenhar o diagrama.",
  );
});

test("the dark theme uses the app's colours", async () => {
  editorWith(DOC);
  await waitFor(() => expect(mermaid.initialize).toHaveBeenCalled());
  expect(mermaid.initialize.mock.calls[0]?.[0]).toMatchObject({
    theme: "base",
    themeVariables: {
      darkMode: true,
      primaryColor: "#1c1d26",
      primaryBorderColor: "#3b3d4a",
    },
  });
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
