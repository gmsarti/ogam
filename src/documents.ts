import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";

const markdownFilter = [{ name: "Markdown", extensions: ["md"] }];

export function pickMarkdownFile(): Promise<string | null> {
  return open({ multiple: false, directory: false, filters: markdownFilter });
}

export function pickSavePath(): Promise<string | null> {
  return save({ filters: markdownFilter, defaultPath: "Sem título.md" });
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
