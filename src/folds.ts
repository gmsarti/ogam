import { Extension } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import {
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Range } from "./comments";

export interface Heading {
  pos: number;
  level: number;
  text: string;
}

// Positions of the folded headings.
// shortcut: kept per open document and lost on reload, persist per file if wanted.
const foldKey = new PluginKey<number[]>("folds");

/** The document's top-level headings, in order. */
export function headings(doc: ProseMirrorNode): Heading[] {
  const list: Heading[] = [];
  doc.forEach((node, pos) => {
    if (node.type.name === "heading")
      list.push({
        pos,
        level: Number(node.attrs.level),
        text: node.textContent,
      });
  });
  return list;
}

/** What folding the heading at `pos` hides: up to the next heading of the same or higher level. */
export function foldRange(doc: ProseMirrorNode, pos: number): Range {
  const heading = doc.nodeAt(pos);
  const level = Number(heading?.attrs.level);
  const next = headings(doc).find((h) => h.pos > pos && h.level <= level);
  return {
    from: pos + (heading?.nodeSize ?? 0),
    to: next?.pos ?? doc.content.size,
  };
}

/** The heading whose section holds the cursor, or `null` before the first heading. */
export function sectionAt(state: EditorState): number | null {
  const head = state.selection.head;
  const before = headings(state.doc).filter((h) => h.pos < head);
  return before[before.length - 1]?.pos ?? null;
}

export function foldedHeadings(state: EditorState): number[] {
  return foldKey.getState(state) ?? [];
}

const hidden = (doc: ProseMirrorNode, pos: number, at: number) => {
  const range = foldRange(doc, pos);
  return at > range.from && at < range.to;
};

/** Replaces the folds; a cursor that would end up hidden moves to its outermost folded heading. */
export function setFolds(state: EditorState, folds: number[]): Transaction {
  const tr = state.tr.setMeta(foldKey, folds).setMeta("addToHistory", false);
  const outer = [...folds]
    .sort((a, b) => a - b)
    .find((pos) => hidden(state.doc, pos, state.selection.head));
  if (outer === undefined) return tr;
  const end = outer + (state.doc.nodeAt(outer)?.nodeSize ?? 2) - 1;
  return tr.setSelection(TextSelection.create(state.doc, end));
}

/** Folds (`true`) or unfolds (`false`) the heading at `pos`. */
export function foldHeading(
  state: EditorState,
  pos: number,
  fold: boolean,
): Transaction {
  const rest = foldedHeadings(state).filter((p) => p !== pos);
  return setFolds(state, fold ? [...rest, pos] : rest);
}

/** Folds or unfolds every heading. */
export function foldAll(state: EditorState, fold: boolean): Transaction {
  return setFolds(state, fold ? headings(state.doc).map((h) => h.pos) : []);
}

function chevron(
  view: EditorView,
  getPos: () => number | undefined,
  folded: boolean,
) {
  const button = document.createElement("button");
  button.type = "button";
  button.contentEditable = "false";
  button.className = "ogam-fold-toggle";
  button.title = folded ? "Expandir título" : "Recolher título";
  // Mouse only, kept out of the heading's name; the keyboard has Cmd+Alt+[ and ].
  button.ariaHidden = "true";
  button.tabIndex = -1;
  button.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  // On mousedown, so the editor keeps its selection and focus.
  button.addEventListener("mousedown", (event) => {
    event.preventDefault();
    const at = getPos();
    if (at === undefined) return;
    view.dispatch(foldHeading(view.state, at - 1, !folded));
  });
  return button;
}

// Folding only hides blocks with decorations, so the Markdown never changes.
export const HeadingFolds = Extension.create({
  name: "headingFolds",
  addProseMirrorPlugins() {
    return [
      new Plugin<number[]>({
        key: foldKey,
        state: {
          init: () => [],
          apply(tr, folds, _old, state) {
            const meta = tr.getMeta(foldKey) as number[] | undefined;
            if (meta === undefined && !tr.docChanged && !tr.selectionSet)
              return folds;
            const mapped =
              meta ??
              folds.flatMap((pos) => {
                const result = tr.mapping.mapResult(pos);
                return result.deletedAfter ? [] : [result.pos];
              });
            const tops = new Set(headings(state.doc).map((h) => h.pos));
            const head = state.selection.head;
            // A cursor moved into a folded section (find, undo, a comment) unfolds it.
            return [...new Set(mapped)].filter(
              (pos) => tops.has(pos) && !hidden(state.doc, pos, head),
            );
          },
        },
        props: {
          handleKeyDown(view, event) {
            if (!(event.metaKey || event.ctrlKey) || !event.altKey)
              return false;
            // By code: with Option held, macOS reports another character as the key.
            if (event.code !== "BracketLeft" && event.code !== "BracketRight")
              return false;
            const pos = sectionAt(view.state);
            if (pos === null) return false;
            view.dispatch(
              foldHeading(view.state, pos, event.code === "BracketLeft"),
            );
            return true;
          },
          decorations(state) {
            const folds = foldedHeadings(state);
            const decorations: Decoration[] = [];
            // shortcut: rebuilt on every render, map the set if long documents get slow
            for (const h of headings(state.doc)) {
              const folded = folds.includes(h.pos);
              decorations.push(
                Decoration.widget(
                  h.pos + 1,
                  (view, getPos) => chevron(view, getPos, folded),
                  {
                    side: -1,
                    key: `fold-${String(folded)}`,
                    ignoreSelection: true,
                    stopEvent: () => true,
                  },
                ),
              );
              if (!folded) continue;
              const node = state.doc.nodeAt(h.pos);
              decorations.push(
                Decoration.node(h.pos, h.pos + (node?.nodeSize ?? 0), {
                  class: "ogam-fold-closed",
                }),
              );
              const range = foldRange(state.doc, h.pos);
              state.doc.nodesBetween(range.from, range.to, (child, pos) => {
                decorations.push(
                  Decoration.node(pos, pos + child.nodeSize, {
                    class: "ogam-folded",
                  }),
                );
                return false;
              });
            }
            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});
