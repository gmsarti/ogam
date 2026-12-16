import { invoke } from "@tauri-apps/api/core";
import { join } from "@tauri-apps/api/path";
import { open, save } from "@tauri-apps/plugin-dialog";

const markdownFilter = [{ name: "Markdown", extensions: ["md"] }];

export function pickMarkdownFile(): Promise<string | null> {
  return open({ multiple: false, directory: false, filters: markdownFilter });
}

export async function pickSavePath(
  folder: string | null,
): Promise<string | null> {
  const name = "Sem título.md";
  const defaultPath = folder === null ? name : await join(folder, name);
  return save({ filters: markdownFilter, defaultPath });
}

export function pickFolder(): Promise<string | null> {
  return open({ multiple: false, directory: true });
}

export type ProjectEntry =
  | { kind: "file"; name: string; path: string }
  | { kind: "folder"; name: string; path: string; children: ProjectEntry[] };

export function listProject(root: string): Promise<ProjectEntry[]> {
  return invoke<ProjectEntry[]>("list_project", { root });
}

export function readMarkdown(path: string): Promise<string> {
  return invoke<string>("read_markdown", { path });
}

export async function writeMarkdown(
  path: string,
  content: string,
): Promise<void> {
  await invoke("write_markdown", { path, content });
}

export type SectionKind =
  "diario" | "livro" | "verbete" | "projeto" | "fichamento";

export interface Section {
  folder: string;
  kind: SectionKind;
}

export function readSections(root: string): Promise<Section[]> {
  return invoke<Section[]>("read_sections", { root });
}

export async function addSection(
  root: string,
  section: Section,
): Promise<void> {
  await invoke("add_section", { root, section });
}

export async function removeSection(
  root: string,
  folder: string,
): Promise<void> {
  await invoke("remove_section", { root, folder });
}

/** Opens `<folder>/<date>.md`, creating it with a title if it doesn't exist. */
export async function createDailyNote(
  root: string,
  folder: string,
  date: string,
): Promise<string> {
  const path = await join(root, folder, `${date}.md`);
  await invoke("create_markdown", { path, content: `# ${date}\n` });
  return path;
}
