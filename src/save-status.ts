export interface SaveState {
  /** The document has a path on disk. */
  titled: boolean;
  dirty: boolean;
  saving: boolean;
  /** The last write failed. */
  failed: boolean;
  autosave: boolean;
}

/** What the status bar says about saving; null when there is no document. `alert` asks for attention. */
export function saveStatus(state: SaveState): {
  text: string;
  alert: boolean;
} | null {
  if (state.saving) return { text: "Salvando…", alert: false };
  // An empty untitled document is no document; a written one gets a calm "Salvar como…".
  if (!state.titled)
    return state.dirty ? { text: "Ainda não salvo", alert: false } : null;
  if (!state.dirty) return { text: "Salvo", alert: false };
  // Autosave writes it in a moment: calm, unless it is failing.
  if (state.autosave && !state.failed) return { text: "Editado", alert: false };
  return { text: "Não salvo", alert: true };
}
