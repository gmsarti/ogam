/** An open document; `path` is null while it is untitled. A file is open in one tab at most. */
export interface Tab {
  id: number;
  path: string | null;
}

export interface SavedTabs {
  paths: string[];
  active: string | null;
}

// Per project root: the titled tabs at quit, reopened with the project.
const TABS = "ogam.tabs:";

export function savedTabs(root: string): SavedTabs {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(TABS + root) ?? "");
    if (
      typeof saved === "object" &&
      saved !== null &&
      "paths" in saved &&
      Array.isArray(saved.paths)
    ) {
      const paths = saved.paths.filter(
        (p): p is string => typeof p === "string",
      );
      const active =
        "active" in saved && typeof saved.active === "string"
          ? saved.active
          : null;
      return { paths, active };
    }
  } catch {
    // Missing or corrupted: no tabs to reopen.
  }
  return { paths: [], active: null };
}

export function saveTabs(root: string, tabs: Tab[], active: string | null) {
  const paths = tabs.flatMap((t) => (t.path === null ? [] : [t.path]));
  localStorage.setItem(TABS + root, JSON.stringify({ paths, active }));
}

/** The tab `step` places from the active one, wrapping around. */
export function stepTab(
  tabs: Tab[],
  active: number | null,
  step: number,
): Tab | undefined {
  if (tabs.length === 0) return undefined;
  const at = Math.max(
    0,
    tabs.findIndex((t) => t.id === active),
  );
  return tabs[(at + step + tabs.length * Math.abs(step)) % tabs.length];
}

// Drag types, so the editor never takes a dragged file or tab for text to insert.
export const FILE_DRAG = "application/x-ogam-file";
export const TAB_DRAG = "application/x-ogam-tab";

/** Moves tab `id` so it lands before the tab now at `index` (`tabs.length` for the end). */
export function moveTab(tabs: Tab[], id: number, index: number): Tab[] {
  const from = tabs.findIndex((t) => t.id === id);
  if (from < 0) return tabs;
  const rest = tabs.filter((t) => t.id !== id);
  const at = from < index ? index - 1 : index;
  return [...rest.slice(0, at), tabs[from], ...rest.slice(at)];
}

/** Shifts `delta` (a fraction of the row) from pane `i + 1` to pane `i`; neither gets under `min`. */
export function resizePanes(
  sizes: number[],
  i: number,
  delta: number,
  min = 0.15,
): number[] {
  const pair = sizes[i] + sizes[i + 1];
  const left = Math.min(Math.max(sizes[i] + delta, min), pair - min);
  return sizes.map((s, j) => (j === i ? left : j === i + 1 ? pair - left : s));
}
