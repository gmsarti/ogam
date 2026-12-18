import { useSyncExternalStore } from "react";
import { readSettings, writeSettings } from "./documents";

export const THEMES = ["dark", "light", "system"] as const;
export const FONTS = ["serif", "sans", "mono"] as const;
export const TEXT_SIZES = [13, 15, 17, 19, 21] as const;

// A type, not an interface, so it passes as the plain JSON object the backend stores.
export type Settings = {
  autosave: boolean;
  spellcheck: boolean;
  focus: boolean;
  typewriter: boolean;
  typography: boolean;
  /** Words per day; 0 is no goal. */
  dailyGoal: number;
  theme: (typeof THEMES)[number];
  font: (typeof FONTS)[number];
  /** Editor text, in px. */
  textSize: (typeof TEXT_SIZES)[number];
};

export const DEFAULT_SETTINGS: Settings = {
  autosave: true,
  spellcheck: true,
  focus: false,
  typewriter: false,
  typography: true,
  dailyGoal: 0,
  theme: "dark",
  font: "sans",
  textSize: 15,
};

const isBoolean = (v: unknown) => typeof v === "boolean";
const oneOf = (list: readonly unknown[]) => (v: unknown) => list.includes(v);
const VALID: Record<keyof Settings, (v: unknown) => boolean> = {
  autosave: isBoolean,
  spellcheck: isBoolean,
  focus: isBoolean,
  typewriter: isBoolean,
  typography: isBoolean,
  dailyGoal: (v) => Number.isSafeInteger(v) && (v as number) >= 0,
  theme: oneOf(THEMES),
  font: oneOf(FONTS),
  textSize: oneOf(TEXT_SIZES),
};

/** Keeps the valid values (the file can be edited by hand); unknown keys are dropped. */
export function sanitize(saved: Record<string, unknown>): Settings {
  const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const [key, valid] of Object.entries(VALID))
    if (valid(saved[key])) settings[key] = saved[key];
  return settings as Settings;
}

// Where 2.5–2.19 kept the preferences before the settings file.
const OLD_PREFS = "ogam.prefs.";

function fromLocalStorage(): Settings {
  const saved: Record<string, unknown> = {};
  for (const key of Object.keys(VALID)) {
    const value = localStorage.getItem(OLD_PREFS + key);
    if (value === null) continue;
    saved[key] =
      value === "true" ? true : value === "false" ? false : Number(value);
  }
  return sanitize(saved);
}

let current = DEFAULT_SETTINGS;
const listeners = new Set<() => void>();
// One write at a time: they share the backend's temporary file.
let saving = Promise.resolve();

function save() {
  const settings = current;
  saving = saving
    .then(() => writeSettings(settings))
    // Logged only: a lost preference is not worth interrupting the writing.
    .catch((err: unknown) => console.error("settings not saved", err));
}

const SERIF = 'ui-serif, "New York", Georgia, serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace';
const darkScheme =
  typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

/** Theme on <html> (index.css swaps the tokens) and the editor's font and size. */
function applyAppearance() {
  const { theme, font, textSize } = current;
  const root = document.documentElement;
  root.dataset.theme =
    theme === "system"
      ? darkScheme?.matches === false
        ? "light"
        : "dark"
      : theme;
  root.style.setProperty(
    "--editor-font",
    font === "serif" ? SERIF : font === "mono" ? MONO : "var(--font-sans)",
  );
  root.style.setProperty("--editor-size", `${textSize}px`);
}
// "Sistema" follows the OS while the app is open.
darkScheme?.addEventListener("change", applyAppearance);

/** Reads the settings file, or builds it from the old localStorage preferences on first start. */
export async function loadSettings(): Promise<void> {
  let saved: Record<string, unknown> | null = null;
  try {
    saved = await readSettings();
  } catch (err) {
    console.error("settings not read", err);
  }
  current = saved === null ? fromLocalStorage() : sanitize(saved);
  applyAppearance();
  if (saved === null) save();
  for (const listener of listeners) listener();
}

export function settings(): Settings {
  return current;
}

/** Applies and saves a change at once. */
export function updateSettings(change: Partial<Settings>) {
  current = { ...current, ...change };
  applyAppearance();
  save();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, settings);
}
