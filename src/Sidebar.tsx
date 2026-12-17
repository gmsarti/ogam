import { useState, type MouseEvent } from "react";
import { showMenu, type MenuEntry } from "./context-menu";
import type { ProjectEntry, Section, SectionKind } from "./documents";

const SECTION_KINDS: Record<SectionKind, { label: string; folder: string }> = {
  diario: { label: "Diário", folder: "diario" },
  livro: { label: "Livro", folder: "livro" },
  verbete: { label: "Verbete", folder: "verbetes" },
  projeto: { label: "Projeto", folder: "projetos" },
  fichamento: { label: "Fichamento", folder: "fichamentos" },
};

export interface SidebarActions {
  open: (path: string) => void;
  newFile: (folder: string, name: string) => void;
  newFolder: (folder: string, name: string) => void;
  rename: (path: string, name: string) => void;
  duplicate: (path: string) => void;
  trash: (entry: ProjectEntry) => void;
  reveal: (path: string) => void;
  setSection: (section: Section) => void;
  removeSection: (folder: string) => void;
  dailyNote: (folder: string) => void;
  closeProject: () => void;
}

interface SidebarProps {
  root: string;
  name: string;
  entries: ProjectEntry[];
  sections: Section[];
  current: string | null;
  actions: SidebarActions;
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
}: SidebarProps) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [addingSection, setAddingSection] = useState(false);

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

  function menuFor(entry: ProjectEntry): MenuEntry[] {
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
    if (entry.kind === "file") {
      return [
        ...common,
        { text: "Duplicar", action: () => actions.duplicate(entry.path) },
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

  function newInput(folder: string) {
    if (editing === null || editing.mode === "rename") return null;
    if (editing.folder !== folder) return null;
    return (
      <li className="py-0.5">
        <NameInput initial="" onDone={finishEditing} />
      </li>
    );
  }

  function tree(list: ProjectEntry[], folder: string) {
    return (
      <ul className="pl-3">
        {newInput(folder)}
        {list.map((entry) => {
          const renaming =
            editing?.mode === "rename" && editing.path === entry.path;
          const menu = onMenu(menuFor(entry));
          const more = (
            <button
              type="button"
              aria-label={`Ações de ${entry.name}`}
              onClick={menu}
              className={rowActions}
            >
              ⋯
            </button>
          );
          if (entry.kind === "file") {
            return (
              <li key={entry.path} className="group flex items-center">
                {renaming ? (
                  <NameInput
                    initial={entry.name.replace(/\.md$/i, "")}
                    onDone={finishEditing}
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => actions.open(entry.path)}
                      onContextMenu={menu}
                      aria-current={entry.path === current ? "page" : undefined}
                      className="min-w-0 flex-1 truncate rounded px-1 py-0.5 text-left hover:bg-line aria-[current=page]:bg-line aria-[current=page]:text-accent"
                    >
                      {entry.name.replace(/\.md$/i, "")}
                    </button>
                    {more}
                  </>
                )}
              </li>
            );
          }
          const section = sectionOf(entry);
          return (
            <li key={entry.path}>
              <details open data-path={entry.path} className="group/folder">
                <summary
                  onContextMenu={menu}
                  className="group flex cursor-pointer list-none items-center gap-1 py-0.5 text-muted hover:text-ink [&::-webkit-details-marker]:hidden"
                >
                  {renaming ? (
                    <NameInput initial={entry.name} onDone={finishEditing} />
                  ) : (
                    <>
                      <span
                        aria-hidden
                        className="w-3 shrink-0 text-sm transition-transform group-open/folder:rotate-90"
                      >
                        ▸
                      </span>
                      <span className="truncate">{entry.name}</span>
                      {section !== undefined && (
                        <span className="rounded bg-line px-1 text-xs">
                          {SECTION_KINDS[section.kind].label}
                        </span>
                      )}
                      {section?.kind === "diario" && (
                        <button
                          type="button"
                          aria-label={`Entrada de hoje em ${entry.name}`}
                          onClick={(event) => {
                            event.preventDefault();
                            actions.dailyNote(entry.name);
                          }}
                          className="text-xs text-accent hover:underline"
                        >
                          + hoje
                        </button>
                      )}
                      {more}
                    </>
                  )}
                </summary>
                {tree(entry.children, entry.path)}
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
      className="w-64 shrink-0 overflow-y-auto border-r border-line bg-surface py-3 pr-2 text-sm"
    >
      <div
        onContextMenu={onMenu(rootMenu)}
        className="group mb-2 flex items-center px-3"
      >
        <h2 className="truncate font-medium">{name}</h2>
        <button
          type="button"
          aria-label={`Ações de ${name}`}
          onClick={onMenu(rootMenu)}
          className={rowActions}
        >
          ⋯
        </button>
      </div>
      {tree(entries, root)}
      <AddSection
        open={addingSection}
        onToggle={setAddingSection}
        onAdd={actions.setSection}
      />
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
      className="mt-4 px-3 text-xs text-muted"
    >
      <summary className="cursor-pointer hover:text-ink">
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
        <button
          type="submit"
          className="self-start rounded bg-accent px-2 py-0.5 text-white"
        >
          Adicionar
        </button>
      </form>
    </details>
  );
}
