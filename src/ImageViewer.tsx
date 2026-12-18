import { useEffect, useEffectEvent, useRef, useState } from "react";
import { readImage } from "./documents";
import { mime } from "./images";

interface ImageViewerProps {
  root: string;
  path: string;
  reveal: (path: string) => void;
  close: () => void;
}

/** Shows an image of the project over the editor; the open document is untouched. */
export function ImageViewer({ root, path, reveal, close }: ImageViewerProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const name = path.slice(path.lastIndexOf("/") + 1);

  // Focused so Esc works at once (autoFocus skips divs).
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);

  const loaded = useEffectEvent((next: string | null) => {
    setUrl(next);
    setFailed(next === null);
  });
  useEffect(() => {
    let made: string | null = null;
    let live = true;
    readImage(root, path).then(
      (bytes) => {
        made = URL.createObjectURL(new Blob([bytes], { type: mime(path) }));
        if (live) loaded(made);
        else URL.revokeObjectURL(made);
      },
      (err: unknown) => {
        console.error("image", err);
        if (live) loaded(null);
      },
    );
    return () => {
      live = false;
      if (made !== null) URL.revokeObjectURL(made);
    };
  }, [root, path]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-label={name}
        tabIndex={-1}
        ref={box}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          close();
        }}
        className="flex max-h-[90vh] max-w-[90vw] flex-col overflow-hidden rounded-lg border border-line-strong bg-elevated text-sm shadow-elevated outline-none"
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-2">
          <h2 className="min-w-0 flex-1 truncate font-medium">{name}</h2>
          <button
            type="button"
            onClick={() => reveal(path)}
            className="text-muted hover:text-ink"
          >
            Mostrar no Finder
          </button>
          <button
            type="button"
            onClick={close}
            className="text-muted hover:text-ink"
          >
            Fechar
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-canvas p-4">
          {failed ? (
            <p className="px-8 py-12 text-muted">
              Não foi possível mostrar esta imagem.
            </p>
          ) : url === null ? (
            <p className="px-8 py-12 text-muted">Carregando…</p>
          ) : (
            <img
              src={url}
              alt={name}
              onError={() => setFailed(true)}
              className="max-h-[calc(90vh-5rem)] max-w-full object-contain"
            />
          )}
        </div>
      </div>
    </div>
  );
}
