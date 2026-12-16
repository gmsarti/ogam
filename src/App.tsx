import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, message } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  pickMarkdownFile,
  pickSavePath,
  readMarkdown,
  writeMarkdown,
} from "./documents";
import { FormattingMenu } from "./FormattingMenu";
import { toBrowserUrl } from "./links";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";

function fileName(path: string | null): string {
  if (path === null) return "Sem título";
  return path.split(/[\\/]/).pop() ?? path;
}

function App() {
  const [path, setPath] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  // Compared on every update, so revealing a link or undoing back to the saved text is not "dirty".
  const savedMarkdown = useRef("\n");
  const editor = useEditor({
    extensions: editorExtensions,
    content: "",
    contentType: "markdown",
    onUpdate: ({ editor: e }) =>
      setDirty(toMarkdownFile(e) !== savedMarkdown.current),
    editorProps: {
      attributes: { class: "ogam-editor", "aria-label": "Editor" },
      handleDOMEvents: {
        // Cmd/Ctrl+click opens the link; on mousedown, before the cursor moves in and reveals it.
        mousedown: (_view, event) => {
          if (!(event.metaKey || event.ctrlKey)) return false;
          const anchor =
            event.target instanceof Element ? event.target.closest("a") : null;
          const url = toBrowserUrl(anchor?.getAttribute("href") ?? "");
          if (url === null) return false;
          event.preventDefault();
          void run(() => openUrl(url));
          return true;
        },
      },
    },
  });

  async function confirmDiscard(): Promise<boolean> {
    if (!dirty) return true;
    return ask("Há alterações não salvas. Descartar?", {
      title: "Ogam",
      kind: "warning",
    });
  }

  async function openFile() {
    if (!(await confirmDiscard())) return;
    const picked = await pickMarkdownFile();
    if (picked === null) return;
    const content = await readMarkdown(picked);
    editor.commands.setContent(fromMarkdownFile(content), {
      contentType: "markdown",
      emitUpdate: false,
    });
    savedMarkdown.current = toMarkdownFile(editor);
    setPath(picked);
    setDirty(false);
  }

  async function newFile() {
    if (!(await confirmDiscard())) return;
    editor.commands.clearContent(false);
    savedMarkdown.current = toMarkdownFile(editor);
    setPath(null);
    setDirty(false);
  }

  async function saveFile(saveAs: boolean) {
    const target = saveAs || path === null ? await pickSavePath() : path;
    if (target === null) return;
    const content = toMarkdownFile(editor);
    await writeMarkdown(target, content);
    savedMarkdown.current = content;
    setPath(target);
    // Edits typed while the write was in flight keep the document dirty.
    setDirty(toMarkdownFile(editor) !== content);
  }

  async function run(action: () => Promise<void>) {
    try {
      await action();
    } catch (err) {
      await message(String(err), { title: "Ogam", kind: "error" });
    }
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!(event.metaKey || event.ctrlKey)) return;
    const key = event.key.toLowerCase();
    if (key === "n") {
      event.preventDefault();
      void run(newFile);
    }
    if (key === "o") {
      event.preventDefault();
      void run(openFile);
    }
    if (key === "s") {
      event.preventDefault();
      void run(() => saveFile(event.shiftKey));
    }
  });

  const onCloseRequested = useEffectEvent(
    async (event: { preventDefault: () => void }) => {
      if (!(await confirmDiscard())) event.preventDefault();
    },
  );

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    const unlisten = getCurrentWindow().onCloseRequested(onCloseRequested);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      void unlisten.then((stop) => stop());
    };
  }, []);

  return (
    <div className="flex h-screen flex-col bg-canvas text-ink">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2 text-sm">
        <span className="font-medium">
          {fileName(path)}
          {dirty && (
            <span
              aria-label="Alterações não salvas"
              className="ml-1 text-accent"
            >
              ●
            </span>
          )}
        </span>
        <div className="ml-auto flex gap-2 text-muted">
          <button
            type="button"
            onClick={() => void run(newFile)}
            className="hover:text-ink"
          >
            Novo
          </button>
          <button
            type="button"
            onClick={() => void run(openFile)}
            className="hover:text-ink"
          >
            Abrir
          </button>
          <button
            type="button"
            onClick={() => void run(() => saveFile(false))}
            className="hover:text-ink"
          >
            Salvar
          </button>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto">
        <EditorContent
          editor={editor}
          className="mx-auto max-w-3xl px-8 py-12"
        />
        <FormattingMenu editor={editor} />
      </main>
    </div>
  );
}

export default App;
