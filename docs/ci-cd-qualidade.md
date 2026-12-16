# Gateways de Qualidade, Segurança e CI/CD

As regras de branches, commits e Pull Requests estão centralizadas em [`commit-rules.md`](../commit-rules.md). Este documento define os controles automatizados do GitHub que bloqueiam código quebrado ou inseguro antes da integração na `main`.

## 1. Proteção da Branch `main` (GitHub Settings)

Configurar em **Settings → Branches → Branch protection rules** para `main`:
* **Require a pull request before merging:** Ativado (proíbe `push` direto na `main`).
* **Require status checks to pass before merging:** Ativado, exigindo que todos os jobs do workflow `CI` estejam verdes.
* **Require branches to be up to date before merging:** Ativado (garante rebase limpo com a `main` antes do merge).

## 2. Gateways Obrigatórios no GitHub Actions (`.github/workflows/ci.yml`)

Disparado automaticamente em todo `pull_request` para `main` e em todo `push` na `main`.

### Backend — Rust (`src-tauri/`)
* `cargo fmt --check` — Garante formatação padrão do Rust.
* `cargo clippy -- -D warnings` — Trata qualquer aviso de má prática ou complexidade desnecessária como erro.
* `cargo test` — Executa testes unitários e de integração do backend (filesystem, metadados `.ogam/`, parser de conflitos Git).
* `cargo audit` — Bloqueia crates com vulnerabilidades de segurança conhecidas (CVEs).

### Frontend — TypeScript (`src/`)
* `pnpm tsc --noEmit` — Validação estrita de tipos (`strict: true`, sem `any`).
* `pnpm lint` — ESLint com regras para React, Hooks e TypeScript.
* `pnpm format:check` — Prettier para consistência de formatação.
* `pnpm test` — Vitest para testes unitários de componentes, hooks e serialização Markdown.
* `pnpm build` — Garante que o bundle de produção compila sem erros.

## 3. Segurança e Gestão de Dependências

* **GitHub Secret Scanning & Push Protection:** Ativados no repositório para bloquear commits acidentais contendo chaves SSH, tokens ou API keys (Anthropic/Google).
* **Dependabot (`.github/dependabot.yml`):** Verificação semanal de atualizações de segurança para os ecossistemas `cargo` (`/src-tauri`) e `npm` (`/`), agrupando atualizações menores em PRs automáticos.
* **Política de Segredos Local-First:** Configurações sensíveis (IP Tailscale, usuário SSH, caminho da chave privada e chaves de API opcionais) ficam armazenadas exclusivamente no diretório de configuração local do sistema operacional do usuário — nunca dentro do repositório do código nem na pasta `.ogam/` dos projetos.
