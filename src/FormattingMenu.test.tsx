import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Editor, EditorContent } from "@tiptap/react";
import { afterEach, expect, test } from "vitest";
import { FormattingMenu } from "./FormattingMenu";
import { editorExtensions, toMarkdownFile } from "./markdown-editor";

afterEach(() => {
  cleanup();
  // Destroy editors so ProseMirror's DOM observer doesn't fire after jsdom teardown.
  for (const e of editors.splice(0)) e.destroy();
});
const editors: Editor[] = [];

function renderWithSelection(markdown: string): Editor {
  const editor = new Editor({
    extensions: editorExtensions,
    content: markdown,
    contentType: "markdown",
  });
  editors.push(editor);
  render(
    <>
      <EditorContent editor={editor} />
      <FormattingMenu editor={editor} />
    </>,
  );
  act(() => {
    editor.commands.focus();
    editor.commands.setTextSelection({ from: 1, to: 6 });
  });
  return editor;
}

test("bold button formats the selection as Markdown", async () => {
  const editor = renderWithSelection("texto simples");
  await userEvent.click(await screen.findByRole("button", { name: "Negrito" }));
  expect(toMarkdownFile(editor)).toBe("**texto** simples\n");
});

test("block style select turns the paragraph into a heading", async () => {
  const editor = renderWithSelection("texto simples");
  await userEvent.selectOptions(
    await screen.findByRole("combobox", { name: "Estilo do bloco" }),
    "2",
  );
  expect(toMarkdownFile(editor)).toBe("## texto simples\n");
});

test("link input applies the URL to the selection", async () => {
  const editor = renderWithSelection("texto simples");
  await userEvent.click(await screen.findByRole("button", { name: "Link" }));
  await userEvent.type(
    screen.getByRole("textbox", { name: "URL do link" }),
    "https://ogam.dev{Enter}",
  );
  expect(toMarkdownFile(editor)).toBe("[texto](https://ogam.dev) simples\n");
});

test("buttons are icons whose tooltip names the shortcut", async () => {
  renderWithSelection("texto simples");
  const bold = await screen.findByRole("button", { name: "Negrito" });
  expect(bold.title).toBe("Negrito (⌘B)");
  expect(bold.textContent).toBe("");
});
