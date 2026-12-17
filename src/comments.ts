import { Extension } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Comment } from "./documents";

export type Range = { from: number; to: number };

const CONTEXT = 32;

/**
 * Start index of `quote` in `text`, picking the occurrence whose surroundings
 * best match `prefix` and `suffix`; `null` when the quote is gone.
 */
export function findAnchor(
  text: string,
  quote: string,
  prefix: string,
  suffix: string,
): number | null {
  if (quote === "") return null;
  let best: number | null = null;
  let bestScore = -1;
  for (let i = text.indexOf(quote); i !== -1; i = text.indexOf(quote, i + 1)) {
    let score = 0;
    while (
      score < prefix.length &&
      text[i - 1 - score] === prefix[prefix.length - 1 - score]
    )
      score++;
    const end = i + quote.length;
    for (let j = 0; j < suffix.length && text[end + j] === suffix[j]; j++)
      score++;
    if (score > bestScore) [best, bestScore] = [i, score];
  }
  return best;
}

/** The document's text, a newline before each textblock, with the position of each character. */
export function docText(doc: ProseMirrorNode): { text: string; pos: number[] } {
  let text = "";
  const pos: number[] = [];
  doc.descendants((node, at) => {
    if (node.isText) {
      text += node.text ?? "";
      for (let i = 0; i < (node.text ?? "").length; i++) pos.push(at + i);
    } else if (node.isTextblock && text !== "") {
      text += "\n";
      pos.push(at);
    }
  });
  return { text, pos };
}

/** The selected passage with its surroundings, as stored in a comment. */
export function quoteSelection(state: EditorState) {
  const { from, to } = state.selection;
  const { text, pos } = docText(state.doc);
  const index = (p: number) => {
    const i = pos.findIndex((q) => q >= p);
    return i === -1 ? text.length : i;
  };
  const start = index(from);
  const end = index(to);
  return {
    quote: text.slice(start, end),
    prefix: text.slice(Math.max(0, start - CONTEXT), start),
    suffix: text.slice(end, end + CONTEXT),
  };
}

type Anchors = { comments: Comment[]; anchors: Map<string, Range> };

const commentsKey = new PluginKey<Anchors>("comments");

function anchorAll(doc: ProseMirrorNode, comments: Comment[]): Anchors {
  const { text, pos } = docText(doc);
  const anchors = new Map<string, Range>();
  for (const c of comments) {
    const start = findAnchor(text, c.quote, c.prefix, c.suffix);
    if (start === null) continue;
    const last = pos[start + c.quote.length - 1] ?? 0;
    anchors.set(c.id, { from: pos[start] ?? 0, to: last + 1 });
  }
  return { comments, anchors };
}

/** Where each comment's passage is now; comments missing here have no anchor. */
export function commentAnchors(state: EditorState): Map<string, Range> {
  return commentsKey.getState(state)?.anchors ?? new Map<string, Range>();
}

/** Replaces the comments shown in the editor. */
export function setComments(state: EditorState, comments: Comment[]) {
  return state.tr.setMeta(commentsKey, comments).setMeta("addToHistory", false);
}

// Highlights are decorations, not marks, so the Markdown on disk never changes.
export const CommentHighlights = Extension.create({
  name: "commentHighlights",
  addProseMirrorPlugins() {
    return [
      new Plugin<Anchors>({
        key: commentsKey,
        state: {
          init: () => ({ comments: [], anchors: new Map() }),
          apply(tr, value, _old, state) {
            const meta = tr.getMeta(commentsKey) as Comment[] | undefined;
            if (meta !== undefined) return anchorAll(state.doc, meta);
            // shortcut: re-finds every quote on each edit, switch to mapping if long documents get slow
            return tr.docChanged ? anchorAll(state.doc, value.comments) : value;
          },
        },
        props: {
          decorations(state) {
            const value = commentsKey.getState(state);
            if (value === undefined) return null;
            return DecorationSet.create(
              state.doc,
              value.comments.flatMap((c) => {
                const range = value.anchors.get(c.id);
                if (range === undefined || c.resolved) return [];
                return [
                  Decoration.inline(range.from, range.to, {
                    class: "ogam-comment",
                  }),
                ];
              }),
            );
          },
        },
      }),
    ];
  },
});

/** "agora", "há 5 min", "há 2 h" or the date. */
export function relativeTime(iso: string, now = Date.now()): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  if (minutes < 24 * 60) return `há ${Math.floor(minutes / 60)} h`;
  return new Date(iso).toLocaleDateString("pt-BR");
}
