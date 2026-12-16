# commit-rules.md — GIT GUIDELINES

Regras de versionamento do **Ogam**. Seguir este guia garante histórico limpo, PRs revisáveis e builds previsíveis.

## Verificação de branch antes de implementar

Verifique a branch atual com `git branch --show-current`. Se estiver em `main`, **não comece** — crie uma nova branch:

- Nova funcionalidade → `feat/<nome>`
- Correção de bug → `fix/<nome>`
- Tarefa técnica/infra → `chore/<nome>`
- Refactor → `refactor/<nome>`
- Documentação → `docs/<nome>`
- Correção urgente em produção → `hotfix/<nome>`

## Lint e Testes antes do Commit

> **⚠ Não commite sem rodar lint, checagem de tipos e testes.** Código quebrado polui o histórico e trava o CI.

```bash
# Frontend (TypeScript)
pnpm tsc --noEmit && pnpm lint && pnpm format:check && pnpm test

# Backend (Rust)
cd src-tauri && cargo fmt --check && cargo clippy -- -D warnings && cargo test
```

## Quando fazer um Commit

Após concluir a implementação e rodar as validações, sugira commitar. Nunca execute sem autorização.

> **⚠ NUNCA execute `git commit` sem ser solicitado.**

## Quando fazer Push e PR

Após tudo concluído, pode sugerir o push. Nunca execute sem autorização explícita.

> **⚠ NUNCA execute `git push` nem abra PR sem ser solicitado e autorizado.**

## Commits — Conventional Commits

Padrão: `<tipo>(<escopo opcional>): <descrição curta>`

**Tipos:** `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `perf`, `ci`.

**Escopos comuns no Ogam:** `editor`, `sidebar`, `comments`, `sync`, `ai`, `settings`, `tauri`, `ci`.

**Regras:**
- Inglês, imperativo, sem ponto final: `add`, `fix`, `remove`
- Máximo 72 caracteres na primeira linha
- `Co-Authored-By:` é permitido (ex.: commits feitos com agentes de IA)

**Exemplos:**

```text
feat(editor): add floating bubble menu for markdown formatting
feat(sync): implement git pull rebase command in rust
fix(comments): preserve anchor position when editing adjacent paragraph
ci: add cargo audit and vitest checks to workflow
```

## Branches

```text
main        ← sempre estável e compilável
└── feat/<descricao>
└── fix/<descricao>
└── chore/<descricao>
└── refactor/<descricao>
└── docs/<descricao>
```

Nomenclatura em `kebab-case`, curta e descritiva (`feat/etapa-1-tiptap-editor`).

## Regras técnicas de Push

- **Nunca force-push em `main`**
- Force-push em branches pessoais é permitido após rebase — use `--force-with-lease`
- Prefira rebase a merge para manter histórico linear: `git rebase main`

## Pull Requests

- **Tamanho:** Idealmente até 400 linhas de código alterado (excluindo lockfiles e docs). PRs maiores devem ser divididos por etapa.
- **CI obrigatório:** Todos os checks do GitHub Actions (Rust `fmt`/`clippy`/`test`/`audit` + TS `tsc`/`lint`/`format`/`test`) devem estar verdes.
- **Descrição:** O que foi feito, como testar manualmente e screenshot/GIF quando houver mudança visual.

## O que NÃO Fazer

- **Não execute `git commit` ou `git push` sem autorização explícita**
- **Não commite diretamente em `main`** — sempre via branch e PR
- **Não misture assuntos no mesmo commit**
- **Não use mensagens vagas** (`fix bug`, `update`, `WIP`)
