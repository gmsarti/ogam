import { useState, type ReactNode } from "react";
import type { ProjectEntry, Section, SectionKind } from "./documents";

const SECTION_KINDS: Record<SectionKind, { label: string; folder: string }> = {
  diario: { label: "Diário", folder: "diario" },
  livro: { label: "Livro", folder: "livro" },
  verbete: { label: "Verbete", folder: "verbetes" },
  projeto: { label: "Projeto", folder: "projetos" },
  fichamento: { label: "Fichamento", folder: "fichamentos" },
};

interface SidebarProps {
  name: string;
  entries: ProjectEntry[];
  sections: Section[];
  current: string | null;
  onOpen: (path: string) => void;
  onAddSection: (section: Section) => void;
  onRemoveSection: (folder: string) => void;
  onDailyNote: (folder: string) => void;
}

type TreeProps = Pick<SidebarProps, "entries" | "current" | "onOpen"> & {
  // Only the root tree gets it, so only top-level folders can be sections.
  section?: (entry: ProjectEntry) => ReactNode;
};

function Tree({ entries, current, onOpen, section }: TreeProps) {
  return (
    <ul className="pl-3">
      {entries.map((entry) =>
        entry.kind === "folder" ? (
          <li key={entry.path}>
            <details open>
              <summary className="cursor-pointer py-0.5 text-muted hover:text-ink">
                {entry.name}
                {section?.(entry)}
              </summary>
              <Tree
                entries={entry.children}
                current={current}
                onOpen={onOpen}
              />
            </details>
          </li>
        ) : (
          <li key={entry.path}>
            <button
              type="button"
              onClick={() => onOpen(entry.path)}
              aria-current={entry.path === current ? "page" : undefined}
              className="w-full truncate rounded px-1 py-0.5 text-left hover:bg-line aria-[current=page]:bg-line aria-[current=page]:text-accent"
            >
              {entry.name.replace(/\.md$/i, "")}
            </button>
          </li>
        ),
      )}
    </ul>
  );
}

function AddSection({ onAdd }: { onAdd: SidebarProps["onAddSection"] }) {
  const [kind, setKind] = useState<SectionKind>("diario");
  const [folder, setFolder] = useState("");
  return (
    <details className="mt-4 px-3 text-xs text-muted">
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

export function Sidebar({
  name,
  sections,
  onAddSection,
  onRemoveSection,
  onDailyNote,
  ...tree
}: SidebarProps) {
  function sectionTag(entry: ProjectEntry) {
    const section = sections.find((s) => entry.name === s.folder);
    if (section === undefined) return null;
    return (
      <span className="ml-2 inline-flex items-center gap-1 text-xs">
        <span className="rounded bg-line px-1">
          {SECTION_KINDS[section.kind].label}
        </span>
        {section.kind === "diario" && (
          <button
            type="button"
            aria-label={`Entrada de hoje em ${section.folder}`}
            onClick={(event) => {
              event.preventDefault(); // don't toggle the folder
              onDailyNote(section.folder);
            }}
            className="text-accent hover:underline"
          >
            + hoje
          </button>
        )}
        <button
          type="button"
          aria-label={`Remover seção ${section.folder}`}
          title="Remove só a seção; a pasta fica"
          onClick={(event) => {
            event.preventDefault();
            onRemoveSection(section.folder);
          }}
          className="hover:text-ink"
        >
          ×
        </button>
      </span>
    );
  }

  return (
    <nav
      aria-label="Projeto"
      className="w-64 shrink-0 overflow-y-auto border-r border-line bg-surface py-3 pr-2 text-sm"
    >
      <h2 className="mb-2 px-3 font-medium">{name}</h2>
      <Tree {...tree} section={sectionTag} />
      <AddSection onAdd={onAddSection} />
    </nav>
  );
}
