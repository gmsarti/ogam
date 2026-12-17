import type { ProjectEntry } from "./documents";

/**
 * Sorts a folder's entries by a Livro section's manual order. `prefix` is the
 * folder's path relative to the section ("" or "parte/"). Unlisted entries
 * keep their usual order (folders first, alphabetical), after the listed ones.
 */
export function sortByOrder(
  entries: ProjectEntry[],
  prefix: string,
  order: string[],
): ProjectEntry[] {
  const rank = (entry: ProjectEntry) => {
    const index = order.indexOf(prefix + entry.name);
    return index === -1 ? order.length : index;
  };
  return [...entries].sort((a, b) => rank(a) - rank(b));
}

/**
 * The new manual order after placing `item` before or after `target`.
 * `siblings` are the items of their folder as shown, relative to the section.
 */
export function reorder(
  order: string[],
  siblings: string[],
  item: string,
  target: string,
  place: "before" | "after",
): string[] {
  const list = siblings.filter((sibling) => sibling !== item);
  list.splice(list.indexOf(target) + (place === "after" ? 1 : 0), 0, item);
  return [...order.filter((entry) => !siblings.includes(entry)), ...list];
}
