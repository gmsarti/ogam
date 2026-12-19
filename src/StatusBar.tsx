import { useEditorState, type Editor } from "@tiptap/react";
import { writingModes } from "./writing-modes";
import { countWords, documentGoal, documentText, useWordsToday } from "./goals";
import { saveStatus, type SaveState } from "./save-status";

const count = new Intl.NumberFormat("pt-BR");

// Status items that open something: plain text until hovered.
const item = "rounded px-1 hover:bg-line hover:text-ink";

/** Where the file is, how long it is, and whether it is saved. */
export function StatusBar({
  editor,
  crumbs,
  save,
  saveAs,
  dailyGoal,
  toggleFocus,
  setGoal,
  openVersions,
}: {
  editor: Editor;
  crumbs: string[];
  save: SaveState;
  /** Picks where to write an untitled document. */
  saveAs: () => void;
  /** Words per day; 0 hides it. */
  dailyGoal: number;
  toggleFocus: () => void;
  setGoal: (goal: "document" | "daily") => void;
  /** Missing when the document has no versions (outside a project). */
  openVersions?: () => void;
}) {
  // Re-rendered on every change, so it lives apart from the rest of the App.
  const text = useEditorState({
    editor,
    selector: ({ editor }) => documentText(editor.state.doc),
  });
  const goal = useEditorState({
    editor,
    selector: ({ editor }) => documentGoal(editor.state.doc),
  });
  const today = useWordsToday(editor);
  const { focus, typewriter } = useEditorState({
    editor,
    selector: ({ editor }) => writingModes(editor.state),
  });
  const words = countWords(text);
  const characters = text.replace(/\n/g, "").length;
  const status = saveStatus(save);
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
      <button
        type="button"
        title="Definir meta deste documento"
        onClick={() => setGoal("document")}
        className={item}
      >
        {count.format(words)} {words === 1 ? "palavra" : "palavras"}
      </button>
      {goal !== null && (
        <button
          type="button"
          title="Meta do documento"
          onClick={() => setGoal("document")}
          className={`${item} ${words >= goal ? "text-accent" : ""}`}
        >
          {count.format(words)} / {count.format(goal)}
        </button>
      )}
      {dailyGoal > 0 && (
        <button
          type="button"
          title="Meta diária"
          onClick={() => setGoal("daily")}
          className={`${item} ${today >= dailyGoal ? "text-accent" : ""}`}
        >
          hoje {count.format(today)} / {count.format(dailyGoal)}
        </button>
      )}
      <span aria-hidden="true">·</span>
      <span>
        {count.format(characters)}{" "}
        {characters === 1 ? "caractere" : "caracteres"}
      </span>
      <span aria-hidden="true">·</span>
      <span>Markdown</span>
      <button
        type="button"
        aria-pressed={focus}
        title="Modo foco (⌘⇧↵)"
        onClick={toggleFocus}
        className={`${item} aria-pressed:bg-accent/15 aria-pressed:text-ink aria-pressed:ring-1 aria-pressed:ring-accent/40`}
      >
        Foco
      </button>
      {typewriter && <span className="text-accent">Máquina de escrever</span>}
      {status !== null && (
        <span
          role="status"
          className={`ml-auto flex items-center gap-2 ${status.alert ? "text-accent" : ""}`}
        >
          {openVersions === undefined ? (
            status.text
          ) : (
            <button
              type="button"
              title="Versões anteriores"
              onClick={openVersions}
              className={item}
            >
              {status.text}
            </button>
          )}
          {!save.titled && (
            <button
              type="button"
              onClick={saveAs}
              className="rounded px-1 text-ink hover:bg-line"
            >
              Salvar como…
            </button>
          )}
        </span>
      )}
    </footer>
  );
}
