import { Editor } from "@tiptap/react";
import { afterEach, expect, test } from "vitest";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";

const document = `# Título

## Subtítulo

### Seção

Texto com **negrito**, *itálico*, ~~riscado~~, \`código\` e [link](https://example.com).

- item um
- item dois
  - aninhado

1. primeiro
2. segundo

> citação
> continua

\`\`\`ts
const x = 1;
\`\`\`

---

Linha final.
`;

// Destroy editors so ProseMirror's DOM observer doesn't fire after jsdom teardown.
const editors: Editor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.destroy();
});

function load(markdown: string): Editor {
  const editor = new Editor({
    extensions: editorExtensions,
    content: fromMarkdownFile(markdown),
    contentType: "markdown",
  });
  editors.push(editor);
  return editor;
}

test("supported Markdown survives a load/save round trip unchanged", () => {
  expect(toMarkdownFile(load(document))).toBe(document);
});

test("saved file always ends with exactly one newline", () => {
  expect(toMarkdownFile(load("texto"))).toBe("texto\n");
});

test("trailing empty paragraph after a final heading is not saved", () => {
  expect(toMarkdownFile(load("texto\n\n## Fim\n"))).toBe("texto\n\n## Fim\n");
});

test("YAML frontmatter survives a round trip unchanged", () => {
  const withFrontmatter = `---
title: Capítulo 1
tags: [ficção, rascunho]
---

${document}`;
  expect(toMarkdownFile(load(withFrontmatter))).toBe(withFrontmatter);
});

test("frontmatter is shown as an editable YAML block", () => {
  const editor = load("---\ntitle: x\n---\n\n# T\n");
  const first = editor.state.doc.firstChild;
  expect(first?.type.name).toBe("codeBlock");
  expect(first?.attrs.language).toBe("yaml-frontmatter");
  expect(first?.textContent).toBe("title: x");
});

test("frontmatter without a body or with empty YAML is kept", () => {
  expect(toMarkdownFile(load("---\ntitle: x\n---\n"))).toBe(
    "---\ntitle: x\n---\n",
  );
  expect(toMarkdownFile(load("---\n---\n\ntexto\n"))).toBe(
    "---\n---\n\ntexto\n",
  );
});

test("a horizontal rule that is not frontmatter stays a rule", () => {
  expect(toMarkdownFile(load("texto\n\n---\n\nfim\n"))).toBe(
    "texto\n\n---\n\nfim\n",
  );
});

test("bare URLs stay bare on save", () => {
  const markdown =
    "Veja https://example.com e www.ogam.dev, mas [este link](https://b.com) mantém o texto.\n";
  expect(toMarkdownFile(load(markdown))).toBe(markdown);
});

test("self-links inside fenced code are left alone", () => {
  const markdown = "```md\n[https://a.com](https://a.com)\n```\n";
  expect(toMarkdownFile(load(markdown))).toBe(markdown);
});

function typeChar(editor: Editor, char: string) {
  const { view } = editor;
  const { from, to } = view.state.selection;
  const handled = view.someProp("handleTextInput", (handler) =>
    handler(view, from, to, char, () =>
      view.state.tr.insertText(char, from, to),
    ),
  );
  if (handled !== true) view.dispatch(view.state.tr.insertText(char, from, to));
}

test("typing [text](url) becomes a link that shows only the text", () => {
  const editor = load("");
  for (const char of "Veja [url](www.asd.com)") typeChar(editor, char);
  expect(editor.getText()).toBe("Veja url");
  expect(toMarkdownFile(editor)).toBe("Veja [url](www.asd.com)\n");
});
