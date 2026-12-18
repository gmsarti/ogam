import { useEditorState, type Editor } from "@tiptap/react";
import { useEffect, useRef, useState } from "react";
import { ChevronIcon, CloseIcon } from "./icons";
import {
  replaceAll,
  replaceCurrent,
  searchState,
  setSearch,
  stepSearch,
  type SearchQuery,
} from "./search";

const toggle =
  "rounded px-1.5 py-0.5 text-xs text-muted hover:text-ink aria-pressed:bg-accent/25 aria-pressed:text-ink";
const field =
  "w-56 rounded border border-line bg-canvas px-2 py-1 text-sm text-ink outline-none focus:border-accent";
const action =
  "rounded px-2 py-1 text-xs text-muted hover:bg-line hover:text-ink disabled:opacity-40";

/**
 * Find (and replace) in the open document; `focus` changes to refocus it.
 * `query` (from the project search) replaces the text and options.
 */
export function FindBar({
  editor,
  withReplace,
  focus,
  query,
  onClose,
}: {
  editor: Editor;
  withReplace: boolean;
  focus: number;
  query?: SearchQuery;
  onClose: () => void;
}) {
  const { from, to } = editor.state.selection;
  const [text, setText] = useState(
    () => query?.text ?? editor.state.doc.textBetween(from, to).split("\n")[0],
  );
  const [caseSensitive, setCaseSensitive] = useState(
    query?.caseSensitive ?? false,
  );
  const [wholeWord, setWholeWord] = useState(query?.wholeWord ?? false);
  const [showReplace, setShowReplace] = useState(withReplace);
  const [replacement, setReplacement] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const status = useEditorState({
    editor,
    selector: ({ editor }) => {
      const { matches, current } = searchState(editor.state);
      return { count: matches.length, current };
    },
  });

  useEffect(() => {
    editor.view.dispatch(
      setSearch(editor.state, { text, caseSensitive, wholeWord }),
    );
  }, [editor, text, caseSensitive, wholeWord]);

  useEffect(
    () => () => {
      if (!editor.isDestroyed)
        editor.view.dispatch(
          setSearch(editor.state, {
            text: "",
            caseSensitive: false,
            wholeWord: false,
          }),
        );
    },
    [editor],
  );

  // Cmd+Alt+F on an open bar also shows the replace row.
  const [seen, setSeen] = useState(focus);
  if (seen !== focus) {
    setSeen(focus);
    if (withReplace) setShowReplace(true);
    if (query !== undefined) {
      setText(query.text);
      setCaseSensitive(query.caseSensitive);
      setWholeWord(query.wholeWord);
    }
  }

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, [focus]);

  const step = (direction: 1 | -1) =>
    editor.view.dispatch(stepSearch(editor.state, direction));
  const none = status.count === 0;

  return (
    <div
      role="search"
      aria-label="Buscar no arquivo"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
      className="flex flex-col gap-1.5 rounded-lg border border-line bg-surface p-2 shadow-lg shadow-black/40"
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={showReplace ? "Ocultar substituir" : "Mostrar substituir"}
          aria-expanded={showReplace}
          onClick={() => setShowReplace((open) => !open)}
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
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              step(event.shiftKey ? -1 : 1);
            }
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
        <span
          aria-live="polite"
          className="w-20 text-center text-xs text-muted tabular-nums"
        >
          {text === ""
            ? ""
            : none
              ? "Nenhum resultado"
              : `${status.current + 1} de ${status.count}`}
        </span>
        <button
          type="button"
          aria-label="Anterior"
          disabled={none}
          onClick={() => step(-1)}
          className={action}
        >
          <ChevronIcon className="size-3.5 -rotate-90" />
        </button>
        <button
          type="button"
          aria-label="Próximo"
          disabled={none}
          onClick={() => step(1)}
          className={action}
        >
          <ChevronIcon className="size-3.5 rotate-90" />
        </button>
        <button
          type="button"
          aria-label="Fechar busca"
          onClick={onClose}
          className={action}
        >
          <CloseIcon className="size-3.5" />
        </button>
      </div>
      {showReplace && (
        <div className="flex items-center gap-1.5 pl-6">
          <input
            ref={replaceInput}
            aria-label="Substituir por"
            placeholder="Substituir por"
            value={replacement}
            onChange={(event) => setReplacement(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                editor.view.dispatch(replaceCurrent(editor.state, replacement));
              }
            }}
            className={field}
          />
          <button
            type="button"
            disabled={none}
            onClick={() => {
              editor.view.dispatch(replaceCurrent(editor.state, replacement));
              replaceInput.current?.focus();
            }}
            className={action}
          >
            Substituir
          </button>
          <button
            type="button"
            disabled={none}
            onClick={() => {
              editor.view.dispatch(replaceAll(editor.state, replacement));
              // The button turns disabled; keep Esc and typing inside the bar.
              replaceInput.current?.focus();
            }}
            className={action}
          >
            Substituir todos
          </button>
        </div>
      )}
    </div>
  );
}
