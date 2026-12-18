import { Extension, textInputRule, type InputRule } from "@tiptap/react";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export interface WritingModes {
  focus: boolean;
  typewriter: boolean;
  typography: boolean;
}

export type WritingMode = keyof WritingModes;

const DEFAULTS: WritingModes = {
  focus: false,
  typewriter: false,
  typography: true,
};

// shortcut: localStorage in the app's webview data, move to the settings file with Configurações (2.22)
const PREF = "ogam.prefs.";

function loadModes(): WritingModes {
  const load = (mode: WritingMode) => {
    const saved = localStorage.getItem(PREF + mode);
    return saved === null ? DEFAULTS[mode] : saved === "true";
  };
  return {
    focus: load("focus"),
    typewriter: load("typewriter"),
    typography: load("typography"),
  };
}

const modesKey = new PluginKey<WritingModes>("writingModes");

export function writingModes(state: EditorState): WritingModes {
  return modesKey.getState(state) ?? DEFAULTS;
}

/** Turns a mode on or off and remembers it for the next start. */
export function toggleWritingMode(view: EditorView, mode: WritingMode): void {
  const on = !writingModes(view.state)[mode];
  localStorage.setItem(PREF + mode, String(on));
  view.dispatch(
    view.state.tr
      .setMeta(modesKey, { [mode]: on })
      .setMeta("addToHistory", false),
  );
}

/** The scrollTop that puts the caret (viewport coordinates) in the middle of the scroller. */
export function centeredScrollTop(
  scrollTop: number,
  caretY: number,
  scroller: { top: number; height: number },
): number {
  return Math.max(0, scrollTop + caretY - scroller.top - scroller.height / 2);
}

// Same patterns as @tiptap/extension-typography, limited to quotes, em dash and ellipsis.
const OPENS = `(?:^|[\\s{[(<'"‘“])`;
const TYPOGRAPHY: [RegExp, string][] = [
  [new RegExp(`${OPENS}(")$`), "“"],
  [/"$/, "”"],
  [new RegExp(`${OPENS}(')$`), "‘"],
  [/'$/, "’"],
  [/--$/, "—"],
  [/\.\.\.$/, "…"],
];

/** Typography rules that only fire while the mode is on (input rules never run in code). */
function typographyRules(): InputRule[] {
  return TYPOGRAPHY.map(([find, replace]) => {
    const rule = textInputRule({ find, replace });
    const handler = rule.handler;
    rule.handler = (props) =>
      writingModes(props.state).typography ? handler(props) : null;
    return rule;
  });
}

/** Focus, typewriter and typography modes; decorations only, the Markdown never changes. */
export const WritingModesExtension = Extension.create({
  name: "writingModes",
  addInputRules() {
    return typographyRules();
  },
  addProseMirrorPlugins() {
    return [
      new Plugin<WritingModes>({
        key: modesKey,
        state: {
          init: loadModes,
          apply(tr, value) {
            const meta = tr.getMeta(modesKey) as
              Partial<WritingModes> | undefined;
            return meta === undefined ? value : { ...value, ...meta };
          },
        },
        props: {
          attributes: (state): Record<string, string> => {
            const { focus, typewriter } = writingModes(state);
            const classes = [focus && "focus-mode", typewriter && "typewriter"];
            return { class: classes.filter(Boolean).join(" ") };
          },
          decorations(state) {
            if (!writingModes(state).focus) return null;
            // The top-level block holding the cursor stays lit; CSS dims the rest.
            const current = state.selection.$head.index(0);
            const decorations: Decoration[] = [];
            state.doc.forEach((node, offset, index) => {
              if (index === current)
                decorations.push(
                  Decoration.node(offset, offset + node.nodeSize, {
                    class: "is-current",
                  }),
                );
            });
            return DecorationSet.create(state.doc, decorations);
          },
        },
        view(view) {
          // Re-centre only after keys: a mouse selection must not jump under the pointer.
          let keyboard = false;
          const onKey = () => (keyboard = true);
          const onMouse = () => (keyboard = false);
          view.dom.addEventListener("keydown", onKey);
          view.dom.addEventListener("mousedown", onMouse);
          return {
            update(view, prev) {
              if (!keyboard || !writingModes(view.state).typewriter) return;
              if (
                prev.selection.eq(view.state.selection) &&
                prev.doc.eq(view.state.doc)
              )
                return;
              // shortcut: the scroller is App's <main>; look up the nearest scrollable parent if the layout changes
              const scroller = view.dom.closest("main");
              if (scroller === null) return;
              const caret = view.coordsAtPos(view.state.selection.head);
              scroller.scrollTop = centeredScrollTop(
                scroller.scrollTop,
                (caret.top + caret.bottom) / 2,
                scroller.getBoundingClientRect(),
              );
            },
            destroy() {
              view.dom.removeEventListener("keydown", onKey);
              view.dom.removeEventListener("mousedown", onMouse);
            },
          };
        },
      }),
    ];
  },
});
