import { Extension } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import {
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { docText, type Range } from "./comments";

export interface SearchQuery {
  text: string;
  caseSensitive: boolean;
  wholeWord: boolean;
}

interface SearchState {
  query: SearchQuery;
  matches: Range[];
  current: number;
}

const searchKey = new PluginKey<SearchState>("search");

const EMPTY: SearchQuery = { text: "", caseSensitive: false, wholeWord: false };

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Every occurrence of the query, in document order. */
export function findMatches(doc: ProseMirrorNode, query: SearchQuery): Range[] {
  if (query.text === "") return [];
  const { text, pos } = docText(doc);
  const word = query.wholeWord ? "(?<![\\p{L}\\p{N}_])" : "";
  const end = query.wholeWord ? "(?![\\p{L}\\p{N}_])" : "";
  const flags = query.caseSensitive ? "gu" : "giu";
  const pattern = new RegExp(word + escape(query.text) + end, flags);
  return [...text.matchAll(pattern)].map((match) => ({
    from: pos[match.index],
    to: pos[match.index + match[0].length - 1] + 1,
  }));
}

/** The match at or after `from`, so typing keeps the selection in place. */
function nearest(matches: Range[], from: number): number {
  const index = matches.findIndex((m) => m.from >= from);
  return index === -1 ? 0 : index;
}

export function searchState(state: EditorState): SearchState {
  return searchKey.getState(state) ?? { query: EMPTY, matches: [], current: 0 };
}

/** Runs a new query (an empty text clears the highlights). */
export function setSearch(state: EditorState, query: SearchQuery): Transaction {
  return state.tr.setMeta(searchKey, { query }).setMeta("addToHistory", false);
}

/** Moves to the next (1) or previous (-1) match and selects it. */
export function stepSearch(state: EditorState, step: 1 | -1): Transaction {
  const { matches, current } = searchState(state);
  const tr = state.tr.setMeta("addToHistory", false);
  if (matches.length === 0) return tr;
  const next = (current + step + matches.length) % matches.length;
  return selectMatch(tr.setMeta(searchKey, { current: next }), matches[next]);
}

function selectMatch(tr: Transaction, match: Range): Transaction {
  return tr
    .setSelection(TextSelection.create(tr.doc, match.from, match.to))
    .scrollIntoView();
}

/** Replaces the current match and moves to the next one. */
export function replaceCurrent(
  state: EditorState,
  replacement: string,
): Transaction {
  const { matches, current } = searchState(state);
  const match = matches[current];
  if (match === undefined) return state.tr;
  return state.tr.insertText(replacement, match.from, match.to);
}

/** Replaces every match in one step, so a single undo restores them all. */
export function replaceAll(
  state: EditorState,
  replacement: string,
): Transaction {
  const tr = state.tr;
  for (const match of [...searchState(state).matches].reverse())
    tr.insertText(replacement, match.from, match.to);
  return tr;
}

// Highlights are decorations, so searching never changes the Markdown.
export const SearchHighlights = Extension.create({
  name: "searchHighlights",
  addProseMirrorPlugins() {
    return [
      new Plugin<SearchState>({
        key: searchKey,
        state: {
          init: () => ({ query: EMPTY, matches: [], current: 0 }),
          apply(tr, value, _old, state) {
            const meta = tr.getMeta(searchKey) as
              { query?: SearchQuery; current?: number } | undefined;
            if (meta?.current !== undefined)
              return { ...value, current: meta.current };
            const query = meta?.query ?? value.query;
            if (meta?.query === undefined && !tr.docChanged) return value;
            const matches = findMatches(state.doc, query);
            const current = Math.min(
              nearest(matches, state.selection.from),
              Math.max(matches.length - 1, 0),
            );
            return { query, matches, current };
          },
        },
        props: {
          decorations(state) {
            const { matches, current } = searchState(state);
            if (matches.length === 0) return null;
            return DecorationSet.create(
              state.doc,
              matches.map((m, i) =>
                Decoration.inline(m.from, m.to, {
                  class:
                    i === current
                      ? "ogam-search ogam-search-current"
                      : "ogam-search",
                }),
              ),
            );
          },
        },
      }),
    ];
  },
});
