/**
 * A line excerpt from the backend (search, backlinks) as readers see it, without the Markdown.
 * shortcut: a link cut in half by the excerpt's length can leave part of its syntax, strip more if that shows up
 */
export function plainSnippet(text: string): string {
  return (
    text
      // Block markers at the start of the line: "# ", "> ", "- [ ] ", "1. ".
      .replace(/^(#{1,6}\s+|>\s?|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+)/, "")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[\[([^[\]|]+)\|([^[\]]*)\]\]/g, "$2")
      // Leftovers at the cut edges ("[[Hel", "](url) e") and inline marks.
      .replace(/^[^(\s]*\]\([^)]*\)/, "")
      .replace(/\[\[|\]\]|\*\*|__|~~|`|\*/g, "")
  );
}
