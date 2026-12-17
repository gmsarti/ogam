# PRD — Etapa 2.2: Seções

## Objetivo

Organizar um projeto em seções combináveis, cada uma uma pasta com um tipo (ver PRD §4.2 e ADR 0003), e abrir a entrada do dia nas seções do tipo Diário.

## Decisões

- Perfis fixos foram substituídos por seções combináveis: Diário, Livro, Verbete, Projeto e Fichamento.
- A Etapa 2 passa a ser: 2.1 projetos, 2.2 seções, 2.3 ações na barra lateral, 2.4 ordem manual, 2.5 paleta `Cmd+P`, 2.6 comentários.
- Abrir uma pasta continua sem gravar nada; `.ogam/` só é criada ao adicionar a primeira seção.
- Adicionar uma seção cria a pasta se ela não existir; adicionar de novo a mesma pasta troca o tipo. Remover tira só o registro, nunca a pasta.
- O nome da pasta precisa ser uma pasta na raiz do projeto: sem `/`, sem começar com `.`, sem espaços nas pontas.
- Um `project.json` inválido gera erro e nunca é sobrescrito; campos desconhecidos são mantidos.
- Atalho da entrada de hoje: `Cmd+Shift+D`, na primeira seção Diário. A data é a local.
- Modelos de nota e predefinições de projeto ficam para depois.

## Escopo

- "Adicionar seção" no fim da barra lateral: tipo e nome da pasta (com nome sugerido por tipo).
- Pastas que são seções mostram o tipo; seções Diário mostram "+ hoje"; "×" remove a seção.
- Entrada de hoje: `<pasta>/AAAA-MM-DD.md`, criada com `# AAAA-MM-DD` se não existir.

| Tipo | Pasta sugerida |
|---|---|
| Diário | `diario` |
| Livro | `livro` |
| Verbete | `verbetes` |
| Projeto | `projetos` |
| Fichamento | `fichamentos` |

## Fora do Escopo

- Ordem manual (2.4) e demais comportamentos por tipo (links entre verbetes, modelos de projeto, citações).
- Predefinições de projeto e modelos de nota.
- Tela inicial com projetos recentes.

## Critérios de Aceite

- [ ] Adicionar uma seção cria a pasta e o `.ogam/project.json`; o tipo aparece ao reabrir o projeto.
- [ ] Um projeto aceita várias seções, inclusive do mesmo tipo.
- [ ] Remover uma seção não apaga a pasta nem os arquivos.
- [ ] Numa seção Diário, "+ hoje" e `Cmd+Shift+D` criam e abrem a entrada do dia; se ela já existe, só abrem.
- [ ] Todos os checks de TS e Rust passam.
