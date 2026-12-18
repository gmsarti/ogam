import { useEditorState, type Editor } from "@tiptap/react";
import { writingModes } from "./writing-modes";

const count = new Intl.NumberFormat("pt-BR");

/** Where the file is, how long it is, and whether it is saved. */
export function StatusBar({
  editor,
  crumbs,
  dirty,
}: {
  editor: Editor;
  crumbs: string[];
  dirty: boolean;
}) {
  // Re-rendered on every change, so it lives apart from the rest of the App.
  const text = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor.state.doc.textBetween(0, editor.state.doc.content.size, "\n"),
  });
  const { focus, typewriter } = useEditorState({
    editor,
    selector: ({ editor }) => writingModes(editor.state),
  });
  const words = text.split(/\s+/).filter(Boolean).length;
  const characters = text.replace(/\n/g, "").length;
  return (
    <footer className="flex h-7 shrink-0 items-center gap-2 border-t border-line bg-surface px-3 text-xs text-muted">
      <nav aria-label="Caminho" className="flex min-w-0 items-center gap-1.5">
        {crumbs.map((crumb, i) => (
          <span key={i} className="flex min-w-0 items-center gap-1.5">
            {i > 0 && <span aria-hidden="true">/</span>}
            <span
              className={`truncate ${i === crumbs.length - 1 ? "text-ink" : ""}`}
            >
              {crumb}
            </span>
          </span>
        ))}
      </nav>
      <span aria-hidden="true">·</span>
      <span>{count.format(words)} palavras</span>
      <span aria-hidden="true">·</span>
      <span>{count.format(characters)} caracteres</span>
      <span aria-hidden="true">·</span>
      <span>Markdown</span>
      {focus && <span className="text-accent">Foco</span>}
      {typewriter && <span className="text-accent">Máquina de escrever</span>}
      <span className={`ml-auto ${dirty ? "text-accent" : ""}`}>
        {dirty ? "Não salvo" : "Salvo"}
      </span>
    </footer>
  );
}
