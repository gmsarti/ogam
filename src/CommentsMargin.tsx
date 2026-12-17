import { ask } from "@tauri-apps/plugin-dialog";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { commentAnchors, relativeTime, setComments } from "./comments";
import {
  addComment,
  deleteComment,
  readComments,
  setCommentResolved,
  type Comment,
  type NewComment,
} from "./documents";

/** A comment being written: the quoted passage and where it starts in the editor. */
export type Draft = Omit<NewComment, "body"> & { at: number };

type Props = {
  editor: Editor;
  root: string;
  path: string;
  draft: Draft | null;
  closeDraft: () => void;
  run: (action: () => Promise<void>) => Promise<void>;
};

const GAP = 8;

/** Balloons in the right margin, next to their passages. Remount it per file (`key`). */
export function CommentsMargin({
  editor,
  root,
  path,
  draft,
  closeDraft,
  run,
}: Props) {
  const [comments, setList] = useState<Comment[]>([]);
  const [showResolved, setShowResolved] = useState(false);
  const [body, setBody] = useState("");
  const [, relayout] = useReducer((n: number) => n + 1, 0);
  const box = useRef<HTMLDivElement>(null);
  // Entries, not the Map, so the default deep equality sees position changes.
  const anchors = new Map(
    useEditorState({
      editor,
      selector: ({ editor: e }) => [...commentAnchors(e.state)],
    }),
  );

  const load = useEffectEvent(
    () => void run(async () => setList(await readComments(root, path))),
  );
  useEffect(() => load(), [root, path]);

  useEffect(() => {
    editor.view.dispatch(setComments(editor.state, comments));
    return () => {
      if (!editor.isDestroyed)
        editor.view.dispatch(setComments(editor.state, []));
    };
  }, [editor, comments]);

  useEffect(() => {
    window.addEventListener("resize", relayout);
    return () => window.removeEventListener("resize", relayout);
  }, []);

  // Aligns each balloon with its passage, pushing it down to avoid the one above.
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) return;
    const origin = el.getBoundingClientRect().top;
    let bottom = 0;
    for (const child of Array.from(el.children) as HTMLElement[]) {
      const pos = Number(child.dataset.pos);
      const at = Math.min(pos, editor.state.doc.content.size);
      const want = pos < 0 ? 0 : editor.view.coordsAtPos(at).top - origin;
      const top = Math.max(want, bottom);
      child.style.top = `${top}px`;
      bottom = top + child.offsetHeight + GAP;
    }
    el.style.height = `${bottom}px`;
  });

  async function save() {
    if (draft === null || body.trim() === "") return;
    const { quote, prefix, suffix } = draft;
    const added = await addComment(root, path, { quote, prefix, suffix, body });
    setList((list) => [...list, added]);
    setBody("");
    closeDraft();
  }

  async function toggle(comment: Comment) {
    await setCommentResolved(root, comment.id, !comment.resolved);
    setList((list) =>
      list.map((c) =>
        c.id === comment.id ? { ...c, resolved: !comment.resolved } : c,
      ),
    );
  }

  async function remove(comment: Comment) {
    const confirmed = await ask("Excluir este comentário?", {
      title: "Ogam",
      kind: "warning",
      okLabel: "Excluir",
    });
    if (!confirmed) return;
    await deleteComment(root, comment.id);
    setList((list) => list.filter((c) => c.id !== comment.id));
  }

  function select(comment: Comment) {
    const range = anchors.get(comment.id);
    if (range === undefined) return;
    editor.chain().focus().setTextSelection(range).scrollIntoView().run();
  }

  const visible = comments.filter((c) => showResolved || !c.resolved);
  const anchored = visible
    .filter((c) => anchors.has(c.id))
    .map((c) => ({ c, pos: anchors.get(c.id)?.from ?? 0 }));
  const orphans = visible.filter((c) => !anchors.has(c.id));

  const balloon = (c: Comment): ReactNode => (
    <article
      key={c.id}
      aria-label={`Comentário de ${c.author}`}
      onClick={() => select(c)}
      className={`cursor-pointer rounded-lg border border-line bg-surface p-3 text-sm shadow-lg ${c.resolved ? "opacity-60" : ""}`}
    >
      <header className="text-xs">
        <span className="font-medium text-ink">{c.author}</span>
        <span className="text-muted"> · {relativeTime(c.created)}</span>
      </header>
      {!anchors.has(c.id) && (
        <p className="mt-1 truncate text-xs text-muted italic">“{c.quote}”</p>
      )}
      <p className="mt-1 whitespace-pre-wrap text-ink">{c.body}</p>
      <div
        className="mt-2 flex gap-3 text-xs text-muted"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="hover:text-ink"
          onClick={() => void run(() => toggle(c))}
        >
          {c.resolved ? "Reabrir" : "Resolver"}
        </button>
        <button
          type="button"
          className="hover:text-ink"
          onClick={() => void run(() => remove(c))}
        >
          Excluir
        </button>
      </div>
    </article>
  );

  const items = [
    ...anchored.map(({ c, pos }) => ({ key: c.id, pos, node: balloon(c) })),
    ...(draft === null
      ? []
      : [
          {
            key: "draft",
            pos: draft.at,
            node: (
              <form
                aria-label="Novo comentário"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(save);
                }}
                className="rounded-lg border border-accent bg-surface p-2 shadow-lg"
              >
                <textarea
                  autoFocus
                  aria-label="Comentário"
                  placeholder="Escreva um comentário…"
                  value={body}
                  onChange={(event) => setBody(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void run(save);
                    }
                    if (event.key === "Escape") closeDraft();
                  }}
                  className="h-16 w-full resize-none bg-transparent text-sm text-ink outline-none"
                />
                <div className="flex justify-end gap-2 text-xs">
                  <button
                    type="button"
                    onClick={closeDraft}
                    className="text-muted hover:text-ink"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded bg-accent px-2 py-1 text-white"
                  >
                    Comentar
                  </button>
                </div>
              </form>
            ),
          },
        ]),
  ].sort((a, b) => a.pos - b.pos);

  return (
    <aside aria-label="Comentários" className="w-72 shrink-0 py-12 pr-4">
      <label className="mb-2 flex items-center gap-2 text-xs text-muted">
        <input
          type="checkbox"
          checked={showResolved}
          onChange={(event) => setShowResolved(event.currentTarget.checked)}
        />
        Mostrar resolvidos
      </label>
      <div ref={box} className="relative">
        {items.map(({ key, pos, node }) => (
          <div key={key} data-pos={pos} className="absolute inset-x-0">
            {node}
          </div>
        ))}
        {orphans.length > 0 && (
          <div data-pos={-1} className="absolute inset-x-0 space-y-2">
            <h3 className="text-xs text-muted">Sem âncora</h3>
            {orphans.map(balloon)}
          </div>
        )}
      </div>
    </aside>
  );
}
