import { Editor } from "@tiptap/react";
import { afterEach, expect, test, vi } from "vitest";
import { showMenu, type MenuEntry } from "./context-menu";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";

vi.mock("./context-menu", () => ({
  showMenu: vi.fn(),
  setAppMenu: vi.fn(() => Promise.resolve()),
}));

const editors: Editor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
  vi.mocked(showMenu).mockClear();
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

/** Puts the cursor at the start of the first textblock whose text is `text`. */
function cursorIn(editor: Editor, text: string): void {
  let found = -1;
  editor.state.doc.descendants((node, pos) => {
    if (found === -1 && node.isTextblock && node.textContent === text)
      found = pos + 1;
  });
  editor.commands.setTextSelection(found);
}

const grid = `| a | b |
| --- | --- |
| 1 | 2 |
`;

test("GFM tables survive a load/save round trip unchanged", () => {
  const document = `Antes

| Nome | **Qtd** | Obs |
| :--- | :---: | ---: |
| a \\| b | \`x \\| y\` | [link](https://example.com) |
| *c* |  | 3 |

Depois

${grid}`;
  expect(toMarkdownFile(load(document))).toBe(document);
});

test("tables open as table nodes with header cells", () => {
  const table = load(grid).state.doc.firstChild;
  expect(table?.type.name).toBe("table");
  expect(table?.firstChild?.firstChild?.type.name).toBe("tableHeader");
  expect(table?.lastChild?.firstChild?.type.name).toBe("tableCell");
});

test("hand-formatted tables are saved in the compact form", () => {
  expect(toMarkdownFile(load("|a|b|\n|-|:-:|\n|1|2|\n"))).toBe(
    "| a | b |\n| --- | :---: |\n| 1 | 2 |\n",
  );
});

test("insertTable adds a 3×3 table with a header row", () => {
  const editor = load("texto");
  editor.commands.setTextSelection(editor.state.doc.content.size - 1);
  editor.commands.insertTable({ rows: 3, cols: 3 });
  expect(toMarkdownFile(editor)).toBe(
    "texto\n\n|  |  |  |\n| --- | --- | --- |\n|  |  |  |\n|  |  |  |\n",
  );
});

/** Sends a key to the editor's keymaps, like a real key press. */
function press(
  editor: Editor,
  key: string,
  init: KeyboardEventInit = {},
): void {
  const event = new KeyboardEvent("keydown", { key, ...init });
  editor.view.someProp("handleKeyDown", (f) => f(editor.view, event));
}

function menu(editor: Editor): MenuEntry[] {
  editor.view.dom
    .querySelector("td p")
    ?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
  return vi.mocked(showMenu).mock.calls[0]?.[0] ?? [];
}

function run(entries: MenuEntry[], ...path: string[]): void {
  const [text, ...rest] = path;
  const entry = entries.find((e) => e !== "separator" && e.text === text);
  if (entry === undefined || entry === "separator") throw new Error(text);
  if ("items" in entry) run(entry.items, ...rest);
  else entry.action();
}

test("right-click in a cell opens the table menu", () => {
  const entries = menu(load(grid));
  expect(
    entries.map((e) =>
      e === "separator"
        ? "-"
        : "items" in e
          ? `${e.text} ▸ ${e.items.map((i) => (i === "separator" ? "-" : i.text)).join(", ")}`
          : e.text,
    ),
  ).toEqual([
    "Inserir linha acima",
    "Inserir linha abaixo",
    "Inserir coluna à esquerda",
    "Inserir coluna à direita",
    "-",
    "Excluir linha",
    "Excluir coluna",
    "Excluir tabela",
    "-",
    "Alinhar coluna ▸ Esquerda, Centro, Direita",
  ]);
});

test("right-click outside a table keeps the native menu", () => {
  const editor = load(`texto\n\n${grid}`);
  editor.view.dom
    .querySelector("p")
    ?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
  expect(showMenu).not.toHaveBeenCalled();
});

test.each([
  [["Inserir linha acima"], "| a | b |\n| --- | --- |\n|  |  |\n| 1 | 2 |\n"],
  [["Inserir linha abaixo"], "| a | b |\n| --- | --- |\n| 1 | 2 |\n|  |  |\n"],
  [
    ["Inserir coluna à esquerda"],
    "|  | a | b |\n| --- | --- | --- |\n|  | 1 | 2 |\n",
  ],
  [
    ["Inserir coluna à direita"],
    "| a |  | b |\n| --- | --- | --- |\n| 1 |  | 2 |\n",
  ],
  [["Excluir linha"], "| a | b |\n| --- | --- |\n"],
  [["Excluir coluna"], "| b |\n| --- |\n| 2 |\n"],
  [["Excluir tabela"], "\n"],
  [["Alinhar coluna", "Centro"], "| a | b |\n| :---: | --- |\n| 1 | 2 |\n"],
  [["Alinhar coluna", "Direita"], "| a | b |\n| ---: | --- |\n| 1 | 2 |\n"],
])("menu %s gives the expected Markdown", (path, expected) => {
  const editor = load(grid);
  const entries = menu(editor);
  run(entries, ...path);
  expect(toMarkdownFile(editor)).toBe(expected);
});

test("Tab moves to the next cell and adds a row from the last one", () => {
  const editor = load(grid);
  cursorIn(editor, "1");
  press(editor, "Tab");
  expect(editor.state.selection.$from.parent.textContent).toBe("2");
  press(editor, "Tab", { shiftKey: true });
  expect(editor.state.selection.$from.parent.textContent).toBe("1");
  cursorIn(editor, "2");
  press(editor, "Tab");
  expect(toMarkdownFile(editor)).toBe(`${grid}|  |  |\n`);
});

test("Enter and line breaks do nothing inside a cell", () => {
  const editor = load(grid);
  cursorIn(editor, "1");
  const before = editor.getJSON();
  press(editor, "Enter");
  press(editor, "Enter", { shiftKey: true });
  press(editor, "Enter", { ctrlKey: true, metaKey: true });
  expect(editor.getJSON()).toEqual(before);
});

test("cells cannot be merged", () => {
  const editor = load(grid);
  cursorIn(editor, "1");
  const one = editor.state.selection.from - 2;
  cursorIn(editor, "2");
  const two = editor.state.selection.from - 2;
  editor.commands.setCellSelection({ anchorCell: one, headCell: two });
  expect(editor.commands.mergeCells()).toBe(false);
  expect(toMarkdownFile(editor)).toBe(grid);
});
