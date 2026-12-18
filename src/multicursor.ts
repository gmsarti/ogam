import { Extension } from "@tiptap/react";
import {
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { Range } from "./comments";
import { findMatches } from "./search";

// ProseMirror has a single selection: the extra ranges live here and are drawn as decorations.
const multiKey = new PluginKey<Range[]>("multicursor");

const WORD = /[\p{L}\p{N}_]+/gu;
const MODIFIERS = ["Meta", "Control", "Shift", "Alt", "CapsLock", "Dead"];

/** The extra ranges, besides the real selection. */
export function extraRanges(state: EditorState): Range[] {
  return multiKey.getState(state) ?? [];
}

const overlaps = (a: Range, b: Range) => a.from < b.to && b.from < a.to;

function collapse(state: EditorState): Transaction {
  return state.tr.setMeta(multiKey, []).setMeta("addToHistory", false);
}

/**
 * Cmd+D: selects the word at the cursor, or adds the next occurrence of the
 * selected text (literal, case-sensitive, wrapping around); null when there is nothing to add.
 */
export function selectNext(state: EditorState): Transaction | null {
  const { from, to, $from, $to, empty } = state.selection;
  if (!$from.sameParent($to) || !$from.parent.isTextblock) return null;
  if (empty) {
    // Leaves become one character, so indexes are offsets in the block.
    const text = $from.parent.textBetween(
      0,
      $from.parent.content.size,
      "",
      "￼",
    );
    const word = [...text.matchAll(WORD)].find(
      (m) =>
        m.index <= $from.parentOffset &&
        $from.parentOffset <= m.index + m[0].length,
    );
    if (word === undefined) return null;
    const start = $from.start() + word.index;
    return state.tr
      .setSelection(
        TextSelection.create(state.doc, start, start + word[0].length),
      )
      .setMeta("addToHistory", false);
  }
  const taken = [...extraRanges(state), { from, to }];
  const text = state.doc.textBetween(from, to);
  const matches = findMatches(state.doc, {
    text,
    caseSensitive: true,
    wholeWord: false,
  }).filter(
    (m) =>
      state.doc.resolve(m.from).sameParent(state.doc.resolve(m.to)) &&
      !taken.some((r) => overlaps(r, m)),
  );
  const next = matches.find((m) => m.from >= to) ?? matches[0];
  if (next === undefined) return null;
  return state.tr
    .setMeta(multiKey, taken)
    .setSelection(TextSelection.create(state.doc, next.from, next.to))
    .scrollIntoView()
    .setMeta("addToHistory", false);
}

/** Runs Cmd+D on the view; the palette command uses it too. */
export function selectNextOccurrence(view: EditorView): void {
  const tr = selectNext(view.state);
  if (tr !== null) view.dispatch(tr);
}

type Edit = (state: EditorState, range: Range) => Range & { text: string };

/** Applies one edit to every range in one transaction, so one undo reverts it. */
function editAll(state: EditorState, edit: Edit): Transaction {
  const main = { from: state.selection.from, to: state.selection.to };
  const ranges = [...extraRanges(state), main].sort((a, b) => b.from - a.from);
  const tr = state.tr;
  // From the end backwards, so the original positions stay valid for each edit.
  const carets = ranges.map((range) => {
    const { from, to, text } = edit(state, range);
    if (from !== to || text !== "") tr.insertText(text, from, to);
    return {
      at: from + text.length,
      steps: tr.steps.length,
      main: range === main,
    };
  });
  const moved = carets.map((c) => ({
    ...c,
    at: tr.mapping.slice(c.steps).map(c.at),
  }));
  const primary = moved.find((c) => c.main)?.at ?? main.from;
  const extras = moved
    .filter((c) => !c.main && c.at !== primary)
    .map((c) => ({ from: c.at, to: c.at }))
    .filter((r, i, all) => all.findIndex((o) => o.from === r.from) === i);
  return tr
    .setSelection(TextSelection.create(tr.doc, primary))
    .setMeta(multiKey, extras)
    .scrollIntoView();
}

const insert =
  (text: string): Edit =>
  (_state, { from, to }) => ({ from, to, text });

// Deletes stay inside the textblock: a caret at its edge does nothing.
const remove =
  (forward: boolean): Edit =>
  (state, { from, to }) => {
    if (from !== to) return { from, to, text: "" };
    const $at = state.doc.resolve(from);
    if (forward && $at.parentOffset < $at.parent.content.size)
      return { from, to: from + 1, text: "" };
    if (!forward && $at.parentOffset > 0)
      return { from: from - 1, to, text: "" };
    return { from, to, text: "" };
  };

// Keys that keep the extra ranges: typing, deleting, modifiers alone, Cmd+D and paste.
function keepsRanges(event: KeyboardEvent): boolean {
  if (MODIFIERS.includes(event.key)) return true;
  if (event.metaKey || event.ctrlKey)
    return event.code === "KeyD" || event.code === "KeyV";
  return event.key.length === 1;
}

export const MultiCursor = Extension.create({
  name: "multiCursor",
  // Ahead of the default keymaps, so Backspace and Delete reach every range.
  priority: 1000,
  addProseMirrorPlugins() {
    return [
      new Plugin<Range[]>({
        key: multiKey,
        state: {
          init: () => [],
          apply(tr, ranges) {
            const meta = tr.getMeta(multiKey) as Range[] | undefined;
            if (meta !== undefined) return meta;
            if (ranges.length === 0) return ranges;
            // A plain cursor move (click, outline, arrows) goes back to one selection.
            if (tr.selectionSet && !tr.docChanged) return [];
            if (!tr.docChanged) return ranges;
            return ranges.flatMap((r) => {
              const from = tr.mapping.mapResult(r.from, 1);
              const to = tr.mapping.mapResult(r.to, -1);
              if (from.deleted || to.deleted) return [];
              return [{ from: from.pos, to: Math.max(from.pos, to.pos) }];
            });
          },
        },
        props: {
          handleKeyDown(view, event) {
            const command = event.metaKey || event.ctrlKey;
            if (
              command &&
              !event.shiftKey &&
              !event.altKey &&
              event.code === "KeyD"
            ) {
              event.preventDefault();
              selectNextOccurrence(view);
              return true;
            }
            const multi = extraRanges(view.state).length > 0;
            if (!multi) return false;
            if (event.key === "Backspace" || event.key === "Delete") {
              view.dispatch(
                editAll(view.state, remove(event.key === "Delete")),
              );
              return true;
            }
            if (keepsRanges(event)) return false;
            view.dispatch(collapse(view.state));
            return event.key === "Escape";
          },
          handleTextInput(view, _from, _to, text) {
            if (extraRanges(view.state).length === 0) return false;
            view.dispatch(editAll(view.state, insert(text)));
            return true;
          },
          handlePaste(view, event) {
            if (extraRanges(view.state).length === 0) return false;
            const text = event.clipboardData?.getData("text/plain") ?? "";
            // shortcut: multi-line or rich paste goes to the real selection only, split per line if asked for
            if (text === "" || text.includes("\n")) {
              view.dispatch(collapse(view.state));
              return false;
            }
            view.dispatch(editAll(view.state, insert(text)));
            return true;
          },
          handleDOMEvents: {
            mousedown(view) {
              if (extraRanges(view.state).length > 0)
                view.dispatch(collapse(view.state));
              return false;
            },
          },
          decorations(state) {
            const ranges = extraRanges(state);
            if (ranges.length === 0) return null;
            return DecorationSet.create(
              state.doc,
              ranges.flatMap((r) => [
                ...(r.from < r.to
                  ? [
                      Decoration.inline(r.from, r.to, {
                        class: "ogam-multi-selection",
                      }),
                    ]
                  : []),
                Decoration.widget(r.to, caret, {
                  side: 1,
                  ignoreSelection: true,
                }),
              ]),
            );
          },
        },
      }),
    ];
  },
});

function caret(): HTMLElement {
  const span = document.createElement("span");
  span.className = "ogam-multi-caret";
  return span;
}
