import { FileIcon } from "./icons";
import type { FileItem } from "./fuzzy";

/** Shown inside a project with no document open, instead of an empty untitled one. */
export function ProjectHome({
  name,
  recent,
  open,
}: {
  name: string;
  recent: FileItem[];
  open: (path: string) => void;
}) {
  return (
    <div className="flex min-h-full flex-col items-center px-6 py-16">
      <h1 className="text-3xl font-bold">{name}</h1>
      <p className="mt-2 text-sm text-muted">
        Escolha um documento na barra lateral ou ⌘N
      </p>
      {recent.length > 0 && (
        <section
          aria-label="Documentos recentes"
          className="mt-10 w-full max-w-xl overflow-hidden rounded-lg border border-line bg-surface"
        >
          <h2 className="border-b border-line px-4 py-2 text-sm text-muted">
            Documentos recentes
          </h2>
          <ul>
            {recent.map((file) => (
              <li
                key={file.path}
                className="border-b border-line last:border-b-0 hover:bg-line/50"
              >
                <button
                  type="button"
                  onClick={() => open(file.path)}
                  className="flex w-full min-w-0 items-center gap-3 px-4 py-2.5 text-left"
                >
                  <FileIcon className="size-4 shrink-0 text-muted" />
                  <span className="truncate text-sm">{file.name}</span>
                  <span className="ml-auto truncate text-xs text-muted">
                    {file.folder}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
