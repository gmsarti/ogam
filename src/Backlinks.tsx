import { message } from "@tauri-apps/plugin-dialog";
import { useEffect, useState } from "react";
import { backlinks, type ProjectEntry, type SearchResults } from "./documents";

/** Files with a `[[link]]` to the open one; clicking a line opens that file. */
export function Backlinks({
  root,
  path,
  entries,
  open,
}: {
  root: string;
  path: string;
  /** Reloaded after every save and file action, so it also refreshes the list. */
  entries: ProjectEntry[];
  open: (file: string) => void;
}) {
  const [found, setFound] = useState<{
    path: string;
    files: SearchResults["files"];
  } | null>(null);

  useEffect(() => {
    let stale = false;
    backlinks(root, path).then(
      (files) => {
        if (!stale) setFound({ path, files });
      },
      (err: unknown) => message(String(err), { title: "Ogam", kind: "error" }),
    );
    return () => {
      stale = true;
    };
  }, [root, path, entries]);

  const list = found?.path === path ? found.files : null;
  return (
    <aside
      aria-label="Quem cita este documento"
      className="sticky top-0 max-h-screen w-64 shrink-0 self-start overflow-y-auto py-12 pr-4 text-sm"
    >
      {list?.length === 0 && (
        <p className="text-muted">Nenhum arquivo aponta para este.</p>
      )}
      {list?.map((file) => (
        <section key={file.path} className="mb-3">
          <h3 className="truncate font-medium text-ink">
            {file.path.slice(root.length + 1).replace(/\.md$/i, "")}
          </h3>
          {file.matches.map((m) => (
            <button
              key={`${m.line}-${m.before}`}
              type="button"
              onClick={() => open(file.path)}
              className="block w-full truncate rounded px-1 py-0.5 text-left text-muted hover:bg-line hover:text-ink"
            >
              {m.before}
              <span className="text-accent">{m.text}</span>
              {m.after}
            </button>
          ))}
        </section>
      ))}
    </aside>
  );
}
