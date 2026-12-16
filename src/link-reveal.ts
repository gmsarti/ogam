import { Extension, getMarkRange } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import {
  Plugin,
  PluginKey,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";

type Range = { from: number; to: number };

const linkRevealKey = new PluginKey<Range | null>("linkReveal");
const LINK_SYNTAX = /^\[([^\]]+)\]\(([^)\s]+)\)$/;

/** Turns revealed `[text](url)` back into a link; broken syntax stays as plain text. */
function hide(tr: Transaction, range: Range): void {
  const match = LINK_SYNTAX.exec(tr.doc.textBetween(range.from, range.to));
  const linkType = tr.doc.type.schema.marks.link;
  if (match === null || linkType === undefined) return;
  const [, text = "", href = ""] = match;
  const textEnd = range.from + 1 + text.length;
  tr.delete(textEnd, range.to);
  tr.delete(range.from, range.from + 1);
  tr.addMark(range.from, range.from + text.length, linkType.create({ href }));
}

/** Replaces the link around `pos` with its raw `[text](url)` syntax, keeping other marks. */
function reveal(tr: Transaction, pos: number): Range | null {
  const linkType = tr.doc.type.schema.marks.link;
  if (linkType === undefined) return null;
  const link = getMarkRange(tr.doc.resolve(pos), linkType);
  // Only strictly inside: right after typing or clicking past a link it stays rendered.
  if (link === undefined || pos <= link.from || pos >= link.to) return null;
  const href = String(
    tr.doc.nodeAt(link.from)?.marks.find((m) => m.type === linkType)?.attrs
      .href ?? "",
  );
  const suffix = `](${href})`;
  tr.removeMark(link.from, link.to, linkType);
  tr.insertText(suffix, link.to);
  tr.insertText("[", link.from);
  return { from: link.from, to: link.to + 1 + suffix.length };
}

/** The document with any revealed link turned back into a link, for saving. */
export function docForSave(state: EditorState): ProseMirrorNode {
  const revealed = linkRevealKey.getState(state);
  if (revealed === null || revealed === undefined) return state.doc;
  const tr = state.tr;
  hide(tr, revealed);
  return tr.doc;
}

/** Obsidian-style links: the cursor inside a link shows its `[text](url)` syntax for editing. */
export const LinkReveal = Extension.create({
  name: "linkReveal",
  addProseMirrorPlugins() {
    return [
      new Plugin<Range | null>({
        key: linkRevealKey,
        state: {
          init: () => null,
          apply(tr, value) {
            const meta = tr.getMeta(linkRevealKey) as Range | null | undefined;
            if (meta !== undefined) return meta;
            if (value === null) return null;
            // Text typed right outside the brackets is not part of the link syntax.
            return {
              from: tr.mapping.map(value.from, 1),
              to: tr.mapping.map(value.to, -1),
            };
          },
        },
        appendTransaction(transactions, _oldState, state) {
          if (!transactions.some((t) => t.docChanged || t.selectionSet))
            return null;
          const tr = state.tr;
          let revealed = linkRevealKey.getState(state) ?? null;
          const cursor = state.selection;
          const cursorInside =
            revealed !== null &&
            cursor.empty &&
            cursor.from >= revealed.from &&
            cursor.from <= revealed.to;
          if (revealed !== null && !cursorInside) {
            hide(tr, revealed);
            revealed = null;
            tr.setMeta(linkRevealKey, null);
          }
          if (revealed === null && tr.selection.empty) {
            const range = reveal(tr, tr.selection.from);
            if (range !== null) tr.setMeta(linkRevealKey, range);
          }
          if (tr.getMeta(linkRevealKey) === undefined) return null;
          return tr.setMeta("addToHistory", false);
        },
      }),
    ];
  },
});
