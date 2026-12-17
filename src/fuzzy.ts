function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Fewest breaks between matched characters, or null if `query` isn't a subsequence of `text`. */
function breaks(query: string, text: string): number | null {
  let best: number | null = null;
  // Every start of the first character, so "um" finds the contiguous "um" in "capitulos/um".
  for (let start = text.indexOf(query[0]); start !== -1;) {
    let at = start;
    let count = 0;
    for (const ch of query.slice(1)) {
      const next = text.indexOf(ch, at + 1);
      if (next === -1) return best;
      if (next !== at + 1) count++;
      at = next;
    }
    if (best === null || count < best) best = count;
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
  const inName = breaks(q, normalize(name));
  if (inName !== null) return inName;
  const inPath = breaks(q, normalize(path));
  return inPath === null ? null : 1000 + inPath;
}
