import type { ReactNode } from "react";
import type { SectionKind } from "./documents";

// Hand-drawn 16px line icons on a 24-unit grid; they take the text color.
function Icon({
  children,
  className = "size-4",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {children}
    </svg>
  );
}

type IconProps = { className?: string };

/** Ogam's mark: a geometric tree inside a triangle, like an Ogham stem. */
export function Logo({ className = "size-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      className={`shrink-0 text-accent ${className}`}
    >
      <path d="M12 2 21 20H3Z" fill="currentColor" fillOpacity={0.18} />
      <path d="M12 2v18M12 10l4 4M12 14l-4 4" />
    </svg>
  );
}

export const FileIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </Icon>
);

export const ImageIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <circle cx="9" cy="9.5" r="1.5" />
    <path d="m20 15-4.5-4.5L6 20" />
  </Icon>
);

export const FolderIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
  </Icon>
);

export const ChevronIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m9 6 6 6-6 6" />
  </Icon>
);

export const SearchIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="6" />
    <path d="m20 20-4.5-4.5" />
  </Icon>
);

export const SidebarIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9 4v16" />
  </Icon>
);

export const MarginIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M15 4v16" />
  </Icon>
);

export const OutlineIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 6h16M8 12h12M8 18h12" />
  </Icon>
);

export const LinkIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
  </Icon>
);

export const MoreIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth={3} />
  </Icon>
);

export const PlusIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);

export const CloseIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icon>
);

// Two opposite arrows: one text goes out, another comes in.
export const ReplaceIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" />
  </Icon>
);

export const BoldIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7ZM7 12h7a3.5 3.5 0 0 1 0 7H7Z" />
  </Icon>
);

export const ItalicIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 5h8M6 19h8M14 5l-4 14" />
  </Icon>
);

export const QuoteIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 17v-5a5 5 0 0 1 4-5M5 12h4v5H5ZM14 17v-5a5 5 0 0 1 4-5M14 12h4v5h-4Z" />
  </Icon>
);

export const ListIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" strokeWidth={3} />
  </Icon>
);

export const CodeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m8 7-5 5 5 5M16 7l5 5-5 5" />
  </Icon>
);

export const CommentIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 5h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
  </Icon>
);

// "Aa": match upper and lower case apart.
export const CaseIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m2.5 18 4.5-12 4.5 12M4.2 14h5.6M20.5 12v6" />
    <circle cx="17.5" cy="15" r="3" />
  </Icon>
);

// "ab" over a bracket: only whole words.
export const WholeWordIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="7" cy="11" r="2.5" />
    <circle cx="15.5" cy="11" r="2.5" />
    <path d="M9.5 8.5v5M13 5v8.5M3 16v3h18v-3" />
  </Icon>
);

// A prompt: an action, not a file.
export const CommandIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m5 7 5 5-5 5M12 17h7" />
  </Icon>
);

const KIND_PATHS: Record<SectionKind, ReactNode> = {
  // Calendar page
  diario: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8 3v4M16 3v4" />
    </>
  ),
  // Closed book with a spine
  livro: (
    <>
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5Z" />
      <path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3" />
    </>
  ),
  // Bookmark: an entry to come back to
  verbete: <path d="M7 3h10a1 1 0 0 1 1 1v17l-6-4-6 4V4a1 1 0 0 1 1-1Z" />,
  // Square and ruler: practical projects
  projeto: (
    <>
      <path d="M4 4v16h16" />
      <path d="M4 9h3M4 14h3M9 20v-3M14 20v-3M8 8l9 9" />
    </>
  ),
  // Index card with lines
  fichamento: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 10h10M7 14h6" />
    </>
  ),
};

export function KindIcon({
  kind,
  className,
}: IconProps & { kind: SectionKind }) {
  return <Icon className={className}>{KIND_PATHS[kind]}</Icon>;
}
