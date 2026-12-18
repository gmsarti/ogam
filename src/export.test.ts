import { Editor } from "@tiptap/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  pickExportPath,
  readAsset,
  readMarkdown,
  writeExport,
  type ProjectEntry,
} from "./documents";
import {
  bookFiles,
  chaptersHtml,
  exportFiles,
  htmlFile,
  printHtml,
  type Chapter,
} from "./export";
import { docxBytes, imageSize } from "./export-docx";
import { editorExtensions, fromMarkdownFile } from "./markdown-editor";
import { setSearch } from "./search";

vi.mock("./documents", () => ({
  readAsset: vi.fn(),
  saveAsset: vi.fn(),
  readMarkdown: vi.fn(),
  pickExportPath: vi.fn(),
  writeExport: vi.fn(),
}));
const mermaid = vi.hoisted(() => ({
  initialize: vi.fn(),
  render: vi.fn(() =>
    Promise.resolve({ svg: "<svg data-test='diagram'></svg>" }),
  ),
}));
vi.mock("mermaid", () => ({ default: mermaid }));

// A 2x1 PNG header is all imageSize and the data URI need.
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44,
  0x52, 0, 0, 0, 2, 0, 0, 0, 1, 8, 6, 0, 0, 0,
]);

const editors: Editor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
  vi.clearAllMocks();
  document.getElementById("ogam-print")?.remove();
});
beforeEach(() => {
  vi.mocked(readAsset).mockImplementation((_root, _file, src) =>
    src === "assets/foto.png"
      ? Promise.resolve(PNG.slice().buffer)
      : Promise.reject(new Error("missing")),
  );
});

function open(markdown: string): Editor {
  const editor = new Editor({
    extensions: editorExtensions,
    content: fromMarkdownFile(markdown),
    contentType: "markdown",
  });
  editors.push(editor);
  return editor;
}

const sample = `---
title: Segredo
tags: [rascunho]
---

# Capítulo

Texto com **negrito**, *itálico*, ~~riscado~~, \`código\`, [link](https://example.com) e [[Outro capítulo|outro]].

![Foto](assets/foto.png) ![Remota](https://example.com/x.png)

> citação

- [x] feito
- [ ] por fazer

| Nome | Valor |
| --- | --- |
| a | 1 |

\`\`\`mermaid
graph TD
  A --> B
\`\`\`
`;

function chapter(editor: Editor, file = "/p/livro/cap.md"): Chapter {
  return { file, doc: editor.getJSON() };
}

test("HTML drops the frontmatter and decorations and embeds project images", async () => {
  const editor = open(sample);
  // An active search decorates matches in the editor; the export must not carry it.
  editor.view.dispatch(
    setSearch(editor.state, {
      text: "Texto",
      caseSensitive: false,
      wholeWord: false,
    }),
  );
  const html = await chaptersHtml([chapter(editor)], editor.schema, "/p");

  expect(html).not.toContain("Segredo");
  expect(html).not.toContain("yaml");
  expect(html).not.toContain("ogam-search");
  expect(html).toContain("<h1>Capítulo</h1>");
  expect(html).toContain("<strong>negrito</strong>");
  expect(html).toContain("<s>riscado</s>");
  expect(html).toContain(">código</code>");
  expect(html).toContain('href="https://example.com"');
  expect(html).toContain(" e outro.");
  expect(html).not.toContain("[[");
  expect(html).toContain('src="data:image/png;base64,');
  expect(readAsset).toHaveBeenCalledWith(
    "/p",
    "/p/livro/cap.md",
    "assets/foto.png",
  );
  // Remote images are not fetched: they stay as a link.
  expect(html).toContain('<a href="https://example.com/x.png">Remota</a>');
  expect(html).toContain("<blockquote>");
  expect(html).toContain('data-type="taskList"');
  expect(html).toContain('data-checked="true"');
  expect(html).toContain("<table");
  expect(html).toContain("<td");
  expect(html).toContain('<svg data-test="diagram">');
  expect(html).not.toContain("language-mermaid");
});

test("a diagram that can't be drawn is exported as its code", async () => {
  mermaid.render.mockRejectedValueOnce(new Error("parse error"));
  const editor = open("```mermaid\ngraph TD\n  A -->\n```\n");
  const html = await chaptersHtml([chapter(editor)], editor.schema, "/p");
  expect(html).toContain("language-mermaid");
});

test("the HTML file is self-contained with each chapter in its section", async () => {
  const one = open("# Um\n");
  const two = open("# Dois\n");
  const body = await chaptersHtml(
    [chapter(one, "/p/l/um.md"), chapter(two, "/p/l/dois.md")],
    one.schema,
    "/p",
  );
  const file = htmlFile("Meu <Livro>", body);
  expect(file).toMatch(/^<!DOCTYPE html>/);
  expect(file).toContain("<title>Meu &lt;Livro&gt;</title>");
  expect(file).toContain("<style>");
  expect(file.indexOf("Um")).toBeLessThan(file.indexOf("Dois"));
  expect(file.match(/class="ogam-chapter"/g)).toHaveLength(2);
  expect(file).toContain(
    ".ogam-chapter + .ogam-chapter { break-before: page; }",
  );
});

test("Livro files follow the manual order, subfolders in place", () => {
  const folder: ProjectEntry = {
    kind: "folder",
    name: "livro",
    path: "/p/livro",
    children: [
      {
        kind: "folder",
        name: "parte",
        path: "/p/livro/parte",
        children: [
          { kind: "file", name: "a.md", path: "/p/livro/parte/a.md" },
          { kind: "file", name: "b.md", path: "/p/livro/parte/b.md" },
        ],
      },
      { kind: "file", name: "fim.md", path: "/p/livro/fim.md" },
      { kind: "file", name: "inicio.md", path: "/p/livro/inicio.md" },
    ],
  };
  expect(bookFiles(folder, ["inicio.md", "parte", "parte/b.md"])).toEqual([
    "/p/livro/inicio.md",
    "/p/livro/parte/b.md",
    "/p/livro/parte/a.md",
    "/p/livro/fim.md",
  ]);
});

test("printing shows only the export on paper", async () => {
  const print = vi.spyOn(window, "print").mockImplementation(() => {});
  await printHtml("<section class='ogam-chapter'><p>Olá</p></section>");
  const box = document.getElementById("ogam-print") as HTMLElement;
  expect(box.textContent).toContain("Olá");
  expect(box.innerHTML).toContain("@media print");
  expect(print).toHaveBeenCalledOnce();
  // A second print replaces the first copy.
  await printHtml("<p>De novo</p>");
  expect(document.querySelectorAll("#ogam-print")).toHaveLength(1);
});

/** The text of `name` inside a .docx (a zip), inflated with the platform's DecompressionStream. */
async function zipEntry(bytes: Uint8Array, name: string): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  // Central directory entries carry reliable sizes and the local header offset.
  for (let i = 0; i + 46 < bytes.length; i++) {
    if (view.getUint32(i, true) !== 0x02014b50) continue;
    const method = view.getUint16(i + 10, true);
    const size = view.getUint32(i + 20, true);
    const nameLength = view.getUint16(i + 28, true);
    const extra = view.getUint16(i + 30, true);
    const comment = view.getUint16(i + 32, true);
    const offset = view.getUint32(i + 42, true);
    if (decoder.decode(bytes.subarray(i + 46, i + 46 + nameLength)) !== name) {
      i += 45 + nameLength + extra + comment;
      continue;
    }
    const start =
      offset +
      30 +
      view.getUint16(offset + 26, true) +
      view.getUint16(offset + 28, true);
    const data = bytes.slice(start, start + size);
    if (method === 0) return decoder.decode(data);
    const stream = new ReadableStream<BufferSource>({
      start(controller) {
        controller.enqueue(data);
        controller.close();
      },
    }).pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(stream).text();
  }
  throw new Error(`${name} not found`);
}

test("DOCX is a valid package with headings, lists, tables, images and a page per chapter", async () => {
  const one = open(sample);
  const two = open("# Segundo\n\n1. um\n2. dois\n");
  const bytes = await docxBytes(
    [chapter(one), chapter(two, "/p/livro/dois.md")],
    "/p",
    "Livro",
  );
  expect([...bytes.subarray(0, 2)]).toEqual([0x50, 0x4b]);
  const xml = await zipEntry(bytes, "word/document.xml");
  expect(xml).toContain('w:val="Heading1"');
  expect(xml).toContain("Capítulo");
  expect(xml).toContain("Segundo");
  expect(xml).not.toContain("Segredo");
  expect(xml).toContain(" e outro.");
  expect(xml).toContain("<w:tbl>");
  expect(xml).toContain("☑ ");
  expect(xml).toContain('w:val="Quote"');
  expect(xml).toContain("<w:numPr>");
  expect(xml).toContain("Courier New");
  expect(xml).toContain("<w:drawing>");
  expect(xml).toContain("Remota");
  // One section per chapter: the second starts on a new page.
  expect(xml.match(/<w:sectPr/g)).toHaveLength(2);
  expect(xml.indexOf("Capítulo")).toBeLessThan(xml.indexOf("Segundo"));
});

test("image sizes come from PNG, GIF and JPEG headers", () => {
  expect(imageSize(PNG)).toEqual({ type: "png", width: 2, height: 1 });
  expect(
    imageSize(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 3, 0, 4, 0])),
  ).toEqual({ type: "gif", width: 3, height: 4 });
  const jpeg = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 5, 0, 6, 3, 0,
    0, 0,
  ]);
  expect(imageSize(jpeg)).toEqual({ type: "jpg", width: 6, height: 5 });
  expect(imageSize(new Uint8Array([1, 2, 3]))).toBeNull();
});

test("exporting asks where to save and writes the file; the open file comes from the editor", async () => {
  const editor = open("# Aberto\n");
  editor.commands.insertContent(" editado");
  vi.mocked(readMarkdown).mockResolvedValue("# Do disco\n");
  vi.mocked(pickExportPath).mockResolvedValue("/saida/livro.html");
  await exportFiles(
    editor,
    "html",
    ["/p/livro/um.md", "/p/livro/dois.md"],
    "/p/livro/um.md",
    "/p",
    "/p/livro",
  );
  expect(pickExportPath).toHaveBeenCalledWith("/p/livro.html", "html");
  expect(readMarkdown).toHaveBeenCalledWith("/p/livro/dois.md");
  expect(readMarkdown).not.toHaveBeenCalledWith("/p/livro/um.md");
  const [path, bytes] = vi.mocked(writeExport).mock.calls[0] ?? [];
  expect(path).toBe("/saida/livro.html");
  const html = new TextDecoder().decode(bytes);
  expect(html).toContain("<title>livro</title>");
  expect(html).toContain("editado");
  expect(html).toContain("Do disco");
});

test("cancelling the save dialog writes nothing", async () => {
  const editor = open("# Aberto\n");
  vi.mocked(pickExportPath).mockResolvedValue(null);
  await exportFiles(editor, "docx", ["/p/a.md"], "/p/a.md", "/p", "/p/a");
  expect(pickExportPath).toHaveBeenCalledWith("/p/a.docx", "docx");
  expect(writeExport).not.toHaveBeenCalled();
});
