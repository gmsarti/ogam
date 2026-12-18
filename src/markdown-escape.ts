import type { Editor, JSONContent } from "@tiptap/react";

/**
 * @tiptap/markdown backslash-escapes every `\ ` * _ [ ] ~` and turns `& < >` into entities,
 * so saving rewrites `a [b] c` as `a \[b\] c`. Here text is escaped only where it would
 * otherwise read back as Markdown, and every result is checked by parsing it again.
 */

// "loose" treats an unknown neighbour (the edge of a text node) as a space, "careful" as text
// that could form syntax; "library" is @tiptap/markdown's own escaping, the last fallback.
type Mode = "loose" | "careful" | "library";
let mode: Mode = "library";

const PUNCTUATION = /[!-/:-@[-`{-~]/;
const SPACE = /\s/;
const WORD = /[\p{L}\p{N}]/u;

/** `text` with only the escapes it needs; `edgeIsSpace` is what lies beyond its ends. */
export function escapeText(text: string, edgeIsSpace: boolean): string {
  const isSpace = (c: string | undefined) =>
    c === undefined ? edgeIsSpace : SPACE.test(c);
  // In "loose" mode a delimiter with no partner of its kind in this text pairs with nothing.
  const alone = (c: string) => {
    if (!edgeIsSpace) return false;
    // Runs of `c` that could open or close: not standing between two spaces.
    const runs = [...text.matchAll(new RegExp(`\\${c}+`, "g"))].filter((m) => {
      const before = text[m.index - 1];
      const after = text[m.index + m[0].length];
      return !(
        before !== undefined &&
        after !== undefined &&
        SPACE.test(before) &&
        SPACE.test(after)
      );
    });
    return runs.length <= 1;
  };
  let out = "";
  for (let i = 0; i < text.length; i++) {
    if (i === 0) {
      // A text node may start a line: keep it from reading as a heading or a list.
      const block = /^(#{1,6}(?=\s|$)|\d{1,9}(?=[.)](\s|$))|[-+](?=\s|$))/.exec(
        text,
      );
      if (block !== null) {
        const marker = block[0];
        out += /^\d/.test(marker)
          ? `${marker}\\${text.charAt(marker.length)}`
          : `\\${marker}`;
        i += marker.length - 1 + (/^\d/.test(marker) ? 1 : 0);
        continue;
      }
    }
    const c = text.charAt(i);
    const next = text[i + 1];
    switch (c) {
      case "\\":
        // Only a backslash before punctuation reads as an escape.
        out +=
          next === undefined
            ? edgeIsSpace
              ? c
              : "\\\\"
            : PUNCTUATION.test(next)
              ? "\\\\"
              : c;
        break;
      case "`":
        out += alone(c) ? c : "\\`";
        break;
      case "*":
      case "_":
      case "~": {
        let start = i;
        while (start > 0 && text[start - 1] === c) start--;
        let end = i;
        while (end < text.length - 1 && text[end + 1] === c) end++;
        const before = text[start - 1];
        const after = text[end + 1];
        // A run between spaces opens and closes nothing; `_` inside a word neither (nome_arquivo).
        const inert =
          (alone(c) && !(start === 0 && isSpace(after))) ||
          (isSpace(before) && isSpace(after)) ||
          (c === "_" &&
            before !== undefined &&
            after !== undefined &&
            WORD.test(before) &&
            WORD.test(after));
        out += inert ? c : `\\${c}`;
        break;
      }
      case "[":
        out += bracketIsInert(text, i, edgeIsSpace) ? c : "\\[";
        break;
      case "&":
        // Only `&name;` / `&#123;` would read as an entity.
        out += /^&(#\d+|#x[\da-f]+|\w+);/i.test(text.slice(i)) ? "&amp;" : c;
        break;
      case "<":
        // Only `<tag`, `</`, `<!` and `<?` start HTML or an autolink.
        out +=
          next === undefined
            ? edgeIsSpace
              ? c
              : "&lt;"
            : /[A-Za-z/!?]/.test(next)
              ? "&lt;"
              : c;
        break;
      case ">":
        // At a line start it would open a quote.
        out += i === 0 && !edgeIsSpace ? "\\>" : c;
        break;
      default:
        out += c;
    }
  }
  return out;
}

// `[` only matters when its `]` is followed by `(`, `[` or `:` (link, reference), or as a task box.
function bracketIsInert(text: string, i: number, edgeIsSpace: boolean) {
  if (i === 0 && /^\[[ xX]\](\s|$)/.test(text)) return false;
  const close = text.indexOf("]", i + 1);
  if (close === -1) return edgeIsSpace;
  const after = text[close + 1];
  if (after === undefined) return edgeIsSpace;
  return !"([:".includes(after);
}

interface Manager {
  codeTypes: Set<string>;
  serialize(doc: JSONContent): string;
  parse(markdown: string): JSONContent;
  encodeTextForMarkdown(
    text: string,
    node: unknown,
    parentNode: unknown,
  ): string;
}

const patched = new WeakSet<Manager>();

function patch(manager: Manager) {
  if (patched.has(manager)) return;
  patched.add(manager);
  const library = manager.encodeTextForMarkdown.bind(manager);
  manager.encodeTextForMarkdown = (text, node, parentNode) => {
    if (mode === "library" || inCode(manager, node, parentNode))
      return library(text, node, parentNode);
    return escapeText(text, mode === "loose");
  };
}

// Same test as @tiptap/markdown: code blocks and code marks keep their text literal.
function inCode(manager: Manager, node: unknown, parentNode: unknown) {
  const parentType = (parentNode as { type?: string } | null)?.type;
  const marks = (node as { marks?: (string | { type: string })[] }).marks ?? [];
  return (
    (parentType !== undefined && manager.codeTypes.has(parentType)) ||
    marks.some((m) => manager.codeTypes.has(typeof m === "string" ? m : m.type))
  );
}

/** `doc` as Markdown with as few escapes as still read back as the same document. */
export function serializeMinimal(editor: Editor, doc: JSONContent): string {
  const manager = editor.markdown as unknown as Manager | undefined;
  if (manager === undefined) return editor.getMarkdown();
  patch(manager);
  const { schema } = editor;
  const target = schema.nodeFromJSON(doc);
  const reads = (markdown: string) =>
    schema.nodeFromJSON(manager.parse(markdown));
  const write = (m: Mode) => {
    mode = m;
    try {
      return manager.serialize(doc);
    } finally {
      mode = "library";
    }
  };
  // shortcut: up to 3 serializations and 3 parses per save; cache them if long files feel slow
  const loose = write("loose");
  if (reads(loose).eq(target)) return loose;
  const careful = write("careful");
  if (reads(careful).eq(target)) return careful;
  // Some documents never read back identically (normalized lists, dropped HTML): then
  // accept the minimal text if it reads like the library's own output.
  const strict = write("library");
  const reference = reads(strict);
  return reads(careful).eq(reference) ? careful : strict;
}
