import { Extension } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import {
  Plugin,
  PluginKey,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { docText } from "./comments";

/** The project's `.md` files and the open file, which links resolve against. */
export interface LinkTargets {
  files: string[];
  from: string | null;
}

interface LinkState {
  targets: LinkTargets | null;
  decorations: DecorationSet;
}

// [[name]] or [[name|text]], as parsed by links.rs.
const WIKI_LINK = /\[\[([^[\]|\n]+)(?:\|[^[\]\n]*)?\]\]/g;

// The serializer escapes every [ ] _ * ~ ` in text: \[\[nome\_x\]\] is written back as [[nome_x]].
const ESCAPED_LINK = /\\\[\\\[((?:\\[^[\]]|[^\\[\]\n])+)\\\]\\\]/g;

/** Markdown with `[[...]]` links as typed, without the serializer's backslashes. */
// shortcut: a link inside inline `code` is unescaped too, skip code spans if that shows up
export function unescapeWikiLinks(markdown: string): string {
  return markdown.replace(
    ESCAPED_LINK,
    (_, inner: string) => `[[${inner.replace(/\\(.)/g, "$1")}]]`,
  );
}

const linksKey = new PluginKey<LinkState>("wikiLinks");

function folder(path: string): string {
  return path.replace(/[\\/][^\\/]*$/, "");
}

function stem(path: string): string {
  return (path.split(/[\\/]/).pop() ?? path).replace(/\.md$/i, "");
}

/**
 * The file `name` points to: same file name without `.md`, ignoring case,
 * preferring the folder of `from`, then the shortest path (like links.rs).
 */
export function resolveLink(
  { files, from }: LinkTargets,
  name: string,
): string | null {
  const key = name.trim().toLowerCase();
  const candidates = files.filter((f) => stem(f).toLowerCase() === key);
  const near =
    from === null
      ? undefined
      : candidates.find((f) => folder(f) === folder(from));
  return near ?? candidates.sort((a, b) => a.length - b.length)[0] ?? null;
}

function decorate(
  doc: ProseMirrorNode,
  targets: LinkTargets | null,
): DecorationSet {
  if (targets === null) return DecorationSet.empty;
  const { text, pos } = docText(doc);
  const decorations: Decoration[] = [];
  for (const match of text.matchAll(WIKI_LINK)) {
    const name = (match[1] ?? "").trim();
    if (name === "") continue;
    const start = match.index;
    const end = start + match[0].length;
    const missing = resolveLink(targets, name) === null;
    const at = (i: number) => pos[i] ?? 0;
    decorations.push(
      Decoration.inline(at(start), at(end - 1) + 1, {
        class: missing
          ? "ogam-wikilink ogam-wikilink-missing"
          : "ogam-wikilink",
        "data-wikilink": name,
      }),
      Decoration.inline(at(start), at(start + 1) + 1, {
        class: "ogam-wikilink-bracket",
      }),
      Decoration.inline(at(end - 2), at(end - 1) + 1, {
        class: "ogam-wikilink-bracket",
      }),
    );
  }
  return DecorationSet.create(doc, decorations);
}

/** Sets the files links resolve against; null (outside a project) leaves them plain text. */
export function setLinkTargets(
  state: EditorState,
  targets: LinkTargets | null,
): Transaction {
  return state.tr.setMeta(linksKey, targets).setMeta("addToHistory", false);
}

/** The `[[` being typed before the cursor and the name typed so far, for autocomplete. */
export function linkQuery(
  state: EditorState,
): { from: number; query: string } | null {
  const { $from, empty } = state.selection;
  if (!empty || linksKey.getState(state)?.targets == null) return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, "\n", "\n");
  const match = /\[\[([^[\]|\n]*)$/.exec(before);
  if (match === null) return null;
  return { from: $from.pos - (match[1] ?? "").length, query: match[1] ?? "" };
}

// Set by the autocomplete popup while open; returns true when it handled the key.
const keyHandlers = new WeakMap<
  EditorView,
  (event: KeyboardEvent) => boolean
>();

/** Lets the autocomplete popup take keys (arrows, Enter, Esc) before the editor. */
export function handleLinkKeys(
  view: EditorView,
  handler: ((event: KeyboardEvent) => boolean) | null,
) {
  if (handler === null) keyHandlers.delete(view);
  else keyHandlers.set(view, handler);
}

// Links are decorations: the Markdown keeps its literal [[...]] text.
export const WikiLinks = Extension.create({
  name: "wikiLinks",
  addProseMirrorPlugins() {
    return [
      new Plugin<LinkState>({
        key: linksKey,
        state: {
          init: () => ({ targets: null, decorations: DecorationSet.empty }),
          apply(tr, value) {
            const meta = tr.getMeta(linksKey) as LinkTargets | null | undefined;
            if (meta === undefined && !tr.docChanged) return value;
            const targets = meta === undefined ? value.targets : meta;
            return { targets, decorations: decorate(tr.doc, targets) };
          },
        },
        props: {
          decorations: (state) => linksKey.getState(state)?.decorations,
          handleKeyDown: (view, event) =>
            keyHandlers.get(view)?.(event) ?? false,
        },
      }),
    ];
  },
});

/** The start of a linked file as plain text, for the hover preview. */
export function previewText(markdown: string, limit = 240): string {
  const text = markdown
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/^```[\s\S]*?^```/gm, "")
    .replace(/^\s*#[^\n]*\n/, "")
    .replace(/\[\[([^[\]|\n]+)\|([^[\]\n]*)\]\]/g, "$2")
    .replace(/\[\[([^[\]\n]+)\]\]/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:[-*+]|\d+\.|>|#+)\s+/gm, "")
    .replace(/[*_~`|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > limit ? `${text.slice(0, limit).trimEnd()}…` : text;
}
