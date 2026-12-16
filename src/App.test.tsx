import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import * as documents from "./documents";
import { openUrl } from "@tauri-apps/plugin-opener";
import { fireEvent } from "@testing-library/react";

vi.mock("./documents", () => ({
  pickMarkdownFile: vi.fn(),
  pickSavePath: vi.fn(),
  readMarkdown: vi.fn(),
  writeMarkdown: vi.fn(),
}));
vi.mock("@tauri-apps/plugin-dialog", () => ({
  ask: vi.fn(),
  message: vi.fn(),
}));
vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl: vi.fn() }));
vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    onCloseRequested: () => Promise.resolve(() => {}),
  }),
}));

const docs = vi.mocked(documents);

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

test("opens a Markdown file and saves it back unchanged", async () => {
  const user = userEvent.setup();
  docs.pickMarkdownFile.mockResolvedValue("/notes/capitulo.md");
  docs.readMarkdown.mockResolvedValue("# Capítulo\n\nTexto **forte**.\n");
  render(<App />);

  await user.click(screen.getByRole("button", { name: "Abrir" }));
  expect(await screen.findByRole("heading", { name: "Capítulo" })).toBeTruthy();
  expect(screen.getByText("capitulo.md")).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() =>
    expect(docs.writeMarkdown).toHaveBeenCalledWith(
      "/notes/capitulo.md",
      "# Capítulo\n\nTexto **forte**.\n",
    ),
  );
  expect(docs.pickSavePath).not.toHaveBeenCalled();
});

test("Cmd+S on a new document asks where to save", async () => {
  const user = userEvent.setup();
  docs.pickSavePath.mockResolvedValue("/notes/novo.md");
  render(<App />);

  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() =>
    expect(docs.writeMarkdown).toHaveBeenCalledWith("/notes/novo.md", "\n"),
  );
  expect(screen.getByText("novo.md")).toBeTruthy();
});

test("cancelling the save dialog writes nothing", async () => {
  const user = userEvent.setup();
  docs.pickSavePath.mockResolvedValue(null);
  render(<App />);

  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() => expect(docs.pickSavePath).toHaveBeenCalled());
  expect(docs.writeMarkdown).not.toHaveBeenCalled();
});

test("New clears the document and forgets the file path", async () => {
  const user = userEvent.setup();
  docs.pickMarkdownFile.mockResolvedValue("/notes/capitulo.md");
  docs.readMarkdown.mockResolvedValue("# Capítulo\n");
  docs.pickSavePath.mockResolvedValue(null);
  render(<App />);

  await user.click(screen.getByRole("button", { name: "Abrir" }));
  await screen.findByRole("heading", { name: "Capítulo" });
  await user.keyboard("{Meta>}n{/Meta}");

  await waitFor(() => expect(screen.getByText("Sem título")).toBeTruthy());
  expect(screen.queryByRole("heading", { name: "Capítulo" })).toBeNull();
  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() => expect(docs.pickSavePath).toHaveBeenCalled());
});

test("opening a file with frontmatter saves it back intact", async () => {
  const user = userEvent.setup();
  const file = "---\ntitle: Capítulo\n---\n\nTexto.\n";
  docs.pickMarkdownFile.mockResolvedValue("/notes/capitulo.md");
  docs.readMarkdown.mockResolvedValue(file);
  render(<App />);

  await user.click(screen.getByRole("button", { name: "Abrir" }));
  await screen.findByText("title: Capítulo");
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() =>
    expect(docs.writeMarkdown).toHaveBeenCalledWith("/notes/capitulo.md", file),
  );
});

test("Cmd+click on a link opens it in the browser without revealing it", async () => {
  const user = userEvent.setup();
  docs.pickMarkdownFile.mockResolvedValue("/notes/links.md");
  docs.readMarkdown.mockResolvedValue("Veja [url](www.asd.com) fim\n");
  render(<App />);

  await user.click(screen.getByRole("button", { name: "Abrir" }));
  const link = await screen.findByRole("link", { name: "url" });
  fireEvent.mouseDown(link, { metaKey: true });

  await waitFor(() =>
    expect(openUrl).toHaveBeenCalledWith("https://www.asd.com"),
  );
  expect(screen.getByRole("link", { name: "url" })).toBeTruthy();
});

test("plain click on a link does not open it", async () => {
  const user = userEvent.setup();
  docs.pickMarkdownFile.mockResolvedValue("/notes/links.md");
  docs.readMarkdown.mockResolvedValue("Veja [url](www.asd.com) fim\n");
  render(<App />);

  await user.click(screen.getByRole("button", { name: "Abrir" }));
  fireEvent.mouseDown(await screen.findByRole("link", { name: "url" }));
  expect(openUrl).not.toHaveBeenCalled();
});
