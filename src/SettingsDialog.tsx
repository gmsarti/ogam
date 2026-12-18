import type { Editor } from "@tiptap/react";
import type { ReactNode } from "react";
import { setSpellcheck } from "./spellcheck";
import {
  FONTS,
  TEXT_SIZES,
  THEMES,
  updateSettings,
  useSettings,
  type Settings,
} from "./settings";
import { toggleWritingMode, type WritingMode } from "./writing-modes";

const MODES: [WritingMode, string][] = [
  ["typography", "Tipografia automática"],
  ["focus", "Modo foco"],
  ["typewriter", "Modo máquina de escrever"],
];
const THEME_NAMES: Record<Settings["theme"], string> = {
  dark: "Escuro",
  light: "Claro",
  system: "Sistema",
};
const FONT_NAMES: Record<Settings["font"], string> = {
  serif: "Serifada",
  sans: "Sem serifa",
  mono: "Mono",
};

const field =
  "rounded border border-line bg-canvas px-2 py-1 text-ink outline-none focus:border-accent";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-4 px-4 py-2">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  autoFocus,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  autoFocus?: boolean;
}) {
  return (
    <Row label={label}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-accent"
      />
    </Row>
  );
}

const heading = "px-4 pt-3 pb-1 text-xs font-semibold text-muted uppercase";

/** Geral and Aparência; every change applies and is saved at once. */
export function SettingsDialog({
  editor,
  close,
}: {
  editor: Editor;
  close: () => void;
}) {
  const settings = useSettings();
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[15vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Configurações"
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          close();
        }}
        className="w-full max-w-xl overflow-hidden rounded-lg border border-line bg-surface text-sm shadow-2xl"
      >
        <section aria-labelledby="settings-general">
          <h2 id="settings-general" className={heading}>
            Geral
          </h2>
          <Toggle
            label="Salvamento automático"
            autoFocus
            checked={settings.autosave}
            onChange={(autosave) => updateSettings({ autosave })}
          />
          <Toggle
            label="Corretor ortográfico"
            checked={settings.spellcheck}
            onChange={(on) =>
              editor.view.dispatch(setSpellcheck(editor.state, on))
            }
          />
          {MODES.map(([mode, label]) => (
            <Toggle
              key={mode}
              label={label}
              checked={settings[mode]}
              // The editor keeps the modes too; it saves the change itself.
              onChange={() => toggleWritingMode(editor.view, mode)}
            />
          ))}
          <Row label="Meta diária (palavras, 0 = sem meta)">
            <input
              type="number"
              min={0}
              value={settings.dailyGoal}
              onChange={(event) =>
                updateSettings({
                  dailyGoal: Math.max(
                    0,
                    Math.floor(Number(event.target.value)) || 0,
                  ),
                })
              }
              className={`${field} w-24`}
            />
          </Row>
        </section>
        <section aria-labelledby="settings-appearance">
          <h2 id="settings-appearance" className={heading}>
            Aparência
          </h2>
          <Row label="Tema">
            <select
              value={settings.theme}
              onChange={(event) =>
                updateSettings({
                  theme: event.target.value as Settings["theme"],
                })
              }
              className={field}
            >
              {THEMES.map((theme) => (
                <option key={theme} value={theme}>
                  {THEME_NAMES[theme]}
                </option>
              ))}
            </select>
          </Row>
          <Row label="Fonte do texto">
            <select
              value={settings.font}
              onChange={(event) =>
                updateSettings({ font: event.target.value as Settings["font"] })
              }
              className={field}
            >
              {FONTS.map((font) => (
                <option key={font} value={font}>
                  {FONT_NAMES[font]}
                </option>
              ))}
            </select>
          </Row>
          <Row label="Tamanho do texto">
            <select
              value={settings.textSize}
              onChange={(event) =>
                updateSettings({
                  textSize: Number(event.target.value) as Settings["textSize"],
                })
              }
              className={field}
            >
              {TEXT_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} px
                </option>
              ))}
            </select>
          </Row>
        </section>
        <div className="mt-2 border-t border-line px-4 py-2 text-xs text-muted">
          Configurações · Esc Fechar
        </div>
      </div>
    </div>
  );
}
