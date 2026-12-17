import { Fragment, useEffect, useState, type KeyboardEvent } from "react";
import type { ProjectEntry } from "./documents";
import { fuzzyScore } from "./fuzzy";

export interface PaletteCommand {
  label: string;
  run: () => void;
}

interface PaletteProps {
  root: string | null;
  entries: ProjectEntry[];
  /** Most recent first. */
  recent: string[];
  commands: PaletteCommand[];
  openFile: (path: string) => void;
  close: () => void;
}

interface Row {
  group: string;
  label: string;
  detail?: string;
  run: () => void;
}

interface FileItem {
  path: string;
  name: string;
  folder: string;
}

function files(entries: ProjectEntry[], root: string): FileItem[] {
  return entries.flatMap((entry) => {
    if (entry.kind === "folder") return files(entry.children, root);
    const relative = entry.path.slice(root.length + 1);
    const folder = relative.split(/[\\/]/).slice(0, -1).join("/");
    return [
      { path: entry.path, name: entry.name.replace(/\.md$/i, ""), folder },
    ];
  });
}

/** Stable sort by score, dropping non-matches. */
function ranked<T>(items: T[], score: (item: T) => number | null): T[] {
  return items
    .map((item) => ({ item, score: score(item) }))
    .filter((s): s is { item: T; score: number } => s.score !== null)
    .sort((a, b) => a.score - b.score)
    .map((s) => s.item);
}

export function Palette({
  root,
  entries,
  recent,
  commands,
  openFile,
  close,
}: PaletteProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);

  const all = root === null ? [] : files(entries, root);
  const fileRow =
    (group: string) =>
    (file: FileItem): Row => ({
      group,
      label: file.name,
      detail: file.folder,
      run: () => openFile(file.path),
    });
  const recentFiles = recent.flatMap((path) =>
    all.filter((file) => file.path === path),
  );
  const fileRows =
    query.trim() === ""
      ? [
          ...recentFiles.map(fileRow("Recentes")),
          ...all
            .filter((file) => !recentFiles.includes(file))
            .map(fileRow("Arquivos")),
        ]
      : ranked(all, (f) =>
          fuzzyScore(query, f.name, `${f.folder}/${f.name}`),
        ).map(fileRow("Arquivos"));
  const rows: Row[] = [
    ...fileRows,
    ...ranked(commands, (c) => fuzzyScore(query, c.label, c.label)).map(
      (c) => ({ group: "Comandos", label: c.label, run: c.run }),
    ),
  ];
  const active = Math.min(selected, rows.length - 1);

  useEffect(() => {
    // scrollIntoView is missing in jsdom.
    document
      .getElementById(`palette-option-${active}`)
      ?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  function choose(row: Row | undefined) {
    if (row === undefined) return;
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
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[15vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-label="Paleta"
        className="w-full max-w-xl overflow-hidden rounded-lg border border-line bg-surface text-sm shadow-2xl"
      >
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={
            active >= 0 ? `palette-option-${active}` : undefined
          }
          aria-label="Buscar arquivos ou comandos"
          placeholder="Buscar arquivos ou comandos…"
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
                onMouseMove={() => setSelected(i)}
                onClick={() => choose(row)}
                className={`cursor-default rounded px-3 py-1.5 ${i === active ? "bg-line" : ""}`}
              >
                <div className="text-ink">{row.label}</div>
                {row.detail && (
                  <div className="text-xs text-muted">{row.detail}</div>
                )}
              </li>
            </Fragment>
          ))}
        </ul>
        <div className="border-t border-line px-4 py-2 text-xs text-muted">
          ↑↓ Navegar · ↵ Abrir · Esc Fechar
        </div>
      </div>
    </div>
  );
}
