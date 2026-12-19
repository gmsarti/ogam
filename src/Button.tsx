import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent px-2.5 text-white hover:bg-accent/85",
  secondary: "border border-line-strong px-2.5 text-ink hover:bg-line",
  ghost: "px-2 text-muted hover:bg-line hover:text-ink",
  danger: "px-2 text-danger-text hover:bg-danger/10",
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
};

/** Text button, at least 28px tall; the size of the text comes from the parent. */
export function Button({
  variant = "secondary",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex min-h-7 shrink-0 items-center justify-center gap-1.5 rounded-md font-medium disabled:pointer-events-none disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
    />
  );
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Accessible name; the tooltip adds the shortcut. */
  label: string;
  shortcut?: string;
};

/** Icon-only button with a click area of at least 24×24px. */
export function IconButton({
  label,
  shortcut,
  className = "",
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={shortcut === undefined ? label : `${label} (${shortcut})`}
      {...props}
      className={`inline-flex min-h-6 min-w-6 shrink-0 items-center justify-center rounded text-muted hover:bg-line hover:text-ink disabled:pointer-events-none disabled:opacity-40 aria-pressed:bg-accent/15 aria-pressed:text-ink aria-pressed:ring-1 aria-pressed:ring-accent/40 ${className}`}
    />
  );
}
