import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
  act,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import * as documents from "./documents";
import { ask, message } from "@tauri-apps/plugin-dialog";
import { setAppMenu, showMenu, type MenuEntry } from "./context-menu";
import { openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";
import { createEvent, fireEvent } from "@testing-library/react";
import type { Editor } from "@tiptap/react";
import { DEFAULT_SETTINGS, settings, updateSettings } from "./settings";

vi.mock("./documents", () => ({
  addComment: vi.fn(),
  addSection: vi.fn(),
  createDailyNote: vi.fn(),
  createFile: vi.fn(),
  createFolder: vi.fn(),
  createMarkdown: vi.fn(),
  deleteComment: vi.fn(),
  readComments: vi.fn(),
  setCommentResolved: vi.fn(),
  duplicateFile: vi.fn(),
  renameEntry: vi.fn(),
  moveEntry: vi.fn(),
  setOrder: vi.fn(),
  trashEntry: vi.fn(),
  listProject: vi.fn(),
  readSections: vi.fn(),
  readTags: vi.fn(),
  removeSection: vi.fn(),
  pickFolder: vi.fn(),
  pickMarkdownFile: vi.fn(),
  pickSavePath: vi.fn(),
  pickExportPath: vi.fn(),
  writeExport: vi.fn(),
  readMarkdown: vi.fn(),
  writeMarkdown: vi.fn(),
  searchProject: vi.fn(),
  replaceInProject: vi.fn(),
  readAsset: vi.fn(),
  readImage: vi.fn(),
  saveAsset: vi.fn(),
  backlinks: vi.fn(),
  readRecovery: vi.fn(() => Promise.resolve(null)),
  writeRecovery: vi.fn(() => Promise.resolve()),
  deleteRecovery: vi.fn(() => Promise.resolve()),
  watchPath: vi.fn(() => Promise.resolve()),
  onDiskChange: vi.fn(() => Promise.resolve(() => {})),
  snapshotVersion: vi.fn(() => Promise.resolve()),
  listVersions: vi.fn(),
  readVersion: vi.fn(),
  readSettings: vi.fn(() => Promise.resolve(null)),
  writeSettings: vi.fn(() => Promise.resolve()),
}));
vi.mock("@tauri-apps/plugin-dialog", () => ({
  ask: vi.fn(),
  message: vi.fn(),
}));
vi.mock("@tauri-apps/plugin-opener", () => ({
  openUrl: vi.fn(),
  revealItemInDir: vi.fn(),
}));
vi.mock("./context-menu", () => ({
  showMenu: vi.fn(),
  setAppMenu: vi.fn(() => Promise.resolve()),
}));
vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    onCloseRequested: () => Promise.resolve(() => {}),
  }),
}));

const docs = vi.mocked(documents);

beforeEach(() => {
  updateSettings(DEFAULT_SETTINGS);
  vi.clearAllMocks();
  localStorage.clear();
  docs.readSections.mockResolvedValue([]);
  docs.readTags.mockResolvedValue([]);
  docs.readComments.mockResolvedValue([]);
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

  await user.keyboard("{Meta>}o{/Meta}");
  expect(await screen.findByRole("heading", { name: "Capítulo" })).toBeTruthy();
  expect(screen.getByText("capitulo.md")).toBeTruthy();

  await user.keyboard("{Meta>}s{/Meta}");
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

  await user.keyboard("{Meta>}o{/Meta}");
  await screen.findByRole("heading", { name: "Capítulo" });
  await user.keyboard("{Meta>}n{/Meta}");

  await waitFor(() =>
    expect(screen.queryByRole("heading", { name: "Capítulo" })).toBeNull(),
  );
  // Empty and untitled: its tab, but no save status until something is typed.
  expect(screen.getByRole("tab", { name: "Sem título" })).toBeTruthy();
  expect(screen.queryByRole("status")).toBeNull();
  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() => expect(docs.pickSavePath).toHaveBeenCalled());
});

test("opening a file with frontmatter saves it back intact", async () => {
  const user = userEvent.setup();
  const file = "---\ntitle: Capítulo\n---\n\nTexto.\n";
  docs.pickMarkdownFile.mockResolvedValue("/notes/capitulo.md");
  docs.readMarkdown.mockResolvedValue(file);
  render(<App />);

  await user.keyboard("{Meta>}o{/Meta}");
  await screen.findByText("title: Capítulo");
  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() =>
    expect(docs.writeMarkdown).toHaveBeenCalledWith("/notes/capitulo.md", file),
  );
});

test("Cmd+click on a link opens it in the browser without revealing it", async () => {
  const user = userEvent.setup();
  docs.pickMarkdownFile.mockResolvedValue("/notes/links.md");
  docs.readMarkdown.mockResolvedValue("Veja [url](www.asd.com) fim\n");
  render(<App />);

  await user.keyboard("{Meta>}o{/Meta}");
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

  await user.keyboard("{Meta>}o{/Meta}");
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

  await user.keyboard("{Meta>}{Shift>}o{/Shift}{/Meta}");
  await screen.findByRole("navigation", { name: "Projeto" });
  await user.keyboard("{Meta>}n{/Meta}");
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

  await user.keyboard("{Meta>}{Shift>}o{/Shift}{/Meta}");
  await screen.findByRole("navigation", { name: "Projeto" });
  await user.keyboard("{Meta>}n{/Meta}");
  await user.keyboard("{Meta>}s{/Meta}");

  await waitFor(() => expect(docs.listProject).toHaveBeenCalledTimes(2));
  expect(docs.pickSavePath).toHaveBeenCalledWith("/livro");
});

test("adding a section registers it and tags its folder", async () => {
  const user = userEvent.setup();
  docs.pickFolder.mockResolvedValue("/livro");
  docs.listProject.mockResolvedValue(projectTree);
  render(<App />);

  await user.keyboard("{Meta>}{Shift>}o{/Shift}{/Meta}");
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
    within(sidebar).getByRole("button", { name: "Ações de capitulos" }),
  );
  act(() => chooseMenu("Remover seção (a pasta fica)"));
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

/** Runs the item at `path` (e.g. "Tornar seção", "Livro") of the last menu shown. */
function chooseMenu(...path: string[]) {
  const calls = vi.mocked(showMenu).mock.calls;
  let entries: MenuEntry[] = calls[calls.length - 1][0];
  for (const [i, text] of path.entries()) {
    const entry = entries.find((e) => e !== "separator" && e.text === text);
    if (entry === undefined || entry === "separator")
      throw new Error(`menu item not found: ${text}`);
    if ("items" in entry) entries = entry.items;
    else if (i === path.length - 1) entry.action();
  }
}

async function openTestProject() {
  docs.pickFolder.mockResolvedValue("/livro");
  docs.listProject.mockResolvedValue(projectTree);
  render(<App />);
  await userEvent.keyboard("{Meta>}{Shift>}o{/Shift}{/Meta}");
  return screen.findByRole("navigation", { name: "Projeto" });
}

test("renaming the open file keeps it open under the new name", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Um\n");
  docs.renameEntry.mockResolvedValue("/livro/capitulos/Capítulo 1.md");
  docs.backlinks.mockResolvedValue([]);
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByRole("heading", { name: "Um" });

  fireEvent.contextMenu(within(sidebar).getByRole("button", { name: "um" }));
  act(() => chooseMenu("Renomear"));
  const input = within(sidebar).getByRole("textbox", { name: "Nome" });
  expect((input as HTMLInputElement).value).toBe("um");
  await user.clear(input);
  await user.type(input, "Capítulo 1{Enter}");

  expect(docs.renameEntry).toHaveBeenCalledWith(
    "/livro",
    "/livro/capitulos/um.md",
    "Capítulo 1",
  );
  expect(await screen.findByText("Capítulo 1.md")).toBeTruthy();
});

test("renaming a file with links to it asks before updating them", async () => {
  const user = userEvent.setup();
  docs.backlinks.mockResolvedValue([
    { path: "/livro/capitulos/dois.md", matches: [] },
    { path: "/livro/notas.md", matches: [] },
  ]);
  vi.mocked(ask).mockResolvedValue(false);
  const sidebar = await openTestProject();

  fireEvent.contextMenu(within(sidebar).getByRole("button", { name: "um" }));
  act(() => chooseMenu("Renomear"));
  const input = within(sidebar).getByRole("textbox", { name: "Nome" });
  await user.clear(input);
  await user.type(input, "Prólogo{Enter}");

  await waitFor(() =>
    expect(ask).toHaveBeenCalledWith(
      "Renomear e atualizar os links em 2 documentos?",
      expect.objectContaining({ okLabel: "Renomear e atualizar" }),
    ),
  );
  expect(docs.backlinks).toHaveBeenCalledWith(
    "/livro",
    "/livro/capitulos/um.md",
  );
  expect(docs.renameEntry).not.toHaveBeenCalled();

  vi.mocked(ask).mockResolvedValue(true);
  fireEvent.contextMenu(within(sidebar).getByRole("button", { name: "um" }));
  act(() => chooseMenu("Renomear"));
  const again = within(sidebar).getByRole("textbox", { name: "Nome" });
  await user.clear(again);
  await user.type(again, "Prólogo{Enter}");
  await waitFor(() =>
    expect(docs.renameEntry).toHaveBeenCalledWith(
      "/livro",
      "/livro/capitulos/um.md",
      "Prólogo",
    ),
  );
});

test("moving the open file to the trash asks first and clears the editor", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Ideias\n");
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "ideias" }));
  await screen.findByRole("heading", { name: "Ideias" });

  vi.mocked(ask).mockResolvedValue(false);
  await user.click(
    within(sidebar).getByRole("button", { name: "Ações de ideias.md" }),
  );
  act(() => chooseMenu("Mover para a Lixeira"));
  await waitFor(() => expect(ask).toHaveBeenCalled());
  expect(docs.trashEntry).not.toHaveBeenCalled();

  vi.mocked(ask).mockResolvedValue(true);
  act(() => chooseMenu("Mover para a Lixeira"));
  await waitFor(() =>
    expect(docs.trashEntry).toHaveBeenCalledWith("/livro", "/livro/ideias.md"),
  );
  await waitFor(() =>
    expect(
      within(screen.getByRole("banner")).queryByText("ideias.md"),
    ).toBeNull(),
  );
  expect(
    within(screen.getByRole("banner")).queryByText("Sem título"),
  ).toBeNull();
  expect(screen.queryByRole("status")).toBeNull();
});

test("creating a file inside a folder opens it", async () => {
  const user = userEvent.setup();
  docs.createFile.mockResolvedValue("/livro/capitulos/dois.md");
  docs.readMarkdown.mockResolvedValue("");
  const sidebar = await openTestProject();

  await user.click(
    within(sidebar).getByRole("button", { name: "Ações de capitulos" }),
  );
  act(() => chooseMenu("Novo arquivo"));
  await user.type(
    within(sidebar).getByRole("textbox", { name: "Nome" }),
    "dois{Enter}",
  );

  expect(docs.createFile).toHaveBeenCalledWith(
    "/livro",
    "/livro/capitulos",
    "dois",
  );
  expect(await screen.findByText("dois.md")).toBeTruthy();
});

test("a top-level folder can become a section and the project can be closed", async () => {
  const user = userEvent.setup();
  const sidebar = await openTestProject();

  fireEvent.contextMenu(within(sidebar).getByText("capitulos"));
  act(() => chooseMenu("Tornar seção", "Livro"));
  await waitFor(() =>
    expect(docs.addSection).toHaveBeenCalledWith("/livro", {
      folder: "capitulos",
      kind: "livro",
    }),
  );

  await user.click(
    within(sidebar).getByRole("button", { name: "Ações de livro" }),
  );
  act(() => chooseMenu("Fechar projeto"));
  await waitFor(() =>
    expect(screen.queryByRole("navigation", { name: "Projeto" })).toBeNull(),
  );
  expect(localStorage.getItem("ogam.lastProject")).toBeNull();
});

test("moving the open file to another folder keeps it open there", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Um\n");
  docs.moveEntry.mockResolvedValue("/livro/um.md");
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByRole("heading", { name: "Um" });

  fireEvent.contextMenu(within(sidebar).getByRole("button", { name: "um" }));
  act(() => chooseMenu("Mover para", "livro"));

  await waitFor(() =>
    expect(docs.moveEntry).toHaveBeenCalledWith(
      "/livro",
      "/livro/capitulos/um.md",
      "/livro",
    ),
  );
  expect(await screen.findByText("um.md")).toBeTruthy();
  expect(screen.queryByText("capitulos/um.md")).toBeNull();
});

test("dragging a file onto a folder moves it there", async () => {
  const sidebar = await openTestProject();
  const dataTransfer = { setData: vi.fn(), effectAllowed: "" };

  fireEvent.dragStart(
    within(sidebar)
      .getByRole("button", { name: "ideias" })
      .closest("li") as HTMLElement,
    { dataTransfer },
  );
  const folder = within(sidebar)
    .getByText("capitulos")
    .closest("summary") as HTMLElement;
  fireEvent.dragOver(folder, { dataTransfer });
  fireEvent.drop(folder, { dataTransfer });

  await waitFor(() =>
    expect(docs.moveEntry).toHaveBeenCalledWith(
      "/livro",
      "/livro/ideias.md",
      "/livro/capitulos",
    ),
  );
});

test("a Livro shows its manual order and reorders from the menu", async () => {
  docs.readSections.mockResolvedValue([
    { folder: "capitulos", kind: "livro", order: ["dois.md"] },
  ]);
  docs.pickFolder.mockResolvedValue("/livro");
  docs.listProject.mockResolvedValue([
    {
      kind: "folder",
      name: "capitulos",
      path: "/livro/capitulos",
      children: [
        { kind: "file", name: "dois.md", path: "/livro/capitulos/dois.md" },
        { kind: "file", name: "um.md", path: "/livro/capitulos/um.md" },
      ],
    },
  ]);
  render(<App />);
  await userEvent.keyboard("{Meta>}{Shift>}o{/Shift}{/Meta}");
  const sidebar = await screen.findByRole("navigation", { name: "Projeto" });
  await within(sidebar).findByRole("button", { name: "dois" });

  const names = within(sidebar)
    .getAllByRole("button", { name: /^(um|dois)$/ })
    .map((button) => button.textContent);
  expect(names).toEqual(["dois", "um"]);

  fireEvent.contextMenu(within(sidebar).getByRole("button", { name: "um" }));
  act(() => chooseMenu("Mover para cima"));
  await waitFor(() =>
    expect(docs.setOrder).toHaveBeenCalledWith("/livro", "capitulos", [
      "um.md",
      "dois.md",
    ]),
  );
});

test("Cmd+P finds a file by name and opens it with Enter", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Um\n");
  await openTestProject();

  await user.keyboard("{Meta>}p{/Meta}");
  const dialog = screen.getByRole("dialog", { name: "Paleta" });
  const input = within(dialog).getByRole("combobox");
  expect(document.activeElement).toBe(input);
  await user.type(input, "UM{Enter}");

  expect(await screen.findByRole("heading", { name: "Um" })).toBeTruthy();
  expect(docs.readMarkdown).toHaveBeenCalledWith("/livro/capitulos/um.md");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("the palette runs commands and closes with Esc", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Um\n");
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByRole("heading", { name: "Um" });

  await user.keyboard("{Meta>}p{/Meta}");
  await user.type(
    screen.getByRole("combobox", { name: "Buscar arquivos ou comandos" }),
    ">barra lateral",
  );
  const options = within(
    screen.getByRole("listbox", { name: "Resultados" }),
  ).getAllByRole("option");
  expect(options.map((o) => o.textContent)).toEqual([
    "Ocultar barra lateral⌘\\",
  ]);
  expect(options[0].getAttribute("aria-keyshortcuts")).toBe("Meta+\\");
  await user.keyboard("{Enter}");
  expect(screen.queryByRole("navigation", { name: "Projeto" })).toBeNull();

  await user.keyboard("{Meta>}p{/Meta}");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Editor");
});

test("the palette lists recently opened files first", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Ideias\n");
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "ideias" }));
  await screen.findByRole("heading", { name: "Ideias" });

  await user.keyboard("{Meta>}p{/Meta}");
  const options = within(
    screen.getByRole("listbox", { name: "Resultados" }),
  ).getAllByRole("option");
  expect(options[0].textContent).toBe("ideias");
  expect(options[0].getAttribute("aria-selected")).toBe("true");
  expect(options.map((o) => o.textContent)).toContain("umcapitulos");
  expect(screen.getByText("Recentes")).toBeTruthy();

  await user.keyboard("{ArrowUp}");
  expect(
    within(screen.getByRole("dialog")).getByRole("option", {
      name: "Ocultar barra lateral",
    }).ariaSelected,
  ).toBe("true");
});

async function openProjectFile(markdown: string): Promise<Editor> {
  const user = userEvent.setup();
  docs.pickFolder.mockResolvedValue("/livro");
  docs.listProject.mockResolvedValue(projectTree);
  docs.readMarkdown.mockResolvedValue(markdown);
  render(<App />);
  await user.keyboard("{Meta>}{Shift>}o{/Shift}{/Meta}");
  await user.click(await screen.findByRole("button", { name: "um" }));
  await waitFor(() =>
    expect(docs.readComments).toHaveBeenCalledWith(
      "/livro",
      "/livro/capitulos/um.md",
    ),
  );
  const dom = screen.getByRole("textbox", { name: "Editor" });
  return (dom as HTMLElement & { editor: Editor }).editor;
}

test("the palette searches the project or creates a document with the query", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Um\n");
  docs.createFile.mockResolvedValue("/livro/capitulos/Mar.md");
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByRole("heading", { name: "Um" });

  await user.keyboard("{Meta>}p{/Meta}");
  await user.type(
    screen.getByRole("combobox", { name: "Buscar arquivos ou comandos" }),
    "Mar",
  );
  await user.click(
    screen.getByRole("option", { name: "Criar documento “Mar”" }),
  );
  // Next to the open file.
  await waitFor(() =>
    expect(docs.createFile).toHaveBeenCalledWith(
      "/livro",
      "/livro/capitulos",
      "Mar",
    ),
  );

  await user.keyboard("{Meta>}p{/Meta}");
  await user.type(
    screen.getByRole("combobox", { name: "Buscar arquivos ou comandos" }),
    "gato",
  );
  await user.click(
    screen.getByRole("option", { name: "Buscar “gato” no projeto" }),
  );
  const panel = screen.getByRole("search", { name: "Buscar no projeto" });
  expect(
    (within(panel).getByRole("textbox", { name: "Buscar" }) as HTMLInputElement)
      .value,
  ).toBe("gato");
});

test("the palette and Cmd+D select the next occurrences", async () => {
  const user = userEvent.setup();
  const editor = await openProjectFile("Um gato e outro gato.\n");
  act(() => {
    editor.commands.setTextSelection(5);
  });
  await user.keyboard("{Meta>}p{/Meta}");
  await user.keyboard("Selecionar próxima{Enter}");
  await user.keyboard("{Meta>}d{/Meta}");
  await user.keyboard("rato");
  expect(editor.getText()).toBe("Um rato e outro rato.");
});

const comment: documents.Comment = {
  id: "c1",
  file: "capitulos/um.md",
  quote: "vidro",
  prefix: "O ",
  suffix: " frio.",
  body: "Mais tensão aqui.",
  author: "Você",
  created: new Date().toISOString(),
  resolved: false,
};

test("comments on a selection from the bubble menu, then resolves it", async () => {
  const user = userEvent.setup();
  docs.addComment.mockResolvedValue(comment);
  const editor = await openProjectFile("O vidro frio.\n");
  act(() => {
    editor.commands.focus();
    editor.commands.setTextSelection({ from: 3, to: 8 });
  });

  await user.click(await screen.findByRole("button", { name: "Comentar" }));
  await user.type(
    screen.getByRole("textbox", { name: "Comentário" }),
    "Mais tensão aqui.{Enter}",
  );

  expect(docs.addComment).toHaveBeenCalledWith(
    "/livro",
    "/livro/capitulos/um.md",
    {
      quote: "vidro",
      prefix: "O ",
      suffix: " frio.",
      body: "Mais tensão aqui.",
    },
  );
  const balloon = await screen.findByRole("article", {
    name: "Comentário de Você",
  });
  expect(within(balloon).getByText(/agora/)).toBeTruthy();
  expect(document.querySelector(".ogam-comment")?.textContent).toBe("vidro");

  await user.click(within(balloon).getByRole("button", { name: "Resolver" }));
  expect(docs.setCommentResolved).toHaveBeenCalledWith("/livro", "c1", true);
  await waitFor(() => expect(screen.queryByRole("article")).toBeNull());
  expect(document.querySelector(".ogam-comment")).toBeNull();

  await user.click(
    screen.getByRole("checkbox", { name: "Mostrar resolvidos" }),
  );
  expect(screen.getByRole("button", { name: "Reabrir" })).toBeTruthy();
  expect(screen.getByText(/Resolvido/)).toBeTruthy();
});

test("a comment whose passage is gone is listed as sem âncora", async () => {
  docs.readComments.mockResolvedValue([{ ...comment, quote: "pedra" }]);
  await openProjectFile("O vidro frio.\n");

  expect(await screen.findByText("Sem âncora")).toBeTruthy();
  expect(screen.getByText("“pedra”")).toBeTruthy();
  expect(document.querySelector(".ogam-comment")).toBeNull();
});

test("comments are disabled outside a project", async () => {
  const user = userEvent.setup();
  docs.pickMarkdownFile.mockResolvedValue("/notas/solta.md");
  docs.readMarkdown.mockResolvedValue("Texto solto.\n");
  render(<App />);
  await user.keyboard("{Meta>}o{/Meta}");
  await screen.findByText("Texto solto.");

  const dom = screen.getByRole("textbox", { name: "Editor" });
  const editor = (dom as HTMLElement & { editor: Editor }).editor;
  act(() => {
    editor.commands.focus();
    editor.commands.setTextSelection({ from: 1, to: 6 });
  });
  const button = await screen.findByRole("button", { name: "Comentar" });
  expect(button.getAttribute("aria-disabled")).toBe("true");
  await user.click(button);
  expect(screen.queryByRole("textbox", { name: "Comentário" })).toBeNull();
  expect(
    screen.queryByRole("complementary", { name: "Comentários" }),
  ).toBeNull();
});

test("the status bar shows the path and counts words and characters", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Um\n\nTexto forte aqui.\n");
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByRole("heading", { name: "Um" });

  const status = screen.getByRole("contentinfo");
  expect(
    within(status).getByRole("navigation", { name: "Caminho" }).textContent,
  ).toBe("livro/capitulos/um");
  expect(within(status).getByText("4 palavras")).toBeTruthy();
  expect(within(status).getByText("19 caracteres")).toBeTruthy();
});

test("the status bar counts a single word in the singular", async () => {
  await openTestFile("Palavra\n");
  const status = screen.getByRole("contentinfo");
  expect(within(status).getByText("1 palavra")).toBeTruthy();
});

test("Cmd+F finds in the file and Cmd+Alt+F replaces all", async () => {
  const user = userEvent.setup();
  docs.pickMarkdownFile.mockResolvedValue("/notes/capitulo.md");
  docs.readMarkdown.mockResolvedValue("Um gato e outro gato.\n");
  render(<App />);
  await user.keyboard("{Meta>}o{/Meta}");
  await screen.findByText("Um gato e outro gato.");

  await user.keyboard("{Meta>}f{/Meta}");
  const bar = screen.getByRole("search", { name: "Buscar no arquivo" });
  await user.type(within(bar).getByRole("textbox", { name: "Buscar" }), "gato");
  expect(within(bar).getByText("1 de 2")).toBeTruthy();
  await user.keyboard("{Enter}");
  expect(within(bar).getByText("2 de 2")).toBeTruthy();

  await user.keyboard("{Meta>}{Alt>}f{/Alt}{/Meta}");
  await user.type(
    within(bar).getByRole("textbox", { name: "Substituir por" }),
    "cão",
  );
  await user.click(
    within(bar).getByRole("button", { name: "Substituir todos" }),
  );
  expect(await screen.findByText("Um cão e outro cão.")).toBeTruthy();
  expect(within(bar).getByText("Nenhum resultado")).toBeTruthy();

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("search")).toBeNull();
});

test("first use offers tips and creates the sample project in a picked folder", async () => {
  const user = userEvent.setup();
  render(<App />);
  const start = screen.getByRole("region", { name: "Comece por aqui" });
  expect(
    within(within(start).getByRole("list", { name: "Dicas" }))
      .getAllByRole("listitem")
      .map((tip) => tip.textContent),
  ).toEqual([
    "⌘PAbre qualquer arquivo ou comando",
    "[[Liga um documento a outro",
    "⌘⇧DCria a entrada de hoje no Diário",
  ]);

  docs.pickFolder.mockResolvedValue("/docs");
  docs.createFolder.mockResolvedValue("/docs/A Travessia");
  docs.listProject.mockResolvedValue(projectTree);
  await user.click(
    within(start).getByRole("button", { name: "Abrir projeto de exemplo" }),
  );
  await screen.findByRole("navigation", { name: "Projeto" });
  expect(docs.createFolder).toHaveBeenCalledWith(
    "/docs",
    "/docs",
    "A Travessia",
  );
  expect(docs.createMarkdown).toHaveBeenCalledWith(
    "/docs/A Travessia",
    "Personagens/Helena.md",
    expect.stringContaining("# Helena"),
  );
  expect(docs.addSection.mock.calls.map(([, s]) => s.kind)).toEqual([
    "livro",
    "verbete",
    "diario",
  ]);
  expect(docs.listProject).toHaveBeenCalledWith("/docs/A Travessia");
  expect(screen.queryByRole("region", { name: "Comece por aqui" })).toBeNull();
});

test("the start screen lists recent projects and reopens them", async () => {
  const user = userEvent.setup();
  render(<App />);
  const start = screen.getByRole("heading", { name: "Ogam" });
  expect(start).toBeTruthy();
  expect(
    screen.queryByRole("region", { name: "Projetos recentes" }),
  ).toBeNull();

  // Opening and closing a project puts it in the list.
  docs.pickFolder.mockResolvedValue("/livro");
  docs.listProject.mockResolvedValue(projectTree);
  docs.readSections.mockResolvedValue([{ folder: "capitulos", kind: "livro" }]);
  await user.click(screen.getByRole("button", { name: /Abrir pasta/ }));
  const sidebar = await screen.findByRole("navigation", { name: "Projeto" });
  await user.click(
    within(sidebar).getByRole("button", { name: "Fechar projeto" }),
  );

  const recent = await screen.findByRole("region", {
    name: "Projetos recentes",
  });
  expect(within(recent).getByText("Livro")).toBeTruthy();
  await user.click(within(recent).getByRole("button", { name: /^livro/ }));
  expect(
    await screen.findByRole("navigation", { name: "Projeto" }),
  ).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Ogam" })).toBeNull();
});

test("a recent project that no longer opens leaves the list", async () => {
  const user = userEvent.setup();
  localStorage.setItem(
    "ogam.recentProjects",
    JSON.stringify([
      { root: "/sumiu", kinds: [], opened: new Date().toISOString() },
    ]),
  );
  docs.listProject.mockRejectedValue("Arquivo não encontrado.");
  render(<App />);

  const recent = screen.getByRole("region", { name: "Projetos recentes" });
  await user.click(within(recent).getByRole("button", { name: /^sumiu/ }));
  await waitFor(() =>
    expect(message).toHaveBeenCalledWith("Arquivo não encontrado.", {
      title: "Ogam",
      kind: "error",
    }),
  );
  expect(
    screen.queryByRole("region", { name: "Projetos recentes" }),
  ).toBeNull();
});

test("Novo documento leaves the start screen for the editor", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: /Novo documento/ }));
  await waitFor(() =>
    expect(screen.queryByRole("heading", { name: "Ogam" })).toBeNull(),
  );
  expect(screen.getByRole("contentinfo")).toBeTruthy();
});

test("the palette goes back to the start screen", async () => {
  const user = userEvent.setup();
  await openTestProject();
  expect(screen.queryByRole("heading", { name: "Ogam" })).toBeNull();

  await user.keyboard("{Meta>}p{/Meta}");
  await user.keyboard("inicial{Enter}");

  expect(await screen.findByRole("heading", { name: "Ogam" })).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Projeto" })).toBeNull();
  expect(localStorage.getItem("ogam.lastProject")).toBeNull();
});

test("closing the project saves and closes its document, back to the start screen", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("Ver [[ideias]].\n");
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await waitFor(() =>
    expect(document.querySelector('[data-wikilink="ideias"]')).not.toBeNull(),
  );
  await typeAtEnd(user, " Fim");

  await user.click(
    within(sidebar).getByRole("button", { name: "Fechar projeto" }),
  );

  expect(await screen.findByRole("heading", { name: "Ogam" })).toBeTruthy();
  expect(docs.writeMarkdown).toHaveBeenCalledWith(
    "/livro/capitulos/um.md",
    "Ver [[ideias]]. Fim\n",
  );
  expect(screen.queryByRole("navigation", { name: "Projeto" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Editor" })).toBeNull();
  expect(screen.queryByRole("contentinfo")).toBeNull();
});

test("closing the project keeps it open when unsaved edits are not discarded", async () => {
  const user = userEvent.setup();
  updateSettings({ ...DEFAULT_SETTINGS, autosave: false });
  vi.mocked(ask).mockResolvedValue(false);
  docs.readMarkdown.mockResolvedValue("Texto\n");
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByText("Texto");
  await typeAtEnd(user, " novo");

  await user.click(
    within(sidebar).getByRole("button", { name: "Fechar projeto" }),
  );

  await waitFor(() =>
    expect(ask).toHaveBeenCalledWith(
      "Há alterações não salvas. Descartar?",
      expect.anything(),
    ),
  );
  expect(screen.getByRole("navigation", { name: "Projeto" })).toBeTruthy();
  expect(screen.getByText("Texto novo")).toBeTruthy();
});

test("opening a project reopens its last document that still exists", async () => {
  localStorage.setItem(
    "ogam.recentFiles:/livro",
    JSON.stringify(["/livro/sumiu.md", "/livro/ideias.md"]),
  );
  docs.readMarkdown.mockResolvedValue("# Ideias\n\nVer [[um]].\n");
  await openTestProject();

  expect(await screen.findByRole("heading", { name: "Ideias" })).toBeTruthy();
  expect(docs.readMarkdown).toHaveBeenCalledWith("/livro/ideias.md");
  const link = document.querySelector('[data-wikilink="um"]');
  expect(link?.classList.contains("ogam-wikilink-missing")).toBe(false);
  expect(
    screen.getByRole("button", { name: "Ocultar comentários" }),
  ).toBeTruthy();
});

test("reopening the app restores the project's last document", async () => {
  localStorage.setItem("ogam.lastProject", "/livro");
  localStorage.setItem(
    "ogam.recentFiles:/livro",
    JSON.stringify(["/livro/capitulos/um.md"]),
  );
  docs.listProject.mockResolvedValue(projectTree);
  docs.readMarkdown.mockResolvedValue("# Um\n");
  render(<App />);

  expect(await screen.findByRole("heading", { name: "Um" })).toBeTruthy();
  expect(screen.getByRole("navigation", { name: "Projeto" })).toBeTruthy();
});

test("a recovered draft on start is not replaced by the project's last document", async () => {
  localStorage.setItem("ogam.lastProject", "/livro");
  localStorage.setItem(
    "ogam.recentFiles:/livro",
    JSON.stringify(["/livro/capitulos/um.md"]),
  );
  docs.listProject.mockResolvedValue(projectTree);
  docs.readMarkdown.mockResolvedValue("# Um\n");
  docs.readRecovery.mockResolvedValueOnce({
    path: "/livro/capitulos/um.md",
    content: "# Recuperado\n",
    saved: 0,
  });
  vi.mocked(ask).mockResolvedValue(true);
  render(<App />);

  expect(
    await screen.findByRole("heading", { name: "Recuperado" }),
  ).toBeTruthy();
  expect(docs.deleteRecovery).not.toHaveBeenCalled();
});

test("a project with no history shows its home page, not an untitled document", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Ideias\n");
  docs.trashEntry.mockResolvedValue();
  vi.mocked(ask).mockResolvedValue(true);
  const sidebar = await openTestProject();

  expect(screen.getByRole("heading", { level: 1, name: "livro" })).toBeTruthy();
  expect(screen.queryByRole("textbox", { name: "Editor" })).toBeNull();
  expect(screen.queryByText("Sem título")).toBeNull();

  // Trashing the open file goes back to the home page, which lists it no more.
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await user.click(within(sidebar).getByRole("button", { name: "ideias" }));
  await screen.findByRole("heading", { name: "Ideias" });
  docs.listProject.mockResolvedValue(projectTree.slice(0, 1));
  fireEvent.contextMenu(
    within(sidebar).getByRole("button", { name: "ideias" }),
  );
  act(() => chooseMenu("Mover para a Lixeira"));

  const recent = await screen.findByRole("region", {
    name: "Documentos recentes",
  });
  expect(screen.queryByRole("textbox", { name: "Editor" })).toBeNull();
  await user.click(within(recent).getByRole("button", { name: /^um/ }));
  expect(docs.readMarkdown).toHaveBeenLastCalledWith("/livro/capitulos/um.md");
});

test("the logo goes back to the start screen from a project document", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Um\n");
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByRole("heading", { name: "Um" });

  await user.click(screen.getByRole("button", { name: "Página inicial" }));

  expect(await screen.findByRole("heading", { name: "Ogam" })).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Projeto" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Editor" })).toBeNull();
});

test("the outline lists the headings and moves the cursor to one", async () => {
  const user = userEvent.setup();
  const editor = await openProjectFile("# Um\n\nA\n\n## Dois\n\nB\n");
  expect(
    screen.getByRole("complementary", { name: "Comentários" }),
  ).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Mostrar estrutura" }));
  const outline = screen.getByRole("complementary", {
    name: "Estrutura do documento",
  });
  expect(
    within(outline).getByRole("heading", { name: "Estrutura" }),
  ).toBeTruthy();
  // One panel at a time on the right.
  expect(
    screen.queryByRole("complementary", { name: "Comentários" }),
  ).toBeNull();
  const items = within(outline).getAllByRole("button");
  expect(items.map((b) => b.textContent)).toEqual(["Um", "Dois"]);

  await user.keyboard("{Meta>}p{/Meta}");
  await user.keyboard("Recolher todos{Enter}");
  expect(document.querySelectorAll(".ogam-folded")).toHaveLength(3);
  await user.click(within(outline).getByRole("button", { name: "Dois" }));
  // Inside the folded "Um", so it unfolds; "Dois" stays folded.
  expect(editor.state.selection.head).toBe(8);
  expect(
    [...document.querySelectorAll(".ogam-folded")].map((el) => el.textContent),
  ).toEqual(["B"]);
  expect(
    within(outline)
      .getByRole("button", { name: "Dois" })
      .getAttribute("aria-current"),
  ).toBe("location");

  act(() => {
    editor.commands.setContent("Sem títulos.", { contentType: "markdown" });
  });
  expect(
    await within(outline).findByText("Nenhum título neste documento."),
  ).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Mostrar comentários" }));
  expect(
    screen.queryByRole("complementary", { name: "Estrutura do documento" }),
  ).toBeNull();
});

const gatoResults: documents.SearchResults = {
  files: [
    {
      path: "/livro/capitulos/um.md",
      matches: [
        {
          line: 1,
          before: "Um ",
          text: "gato",
          after: " e outro gato.",
          link: false,
        },
        {
          line: 1,
          before: "Um gato e outro ",
          text: "gato",
          after: ".",
          link: false,
        },
      ],
    },
  ],
  truncated: false,
};

test("Cmd+Shift+F searches the project and opens a match in the file", async () => {
  const user = userEvent.setup();
  docs.searchProject.mockResolvedValue(gatoResults);
  docs.readMarkdown.mockResolvedValue("Um gato e outro gato.\n");
  await openTestProject();

  await user.keyboard("{Meta>}{Shift>}f{/Shift}{/Meta}");
  const panel = screen.getByRole("search", { name: "Buscar no projeto" });
  expect(screen.queryByRole("navigation", { name: "Projeto" })).toBeNull();
  await user.type(
    within(panel).getByRole("textbox", { name: "Buscar" }),
    "gato",
  );
  await user.click(
    within(panel).getByRole("button", { name: "Palavra inteira" }),
  );
  expect(
    await within(panel).findByText("2 resultados em 1 arquivo"),
  ).toBeTruthy();
  expect(docs.searchProject).toHaveBeenLastCalledWith("/livro", {
    text: "gato",
    caseSensitive: false,
    wholeWord: true,
  });
  expect(within(panel).getByText("capitulos")).toBeTruthy();

  // The second match of the line is selected with the in-file search.
  await user.click(within(panel).getAllByRole("button", { name: /^1Um/ })[1]);
  const bar = await screen.findByRole("search", { name: "Buscar no arquivo" });
  expect(docs.readMarkdown).toHaveBeenCalledWith("/livro/capitulos/um.md");
  expect(await within(bar).findByText("2 de 2")).toBeTruthy();
  expect(
    within(bar)
      .getByRole("button", { name: "Palavra inteira" })
      .getAttribute("aria-pressed"),
  ).toBe("true");

  await user.click(within(panel).getByRole("textbox", { name: "Buscar" }));
  await user.keyboard("{Escape}");
  expect(
    screen.queryByRole("search", { name: "Buscar no projeto" }),
  ).toBeNull();
  expect(screen.getByRole("navigation", { name: "Projeto" })).toBeTruthy();
});

test("replacing in the project blocks unsaved edits, asks first and reloads the open file", async () => {
  const user = userEvent.setup();
  docs.searchProject.mockResolvedValue(gatoResults);
  docs.readMarkdown.mockResolvedValue("Um gato e outro gato.\n");
  docs.replaceInProject.mockResolvedValue({
    count: 2,
    kept: 0,
    versions: [{ path: "/livro/capitulos/um.md", id: "20261218-143200" }],
  });
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByText("Um gato e outro gato.");
  await user.click(screen.getByRole("textbox", { name: "Editor" }));
  await user.keyboard("x");

  await user.keyboard("{Meta>}p{/Meta}");
  await user.keyboard("buscar no projeto{Enter}");
  const panel = screen.getByRole("search", { name: "Buscar no projeto" });
  await user.type(
    within(panel).getByRole("textbox", { name: "Buscar" }),
    "gato",
  );
  await user.click(
    within(panel).getByRole("button", { name: "Mostrar substituir" }),
  );
  await user.type(
    within(panel).getByRole("textbox", { name: "Substituir por" }),
    "cão",
  );
  await within(panel).findByText("2 resultados em 1 arquivo");
  const replaceAll = within(panel).getByRole("button", {
    name: "Substituir todos",
  });

  await user.click(replaceAll);
  await waitFor(() =>
    expect(message).toHaveBeenCalledWith(
      "O arquivo aberto tem alterações não salvas. Salve-o antes de substituir.",
      expect.anything(),
    ),
  );
  expect(ask).not.toHaveBeenCalled();

  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() => expect(docs.writeMarkdown).toHaveBeenCalled());
  vi.mocked(ask).mockResolvedValue(true);
  docs.readMarkdown.mockResolvedValue("Um cão e outro cão.\n");
  await user.click(replaceAll);

  expect(await screen.findByText("Um cão e outro cão.")).toBeTruthy();
  expect(ask).toHaveBeenCalledWith(
    'Substituir 2 ocorrências em 1 arquivo por "cão"? Uma versão de cada arquivo é guardada antes, para desfazer.',
    expect.anything(),
  );
  expect(docs.replaceInProject).toHaveBeenCalledWith(
    "/livro",
    { text: "gato", caseSensitive: false, wholeWord: false },
    "cão",
    null,
    false,
  );
  expect(within(panel).getByText("2 ocorrências substituídas.")).toBeTruthy();

  // Undo writes back the version kept before, after keeping the replaced text too.
  docs.readVersion.mockResolvedValue("Um gato e outro gato.\n");
  docs.readMarkdown.mockResolvedValue("Um gato e outro gato.\n");
  await user.click(
    within(panel).getByRole("button", { name: "Desfazer substituição" }),
  );
  expect(await screen.findByText("Um gato e outro gato.")).toBeTruthy();
  expect(docs.readVersion).toHaveBeenCalledWith(
    "/livro",
    "/livro/capitulos/um.md",
    "20261218-143200",
  );
  expect(docs.snapshotVersion).toHaveBeenCalledWith(
    "/livro",
    "/livro/capitulos/um.md",
    true,
  );
  expect(docs.writeMarkdown).toHaveBeenLastCalledWith(
    "/livro/capitulos/um.md",
    "Um gato e outro gato.\n",
  );
  expect(within(panel).getByText("Substituição desfeita.")).toBeTruthy();

  // One file: no confirmation.
  await user.click(
    within(panel).getByRole("button", { name: "Substituir no arquivo um" }),
  );
  await waitFor(() =>
    expect(docs.replaceInProject).toHaveBeenLastCalledWith(
      "/livro",
      expect.anything(),
      "cão",
      "/livro/capitulos/um.md",
      false,
    ),
  );
  expect(ask).toHaveBeenCalledTimes(1);
});

test("replacing inside [[links]] in the project needs its own confirmation", async () => {
  const user = userEvent.setup();
  docs.searchProject.mockResolvedValue({
    files: [
      {
        path: "/livro/capitulos/um.md",
        matches: [
          {
            line: 1,
            before: "",
            text: "Ana",
            after: " e [[Ana]]",
            link: false,
          },
          { line: 1, before: "Ana e [[", text: "Ana", after: "]]", link: true },
        ],
      },
    ],
    truncated: false,
  });
  docs.replaceInProject.mockResolvedValue({ count: 1, kept: 1, versions: [] });
  vi.mocked(ask).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  await openTestProject();

  await user.keyboard("{Meta>}{Shift>}f{/Shift}{/Meta}");
  const panel = screen.getByRole("search", { name: "Buscar no projeto" });
  await user.type(
    within(panel).getByRole("textbox", { name: "Buscar" }),
    "Ana",
  );
  await user.click(
    within(panel).getByRole("button", { name: "Mostrar substituir" }),
  );
  await user.type(
    within(panel).getByRole("textbox", { name: "Substituir por" }),
    "Lia",
  );
  await within(panel).findByText("2 resultados em 1 arquivo");
  await user.click(
    within(panel).getByRole("button", { name: "Substituir todos" }),
  );

  expect(
    await within(panel).findByText(
      "1 ocorrência substituída. 1 em link mantida.",
    ),
  ).toBeTruthy();
  expect(ask).toHaveBeenLastCalledWith(
    "1 ocorrência está dentro de [[links]]. Alterar também? Esses links passam a apontar para outro documento.",
    expect.objectContaining({ cancelLabel: "Manter os links" }),
  );
  expect(docs.replaceInProject).toHaveBeenCalledWith(
    "/livro",
    expect.anything(),
    "Lia",
    null,
    false,
  );
  expect(
    within(panel).queryByRole("button", { name: "Desfazer substituição" }),
  ).toBeNull();
});

test("Cmd+click on a [[link]] opens its file or offers to create it", async () => {
  docs.createFile.mockResolvedValue("/livro/capitulos/Novo.md");
  vi.mocked(ask).mockResolvedValue(true);
  await openProjectFile("Ver [[Ideias]] e [[Novo|outro]].\n");
  const missing = document.querySelector('[data-wikilink="Novo"]');
  expect(missing?.classList.contains("ogam-wikilink-missing")).toBe(true);

  fireEvent.mouseDown(
    document.querySelector('[data-wikilink="Ideias"]') as HTMLElement,
    { metaKey: true },
  );
  await waitFor(() =>
    expect(docs.readMarkdown).toHaveBeenLastCalledWith("/livro/ideias.md"),
  );

  // From ideias.md now: the new file goes next to it, at the root.
  docs.createFile.mockResolvedValue("/livro/Novo.md");
  fireEvent.mouseDown(
    document.querySelector('[data-wikilink="Novo"]') as HTMLElement,
    { metaKey: true },
  );
  await waitFor(() =>
    expect(docs.readMarkdown).toHaveBeenLastCalledWith("/livro/Novo.md"),
  );
  expect(ask).toHaveBeenCalledWith("Criar Novo.md?", {
    title: "Ogam",
    okLabel: "Criar",
  });
  expect(docs.createFile).toHaveBeenCalledWith("/livro", "/livro", "Novo");
});

test("hovering a [[link]] previews its file and tells how to open it", async () => {
  await openProjectFile("# Um\n\nVer [[Ideias]] e [[Novo]].\n");
  fireEvent.mouseOver(
    document.querySelector('[data-wikilink="Ideias"]') as HTMLElement,
  );
  const card = await screen.findByRole("tooltip");
  expect(card.textContent).toContain("Abrir (⌘-clique)");
  // The mock reads the same text for every file.
  await waitFor(() => expect(card.textContent).toContain("Ver Ideias e Novo."));
  expect(docs.readMarkdown).toHaveBeenLastCalledWith("/livro/ideias.md");

  fireEvent.mouseOut(
    document.querySelector('[data-wikilink="Ideias"]') as HTMLElement,
  );
  expect(screen.queryByRole("tooltip")).toBeNull();

  fireEvent.mouseOver(
    document.querySelector('[data-wikilink="Novo"]') as HTMLElement,
  );
  expect((await screen.findByRole("tooltip")).textContent).toContain(
    "Criar (⌘-clique)",
  );
});

test("typing [[ suggests project files to link", async () => {
  const user = userEvent.setup();
  const editor = await openProjectFile("");
  act(() => {
    editor.commands.insertContent("Ver [[id");
  });
  const list = screen.getByRole("listbox", { name: "Links para arquivos" });
  expect(within(list).getAllByRole("option")[0].textContent).toBe("ideias");

  fireEvent.keyDown(editor.view.dom, { key: "Enter" });
  expect(editor.getText()).toBe("Ver [[ideias]]");
  expect(screen.queryByRole("listbox")).toBeNull();

  act(() => {
    editor.commands.insertContent(" [[");
  });
  fireEvent.keyDown(editor.view.dom, { key: "Escape" });
  expect(screen.queryByRole("listbox")).toBeNull();

  act(() => {
    editor.commands.insertContent(" e [[u");
  });
  await user.click(screen.getByRole("option", { name: /^um/ }));
  expect(editor.getText()).toBe("Ver [[ideias]] [[ e [[um]]");
});

test("the references panel lists files linking here and opens them", async () => {
  const user = userEvent.setup();
  docs.backlinks.mockResolvedValue([
    {
      path: "/livro/ideias.md",
      matches: [
        { line: 2, before: "ver ", text: "[[um]]", after: " já", link: false },
      ],
    },
  ]);
  await openProjectFile("# Um\n");

  await user.keyboard("{Meta>}p{/Meta}");
  await user.keyboard("Mostrar quem cita este documento{Enter}");
  const panel = screen.getByRole("complementary", {
    name: "Quem cita este documento",
  });
  expect(docs.backlinks).toHaveBeenCalledWith(
    "/livro",
    "/livro/capitulos/um.md",
  );
  expect(await within(panel).findByText("ideias")).toBeTruthy();
  expect(
    within(panel).getByRole("heading", { name: "Quem cita · 1" }),
  ).toBeTruthy();

  // Saving reloads the project (a new tree, as from Rust), which recomputes the list.
  docs.listProject.mockImplementation(() => Promise.resolve([...projectTree]));
  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() => expect(docs.backlinks).toHaveBeenCalledTimes(2));

  await user.click(within(panel).getByRole("button", { name: "ver um já" }));
  await waitFor(() =>
    expect(docs.readMarkdown).toHaveBeenLastCalledWith("/livro/ideias.md"),
  );
  await user.click(
    screen.getByRole("button", { name: "Ocultar quem cita este documento" }),
  );
  expect(
    screen.queryByRole("complementary", { name: "Quem cita este documento" }),
  ).toBeNull();
});

test("the palette toggles the spell checker and right-click stays native", async () => {
  const user = userEvent.setup();
  const editor = await openProjectFile("# Um\n\nTexto\n");
  const dom = editor.view.dom;
  expect(dom.getAttribute("spellcheck")).toBe("true");

  const event = new MouseEvent("contextmenu", {
    bubbles: true,
    cancelable: true,
  });
  (dom.querySelector("p") as HTMLElement).dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
  expect(showMenu).not.toHaveBeenCalled();

  await user.keyboard("{Meta>}p{/Meta}");
  await user.click(
    screen.getByRole("option", { name: "Desativar corretor ortográfico" }),
  );
  expect(dom.getAttribute("spellcheck")).toBe("false");
  expect(settings().spellcheck).toBe(false);

  await user.keyboard("{Meta>}p{/Meta}");
  await user.click(
    screen.getByRole("option", { name: "Ativar corretor ortográfico" }),
  );
  expect(dom.getAttribute("spellcheck")).toBe("true");
});

test("Cmd+Shift+Enter and the Foco label toggle focus mode", async () => {
  const user = await openTestFile("Um dois\n");
  const status = screen.getByRole("contentinfo");
  const focus = within(status).getByRole("button", { name: "Foco" });
  expect(focus.getAttribute("aria-pressed")).toBe("false");
  expect(focus.title).toBe("Modo foco (⌘⇧↵)");

  await user.keyboard("{Meta>}{Shift>}{Enter}{/Shift}{/Meta}");
  expect(focus.getAttribute("aria-pressed")).toBe("true");
  await user.click(focus);
  expect(focus.getAttribute("aria-pressed")).toBe("false");
});

test("the status bar opens the goals and, in a project, the versions", async () => {
  const user = await openTestFile("Um dois\n");
  const status = screen.getByRole("contentinfo");
  await user.click(within(status).getByRole("button", { name: "2 palavras" }));
  expect(
    screen.getByRole("dialog", { name: "Meta deste documento" }),
  ).toBeTruthy();
  await user.keyboard("{Escape}");
  // Outside a project the document has no versions.
  expect(within(status).queryByTitle("Versões anteriores")).toBeNull();

  cleanup();
  docs.listVersions.mockResolvedValue([]);
  await openProjectFile("# Um\n");
  await userEvent.click(
    within(screen.getByRole("contentinfo")).getByRole("button", {
      name: "Salvo",
    }),
  );
  expect(
    await screen.findByRole("dialog", { name: "Versões anteriores" }),
  ).toBeTruthy();
});

test("the status bar shows the document and daily goals set from the palette", async () => {
  const user = await openTestFile("Um dois três\n");
  const status = screen.getByRole("contentinfo");
  expect(within(status).queryByTitle("Meta do documento")).toBeNull();
  expect(within(status).queryByTitle("Meta diária")).toBeNull();

  await user.keyboard("{Meta>}p{/Meta}");
  await user.click(
    screen.getByRole("option", { name: "Definir meta deste documento…" }),
  );
  await user.type(
    screen.getByRole("textbox", { name: "Meta deste documento" }),
    "2000{Enter}",
  );
  expect(within(status).getByTitle("Meta do documento").textContent).toBe(
    "5 / 2.000",
  );

  await user.keyboard("{Meta>}p{/Meta}");
  await user.click(
    screen.getByRole("option", { name: "Definir meta diária…" }),
  );
  await user.type(
    screen.getByRole("textbox", { name: "Meta diária" }),
    "3{Enter}",
  );
  const daily = within(status).getByTitle("Meta diária");
  // Opening the file counted nothing; the meta line adds its two words, like the word count.
  expect(daily.textContent).toBe("hoje 2 / 3");
  expect(daily.className).not.toContain("text-accent");

  const dom = screen.getByRole("textbox", { name: "Editor" });
  act(() => {
    const { commands } = (dom as HTMLElement & { editor: Editor }).editor;
    commands.focus("end");
    commands.insertContent(" quatro");
  });
  expect(daily.textContent).toBe("hoje 3 / 3");
  expect(daily.className).toContain("text-accent");
  expect(settings().dailyGoal).toBe(3);

  // Opening another document adds nothing to today.
  docs.pickMarkdownFile.mockResolvedValue("/notes/outro.md");
  docs.readMarkdown.mockResolvedValue("Cinco palavras bem aqui mesmo\n");
  await user.keyboard("{Meta>}o{/Meta}");
  await screen.findByText("outro.md");
  expect(within(status).getByText("5 palavras")).toBeTruthy();
  expect(within(status).getByTitle("Meta diária").textContent).toBe(
    "hoje 3 / 3",
  );
  expect(within(status).queryByTitle("Meta do documento")).toBeNull();
});

async function openTestFile(content: string) {
  // No delays, so typing also works under fake timers.
  const user = userEvent.setup({ delay: null });
  docs.pickMarkdownFile.mockResolvedValue("/notes/capitulo.md");
  docs.readMarkdown.mockResolvedValue(content);
  render(<App />);
  await user.keyboard("{Meta>}o{/Meta}");
  await screen.findByText("capitulo.md");
  return user;
}

/** Types at the end of the document, as a user would. */
async function typeAtEnd(
  user: ReturnType<typeof userEvent.setup>,
  text: string,
) {
  const dom = screen.getByRole("textbox", { name: "Editor" });
  const editor = (dom as HTMLElement & { editor: Editor }).editor;
  await user.click(dom);
  act(() => {
    editor.commands.focus("end");
  });
  await user.keyboard(text);
}

function captureDiskChanges(): { emit: (paths: string[]) => Promise<void> } {
  let handler: (paths: string[]) => void = () => {};
  docs.onDiskChange.mockImplementation((h) => {
    handler = h;
    return Promise.resolve(() => {});
  });
  return { emit: async (paths) => act(() => handler(paths)) };
}

test("autosaves a titled document two seconds after the last edit", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = await openTestFile("Texto\n");
  let finish = () => {};
  docs.writeMarkdown.mockImplementation(
    () => new Promise<void>((resolve) => (finish = resolve)),
  );
  await typeAtEnd(user, " novo");
  // Calm while autosave is pending: no alert on every key.
  expect(screen.getByRole("status").textContent).toBe("Editado");
  expect(screen.queryByLabelText("Alterações não salvas")).toBeNull();

  await act(() => vi.advanceTimersByTimeAsync(1900));
  expect(docs.writeMarkdown).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(docs.writeMarkdown).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("status").textContent).toBe("Salvando…");
  await act(async () => finish());
  expect(docs.writeMarkdown).toHaveBeenCalledWith(
    "/notes/capitulo.md",
    "Texto novo\n",
  );
  expect(await screen.findByText("Salvo")).toBeTruthy();
  expect(docs.writeRecovery).not.toHaveBeenCalled();
});

test("an untitled document is kept as a recovery draft, not written", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ delay: null });
  render(<App />);
  await user.click(screen.getByRole("button", { name: /Novo documento/ }));
  await typeAtEnd(user, "rascunho");
  await act(() => vi.advanceTimersByTimeAsync(2000));

  expect(docs.writeRecovery).toHaveBeenCalledWith(null, "rascunho\n");
  expect(docs.writeMarkdown).not.toHaveBeenCalled();
  const status = screen.getByRole("status");
  expect(within(status).getByText("Ainda não salvo")).toBeTruthy();
  expect(screen.getByLabelText("Alterações não salvas")).toBeTruthy();

  docs.pickSavePath.mockResolvedValue(null);
  await user.click(
    within(status).getByRole("button", { name: "Salvar como…" }),
  );
  expect(docs.pickSavePath).toHaveBeenCalled();
});

test("a failing autosave is reported once, stays dirty and keeps a draft", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = await openTestFile("Texto\n");
  docs.writeMarkdown.mockRejectedValue("Sem permissão para acessar o arquivo.");
  await typeAtEnd(user, " a");
  await act(() => vi.advanceTimersByTimeAsync(2000));
  await typeAtEnd(user, "b");
  await act(() => vi.advanceTimersByTimeAsync(2000));

  expect(docs.writeMarkdown).toHaveBeenCalledTimes(2);
  expect(message).toHaveBeenCalledTimes(1);
  expect(docs.writeRecovery).toHaveBeenLastCalledWith(
    "/notes/capitulo.md",
    "Texto ab\n",
  );
  expect(screen.getByRole("status").textContent).toBe("Não salvo");
  expect(screen.getByLabelText("Alterações não salvas")).toBeTruthy();
  docs.writeMarkdown.mockReset();
});

test("switching files autosaves the open one instead of asking", async () => {
  const user = await openTestFile("Texto\n");
  await typeAtEnd(user, " novo");
  docs.pickMarkdownFile.mockResolvedValue("/notes/outro.md");
  await user.keyboard("{Meta>}o{/Meta}");

  expect(await screen.findByText("outro.md")).toBeTruthy();
  expect(docs.writeMarkdown).toHaveBeenCalledWith(
    "/notes/capitulo.md",
    "Texto novo\n",
  );
  expect(ask).not.toHaveBeenCalled();
});

test("with autosave off, edits only become a draft and switching asks", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = await openTestFile("Texto\n");
  await user.keyboard("{Meta>}p{/Meta}");
  await user.keyboard("salvamento autom");
  await user.click(
    screen.getByRole("option", { name: "Desativar salvamento automático" }),
  );
  expect(settings().autosave).toBe(false);
  expect(docs.writeSettings).toHaveBeenLastCalledWith(
    expect.objectContaining({ autosave: false }),
  );

  await typeAtEnd(user, " novo");
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(docs.writeMarkdown).not.toHaveBeenCalled();
  expect(docs.writeRecovery).toHaveBeenLastCalledWith(
    "/notes/capitulo.md",
    "Texto novo\n",
  );

  vi.mocked(ask).mockResolvedValue(false);
  docs.pickMarkdownFile.mockResolvedValue("/notes/outro.md");
  await user.keyboard("{Meta>}o{/Meta}");
  await waitFor(() =>
    expect(ask).toHaveBeenCalledWith("Há alterações não salvas. Descartar?", {
      title: "Ogam",
      kind: "warning",
    }),
  );
  expect(docs.writeMarkdown).not.toHaveBeenCalled();

  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() =>
    expect(docs.writeMarkdown).toHaveBeenCalledWith(
      "/notes/capitulo.md",
      "Texto novo\n",
    ),
  );
});

test("offers to recover a draft on start and saves it to its file", async () => {
  const user = userEvent.setup();
  docs.readRecovery.mockResolvedValueOnce({
    path: "/notes/capitulo.md",
    content: "# Recuperado\n",
    saved: new Date(2026, 11, 18, 9, 30).getTime(),
  });
  vi.mocked(ask).mockResolvedValue(true);
  render(<App />);

  expect(
    await screen.findByRole("heading", { name: "Recuperado" }),
  ).toBeTruthy();
  expect(vi.mocked(ask).mock.calls[0][0]).toMatch(
    /^Encontramos um texto não salvo de 18\/12\/2026.*Recuperar\?$/,
  );
  expect(screen.getByRole("status").textContent).toBe("Editado");

  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() =>
    expect(docs.writeMarkdown).toHaveBeenCalledWith(
      "/notes/capitulo.md",
      "# Recuperado\n",
    ),
  );
  expect(docs.deleteRecovery).toHaveBeenCalled();
});

test("discarding the recovery draft deletes it", async () => {
  docs.readRecovery.mockResolvedValueOnce({
    path: null,
    content: "# Perdido\n",
    saved: 0,
  });
  vi.mocked(ask).mockResolvedValue(false);
  render(<App />);

  await waitFor(() => expect(docs.deleteRecovery).toHaveBeenCalled());
  expect(screen.queryByRole("heading", { name: "Perdido" })).toBeNull();
});

test("a clean file changed outside is reloaded silently", async () => {
  const disk = captureDiskChanges();
  await openTestFile("# Antes\n");
  docs.readMarkdown.mockResolvedValue("# Depois\n");
  await disk.emit(["/notes/capitulo.md"]);

  expect(await screen.findByRole("heading", { name: "Depois" })).toBeTruthy();
  expect(ask).not.toHaveBeenCalled();
});

test("a dirty file changed outside asks before reloading", async () => {
  const disk = captureDiskChanges();
  const user = await openTestFile("Antes\n");
  await typeAtEnd(user, " meu");
  docs.readMarkdown.mockResolvedValue("# Depois\n");
  vi.mocked(ask).mockResolvedValue(false);
  await disk.emit(["/notes/capitulo.md"]);

  await waitFor(() =>
    expect(ask).toHaveBeenCalledWith(
      "Este arquivo mudou fora do Ogam. Recarregar e perder suas alterações?",
      expect.objectContaining({ okLabel: "Recarregar" }),
    ),
  );
  expect(screen.getByText("Antes meu")).toBeTruthy();
  // The same outside text is not asked about again.
  await disk.emit(["/notes/capitulo.md"]);
  expect(ask).toHaveBeenCalledTimes(1);
});

test("our own save does not count as a change outside", async () => {
  const disk = captureDiskChanges();
  const user = await openTestFile("Antes\n");
  await typeAtEnd(user, " salvo");
  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() => expect(docs.writeMarkdown).toHaveBeenCalled());
  await typeAtEnd(user, " e mais");
  docs.readMarkdown.mockResolvedValue("Antes salvo\n");
  await disk.emit(["/notes/capitulo.md"]);

  await waitFor(() => expect(docs.readMarkdown).toHaveBeenCalledTimes(2));
  expect(ask).not.toHaveBeenCalled();
  expect(screen.getByText("Antes salvo e mais")).toBeTruthy();
});

test("a file removed outside keeps its text as an unsaved document", async () => {
  const disk = captureDiskChanges();
  await openTestFile("# Antes\n");
  docs.readMarkdown.mockRejectedValue("Arquivo não encontrado.");
  await disk.emit(["/notes/capitulo.md"]);

  await waitFor(() =>
    expect(message).toHaveBeenCalledWith(
      "O arquivo foi removido ou renomeado fora do Ogam.",
      expect.anything(),
    ),
  );
  expect(screen.getByRole("heading", { name: "Antes" })).toBeTruthy();
  expect(
    within(screen.getByRole("banner")).getByText("Sem título"),
  ).toBeTruthy();
  expect(
    within(screen.getByRole("status")).getByText("Ainda não salvo"),
  ).toBeTruthy();
});

test("restores a previous version in one undo step and snapshots on save", async () => {
  const user = userEvent.setup();
  docs.listVersions.mockResolvedValue([{ id: "20261218-143200", words: 2 }]);
  docs.readVersion.mockResolvedValue("# Antes\n");
  docs.writeMarkdown.mockResolvedValue();
  const editor = await openProjectFile("# Agora\n");

  await user.keyboard("{Meta>}p{/Meta}");
  await user.keyboard("Versões anteriores{Enter}");
  const dialog = await screen.findByRole("dialog", {
    name: "Versões anteriores",
  });
  await waitFor(() =>
    expect(within(dialog).getByLabelText("Prévia").textContent).toBe(
      "# Antes\n",
    ),
  );
  await user.click(
    within(dialog).getByRole("button", { name: "Restaurar esta versão" }),
  );

  expect(docs.snapshotVersion).toHaveBeenCalledWith(
    "/livro",
    "/livro/capitulos/um.md",
    true,
  );
  expect(await screen.findByRole("heading", { name: "Antes" })).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("Editado");
  act(() => {
    editor.commands.undo();
  });
  expect(screen.getByRole("heading", { name: "Agora" })).toBeTruthy();

  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() =>
    expect(docs.snapshotVersion).toHaveBeenCalledWith(
      "/livro",
      "/livro/capitulos/um.md",
      false,
    ),
  );
});

test("tags in the sidebar and the palette filter the tree", async () => {
  const user = userEvent.setup();
  docs.readTags.mockResolvedValue([
    { path: "/livro/capitulos/um.md", tags: ["Rascunho", "fim"] },
    { path: "/livro/ideias.md", tags: ["rascunho"] },
  ]);
  const sidebar = await openTestProject();
  expect(docs.readTags).toHaveBeenCalledWith("/livro");
  const tagButton = (name: string) =>
    within(sidebar).getByRole("button", { name });

  await user.click(tagButton("#fim 1"));
  expect(within(sidebar).queryByRole("button", { name: "ideias" })).toBeNull();
  expect(within(sidebar).getByRole("button", { name: "um" })).toBeTruthy();
  expect(tagButton("#fim 1").getAttribute("aria-pressed")).toBe("true");

  // Clicking the active tag clears it.
  await user.click(tagButton("#fim 1"));
  expect(within(sidebar).getByRole("button", { name: "ideias" })).toBeTruthy();

  await user.keyboard("{Meta>}p{/Meta}");
  await user.type(
    screen.getByRole("combobox", { name: "Buscar arquivos ou comandos" }),
    "filtrar por tag",
  );
  await user.keyboard("{Enter}");
  await user.type(
    screen.getByRole("combobox", { name: "Filtrar por tag" }),
    "rascunho",
  );
  const picker = screen.getByRole("dialog", { name: "Paleta" });
  expect(within(picker).getByText("Tags")).toBeTruthy();
  expect(within(picker).getByText(/↵ Filtrar/)).toBeTruthy();
  await user.keyboard("{Enter}");
  expect(tagButton("#Rascunho 2").getAttribute("aria-pressed")).toBe("true");
  expect(within(sidebar).getByRole("button", { name: "ideias" })).toBeTruthy();
  expect(within(sidebar).getByRole("button", { name: "um" })).toBeTruthy();

  await user.click(
    within(sidebar).getByRole("button", { name: "Limpar filtro de tag" }),
  );
  expect(tagButton("#Rascunho 2").getAttribute("aria-pressed")).toBe("false");
  expect(
    within(sidebar).queryByRole("button", { name: "Limpar filtro de tag" }),
  ).toBeNull();
});

test("Cmd+, opens the settings; changes apply at once and Esc closes", async () => {
  const user = userEvent.setup();
  const editor = await openProjectFile("# Um\n\nTexto\n");
  const dom = editor.view.dom;

  await user.keyboard("{Meta>}[Comma]{/Meta}");
  const dialog = screen.getByRole("dialog", { name: "Configurações" });
  expect(within(dialog).getByRole("heading", { name: "Geral" })).toBeTruthy();

  await user.click(
    within(dialog).getByRole("switch", { name: "Corretor ortográfico" }),
  );
  expect(dom.getAttribute("spellcheck")).toBe("false");
  await user.click(within(dialog).getByRole("switch", { name: "Modo foco" }));
  expect(dom.classList).toContain("focus-mode");
  await user.click(
    within(dialog).getByRole("switch", { name: "Salvamento automático" }),
  );
  expect(settings().autosave).toBe(false);

  expect(document.documentElement.dataset.theme).toBe("dark");
  await user.selectOptions(
    within(dialog).getByRole("combobox", { name: "Tema" }),
    "Claro",
  );
  expect(document.documentElement.dataset.theme).toBe("light");
  await user.selectOptions(
    within(dialog).getByRole("combobox", { name: "Tamanho do texto" }),
    "19 px",
  );
  expect(document.documentElement.style.getPropertyValue("--editor-size")).toBe(
    "19px",
  );
  expect(docs.writeSettings).toHaveBeenLastCalledWith(
    expect.objectContaining({ theme: "light", textSize: 19, autosave: false }),
  );

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog", { name: "Configurações" })).toBeNull();

  // The palette sees the same settings.
  await user.keyboard("{Meta>}p{/Meta}");
  expect(
    screen.getByRole("option", { name: "Ativar corretor ortográfico" }),
  ).toBeTruthy();
  await user.click(screen.getByRole("option", { name: "Desativar modo foco" }));
  await user.keyboard("{Meta>}p{/Meta}");
  await user.click(screen.getByRole("option", { name: "Configurações…" }));
  expect(
    (screen.getByRole("switch", { name: "Modo foco" }) as HTMLInputElement)
      .checked,
  ).toBe(false);
});

test("export commands show for an open document, and the whole Livro only inside one", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Um\n");
  docs.pickExportPath.mockResolvedValue("/saida/capitulos.html");
  const commands = async (query: string) => {
    await user.keyboard("{Meta>}p{/Meta}");
    await user.type(
      screen.getByRole("combobox", { name: "Buscar arquivos ou comandos" }),
      query,
    );
    const results = screen.queryByRole("listbox", { name: "Resultados" });
    const shown =
      results === null
        ? []
        : within(results)
            .queryAllByRole("option")
            .map((option) => option.textContent);
    await user.keyboard("{Escape}");
    return shown;
  };
  const sidebar = await openTestProject();
  expect(await commands(">exportar")).toEqual([]);

  await user.click(within(sidebar).getByRole("button", { name: "ideias" }));
  await screen.findByRole("heading", { name: "Um" });
  expect(await commands(">exportar")).toEqual([
    "Exportar como HTML…",
    "Exportar como PDF…",
    "Exportar como DOCX…",
  ]);

  docs.readSections.mockResolvedValue([{ folder: "capitulos", kind: "livro" }]);
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await user.keyboard("{Meta>}{Shift>}o{/Shift}{/Meta}");
  await waitFor(() => expect(docs.readSections).toHaveBeenCalledTimes(2));
  expect(await commands(">livro inteiro")).toEqual([
    "Exportar o Livro inteiro…",
  ]);

  await user.keyboard("{Meta>}p{/Meta}");
  await user.type(
    screen.getByRole("combobox", { name: "Buscar arquivos ou comandos" }),
    "livro inteiro{Enter}",
  );
  await user.type(
    screen.getByRole("combobox", { name: "Exportar o Livro como" }),
    "html{Enter}",
  );
  await waitFor(() =>
    expect(docs.writeExport).toHaveBeenCalledWith(
      "/saida/capitulos.html",
      expect.anything(),
    ),
  );
  expect(docs.pickExportPath).toHaveBeenCalledWith(
    "/livro/capitulos.html",
    "html",
  );
});

test("a change reported for a file left meanwhile does not replace the new one", async () => {
  const disk = captureDiskChanges();
  const user = userEvent.setup();
  docs.readMarkdown.mockResolvedValue("# Um\n");
  docs.writeMarkdown.mockResolvedValue();
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByRole("heading", { name: "Um" });

  // The refresh of the tree is slow; another file opens before it ends.
  let finishTree: (tree: typeof projectTree) => void = () => {};
  docs.listProject.mockImplementationOnce(
    () => new Promise((resolve) => (finishTree = resolve)),
  );
  docs.readMarkdown.mockResolvedValue("# Ideias\n");
  await disk.emit(["/livro/capitulos/um.md"]);
  await user.click(within(sidebar).getByRole("button", { name: "ideias" }));
  await screen.findByRole("heading", { name: "Ideias" });
  docs.readMarkdown.mockResolvedValue("# Um mudado\n");
  await act(async () => finishTree(projectTree));

  expect(screen.getByRole("heading", { name: "Ideias" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Um mudado" })).toBeNull();
  await user.keyboard("{Meta>}s{/Meta}");
  await waitFor(() => expect(docs.writeMarkdown).toHaveBeenCalled());
  for (const [target, text] of docs.writeMarkdown.mock.calls)
    expect([target, text]).not.toEqual([
      "/livro/capitulos/um.md",
      "# Ideias\n",
    ]);
});

test("images in the sidebar open in a viewer, not in the editor", async () => {
  const user = userEvent.setup();
  // jsdom has no blob URLs.
  Object.assign(URL, {
    createObjectURL: vi.fn(() => "blob:foto"),
    revokeObjectURL: vi.fn(),
  });
  docs.readImage.mockResolvedValue(new ArrayBuffer(4));
  docs.pickFolder.mockResolvedValue("/livro");
  docs.listProject.mockResolvedValue([
    ...projectTree,
    { kind: "image", name: "foto.png", path: "/livro/foto.png" },
  ]);
  render(<App />);
  await user.keyboard("{Meta>}{Shift>}o{/Shift}{/Meta}");
  const sidebar = await screen.findByRole("navigation", { name: "Projeto" });

  await user.click(within(sidebar).getByRole("button", { name: "foto.png" }));
  const viewer = await screen.findByRole("dialog", { name: "foto.png" });
  expect(docs.readImage).toHaveBeenCalledWith("/livro", "/livro/foto.png");
  expect(
    await within(viewer).findByRole("img", { name: "foto.png" }),
  ).toBeTruthy();
  expect(docs.readMarkdown).not.toHaveBeenCalled();

  await user.click(
    within(viewer).getByRole("button", { name: "Mostrar no Finder" }),
  );
  expect(vi.mocked(revealItemInDir)).toHaveBeenCalledWith("/livro/foto.png");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog", { name: "foto.png" })).toBeNull();
});

function chooseAppMenu(text: string) {
  const calls = vi.mocked(setAppMenu).mock.calls;
  const entry = calls[calls.length - 1][0].find(
    (e) => e !== "separator" && e.text === text,
  );
  if (entry === undefined || entry === "separator" || "items" in entry)
    throw new Error(`menu item not found: ${text}`);
  act(() => entry.action());
}

test("Cmd+click opens a file in a new tab; each tab keeps its text and undo", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockImplementation((p) =>
    Promise.resolve(p.endsWith("um.md") ? "Um\n" : "Ideias\n"),
  );
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByText("Um");
  await typeAtEnd(user, " mais");

  await user.keyboard("{Meta>}");
  await user.click(within(sidebar).getByRole("button", { name: "ideias" }));
  await user.keyboard("{/Meta}");
  await screen.findByText("Ideias");
  // Leaving a tab saves it.
  expect(docs.writeMarkdown).toHaveBeenCalledWith(
    "/livro/capitulos/um.md",
    "Um mais\n",
  );
  const tabs = screen.getByRole("tablist", { name: "Abas" });
  expect(
    within(tabs)
      .getAllByRole("tab")
      .map((t) => t.textContent),
  ).toEqual(["um.md", "ideias.md"]);

  // A plain click on an open file goes to its tab instead of opening it twice.
  docs.readMarkdown.mockResolvedValue("Um mais\n");
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByText("Um mais");
  expect(within(tabs).getAllByRole("tab")).toHaveLength(2);
  expect(
    within(tabs)
      .getByRole("tab", { name: "um.md" })
      .getAttribute("aria-selected"),
  ).toBe("true");
  // The typing is still in this tab's undo history.
  const dom = screen.getByRole("textbox", { name: "Editor" });
  act(() => {
    (dom as HTMLElement & { editor: Editor }).editor.commands.undo();
  });
  expect(screen.getByText("Um")).toBeTruthy();
});

test("Ctrl+Tab and Cmd+1 switch tabs; Cmd+T opens an empty one", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockImplementation((p) =>
    Promise.resolve(p.endsWith("um.md") ? "Um\n" : "Ideias\n"),
  );
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByText("Um");
  await user.keyboard("{Meta>}t{/Meta}");
  await screen.findByRole("tab", { name: "Sem título" });
  await user.click(within(sidebar).getByRole("button", { name: "ideias" }));
  await screen.findByText("Ideias");
  const names = () => screen.getAllByRole("tab").map((t) => t.textContent);
  // The new tab's untitled document was replaced by the file.
  expect(names()).toEqual(["um.md", "ideias.md"]);

  await user.keyboard("{Control>}{Tab}{/Control}");
  await screen.findByText("Um");
  await user.keyboard("{Meta>}2{/Meta}");
  await screen.findByText("Ideias");
});

test("Fechar aba shows the next tab; closing the last goes to the project home", async () => {
  const user = userEvent.setup();
  docs.readMarkdown.mockImplementation((p) =>
    Promise.resolve(p.endsWith("um.md") ? "Um\n" : "Ideias\n"),
  );
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByText("Um");
  await user.keyboard("{Meta>}");
  await user.click(within(sidebar).getByRole("button", { name: "ideias" }));
  await user.keyboard("{/Meta}");
  await screen.findByText("Ideias");

  // The tab's own close button, on a tab in the background.
  await user.click(screen.getByRole("button", { name: "Fechar um.md" }));
  expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
    "ideias.md",
  ]);
  expect(screen.getByText("Ideias")).toBeTruthy();

  chooseAppMenu("Fechar aba");
  await waitFor(() => expect(screen.queryByRole("tab")).toBeNull());
  // The editor is hidden behind the project's home page.
  expect(screen.queryByRole("textbox", { name: "Editor" })).toBeNull();
});

test("a project reopens with its tabs, the active one shown", async () => {
  localStorage.setItem("ogam.lastProject", "/livro");
  localStorage.setItem(
    "ogam.tabs:/livro",
    JSON.stringify({
      paths: ["/livro/capitulos/um.md", "/livro/sumiu.md", "/livro/ideias.md"],
      active: "/livro/ideias.md",
    }),
  );
  docs.listProject.mockResolvedValue(projectTree);
  docs.readMarkdown.mockImplementation((p) =>
    Promise.resolve(p.endsWith("um.md") ? "Um\n" : "Ideias\n"),
  );
  render(<App />);

  await screen.findByText("Ideias");
  // A file that no longer exists does not come back.
  expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
    "um.md",
    "ideias.md",
  ]);
  expect(docs.readMarkdown).not.toHaveBeenCalledWith("/livro/capitulos/um.md");
  await userEvent.click(screen.getByRole("tab", { name: "um.md" }));
  await screen.findByText("Um");
});

/** A DataTransfer stand-in carrying `data` by type. */
function transfer(data: Record<string, string>) {
  return {
    types: Object.keys(data),
    getData: (type: string) => data[type] ?? "",
    setData: vi.fn(),
    effectAllowed: "",
  };
}

async function runCommand(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  await user.keyboard("{Meta>}p{/Meta}");
  await user.type(
    screen.getByRole("combobox", { name: "Buscar arquivos ou comandos" }),
    `>${name}`,
  );
  await user.keyboard("{Enter}");
}

async function openBothFiles(user: ReturnType<typeof userEvent.setup>) {
  docs.readMarkdown.mockImplementation((p) =>
    Promise.resolve(p.endsWith("um.md") ? "Um\n" : "Ideias\n"),
  );
  const sidebar = await openTestProject();
  await user.click(within(sidebar).getByRole("button", { name: "um" }));
  await screen.findByText("Um");
  return sidebar;
}

const tabNames = () => screen.getAllByRole("tab").map((t) => t.textContent);

test("dragging a tab reorders the tabs; dropping a sidebar file there opens it at that place", async () => {
  const user = userEvent.setup();
  const sidebar = await openBothFiles(user);
  await user.keyboard("{Meta>}");
  await user.click(within(sidebar).getByRole("button", { name: "ideias" }));
  await user.keyboard("{/Meta}");
  await screen.findByText("Ideias");

  const tab = (name: string) =>
    screen.getByRole("tab", { name }).parentElement as HTMLElement;
  const moving = transfer({ "application/x-ogam-tab": "" });
  fireEvent.dragStart(tab("ideias.md"), { dataTransfer: moving });
  const id = String((moving.setData.mock.calls[0] as [string, string])[1]);
  const dropped = transfer({ "application/x-ogam-tab": id });
  fireEvent.dragOver(tab("um.md"), { dataTransfer: dropped });
  fireEvent.drop(tab("um.md"), { dataTransfer: dropped });
  expect(tabNames()).toEqual(["ideias.md", "um.md"]);
  // The tab order is kept for the next time the project opens.
  expect(
    JSON.parse(localStorage.getItem("ogam.tabs:/livro") ?? "{}").paths,
  ).toEqual(["/livro/ideias.md", "/livro/capitulos/um.md"]);

  // A sidebar file dropped before the first tab: already open, it moves and gets the focus.
  const file = transfer({
    "text/plain": "/livro/capitulos/um.md",
    "application/x-ogam-file": "/livro/capitulos/um.md",
  });
  fireEvent.dragOver(tab("ideias.md"), { dataTransfer: file });
  fireEvent.drop(tab("ideias.md"), { dataTransfer: file });
  await waitFor(() => expect(tabNames()).toEqual(["um.md", "ideias.md"]));
  await waitFor(() =>
    expect(
      screen.getByRole("tab", { name: "um.md" }).getAttribute("aria-selected"),
    ).toBe("true"),
  );
});

test("dragging a sidebar file onto the tab bar opens it in a new tab", async () => {
  const user = userEvent.setup();
  const sidebar = await openBothFiles(user);
  const data = transfer({});
  fireEvent.dragStart(
    within(sidebar)
      .getByRole("button", { name: "ideias" })
      .closest("li") as HTMLElement,
    { dataTransfer: data },
  );
  expect(data.setData).toHaveBeenCalledWith(
    "application/x-ogam-file",
    "/livro/ideias.md",
  );

  const bar = screen.getByRole("tablist", { name: "Abas" });
  const dropped = transfer({ "application/x-ogam-file": "/livro/ideias.md" });
  fireEvent.dragOver(bar, { dataTransfer: dropped });
  fireEvent.drop(bar, { dataTransfer: dropped });
  await screen.findByText("Ideias");
  expect(tabNames()).toEqual(["um.md", "ideias.md"]);
});

test("a split shows two documents; the focus follows the pane and closing one keeps its tab", async () => {
  const user = userEvent.setup();
  const sidebar = await openBothFiles(user);
  await runCommand(user, "Dividir à direita");
  await waitFor(() =>
    expect(screen.getAllByRole("textbox", { name: "Editor" })).toHaveLength(2),
  );
  // The new pane takes a file from the sidebar; the first keeps showing its own.
  await user.click(within(sidebar).getByRole("button", { name: "ideias" }));
  await screen.findByText("Ideias");
  expect(screen.getByText("Um")).toBeTruthy();
  expect(tabNames()).toEqual(["um.md", "ideias.md"]);
  const [left, right] = screen.getAllByRole("textbox", { name: "Editor" });
  expect(right.textContent).toBe("Ideias");

  // Typing in the left pane focuses it; leaving the right one saved nothing new.
  await user.click(left);
  await waitFor(() =>
    expect(
      screen.getByRole("tab", { name: "um.md" }).getAttribute("aria-selected"),
    ).toBe("true"),
  );
  act(() => {
    (left as HTMLElement & { editor: Editor }).editor.commands.focus("end");
  });
  await user.keyboard(" mais");
  await user.click(right);
  await waitFor(() =>
    expect(docs.writeMarkdown).toHaveBeenCalledWith(
      "/livro/capitulos/um.md",
      "Um mais\n",
    ),
  );
  expect(
    screen
      .getByRole("tab", { name: "ideias.md" })
      .getAttribute("aria-selected"),
  ).toBe("true");

  // Keyboard resizing of the divider.
  const divider = screen.getByRole("separator", {
    name: "Redimensionar painéis",
  });
  expect(divider.getAttribute("aria-valuenow")).toBe("50");
  fireEvent.keyDown(divider, { key: "ArrowRight" });
  expect(divider.getAttribute("aria-valuenow")).toBe("55");

  // The disk now has what was saved.
  docs.readMarkdown.mockImplementation((p) =>
    Promise.resolve(p.endsWith("um.md") ? "Um mais\n" : "Ideias\n"),
  );
  await user.click(screen.getByRole("button", { name: "Fechar painel 2" }));
  await waitFor(() =>
    expect(screen.getAllByRole("textbox", { name: "Editor" })).toHaveLength(1),
  );
  // The tab of the closed pane stays, hidden.
  expect(tabNames()).toEqual(["um.md", "ideias.md"]);
  expect(screen.getByText("Um mais")).toBeTruthy();
});

test("a file dropped on the right edge of the text opens beside it, up to three panes", async () => {
  const user = userEvent.setup();
  await openBothFiles(user);
  const pane = screen
    .getByRole("textbox", { name: "Editor" })
    .closest("section") as HTMLElement;
  const dropped = transfer({ "application/x-ogam-file": "/livro/ideias.md" });
  // jsdom has no layout: the pane is given a box.
  pane.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  const over = createEvent.dragOver(pane, { dataTransfer: dropped });
  // jsdom's drag events carry no coordinates.
  Object.defineProperty(over, "clientX", { value: 90 });
  fireEvent(pane, over);
  const zone = screen.getByTestId("pane-drop");
  expect(zone.textContent).toBe("Abrir à direita");
  fireEvent.drop(zone, { dataTransfer: dropped });
  await waitFor(() =>
    expect(screen.getAllByRole("textbox", { name: "Editor" })).toHaveLength(2),
  );
  expect(
    screen
      .getAllByRole("textbox", { name: "Editor" })
      .map((e) => e.textContent),
  ).toEqual(["Um", "Ideias"]);

  await runCommand(user, "Dividir à direita");
  await waitFor(() =>
    expect(screen.getAllByRole("textbox", { name: "Editor" })).toHaveLength(3),
  );
  await user.keyboard("{Meta>}p{/Meta}");
  await user.type(
    screen.getByRole("combobox", { name: "Buscar arquivos ou comandos" }),
    ">Dividir",
  );
  expect(
    screen.queryByRole("option", { name: /Dividir à direita/ }),
  ).toBeNull();
});

test("the spell checker switched in one pane applies to the others", async () => {
  const user = userEvent.setup();
  await openBothFiles(user);
  await runCommand(user, "Dividir à direita");
  await waitFor(() =>
    expect(screen.getAllByRole("textbox", { name: "Editor" })).toHaveLength(2),
  );
  await runCommand(user, "corretor");
  await waitFor(() =>
    expect(
      screen
        .getAllByRole("textbox", { name: "Editor" })
        .map((e) => e.getAttribute("spellcheck")),
    ).toEqual(["false", "false"]),
  );
});
