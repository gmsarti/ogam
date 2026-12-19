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
