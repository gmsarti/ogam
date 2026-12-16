import type { ProjectEntry } from "./documents";

interface SidebarProps {
  name: string;
  entries: ProjectEntry[];
  current: string | null;
  onOpen: (path: string) => void;
}

function Tree({ entries, current, onOpen }: Omit<SidebarProps, "name">) {
  return (
    <ul className="pl-3">
      {entries.map((entry) =>
        entry.kind === "folder" ? (
          <li key={entry.path}>
            <details open>
              <summary className="cursor-pointer py-0.5 text-muted hover:text-ink">
                {entry.name}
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

export function Sidebar({ name, ...tree }: SidebarProps) {
  return (
    <nav
      aria-label="Projeto"
      className="w-60 shrink-0 overflow-y-auto border-r border-line bg-surface py-3 pr-2 text-sm"
    >
      <h2 className="mb-2 px-3 font-medium">{name}</h2>
      <Tree {...tree} />
    </nav>
  );
}
