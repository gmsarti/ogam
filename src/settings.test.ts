import { beforeEach, expect, test, vi } from "vitest";
import * as documents from "./documents";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  sanitize,
  settings,
  updateSettings,
} from "./settings";

// jsdom has no matchMedia; the system here prefers light.
vi.hoisted(() => {
  window.matchMedia = (query: string) =>
    ({ matches: false, media: query, addEventListener: () => {} }) as never;
});
vi.mock("./documents", () => ({
  readSettings: vi.fn(),
  writeSettings: vi.fn(() => Promise.resolve()),
}));
const docs = vi.mocked(documents);

beforeEach(async () => {
  localStorage.clear();
  updateSettings(DEFAULT_SETTINGS);
  // Let the reset's write land before the mocks are cleared.
  await new Promise((resolve) => setTimeout(resolve));
  vi.clearAllMocks();
});

test("the first start builds the file from the old localStorage preferences", async () => {
  docs.readSettings.mockResolvedValue(null);
  localStorage.setItem("ogam.prefs.autosave", "false");
  localStorage.setItem("ogam.prefs.typography", "false");
  localStorage.setItem("ogam.prefs.focus", "true");
  localStorage.setItem("ogam.prefs.dailyGoal", "1000");
  await loadSettings();
  const migrated = {
    ...DEFAULT_SETTINGS,
    autosave: false,
    typography: false,
    focus: true,
    dailyGoal: 1000,
  };
  expect(settings()).toEqual(migrated);
  await vi.waitFor(() =>
    expect(docs.writeSettings).toHaveBeenCalledWith(migrated),
  );
});

test("an existing file wins and is not rewritten; bad values fall back", async () => {
  localStorage.setItem("ogam.prefs.autosave", "false");
  docs.readSettings.mockResolvedValue({
    theme: "light",
    font: "comic",
    textSize: 17,
    dailyGoal: -3,
    spellcheck: "no",
    other: 1,
  });
  await loadSettings();
  expect(settings()).toEqual({
    ...DEFAULT_SETTINGS,
    theme: "light",
    textSize: 17,
  });
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(docs.writeSettings).not.toHaveBeenCalled();
});

test("an invalid file (read as empty) means defaults", () => {
  expect(sanitize({})).toEqual(DEFAULT_SETTINGS);
});

test("updates apply the appearance and are saved", async () => {
  updateSettings({ theme: "system", font: "serif", textSize: 21 });
  const root = document.documentElement;
  expect(root.dataset.theme).toBe("light");
  expect(root.style.getPropertyValue("--editor-font")).toContain("serif");
  expect(root.style.getPropertyValue("--editor-size")).toBe("21px");
  await vi.waitFor(() =>
    expect(docs.writeSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ theme: "system", font: "serif", textSize: 21 }),
    ),
  );
});
