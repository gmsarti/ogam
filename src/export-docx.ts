import type { JSONContent } from "@tiptap/react";
import {
  AlignmentType,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type IParagraphOptions,
  type ParagraphChild,
} from "docx";
import { clean, type Chapter } from "./export";
import { imageBytes } from "./images";

type Block = Paragraph | Table;

interface Context {
  root: string | null;
  file: string;
  quote: boolean;
  list?: { level: number; instance: number | null; task: boolean };
  /** Each ordered list restarts its numbering with a new instance. */
  lists: { count: number };
}

const MONO = "Courier New";
const HEADINGS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
];
// Text width of an A4/Letter page with 1" margins, at 96 px per inch.
const MAX_IMAGE_WIDTH = 600;

type ImageSize = { type: "png" | "jpg" | "gif"; width: number; height: number };

/** Width and height from a PNG, GIF or JPEG header; null for other formats. */
export function imageSize(bytes: Uint8Array): ImageSize | null {
  const at = (i: number) => bytes[i] ?? 0;
  const be = (i: number) => (at(i) << 8) | at(i + 1);
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47)
    return {
      type: "png",
      width: (be(16) << 16) | be(18),
      height: (be(20) << 16) | be(22),
    };
  if (at(0) === 0x47 && at(1) === 0x49 && at(2) === 0x46)
    return {
      type: "gif",
      width: at(6) | (at(7) << 8),
      height: at(8) | (at(9) << 8),
    };
  if (at(0) !== 0xff || at(1) !== 0xd8) return null;
  // JPEG: walk the segments up to the frame header (SOF0–SOF15 but DHT, JPG, DAC).
  let i = 2;
  while (i + 8 < bytes.length && at(i) === 0xff) {
    const marker = at(i + 1);
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      ![0xc4, 0xc8, 0xcc].includes(marker)
    )
      return { type: "jpg", width: be(i + 7), height: be(i + 5) };
    i += 2 + be(i + 2);
  }
  return null;
}

function linkText(text: string, link: string): ExternalHyperlink {
  return new ExternalHyperlink({
    link,
    children: [new TextRun({ text, style: "Hyperlink" })],
  });
}

async function image(node: JSONContent, ctx: Context): Promise<ParagraphChild> {
  const src = String(node.attrs?.src ?? "");
  const alt = String(node.attrs?.alt ?? "");
  try {
    const data = new Uint8Array(await imageBytes(ctx.root, ctx.file, src));
    const size = imageSize(data);
    if (size === null) throw new Error("unsupported image");
    const scale = Math.min(1, MAX_IMAGE_WIDTH / size.width);
    return new ImageRun({
      type: size.type,
      data,
      transformation: {
        width: Math.round(size.width * scale),
        height: Math.round(size.height * scale),
      },
      altText: { name: alt || "imagem", description: alt, title: alt },
    });
  } catch {
    // Remote (never fetched), missing, SVG or WebP: the image is left as text.
    const text = alt || src;
    return /^https?:/i.test(src) ? linkText(text, src) : new TextRun(text);
  }
}

async function inline(
  node: JSONContent,
  ctx: Context,
): Promise<ParagraphChild[]> {
  if (node.type === "hardBreak") return [new TextRun({ text: "", break: 1 })];
  if (node.type === "image") return [await image(node, ctx)];
  if (node.type !== "text") return [];
  const has = (type: string) =>
    node.marks?.some((mark) => mark.type === type) ?? false;
  const href = node.marks?.find((mark) => mark.type === "link")?.attrs?.href;
  const run = new TextRun({
    text: node.text ?? "",
    // undefined, not false: an explicit false would override the paragraph style (a bold heading).
    bold: has("bold") || undefined,
    italics: has("italic") || undefined,
    strike: has("strike") || undefined,
    font: has("code") ? MONO : undefined,
    style: typeof href === "string" ? "Hyperlink" : undefined,
  });
  return [
    typeof href === "string"
      ? new ExternalHyperlink({ link: href, children: [run] })
      : run,
  ];
}

async function inlines(
  nodes: JSONContent[] | undefined,
  ctx: Context,
): Promise<ParagraphChild[]> {
  const runs = await Promise.all((nodes ?? []).map((n) => inline(n, ctx)));
  return runs.flat();
}

function paragraph(
  children: ParagraphChild[],
  ctx: Context,
  options: IParagraphOptions = {},
): Paragraph {
  return new Paragraph({
    ...options,
    children,
    ...(ctx.quote && { style: "Quote" }),
  });
}

async function listItem(item: JSONContent, ctx: Context): Promise<Block[]> {
  const list = ctx.list;
  const [first, ...rest] = item.content ?? [];
  if (list === undefined || first === undefined) return blocks(rest, ctx);
  const marker: IParagraphOptions = list.task
    ? { indent: { left: 360 * (list.level + 1) } }
    : list.instance === null
      ? { bullet: { level: list.level } }
      : {
          numbering: {
            reference: "ordered",
            level: list.level,
            instance: list.instance,
          },
        };
  const box = list.task ? [new TextRun(item.attrs?.checked ? "☑ " : "☐ ")] : [];
  const head =
    first.type === "paragraph"
      ? [
          paragraph(
            [...box, ...(await inlines(first.content, ctx))],
            ctx,
            marker,
          ),
        ]
      : await block(first, ctx);
  return [...head, ...(await blocks(rest, ctx))];
}

async function block(node: JSONContent, ctx: Context): Promise<Block[]> {
  switch (node.type) {
    case "heading": {
      const level = Number(node.attrs?.level ?? 1);
      return [
        paragraph(await inlines(node.content, ctx), ctx, {
          heading: HEADINGS[Math.min(Math.max(level, 1), 6) - 1],
        }),
      ];
    }
    case "paragraph":
      return [paragraph(await inlines(node.content, ctx), ctx)];
    case "blockquote":
      return blocks(node.content, { ...ctx, quote: true });
    case "bulletList":
    case "orderedList":
    case "taskList": {
      const list = {
        level: ctx.list === undefined ? 0 : ctx.list.level + 1,
        instance: node.type === "orderedList" ? ++ctx.lists.count : null,
        task: node.type === "taskList",
      };
      const items = await Promise.all(
        (node.content ?? []).map((item) => listItem(item, { ...ctx, list })),
      );
      return items.flat();
    }
    case "codeBlock": {
      const lines = (node.content ?? [])
        .map((n) => n.text ?? "")
        .join("")
        .split("\n");
      return [
        paragraph(
          lines.map(
            (text, i) =>
              new TextRun({ text, font: MONO, break: i > 0 ? 1 : undefined }),
          ),
          ctx,
          { shading: { type: ShadingType.CLEAR, fill: "F4F4F5" } },
        ),
      ];
    }
    case "horizontalRule":
      return [new Paragraph({ thematicBreak: true, children: [] })];
    case "table": {
      const rows = await Promise.all(
        (node.content ?? []).map(
          async (row) =>
            new TableRow({
              children: await Promise.all(
                (row.content ?? []).map(async (cell) => {
                  const children = await blocks(cell.content, ctx);
                  // A cell must hold at least one paragraph.
                  return new TableCell({
                    children:
                      children.length > 0 ? children : [new Paragraph("")],
                  });
                }),
              ),
            }),
        ),
      );
      return [
        new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }),
      ];
    }
    default:
      // Anything else that holds blocks keeps its content.
      return blocks(node.content, ctx);
  }
}

async function blocks(
  nodes: JSONContent[] | undefined,
  ctx: Context,
): Promise<Block[]> {
  const out = await Promise.all((nodes ?? []).map((n) => block(n, ctx)));
  return out.flat();
}

/** A Word document with one section (starting on a new page) per chapter. */
export async function docxBytes(
  chapters: Chapter[],
  root: string | null,
  title: string,
): Promise<Uint8Array> {
  const lists = { count: 0 };
  const sections = [];
  for (const { file, doc } of chapters)
    sections.push({
      children: await blocks(clean(doc).content, {
        root,
        file,
        quote: false,
        lists,
      }),
    });
  const document = new Document({
    title,
    styles: {
      default: { document: { run: { font: "Georgia", size: 24 } } },
      paragraphStyles: [
        {
          id: "Quote",
          name: "Quote",
          basedOn: "Normal",
          next: "Normal",
          run: { italics: true, color: "52525B" },
          paragraph: { indent: { left: 720 } },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: "ordered",
          levels: Array.from({ length: 9 }, (_, level) => ({
            level,
            format: LevelFormat.DECIMAL,
            text: `%${level + 1}.`,
            alignment: AlignmentType.START,
            style: {
              paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } },
            },
          })),
        },
      ],
    },
    sections,
  });
  return new Uint8Array(await Packer.toArrayBuffer(document));
}
