import { useEditorState, type Editor } from "@tiptap/react";
import { headings, sectionAt } from "./folds";

/** The document's headings; clicking one moves the cursor there. */
export function Outline({ editor }: { editor: Editor }) {
  const { list, current } = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      list: headings(e.state.doc),
      current: sectionAt(e.state),
    }),
  });

  return (
    <aside
      aria-label="Estrutura do documento"
      className="sticky top-0 max-h-screen w-64 shrink-0 self-start overflow-y-auto py-12 pr-4 text-sm"
    >
      {list.length === 0 && (
        <p className="text-muted">Nenhum título neste documento.</p>
      )}
      <ul>
        {list.map((h) => (
          <li key={h.pos}>
            <button
              type="button"
              aria-current={h.pos === current ? "location" : undefined}
              // A cursor inside a folded section unfolds it (folds.ts).
              onClick={() =>
                editor
                  .chain()
                  .focus()
                  .setTextSelection(h.pos + 1)
                  .scrollIntoView()
                  .run()
              }
              style={{ paddingLeft: `${(h.level - 1) * 0.75 + 0.5}rem` }}
              className={`block w-full truncate rounded py-0.5 pr-2 text-left hover:bg-line hover:text-ink ${h.pos === current ? "bg-line/60 text-ink" : "text-muted"}`}
            >
              {h.text === "" ? "Sem título" : h.text}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
