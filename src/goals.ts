import type { Editor } from "@tiptap/react";
import { Fragment, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { useEffect, useState } from "react";

// shortcut: kept in localStorage, moves to the settings file with 2.22
const DAILY_GOAL = "ogam.prefs.dailyGoal";
const TODAY = "ogam.goals.today";
const META = /^meta:[ \t]*(\d+)[ \t]*$/m;

/** The whole document's text, as the status bar shows it. */
export function documentText(doc: ProseMirrorNode): string {
  return doc.textBetween(0, doc.content.size, "\n");
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** The first block, when it is the YAML frontmatter (see markdown-editor.ts). */
function frontmatter(doc: ProseMirrorNode): ProseMirrorNode | null {
  const first = doc.firstChild;
  return first?.type.name === "codeBlock" &&
    first.attrs.language === "yaml-frontmatter"
    ? first
    : null;
}

/** The `meta:` of the frontmatter, in words; null when there is none. */
export function documentGoal(doc: ProseMirrorNode): number | null {
  const match = META.exec(frontmatter(doc)?.textContent ?? "");
  const goal = Number(match?.[1] ?? 0);
  return goal > 0 ? goal : null;
}

/** Sets (or, with 0, removes) the `meta:` line, leaving the other frontmatter lines as they are. */
export function setDocumentGoal(state: EditorState, goal: number): Transaction {
  const { schema, tr } = state;
  const block = frontmatter(state.doc);
  const lines =
    block === null || block.textContent === ""
      ? []
      : block.textContent.split("\n");
  const at = lines.findIndex((line) => /^meta:/.test(line));
  const line = `meta: ${goal}`;
  if (goal <= 0) {
    if (at >= 0) lines.splice(at, 1);
  } else if (at >= 0) lines[at] = line;
  else lines.push(line);
  const text = lines.join("\n");
  if (block === null) {
    if (text === "") return tr;
    const created = schema.nodes.codeBlock.create(
      { language: "yaml-frontmatter" },
      schema.text(text),
    );
    return tr.insert(0, created);
  }
  // Removing the only line removes the block, so the file gets no empty `---` pair.
  if (text === "") return tr.delete(0, block.nodeSize);
  return tr.replaceWith(
    1,
    1 + block.content.size,
    Fragment.from(schema.text(text)),
  );
}

export function dailyGoal(): number {
  return Number(localStorage.getItem(DAILY_GOAL)) || 0;
}

export function setDailyGoal(goal: number) {
  if (goal > 0) localStorage.setItem(DAILY_GOAL, String(goal));
  else localStorage.removeItem(DAILY_GOAL);
}

function localDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Net words written today across all documents. */
export function wordsToday(now = new Date()): number {
  try {
    const saved = JSON.parse(localStorage.getItem(TODAY) ?? "null") as {
      date?: unknown;
      words?: unknown;
    } | null;
    return saved?.date === localDate(now) && typeof saved.words === "number"
      ? saved.words
      : 0;
  } catch {
    return 0;
  }
}

/** Adds the change in words of one edit; never below 0, and starts over on a new day. */
export function addWordsToday(delta: number, now = new Date()): number {
  const words = Math.max(0, wordsToday(now) + delta);
  localStorage.setItem(TODAY, JSON.stringify({ date: localDate(now), words }));
  return words;
}

/** Counts each edit's words; opening a file sets content without an update, so it adds nothing. */
export function useWordsToday(editor: Editor): number {
  const [words, setWords] = useState(() => wordsToday());
  useEffect(() => {
    const onUpdate = ({ transaction }: { transaction: Transaction }) => {
      const delta =
        countWords(documentText(transaction.doc)) -
        countWords(documentText(transaction.before));
      setWords(delta === 0 ? wordsToday() : addWordsToday(delta));
    };
    editor.on("update", onUpdate);
    return () => {
      editor.off("update", onUpdate);
    };
  }, [editor]);
  return words;
}
