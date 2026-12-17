# PRD — Etapa 2.5: Paleta Cmd+P

## Objetivo

Abrir qualquer arquivo do projeto e rodar as ações mais comuns pelo teclado, sem passar pela barra lateral.

## Decisões

- `Cmd+P` (ou `Ctrl+P`) e o botão "Ir para arquivo… ⌘P" no topo abrem um modal centralizado. `Esc` ou um clique fora fecham; o foco volta para o editor.
- Arquivos: todos os `.md` do projeto aberto, a partir da árvore que a barra lateral já carregou (sem comando novo no Rust). Cada linha mostra o nome sem `.md` e a pasta relativa à raiz do projeto.
- Busca aproximada: as letras digitadas precisam aparecer na ordem, sem diferenciar maiúsculas nem acentos; espaços são ignorados. Acertos no nome do arquivo vêm antes dos que dependem da pasta, e letras seguidas vêm antes de letras espalhadas.
- Com a busca vazia, "Recentes" mostra os últimos arquivos abertos neste projeto (até 8, guardados no `localStorage` por raiz do projeto, não no `.ogam/`); depois vêm os demais.
- Comandos, filtrados pela mesma busca: "Nova entrada de hoje" (só se houver seção Diário; usa a primeira, como `Cmd+Shift+D`), "Novo documento", "Abrir pasta…", "Salvar" e "Mostrar/ocultar barra lateral". Sem projeto aberto, só os comandos aparecem.
- `↑`/`↓` mudam a seleção (dá a volta), `Enter` executa; o mouse também seleciona e clica.
- Abrir um arquivo pela paleta passa pela mesma confirmação de alterações não salvas da barra lateral.

## Fora do escopo

- Busca pelo conteúdo dos arquivos.
- Atalhos configuráveis.
- Comando de configurações.
- Comando de sincronizar (Etapa 3).

## Critérios de aceite

- [ ] `Cmd+P`, digitar parte do nome e `Enter` abre o arquivo.
- [ ] A busca acha "capítulo" digitando "capitulo" ou "CAP".
- [ ] Com a busca vazia, os arquivos abertos por último aparecem primeiro em "Recentes", também após reabrir o app.
- [ ] Os comandos da lista funcionam e "Nova entrada de hoje" só aparece com seção Diário.
- [ ] `Esc` e clique fora fecham a paleta e o foco volta ao editor.
- [ ] Com alterações não salvas, abrir outro arquivo pela paleta pede confirmação.
