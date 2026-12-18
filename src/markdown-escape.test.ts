import { Editor } from "@tiptap/react";
import { afterEach, expect, test } from "vitest";
import { escapeText } from "./markdown-escape";
import {
  editorExtensions,
  fromMarkdownFile,
  toMarkdownFile,
} from "./markdown-editor";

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

test.each([
  "a [b] c",
  "texto [ver nota] (p. 3)",
  "nome_arquivo e snake_case_x",
  "2 * 3 = 6 e a * b * c",
  "~5 km e texto ~ aprox",
  "a < b & c > d",
  "C:\\pasta\\x",
  "a`b",
  "[[Ideias]] e [[nome_x|outro]]",
  "**negrito**, *itálico* e foo*bar*",
  "\\*literal\\*",
  "[link](http://x.y)",
  "\\* não é lista",
  "\\- não é item",
  "1\\. não é lista",
  "\\# não é título",
  "\\> não é citação",
  "- [ ] tarefa\n- [x] feita",
  "| a | b |\n| --- | --- |\n| x_y | [z] |",
  "```\ncódigo_com [colchetes] e *asteriscos*\n```",
])("%j is saved unchanged", (markdown) => {
  expect(toMarkdownFile(load(`${markdown}\n`))).toBe(`${markdown}\n`);
});

test.each([
  "*não é itálico*",
  "_também não_",
  "[não é](link)",
  "[ref]: http://x",
  "# não é título",
  "- não é item",
  "1. não é lista",
  "> não é citação",
  "~~não riscado~~",
  "`não é código`",
  "a <b>não é tag</b>",
  "&amp; fica escrito",
  "\\* barra antes",
  "[ ] não é tarefa",
])("typed text %j reads back as the same literal text", (text) => {
  const editor = load("");
  editor.commands.setContent({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  });
  const saved = toMarkdownFile(editor);
  expect(load(saved).getText()).toBe(text);
});

test("only the escapes that are needed", () => {
  expect(escapeText("a [b] c", true)).toBe("a [b] c");
  expect(escapeText("a [b](c)", true)).toBe("a \\[b](c)");
  expect(escapeText("nome_x", true)).toBe("nome_x");
  expect(escapeText("*a*", true)).toBe("\\*a\\*");
  // At an unknown edge, "careful" escapes what "loose" leaves.
  expect(escapeText("~5", true)).toBe("~5");
  expect(escapeText("~5", false)).toBe("\\~5");
  expect(escapeText("# x", true)).toBe("\\# x");
  expect(escapeText("1. x", true)).toBe("1\\. x");
});
