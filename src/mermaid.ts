import { Extension, type Editor } from "@tiptap/react";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import type { EditorState } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const LANGUAGE = "mermaid";
const DEBOUNCE_MS = 400;
export const DIAGRAM_EXAMPLE = "graph TD\n  A --> B";

let nextId = 0;
type ViewState = {
  // Debounce per block index: typing creates a new widget per keystroke, only the last one renders.
  timers: Map<number, ReturnType<typeof setTimeout>>;
  // Last output per block index, shown while the new one renders so the diagram does not flash.
  // shortcut: kept across documents in the same editor, so a switched file can show the old diagram for 400 ms; clear on setContent if it bothers
  lastHtml: Map<number, string>;
};
const viewStates = new WeakMap<EditorView, ViewState>();

let loaded: Promise<typeof import("mermaid").default> | null = null;
function loadMermaid() {
  // Loaded on first use only, so the startup bundle stays small.
  loaded ??= import("mermaid").then(({ default: mermaid }) => mermaid);
  return loaded;
}

/** Colours of the app's theme (the tokens in index.css), read at each render. */
function initialize(mermaid: typeof import("mermaid").default) {
  const light = document.documentElement.dataset.theme === "light";
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    // "base" is the only theme that takes every themeVariable as given.
    theme: light ? "default" : "base",
    themeVariables: light
      ? {
          background: "#faf8f3",
          primaryColor: "#f2eee6",
          primaryBorderColor: "#4f46e5",
          primaryTextColor: "#24221e",
          lineColor: "#77726a",
          fontFamily: '"Inter Variable", ui-sans-serif, system-ui, sans-serif',
        }
      : {
          darkMode: true,
          background: "#121316",
          primaryColor: "#1c1d26",
          primaryBorderColor: "#3b3d4a",
          primaryTextColor: "#e4e4e9",
          lineColor: "#6b6d78",
          fontFamily: '"Inter Variable", ui-sans-serif, system-ui, sans-serif',
        },
  });
}

/**
 * Mermaid's error in Portuguese: a title with the line, and the code excerpt with its "^".
 * Mermaid writes "Error at line 3, column 9: …\n3 |   B --> \n  |         ^\nExpected: …".
 */
export function diagramError(message: string): {
  title: string;
  excerpt: string;
} {
  const line = /\bline (\d+)/i.exec(message)?.[1];
  const title = line
    ? `Erro de sintaxe na linha ${line}.`
    : message.startsWith("No diagram type detected")
      ? "Tipo de diagrama não reconhecido. A primeira linha diz o tipo (ex.: graph TD)."
      : "Não foi possível desenhar o diagrama.";
  const excerpt = message
    .split("\n")
    .filter((l) => /^\s*\d*\s\|/.test(l))
    .join("\n");
  return { title, excerpt };
}

async function render(container: HTMLElement, code: string): Promise<void> {
  try {
    const mermaid = await loadMermaid();
    // shortcut: diagrams already drawn keep the old theme until edited or the file is reopened
    initialize(mermaid);
    const { svg } = await mermaid.render(`ogam-mermaid-${nextId++}`, code);
    container.classList.remove("is-error");
    container.innerHTML = svg;
  } catch (error) {
    // No stack traces in the UI; the excerpt in monospace so "^" points at the column.
    const { title, excerpt } = diagramError(
      error instanceof Error ? error.message : "",
    );
    const message = document.createElement("div");
    message.className = "ogam-mermaid-error";
    message.textContent = title;
    if (excerpt) {
      const pre = document.createElement("pre");
      pre.textContent = excerpt;
      message.append(pre);
    }
    container.classList.add("is-error");
    container.replaceChildren(message);
  }
}

function widget(index: number, code: string) {
  return (view: EditorView, getPos: () => number | undefined) => {
    let state = viewStates.get(view);
    if (state === undefined) {
      state = { timers: new Map(), lastHtml: new Map() };
      viewStates.set(view, state);
    }
    const { timers, lastHtml } = state;
    const container = document.createElement("div");
    container.className = "ogam-mermaid";
    container.setAttribute("role", "button");
    container.setAttribute("aria-label", "Editar diagrama");
    container.contentEditable = "false";
    container.innerHTML = lastHtml.get(index) ?? "";
    container.addEventListener("mousedown", (event) => {
      const pos = getPos();
      if (pos === undefined) return;
      event.preventDefault();
      // End of the code, inside the block: the code shows up for editing.
      const selection = TextSelection.create(view.state.doc, pos - 1);
      view.dispatch(view.state.tr.setSelection(selection).scrollIntoView());
      view.focus();
    });
    // The first render of a block is immediate; later ones wait for a pause in typing.
    clearTimeout(timers.get(index));
    timers.set(
      index,
      setTimeout(
        () => {
          timers.delete(index);
          // A widget that left the editor (block deleted, editor closed) has nothing to show.
          if (view.isDestroyed || container.parentNode === null) return;
          void render(container, code).then(() =>
            lastHtml.set(index, container.innerHTML),
          );
        },
        lastHtml.has(index) ? DEBOUNCE_MS : 0,
      ),
    );
    return container;
  };
}

function decorations(state: EditorState): DecorationSet {
  const decos: Decoration[] = [];
  const { from, to } = state.selection;
  let index = 0;
  state.doc.descendants((node, pos) => {
    if (node.type.name !== "codeBlock") return true;
    if (node.attrs.language !== LANGUAGE) return false;
    const end = pos + node.nodeSize;
    const editing = from > pos && to < end;
    if (!editing)
      decos.push(
        Decoration.node(pos, end, { class: "ogam-mermaid-source-hidden" }),
      );
    // shortcut: block index, not identity, keys the debounce; adding a block above re-renders the ones below
    decos.push(
      Decoration.widget(end, widget(index, node.textContent), {
        key: `mermaid-${index}-${node.textContent}`,
        side: -1,
        ignoreSelection: true,
        // The widget's own mousedown places the cursor; ProseMirror's would move it elsewhere.
        stopEvent: (event) => event.type === "mousedown",
      }),
    );
    index++;
    return false;
  });
  return DecorationSet.create(state.doc, decos);
}

/** Fenced ```mermaid blocks render as diagrams; the cursor inside one shows its code. The doc never changes. */
export const MermaidDiagrams = Extension.create({
  name: "mermaidDiagrams",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("mermaidDiagrams"),
        props: { decorations },
      }),
    ];
  },
});

/** The diagram as SVG on a light background, for export; rejects when the code has errors. */
export async function diagramSvg(code: string): Promise<string> {
  const mermaid = await loadMermaid();
  // The directive overrides the editor's dark theme for this diagram only.
  const light = `%%{init: {"theme": "neutral", "themeVariables": {"darkMode": false, "background": "#ffffff", "primaryColor": "#f4f4f5", "primaryTextColor": "#1f2937", "lineColor": "#52525b"}}}%%\n`;
  const { svg } = await mermaid.render(`ogam-export-${nextId++}`, light + code);
  return svg;
}

/** Inserts a small mermaid block where the cursor is. */
export function insertDiagram(editor: Editor): void {
  editor
    .chain()
    .focus()
    .insertContent({
      type: "codeBlock",
      attrs: { language: LANGUAGE },
      content: [{ type: "text", text: DIAGRAM_EXAMPLE }],
    })
    .run();
}
