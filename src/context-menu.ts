import { Menu } from "@tauri-apps/api/menu";

export type MenuEntry =
  | { text: string; action: () => void }
  | { text: string; items: MenuEntry[] }
  | "separator";

type MenuOption =
  | { text: string; action: () => void }
  | { text: string; items: MenuOption[] }
  | { item: "Separator" };

function toOption(entry: MenuEntry): MenuOption {
  if (entry === "separator") return { item: "Separator" };
  if ("items" in entry)
    return { text: entry.text, items: entry.items.map(toOption) };
  return entry;
}

/** Shows a native context menu at the mouse position. */
export async function showMenu(entries: MenuEntry[]): Promise<void> {
  const menu = await Menu.new({ items: entries.map(toOption) });
  await menu.popup();
}
