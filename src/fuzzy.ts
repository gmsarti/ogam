import type { ProjectEntry } from "./documents";

function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Start of each matched character with the fewest breaks between them, or null if `query` isn't a subsequence of `text`. */
function bestMatch(
  query: string,
  text: string,
): { breaks: number; at: number[] } | null {
  let best: { breaks: number; at: number[] } | null = null;
  // Every start of the first character, so "um" finds the contiguous "um" in "capitulos/um".
  for (let start = text.indexOf(query[0]); start !== -1;) {
    const at = [start];
    let count = 0;
    for (const ch of query.slice(1)) {
      const last = at[at.length - 1];
      const next = text.indexOf(ch, last + 1);
      if (next === -1) return best;
      if (next !== last + 1) count++;
      at.push(next);
    }
    if (best === null || count < best.breaks) best = { breaks: count, at };
    start = text.indexOf(query[0], start + 1);
  }
  return best;
}

/**
 * Case- and accent-insensitive subsequence match; lower scores rank first.
 * Matches inside `name` beat matches that need the rest of `path`.
 */
export function fuzzyScore(
  query: string,
  name: string,
  path: string,
): number | null {
  const q = normalize(query).replace(/\s+/g, "");
  if (q === "") return 0;
  const inName = bestMatch(q, normalize(name));
  if (inName !== null) return inName.breaks;
  const inPath = bestMatch(q, normalize(path));
  return inPath === null ? null : 1000 + inPath.breaks;
}

/** Indexes (in `[...text]`) of the characters of `text` that `query` matched. */
export function matchedChars(query: string, text: string): Set<number> {
  const q = normalize(query).replace(/\s+/g, "");
  if (q === "") return new Set();
  // Each character normalizes on its own, so positions map back to it.
  let flat = "";
  const owner: number[] = [];
  [...text].forEach((ch, i) => {
    const n = normalize(ch);
    flat += n;
    for (let k = 0; k < n.length; k++) owner.push(i);
  });
  return new Set(bestMatch(q, flat)?.at.map((pos) => owner[pos]) ?? []);
}

export interface FileItem {
  kind: "file" | "image";
  path: string;
  name: string;
  folder: string;
}

export function files(entries: ProjectEntry[], root: string): FileItem[] {
  return entries.flatMap((entry) => {
    if (entry.kind === "folder") return files(entry.children, root);
    const relative = entry.path.slice(root.length + 1);
    const folder = relative.split(/[\\/]/).slice(0, -1).join("/");
    return [
      {
        kind: entry.kind,
        path: entry.path,
        name: entry.name.replace(/\.md$/i, ""),
        folder,
      },
    ];
  });
}

/** Stable sort by score, dropping non-matches. */
export function ranked<T>(items: T[], score: (item: T) => number | null): T[] {
  return items
    .map((item) => ({ item, score: score(item) }))
    .filter((s): s is { item: T; score: number } => s.score !== null)
    .sort((a, b) => a.score - b.score)
    .map((s) => s.item);
}
