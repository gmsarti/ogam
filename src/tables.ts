import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from "@tiptap/extension-table";
import { Plugin, TextSelection } from "@tiptap/pm/state";
import { CellSelection, isInTable, selectedRect } from "@tiptap/pm/tables";
import { Extension, type Editor, type JSONContent } from "@tiptap/react";
import { showMenu, type MenuEntry } from "./context-menu";

type Align = "left" | "center" | "right";

const DELIMITER: Record<Align | "none", string> = {
  none: "---",
  left: ":---",
  center: ":---:",
  right: "---:",
};

// Unescaped pipes would split the cell; existing escapes are kept as they are.
const escapePipes = (text: string) =>
  text.replace(/\\.|\|/g, (match) => (match === "|" ? "\\|" : match));

/**
 * GFM pipe table in compact form (`| a | b |` and `| --- | :---: |`), without
 * column padding so editing one cell changes one line in Git diffs.
 * The first row is always the header, as GFM requires one.
 */
export function tableToMarkdown(
  node: JSONContent,
  renderChildren: (nodes: JSONContent[], separator?: string) => string,
): string {
  const rows = (node.content ?? []).map((row) => row.content ?? []);
  const width = Math.max(...rows.map((cells) => cells.length));
  const line = (texts: string[]) => `| ${texts.join(" | ")} |`;
  const texts = rows.map((cells) =>
    Array.from({ length: width }, (_, col) => {
      const content = cells[col]?.content ?? [];
      // Cells hold one paragraph; pasted extra lines are joined with spaces.
      const text = renderChildren(content, " ").replace(/\s*\n\s*/g, " ");
      return escapePipes(text.trim());
    }),
  );
  const delimiter = Array.from({ length: width }, (_, col) => {
    const cell = rows.find((cells) => cells[col]?.attrs?.align)?.[col];
    return DELIMITER[(cell?.attrs?.align as Align | undefined) ?? "none"];
  });
  const [header = [], ...body] = texts;
  return [line(header), line(delimiter), ...body.map(line)].join("\n");
}

/** Sets the alignment of every cell in the selected column(s). */
export function alignColumn(editor: Editor, align: Align): boolean {
  const { state } = editor;
  if (!isInTable(state)) return false;
  const { map, tableStart, left, right } = selectedRect(state);
  const tr = state.tr;
  for (let col = left; col < right; col++) {
    for (let row = 0; row < map.height; row++) {
      const pos = tableStart + (map.map[row * map.width + col] ?? 0);
      const cell = tr.doc.nodeAt(pos);
      if (cell !== null) tr.setNodeMarkup(pos, null, { ...cell.attrs, align });
    }
  }
  editor.view.dispatch(tr);
  return true;
}

/** Entries of the table context menu. */
export function tableMenu(editor: Editor): MenuEntry[] {
  const action = (text: string, run: () => boolean) => ({
    text,
    action: () => void run(),
  });
  const chain = () => editor.chain().focus();
  return [
    action("Inserir linha acima", () => chain().addRowBefore().run()),
    action("Inserir linha abaixo", () => chain().addRowAfter().run()),
    action("Inserir coluna à esquerda", () => chain().addColumnBefore().run()),
    action("Inserir coluna à direita", () => chain().addColumnAfter().run()),
    "separator",
    action("Excluir linha", () => chain().deleteRow().run()),
    action("Excluir coluna", () => chain().deleteColumn().run()),
    action("Excluir tabela", () => chain().deleteTable().run()),
    "separator",
    {
      text: "Alinhar coluna",
      items: [
        action("Esquerda", () => alignColumn(editor, "left")),
        action("Centro", () => alignColumn(editor, "center")),
        action("Direita", () => alignColumn(editor, "right")),
      ],
    },
  ];
}

/**
 * Keeps tables valid GFM (one line per cell, no merged cells) and opens the
 * table context menu. Separate from Table so its high priority only affects keys.
 */
const TableEditing = Extension.create({
  name: "tableEditing",
  priority: 1000,
  addKeyboardShortcuts() {
    const inTable = () => isInTable(this.editor.state);
    // A GFM cell is a single line: Enter and line breaks do nothing inside tables.
    return { Enter: inTable, "Shift-Enter": inTable, "Mod-Enter": inTable };
  },
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        props: {
          handleDOMEvents: {
            contextmenu: (view, event) => {
              const target = event.target;
              if (!(target instanceof Element) || !target.closest("td, th"))
                return false;
              event.preventDefault();
              // Keep a multi-cell selection so row/column actions apply to all of it.
              if (!(view.state.selection instanceof CellSelection)) {
                const $pos = view.state.doc.resolve(view.posAtDOM(target, 0));
                view.dispatch(
                  view.state.tr.setSelection(TextSelection.near($pos)),
                );
              }
              void showMenu(tableMenu(editor));
              return true;
            },
          },
        },
      }),
    ];
  },
});

const noMerge = () => () => false;

// shortcut: HTML pasted with colspan/rowspan still creates merged cells (saved as plain cells), block them on paste if that shows up
export const tableExtensions = [
  Table.extend({
    renderMarkdown: (node, h) => tableToMarkdown(node, h.renderChildren),
    addCommands() {
      return {
        ...this.parent?.(),
        mergeCells: noMerge,
        splitCell: noMerge,
        mergeOrSplit: noMerge,
      };
    },
  }),
  TableRow,
  TableHeader.extend({ content: "paragraph" }),
  TableCell.extend({ content: "paragraph" }),
  TableEditing,
];
