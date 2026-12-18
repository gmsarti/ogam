import { Extension } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";

// shortcut: localStorage in the app's webview data, move to Configurações (2.22)
const KEY = "ogam.prefs.spellcheck";
const DEFAULT_LANG = "pt-BR";
const LANG =
  /^lang:[ \t]*["']?([A-Za-z]{2,3}(?:[-_][A-Za-z0-9]+)*)["']?[ \t]*$/m;

const spellcheckKey = new PluginKey<boolean>("spellcheck");

function spellcheckSaved(): boolean {
  return localStorage.getItem(KEY) !== "false";
}

/** The `lang:` of the YAML frontmatter (the first block, see markdown-editor.ts), else pt-BR. */
export function documentLang(doc: ProseMirrorNode): string {
  const first = doc.firstChild;
  if (first?.type.name !== "codeBlock") return DEFAULT_LANG;
  if (first.attrs.language !== "yaml-frontmatter") return DEFAULT_LANG;
  return LANG.exec(first.textContent)?.[1]?.replace("_", "-") ?? DEFAULT_LANG;
}

export function spellcheckOn(state: EditorState): boolean {
  return spellcheckKey.getState(state) ?? true;
}

/** Turns the checker on or off and remembers the choice. */
export function setSpellcheck(state: EditorState, on: boolean) {
  localStorage.setItem(KEY, String(on));
  return state.tr.setMeta(spellcheckKey, on).setMeta("addToHistory", false);
}

// The system checker (WKWebView) follows the editable's `spellcheck` and `lang`; code opts out in the schema.
export const Spellcheck = Extension.create({
  name: "spellcheck",
  addProseMirrorPlugins() {
    return [
      new Plugin<boolean>({
        key: spellcheckKey,
        state: {
          init: spellcheckSaved,
          apply: (tr, on) => {
            const meta: unknown = tr.getMeta(spellcheckKey);
            return typeof meta === "boolean" ? meta : on;
          },
        },
        props: {
          attributes: (state) => ({
            spellcheck: String(spellcheckOn(state)),
            lang: documentLang(state.doc),
          }),
        },
      }),
    ];
  },
});
