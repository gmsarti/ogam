import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import * as documents from "./documents";
import { ask, message } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import { fireEvent } from "@testing-library/react";

vi.mock("./documents", () => ({
  addSection: vi.fn(),
  createDailyNote: vi.fn(),
  listProject: vi.fn(),
  readSections: vi.fn(),
  removeSection: vi.fn(),
  pickFolder: vi.fn(),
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

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  docs.readSections.mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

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

const projectTree: documents.ProjectEntry[] = [
  {
    kind: "folder",
    name: "capitulos",
    path: "/livro/capitulos",
    children: [{ kind: "file", name: "um.md", path: "/livro/capitulos/um.md" }],
  },
  { kind: "file", name: "ideias.md", path: "/livro/ideias.md" },
];

test("opening a folder lists it and opens files from the sidebar", async () => {
  const user = userEvent.setup();
  docs.pickFolder.mockResolvedValue("/livro");
  docs.listProject.mockResolvedValue(projectTree);
  docs.readMarkdown.mockResolvedValue("# Um\n");
  render(<App />);

  await user.keyboard("{Meta>}{Shift>}o{/Shift}{/Meta}");
  const sidebar = await screen.findByRole("navigation", { name: "Projeto" });
  expect(within(sidebar).getByText("livro")).toBeTruthy();
  expect(localStorage.getItem("ogam.lastProject")).toBe("/livro");

  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  expect(await screen.findByRole("heading", { name: "Um" })).toBeTruthy();
  expect(docs.readMarkdown).toHaveBeenCalledWith("/livro/capitulos/um.md");
  expect(
    within(sidebar)
      .getByRole("button", { name: "um" })
      .getAttribute("aria-current"),
  ).toBe("page");

  await user.keyboard("{Meta>}\\{/Meta}");
  expect(screen.queryByRole("navigation", { name: "Projeto" })).toBeNull();
});

test("switching files from the sidebar keeps unsaved edits when declined", async () => {
  const user = userEvent.setup();
  docs.pickFolder.mockResolvedValue("/livro");
  docs.listProject.mockResolvedValue(projectTree);
  vi.mocked(ask).mockResolvedValue(false);
  render(<App />);

  await user.click(screen.getByRole("button", { name: "Abrir pasta" }));
  await user.click(screen.getByRole("textbox", { name: "Editor" }));
  await user.keyboard("rascunho");
  await user.click(await screen.findByRole("button", { name: "ideias" }));

  expect(ask).toHaveBeenCalled();
  expect(docs.readMarkdown).not.toHaveBeenCalled();
});

test("reopens the last project on start; a missing one is reported and forgotten", async () => {
  localStorage.setItem("ogam.lastProject", "/livro");
  docs.listProject.mockResolvedValue(projectTree);
  const { unmount } = render(<App />);
  expect(
    await screen.findByRole("navigation", { name: "Projeto" }),
  ).toBeTruthy();
  unmount();

  docs.listProject.mockRejectedValue("Arquivo não encontrado.");
  render(<App />);
  await waitFor(() =>
    expect(localStorage.getItem("ogam.lastProject")).toBeNull(),
  );
  await waitFor(() =>
    expect(message).toHaveBeenCalledWith(
      "Não foi possível reabrir o projeto /livro: Arquivo não encontrado.",
      expect.anything(),
    ),
  );
});

test("saving a new file inside a project suggests the project folder and refreshes the tree", async () => {
  const user = userEvent.setup();
  docs.pickFolder.mockResolvedValue("/livro");
  docs.listProject.mockResolvedValue(projectTree);
  docs.pickSavePath.mockResolvedValue("/livro/nova.md");
  render(<App />);

  await user.click(screen.getByRole("button", { name: "Abrir pasta" }));
  await screen.findByRole("navigation", { name: "Projeto" });
  await user.keyboard("{Meta>}s{/Meta}");

  await waitFor(() => expect(docs.listProject).toHaveBeenCalledTimes(2));
  expect(docs.pickSavePath).toHaveBeenCalledWith("/livro");
});

test("adding a section registers it and tags its folder", async () => {
  const user = userEvent.setup();
  docs.pickFolder.mockResolvedValue("/livro");
  docs.listProject.mockResolvedValue(projectTree);
  render(<App />);

  await user.click(screen.getByRole("button", { name: "Abrir pasta" }));
  const sidebar = await screen.findByRole("navigation", { name: "Projeto" });
  await user.click(within(sidebar).getByText("Adicionar seção"));
  await user.selectOptions(
    within(sidebar).getByRole("combobox", { name: "Tipo da seção" }),
    "Livro",
  );
  await user.type(
    within(sidebar).getByRole("textbox", { name: "Pasta da seção" }),
    "capitulos",
  );
  docs.readSections.mockResolvedValue([{ folder: "capitulos", kind: "livro" }]);
  await user.click(within(sidebar).getByRole("button", { name: "Adicionar" }));

  expect(docs.addSection).toHaveBeenCalledWith("/livro", {
    folder: "capitulos",
    kind: "livro",
  });
  expect(
    await within(sidebar).findByText("Livro", { selector: "span" }),
  ).toBeTruthy();

  docs.readSections.mockResolvedValue([]);
  await user.click(
    within(sidebar).getByRole("button", { name: "Remover seção capitulos" }),
  );
  expect(docs.removeSection).toHaveBeenCalledWith("/livro", "capitulos");
  await waitFor(() =>
    expect(
      within(sidebar).queryByText("Livro", { selector: "span" }),
    ).toBeNull(),
  );
});

test("Cmd+Shift+D opens today's entry in the first Diário section", async () => {
  const user = userEvent.setup();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 5, 23, 30));
  localStorage.setItem("ogam.lastProject", "/rpg");
  docs.readSections.mockResolvedValue([
    { folder: "mundo", kind: "verbete" },
    { folder: "sessoes", kind: "diario" },
  ]);
  docs.listProject.mockResolvedValue([
    { kind: "folder", name: "sessoes", path: "/rpg/sessoes", children: [] },
  ]);
  docs.createDailyNote.mockResolvedValue("/rpg/sessoes/2026-12-05.md");
  docs.readMarkdown.mockResolvedValue("# 2026-12-05\n");
  render(<App />);

  await screen.findByRole("button", { name: "Entrada de hoje em sessoes" });
  await user.keyboard("{Meta>}{Shift>}d{/Shift}{/Meta}");

  expect(
    await screen.findByRole("heading", { name: "2026-12-05" }),
  ).toBeTruthy();
  expect(docs.createDailyNote).toHaveBeenCalledWith(
    "/rpg",
    "sessoes",
    "2026-12-05",
  );
});
