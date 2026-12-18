import { message } from "@tauri-apps/plugin-dialog";
import Image from "@tiptap/extension-image";
import { Plugin } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { readAsset, saveAsset } from "./documents";

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/bmp": "bmp",
  "image/x-icon": "ico",
  "image/avif": "avif",
  "image/tiff": "tiff",
  "image/heic": "heic",
  "image/heif": "heif",
};

// The open document: relative images resolve from it and new ones are saved for it.
// shortcut: one context per app, fine while there is a single editor; move to editor storage if that changes
let root: string | null = null;
let path: string | null = null;
// Blob URLs of the open document's images, by src.
const urls = new Map<string, Promise<string>>();

/** Sets the open document; a different file drops (and revokes) the cached images. */
export function setImageContext(
  nextRoot: string | null,
  nextPath: string | null,
) {
  if (nextPath !== path) {
    for (const url of urls.values())
      url.then(URL.revokeObjectURL, () => undefined);
    urls.clear();
  }
  root = nextRoot;
  path = nextPath;
}

export function mime(src: string): string {
  const ext = /\.(\w+)$/.exec(src)?.[1]?.toLowerCase();
  const type = Object.keys(EXTENSIONS).find((t) => EXTENSIONS[t] === ext);
  const alias: Record<string, string> = {
    jpeg: "image/jpeg",
    tif: "image/tiff",
  };
  return type ?? alias[ext ?? ""] ?? "";
}

function resolve(src: string): Promise<string> {
  // Remote images are never fetched: the app stays offline and tracking pixels stay dead.
  if (/^https?:/i.test(src)) return Promise.reject(new Error("remote"));
  if (/^data:/i.test(src)) return Promise.resolve(src);
  if (path === null) return Promise.reject(new Error("untitled"));
  let url = urls.get(src);
  if (url === undefined) {
    url = imageBytes(root, path, src).then((bytes) =>
      URL.createObjectURL(new Blob([bytes], { type: mime(src) })),
    );
    urls.set(src, url);
  }
  return url;
}

/** The bytes of the local image `src` written in `file`; remote images are never fetched. */
export function imageBytes(
  fileRoot: string | null,
  file: string,
  src: string,
): Promise<ArrayBuffer> {
  if (/^https?:/i.test(src)) return Promise.reject(new Error("remote"));
  let decoded = src;
  try {
    decoded = decodeURI(src);
  } catch {
    // Not percent-encoded: use as written.
  }
  return readAsset(fileRoot, file, decoded);
}

function timestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

/** Saves the image files in `data` and inserts them at `at` (or the selection). */
function insertImages(
  view: EditorView,
  data: DataTransfer | null,
  at: number | null,
  pasted: boolean,
): boolean {
  const files = [...(data?.files ?? [])].filter((f) => f.type in EXTENSIONS);
  if (files.length === 0) return false;
  void (async () => {
    try {
      if (path === null) {
        await message("Salve o documento antes de adicionar imagens.", {
          title: "Ogam",
        });
        return;
      }
      let pos = at;
      for (const file of files) {
        const name = pasted
          ? `imagem-${timestamp()}.${EXTENSIONS[file.type] ?? "png"}`
          : file.name;
        const bytes = new Uint8Array(await file.arrayBuffer());
        const src = await saveAsset(root, path, name, bytes);
        const { state } = view;
        const image = state.schema.nodes.image?.create({ src, alt: "" });
        if (image === undefined) return;
        // shortcut: a drop position isn't mapped through edits made while saving; map it if that bites
        const from = Math.min(
          pos ?? state.selection.from,
          state.doc.content.size,
        );
        const to = pos === null ? state.selection.to : from;
        const tr = state.tr.replaceRangeWith(from, to, image);
        view.dispatch(tr);
        if (pos !== null) pos = tr.mapping.map(from, 1);
      }
    } catch (err) {
      await message(String(err), { title: "Ogam", kind: "error" });
    }
  })();
  return true;
}

// Relative images are read through Rust and shown as blob URLs; no asset protocol.
export const Images = Image.extend({
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("span");
      dom.className = "ogam-image";
      const src = String(node.attrs.src ?? "");
      const broken = () => {
        dom.classList.add("ogam-image-missing");
        dom.textContent = src;
      };
      resolve(src).then((url) => {
        const img = document.createElement("img");
        img.src = url;
        img.alt = String(node.attrs.alt ?? "");
        if (node.attrs.title) img.title = String(node.attrs.title);
        img.onerror = broken;
        dom.replaceChildren(img);
      }, broken);
      return { dom };
    };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handlePaste: (view, event) =>
            insertImages(view, event.clipboardData, null, true),
          handleDrop: (view, event) => {
            const at = view.posAtCoords({
              left: event.clientX,
              top: event.clientY,
            });
            return insertImages(
              view,
              event.dataTransfer,
              at?.pos ?? null,
              false,
            );
          },
        },
      }),
    ];
  },
}).configure({ inline: true });
