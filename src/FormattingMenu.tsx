import { useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { useState, type ReactNode } from "react";

type MenuButtonProps = {
  label: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
};

function MenuButton({ label, active, onClick, children }: MenuButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={`rounded px-2 py-1 text-sm hover:bg-line ${active ? "text-accent" : "text-ink"}`}
    >
      {children}
    </button>
  );
}

type FormattingMenuProps = {
  editor: Editor;
  /** Starts a comment on the selection; absent outside a project. */
  onComment?: () => void;
};

export function FormattingMenu({ editor, onComment }: FormattingMenuProps) {
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      code: e.isActive("code"),
      link: e.isActive("link"),
      blockquote: e.isActive("blockquote"),
      bulletList: e.isActive("bulletList"),
      heading: [1, 2, 3].find((level) => e.isActive("heading", { level })) ?? 0,
    }),
  });

  function setHeading(level: number) {
    const chain = editor.chain().focus();
    if (level === 0) return chain.setParagraph().run();
    return chain.setHeading({ level: level as 1 | 2 | 3 }).run();
  }

  function applyLink(url: string) {
    const chain = editor.chain().focus().extendMarkRange("link");
    if (url.trim() === "") chain.unsetLink().run();
    else chain.setLink({ href: url.trim() }).run();
    setLinkUrl(null);
  }

  function toggleLink() {
    if (state.link) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    setLinkUrl("");
  }

  return (
    <BubbleMenu
      editor={editor}
      className="flex items-center gap-0.5 rounded-md border border-line-strong bg-elevated p-1 shadow-elevated"
    >
      {linkUrl !== null ? (
        <input
          autoFocus
          aria-label="URL do link"
          placeholder="https://"
          value={linkUrl}
          onChange={(event) => setLinkUrl(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") applyLink(linkUrl);
            if (event.key === "Escape") setLinkUrl(null);
          }}
          className="w-56 bg-transparent px-2 py-1 text-sm text-ink outline-none"
        />
      ) : (
        <>
          <MenuButton
            label="Negrito"
            active={state.bold}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <b>B</b>
          </MenuButton>
          <MenuButton
            label="Itálico"
            active={state.italic}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <i>I</i>
          </MenuButton>
          <select
            aria-label="Estilo do bloco"
            value={state.heading}
            onChange={(event) => setHeading(Number(event.currentTarget.value))}
            className="rounded bg-transparent px-1 py-1 text-sm text-ink hover:bg-line"
          >
            <option value={0}>Texto</option>
            <option value={1}>Título 1</option>
            <option value={2}>Título 2</option>
            <option value={3}>Título 3</option>
          </select>
          <MenuButton label="Link" active={state.link} onClick={toggleLink}>
            🔗
          </MenuButton>
          <MenuButton
            label="Citação"
            active={state.blockquote}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            ❝
          </MenuButton>
          <MenuButton
            label="Lista"
            active={state.bulletList}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            •
          </MenuButton>
          <MenuButton
            label="Código"
            active={state.code}
            onClick={() => editor.chain().focus().toggleCode().run()}
          >
            {"</>"}
          </MenuButton>
          <button
            type="button"
            aria-disabled={onComment === undefined}
            title={
              onComment === undefined
                ? "Comentários só funcionam em arquivos de um projeto aberto"
                : "Comentar (⌘⌥M)"
            }
            onClick={onComment}
            className={`rounded px-2 py-1 text-sm hover:bg-line ${onComment === undefined ? "text-muted" : "text-ink"}`}
          >
            Comentar
          </button>
        </>
      )}
    </BubbleMenu>
  );
}
