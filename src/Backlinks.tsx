import { message } from "@tauri-apps/plugin-dialog";
import { useEffect, useState } from "react";
import { backlinks, type ProjectEntry, type SearchResults } from "./documents";
import { plainSnippet } from "./snippet";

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
      className="sticky top-0 col-start-3 max-h-screen w-72 shrink-0 self-start overflow-y-auto py-12 pr-4 text-sm"
    >
      <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-muted uppercase">
        Quem cita{list !== null && list.length > 0 && ` · ${list.length}`}
      </h2>
      {list?.length === 0 && (
        <p className="px-1 text-muted">Nenhum arquivo aponta para este.</p>
      )}
      {list?.map((file) => {
        const parts = file.path.slice(root.length + 1).split(/[\\/]/);
        const name = (parts.pop() ?? "").replace(/\.md$/i, "");
        return (
          <section key={file.path} className="mb-3">
            <h3 className="flex items-baseline gap-1.5 px-1">
              <span className="truncate font-medium text-ink">{name}</span>
              <span className="truncate text-xs text-muted">
                {parts.join("/")}
              </span>
            </h3>
            {file.matches.map((m) => (
              <button
                key={`${m.line}-${m.before}`}
                type="button"
                onClick={() => open(file.path)}
                className="block w-full rounded px-1 py-0.5 text-left text-xs text-muted hover:bg-line hover:text-ink"
              >
                <span className="line-clamp-2 wrap-break-word">
                  {plainSnippet(m.before)}
                  <mark className="rounded-sm bg-search text-ink">
                    {plainSnippet(m.text)}
                  </mark>
                  {plainSnippet(m.after)}
                </span>
              </button>
            ))}
          </section>
        );
      })}
    </aside>
  );
}
