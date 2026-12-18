import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as documents from "./documents";
import { versionLabel } from "./version-label";
import { Versions } from "./Versions";

vi.mock("./documents", () => ({
  listVersions: vi.fn(),
  readVersion: vi.fn(),
}));
const docs = vi.mocked(documents);

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

// UTC ids for the local times below, whatever the test machine's time zone.
function idAt(local: Date): string {
  return local
    .toISOString()
    .slice(0, 19)
    .replace(/[-:]/g, "")
    .replace("T", "-");
}

const run = async (action: () => Promise<void>) => action();

function renderVersions(restore = vi.fn(() => Promise.resolve())) {
  const close = vi.fn();
  render(
    <Versions
      root="/livro"
      path="/livro/um.md"
      restore={restore}
      run={run}
      close={close}
    />,
  );
  return { restore, close };
}

test("labels versions by local day and time", () => {
  const now = new Date(2026, 11, 18, 20, 0);
  expect(versionLabel(idAt(new Date(2026, 11, 18, 14, 32)), now)).toBe(
    "hoje, 14:32",
  );
  expect(versionLabel(idAt(new Date(2026, 11, 17, 9, 10)), now)).toBe(
    "ontem, 09:10",
  );
  expect(versionLabel(idAt(new Date(2026, 11, 12, 18, 5)), now)).toBe(
    "12 dez, 18:05",
  );
  expect(versionLabel(idAt(new Date(2025, 0, 3, 7, 0)), now)).toBe(
    "3 jan 2025, 07:00",
  );
});

test("lists versions newest first, previews and restores the selected one", async () => {
  const user = userEvent.setup();
  docs.listVersions.mockResolvedValue([
    { id: "20261218-143200", words: 3 },
    { id: "20261217-091000", words: 1 },
  ]);
  docs.readVersion.mockImplementation((_root, _path, id) =>
    Promise.resolve(id === "20261218-143200" ? "# Novo texto\n" : "# Velho\n"),
  );
  const { restore, close } = renderVersions();

  const options = await screen.findAllByRole("option");
  expect(options.map((o) => o.textContent)).toEqual([
    expect.stringContaining("3 palavras"),
    expect.stringContaining("1 palavra"),
  ]);
  expect(docs.listVersions).toHaveBeenCalledWith("/livro", "/livro/um.md");
  await waitFor(() =>
    expect(screen.getByLabelText("Prévia").textContent).toBe("# Novo texto\n"),
  );

  await user.click(options[1]);
  await waitFor(() =>
    expect(screen.getByLabelText("Prévia").textContent).toBe("# Velho\n"),
  );
  expect(docs.readVersion).toHaveBeenCalledWith(
    "/livro",
    "/livro/um.md",
    "20261217-091000",
  );

  await user.click(
    screen.getByRole("button", { name: "Restaurar esta versão" }),
  );
  expect(restore).toHaveBeenCalledWith("# Velho\n");
  expect(close).toHaveBeenCalled();
});

test("shows the empty state and closes with Esc", async () => {
  const user = userEvent.setup();
  docs.listVersions.mockResolvedValue([]);
  const { restore, close } = renderVersions();

  expect(
    await screen.findByText(/Ainda não há versões anteriores deste arquivo/),
  ).toBeTruthy();
  const button = screen.getByRole("button", { name: "Restaurar esta versão" });
  expect((button as HTMLButtonElement).disabled).toBe(true);

  expect(document.activeElement).toBe(screen.getByRole("dialog"));
  await user.keyboard("{Escape}");
  expect(close).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Fechar" }));
  expect(close).toHaveBeenCalledTimes(2);
  expect(restore).not.toHaveBeenCalled();
});
