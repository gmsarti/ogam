import { ask, message } from "@tauri-apps/plugin-dialog";
import { useEffect, useRef, useState } from "react";
import {
  readVersion,
  replaceInProject,
  searchProject,
  snapshotVersion,
  writeMarkdown,
  type Replaced,
  type SearchResults,
} from "./documents";
import { ChevronIcon, CloseIcon, FileIcon } from "./icons";
import type { SearchQuery } from "./search";

const toggle =
  "rounded px-1.5 py-0.5 text-xs text-muted hover:text-ink aria-pressed:bg-accent/25 aria-pressed:text-ink";
const field =
  "min-w-0 flex-1 rounded border border-line bg-canvas px-2 py-1 text-sm text-ink outline-none focus:border-accent";
const action =
  "shrink-0 rounded px-2 py-1 text-xs text-muted hover:bg-line hover:text-ink";

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

interface ProjectSearchProps {
  root: string;
  /** Changes on every Cmd+Shift+F so an open panel takes the focus back. */
  focus: number;
  openFile: string | null;
  dirty: boolean;
  open: (path: string, query: SearchQuery, index: number) => void;
  /** Reads the open file again from disk. */
  reload: () => Promise<void>;
  run: (action: () => Promise<void>) => Promise<void>;
  close: () => void;
}

/** Find and replace across the project's files, shown in place of the tree. */
export function ProjectSearch({
  root,
  focus,
  openFile,
  dirty,
  open,
  reload,
  run,
  close,
}: ProjectSearchProps) {
  const [text, setText] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [showReplace, setShowReplace] = useState(false);
  const [replacement, setReplacement] = useState("");
  // Kept with the query they answer, so clicks and replaces use that query.
  const [shown, setShown] = useState<{
    query: SearchQuery;
    found: SearchResults;
  } | null>(null);
  const [notice, setNotice] = useState("");
  // Versions holding the text from before the last replace, to undo it.
  const [undo, setUndo] = useState<Replaced["versions"]>([]);
  // Bumped after a replace to search the changed files again.
  const [version, setVersion] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, [focus]);

  useEffect(() => {
    if (text === "") return;
    const query = { text, caseSensitive, wholeWord };
    let stale = false;
    const timer = setTimeout(() => {
      searchProject(root, query).then(
        (found) => {
          if (!stale) setShown({ query, found });
        },
        (err: unknown) =>
          message(String(err), { title: "Ogam", kind: "error" }),
      );
    }, 200);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [root, text, caseSensitive, wholeWord, version]);

  async function replace(file: string | null) {
    if (shown === null) return;
    const { query, found } = shown;
    const targets =
      file === null ? found.files : found.files.filter((f) => f.path === file);
    // Truncated results may leave out the open file, so assume it is touched.
    const touchesOpen =
      openFile !== null &&
      ((file === null && found.truncated) ||
        targets.some((f) => f.path === openFile));
    if (touchesOpen && dirty) {
      await message(
        "O arquivo aberto tem alterações não salvas. Salve-o antes de substituir.",
        { title: "Ogam", kind: "warning" },
      );
      return;
    }
    const inLinks = targets
      .flatMap((f) => f.matches)
      .filter((m) => m.link).length;
    let links = false;
    if (file === null) {
      const count = targets.reduce((n, f) => n + f.matches.length, 0);
      const occurrences = found.truncated
        ? `mais de ${count} ocorrências`
        : plural(count, "ocorrência", "ocorrências");
      const confirmed = await ask(
        `Substituir ${occurrences} em ${plural(targets.length, "arquivo", "arquivos")} por "${replacement}"? Uma versão de cada arquivo é guardada antes, para desfazer.`,
        { title: "Ogam", kind: "warning", okLabel: "Substituir todos" },
      );
      if (!confirmed) return;
      if (inLinks > 0)
        links = await ask(
          `${plural(inLinks, "ocorrência está", "ocorrências estão")} dentro de [[links]]. Alterar também? Esses links passam a apontar para outro documento.`,
          {
            title: "Ogam",
            kind: "warning",
            okLabel: "Alterar os links também",
            cancelLabel: "Manter os links",
          },
        );
    }
    const done = await replaceInProject(root, query, replacement, file, links);
    const kept =
      done.kept > 0
        ? ` ${plural(done.kept, "em link mantida", "em links mantidas")}.`
        : "";
    setNotice(
      `${plural(done.count, "ocorrência substituída", "ocorrências substituídas")}.${kept}`,
    );
    setUndo(done.versions);
    if (touchesOpen) await reload();
    setVersion((v) => v + 1);
  }

  async function undoReplace() {
    const touchesOpen = undo.some((v) => v.path === openFile);
    if (touchesOpen && dirty) {
      await message(
        "O arquivo aberto tem alterações não salvas. Salve-o antes de desfazer.",
        { title: "Ogam", kind: "warning" },
      );
      return;
    }
    for (const { path, id } of undo) {
      const before = await readVersion(root, path, id);
      // Keeps the replaced text as a version too, so undoing loses nothing.
      await snapshotVersion(root, path, true);
      await writeMarkdown(path, before);
    }
    setUndo([]);
    setNotice("Substituição desfeita.");
    if (touchesOpen) await reload();
    setVersion((v) => v + 1);
  }

  const results = text === "" ? undefined : shown?.found;
  const total = results?.files.reduce((n, f) => n + f.matches.length, 0) ?? 0;

  return (
    <section
      role="search"
      aria-label="Buscar no projeto"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
      className="flex w-64 shrink-0 flex-col border-r border-line bg-surface text-sm"
    >
      <div className="flex items-center gap-1 px-3 pt-3 pb-2">
        <h2 className="truncate text-xs font-semibold tracking-wide text-muted uppercase">
          Buscar no projeto
        </h2>
        <button
          type="button"
          aria-label="Voltar aos arquivos"
          title="Voltar aos arquivos (Esc)"
          onClick={close}
          className={`ml-auto ${action}`}
        >
          <CloseIcon className="size-3.5" />
        </button>
      </div>
      <div className="flex flex-col gap-1.5 border-b border-line px-3 pb-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={
              showReplace ? "Ocultar substituir" : "Mostrar substituir"
            }
            aria-expanded={showReplace}
            onClick={() => setShowReplace((on) => !on)}
            className="rounded p-0.5 text-muted hover:text-ink"
          >
            <ChevronIcon
              className={`size-3.5 transition-transform ${showReplace ? "rotate-90" : ""}`}
            />
          </button>
          <input
            ref={input}
            aria-label="Buscar"
            placeholder="Buscar"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setNotice("");
            }}
            className={field}
          />
          <button
            type="button"
            aria-label="Diferenciar maiúsculas"
            title="Diferenciar maiúsculas"
            aria-pressed={caseSensitive}
            onClick={() => setCaseSensitive((on) => !on)}
            className={toggle}
          >
            Aa
          </button>
          <button
            type="button"
            aria-label="Palavra inteira"
            title="Palavra inteira"
            aria-pressed={wholeWord}
            onClick={() => setWholeWord((on) => !on)}
            className={`${toggle} underline underline-offset-2`}
          >
            ab
          </button>
        </div>
        {showReplace && (
          <div className="flex items-center gap-1 pl-5">
            <input
              aria-label="Substituir por"
              placeholder="Substituir por"
              value={replacement}
              onChange={(event) => setReplacement(event.target.value)}
              className={field}
            />
            <button
              type="button"
              disabled={total === 0}
              onClick={() => void run(() => replace(null))}
              className={`${action} disabled:opacity-40`}
            >
              Substituir todos
            </button>
          </div>
        )}
        <p aria-live="polite" className="text-xs text-muted">
          {notice !== ""
            ? notice
            : results === undefined
              ? ""
              : total === 0
                ? "Nenhum resultado"
                : `${plural(total, "resultado", "resultados")} em ${plural(results.files.length, "arquivo", "arquivos")}`}
        </p>
        {undo.length > 0 && (
          <button
            type="button"
            onClick={() => void run(undoReplace)}
            className={`self-start ${action}`}
          >
            Desfazer substituição
          </button>
        )}
        {results?.truncated === true && (
          <p className="text-xs text-accent">
            Mostrando só os primeiros {total} resultados.
          </p>
        )}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto py-2">
        {shown !== null &&
          results?.files.map((file) => {
            const parts = file.path.slice(root.length + 1).split(/[\\/]/);
            const name = (parts.pop() ?? "").replace(/\.md$/i, "");
            return (
              <li key={file.path} className="mb-2">
                <div className="group flex items-center gap-1.5 px-3 py-1">
                  <FileIcon className="size-3.5 shrink-0 text-muted" />
                  <span className="truncate text-ink">{name}</span>
                  <span className="truncate text-xs text-muted">
                    {parts.join("/")}
                  </span>
                  <span className="ml-auto shrink-0 rounded bg-line px-1 text-[11px] text-muted">
                    {file.matches.length}
                  </span>
                  {showReplace && (
                    <button
                      type="button"
                      aria-label={`Substituir no arquivo ${name}`}
                      title="Substituir no arquivo"
                      onClick={() => void run(() => replace(file.path))}
                      className={action}
                    >
                      Substituir
                    </button>
                  )}
                </div>
                <ul>
                  {file.matches.map((match, index) => (
                    <li key={index}>
                      <button
                        type="button"
                        onClick={() => open(file.path, shown.query, index)}
                        className="flex w-full gap-2 py-0.5 pr-3 pl-8 text-left text-xs text-ink/85 hover:bg-line"
                      >
                        <span className="shrink-0 text-muted tabular-nums">
                          {match.line}
                        </span>
                        <span className="line-clamp-2 break-all">
                          {match.before}
                          <mark className="rounded-sm bg-accent/30 text-ink">
                            {match.text}
                          </mark>
                          {match.after}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
      </ul>
    </section>
  );
}
