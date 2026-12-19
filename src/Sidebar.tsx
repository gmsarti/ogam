import { useState, type DragEvent, type MouseEvent } from "react";
import { FILE_DRAG } from "./tabs";
import { showMenu, type MenuEntry } from "./context-menu";
import type { ProjectEntry, Section, SectionKind } from "./documents";
import {
  ChevronIcon,
  CloseIcon,
  FileIcon,
  ImageIcon,
  FolderIcon,
  KindIcon,
  MoreIcon,
  PlusIcon,
} from "./icons";
import { Button, IconButton } from "./Button";
import { KIND_LABELS } from "./kinds";
import { reorder, sortByOrder } from "./order";
import { filterTree, type Tag } from "./tags";

const SECTION_KINDS: Record<SectionKind, { label: string; folder: string }> = {
  diario: { label: KIND_LABELS.diario, folder: "diario" },
  livro: { label: KIND_LABELS.livro, folder: "livro" },
  verbete: { label: KIND_LABELS.verbete, folder: "verbetes" },
  projeto: { label: KIND_LABELS.projeto, folder: "projetos" },
  fichamento: { label: KIND_LABELS.fichamento, folder: "fichamentos" },
};

export interface SidebarActions {
  open: (path: string, inNewTab?: boolean) => void;
  newFile: (folder: string, name: string) => void;
  newFolder: (folder: string, name: string) => void;
  rename: (path: string, name: string) => void;
  duplicate: (path: string) => void;
  trash: (entry: ProjectEntry) => void;
  reveal: (path: string) => void;
  viewImage: (path: string) => void;
  setSection: (section: Section) => void;
  removeSection: (folder: string) => void;
  dailyNote: (folder: string) => void;
  closeProject: () => void;
  move: (path: string, folder: string) => void;
  setOrder: (folder: string, order: string[]) => void;
}

/** A folder inside a Livro section: its path relative to the section. */
interface Livro {
  section: Section;
  prefix: string;
}

type Place = "before" | "after" | "into";

function parentOf(path: string): string {
  return path.slice(0, Math.max(path.lastIndexOf("/"), 0));
}

/** All folders of the tree, depth first. */
function foldersOf(entries: ProjectEntry[]): string[] {
  return entries.flatMap((entry) =>
    entry.kind === "folder" ? [entry.path, ...foldersOf(entry.children)] : [],
  );
}

const DROP_STYLE: Record<Place, string> = {
  before: "shadow-[inset_0_2px_0_0_var(--color-accent)]",
  after: "shadow-[inset_0_-2px_0_0_var(--color-accent)]",
  into: "rounded bg-line",
};

interface SidebarProps {
  root: string;
  name: string;
  entries: ProjectEntry[];
  sections: Section[];
  current: string | null;
  actions: SidebarActions;
  tags: Tag[];
  /** Key of the tag filtering the tree, if any. */
  tag: string | null;
  setTag: (key: string | null) => void;
}

type Editing =
  | { mode: "rename"; path: string; name: string }
  | { mode: "new-file" | "new-folder"; folder: string };

function NameInput({
  initial,
  onDone,
}: {
  initial: string;
  onDone: (name: string | null) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <input
      aria-label="Nome"
      autoFocus
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onFocus={(event) => event.target.select()}
      onKeyDown={(event) => {
        if (event.key === "Enter") onDone(value.trim() || null);
        if (event.key === "Escape") onDone(null);
      }}
      onBlur={() => onDone(null)}
      // Inside a <summary>, clicks and Space would toggle the folder.
      onClick={(event) => event.preventDefault()}
      onKeyUp={(event) => event.preventDefault()}
      className="w-full rounded border border-accent bg-canvas px-1 py-0.5 text-ink outline-none"
    />
  );
}

const rowActions =
  "ml-auto shrink-0 px-1 text-muted opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-ink";

export function Sidebar({
  root,
  name,
  entries,
  sections,
  current,
  actions,
  tags,
  tag,
  setTag,
}: SidebarProps) {
  const active = tags.find((t) => t.key === tag);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [addingSection, setAddingSection] = useState(false);
  const [drag, setDrag] = useState<ProjectEntry | null>(null);
  const [drop, setDrop] = useState<{ path: string; place: Place } | null>(null);

  function startNew(mode: "new-file" | "new-folder", folder: string) {
    // The input lives inside the folder, so make sure it is expanded.
    document
      .querySelector(`details[data-path="${CSS.escape(folder)}"]`)
      ?.setAttribute("open", "");
    setEditing({ mode, folder });
  }

  function finishEditing(value: string | null) {
    const edit = editing;
    setEditing(null);
    if (edit === null || value === null) return;
    if (edit.mode === "rename") {
      if (value !== edit.name) actions.rename(edit.path, value);
    } else if (edit.mode === "new-file") actions.newFile(edit.folder, value);
    else actions.newFolder(edit.folder, value);
  }

  function sectionOf(entry: ProjectEntry): Section | undefined {
    const topLevel = entry.path.slice(0, -entry.name.length - 1) === root;
    return topLevel ? sections.find((s) => s.folder === entry.name) : undefined;
  }

  function kindItems(folder: string, skip?: SectionKind): MenuEntry[] {
    return Object.entries(SECTION_KINDS)
      .filter(([kind]) => kind !== skip)
      .map(([kind, { label }]) => ({
        text: label,
        action: () => actions.setSection({ folder, kind: kind as SectionKind }),
      }));
  }

  /** "Mover para", plus up/down inside a Livro. */
  function moveItems(
    entry: ProjectEntry,
    siblings: string[],
    livro?: Livro,
  ): MenuEntry[] {
    const items: MenuEntry[] = [];
    if (livro !== undefined) {
      const self = livro.prefix + entry.name;
      const index = siblings.indexOf(self);
      const step = (target: string, place: "before" | "after") => () =>
        actions.setOrder(
          livro.section.folder,
          reorder(livro.section.order ?? [], siblings, self, target, place),
        );
      if (index > 0)
        items.push({
          text: "Mover para cima",
          action: step(siblings[index - 1], "before"),
        });
      if (index < siblings.length - 1)
        items.push({
          text: "Mover para baixo",
          action: step(siblings[index + 1], "after"),
        });
    }
    const targets = [root, ...foldersOf(entries)].filter((folder) =>
      canMoveInto(entry, folder),
    );
    if (targets.length > 0)
      items.push({
        text: "Mover para",
        items: targets.map((folder) => ({
          text: folder === root ? name : folder.slice(root.length + 1),
          action: () => actions.move(entry.path, folder),
        })),
      });
    return items;
  }

  function canMoveInto(entry: ProjectEntry, folder: string): boolean {
    const inside = folder === entry.path || folder.startsWith(`${entry.path}/`);
    return (
      sectionOf(entry) === undefined &&
      !inside &&
      parentOf(entry.path) !== folder
    );
  }

  function menuFor(
    entry: ProjectEntry,
    siblings: string[],
    livro?: Livro,
  ): MenuEntry[] {
    const moves = moveItems(entry, siblings, livro);
    const common: MenuEntry[] = [
      {
        text: "Renomear",
        action: () =>
          setEditing({ mode: "rename", path: entry.path, name: entry.name }),
      },
      { text: "Mostrar no Finder", action: () => actions.reveal(entry.path) },
    ];
    const trash: MenuEntry = {
      text: "Mover para a Lixeira",
      action: () => actions.trash(entry),
    };
    // No rename: it would add .md and break the links that show the image.
    if (entry.kind === "image") return [common[1], "separator", trash];
    if (entry.kind === "file") {
      return [
        ...common,
        { text: "Duplicar", action: () => actions.duplicate(entry.path) },
        ...moves,
        "separator",
        trash,
      ];
    }
    const section = sectionOf(entry);
    const topLevel = entry.path.slice(0, -entry.name.length - 1) === root;
    const sectionItems: MenuEntry[] =
      section !== undefined
        ? [
            ...(section.kind === "diario"
              ? [
                  {
                    text: "Entrada de hoje",
                    action: () => actions.dailyNote(entry.name),
                  },
                ]
              : []),
            { text: "Mudar tipo", items: kindItems(entry.name, section.kind) },
            {
              text: "Remover seção (a pasta fica)",
              action: () => actions.removeSection(entry.name),
            },
          ]
        : topLevel
          ? [{ text: "Tornar seção", items: kindItems(entry.name) }]
          : [];
    return [
      { text: "Novo arquivo", action: () => startNew("new-file", entry.path) },
      { text: "Nova pasta", action: () => startNew("new-folder", entry.path) },
      "separator",
      ...common,
      ...moves,
      ...(sectionItems.length > 0
        ? ["separator" as const, ...sectionItems]
        : []),
      "separator",
      trash,
    ];
  }

  const rootMenu: MenuEntry[] = [
    { text: "Novo arquivo", action: () => startNew("new-file", root) },
    { text: "Nova pasta", action: () => startNew("new-folder", root) },
    { text: "Adicionar seção", action: () => setAddingSection(true) },
    "separator",
    { text: "Mostrar no Finder", action: () => actions.reveal(root) },
    "separator",
    { text: "Fechar projeto", action: actions.closeProject },
  ];

  function onMenu(entries: MenuEntry[]) {
    return (event: MouseEvent) => {
      event.preventDefault(); // also keeps <summary> from toggling
      event.stopPropagation();
      void showMenu(entries);
    };
  }

  // Inside a Livro, dropping on the top or bottom of a sibling reorders;
  // dropping on a folder (its middle, in a Livro) moves into it.
  function placeFor(
    event: DragEvent,
    entry: ProjectEntry,
    livro?: Livro,
  ): Place | null {
    if (drag === null || drag.path === entry.path) return null;
    const into =
      entry.kind === "folder" && canMoveInto(drag, entry.path) ? "into" : null;
    if (livro === undefined || parentOf(drag.path) !== parentOf(entry.path))
      return into;
    const box = event.currentTarget.getBoundingClientRect();
    const y = (event.clientY - box.top) / box.height;
    if (entry.kind === "folder" && y > 0.25 && y < 0.75) return into;
    return y < 0.5 ? "before" : "after";
  }

  function dragProps(entry: ProjectEntry, siblings: string[], livro?: Livro) {
    return {
      draggable: sectionOf(entry) === undefined,
      onDragStart: (event: DragEvent) => {
        event.stopPropagation();
        event.dataTransfer.setData("text/plain", entry.path);
        // Lets a file be dropped on the tab bar or beside the text to open it.
        if (entry.kind === "file")
          event.dataTransfer.setData(FILE_DRAG, entry.path);
        event.dataTransfer.effectAllowed = "move";
        setDrag(entry);
      },
      onDragEnd: () => {
        setDrag(null);
        setDrop(null);
      },
      onDragOver: (event: DragEvent) => {
        const place = placeFor(event, entry, livro);
        if (place === null) return;
        event.preventDefault();
        event.stopPropagation();
        if (drop?.path !== entry.path || drop.place !== place)
          setDrop({ path: entry.path, place });
      },
      onDragLeave: (event: DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setDrop(null);
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        event.stopPropagation();
        const place = placeFor(event, entry, livro);
        const moved = drag;
        setDrag(null);
        setDrop(null);
        if (moved === null || place === null) return;
        if (place === "into") actions.move(moved.path, entry.path);
        else if (livro !== undefined)
          actions.setOrder(
            livro.section.folder,
            reorder(
              livro.section.order ?? [],
              siblings,
              livro.prefix + moved.name,
              livro.prefix + entry.name,
              place,
            ),
          );
      },
    };
  }

  function dropClass(path: string): string {
    return drop?.path === path ? DROP_STYLE[drop.place] : "";
  }

  function newInput(folder: string) {
    if (editing === null || editing.mode === "rename") return null;
    if (editing.folder !== folder) return null;
    return (
      <li className="py-0.5">
        <NameInput initial="" onDone={finishEditing} />
      </li>
    );
  }

  function tree(list: ProjectEntry[], folder: string, livro?: Livro) {
    const shown =
      livro === undefined
        ? list
        : sortByOrder(list, livro.prefix, livro.section.order ?? []);
    const siblings =
      livro === undefined ? [] : shown.map((e) => livro.prefix + e.name);
    return (
      <ul className="pl-3">
        {newInput(folder)}
        {shown.map((entry) => {
          const renaming =
            editing?.mode === "rename" && editing.path === entry.path;
          const menu = onMenu(menuFor(entry, siblings, livro));
          const dnd = dragProps(entry, siblings, livro);
          const more = (
            <button
              type="button"
              aria-label={`Ações de ${entry.name}`}
              onClick={menu}
              className={rowActions}
            >
              <MoreIcon className="size-3.5" />
            </button>
          );
          if (entry.kind === "image") {
            return (
              <li key={entry.path} className="group flex items-center">
                <button
                  type="button"
                  onClick={() => actions.viewImage(entry.path)}
                  onContextMenu={menu}
                  className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-muted hover:bg-line"
                >
                  <ImageIcon className="size-3.5" />
                  <span className="truncate">{entry.name}</span>
                </button>
                {more}
              </li>
            );
          }
          if (entry.kind === "file") {
            return (
              <li
                key={entry.path}
                {...dnd}
                className={`group flex items-center ${dropClass(entry.path)}`}
              >
                {renaming ? (
                  <NameInput
                    initial={entry.name.replace(/\.md$/i, "")}
                    onDone={finishEditing}
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={(event) =>
                        actions.open(entry.path, event.metaKey || event.ctrlKey)
                      }
                      onContextMenu={menu}
                      aria-current={entry.path === current ? "page" : undefined}
                      className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-ink/85 hover:bg-line aria-[current=page]:bg-accent/15 aria-[current=page]:text-ink aria-[current=page]:ring-1 aria-[current=page]:ring-accent/40"
                    >
                      <FileIcon className="size-3.5 text-muted" />
                      <span className="truncate">
                        {entry.name.replace(/\.md$/i, "")}
                      </span>
                    </button>
                    {more}
                  </>
                )}
              </li>
            );
          }
          const section = sectionOf(entry);
          const inner: Livro | undefined =
            section?.kind === "livro"
              ? { section, prefix: "" }
              : livro !== undefined
                ? { ...livro, prefix: `${livro.prefix}${entry.name}/` }
                : undefined;
          return (
            <li key={entry.path}>
              <details open data-path={entry.path} className="group/folder">
                <summary
                  onContextMenu={menu}
                  {...dnd}
                  className={`${dropClass(entry.path)} group flex cursor-pointer list-none items-center gap-1.5 rounded-md px-1 py-1 text-ink/85 hover:bg-line [&::-webkit-details-marker]:hidden`}
                >
                  {renaming ? (
                    <NameInput initial={entry.name} onDone={finishEditing} />
                  ) : (
                    <>
                      <ChevronIcon className="size-3 text-muted transition-transform group-open/folder:rotate-90" />
                      {section !== undefined ? (
                        <KindIcon
                          kind={section.kind}
                          className="size-3.5 text-accent"
                        />
                      ) : (
                        <FolderIcon className="size-3.5 text-muted" />
                      )}
                      <span className="truncate">{entry.name}</span>
                      {section !== undefined && (
                        <span className="rounded bg-line px-1 text-[11px] text-muted">
                          {KIND_LABELS[section.kind]}
                        </span>
                      )}
                      {section?.kind === "diario" && (
                        <IconButton
                          label={`Entrada de hoje em ${entry.name}`}
                          // ⌘⇧D opens today's entry in the first Diário only (App.tsx).
                          title={
                            section ===
                            sections.find((s) => s.kind === "diario")
                              ? "Entrada de hoje (⌘⇧D)"
                              : "Entrada de hoje"
                          }
                          onClick={(event) => {
                            event.preventDefault();
                            actions.dailyNote(entry.name);
                          }}
                          className="-my-1"
                        >
                          <PlusIcon className="size-3.5" />
                        </IconButton>
                      )}
                      {more}
                    </>
                  )}
                </summary>
                {tree(entry.children, entry.path, inner)}
              </details>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <nav
      aria-label="Projeto"
      className="flex w-64 shrink-0 flex-col border-r border-line bg-surface text-sm"
    >
      <div className="min-h-0 flex-1 overflow-y-auto py-3 pr-2">
        <div
          onContextMenu={onMenu(rootMenu)}
          onDragOver={(event) => {
            if (drag === null || !canMoveInto(drag, root)) return;
            event.preventDefault();
            setDrop({ path: root, place: "into" });
          }}
          onDragLeave={() => setDrop(null)}
          onDrop={(event) => {
            event.preventDefault();
            const moved = drag;
            setDrag(null);
            setDrop(null);
            if (moved !== null && canMoveInto(moved, root))
              actions.move(moved.path, root);
          }}
          className={`group mb-1 flex items-center px-3 py-1 ${dropClass(root)}`}
        >
          <h2 className="truncate text-xs font-semibold tracking-wide text-muted uppercase">
            {name}
          </h2>
          <button
            type="button"
            aria-label={`Ações de ${name}`}
            onClick={onMenu(rootMenu)}
            className={rowActions}
          >
            <MoreIcon className="size-3.5" />
          </button>
        </div>
        {active !== undefined && (
          <div className="mb-1 px-3">
            <span className="inline-flex items-center gap-1 rounded bg-accent/15 px-1.5 py-0.5 text-xs text-ink ring-1 ring-accent/40">
              #{active.name}
              <IconButton
                label="Limpar filtro de tag"
                onClick={() => setTag(null)}
                className="-my-1 -mr-1.5"
              >
                <CloseIcon className="size-3" />
              </IconButton>
            </span>
          </div>
        )}
        {tree(
          active === undefined ? entries : filterTree(entries, active.files),
          root,
        )}
      </div>
      {tags.length > 0 && (
        <div className="max-h-40 overflow-y-auto border-t border-line px-3 py-2">
          <h2 className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">
            Tags
          </h2>
          <ul className="flex flex-wrap gap-1">
            {tags.map((t) => (
              <li key={t.key}>
                <button
                  type="button"
                  aria-pressed={t.key === active?.key}
                  onClick={() => setTag(t.key === active?.key ? null : t.key)}
                  className="group rounded px-1.5 py-0.5 text-xs text-ink/85 hover:bg-line aria-pressed:bg-accent/15 aria-pressed:text-ink aria-pressed:ring-1 aria-pressed:ring-accent/40"
                >
                  #{t.name}{" "}
                  <span className="text-muted group-aria-pressed:text-ink">
                    {t.files.length}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-col gap-1 border-t border-line px-3 py-2">
        <AddSection
          open={addingSection}
          onToggle={setAddingSection}
          onAdd={actions.setSection}
        />
        <button
          type="button"
          onClick={actions.closeProject}
          className="flex items-center gap-2 py-1 text-xs text-muted hover:text-ink"
        >
          <CloseIcon className="size-3.5" />
          Fechar projeto
        </button>
      </div>
    </nav>
  );
}

function AddSection({
  open,
  onToggle,
  onAdd,
}: {
  open: boolean;
  onToggle: (open: boolean) => void;
  onAdd: SidebarActions["setSection"];
}) {
  const [kind, setKind] = useState<SectionKind>("diario");
  const [folder, setFolder] = useState("");
  return (
    <details
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
      className="text-xs text-muted"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 py-1 hover:text-ink [&::-webkit-details-marker]:hidden">
        <PlusIcon className="size-3.5" />
        Adicionar seção
      </summary>
      <form
        className="mt-2 flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onAdd({ kind, folder: folder.trim() || SECTION_KINDS[kind].folder });
          setFolder("");
        }}
      >
        <select
          aria-label="Tipo da seção"
          value={kind}
          onChange={(event) => setKind(event.target.value as SectionKind)}
          className="rounded border border-line bg-canvas px-1 py-0.5"
        >
          {Object.entries(SECTION_KINDS).map(([id, { label }]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <input
          aria-label="Pasta da seção"
          value={folder}
          onChange={(event) => setFolder(event.target.value)}
          placeholder={SECTION_KINDS[kind].folder}
          className="rounded border border-line bg-canvas px-1 py-0.5 text-ink"
        />
        <Button type="submit" variant="primary" className="self-start">
          Adicionar
        </Button>
      </form>
    </details>
  );
}
