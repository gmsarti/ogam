import { useState } from "react";
import { Button } from "./Button";
import { relativeTime } from "./comments";
import { fuzzyScore } from "./fuzzy";
import { KIND_LABELS } from "./kinds";
import {
  CloseIcon,
  FileIcon,
  FolderIcon,
  KindIcon,
  Logo,
  PlusIcon,
  SearchIcon,
} from "./icons";
import type { RecentProject } from "./recent-projects";

const TIPS: [string, string][] = [
  ["⌘P", "Abre qualquer arquivo ou comando"],
  ["[[", "Liga um documento a outro"],
  ["⌘⇧D", "Cria a entrada de hoje no Diário"],
];

function folderName(root: string): string {
  return root.split(/[\\/]/).pop() ?? root;
}

/** Start screen: open a project, start a loose document, or reopen a recent project. */
export function Welcome({
  recent,
  openFolder,
  newFile,
  openFile,
  openProject,
  forget,
  openSample,
}: {
  recent: RecentProject[];
  openFolder: () => void;
  newFile: () => void;
  openFile: () => void;
  openProject: (root: string) => void;
  forget: (root: string) => void;
  openSample: () => void;
}) {
  const [query, setQuery] = useState("");
  const shown = recent.filter(
    (p) => fuzzyScore(query, folderName(p.root), p.root) !== null,
  );
  return (
    <div className="flex min-h-full flex-col items-center px-6 py-16">
      <Logo className="size-20 drop-shadow-[0_0_24px_rgb(99_102_241/0.45)]" />
      <h1 className="mt-5 text-4xl font-bold">Ogam</h1>
      <p className="mt-2 text-sm text-muted">
        Seu espaço de escrita, leitura e edição · Offline e local-first
      </p>

      <div className="mt-10 grid w-full max-w-xl grid-cols-2 gap-3">
        <button
          type="button"
          onClick={openFolder}
          className="flex items-center gap-3 rounded-lg bg-accent px-4 py-3 text-left text-white hover:bg-accent/90"
        >
          <FolderIcon className="size-6" />
          <span>
            <span className="block text-sm font-semibold">Abrir pasta</span>
            <span className="block text-xs text-white/75">
              Usar um diretório como projeto
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={newFile}
          className="flex items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-left hover:border-accent/50"
        >
          <PlusIcon className="size-6 text-muted" />
          <span>
            <span className="block text-sm font-semibold">Novo documento</span>
            <span className="block text-xs text-muted">
              Uma nota fora de um projeto
            </span>
          </span>
        </button>
      </div>
      <button
        type="button"
        onClick={openFile}
        className="mt-3 flex items-center gap-1.5 text-xs text-muted hover:text-ink"
      >
        <FileIcon className="size-3.5" />
        Abrir arquivo…
      </button>

      {recent.length === 0 && (
        <section
          aria-label="Comece por aqui"
          className="mt-10 flex w-full max-w-xl flex-col items-center rounded-lg border border-dashed border-line-strong px-6 py-8"
        >
          <Logo className="size-12 opacity-30" />
          <p className="mt-3 text-sm text-muted">
            Seus projetos aparecerão aqui
          </p>
          <Button onClick={openSample} className="mt-4 text-sm">
            Abrir projeto de exemplo
          </Button>
          <ul aria-label="Dicas" className="mt-6 space-y-2 text-sm">
            {TIPS.map(([key, tip]) => (
              <li key={key} className="flex items-center gap-3">
                <kbd className="w-12 shrink-0 rounded bg-line py-0.5 text-center font-sans text-xs text-ink">
                  {key}
                </kbd>
                <span className="text-muted">{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {recent.length > 0 && (
        <section
          aria-label="Projetos recentes"
          className="mt-10 w-full max-w-xl overflow-hidden rounded-lg border border-line bg-surface"
        >
          <header className="flex items-center gap-3 border-b border-line px-4 py-2">
            <h2 className="text-sm text-muted">Projetos recentes</h2>
            <label className="ml-auto flex items-center gap-1.5 rounded-md border border-line bg-canvas px-2 py-1 text-muted focus-within:border-accent">
              <SearchIcon className="size-3.5" />
              <input
                aria-label="Filtrar projetos"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-36 bg-transparent text-sm text-ink outline-none"
              />
            </label>
          </header>
          <ul>
            {shown.map((p) => (
              <li
                key={p.root}
                className="group flex items-center border-b border-line last:border-b-0 hover:bg-line/50"
              >
                <button
                  type="button"
                  onClick={() => openProject(p.root)}
                  className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left"
                >
                  {p.kinds[0] !== undefined ? (
                    <KindIcon kind={p.kinds[0]} className="size-4 text-muted" />
                  ) : (
                    <FolderIcon className="size-4 text-muted" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">
                      {folderName(p.root)}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {p.root}
                    </span>
                  </span>
                  {p.kinds.map((kind) => (
                    <span
                      key={kind}
                      className="rounded bg-line px-1.5 text-[11px] text-muted"
                    >
                      {KIND_LABELS[kind]}
                    </span>
                  ))}
                  <span className="w-20 shrink-0 text-right text-xs text-muted">
                    {relativeTime(p.opened)}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Remover ${folderName(p.root)} dos recentes`}
                  onClick={() => forget(p.root)}
                  className="mr-2 rounded p-1 text-muted opacity-0 group-hover:opacity-100 hover:text-ink focus:opacity-100"
                >
                  <CloseIcon className="size-3.5" />
                </button>
              </li>
            ))}
            {shown.length === 0 && (
              <li className="px-4 py-3 text-sm text-muted">
                Nenhum projeto encontrado.
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
