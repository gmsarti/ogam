import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { Palette } from "./Palette";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

test("bolds the matched characters and marks the active row", async () => {
  render(
    <Palette
      root="/p"
      entries={[
        { kind: "file", name: "Helena.md", path: "/p/Helena.md" },
        { kind: "image", name: "mapa.png", path: "/p/mapa.png" },
      ]}
      recent={[]}
      commands={[]}
      openFile={() => {}}
      close={() => {}}
    />,
  );
  await userEvent.type(screen.getByRole("combobox"), "hel");
  const option = screen.getByRole("option", { selected: true });
  expect(option.textContent).toBe("Helena");
  expect(
    [...option.querySelectorAll("mark")].map((m) => m.textContent),
  ).toEqual(["H", "e", "l"]);
  expect(option.className).toContain("bg-accent/15");
});

const entries = [
  { kind: "file" as const, name: "Helena.md", path: "/p/Helena.md" },
];

function renderPalette(props: Partial<Parameters<typeof Palette>[0]> = {}) {
  return render(
    <Palette
      root="/p"
      entries={entries}
      recent={[]}
      commands={[
        { label: "Salvar", shortcut: "⌘S", run: () => {} },
        { id: "focus", label: "Ativar modo foco", run: () => {} },
        { label: "Configurações…", run: () => {} },
      ]}
      openFile={() => {}}
      close={() => {}}
      suggested={["focus"]}
      {...props}
    />,
  );
}

const shown = () =>
  screen.getAllByRole("option").map((o) => o.textContent ?? "");

test("> lists only the commands, with their shortcuts", async () => {
  renderPalette();
  await userEvent.type(screen.getByRole("combobox"), ">");
  expect(shown()).toEqual(["Ativar modo foco", "Salvar⌘S", "Configurações…"]);
  const save = screen.getByRole("option", { name: "Salvar" });
  expect(save.getAttribute("aria-keyshortcuts")).toBe("Meta+S");
});

test("the empty palette suggests commands and remembers the ones run", async () => {
  const { unmount } = renderPalette();
  expect(screen.getByText("Sugeridos")).toBeTruthy();
  expect(shown()).toEqual([
    "Ativar modo foco",
    "Helena",
    "Salvar⌘S",
    "Configurações…",
  ]);
  await userEvent.type(screen.getByRole("combobox"), "config{Enter}");
  unmount();

  // The label of a toggle flips; its id keeps it among the recents.
  renderPalette({
    commands: [
      { id: "focus", label: "Desativar modo foco", run: () => {} },
      { label: "Configurações…", run: () => {} },
    ],
  });
  expect(screen.getByText("Comandos recentes")).toBeTruthy();
  expect(shown()).toEqual(["Configurações…", "Desativar modo foco", "Helena"]);
});

test("a corrupt list of recent commands is ignored", () => {
  localStorage.setItem("ogam.recentCommands", "{nope");
  renderPalette();
  expect(screen.queryByText("Comandos recentes")).toBeNull();
});

test("a query offers to search the project or create a document with it", async () => {
  const searchProject = vi.fn();
  const createDocument = vi.fn();
  renderPalette({ searchProject, createDocument });
  await userEvent.type(screen.getByRole("combobox"), "Mar");
  expect(shown().slice(-2)).toEqual([
    "Buscar “Mar” no projeto⌘⇧F",
    "Criar documento “Mar”",
  ]);
  await userEvent.click(
    screen.getByRole("option", { name: "Buscar “Mar” no projeto" }),
  );
  expect(searchProject).toHaveBeenCalledWith("Mar");

  cleanup();
  renderPalette({ searchProject, createDocument });
  await userEvent.type(screen.getByRole("combobox"), "Mar{ArrowUp}{Enter}");
  expect(createDocument).toHaveBeenCalledWith("Mar");
  // A file with that name exists: nothing to create.
  cleanup();
  renderPalette({ searchProject, createDocument });
  await userEvent.type(screen.getByRole("combobox"), "helena");
  expect(screen.queryByRole("option", { name: /Criar documento/ })).toBeNull();
});
