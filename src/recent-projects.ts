import type { SectionKind } from "./documents";

export interface RecentProject {
  root: string;
  kinds: SectionKind[];
  /** ISO time it was last opened. */
  opened: string;
}

// shortcut: localStorage in the app's webview data, move to the app config dir with Configurações (2.22)
const KEY = "ogam.recentProjects";
const LIMIT = 12;

/** Most recent first; a corrupt entry yields an empty list, never a crash. */
export function recentProjects(): RecentProject[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (p): p is RecentProject =>
        typeof p === "object" &&
        p !== null &&
        typeof (p as RecentProject).root === "string" &&
        Array.isArray((p as RecentProject).kinds) &&
        typeof (p as RecentProject).opened === "string",
    );
  } catch {
    return [];
  }
}

function save(list: RecentProject[]) {
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, LIMIT)));
}

export function rememberProject(root: string, kinds: SectionKind[]) {
  save([
    { root, kinds: [...new Set(kinds)], opened: new Date().toISOString() },
    ...recentProjects().filter((p) => p.root !== root),
  ]);
}

export function forgetProject(root: string) {
  save(recentProjects().filter((p) => p.root !== root));
}
