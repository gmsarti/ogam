import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { join } from "@tauri-apps/api/path";
import { open, save } from "@tauri-apps/plugin-dialog";
import type { SearchQuery } from "./search";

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

/** Where to write an export; `defaultPath` already has the extension. */
export function pickExportPath(
  defaultPath: string,
  extension: "html" | "docx",
): Promise<string | null> {
  const name = extension === "html" ? "HTML" : "Word";
  return save({ filters: [{ name, extensions: [extension] }], defaultPath });
}

/** Writes an exported `.html` or `.docx` file. */
export async function writeExport(
  path: string,
  bytes: Uint8Array,
): Promise<void> {
  // shortcut: bytes travel as a JSON number array (~4x their size), like saveAsset; switch to a raw IPC body if big books feel slow
  await invoke("write_export", { path, bytes: Array.from(bytes) });
}

export function pickFolder(): Promise<string | null> {
  return open({ multiple: false, directory: true });
}

export type ProjectEntry =
  | { kind: "file"; name: string; path: string }
  | { kind: "image"; name: string; path: string }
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
  /** Livro: manual order, paths relative to the folder. */
  order?: string[];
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

/** Creates `<root>/<file>` (`/`-separated) and its folders; an existing file is left untouched. */
export async function createMarkdown(
  root: string,
  file: string,
  content: string,
): Promise<void> {
  const path = await join(root, ...file.split("/"));
  await invoke("create_markdown", { path, content });
}

export function createFile(
  root: string,
  folder: string,
  name: string,
): Promise<string> {
  return invoke<string>("create_file", { root, folder, name });
}

export function createFolder(
  root: string,
  folder: string,
  name: string,
): Promise<string> {
  return invoke<string>("create_folder", { root, folder, name });
}

export function renameEntry(
  root: string,
  path: string,
  name: string,
): Promise<string> {
  return invoke<string>("rename_entry", { root, path, name });
}

export function duplicateFile(root: string, path: string): Promise<string> {
  return invoke<string>("duplicate_file", { root, path });
}

export async function trashEntry(root: string, path: string): Promise<void> {
  await invoke("trash_entry", { root, path });
}

export function moveEntry(
  root: string,
  path: string,
  folder: string,
): Promise<string> {
  return invoke<string>("move_entry", { root, path, folder });
}

export async function setOrder(
  root: string,
  folder: string,
  order: string[],
): Promise<void> {
  await invoke("set_order", { root, folder, order });
}

export interface Comment {
  id: string;
  /** Path relative to the project root. */
  file: string;
  quote: string;
  prefix: string;
  suffix: string;
  body: string;
  author: string;
  /** ISO timestamp. */
  created: string;
  resolved: boolean;
}

export type NewComment = Pick<Comment, "quote" | "prefix" | "suffix" | "body">;

export function readComments(root: string, path: string): Promise<Comment[]> {
  return invoke<Comment[]>("read_comments", { root, path });
}

export function addComment(
  root: string,
  path: string,
  comment: NewComment,
): Promise<Comment> {
  return invoke<Comment>("add_comment", { root, path, comment });
}

export async function setCommentResolved(
  root: string,
  id: string,
  resolved: boolean,
): Promise<void> {
  await invoke("set_comment_resolved", { root, id, resolved });
}

export async function deleteComment(root: string, id: string): Promise<void> {
  await invoke("delete_comment", { root, id });
}

/** One occurrence: its 1-based line, split around the match. */
export interface SearchMatch {
  line: number;
  before: string;
  text: string;
  after: string;
  /** Inside a `[[link]]` up to its `|`: replacing there changes where it points. */
  link: boolean;
}

export interface SearchResults {
  files: { path: string; matches: SearchMatch[] }[];
  /** More matches exist than the ones returned. */
  truncated: boolean;
}

export function searchProject(
  root: string,
  query: SearchQuery,
): Promise<SearchResults> {
  return invoke<SearchResults>("search_project", { root, query });
}

export interface Replaced {
  count: number;
  /** Occurrences left alone because they are inside a link. */
  kept: number;
  /** Each changed file and the version holding its text from before. */
  versions: { path: string; id: string }[];
}

/** Replaces in `file`, or in every file of the project when null; in link targets only when `links`. */
export function replaceInProject(
  root: string,
  query: SearchQuery,
  replacement: string,
  file: string | null,
  links: boolean,
): Promise<Replaced> {
  return invoke<Replaced>("replace_in_project", {
    root,
    query,
    replacement,
    file,
    links,
  });
}

/** Saves an image in `assets/` for `file`; returns the path to write in it, relative to `file`. */
export function saveAsset(
  root: string | null,
  file: string,
  name: string,
  bytes: Uint8Array,
): Promise<string> {
  // shortcut: bytes travel as a JSON number array (~4x their size); switch to a raw IPC body if big images feel slow
  return invoke<string>("save_asset", {
    root,
    file,
    name,
    bytes: Array.from(bytes),
  });
}

/** The bytes of the image at `src`, relative to `file`. */
/** The bytes of an image file of the project (for the image viewer). */
export function readImage(root: string, path: string): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("read_image", { root, path });
}

export function readAsset(
  root: string | null,
  file: string,
  src: string,
): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("read_asset", { root, file, src });
}

/** The other files with a `[[link]]` to `path`, each link with its line. */
export function backlinks(
  root: string,
  path: string,
): Promise<SearchResults["files"]> {
  return invoke<SearchResults["files"]>("backlinks", { root, path });
}

/** The unsaved text of the open document, kept in the app's data folder. */
export interface Recovery {
  /** Where the document belongs; null for an untitled one. */
  path: string | null;
  content: string;
  /** Milliseconds since the epoch. */
  saved: number;
}

export function readRecovery(): Promise<Recovery | null> {
  return invoke<Recovery | null>("read_draft");
}

export async function writeRecovery(
  path: string | null,
  content: string,
): Promise<void> {
  const draft: Recovery = { path, content, saved: Date.now() };
  await invoke("write_draft", { draft });
}

export async function deleteRecovery(): Promise<void> {
  await invoke("delete_draft");
}

/** Watches a project folder or a file for changes made outside the app; null stops. */
export async function watchPath(path: string | null): Promise<void> {
  await invoke("watch_path", { path });
}

/** Calls `handler` with the paths changed on disk (batched by the backend). */
export function onDiskChange(
  handler: (paths: string[]) => void,
): Promise<UnlistenFn> {
  return listen<string[]>("disk-changed", (event) => handler(event.payload));
}

/** A local copy of a project file; `id` is its UTC time as `YYYYMMDD-HHMMSS`. */
export interface Version {
  id: string;
  words: number;
}

/** Copies the saved file into `.ogam/versions/`, at most every 5 minutes unless `force`. */
export async function snapshotVersion(
  root: string,
  path: string,
  force: boolean,
): Promise<void> {
  await invoke("snapshot_version", { root, path, force });
}

/** Newest first. */
export function listVersions(root: string, path: string): Promise<Version[]> {
  return invoke<Version[]>("list_versions", { root, path });
}

export function readVersion(
  root: string,
  path: string,
  id: string,
): Promise<string> {
  return invoke<string>("read_version", { root, path, id });
}

/** A project file with tags in its frontmatter, as first written. */
export interface FileTags {
  path: string;
  tags: string[];
}

export function readTags(root: string): Promise<FileTags[]> {
  return invoke<FileTags[]>("read_tags", { root });
}

/** The app's settings file; null when it does not exist yet. */
export function readSettings(): Promise<Record<string, unknown> | null> {
  return invoke<Record<string, unknown> | null>("read_settings");
}

export async function writeSettings(
  settings: Record<string, unknown>,
): Promise<void> {
  await invoke("write_settings", { settings });
}
