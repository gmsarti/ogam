# PRD — Etapa 2.3: Ações na Barra Lateral

## Objetivo

Criar, renomear, duplicar e apagar arquivos e pastas, e gerenciar seções, direto pela barra lateral.

## Decisões

- A Etapa 2 passa a ser: 2.1 projetos, 2.2 seções, 2.3 ações na barra lateral, 2.4 ordem manual, 2.5 paleta `Cmd+P`, 2.6 comentários.
- As ações ficam num menu de contexto nativo (botão direito) e num botão "⋯" que aparece ao passar o mouse.
- Apagar move para a Lixeira do sistema, com confirmação; nunca apaga de vez. No macOS usa o `NSFileManager`, que não pede permissão de Automação.
- O Rust confere que todo caminho está dentro do projeto e que nomes não têm barras nem começam com ponto.
- Renomear e criar nunca sobrescrevem um item existente. Arquivos mantêm a extensão `.md`.
- Renomear ou apagar a pasta de uma seção atualiza a seção no `project.json`.
- O arquivo aberto segue o renomear (alterações não salvas continuam no editor); se for para a Lixeira, o editor é limpo, com aviso se houver alterações não salvas.

## Escopo

| Onde | Ações |
|---|---|
| Arquivo | Renomear · Mostrar no Finder · Duplicar · Mover para a Lixeira |
| Pasta | Novo arquivo · Nova pasta · Renomear · Mostrar no Finder · Mover para a Lixeira |
| Pasta na raiz | + Tornar seção (tipo) |
| Seção | + Entrada de hoje (Diário) · Mudar tipo · Remover seção (a pasta fica) |
| Projeto | Novo arquivo · Nova pasta · Adicionar seção · Mostrar no Finder · Fechar projeto |

Nomes novos são digitados num campo dentro da própria árvore (Enter confirma, Esc cancela).

## Fora do Escopo

- Mover arrastando (entra com a ordem manual, na 2.4).
- Desfazer pelo app (a Lixeira permite recuperar), copiar/colar e seleção múltipla.

## Critérios de Aceite

- [ ] Todas as ações da tabela funcionam pelo botão direito e pelo "⋯".
- [ ] Apagar pede confirmação e o item aparece na Lixeira.
- [ ] Renomear para um nome existente mostra erro e não altera nada.
- [ ] Renomear o arquivo aberto mantém o texto e as alterações não salvas.
- [ ] Renomear a pasta de uma seção mantém a seção.
- [ ] Todos os checks de TS e Rust passam.
