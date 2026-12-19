import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, message } from "@tauri-apps/plugin-dialog";
import { openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import {
  Fragment,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  addSection,
  backlinks,
  createDailyNote,
  createFile,
  createFolder,
  deleteRecovery,
  duplicateFile,
  listProject,
  moveEntry,
  onDiskChange,
  pickFolder,
  pickMarkdownFile,
  pickSavePath,
  readMarkdown,
  readRecovery,
  readSections,
  readTags,
  removeSection,
  renameEntry,
  setOrder,
  snapshotVersion,
  trashEntry,
  watchPath,
  writeMarkdown,
  writeRecovery,
  type ProjectEntry,
  type Recovery,
  type Section,
} from "./documents";
import { Backlinks } from "./Backlinks";
import {
  bookFiles,
  EXPORT_FORMATS,
  exportFiles,
  type ExportFormat,
} from "./export";
import { quoteSelection } from "./comments";
import { CommentsMargin, type Draft } from "./CommentsMargin";
import { setAppMenu, showMenu } from "./context-menu";
import { FindBar } from "./FindBar";
import { FormattingMenu } from "./FormattingMenu";
import { files } from "./fuzzy";
import { foldAll } from "./folds";
import { setImageContext } from "./images";
import { insertDiagram } from "./mermaid";
import {
  CloseIcon,
  FileIcon,
  LinkIcon,
  Logo,
  MarginIcon,
  OutlineIcon,
  PlusIcon,
  SidebarIcon,
} from "./icons";
import { LinkSuggest } from "./LinkSuggest";
import { selectNextOccurrence } from "./multicursor";
import { Outline } from "./Outline";
import { Palette, type PaletteCommand } from "./Palette";
import { ProjectHome } from "./ProjectHome";
import { tagList, type Tag } from "./tags";
import { ProjectSearch } from "./ProjectSearch";
import { toBrowserUrl } from "./links";
import { Sidebar, type SidebarActions } from "./Sidebar";
import { matchSpellcheck, setSpellcheck, spellcheckOn } from "./spellcheck";
import {
  forgetProject,
  recentProjects,
  rememberProject,
} from "./recent-projects";
import { findMatches, setSearch, type SearchQuery } from "./search";
import { closeHistory } from "@tiptap/pm/history";
import type { EditorState } from "@tiptap/pm/state";
import {
  FILE_DRAG,
  moveTab,
  resizePanes,
  savedTabs,
  saveTabs,
  stepTab,
  TAB_DRAG,
  type Tab,
} from "./tabs";
import { StatusBar } from "./StatusBar";
import { saveStatus, type SaveState } from "./save-status";
import { Versions } from "./Versions";
import { ImageViewer } from "./ImageViewer";
import { GoalPrompt } from "./GoalPrompt";
import { documentGoal, setDocumentGoal } from "./goals";
import { SettingsDialog } from "./SettingsDialog";
import { settings, updateSettings, useSettings } from "./settings";
import { Welcome } from "./Welcome";
import { WikiLinkPreview } from "./WikiLinkPreview";
import { createSampleProject } from "./sample-project";
import {
  matchWritingModes,
  toggleWritingMode,
  writingModes,
  type WritingMode,
} from "./writing-modes";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";
import { resolveLink, setLinkTargets, type LinkTargets } from "./wiki-links";

/** Whether `path` is `entry` or inside it. */
function within(path: string | null, entry: string): path is string {
  return (
    path !== null &&
    (path === entry ||
      path.startsWith(`${entry}/`) ||
      path.startsWith(`${entry}\\`))
  );
}

/** A tab or a sidebar file is being dragged (its data is only readable on drop). */
function draggedHere(event: ReactDragEvent): boolean {
  const types = Array.from(event.dataTransfer.types);
  return types.includes(TAB_DRAG) || types.includes(FILE_DRAG);
}

const iconButton =
  "rounded p-1 text-muted hover:bg-line hover:text-ink aria-pressed:bg-accent/15 aria-pressed:text-ink aria-pressed:ring-1 aria-pressed:ring-accent/40";

function fileName(path: string | null): string {
  if (path === null) return "Sem título";
  return path.split(/[\\/]/).pop() ?? path;
}

// The project open at quit, reopened on start; the full list is in recent-projects.ts.
const LAST_PROJECT = "ogam.lastProject";
// Like Obsidian: a short pause after typing; a crash loses at most this much.
const AUTOSAVE_DELAY = 2000;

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
  tags: Tag[];
}

function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

async function loadProject(root: string): Promise<Project> {
  const [sections, entries, fileTags] = await Promise.all([
    readSections(root),
    listProject(root),
    readTags(root),
  ]);
  return { root, sections, entries, tags: tagList(fileTags) };
}

// A hidden tab: its editor state, scroll and what it was last saved as.
interface Parked {
  state: EditorState;
  scroll: number;
  saved: string;
  disk: string | null;
  // The editor it came from: a state only fits the editor that made it.
  editor: number;
}

interface Pane {
  editor: number;
  tab: number | null;
  // Share of the row's width.
  size: number;
}

const ONE_PANE: Pane[] = [{ editor: 0, tab: null, size: 1 }];

function App() {
  const [path, setPathState] = useState<string | null>(null);
  // The file the editor's text belongs to, changed in the same step as the text:
  // the `path` state only catches up on the next render, and a save in between
  // would write one file's text over another.
  const docPath = useRef<string | null>(null);
  function setPath(next: string | null) {
    docPath.current = next;
    setPathState(next);
    const id = activeTab.current;
    if (id !== null)
      updateTabs(
        tabsRef.current.map((t) => (t.id === id ? { ...t, path: next } : t)),
      );
  }
  // One editor shows the active tab; the others keep its state (undo, cursor) while hidden.
  const [tabs, setTabs] = useState<{ list: Tab[]; active: number | null }>({
    list: [],
    active: null,
  });
  // Read by async flows, which must not act on a render's stale list.
  const tabsRef = useRef<Tab[]>([]);
  const activeTab = useRef<number | null>(null);
  const nextTab = useRef(1);
  const parked = useRef(new Map<number, Parked>());
  // What a visible, unfocused pane's document was last saved as.
  const shown = useRef(
    new Map<number, { saved: string; disk: string | null }>(),
  );
  const scrollers = useRef<(HTMLElement | null)[]>([null, null, null]);
  function updateTabs(next: Tab[]) {
    tabsRef.current = next;
    setTabs({ list: next, active: activeTab.current });
    // A pane whose tab closed closes with it.
    const kept = panesRef.current.filter(
      (p) =>
        p.editor === focusedRef.current || next.some((t) => t.id === p.tab),
    );
    if (kept.length !== panesRef.current.length) updatePanes(kept);
  }
  // Side by side, left to right; the focused pane's tab is `activeTab`, not its `tab`.
  const panesRef = useRef<Pane[]>(ONE_PANE);
  const [panes, setPanes] = useState(ONE_PANE);
  function updatePanes(next: Pane[]) {
    const total = next.reduce((sum, p) => sum + p.size, 0);
    const list = next.map((p) => ({ ...p, size: p.size / total }));
    panesRef.current = list;
    setPanes(list);
  }
  const focusedRef = useRef(0);
  const [focused, setFocusedState] = useState(0);
  function setFocused(index: number) {
    focusedRef.current = index;
    setFocusedState(index);
  }
  const paneRow = useRef<HTMLElement>(null);
  const [tabDrop, setTabDrop] = useState<number | null>(null);
  const [paneDrop, setPaneDrop] = useState<{
    editor: number;
    right: boolean;
  } | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [viewedImage, setViewedImage] = useState<string | null>(null);
  const [tagPicker, setTagPicker] = useState(false);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [bookExport, setBookExport] = useState(false);
  // The right side shows one panel at a time.
  const [panel, setPanel] = useState<
    "comments" | "outline" | "backlinks" | null
  >("comments");
  const togglePanel = (name: "comments" | "outline" | "backlinks") =>
    setPanel((open) => (open === name ? null : name));
  // The start screen shows until a file, a new document or a project is opened.
  const [pastStart, setPastStart] = useState(
    () => localStorage.getItem(LAST_PROJECT) !== null,
  );
  const [recent, setRecent] = useState(recentProjects);
  // `focus` changes on every Cmd+F so an open bar takes the focus back.
  const [find, setFind] = useState<{
    replace: boolean;
    focus: number;
    query?: SearchQuery;
  } | null>(null);
  // Replaces the file tree while open; changes on every Cmd+Shift+F, like `find.focus`.
  const [projectSearch, setProjectSearch] = useState<number | null>(null);
  const [projectSearchText, setProjectSearchText] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  // Compared on every update, so revealing a link or undoing back to the saved text is not "dirty".
  const savedMarkdown = useRef("\n");
  // The open file's text as last read or written, so our own writes are not "changed outside".
  const diskText = useRef<string | null>(null);
  // An autosave error is shown once, not on every pause in typing.
  const saveFailed = useRef(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "failed">(
    "idle",
  );
  const hasRecovery = useRef(false);
  const prefs = useSettings();
  const { autosave: autosaveOn, dailyGoal: daily } = prefs;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [goalPrompt, setGoalPrompt] = useState<"document" | "daily" | null>(
    null,
  );
  // One editor per pane (at most three); the focused one is `editor`, and the rest of the app follows it.
  const editorOptions = (index: number) => ({
    extensions: editorExtensions,
    content: "",
    contentType: "markdown" as const,
    onUpdate: ({ editor: e }: { editor: Editor }) => {
      if (index === focusedRef.current)
        setDirty(toMarkdownFile(e) !== savedMarkdown.current);
    },
    editorProps: {
      attributes: { class: "ogam-editor", "aria-label": "Editor" },
      // Keeps a match scrolled to the top out from under the floating find bar.
      scrollMargin: { top: 80, right: 5, bottom: 5, left: 5 },
      handleDOMEvents: {
        // Cmd/Ctrl+click opens the link; on mousedown, before the cursor moves in and reveals it.
        mousedown: (_view: unknown, event: MouseEvent) => {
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
  const editors = [
    useEditor(editorOptions(0)),
    useEditor(editorOptions(1)),
    useEditor(editorOptions(2)),
  ];
  const editor = editors[focused];
  // The focused editor now, for steps that run before the next render catches up.
  const cur = () => editors[focusedRef.current];

  /** The spell checker and writing modes are switched in the focused editor; the others follow. */
  function matchSettings(target: Editor) {
    const { spellcheck, focus, typewriter, typography } = settings();
    if (spellcheckOn(target.state) !== spellcheck)
      target.view.dispatch(matchSpellcheck(target.state, spellcheck));
    const modes = writingModes(target.state);
    if (
      modes.focus !== focus ||
      modes.typewriter !== typewriter ||
      modes.typography !== typography
    )
      target.view.dispatch(
        matchWritingModes(target.state, { focus, typewriter, typography }),
      );
  }

  async function confirmDiscard(): Promise<boolean> {
    if (!dirty || (docPath.current !== null && (await autosave()))) return true;
    const discard = await ask("Há alterações não salvas. Descartar?", {
      title: "Ogam",
      kind: "warning",
    });
    // A discarded text must not come back as a recovery draft on the next start.
    if (discard) dropRecovery();
    return discard;
  }

  async function openFile() {
    const picked = await pickMarkdownFile();
    if (picked !== null) await openFromSidebar(picked);
  }

  /** Opens a file in the active tab, or in a new one; a file already open in a tab switches to it. */
  async function openFromSidebar(picked: string, inNewTab = false) {
    const open = tabsRef.current.find((t) => t.path === picked);
    if (open !== undefined) return switchTab(open.id);
    if (!(await confirmDiscard())) return;
    const content = await readMarkdown(picked);
    if (inNewTab) park();
    show(picked, content);
  }

  function showProject(opened: Project) {
    setProject(opened);
    setTagFilter(null);
    localStorage.setItem(LAST_PROJECT, opened.root);
    rememberProject(
      opened.root,
      opened.sections.map((s) => s.kind),
    );
    setRecent(recentProjects());
  }

  async function openProject(root: string) {
    showProject(await loadProject(root));
  }

  /** Opens a project with its last tabs, or its home page; `openProject` only refreshes it. */
  async function enterProject(root: string) {
    if (within(docPath.current, root)) return openProject(root);
    if (!(await confirmDiscard())) return;
    await reopen(await loadProject(root));
  }

  async function reopen(opened: Project) {
    const root = opened.root;
    // Read first: the tabs saved for this project change as soon as it shows.
    const saved = savedTabs(root);
    showProject(opened);
    closeTabs();
    const existing = files(opened.entries, root).map((f) => f.path);
    const kept = saved.paths.filter((f) => existing.includes(f));
    const last =
      saved.active !== null && kept.includes(saved.active)
        ? saved.active
        : recentFiles(root).find((f) => existing.includes(f));
    if (last === undefined) return clearEditor();
    try {
      await load(last, opened);
    } catch {
      // An unreadable last document leaves the project open on its home page.
      return clearEditor();
    }
    const current = tabsRef.current.find((t) => t.id === activeTab.current);
    if (current === undefined || !kept.includes(last)) return;
    // The others come back unread; each loads when switched to.
    updateTabs(
      kept.map((f) =>
        f === last ? current : { id: nextTab.current++, path: f },
      ),
    );
  }

  // A recent project that fails to open (moved, deleted) leaves the list.
  async function openRecent(root: string) {
    try {
      await enterProject(root);
    } catch (err) {
      forgetProject(root);
      setRecent(recentProjects());
      throw err;
    }
  }

  // With no folder given (the shortcut), uses the first Diário section.
  async function openDailyNote(folder?: string) {
    const target =
      folder ?? project?.sections.find((s) => s.kind === "diario")?.folder;
    if (project === null || target === undefined) return;
    if (!(await confirmDiscard())) return;
    const note = await createDailyNote(project.root, target, today());
    await openFromSidebar(note);
    await openProject(project.root);
  }

  // The sample goes in a folder of its own inside the one picked.
  async function openSample() {
    const parent = await pickFolder();
    if (parent !== null) await enterProject(await createSampleProject(parent));
  }

  async function openFolder() {
    const picked = await pickFolder();
    if (picked !== null) await enterProject(picked);
  }

  /** Replaces the text without an undo step: Cmd+Z must not bring back another file's text. */
  function replaceText(markdown: string, target = cur()) {
    target
      .chain()
      .command(({ tr }) => {
        tr.setMeta("addToHistory", false);
        return true;
      })
      .setContent(markdown, { contentType: "markdown", emitUpdate: false })
      .run();
  }

  // `opened` for a project shown in this same step, before the `project` state catches up.
  async function load(picked: string, opened: Project | null = project) {
    show(picked, await readMarkdown(picked), opened);
  }

  /** Shows a file's text in the active tab, or in a new tab when none is active. */
  function show(picked: string, content: string, opened = project) {
    // Before the content, so its images resolve from the new file.
    setImageContext(
      opened !== null && within(picked, opened.root) ? opened.root : null,
      picked,
    );
    replaceText(fromMarkdownFile(content));
    savedMarkdown.current = toMarkdownFile(cur());
    diskText.current = content;
    dropRecovery();
    setPath(picked);
    ensureTab();
    setDirty(false);
    setSaveState("idle");
    setDraft(null);
    setPastStart(true);
    if (opened !== null && within(picked, opened.root))
      rememberFile(opened.root, picked);
  }

  /** An empty untitled document in the active tab. */
  function blankEditor() {
    replaceText("");
    savedMarkdown.current = toMarkdownFile(cur());
    diskText.current = null;
    dropRecovery();
    setPath(null);
    setDirty(false);
    setDraft(null);
  }

  function clearEditor() {
    blankEditor();
    closeTabs();
    // Back to the start screen, or the project's home page.
    setPastStart(false);
  }

  function ensureTab() {
    if (activeTab.current !== null) return;
    activeTab.current = nextTab.current++;
    updateTabs([
      ...tabsRef.current,
      { id: activeTab.current, path: docPath.current },
    ]);
  }

  function closeTabs() {
    parked.current.clear();
    shown.current.clear();
    activeTab.current = null;
    updateTabs([]);
    updatePanes([{ editor: focusedRef.current, tab: null, size: 1 }]);
  }

  /** Hides the active tab, already saved by `confirmDiscard`; the next text shown opens a new tab. */
  function park() {
    const id = activeTab.current;
    if (id === null) return;
    activeTab.current = null;
    // Edits the user chose to discard are not kept: the tab reopens from disk.
    if (toMarkdownFile(cur()) !== savedMarkdown.current) return;
    parked.current.set(id, {
      state: cur().state,
      scroll: scrollers.current[focusedRef.current]?.scrollTop ?? 0,
      saved: savedMarkdown.current,
      disk: diskText.current,
      editor: focusedRef.current,
    });
  }

  /** Shows another tab; `closing` closes the active one instead of hiding it. */
  async function switchTab(id: number, closing = false) {
    const from = activeTab.current;
    const tab = tabsRef.current.find((t) => t.id === id);
    if (tab === undefined || id === from) return;
    // Shown in another pane: go there.
    const pane = otherPane(id);
    if (pane !== undefined) return focusPane(pane.editor);
    if (!(await confirmDiscard())) return;
    let content: string | null = null;
    if (tab.path !== null) {
      try {
        content = await readMarkdown(tab.path);
      } catch {
        // shortcut: any read error counts as removed or renamed, upgrade when errors carry a code
        parked.current.delete(id);
        updateTabs(tabsRef.current.filter((t) => t.id !== id));
        await message("O arquivo foi removido ou renomeado fora do Ogam.", {
          title: "Ogam",
          kind: "warning",
        });
        return;
      }
    }
    if (closing) {
      activeTab.current = null;
      parked.current.delete(from ?? -1);
      updateTabs(tabsRef.current.filter((t) => t.id !== from));
    } else park();
    activeTab.current = id;
    const parkedHere = parked.current.get(id);
    parked.current.delete(id);
    const kept =
      parkedHere?.editor === focusedRef.current ? parkedHere : undefined;
    // Changed outside the Ogam while hidden, never shown, or hidden from another pane: read afresh.
    if (tab.path !== null && content !== null && kept?.disk !== content)
      return show(tab.path, content);
    if (kept === undefined) {
      blankEditor();
      setPastStart(true);
      return;
    }
    setImageContext(
      project !== null && within(tab.path, project.root) ? project.root : null,
      tab.path,
    );
    const target = cur();
    target.view.updateState(kept.state);
    // Settings changed while it was hidden.
    matchSettings(target);
    // An empty step, so the panels and menus that follow the editor redraw.
    target.view.dispatch(target.state.tr);
    savedMarkdown.current = kept.saved;
    diskText.current = kept.disk;
    setPath(tab.path);
    setDirty(false);
    setSaveState("idle");
    setDraft(null);
    setPastStart(true);
    const scroller = scrollers.current[focusedRef.current];
    if (scroller) scroller.scrollTop = kept.scroll;
  }

  async function closeTab(id: number) {
    const list = tabsRef.current;
    const at = list.findIndex((t) => t.id === id);
    if (at < 0) return;
    if (id !== activeTab.current) {
      parked.current.delete(id);
      shown.current.delete(id);
      updateTabs(list.filter((t) => t.id !== id));
      return;
    }
    // In a split, the pane closes with its tab.
    if (panesRef.current.length > 1) {
      if (!(await confirmDiscard())) return;
      const neighbor = neighborPane(focusedRef.current);
      activeTab.current = null;
      updateTabs(list.filter((t) => t.id !== id));
      updatePanes(
        panesRef.current.filter((p) => p.editor !== focusedRef.current),
      );
      return enterPane(neighbor);
    }
    const next = list[at + 1] ?? list[at - 1];
    if (next !== undefined) return switchTab(next.id, true);
    if (!(await confirmDiscard())) return;
    clearEditor();
  }

  async function newTab() {
    if (!(await confirmDiscard())) return;
    park();
    blankEditor();
    ensureTab();
    setPastStart(true);
  }

  /** The unfocused pane showing tab `id`, if any. */
  function otherPane(id: number): Pane | undefined {
    return panesRef.current.find(
      (p) => p.editor !== focusedRef.current && p.tab === id,
    );
  }

  /** The pane that takes the focus when pane `index` closes: its left neighbor, else its right. */
  function neighborPane(index: number): Pane {
    const list = panesRef.current;
    const at = list.findIndex((p) => p.editor === index);
    return list[at - 1] ?? list[at + 1];
  }

  /** Keeps the focused pane's document as it is, still visible, for another pane to take the focus. */
  function leavePane() {
    const id = activeTab.current;
    updatePanes(
      panesRef.current.map((p) =>
        p.editor === focusedRef.current ? { ...p, tab: id } : p,
      ),
    );
    if (id !== null)
      shown.current.set(id, {
        saved: savedMarkdown.current,
        disk: diskText.current,
      });
  }

  /** Gives the focus to a pane: its document becomes the one the app works on. */
  async function enterPane(pane: Pane) {
    setFocused(pane.editor);
    activeTab.current = pane.tab;
    const tab = tabsRef.current.find((t) => t.id === pane.tab);
    const kept = pane.tab === null ? undefined : shown.current.get(pane.tab);
    if (pane.tab !== null) shown.current.delete(pane.tab);
    const file = tab?.path ?? null;
    setImageContext(
      project !== null && within(file, project.root) ? project.root : null,
      file,
    );
    savedMarkdown.current = kept?.saved ?? toMarkdownFile(cur());
    diskText.current = kept?.disk ?? null;
    setPath(file);
    setDirty(toMarkdownFile(cur()) !== savedMarkdown.current);
    setSaveState("idle");
    setDraft(null);
    setPastStart(true);
    if (file === null) return;
    // Changed outside the Ogam while it was not focused.
    const content = await readMarkdown(file).catch(() => null);
    if (
      content !== null &&
      content !== diskText.current &&
      activeTab.current === pane.tab
    )
      show(file, content);
  }

  async function focusPane(index: number) {
    const pane = panesRef.current.find((p) => p.editor === index);
    if (pane === undefined || index === focusedRef.current) return;
    if (!(await confirmDiscard())) {
      cur().view.focus();
      return;
    }
    leavePane();
    await enterPane(pane);
  }

  /** Opens a pane right of pane `after` with a tab, a file or (null) an empty document. */
  async function openInNewPane(
    what: { tab: number } | { file: string } | null,
    after = focusedRef.current,
  ) {
    const free = [0, 1, 2].find(
      (i) => !panesRef.current.some((p) => p.editor === i),
    );
    if (free === undefined) return;
    const id =
      what === null
        ? undefined
        : "tab" in what
          ? what.tab
          : tabsRef.current.find((t) => t.path === what.file)?.id;
    // A document is shown once: one already in view gets the focus instead.
    if (
      id !== undefined &&
      (id === activeTab.current || otherPane(id) !== undefined)
    )
      return switchTab(id);
    if (!(await confirmDiscard())) return;
    const tab = tabsRef.current.find((t) => t.id === id);
    const file =
      tab !== undefined
        ? tab.path
        : what !== null && "file" in what
          ? what.file
          : null;
    const content = file === null ? null : await readMarkdown(file);
    leavePane();
    const list = [...panesRef.current];
    const at = list.findIndex((p) => p.editor === after);
    const half = list[at].size / 2;
    list[at] = { ...list[at], size: half };
    list.splice(at + 1, 0, { editor: free, tab: null, size: half });
    updatePanes(list);
    setFocused(free);
    activeTab.current = tab?.id ?? null;
    if (tab !== undefined) parked.current.delete(tab.id);
    if (file !== null && content !== null) show(file, content);
    else {
      blankEditor();
      ensureTab();
      setPastStart(true);
    }
  }

  /** Closes a pane; its tab stays open, hidden. */
  async function closePane(index: number) {
    if (panesRef.current.length < 2) return;
    if (index === focusedRef.current) {
      if (!(await confirmDiscard())) return;
      park();
      const neighbor = neighborPane(index);
      updatePanes(panesRef.current.filter((p) => p.editor !== index));
      return enterPane(neighbor);
    }
    const pane = panesRef.current.find((p) => p.editor === index);
    const kept = pane?.tab == null ? undefined : shown.current.get(pane.tab);
    if (pane?.tab != null && kept !== undefined) {
      shown.current.delete(pane.tab);
      parked.current.set(pane.tab, {
        ...kept,
        state: editors[index].state,
        scroll: scrollers.current[index]?.scrollTop ?? 0,
        editor: index,
      });
    }
    updatePanes(panesRef.current.filter((p) => p.editor !== index));
  }

  /** A tab or a sidebar file dropped on the tab bar, before the tab at `index`. */
  function dropOnTabs(data: DataTransfer, index: number) {
    const dragged = data.getData(TAB_DRAG);
    if (dragged !== "") {
      updateTabs(moveTab(tabsRef.current, Number(dragged), index));
      return;
    }
    const file = data.getData(FILE_DRAG);
    if (file === "") return;
    void run(async () => {
      const open = tabsRef.current.find((t) => t.path === file);
      if (open === undefined) await openFromSidebar(file, true);
      const tab = tabsRef.current.find((t) => t.path === file);
      if (tab === undefined) return;
      updateTabs(moveTab(tabsRef.current, tab.id, index));
      if (open !== undefined) await switchTab(tab.id);
    });
  }

  /** A tab or a sidebar file dropped on a pane: beside it on the right edge, else in it. */
  function dropOnPane(data: DataTransfer, index: number, right: boolean) {
    const dragged = data.getData(TAB_DRAG);
    const file = data.getData(FILE_DRAG);
    const what: { tab: number } | { file: string } | null =
      dragged !== "" ? { tab: Number(dragged) } : file !== "" ? { file } : null;
    if (what === null) return;
    void run(async () => {
      if (right) return openInNewPane(what, index);
      await focusPane(index);
      if (focusedRef.current !== index) return;
      if ("tab" in what) await switchTab(what.tab);
      else await openFromSidebar(what.file);
    });
  }

  function startResize(i: number, event: ReactPointerEvent) {
    const width = paneRow.current?.getBoundingClientRect().width ?? 0;
    if (width === 0) return;
    let last = event.clientX;
    const move = (e: PointerEvent) => {
      const sizes = resizePanes(
        panesRef.current.map((p) => p.size),
        i,
        (e.clientX - last) / width,
      );
      last = e.clientX;
      updatePanes(panesRef.current.map((p, j) => ({ ...p, size: sizes[j] })));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function nudgePanes(i: number, delta: number) {
    const sizes = resizePanes(
      panesRef.current.map((p) => p.size),
      i,
      delta,
    );
    updatePanes(panesRef.current.map((p, j) => ({ ...p, size: sizes[j] })));
  }

  function tabMenu(tab: Tab) {
    const hidden =
      tab.id !== activeTab.current && otherPane(tab.id) === undefined;
    void showMenu([
      ...(hidden && panesRef.current.length < 3
        ? [
            {
              text: "Abrir à direita",
              action: () => void run(() => openInNewPane({ tab: tab.id })),
            },
          ]
        : []),
      { text: "Fechar aba", action: () => void run(() => closeTab(tab.id)) },
    ]).catch((err: unknown) => console.error("menu", err));
  }

  // Closes the documents and the project (asking about unsaved changes).
  async function goHome() {
    if (!(await confirmDiscard())) return;
    clearEditor();
    setProject(null);
    setProjectSearch(null);
    localStorage.removeItem(LAST_PROJECT);
  }

  async function newFile() {
    if (!(await confirmDiscard())) return;
    blankEditor();
    ensureTab();
    setPastStart(true);
  }

  /** Follows a rename or move of `from` (a file or folder) in every tab. */
  function retarget(from: string, to: string) {
    const moved = (p: string) => to + p.slice(from.length);
    updateTabs(
      tabsRef.current.map((t) =>
        within(t.path, from) ? { ...t, path: moved(t.path) } : t,
      ),
    );
    const open = docPath.current;
    if (within(open, from)) setPath(moved(open));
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
    open: (picked, inNewTab) =>
      void run(() => openFromSidebar(picked, inNewTab)),
    dailyNote: (folder) => void run(() => openDailyNote(folder)),
    reveal: (target) => void run(() => revealItemInDir(target)),
    viewImage: (target) => setViewedImage(target),
    closeProject: () => void run(goHome),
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
      // Renaming rewrites the links to it in other files, maybe the open one.
      await autosave();
      const linking = (await backlinks(root, target)).length;
      if (
        linking > 0 &&
        !(await ask(
          `Renomear e atualizar os links em ${linking === 1 ? "1 documento" : `${linking} documentos`}?`,
          {
            title: "Ogam",
            okLabel: "Renomear e atualizar",
            cancelLabel: "Cancelar",
          },
        ))
      )
        return;
      // Keep editing the open file under its new path; unsaved edits stay.
      retarget(target, await renameEntry(root, target, name));
    }),
    move: projectAction(async (root, target: string, folder: string) => {
      retarget(target, await moveEntry(root, target, folder));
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
      parked.current.forEach((_, id) => {
        const tab = tabsRef.current.find((t) => t.id === id);
        if (within(tab?.path ?? null, entry.path)) parked.current.delete(id);
      });
      updateTabs(
        tabsRef.current.filter(
          (t) => t.id === activeTab.current || !within(t.path, entry.path),
        ),
      );
      if (!opened) return;
      // Counted as saved, so closing the tab does not write the file back.
      savedMarkdown.current = toMarkdownFile(editor);
      if (activeTab.current === null) clearEditor();
      else await closeTab(activeTab.current);
    }),
  };

  // Comments live in the project's .ogam/, so only files inside an open project have them.
  const commentRoot =
    project !== null && within(path, project.root) ? project.root : null;

  // Save as, rename and move change where new images go.
  useEffect(() => setImageContext(commentRoot, path), [commentRoot, path]);

  const showSidebar = project !== null && sidebarOpen;
  // No document: the start screen, or inside a project its home page.
  const blank = path === null && !pastStart;
  const showWelcome = blank && project === null;
  const showProjectHome = blank && project !== null;
  const projectFiles =
    project === null ? [] : files(project.entries, project.root);
  const save: SaveState = {
    titled: path !== null,
    dirty,
    saving: saveState === "saving",
    failed: saveState === "failed",
    autosave: autosaveOn,
  };
  // An untitled document stays unwritten until "Salvar como…", so it keeps the dot.
  const unsavedDot = dirty && (path === null || saveStatus(save)?.alert);
  // project / folders / file, without the .md
  const crumbs = [
    ...(commentRoot !== null && project !== null && path !== null
      ? [
          fileName(project.root),
          ...path
            .slice(project.root.length + 1)
            .split(/[\\/]/)
            .slice(0, -1),
        ]
      : []),
    fileName(path).replace(/\.md$/i, ""),
  ];

  // [[links]] only resolve inside a project, against its files.
  function linkTargets(): LinkTargets | null {
    if (project === null || commentRoot === null) return null;
    const paths = files(project.entries, project.root).map((f) => f.path);
    return { files: paths, from: path };
  }

  // Cmd+click on a [[link]] opens its file, or offers to create it next to the open one.
  async function followLink(name: string) {
    const targets = linkTargets();
    if (targets === null || path === null) return;
    const target = resolveLink(targets, name);
    if (target !== null) return openFromSidebar(target);
    const create = await ask(`Criar ${name}.md?`, {
      title: "Ogam",
      okLabel: "Criar",
    });
    if (create) sidebarActions.newFile(path.replace(/[\\/][^\\/]*$/, ""), name);
  }

  function openFind(replace: boolean) {
    setFind((open) => ({ replace, focus: (open?.focus ?? 0) + 1 }));
  }

  // `text` fills the search box, from the palette's query.
  function openProjectSearch(text?: string) {
    if (project === null) return;
    setSidebarOpen(true);
    setProjectSearchText(text);
    setProjectSearch((open) => (open ?? 0) + 1);
  }

  // Opens a project search result and selects it with the in-file search.
  async function openMatch(file: string, query: SearchQuery, index: number) {
    if (file !== docPath.current) {
      await openFromSidebar(file);
      // Unsaved changes kept: the other file did not open.
      if (docPath.current !== file) return;
    }
    const matches = findMatches(editor.state.doc, query);
    // shortcut: the n-th match of the raw file is taken as the n-th in the editor; they differ when the query also hits Markdown syntax (a link URL, say), upgrade by mapping source lines to editor positions
    const match = matches[Math.min(index, matches.length - 1)];
    if (match !== undefined)
      editor.chain().setTextSelection(match).scrollIntoView().run();
    // Marks the selected match as current even when the bar's query is unchanged.
    editor.view.dispatch(setSearch(editor.state, query));
    setFind((open) => ({
      replace: open?.replace ?? false,
      focus: (open?.focus ?? 0) + 1,
      query,
    }));
  }

  function closeFind() {
    setFind(null);
    editor.view.focus();
  }

  function startComment() {
    const quote = quoteSelection(editor.state);
    if (commentRoot === null || quote.quote.trim() === "") return;
    setDraft({ ...quote, at: editor.state.selection.from });
    setPanel("comments");
  }

  async function saveFile(saveAs: boolean) {
    if (showProjectHome) return;
    const target =
      saveAs || docPath.current === null
        ? await pickSavePath(project?.root ?? null)
        : docPath.current;
    if (target === null) return;
    const content = toMarkdownFile(editor);
    await writeFile(target, content);
    setPath(target);
    // Saving the start screen's untitled text makes it a tab.
    ensureTab();
    // Edits typed while the write was in flight keep the document dirty.
    setDirty(toMarkdownFile(editor) !== content);
    if (project !== null) await openProject(project.root);
  }

  // Shared by Cmd+S and autosave: same serialization, same atomic write.
  async function writeFile(target: string, content: string) {
    // Set first: the watcher reports this write while it is still in flight.
    diskText.current = content;
    setSaveState("saving");
    try {
      await writeMarkdown(target, content);
    } catch (err) {
      setSaveState("failed");
      throw err;
    }
    setSaveState("idle");
    // A failed copy never fails the save.
    if (project !== null && within(target, project.root))
      snapshotVersion(project.root, target, false).catch((err: unknown) =>
        console.error("versions", err),
      );
    // Another file opened during the write: its bookkeeping is not this one's.
    if (docPath.current !== target) return;
    savedMarkdown.current = content;
    saveFailed.current = false;
    dropRecovery();
  }

  /** Saves a titled document (when autosave is on), or else keeps its text as a recovery draft; true when nothing is left unsaved. */
  async function autosave(): Promise<boolean> {
    const content = toMarkdownFile(editor);
    if (content === savedMarkdown.current) return true;
    const target = docPath.current;
    if (target !== null && autosaveOn) {
      try {
        await writeFile(target, content);
        setDirty(toMarkdownFile(editor) !== content);
        return true;
      } catch (err) {
        if (!saveFailed.current)
          await message(String(err), { title: "Ogam", kind: "error" });
        saveFailed.current = true;
      }
    }
    hasRecovery.current = true;
    await writeRecovery(target, content).catch((err: unknown) =>
      console.error("recovery", err),
    );
    return false;
  }

  async function restoreVersion(content: string) {
    if (commentRoot === null || path === null) return;
    // Keeps the text on disk now as a version too, so restoring loses nothing.
    await snapshotVersion(commentRoot, path, true);
    // One step: Cmd+Z brings the current text back; dirty, so saving writes it.
    editor
      .chain()
      .focus()
      .command(({ tr }) => {
        // Its own undo step, even right after typing or opening the file.
        closeHistory(tr);
        return true;
      })
      .setContent(fromMarkdownFile(content), { contentType: "markdown" })
      .run();
  }

  function dropRecovery() {
    if (!hasRecovery.current) return;
    hasRecovery.current = false;
    deleteRecovery().catch((err: unknown) => console.error("recovery", err));
  }

  /** Refreshes the tree and the open files after changes made outside the app. */
  async function diskChanged(paths: string[]) {
    if (project !== null) await openProject(project.root);
    // Unfocused panes have no unsaved edits (leaving a pane saves it): reload them quietly.
    for (const pane of panesRef.current) {
      const tab = tabsRef.current.find((t) => t.id === pane.tab);
      const kept = tab === undefined ? undefined : shown.current.get(tab.id);
      if (
        pane.editor === focusedRef.current ||
        tab?.path == null ||
        kept === undefined ||
        !paths.includes(tab.path)
      )
        continue;
      const content = await readMarkdown(tab.path).catch(() => null);
      if (content === null || content === kept.disk) continue;
      replaceText(fromMarkdownFile(content), editors[pane.editor]);
      shown.current.set(tab.id, {
        saved: toMarkdownFile(editors[pane.editor]),
        disk: content,
      });
    }
    // Read after the await: the user may have opened another file meanwhile.
    const open = docPath.current;
    if (open === null || !paths.includes(open)) return;
    let content: string;
    try {
      content = await readMarkdown(open);
    } catch {
      if (docPath.current !== open) return;
      // shortcut: any read error counts as removed or renamed, upgrade when errors carry a code
      // Untitled, so autosave keeps a draft instead of recreating the old file.
      savedMarkdown.current = "";
      diskText.current = null;
      setPath(null);
      setDirty(true);
      await message("O arquivo foi removido ou renomeado fora do Ogam.", {
        title: "Ogam",
        kind: "warning",
      });
      return;
    }
    if (docPath.current !== open || content === diskText.current) return;
    diskText.current = content;
    const edited = toMarkdownFile(editor) !== savedMarkdown.current;
    // Keeping the edits means the next save overwrites the outside change.
    if (
      edited &&
      !(await ask(
        "Este arquivo mudou fora do Ogam. Recarregar e perder suas alterações?",
        {
          title: "Ogam",
          kind: "warning",
          okLabel: "Recarregar",
          cancelLabel: "Manter as minhas",
        },
      ))
    )
      return;
    if (docPath.current === open) await load(open);
  }

  async function offerRecovery(found: Recovery | null) {
    if (found === null) return;
    hasRecovery.current = true;
    const when = new Date(found.saved).toLocaleString("pt-BR");
    const recover = await ask(
      `Encontramos um texto não salvo de ${when}. Recuperar?`,
      { title: "Ogam", okLabel: "Recuperar", cancelLabel: "Descartar" },
    );
    if (!recover) {
      dropRecovery();
      return;
    }
    replaceText(fromMarkdownFile(found.content));
    // Matches no text: dirty until saved, to its original path if it had one.
    savedMarkdown.current = "";
    diskText.current = null;
    setPath(found.path);
    // shortcut: a reopened tab of the same file is not merged with this one, upgrade if it confuses
    ensureTab();
    setDirty(true);
    setDraft(null);
    setPastStart(true);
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
    // Ctrl+Tab and Cmd+Shift+[ / ] step through the tabs; Cmd+1–8 pick one, Cmd+9 the last.
    const step =
      event.ctrlKey && event.key === "Tab"
        ? event.shiftKey
          ? -1
          : 1
        : event.metaKey && event.shiftKey && event.code === "BracketLeft"
          ? -1
          : event.metaKey && event.shiftKey && event.code === "BracketRight"
            ? 1
            : 0;
    const digit = /^Digit([1-9])$/.exec(event.code)?.[1];
    const target =
      step !== 0
        ? stepTab(tabsRef.current, activeTab.current, step)
        : digit !== undefined && !event.shiftKey && !event.altKey
          ? digit === "9"
            ? tabsRef.current[tabsRef.current.length - 1]
            : tabsRef.current[Number(digit) - 1]
          : undefined;
    if (step !== 0 || (digit !== undefined && !event.shiftKey && !event.altKey))
      event.preventDefault();
    if (target !== undefined) void run(() => switchTab(target.id));
    if (event.code === "KeyT" && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      void run(newTab);
    }
    // By code: with Option held, macOS reports "µ" as the key.
    if (event.altKey && event.code === "KeyM") {
      event.preventDefault();
      startComment();
    }
    if (event.code === "KeyF" && !event.shiftKey) {
      event.preventDefault();
      openFind(event.altKey);
    }
    if (event.code === "Comma") {
      event.preventDefault();
      setSettingsOpen(true);
    }
    if (event.code === "KeyF" && event.shiftKey) {
      event.preventDefault();
      openProjectSearch();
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
    if (event.code === "Enter" && event.shiftKey) {
      event.preventDefault();
      toggleWritingMode(editor.view, "focus");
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

  // The Livro section holding the open file, exported whole in its manual order.
  const book = project?.sections
    .filter((s) => s.kind === "livro")
    .map((section) => ({
      section,
      folder: project.entries.find(
        (e) => e.kind === "folder" && e.name === section.folder,
      ),
    }))
    .find(({ folder }) => folder !== undefined && within(path, folder.path));

  function exportAs(format: ExportFormat, whole: boolean) {
    if (path === null) return;
    const folder = book?.folder;
    void run(() =>
      whole && book !== undefined && folder !== undefined
        ? exportFiles(
            editor,
            format,
            bookFiles(folder, book.section.order ?? []),
            path,
            commentRoot,
            folder.path,
          )
        : exportFiles(
            editor,
            format,
            [path],
            path,
            commentRoot,
            path.replace(/\.md$/i, ""),
          ),
    );
  }

  const paletteCommands: PaletteCommand[] = [
    ...(project?.sections.some((s) => s.kind === "diario")
      ? [
          {
            label: "Nova entrada de hoje",
            shortcut: "⌘⇧D",
            run: () => void run(() => openDailyNote()),
          },
        ]
      : []),
    { label: "Buscar no arquivo", shortcut: "⌘F", run: () => openFind(false) },
    {
      label: "Substituir no arquivo",
      shortcut: "⌘⌥F",
      run: () => openFind(true),
    },
    ...(project !== null
      ? [
          {
            label: "Buscar no projeto",
            shortcut: "⌘⇧F",
            run: () => openProjectSearch(),
          },
        ]
      : []),
    { label: "Novo documento", shortcut: "⌘N", run: () => void run(newFile) },
    { label: "Nova aba", shortcut: "⌘T", run: () => void run(newTab) },
    ...(panes.length < 3
      ? [
          {
            label: "Dividir à direita",
            run: () => void run(() => openInNewPane(null)),
          },
        ]
      : []),
    ...(panes.length > 1
      ? [
          {
            label: "Fechar painel",
            run: () => void run(() => closePane(focused)),
          },
        ]
      : []),
    ...(tabs.active !== null
      ? [
          {
            label: "Fechar aba",
            shortcut: "⌘W",
            run: () => void run(() => closeTab(tabs.active ?? -1)),
          },
        ]
      : []),
    { label: "Ir para a página inicial", run: () => void run(goHome) },
    {
      label: "Abrir pasta…",
      shortcut: "⌘⇧O",
      run: () => void run(openFolder),
    },
    {
      label: "Salvar",
      shortcut: "⌘S",
      run: () => void run(() => saveFile(false)),
    },
    {
      label: "Recolher todos os títulos",
      run: () => editor.view.dispatch(foldAll(editor.state, true)),
    },
    {
      label: "Expandir todos os títulos",
      run: () => editor.view.dispatch(foldAll(editor.state, false)),
    },
    {
      label: "Mostrar estrutura do documento",
      run: () => setPanel("outline"),
    },
    { label: "Inserir diagrama", run: () => insertDiagram(editor) },
    {
      label: "Inserir tabela",
      run: () => editor.commands.insertTable({ rows: 3, cols: 3 }),
    },
    ...(commentRoot !== null
      ? [
          {
            label: "Mostrar quem cita este documento",
            run: () => setPanel("backlinks"),
          },
        ]
      : []),
    ...(
      [
        ["focus", "modo foco"],
        ["typewriter", "modo máquina de escrever"],
        ["typography", "tipografia automática"],
      ] as [WritingMode, string][]
    ).map(([mode, name]) => ({
      id: mode,
      label: `${writingModes(editor.state)[mode] ? "Desativar" : "Ativar"} ${name}`,
      shortcut: mode === "focus" ? "⌘⇧↵" : undefined,
      run: () => toggleWritingMode(editor.view, mode),
    })),
    {
      id: "spellcheck",
      label: spellcheckOn(editor.state)
        ? "Desativar corretor ortográfico"
        : "Ativar corretor ortográfico",
      run: () =>
        editor.view.dispatch(
          setSpellcheck(editor.state, !spellcheckOn(editor.state)),
        ),
    },
    {
      id: "autosave",
      label: autosaveOn
        ? "Desativar salvamento automático"
        : "Ativar salvamento automático",
      run: () => updateSettings({ autosave: !autosaveOn }),
    },
    {
      label: "Selecionar próxima ocorrência",
      shortcut: "⌘D",
      run: () => selectNextOccurrence(editor.view),
    },
    ...(commentRoot !== null
      ? [{ label: "Versões anteriores…", run: () => setVersionsOpen(true) }]
      : []),
    {
      label: "Definir meta deste documento…",
      run: () => setGoalPrompt("document"),
    },
    { label: "Definir meta diária…", run: () => setGoalPrompt("daily") },
    ...(project !== null && project.tags.length > 0
      ? [{ label: "Filtrar por tag…", run: () => setTagPicker(true) }]
      : []),
    {
      label: "Configurações…",
      shortcut: "⌘,",
      run: () => setSettingsOpen(true),
    },
    ...(path !== null
      ? EXPORT_FORMATS.map(([name, format]) => ({
          label: `Exportar como ${name}…`,
          run: () => exportAs(format, false),
        }))
      : []),
    ...(book !== undefined
      ? [{ label: "Exportar o Livro inteiro…", run: () => setBookExport(true) }]
      : []),
    {
      id: "sidebar",
      label: sidebarOpen ? "Ocultar barra lateral" : "Mostrar barra lateral",
      shortcut: "⌘\\",
      run: () => setSidebarOpen((open) => !open),
    },
  ];

  // Offered by the empty palette; each only when it applies.
  const suggestedCommands = [
    "Nova entrada de hoje",
    "Buscar no projeto",
    "focus",
    "Definir meta deste documento…",
    "Versões anteriores…",
  ];

  // Next to the open file when it is in the project, else at its root.
  function createDocument(name: string) {
    if (project === null) return;
    const folder = within(path, project.root)
      ? path.replace(/[\\/][^\\/]*$/, "")
      : project.root;
    sidebarActions.newFile(folder, name);
  }

  // Captured on the window, before ProseMirror moves the cursor into the link.
  const onMouseDown = useEffectEvent((event: MouseEvent) => {
    if (!(event.metaKey || event.ctrlKey)) return;
    const link =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-wikilink]")
        : null;
    if (link === null || !editor.view.dom.contains(link)) return;
    event.preventDefault();
    event.stopPropagation();
    void run(() => followLink(link.dataset.wikilink ?? ""));
  });

  const syncLinks = useEffectEvent(() =>
    editor.view.dispatch(setLinkTargets(editor.state, linkTargets())),
  );
  useEffect(() => syncLinks(), [project, path]);

  const onCloseRequested = useEffectEvent(
    async (event: { preventDefault: () => void }) => {
      if (!(await confirmDiscard())) event.preventDefault();
    },
  );

  const onIdle = useEffectEvent(() => void autosave());
  const onDiskChanged = useEffectEvent(
    (paths: string[]) => void run(() => diskChanged(paths)),
  );
  const onRecovery = useEffectEvent(
    (found: Recovery | null) => void run(() => offerRecovery(found)),
  );

  // Autosave 2 s after the last edit and when the window loses focus.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => onIdle(), AUTOSAVE_DELAY);
    };
    const onBlur = () => onIdle();
    editor.on("update", schedule);
    window.addEventListener("blur", onBlur);
    return () => {
      clearTimeout(timer);
      editor.off("update", schedule);
      window.removeEventListener("blur", onBlur);
    };
  }, [editor]);

  const syncSettings = useEffectEvent(() => editors.forEach(matchSettings));
  useEffect(
    () => syncSettings(),
    [prefs.spellcheck, prefs.focus, prefs.typewriter, prefs.typography],
  );

  // Titled tabs inside the project come back with it.
  useEffect(() => {
    if (project === null) return;
    saveTabs(
      project.root,
      tabs.list.filter((t) => within(t.path, project.root)),
      within(path, project.root) ? path : null,
    );
  }, [project, tabs, path]);

  const watched = project?.root ?? path;
  useEffect(() => {
    // Replaces the previous watch; nothing is lost if it fails, changes just go unnoticed.
    watchPath(watched).catch((err: unknown) => console.error("watch", err));
  }, [watched]);

  const onReopen = useEffectEvent((opened: Project) =>
    run(() => reopen(opened)),
  );

  useEffect(() => {
    const last = localStorage.getItem(LAST_PROJECT);
    // Forgotten so a moved folder doesn't fail on every start; the error is still shown.
    const reopened =
      last === null
        ? Promise.resolve()
        : loadProject(last).then(onReopen, async (err: unknown) => {
            localStorage.removeItem(LAST_PROJECT);
            setPastStart(false);
            await message(
              `Não foi possível reabrir o projeto ${last}: ${String(err)}`,
              { title: "Ogam", kind: "error" },
            );
          });
    // After the last document, so it never replaces a recovered draft.
    void reopened
      .then(readRecovery)
      .then(onRecovery, (err: unknown) => console.error("recovery", err));
    const unlisten = onDiskChange((paths) => onDiskChanged(paths));
    return () => void unlisten.then((stop) => stop());
  }, []);

  const onAppMenu = useEffectEvent(
    (
      action:
        | "new"
        | "open"
        | "folder"
        | "save"
        | "save-as"
        | "close-tab"
        | "close-window",
    ) => {
      if (action === "close-tab" && activeTab.current !== null)
        void run(() => closeTab(activeTab.current ?? -1));
      // Through the close request, which asks about unsaved changes.
      if (action === "close-window") void run(() => getCurrentWindow().close());
      if (action === "new") void run(newFile);
      if (action === "open") void run(openFile);
      if (action === "folder") void run(openFolder);
      if (action === "save" || action === "save-as")
        void run(() => saveFile(action === "save-as"));
    },
  );

  useEffect(() => {
    // Shortcuts stay in onKeyDown; the menu only lists the actions, except Cmd+W:
    // the menu takes it before the page sees it.
    setAppMenu([
      { text: "Novo documento", action: () => onAppMenu("new") },
      { text: "Abrir…", action: () => onAppMenu("open") },
      { text: "Abrir pasta…", action: () => onAppMenu("folder") },
      "separator",
      { text: "Salvar", action: () => onAppMenu("save") },
      { text: "Salvar como…", action: () => onAppMenu("save-as") },
      "separator",
      {
        text: "Fechar aba",
        accelerator: "CmdOrCtrl+W",
        action: () => onAppMenu("close-tab"),
      },
      {
        text: "Fechar janela",
        accelerator: "CmdOrCtrl+Shift+W",
        action: () => onAppMenu("close-window"),
      },
    ]).catch((err: unknown) => {
      // The default menu stays; nothing is lost.
      console.error("app menu", err);
    });
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onMouseDown, true);
    const unlisten = getCurrentWindow().onCloseRequested(onCloseRequested);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onMouseDown, true);
      void unlisten.then((stop) => stop());
    };
  }, []);

  return (
    <div className="flex h-screen flex-col bg-canvas text-ink">
      <header
        data-tauri-drag-region
        className="flex h-11 shrink-0 items-center border-b border-line bg-surface text-sm select-none"
      >
        {/* pl-24 clears the macOS traffic lights over the overlay title bar. */}
        <div
          data-tauri-drag-region
          className={`flex h-full shrink-0 items-center gap-2 pr-2 pl-24 ${showSidebar ? "w-64 border-r border-line" : ""}`}
        >
          <button
            type="button"
            aria-label="Página inicial"
            title="Ir para a página inicial"
            onClick={() => void run(goHome)}
            className="-ml-1 flex items-center gap-2 rounded-md px-1 py-0.5 hover:bg-line"
          >
            <Logo />
            <span className="font-semibold">Ogam</span>
          </button>
          {project !== null && (
            <button
              type="button"
              aria-label={
                sidebarOpen ? "Ocultar barra lateral" : "Mostrar barra lateral"
              }
              aria-pressed={sidebarOpen}
              title="Barra lateral (⌘\)"
              onClick={() => setSidebarOpen((open) => !open)}
              className={`${showSidebar ? "ml-auto" : "ml-2"} ${iconButton}`}
            >
              <SidebarIcon />
            </button>
          )}
        </div>
        <div
          data-tauri-drag-region
          className="flex h-full min-w-0 flex-1 items-center gap-3 px-3"
        >
          {!blank && tabs.list.length > 0 && (
            <div
              role="tablist"
              aria-label="Abas"
              className="flex min-w-0 items-center gap-1 overflow-x-auto"
              onDragOver={(event) => {
                if (!draggedHere(event)) return;
                event.preventDefault();
                setTabDrop(tabs.list.length);
              }}
              onDragLeave={(event) => {
                if (
                  !(event.relatedTarget instanceof Node) ||
                  !event.currentTarget.contains(event.relatedTarget)
                )
                  setTabDrop(null);
              }}
              onDrop={(event) => {
                event.preventDefault();
                const at = tabDrop ?? tabs.list.length;
                setTabDrop(null);
                dropOnTabs(event.dataTransfer, at);
              }}
            >
              {tabs.list.map((tab, index) => {
                const active = tab.id === tabs.active;
                // Shown in another pane of a split.
                const inView = panes.some(
                  (p) => p.editor !== focused && p.tab === tab.id,
                );
                const name = fileName(tab.path);
                return (
                  <div
                    key={tab.id}
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData(TAB_DRAG, String(tab.id));
                      event.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => setTabDrop(null)}
                    onDragOver={(event) => {
                      if (!draggedHere(event)) return;
                      event.preventDefault();
                      event.stopPropagation();
                      const box = event.currentTarget.getBoundingClientRect();
                      setTabDrop(
                        index +
                          (event.clientX > box.left + box.width / 2 ? 1 : 0),
                      );
                    }}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      tabMenu(tab);
                    }}
                    // The inset line on the left marks where a dragged tab or file lands.
                    className={`group flex max-w-48 min-w-0 shrink-0 items-center gap-1 rounded-md py-1 pr-1 pl-2.5 ${active ? "bg-line/60" : inView ? "bg-line/30" : "text-muted hover:bg-line/40"} ${tabDrop === index ? "shadow-[inset_2px_0_0_var(--color-accent)]" : ""}`}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active}
                      title={tab.path ?? name}
                      onClick={() => void run(() => switchTab(tab.id))}
                      className="flex min-w-0 items-center gap-2"
                    >
                      <FileIcon className="size-3.5 text-muted" />
                      <span className="truncate">{name}</span>
                      {active && unsavedDot && (
                        <span
                          aria-label="Alterações não salvas"
                          className="text-accent"
                        >
                          ●
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`Fechar ${name}`}
                      title="Fechar aba (⌘W)"
                      onClick={() => void run(() => closeTab(tab.id))}
                      className={`rounded p-0.5 text-muted hover:bg-line hover:text-ink ${active ? "" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"}`}
                    >
                      <CloseIcon className="size-3" />
                    </button>
                  </div>
                );
              })}
              <button
                type="button"
                aria-label="Nova aba"
                title="Nova aba (⌘T)"
                onClick={() => void run(newTab)}
                className={`${iconButton} ${tabDrop === tabs.list.length ? "shadow-[inset_2px_0_0_var(--color-accent)]" : ""}`}
              >
                <PlusIcon className="size-3.5" />
              </button>
            </div>
          )}
          {!blank && (
            <button
              type="button"
              aria-label={
                panel === "outline" ? "Ocultar estrutura" : "Mostrar estrutura"
              }
              aria-pressed={panel === "outline"}
              title="Estrutura"
              onClick={() => togglePanel("outline")}
              className={`ml-auto ${iconButton}`}
            >
              <OutlineIcon />
            </button>
          )}
          {commentRoot !== null && (
            <button
              type="button"
              aria-label={
                panel === "backlinks"
                  ? "Ocultar quem cita este documento"
                  : "Mostrar quem cita este documento"
              }
              aria-pressed={panel === "backlinks"}
              title="Quem cita este documento"
              onClick={() => togglePanel("backlinks")}
              className={iconButton}
            >
              <LinkIcon />
            </button>
          )}
          {commentRoot !== null && (
            <button
              type="button"
              aria-label={
                panel === "comments"
                  ? "Ocultar comentários"
                  : "Mostrar comentários"
              }
              aria-pressed={panel === "comments"}
              title="Comentários"
              onClick={() => togglePanel("comments")}
              className={iconButton}
            >
              <MarginIcon />
            </button>
          )}
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        {showSidebar && projectSearch !== null && (
          <ProjectSearch
            key={project.root}
            root={project.root}
            focus={projectSearch}
            text={projectSearchText}
            openFile={path}
            dirty={dirty}
            open={(file, query, index) =>
              void run(() => openMatch(file, query, index))
            }
            reload={async () => {
              if (path !== null) await load(path);
            }}
            run={run}
            close={() => setProjectSearch(null)}
          />
        )}
        {showSidebar && projectSearch === null && (
          <Sidebar
            root={project.root}
            name={fileName(project.root)}
            entries={project.entries}
            sections={project.sections}
            current={path}
            actions={sidebarActions}
            tags={project.tags}
            tag={tagFilter}
            setTag={setTagFilter}
          />
        )}
        {showWelcome && (
          <div className="flex-1 overflow-y-auto">
            <Welcome
              recent={recent}
              openFolder={() => void run(openFolder)}
              openSample={() => void run(openSample)}
              newFile={() => void run(newFile)}
              openFile={() => void run(openFile)}
              openProject={(root) => void run(() => openRecent(root))}
              forget={(root) => {
                forgetProject(root);
                setRecent(recentProjects());
              }}
            />
          </div>
        )}
        {showProjectHome && (
          <div className="flex-1 overflow-y-auto">
            <ProjectHome
              name={fileName(project.root)}
              recent={recentFiles(project.root).flatMap(
                (f) => projectFiles.find((item) => item.path === f) ?? [],
              )}
              open={(file) => void run(() => openFromSidebar(file))}
            />
          </div>
        )}
        {/* Hidden, not unmounted: the editors keep their state behind the start screen. */}
        <main ref={paneRow} hidden={blank} className="flex min-w-0 flex-1">
          {panes.map((pane, i) => {
            const isFocused = pane.editor === focused;
            const drop = paneDrop?.editor === pane.editor ? paneDrop : null;
            const overPane = (event: ReactDragEvent) => {
              if (!draggedHere(event)) return;
              event.preventDefault();
              const box = event.currentTarget.getBoundingClientRect();
              setPaneDrop({
                editor: pane.editor,
                right:
                  panes.length < 3 &&
                  event.clientX > box.left + box.width * 0.7,
              });
            };
            return (
              <Fragment key={pane.editor}>
                {i > 0 && (
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Redimensionar painéis"
                    aria-valuenow={Math.round(panes[i - 1].size * 100)}
                    tabIndex={0}
                    onPointerDown={(event) => startResize(i - 1, event)}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowLeft") nudgePanes(i - 1, -0.05);
                      if (event.key === "ArrowRight") nudgePanes(i - 1, 0.05);
                    }}
                    className="w-1 shrink-0 cursor-col-resize bg-line hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:outline-none"
                  />
                )}
                <section
                  aria-label={panes.length > 1 ? `Painel ${i + 1}` : undefined}
                  style={{ flexGrow: pane.size, flexBasis: 0 }}
                  // A line on top marks the focused pane of a split.
                  className={`relative min-w-0 border-t-2 ${panes.length > 1 && isFocused ? "border-accent" : "border-transparent"}`}
                  onFocus={() => {
                    if (!isFocused) void run(() => focusPane(pane.editor));
                  }}
                  onDragOver={overPane}
                >
                  <div
                    ref={(element) => {
                      scrollers.current[pane.editor] = element;
                    }}
                    className="h-full overflow-y-auto"
                  >
                    {isFocused && find !== null && (
                      // h-0: the bar floats over the text instead of pushing it down.
                      <div className="sticky top-3 z-20 flex h-0 items-start justify-end px-4">
                        <FindBar
                          editor={editor}
                          withReplace={find.replace}
                          focus={find.focus}
                          query={find.query}
                          onClose={closeFind}
                        />
                      </div>
                    )}
                    {/* The text stays centred; an open panel (third column) moves it only when space runs out. */}
                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,48rem)_1fr]">
                      <EditorContent
                        editor={editors[pane.editor]}
                        className="col-start-2 min-w-0 px-8 py-12"
                      />
                      {isFocused && panel === "outline" && (
                        <Outline editor={editor} />
                      )}
                      {isFocused &&
                        project !== null &&
                        path !== null &&
                        commentRoot !== null &&
                        panel === "backlinks" && (
                          <Backlinks
                            root={commentRoot}
                            path={path}
                            entries={project.entries}
                            open={(file) =>
                              void run(() => openFromSidebar(file))
                            }
                          />
                        )}
                      {isFocused &&
                        commentRoot !== null &&
                        panel === "comments" && (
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
                    {isFocused && project !== null && commentRoot !== null && (
                      <LinkSuggest
                        editor={editor}
                        root={project.root}
                        entries={project.entries}
                      />
                    )}
                    {isFocused && (
                      <WikiLinkPreview
                        editor={editor}
                        resolve={(name) => {
                          const targets = linkTargets();
                          return targets === null
                            ? null
                            : resolveLink(targets, name);
                        }}
                      />
                    )}
                    {isFocused && (
                      <FormattingMenu
                        editor={editor}
                        onComment={
                          commentRoot === null ? undefined : startComment
                        }
                      />
                    )}
                  </div>
                  {panes.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Fechar painel ${i + 1}`}
                      title="Fechar painel (a aba continua aberta)"
                      onClick={() => void run(() => closePane(pane.editor))}
                      className={`absolute top-2 right-3 z-10 ${iconButton}`}
                    >
                      <CloseIcon className="size-3.5" />
                    </button>
                  )}
                  {drop !== null && (
                    <div
                      data-testid="pane-drop"
                      className="absolute inset-0 z-30"
                      onDragOver={overPane}
                      onDragLeave={() => setPaneDrop(null)}
                      onDrop={(event) => {
                        event.preventDefault();
                        setPaneDrop(null);
                        dropOnPane(event.dataTransfer, pane.editor, drop.right);
                      }}
                    >
                      <div
                        className={`pointer-events-none absolute inset-y-2 flex items-center justify-center rounded-lg border-2 border-dashed border-accent bg-accent/10 text-sm text-ink ${drop.right ? "right-2 w-[30%]" : "inset-x-2"}`}
                      >
                        {drop.right ? "Abrir à direita" : "Abrir aqui"}
                      </div>
                    </div>
                  )}
                </section>
              </Fragment>
            );
          })}
        </main>
      </div>
      {!blank && (
        <StatusBar
          editor={editor}
          crumbs={crumbs}
          save={save}
          saveAs={() => void run(() => saveFile(true))}
          dailyGoal={daily}
          toggleFocus={() => toggleWritingMode(editor.view, "focus")}
          setGoal={setGoalPrompt}
          openVersions={
            commentRoot !== null && path !== null
              ? () => setVersionsOpen(true)
              : undefined
          }
        />
      )}
      {viewedImage !== null && project !== null && (
        <ImageViewer
          root={project.root}
          path={viewedImage}
          reveal={(target) => void run(() => revealItemInDir(target))}
          close={() => setViewedImage(null)}
        />
      )}
      {versionsOpen && commentRoot !== null && path !== null && (
        <Versions
          root={commentRoot}
          path={path}
          restore={restoreVersion}
          run={run}
          close={() => {
            setVersionsOpen(false);
            editor.view.focus();
          }}
        />
      )}
      {paletteOpen && (
        <Palette
          root={project?.root ?? null}
          entries={project?.entries ?? []}
          recent={project === null ? [] : recentFiles(project.root)}
          commands={paletteCommands}
          suggested={suggestedCommands}
          searchProject={project === null ? undefined : openProjectSearch}
          createDocument={project === null ? undefined : createDocument}
          openFile={(file) => void run(() => openFromSidebar(file))}
          close={() => {
            setPaletteOpen(false);
            // Synchronous: commands.focus() waits a frame and could steal focus from a reopened palette.
            editor.view.focus();
          }}
        />
      )}
      {settingsOpen && (
        <SettingsDialog
          editor={editor}
          close={() => {
            setSettingsOpen(false);
            editor.view.focus();
          }}
        />
      )}
      {goalPrompt !== null && (
        <GoalPrompt
          label={
            goalPrompt === "daily" ? "Meta diária" : "Meta deste documento"
          }
          initial={
            goalPrompt === "daily"
              ? daily
              : (documentGoal(editor.state.doc) ?? 0)
          }
          done={(goal) => {
            setGoalPrompt(null);
            if (goal !== null && goalPrompt === "daily")
              updateSettings({ dailyGoal: goal });
            if (goal !== null && goalPrompt === "document")
              editor.view.dispatch(setDocumentGoal(editor.state, goal));
            editor.view.focus();
          }}
        />
      )}
      {bookExport && (
        <Palette
          root={null}
          entries={[]}
          recent={[]}
          placeholder="Exportar o Livro como…"
          group="Formatos"
          action="Exportar"
          commands={EXPORT_FORMATS.map(([name, format]) => ({
            label: name,
            run: () => exportAs(format, true),
          }))}
          openFile={() => {}}
          close={() => {
            setBookExport(false);
            editor.view.focus();
          }}
        />
      )}
      {tagPicker && project !== null && (
        <Palette
          root={null}
          entries={[]}
          recent={[]}
          placeholder="Filtrar por tag…"
          group="Tags"
          action="Filtrar"
          commands={project.tags.map((t) => ({
            label: `#${t.name} (${t.files.length})`,
            run: () => {
              setTagFilter(t.key);
              setSidebarOpen(true);
              setProjectSearch(null);
            },
          }))}
          openFile={() => {}}
          close={() => {
            setTagPicker(false);
            editor.view.focus();
          }}
        />
      )}
    </div>
  );
}

export default App;
