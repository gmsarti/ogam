import type { FileTags, ProjectEntry } from "./documents";

export interface Tag {
  /** As first seen in the project. */
  name: string;
  /** Lowercase: tags match ignoring case. */
  key: string;
  files: string[];
}

/** Every tag of the project with its files, sorted by name. */
export function tagList(files: FileTags[]): Tag[] {
  const byKey = new Map<string, Tag>();
  for (const file of files) {
    for (const name of file.tags) {
      const key = name.toLowerCase();
      const tag = byKey.get(key) ?? { name, key, files: [] };
      tag.files.push(file.path);
      byKey.set(key, tag);
    }
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The tree with only the given files, and the folders that contain some. */
export function filterTree(
  entries: ProjectEntry[],
  keep: string[],
): ProjectEntry[] {
  return entries.flatMap((entry): ProjectEntry[] => {
    if (entry.kind === "image") return [];
    if (entry.kind === "file") return keep.includes(entry.path) ? [entry] : [];
    const children = filterTree(entry.children, keep);
    return children.length > 0 ? [{ ...entry, children }] : [];
  });
}
