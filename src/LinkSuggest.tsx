import { useEditorState, type Editor } from "@tiptap/react";
import { useEffect, useEffectEvent, useState } from "react";
import type { ProjectEntry } from "./documents";
import { files, fuzzyScore, ranked } from "./fuzzy";
import { Highlight, ItemIcon, SELECTED } from "./Palette";
import { handleLinkKeys, linkQuery } from "./wiki-links";

/** Typing `[[` lists the project's files; Enter or Tab completes the link. */
export function LinkSuggest({
  editor,
  root,
  entries,
}: {
  editor: Editor;
  root: string;
  entries: ProjectEntry[];
}) {
  const trigger = useEditorState({
    editor,
    selector: ({ editor: e }) => linkQuery(e.state),
  });
  // The `[[` closed with Esc, and the highlighted row for a query.
  const [dismissed, setDismissed] = useState<number | null>(null);
  const [selected, setSelected] = useState({ query: "", index: 0 });

  const items =
    trigger === null || trigger.from === dismissed
      ? []
      : ranked(files(entries, root), (f) =>
          fuzzyScore(trigger.query, f.name, `${f.folder}/${f.name}`),
        ).slice(0, 8);
  const active =
    selected.query === trigger?.query
      ? Math.min(selected.index, items.length - 1)
      : 0;

  function insert(name: string) {
    if (trigger === null) return;
    const { state, view } = editor;
    view.dispatch(
      state.tr.insertText(`${name}]]`, trigger.from, state.selection.from),
    );
    view.focus();
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent): boolean => {
    if (trigger === null || items.length === 0) return false;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step !== undefined) {
      const index = (active + step + items.length) % items.length;
      setSelected({ query: trigger.query, index });
    } else if (event.key === "Enter" || event.key === "Tab") {
      insert(items[active]?.name ?? "");
    } else if (event.key === "Escape") {
      setDismissed(trigger.from);
    } else {
      return false;
    }
    return true;
  });

  useEffect(() => {
    const { view } = editor;
    handleLinkKeys(view, (event) => onKeyDown(event));
    return () => handleLinkKeys(view, null);
  }, [editor]);

  if (trigger === null || items.length === 0) return null;
  const at = editor.view.coordsAtPos(trigger.from);
  return (
    <ul
      role="listbox"
      aria-label="Links para arquivos"
      style={{ left: at.left, top: at.bottom + 4 }}
      className="fixed z-30 w-64 overflow-hidden rounded-md border border-line-strong bg-elevated p-1 text-sm shadow-elevated"
    >
      {items.map((item, i) => (
        <li
          key={item.path}
          role="option"
          aria-selected={i === active}
          // Keeps the focus (and the cursor) in the editor.
          onMouseDown={(event) => event.preventDefault()}
          onMouseMove={() => setSelected({ query: trigger.query, index: i })}
          onClick={() => insert(item.name)}
          className={`flex cursor-default items-center gap-2 rounded px-2 py-1 ${i === active ? SELECTED : "text-ink/85"}`}
        >
          <ItemIcon kind={item.kind} />
          <span className="truncate">
            <Highlight text={item.name} query={trigger.query} />
            {item.folder !== "" && (
              <span className="ml-2 text-xs text-muted">{item.folder}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
