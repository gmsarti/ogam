import type { Editor } from "@tiptap/react";
import { useEffect, useEffectEvent, useState } from "react";
import { readMarkdown } from "./documents";
import { previewText } from "./wiki-links";

const WIDTH = 288;
const MARGIN = 8;

interface Shown {
  name: string;
  target: string | null;
  /** Null while the file is read. */
  text: string | null;
  left: number;
  top?: number;
  bottom?: number;
}

function linkAt(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element
    ? target.closest<HTMLElement>("[data-wikilink]")
    : null;
}

/** Hovering a [[link]] tells how to open it and shows the start of its file. */
export function WikiLinkPreview({
  editor,
  resolve,
}: {
  editor: Editor;
  resolve: (name: string) => string | null;
}) {
  const [shown, setShown] = useState<Shown | null>(null);
  const resolveLink = useEffectEvent(resolve);

  useEffect(() => {
    const dom = editor.view.dom;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Drops a file read for a link the mouse already left.
    let current = 0;
    const hide = () => {
      clearTimeout(timer);
      current++;
      setShown(null);
    };
    const over = (event: MouseEvent) => {
      const link = linkAt(event.target);
      if (link === null) return;
      clearTimeout(timer);
      const mine = ++current;
      timer = setTimeout(() => {
        const name = link.dataset.wikilink ?? "";
        const target = resolveLink(name);
        const rect = link.getBoundingClientRect();
        const left = Math.max(
          MARGIN,
          Math.min(rect.left, window.innerWidth - WIDTH - MARGIN),
        );
        // Above the link when there is no room for the card below it.
        const below = rect.bottom + 180 < window.innerHeight;
        setShown({
          name,
          target,
          text: null,
          left,
          ...(below
            ? { top: rect.bottom + 6 }
            : { bottom: window.innerHeight - rect.top + 6 }),
        });
        if (target === null) return;
        readMarkdown(target).then(
          (markdown) => {
            if (mine === current)
              setShown((s) => s && { ...s, text: previewText(markdown) });
          },
          () => {
            if (mine === current) setShown((s) => s && { ...s, text: "" });
          },
        );
      }, 300);
    };
    const out = (event: MouseEvent) => {
      const from = linkAt(event.target);
      // The brackets and the name are separate spans of the same link.
      if (from === null) return;
      if (
        linkAt(event.relatedTarget)?.dataset.wikilink === from.dataset.wikilink
      )
        return;
      hide();
    };
    const key = (event: KeyboardEvent) => {
      // Holding Cmd/Ctrl to click keeps it.
      if (event.key !== "Meta" && event.key !== "Control") hide();
    };
    dom.addEventListener("mouseover", over);
    dom.addEventListener("mouseout", out);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, true);
    return () => {
      clearTimeout(timer);
      dom.removeEventListener("mouseover", over);
      dom.removeEventListener("mouseout", out);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, true);
    };
  }, [editor]);

  if (shown === null) return null;
  return (
    <div
      role="tooltip"
      style={{ left: shown.left, top: shown.top, bottom: shown.bottom }}
      className="pointer-events-none fixed z-30 w-72 rounded-md border border-line-strong bg-elevated p-3 text-sm shadow-elevated"
    >
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 truncate font-medium text-ink">
          {shown.name}
        </span>
        <span className="ml-auto shrink-0 text-xs text-muted">
          {shown.target === null ? "Criar" : "Abrir"} (⌘-clique)
        </span>
      </div>
      {shown.target === null ? (
        <p className="mt-1.5 text-muted">
          Ainda não há um documento com esse nome.
        </p>
      ) : (
        shown.text !== "" && (
          <p className="mt-1.5 line-clamp-4 text-muted">{shown.text ?? "…"}</p>
        )
      )}
    </div>
  );
}
