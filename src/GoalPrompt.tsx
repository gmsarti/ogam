import { useState } from "react";

/** Asks for a word goal in the palette's place; empty or 0 removes it. */
export function GoalPrompt({
  label,
  initial,
  done,
}: {
  label: string;
  initial: number;
  /** null when cancelled. */
  done: (goal: number | null) => void;
}) {
  const [value, setValue] = useState(initial > 0 ? String(initial) : "");
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-scrim pt-[15vh] backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) done(null);
      }}
    >
      <div
        role="dialog"
        aria-label={label}
        className="w-full max-w-xl overflow-hidden rounded-lg border border-line-strong bg-elevated text-sm shadow-elevated"
      >
        <input
          autoFocus
          inputMode="numeric"
          aria-label={label}
          placeholder="Palavras (vazio ou 0 remove a meta)"
          value={value}
          onChange={(event) => setValue(event.target.value.replace(/\D/g, ""))}
          onFocus={(event) => event.target.select()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              done(Number(value) || 0);
            }
            if (event.key === "Escape") {
              event.preventDefault();
              done(null);
            }
          }}
          className="w-full bg-transparent px-4 py-3 outline-none placeholder:text-muted"
        />
        <div className="border-t border-line px-4 py-2 text-xs text-muted">
          {label} · ↵ Definir · Esc Fechar
        </div>
      </div>
    </div>
  );
}
