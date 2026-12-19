import { Fragment, useEffect, useState, type KeyboardEvent } from "react";
import type { ProjectEntry } from "./documents";
import {
  files,
  fuzzyScore,
  matchedChars,
  ranked,
  type FileItem,
} from "./fuzzy";
import {
  CommandIcon,
  FileIcon,
  ImageIcon,
  PlusIcon,
  SearchIcon,
} from "./icons";

/** Matches the sidebar's current file, so lists agree on what "selected" looks like. */
export const SELECTED =
  "bg-accent/15 text-ink ring-1 ring-accent/40 ring-inset";

/** The row's icon by what it opens. */
export function ItemIcon({ kind }: { kind: Row["kind"] }) {
  const Icon = {
    file: FileIcon,
    image: ImageIcon,
    command: CommandIcon,
    search: SearchIcon,
    create: PlusIcon,
  }[kind];
  return <Icon className="size-3.5 text-muted" />;
}

/** `text` with the characters the fuzzy `query` matched in bold. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const hit = matchedChars(query, text);
  if (hit.size === 0) return text;
  return [...text].map((ch, i) =>
    hit.has(i) ? (
      <mark key={i} className="bg-transparent font-semibold text-ink">
        {ch}
      </mark>
    ) : (
      ch
    ),
  );
}

export interface PaletteCommand {
  label: string;
  run: () => void;
  /** An existing shortcut, as shown to the user (⌘S). */
  shortcut?: string;
  /** Remembers the command in the recents when its label flips (Ativar/Desativar). */
  id?: string;
}

const RECENT_COMMANDS = "ogam.recentCommands";

// A corrupt entry yields no recents, never a crash.
function recentCommands(): string[] {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(RECENT_COMMANDS) ?? "[]",
    );
    return Array.isArray(saved)
      ? saved.filter((key): key is string => typeof key === "string")
      : [];
  } catch {
    return [];
  }
}

function rememberCommand(key: string) {
  const recent = [key, ...recentCommands().filter((k) => k !== key)];
  localStorage.setItem(RECENT_COMMANDS, JSON.stringify(recent.slice(0, 5)));
}

const commandKey = (command: PaletteCommand) => command.id ?? command.label;

interface PaletteProps {
  root: string | null;
  entries: ProjectEntry[];
  /** Most recent first. */
  recent: string[];
  commands: PaletteCommand[];
  openFile: (path: string) => void;
  close: () => void;
  placeholder?: string;
  /** Heading of the command rows. */
  group?: string;
  /** What Enter does, in the footer. */
  action?: string;
  /**
   * Commands (by id or label) offered when the query is empty. Given, the
   * empty palette also lists the recently run commands and remembers them.
   */
  suggested?: string[];
  /** Offered for the typed query, after the results. */
  searchProject?: (query: string) => void;
  createDocument?: (name: string) => void;
}

interface Row {
  group: string;
  kind: FileItem["kind"] | "command" | "search" | "create";
  label: string;
  detail?: string;
  shortcut?: string;
  /** Commands only: the key it is remembered by. */
  key?: string;
  run: () => void;
}

export function Palette({
  root,
  entries,
  recent,
  commands,
  openFile,
  close,
  placeholder = "Buscar arquivos ou comandos…",
  group = "Comandos",
  action = "Abrir",
  suggested,
  searchProject,
  createDocument,
}: PaletteProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);

  // ">" lists only the commands.
  const commandsOnly = query.startsWith(">");
  const term = (commandsOnly ? query.slice(1) : query).trim();

  const all = root === null || commandsOnly ? [] : files(entries, root);
  const fileRow =
    (group: string) =>
    (file: FileItem): Row => ({
      group,
      kind: file.kind,
      label: file.name,
      detail: file.folder,
      run: () => openFile(file.path),
    });
  const commandRow =
    (group: string) =>
    (command: PaletteCommand): Row => ({
      group,
      kind: "command",
      label: command.label,
      shortcut: command.shortcut,
      key: commandKey(command),
      run: command.run,
    });
  const byKey = (keys: string[]) =>
    keys.flatMap((key) => commands.filter((c) => commandKey(c) === key));

  let rows: Row[];
  if (term === "") {
    const recentFiles = recent.flatMap((path) =>
      all.filter((file) => file.path === path),
    );
    const recentRun =
      suggested === undefined ? [] : byKey(recentCommands()).slice(0, 3);
    const offered = byKey(suggested ?? [])
      .filter((c) => !recentRun.includes(c))
      .slice(0, 4);
    rows = [
      ...recentFiles.map(fileRow("Recentes")),
      ...recentRun.map(commandRow("Comandos recentes")),
      ...offered.map(commandRow("Sugeridos")),
      ...all
        .filter((file) => !recentFiles.includes(file))
        .map(fileRow("Arquivos")),
      ...commands
        .filter((c) => !recentRun.includes(c) && !offered.includes(c))
        .map(commandRow(group)),
    ];
  } else {
    rows = [
      ...ranked(all, (f) =>
        fuzzyScore(term, f.name, `${f.folder}/${f.name}`),
      ).map(fileRow("Arquivos")),
      ...ranked(commands, (c) => fuzzyScore(term, c.label, c.label)).map(
        commandRow(group),
      ),
    ];
    if (!commandsOnly && searchProject !== undefined)
      rows.push({
        group: "No projeto",
        kind: "search",
        label: `Buscar “${term}” no projeto`,
        shortcut: "⌘⇧F",
        run: () => searchProject(term),
      });
    const exists = all.some((f) => f.name.toLowerCase() === term.toLowerCase());
    if (!commandsOnly && !exists && createDocument !== undefined)
      rows.push({
        group: "No projeto",
        kind: "create",
        label: `Criar documento “${term}”`,
        run: () => createDocument(term),
      });
  }
  const active = Math.min(selected, rows.length - 1);

  useEffect(() => {
    // scrollIntoView is missing in jsdom.
    document
      .getElementById(`palette-option-${active}`)
      ?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  function choose(row: Row | undefined) {
    if (row === undefined) return;
    if (suggested !== undefined && row.key !== undefined)
      rememberCommand(row.key);
    close();
    row.run();
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step !== undefined && rows.length > 0) {
      event.preventDefault();
      setSelected((active + step + rows.length) % rows.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(rows[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-scrim pt-[15vh] backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-label="Paleta"
        className="w-full max-w-xl overflow-hidden rounded-lg border border-line-strong bg-elevated text-sm shadow-elevated"
      >
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={
            active >= 0 ? `palette-option-${active}` : undefined
          }
          aria-label={placeholder.replace("…", "")}
          placeholder={placeholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected(0);
          }}
          onKeyDown={onKeyDown}
          className="w-full border-b border-line bg-transparent px-4 py-3 outline-none placeholder:text-muted"
        />
        <ul
          id="palette-list"
          role="listbox"
          aria-label="Resultados"
          className="max-h-96 overflow-y-auto p-1"
        >
          {rows.map((row, i) => (
            <Fragment key={`${row.group}-${i}`}>
              {row.group !== rows[i - 1]?.group && (
                <li
                  role="presentation"
                  className="px-3 pt-2 pb-1 text-xs tracking-wide text-muted uppercase"
                >
                  {row.group}
                </li>
              )}
              <li
                id={`palette-option-${i}`}
                role="option"
                aria-selected={i === active}
                aria-keyshortcuts={row.shortcut
                  ?.replace("⌘", "Meta+")
                  .replace("⇧", "Shift+")
                  .replace("⌥", "Alt+")}
                onMouseMove={() => setSelected(i)}
                onClick={() => choose(row)}
                className={`flex cursor-default items-center gap-2.5 rounded px-3 py-1.5 ${i === active ? SELECTED : ""}`}
              >
                <ItemIcon kind={row.kind} />
                <div className="min-w-0">
                  <div className="text-ink">
                    <Highlight text={row.label} query={term} />
                  </div>
                  {row.detail && (
                    <div className="text-xs text-muted">{row.detail}</div>
                  )}
                </div>
                {row.shortcut !== undefined && (
                  <kbd
                    aria-hidden="true"
                    className="ml-auto shrink-0 rounded bg-line px-1.5 font-sans text-[11px] text-muted"
                  >
                    {row.shortcut}
                  </kbd>
                )}
              </li>
            </Fragment>
          ))}
        </ul>
        <div className="border-t border-line px-4 py-2 text-xs text-muted">
          ↑↓ Navegar · ↵ {action}
          {suggested !== undefined && " · > Só comandos"} · Esc Fechar
        </div>
      </div>
    </div>
  );
}
