# PRD — Etapa 2.8: Buscar e Substituir no Arquivo

## Objetivo

Encontrar e substituir texto no documento aberto.

## Decisões

- `Cmd+F` abre a barra de busca no topo do editor, já com o texto selecionado (primeira linha); `Cmd+Alt+F` abre com a linha de substituir. A paleta tem "Buscar no arquivo" e "Substituir no arquivo".
- Enter vai para o próximo resultado e Shift+Enter para o anterior, com volta ao início; o resultado atual é selecionado e rolado para a vista. Um contador mostra "3 de 12" ou "Nenhum resultado".
- Opções: diferenciar maiúsculas (`Aa`) e palavra inteira (`ab`). O texto buscado é literal (sem expressões regulares).
- "Substituir" troca o resultado atual e passa ao próximo; "Substituir todos" troca todos num só passo, desfeito por um único `Cmd+Z`.
- Os resultados são destacados com decorações: buscar nunca altera o Markdown.
- Esc fecha a barra, limpa os destaques e devolve o foco ao editor, na seleção atual.
- A barra continua aberta ao trocar de arquivo e busca no novo documento.

## Fora do escopo

- Busca no projeto (2.9).
- Expressões regulares e preservar maiúsculas ao substituir.
- Buscar ignorando acentos.

## Critérios de aceite

- [ ] `Cmd+F` encontra todas as ocorrências, inclusive dentro de negrito, links e listas.
- [ ] As opções de maiúsculas e palavra inteira mudam os resultados.
- [ ] "Substituir todos" é desfeito com um único `Cmd+Z`.
- [ ] Esc fecha a barra e o texto volta sem destaques.
