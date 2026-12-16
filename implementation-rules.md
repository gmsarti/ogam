# Regras de Implementação e Fix

Fluxo obrigatório sempre que o usuário pedir uma **feature** ou um **fix**. Nenhuma etapa pode ser pulada ou antecipada.

## 1. Entender o pedido

- Receba as instruções da feature/fix.
- Se algo ficou ambíguo ou sem esclarecimento, **pergunte antes de qualquer coisa**. Não suponha.
- Só avance quando estiver claro o que precisa ser feito.

## 2. Planejar

- Leia o [`AGENTS.md`](AGENTS.md) e o `AGENTS.md` da camada que será alterada (`src/` ou `src-tauri/`), quando existir.
- Consulte `docs/PRD.md` e os ADRs relevantes em `docs/adr/` para não violar decisões de arquitetura.
- Leia o código relevante e monte um plano: o que muda, em qual camada (Rust/TS) e em quais arquivos.
- Apresente o plano e **aguarde a validação**. Só comece a implementar depois de um ok explícito ("pode fazer", "pode implementar").

## 3. Implementar

- Crie a branch a partir da **`main` atualizada** (`git checkout main && git pull origin main`), com o nome no padrão do [`commit-rules.md`](commit-rules.md) (`feat/<nome>` ou `fix/<nome>`).
- Siga o KISS e os padrões do repositório.
- **Se bater em um problema:**
  - Se der para resolver de forma simples (KISS) e dentro do escopo, resolva.
  - Se não conseguir, ou se a solução exigir algo mais complexo ou fora do escopo, **pare**. Informe o que aconteceu, pergunte o que for preciso e/ou sugira caminhos possíveis. Não siga por conta própria.

## 4. Entregar para validação

- Ao terminar, rode os checks de qualidade (lint, tipos e testes) das camadas afetadas.
- **Não faça commit.** Informe que terminou, resuma o que foi feito (incluindo desvios do plano, se houver) e peça validação/testes.

## 5. Commit

- Só faça commit **após os testes e o ok do usuário**.
- Siga o [`commit-rules.md`](commit-rules.md) (Conventional Commits, em inglês) e **nunca** adicione `Co-Authored-By`.

## 6. Push

- Após o commit, aguarde: o usuário informa se é para fazer o push ou não.
- Antes do push, atualize a branch com a `main` mais recente (`git rebase main`) e resolva eventuais conflitos junto ao usuário.
- **Nunca abra PR.** Os PRs (`feat -> main` ou `fix -> main`) são abertos pelo usuário.
