import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { listVersions, readVersion, type Version } from "./documents";
import { versionLabel } from "./version-label";

interface VersionsProps {
  root: string;
  path: string;
  /** Replaces the editor text with a version's. */
  restore: (content: string) => Promise<void>;
  run: (action: () => Promise<void>) => Promise<void>;
  close: () => void;
}

export function Versions({ root, path, restore, run, close }: VersionsProps) {
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState<{ id: string; text: string } | null>(
    null,
  );
  const id = versions?.[selected]?.id;

  // Focused so Esc and the arrows work at once (autoFocus skips divs).
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);

  const load = useEffectEvent(
    () => void run(async () => setVersions(await listVersions(root, path))),
  );
  useEffect(() => load(), []);

  const show = useEffectEvent((shown: string) => {
    void run(async () =>
      setPreview({ id: shown, text: await readVersion(root, path, shown) }),
    );
  });
  useEffect(() => {
    if (id !== undefined) show(id);
  }, [id]);

  const text = preview !== null && preview.id === id ? preview.text : null;

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step !== undefined && versions !== null && versions.length > 0) {
      event.preventDefault();
      setSelected((selected + step + versions.length) % versions.length);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-label="Versões anteriores"
        tabIndex={-1}
        ref={box}
        onKeyDown={onKeyDown}
        className="flex h-[70vh] outline-none w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-line-strong bg-elevated text-sm shadow-elevated"
      >
        <h2 className="border-b border-line px-4 py-3 font-medium">
          Versões anteriores
        </h2>
        {versions !== null && versions.length === 0 ? (
          <p className="flex-1 px-4 py-6 text-muted">
            Ainda não há versões anteriores deste arquivo. Elas são criadas
            enquanto você escreve, no máximo uma a cada 5 minutos.
          </p>
        ) : (
          <div className="flex min-h-0 flex-1">
            <ul
              role="listbox"
              aria-label="Versões"
              tabIndex={0}
              className="w-56 shrink-0 overflow-y-auto border-r border-line p-1 outline-none"
            >
              {versions?.map((v, i) => (
                <li
                  key={v.id}
                  role="option"
                  aria-selected={i === selected}
                  onClick={() => setSelected(i)}
                  className={`cursor-default rounded px-3 py-1.5 ${i === selected ? "bg-line" : ""}`}
                >
                  <div className="text-ink">{versionLabel(v.id)}</div>
                  <div className="text-xs text-muted">
                    {v.words === 1 ? "1 palavra" : `${v.words} palavras`}
                  </div>
                </li>
              ))}
            </ul>
            <pre
              aria-label="Prévia"
              className="min-w-0 flex-1 overflow-auto p-4 font-mono text-xs whitespace-pre-wrap text-ink"
            >
              {text}
            </pre>
          </div>
        )}
        <div className="flex justify-end gap-3 border-t border-line px-4 py-2">
          <button
            type="button"
            onClick={close}
            className="text-muted hover:text-ink"
          >
            Fechar
          </button>
          <button
            type="button"
            disabled={text === null}
            onClick={() =>
              void run(async () => {
                if (text === null) return;
                await restore(text);
                close();
              })
            }
            className="rounded bg-accent px-2 py-1 text-white disabled:opacity-50"
          >
            Restaurar esta versão
          </button>
        </div>
      </div>
    </div>
  );
}
