# AGENTS.md — Ogam Guidelines

Guia global para agentes de IA trabalhando no **Ogam**. Leia antes de criar ou modificar qualquer arquivo.

## Antes de Começar

- Siga rigorosamente o fluxo em [`implementation-rules.md`](implementation-rules.md) e as convenções Git em [`commit-rules.md`](commit-rules.md).
- Verifique a branch atual. Nunca trabalhe diretamente em `main`.
- **Tasks pontuais:** todo commit exige autorização explícita. Nunca assuma que uma autorização anterior se repete.

## Filosofia

**KISS — Keep It Simple, Stupid.** Favoreça a solução mais simples que resolve o problema. Sem abstrações prematuras ou código especulativo.
- Prefira **funções puras e módulos pequenos** a classes (use classes/structs com estado apenas quando necessário).
- **Tipagem estrita sempre:** TypeScript em modo `strict` (sem `any`) e tipos explícitos em Rust.
- Use **early return** para evitar aninhamento desnecessário.

**Toque só o que precisa. Limpe só a sua bagunça.** Não refatore código adjacente nem faça melhorias oportunistas fora do escopo pedido.

**Seja honesto — nunca invente.** Se não sabe, diga diretamente e consulte o código ou os docs.

**Tente antes de interromper — mas saiba parar.** Até 2–3 tentativas locais são aceitáveis. Pare imediatamente e explique (com 1–2 opções) se:
- precisar alterar módulo fora do escopo;
- depender de ambiente/config externa (SSH, Tailscale, chaves, CLI);
- exigir decisão de arquitetura que contrarie um ADR;
- quebrar código que já funcionava.

**Ao concluir:** registre um resumo curto do que foi feito e eventuais desvios do plano.

## Como Manter Este Arquivo

- Máximo de **200 linhas**. Regras específicas de camada vão em `src/AGENTS.md` (Frontend) ou `src-tauri/AGENTS.md` (Backend).
- Sem blocos longos de código aqui — apenas links para os sub-AGENTS ou ADRs.

---

## Arquivos Auxiliares

- [`implementation-rules.md`](implementation-rules.md) — fluxo obrigatório de feature/fix
- [`commit-rules.md`](commit-rules.md) — regras de branch, commit, push e PR
- [`docs/PRD.md`](docs/PRD.md) — escopo do produto e roadmap por etapas
- [`docs/design-system.md`](docs/design-system.md) — cores, tipografia e telas de referência
- [`docs/adr/`](docs/adr/) — decisões de arquitetura (Tauri, TipTap, `.ogam/`, Sync Git, IA)

## Arquitetura em Uma Linha

Monorepo **Tauri v2** (offline e local-first): Frontend em **React + TypeScript + Tailwind + TipTap** (`src/`) e Backend em **Rust** (`src-tauri/`) responsável por filesystem, metadados `.ogam/`, Git via SSH/Tailscale e ponte com agentes de IA.

## Como Rodar e Validar

```bash
pnpm tauri dev                                      # inicia app desktop em modo dev
pnpm tsc --noEmit && pnpm lint && pnpm test         # valida frontend (TS)
cd src-tauri && cargo fmt --check && cargo clippy -- -D warnings && cargo test  # valida backend (Rust)
```

## Convenções de Nomenclatura

| Camada | Arquivos | Funções / Variáveis | Tipos / Componentes |
| :--- | :--- | :--- | :--- |
| **TypeScript (`src/`)** | `kebab-case.ts` / `PascalCase.tsx` | `camelCase` | `PascalCase` |
| **Rust (`src-tauri/`)** | `snake_case.rs` | `snake_case` | `PascalCase` |
| **Comandos Tauri** | — | `snake_case` | DTOs com `serde` |

## Regras Globais do Ogam

- **Markdown puro no disco:** Nunca grave marcações proprietárias de comentários, ordem ou IA dentro dos arquivos `.md`. Metadados ficam exclusivamente em `.ogam/project.json` e `.ogam/comments.json`.
- **Fronteira Rust ↔ TypeScript:** Comandos `#[tauri::command]` devem ser finos — apenas validam entrada, delegam para módulos de domínio em `src-tauri/src/` e retornam erros tratados (`Result<T, AppError>`).
- **Tratamento de erros:** Em Rust, não use `.unwrap()` ou `.expect()` em código de produção (apenas em testes). Nunca exponha stack traces ou saídas brutas de erro do shell para o usuário final — logue o detalhe e retorne mensagem clara para a UI.
- **Segurança e Segredos:** Chaves de API e caminhos de chave SSH nunca entram no repositório nem na pasta `.ogam/` (que é sincronizada via Git).

## O que NÃO Fazer

- **Não use `any` no TypeScript** nem desabilite regras de ESLint/Clippy com comentários sem justificativa.
- **Não acesse filesystem ou execute comandos de shell pelo frontend** — toda operação de disco, Git ou CLI de IA passa pelo backend em Rust.
- **Não adicione `Co-Authored-By:`** nos commits.
- **Não faça `git commit` ou `git push` sem autorização explícita.**
