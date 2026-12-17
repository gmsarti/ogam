import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, message } from "@tauri-apps/plugin-dialog";
import { openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  addSection,
  createDailyNote,
  createFile,
  createFolder,
  duplicateFile,
  listProject,
  moveEntry,
  pickFolder,
  pickMarkdownFile,
  pickSavePath,
  readMarkdown,
  readSections,
  removeSection,
  renameEntry,
  setOrder,
  trashEntry,
  writeMarkdown,
  type ProjectEntry,
  type Section,
} from "./documents";
import { quoteSelection } from "./comments";
import { CommentsMargin, type Draft } from "./CommentsMargin";
import { FormattingMenu } from "./FormattingMenu";
import { Palette, type PaletteCommand } from "./Palette";
import { toBrowserUrl } from "./links";
import { Sidebar, type SidebarActions } from "./Sidebar";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";

/** Whether `path` is `entry` or inside it. */
function within(path: string | null, entry: string): path is string {
  return (
    path !== null &&
    (path === entry ||
      path.startsWith(`${entry}/`) ||
      path.startsWith(`${entry}\\`))
  );
}

function fileName(path: string | null): string {
  if (path === null) return "Sem título";
  return path.split(/[\\/]/).pop() ?? path;
}

// shortcut: localStorage in the app's webview data, upgrade to a recent-projects list in 2.2
const LAST_PROJECT = "ogam.lastProject";

// Per project root, most recent first.
const RECENT_FILES = "ogam.recentFiles:";

function recentFiles(root: string): string[] {
  // A corrupt entry must not crash the render (and lose unsaved edits).
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(RECENT_FILES + root) ?? "[]",
    );
    return Array.isArray(saved)
      ? saved.filter((f) => typeof f === "string")
      : [];
  } catch {
    return [];
  }
}

function rememberFile(root: string, file: string) {
  const recent = [file, ...recentFiles(root).filter((f) => f !== file)];
  localStorage.setItem(RECENT_FILES + root, JSON.stringify(recent.slice(0, 8)));
}

interface Project {
  root: string;
  sections: Section[];
  entries: ProjectEntry[];
}

function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

async function loadProject(root: string): Promise<Project> {
  const [sections, entries] = await Promise.all([
    readSections(root),
    listProject(root),
  ]);
  return { root, sections, entries };
}

function App() {
  const [path, setPath] = useState<string | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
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
    await load(picked);
  }

  async function openFromSidebar(picked: string) {
    if (picked === path || !(await confirmDiscard())) return;
    await load(picked);
  }

  async function openProject(root: string) {
    setProject(await loadProject(root));
    localStorage.setItem(LAST_PROJECT, root);
  }

  // With no folder given (the shortcut), uses the first Diário section.
  async function openDailyNote(folder?: string) {
    const target =
      folder ?? project?.sections.find((s) => s.kind === "diario")?.folder;
    if (project === null || target === undefined) return;
    if (!(await confirmDiscard())) return;
    const note = await createDailyNote(project.root, target, today());
    await load(note);
    await openProject(project.root);
  }

  async function openFolder() {
    const picked = await pickFolder();
    if (picked !== null) await openProject(picked);
  }

  async function load(picked: string) {
    const content = await readMarkdown(picked);
    editor.commands.setContent(fromMarkdownFile(content), {
      contentType: "markdown",
      emitUpdate: false,
    });
    savedMarkdown.current = toMarkdownFile(editor);
    setPath(picked);
    setDirty(false);
    setDraft(null);
    if (project !== null && within(picked, project.root))
      rememberFile(project.root, picked);
  }

  function clearEditor() {
    editor.commands.clearContent(false);
    savedMarkdown.current = toMarkdownFile(editor);
    setPath(null);
    setDirty(false);
    setDraft(null);
  }

  async function newFile() {
    if (await confirmDiscard()) clearEditor();
  }

  // Each action changes the disk through Rust, then reloads the tree.
  function projectAction<T extends unknown[]>(
    action: (root: string, ...args: T) => Promise<void>,
  ): (...args: T) => void {
    return (...args) =>
      void run(async () => {
        if (project === null) return;
        try {
          await action(project.root, ...args);
        } finally {
          await openProject(project.root);
        }
      });
  }

  const sidebarActions: SidebarActions = {
    open: (picked) => void run(() => openFromSidebar(picked)),
    dailyNote: (folder) => void run(() => openDailyNote(folder)),
    reveal: (target) => void run(() => revealItemInDir(target)),
    closeProject: () => {
      setProject(null);
      localStorage.removeItem(LAST_PROJECT);
    },
    setSection: projectAction((root, section: Section) =>
      addSection(root, section),
    ),
    removeSection: projectAction((root, folder: string) =>
      removeSection(root, folder),
    ),
    newFolder: projectAction(async (root, folder: string, name: string) => {
      await createFolder(root, folder, name);
    }),
    newFile: projectAction(async (root, folder: string, name: string) => {
      const created = await createFile(root, folder, name);
      if (await confirmDiscard()) await load(created);
    }),
    duplicate: projectAction(async (root, target: string) => {
      await duplicateFile(root, target);
    }),
    rename: projectAction(async (root, target: string, name: string) => {
      const renamed = await renameEntry(root, target, name);
      // Keep editing the open file under its new path; unsaved edits stay.
      if (within(path, target)) setPath(renamed + path.slice(target.length));
    }),
    move: projectAction(async (root, target: string, folder: string) => {
      const moved = await moveEntry(root, target, folder);
      if (within(path, target)) setPath(moved + path.slice(target.length));
    }),
    setOrder: projectAction((root, folder: string, order: string[]) =>
      setOrder(root, folder, order),
    ),
    trash: projectAction(async (root, entry: ProjectEntry) => {
      const opened = within(path, entry.path);
      const lost =
        opened && dirty ? " As alterações não salvas serão perdidas." : "";
      const what = entry.kind === "folder" ? "a pasta" : "o arquivo";
      const confirmed = await ask(
        `Mover ${what} "${entry.name}" para a Lixeira?${lost}`,
        { title: "Ogam", kind: "warning", okLabel: "Mover para a Lixeira" },
      );
      if (!confirmed) return;
      await trashEntry(root, entry.path);
      if (opened) clearEditor();
    }),
  };

  // Comments live in the project's .ogam/, so only files inside an open project have them.
  const commentRoot =
    project !== null && within(path, project.root) ? project.root : null;

  function startComment() {
    const quote = quoteSelection(editor.state);
    if (commentRoot === null || quote.quote.trim() === "") return;
    setDraft({ ...quote, at: editor.state.selection.from });
  }

  async function saveFile(saveAs: boolean) {
    const target =
      saveAs || path === null
        ? await pickSavePath(project?.root ?? null)
        : path;
    if (target === null) return;
    const content = toMarkdownFile(editor);
    await writeMarkdown(target, content);
    savedMarkdown.current = content;
    setPath(target);
    // Edits typed while the write was in flight keep the document dirty.
    setDirty(toMarkdownFile(editor) !== content);
    if (project !== null) await openProject(project.root);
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
    // By code: with Option held, macOS reports "µ" as the key.
    if (event.altKey && event.code === "KeyM") {
      event.preventDefault();
      startComment();
    }
    const key = event.key.toLowerCase();
    if (key === "n") {
      event.preventDefault();
      void run(newFile);
    }
    if (key === "o") {
      event.preventDefault();
      void run(event.shiftKey ? openFolder : openFile);
    }
    if (key === "p") {
      event.preventDefault();
      setPaletteOpen(true);
    }
    if (key === "\\") {
      event.preventDefault();
      setSidebarOpen((open) => !open);
    }
    if (key === "d" && event.shiftKey) {
      event.preventDefault();
      void run(() => openDailyNote());
    }
    if (key === "s") {
      event.preventDefault();
      void run(() => saveFile(event.shiftKey));
    }
  });

  const paletteCommands: PaletteCommand[] = [
    ...(project?.sections.some((s) => s.kind === "diario")
      ? [
          {
            label: "Nova entrada de hoje",
            run: () => void run(() => openDailyNote()),
          },
        ]
      : []),
    { label: "Novo documento", run: () => void run(newFile) },
    { label: "Abrir pasta…", run: () => void run(openFolder) },
    { label: "Salvar", run: () => void run(() => saveFile(false)) },
    {
      label: "Mostrar/ocultar barra lateral",
      run: () => setSidebarOpen((open) => !open),
    },
  ];

  const onCloseRequested = useEffectEvent(
    async (event: { preventDefault: () => void }) => {
      if (!(await confirmDiscard())) event.preventDefault();
    },
  );

  useEffect(() => {
    const last = localStorage.getItem(LAST_PROJECT);
    if (last === null) return;
    // Forgotten so a moved folder doesn't fail on every start; the error is still shown.
    loadProject(last).then(setProject, async (err: unknown) => {
      localStorage.removeItem(LAST_PROJECT);
      await message(
        `Não foi possível reabrir o projeto ${last}: ${String(err)}`,
        {
          title: "Ogam",
          kind: "error",
        },
      );
    });
  }, []);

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
            onClick={() => setPaletteOpen(true)}
            className="hover:text-ink"
          >
            Ir para arquivo…{" "}
            <kbd aria-hidden="true" className="rounded bg-line px-1 text-xs">
              ⌘P
            </kbd>
          </button>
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
            onClick={() => void run(openFolder)}
            className="hover:text-ink"
          >
            Abrir pasta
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
      <div className="flex min-h-0 flex-1">
        {project !== null && sidebarOpen && (
          <Sidebar
            root={project.root}
            name={fileName(project.root)}
            entries={project.entries}
            sections={project.sections}
            current={path}
            actions={sidebarActions}
          />
        )}
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto flex justify-center">
            <EditorContent
              editor={editor}
              className="max-w-3xl min-w-0 flex-1 px-8 py-12"
            />
            {commentRoot !== null && (
              <CommentsMargin
                key={path}
                editor={editor}
                root={commentRoot}
                path={path ?? ""}
                draft={draft}
                closeDraft={() => setDraft(null)}
                run={run}
              />
            )}
          </div>
          <FormattingMenu
            editor={editor}
            onComment={commentRoot === null ? undefined : startComment}
          />
        </main>
      </div>
      {paletteOpen && (
        <Palette
          root={project?.root ?? null}
          entries={project?.entries ?? []}
          recent={project === null ? [] : recentFiles(project.root)}
          commands={paletteCommands}
          openFile={(file) => void run(() => openFromSidebar(file))}
          close={() => {
            setPaletteOpen(false);
            // Synchronous: commands.focus() waits a frame and could steal focus from a reopened palette.
            editor.view.focus();
          }}
        />
      )}
    </div>
  );
}

export default App;
