import type { SectionKind } from "./documents";

// Kept apart from documents.ts, which tests replace with a mock.
export const KIND_LABELS: Record<SectionKind, string> = {
  diario: "Diário",
  livro: "Livro",
  verbete: "Verbete",
  projeto: "Projeto",
  fichamento: "Fichamento",
};
