import { Placeholder } from "@tiptap/extensions";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Markdown } from "@tiptap/markdown";
import { Extension, InputRule, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { CommentHighlights } from "./comments";
import { docForSave, LinkReveal } from "./link-reveal";
import { HeadingFolds } from "./folds";
import { Images } from "./images";
import { serializeMinimal } from "./markdown-escape";
import { MermaidDiagrams } from "./mermaid";
import { SearchHighlights } from "./search";
import { tableExtensions } from "./tables";
import { unescapeWikiLinks, WikiLinks } from "./wiki-links";
import { WritingModesExtension } from "./writing-modes";
import { Spellcheck } from "./spellcheck";
import { MultiCursor } from "./multicursor";

// Typing [text](url) turns into a link showing only the text, like the other Markdown shortcuts.
const MarkdownLinkInput = Extension.create({
  name: "markdownLinkInput",
  addInputRules() {
    return [
      new InputRule({
        find: /\[([^\]]+)\]\(([^)\s]+)\)$/,
        handler: ({ state, range, match }) => {
          const [, text = "", href = ""] = match;
          const link = state.schema.marks.link?.create({ href });
          if (link === undefined) return;
          state.tr.replaceWith(
            range.from,
            range.to,
            state.schema.text(text, [link]),
          );
          state.tr.removeStoredMark(link);
        },
      }),
    ];
  },
});

// Underline has no Markdown syntax, so it is disabled to keep files pure Markdown.
export const editorExtensions = [
  StarterKit.configure({
    underline: false,
    link: { openOnClick: false, autolink: true },
    // The frontmatter is a code block too, so it is not spell-checked either.
    codeBlock: { HTMLAttributes: { spellcheck: "false" } },
    code: { HTMLAttributes: { spellcheck: "false" } },
  }),
  Markdown,
  Images,
  MarkdownLinkInput,
  LinkReveal,
  CommentHighlights,
  SearchHighlights,
  HeadingFolds,
  ...tableExtensions,
  MermaidDiagrams,
  WikiLinks,
  WritingModesExtension,
  Spellcheck,
  MultiCursor,
  // GFM task lists (- [ ] / - [x]); without them the boxes were dropped on save.
  TaskList,
  TaskItem.configure({ nested: true }),
  Placeholder.configure({ placeholder: "Comece a escrever…" }),
];

// YAML frontmatter is edited as a code block with this language and restored on save.
export const FRONTMATTER_LANGUAGE = "yaml-frontmatter";
const FRONTMATTER = /^---\n([\s\S]*?\n)?---(?:\n|$)/;
const FRONTMATTER_BLOCK = new RegExp(
  "^```" + FRONTMATTER_LANGUAGE + "\\n([\\s\\S]*?)\\n?```(?:\\n+|$)",
);

/** Markdown from disk, ready for the editor. */
export function fromMarkdownFile(markdown: string): string {
  const match = FRONTMATTER.exec(markdown);
  if (match === null) return markdown;
  const yaml = (match[1] ?? "").replace(/\n$/, "");
  const body = markdown.slice(match[0].length).replace(/^\n+/, "");
  // shortcut: a YAML value containing ``` breaks the fence, switch to a custom node if that shows up
  return `\`\`\`${FRONTMATTER_LANGUAGE}\n${yaml}\n\`\`\`\n\n${body}`;
}

/**
 * Markdown as it goes to disk, ending in exactly one newline: the serializer drops it,
 * and the editor's trailing empty paragraph (after a heading or code block) adds extra ones.
 */
export function toMarkdownFile(editor: Editor): string {
  const doc = docForSave(editor.state).toJSON();
  const markdown = serializeMinimal(editor, doc);
  const match = FRONTMATTER_BLOCK.exec(markdown);
  const restored =
    match === null
      ? markdown
      : restoreFrontmatter(match[1] ?? "", markdown.slice(match[0].length));
  return unwrapSelfLinks(restored).replace(/\n*$/, "\n");
}

// The serializer writes autolinks as [url](url); keep them bare, as GFM reads them back as links.
const SELF_LINK = /\[([^\]\s()[]+)\]\((?:http:\/\/)?\1\)/g;
const FENCED_CODE = /(^```[\s\S]*?^```$)/m;

function unwrapSelfLinks(markdown: string): string {
  // shortcut: inline `code` is not skipped, only fenced blocks; refine if a self-link in inline code shows up
  return markdown
    .split(FENCED_CODE)
    .map((part, index) =>
      index % 2 === 1 ? part : unescapeWikiLinks(part.replace(SELF_LINK, "$1")),
    )
    .join("");
}

function restoreFrontmatter(yaml: string, body: string): string {
  const frontmatter = `---\n${yaml === "" ? "" : `${yaml}\n`}---\n`;
  return body === "" ? frontmatter : `${frontmatter}\n${body}`;
}
