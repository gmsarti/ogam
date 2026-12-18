import { message } from "@tauri-apps/plugin-dialog";
import { Slice } from "@tiptap/pm/model";
import { Editor } from "@tiptap/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readAsset, saveAsset } from "./documents";
import { setImageContext } from "./images";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";

vi.mock("./documents", () => ({ readAsset: vi.fn(), saveAsset: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ message: vi.fn() }));

const editors: Editor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
  vi.clearAllMocks();
});
beforeEach(() => {
  vi.mocked(readAsset).mockRejectedValue("missing");
  setImageContext("/p", "/p/livro/cap.md");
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

const png = () => new File(["x"], "Foto da praia.png", { type: "image/png" });

test("image Markdown round-trips", () => {
  const markdown = `![](../assets/a.png)

Texto ![alt](assets/a%20b.png "Título") e mais.

![remota](https://example.com/x.png)
`;
  expect(toMarkdownFile(open(markdown))).toBe(markdown);
});

test("pasting an image saves it and inserts it at the cursor", async () => {
  vi.mocked(saveAsset).mockResolvedValue("../assets/imagem-1.png");
  const editor = open("Antes depois\n");
  editor.commands.setTextSelection(7);
  const event = { clipboardData: { files: [png()] } } as unknown;
  const handled = editor.view.someProp("handlePaste", (f) =>
    f(editor.view, event as ClipboardEvent, Slice.empty),
  );
  expect(handled).toBe(true);
  await vi.waitFor(() =>
    expect(toMarkdownFile(editor)).toBe(
      "Antes ![](../assets/imagem-1.png)depois\n",
    ),
  );
  const [root, file, name] = vi.mocked(saveAsset).mock.calls[0] ?? [];
  expect([root, file]).toEqual(["/p", "/p/livro/cap.md"]);
  expect(name).toMatch(/^imagem-\d{8}-\d{6}\.png$/);
});

test("dropping an image keeps its name and inserts it at the drop point", async () => {
  vi.mocked(saveAsset).mockResolvedValue("assets/Foto-da-praia.png");
  setImageContext(null, "/solto/nota.md");
  const editor = open("Um\n\nDois\n");
  editor.view.posAtCoords = () => ({ pos: 4, inside: -1, affinity: 1 });
  const event = { dataTransfer: { files: [png()] }, clientX: 0, clientY: 0 };
  editor.view.someProp("handleDrop", (f) =>
    f(editor.view, event as unknown as DragEvent, Slice.empty, false),
  );
  await vi.waitFor(() =>
    expect(toMarkdownFile(editor)).toBe(
      "Um\n\n![](assets/Foto-da-praia.png)\n\nDois\n",
    ),
  );
  expect(vi.mocked(saveAsset).mock.calls[0]?.slice(0, 3)).toEqual([
    null,
    "/solto/nota.md",
    "Foto da praia.png",
  ]);
});

test("an untitled document asks to be saved first", async () => {
  setImageContext(null, null);
  const editor = open("Texto\n");
  const event = { clipboardData: { files: [png()] } } as unknown;
  editor.view.someProp("handlePaste", (f) =>
    f(editor.view, event as ClipboardEvent, Slice.empty),
  );
  await vi.waitFor(() =>
    expect(message).toHaveBeenCalledWith(
      "Salve o documento antes de adicionar imagens.",
      { title: "Ogam" },
    ),
  );
  expect(saveAsset).not.toHaveBeenCalled();
  expect(toMarkdownFile(editor)).toBe("Texto\n");
});

test("non-image files are left to the default handling", () => {
  const editor = open("Texto\n");
  const text = new File(["x"], "a.txt", { type: "text/plain" });
  const event = {
    clipboardData: { files: [text], getData: () => "" },
  } as unknown;
  const handled = editor.view.someProp("handlePaste", (f) =>
    f(editor.view, event as ClipboardEvent, Slice.empty),
  );
  expect(handled).toBeFalsy();
});

test("a missing image shows its path", async () => {
  const editor = open("![](assets/nao-existe.png)\n");
  await vi.waitFor(() =>
    expect(
      editor.view.dom.querySelector(".ogam-image-missing")?.textContent,
    ).toBe("assets/nao-existe.png"),
  );
  expect(readAsset).toHaveBeenCalledWith(
    "/p",
    "/p/livro/cap.md",
    "assets/nao-existe.png",
  );
});

test("a remote image is never fetched and shows its address", async () => {
  const editor = open("![](https://example.com/pixel.png)\n");
  await vi.waitFor(() =>
    expect(
      editor.view.dom.querySelector(".ogam-image-missing")?.textContent,
    ).toBe("https://example.com/pixel.png"),
  );
  expect(
    editor.view.dom.querySelector("img")?.getAttribute("src") ?? "",
  ).not.toMatch(/^https?:/);
  expect(readAsset).not.toHaveBeenCalled();
});
