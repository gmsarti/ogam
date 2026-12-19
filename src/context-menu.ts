import { Menu } from "@tauri-apps/api/menu";

export type MenuEntry =
  | { text: string; action: () => void; accelerator?: string }
  | { text: string; items: MenuEntry[] }
  | "separator";

type Predefined =
  | "Separator"
  | "Services"
  | "Hide"
  | "HideOthers"
  | "ShowAll"
  | "Quit"
  | "Undo"
  | "Redo"
  | "Cut"
  | "Copy"
  | "Paste"
  | "SelectAll"
  | "Minimize"
  | "Maximize"
  | "Fullscreen";

type MenuOption =
  | { text: string; action: () => void; accelerator?: string }
  | { text: string; items: MenuOption[] }
  | { item: Predefined };

const item = (name: Predefined): MenuOption => ({ item: name });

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

/**
 * Replaces the app's menu bar: the standard macOS menus plus Ogam's
 * "Arquivo" items, which close the tab and the window themselves. Edit keeps Copy/Paste/Undo working in the webview.
 */
export async function setAppMenu(file: MenuEntry[]): Promise<void> {
  const menu = await Menu.new({
    items: [
      {
        text: "Ogam",
        items: [
          item("Services"),
          item("Separator"),
          item("Hide"),
          item("HideOthers"),
          item("ShowAll"),
          item("Separator"),
          item("Quit"),
        ],
      },
      {
        text: "Arquivo",
        // No predefined "Close Window": its Cmd+W would close the window, not the tab.
        items: file.map(toOption),
      },
      {
        text: "Editar",
        items: [
          item("Undo"),
          item("Redo"),
          item("Separator"),
          item("Cut"),
          item("Copy"),
          item("Paste"),
          item("SelectAll"),
        ],
      },
      {
        text: "Janela",
        items: [item("Minimize"), item("Maximize"), item("Fullscreen")],
      },
    ],
  });
  await menu.setAsAppMenu();
}
