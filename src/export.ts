import type { Schema } from "@tiptap/pm/model";
import {
  getHTMLFromFragment,
  type Editor,
  type JSONContent,
} from "@tiptap/react";
import {
  pickExportPath,
  readMarkdown,
  writeExport,
  type ProjectEntry,
} from "./documents";
import { imageBytes, mime } from "./images";
import { docForSave } from "./link-reveal";
import { FRONTMATTER_LANGUAGE, fromMarkdownFile } from "./markdown-editor";
import { diagramSvg } from "./mermaid";
import { sortByOrder } from "./order";

export type ExportFormat = "html" | "pdf" | "docx";

/** As named in the palette. */
export const EXPORT_FORMATS: [string, ExportFormat][] = [
  ["HTML", "html"],
  ["PDF", "pdf"],
  ["DOCX", "docx"],
];

/** One file of the export, as the editor's document JSON. */
export interface Chapter {
  file: string;
  doc: JSONContent;
}

// [[name]] or [[name|text]], the syntax wiki-links.ts highlights.
const WIKI_LINK = /\[\[([^[\]|\n]+)(?:\|([^[\]\n]*))?\]\]/g;

/** The document without its frontmatter, and with [[links]] as plain text. */
export function clean(node: JSONContent): JSONContent {
  if (node.type === "codeBlock") return node;
  const content = node.content
    ?.filter(
      (child) =>
        !(
          child.type === "codeBlock" &&
          child.attrs?.language === FRONTMATTER_LANGUAGE
        ),
    )
    .map(clean);
  const code = node.marks?.some((mark) => mark.type === "code") ?? false;
  const text =
    node.text === undefined || code
      ? node.text
      : node.text.replace(
          WIKI_LINK,
          (_, name: string, alias?: string) => alias?.trim() || name.trim(),
        );
  return {
    ...node,
    ...(content !== undefined && { content }),
    ...(text !== undefined && { text }),
  };
}

/** The `.md` files of a Livro folder, in its manual order (subfolders in place). */
export function bookFiles(folder: ProjectEntry, order: string[]): string[] {
  const walk = (entries: ProjectEntry[], prefix: string): string[] =>
    sortByOrder(entries, prefix, order).flatMap((entry) =>
      entry.kind === "folder"
        ? walk(entry.children, `${prefix}${entry.name}/`)
        : /\.md$/i.test(entry.name)
          ? [entry.path]
          : [],
    );
  return folder.kind === "folder" ? walk(folder.children, "") : [];
}

function base64(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < view.length; i += 0x8000)
    binary += String.fromCharCode(...view.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Project images become data URIs; remote or missing ones become their link or text. */
async function embedImage(
  img: HTMLImageElement,
  root: string | null,
  file: string,
): Promise<void> {
  const src = img.getAttribute("src") ?? "";
  if (/^data:/i.test(src)) return;
  try {
    const bytes = await imageBytes(root, file, src);
    img.setAttribute("src", `data:${mime(src)};base64,${base64(bytes)}`);
  } catch {
    const remote = /^https?:/i.test(src);
    const fallback = document.createElement(remote ? "a" : "span");
    if (remote) fallback.setAttribute("href", src);
    fallback.textContent = img.getAttribute("alt") || src;
    img.replaceWith(fallback);
  }
}

/** A mermaid block becomes its diagram; the code stays when it can't be drawn. */
async function drawDiagram(code: Element): Promise<void> {
  try {
    const svg = await diagramSvg(code.textContent);
    const figure = document.createElement("figure");
    figure.className = "ogam-diagram";
    figure.innerHTML = svg;
    code.parentElement?.replaceWith(figure);
  } catch {
    // The code block is exported as is.
  }
}

/** The chapters as HTML, one `<section>` each, with images embedded. */
export async function chaptersHtml(
  chapters: Chapter[],
  schema: Schema,
  root: string | null,
): Promise<string> {
  const sections = await Promise.all(
    chapters.map(async ({ file, doc }) => {
      // A template is inert: images don't load and scripts don't run while it is built.
      const box = document.createElement("template");
      const fragment = schema.nodeFromJSON(clean(doc)).content;
      box.innerHTML = `<section class="ogam-chapter">${getHTMLFromFragment(fragment, schema)}</section>`;
      await Promise.all([
        ...[...box.content.querySelectorAll("img")].map((img) =>
          embedImage(img, root, file),
        ),
        ...[...box.content.querySelectorAll("pre > code.language-mermaid")].map(
          drawDiagram,
        ),
      ]);
      return box.innerHTML;
    }),
  );
  return sections.join("\n");
}

// A light, serif reading style; the app's dark UI is not exported.
export const EXPORT_CSS = `
.ogam-export { font-family: Charter, "Iowan Old Style", Georgia, serif; font-size: 12pt; line-height: 1.6; color: #1f2937; background: #fff; max-width: 42rem; margin: 0 auto; padding: 3rem 1.5rem; }
.ogam-export h1, .ogam-export h2, .ogam-export h3, .ogam-export h4, .ogam-export h5, .ogam-export h6 { font-family: "Inter Variable", ui-sans-serif, system-ui, sans-serif; line-height: 1.25; margin: 1.6em 0 0.6em; font-weight: 600; }
.ogam-export h1 { font-size: 2em; } .ogam-export h2 { font-size: 1.5em; } .ogam-export h3 { font-size: 1.25em; } .ogam-export h4, .ogam-export h5, .ogam-export h6 { font-size: 1em; }
.ogam-export p, .ogam-export ul, .ogam-export ol, .ogam-export blockquote, .ogam-export pre, .ogam-export table, .ogam-export figure { margin: 0 0 1em; }
.ogam-export ul { list-style: disc; padding-left: 1.5em; } .ogam-export ol { list-style: decimal; padding-left: 1.5em; }
.ogam-export ul[data-type="taskList"] { list-style: none; padding-left: 0; }
.ogam-export ul[data-type="taskList"] li { display: flex; gap: 0.5em; } .ogam-export ul[data-type="taskList"] li > div > p { margin: 0; }
.ogam-export a { color: #4f46e5; }
.ogam-export blockquote { border-left: 3px solid #d4d4d8; padding-left: 1em; color: #52525b; font-style: italic; }
.ogam-export code { font-family: ui-monospace, Menlo, monospace; font-size: 0.9em; background: #f4f4f5; padding: 0.1em 0.3em; border-radius: 3px; }
.ogam-export pre { background: #f4f4f5; padding: 0.8em 1em; border-radius: 4px; overflow-x: auto; white-space: pre-wrap; }
.ogam-export pre code { background: none; padding: 0; }
.ogam-export table { border-collapse: collapse; width: 100%; }
.ogam-export th, .ogam-export td { border: 1px solid #d4d4d8; padding: 0.4em 0.6em; text-align: left; vertical-align: top; }
.ogam-export th { background: #f4f4f5; } .ogam-export td p, .ogam-export th p { margin: 0; }
.ogam-export hr { border: none; border-top: 1px solid #d4d4d8; margin: 2em 0; }
.ogam-export img, .ogam-export svg { max-width: 100%; height: auto; }
.ogam-export figure { text-align: center; }
.ogam-chapter + .ogam-chapter { break-before: page; }
@media print { .ogam-export { max-width: none; padding: 0; } .ogam-export h1, .ogam-export h2, .ogam-export h3 { break-after: avoid; } }
`;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** A self-contained HTML file. */
export function htmlFile(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${EXPORT_CSS}</style>
</head>
<body class="ogam-export">
${body}
</body>
</html>
`;
}

const PRINT_ID = "ogam-print";
// Only the export shows on paper; the app stays as it is on screen.
const PRINT_CSS = `
#${PRINT_ID} { display: none; }
@page { margin: 2cm; }
@media print {
  html, body { background: #fff !important; height: auto !important; overflow: visible !important; }
  body > *:not(#${PRINT_ID}) { display: none !important; }
  #${PRINT_ID} { display: block; }
}
`;

/** Opens the print dialog (where macOS offers "Salvar como PDF") for `body`. */
export async function printHtml(body: string): Promise<void> {
  // shortcut: the print copy stays hidden in the page until the next print, since the native dialog doesn't say when it closes; fine unless books get huge
  document.getElementById(PRINT_ID)?.remove();
  const box = document.createElement("div");
  box.id = PRINT_ID;
  box.className = "ogam-export";
  box.innerHTML = `<style>${EXPORT_CSS}${PRINT_CSS}</style>${body}`;
  document.body.append(box);
  // Images decode before the page is laid out for print.
  await Promise.all(
    [...box.querySelectorAll("img")].map((img) =>
      Promise.resolve()
        .then(() => img.decode())
        .catch(() => undefined),
    ),
  );
  // In Tauri on macOS this goes through the webview's native print (core:webview:allow-print).
  window.print();
}

/**
 * Exports `files` as one document: the open file from the editor (unsaved
 * edits included), the others read from disk. `target` is the default path
 * without extension; PDF goes through the print dialog instead.
 */
export async function exportFiles(
  editor: Editor,
  format: ExportFormat,
  files: string[],
  open: string,
  root: string | null,
  target: string,
): Promise<void> {
  const chapters: Chapter[] = await Promise.all(
    files.map(async (file) => ({
      file,
      doc:
        file === open
          ? docForSave(editor.state).toJSON()
          : (editor.markdown?.parse(
              fromMarkdownFile(await readMarkdown(file)),
            ) ?? { type: "doc" }),
    })),
  );
  if (format === "pdf") {
    await printHtml(await chaptersHtml(chapters, editor.schema, root));
    return;
  }
  const picked = await pickExportPath(`${target}.${format}`, format);
  if (picked === null) return;
  const title = target.split(/[\\/]/).pop() ?? target;
  const bytes =
    format === "html"
      ? new TextEncoder().encode(
          htmlFile(title, await chaptersHtml(chapters, editor.schema, root)),
        )
      : await (await import("./export-docx")).docxBytes(chapters, root, title);
  await writeExport(picked, bytes);
}
