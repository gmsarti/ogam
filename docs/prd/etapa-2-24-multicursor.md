# PRD — Etapa 2.24: Próxima Ocorrência e Múltiplos Cursores

## Objetivo

Selecionar a próxima ocorrência da palavra com `Cmd+D` e editar várias de uma vez, como nos editores de código.

## Decisões

- `Cmd+D` sem seleção seleciona a palavra sob o cursor. Com seleção, adiciona a próxima ocorrência do texto selecionado (literal, diferenciando maiúsculas), com volta ao início; quando não há mais nenhuma, nada acontece. A paleta tem "Selecionar próxima ocorrência", que faz o mesmo.
- O atalho só funciona com o foco no editor.
- Só contam ocorrências dentro de um mesmo bloco de texto (parágrafo, título, item de lista); uma seleção que atravessa blocos não procura ocorrências.
- O ProseMirror tem uma única seleção real: ela fica na última ocorrência adicionada (rolada para a vista) e as demais são desenhadas com decorações, com a mesma cor da seleção nativa e um cursor fino no fim de cada uma.
- Com várias seleções, digitar, Backspace, Delete e colar texto simples (uma linha) valem para todas num só passo, desfeito por um único `Cmd+Z`; depois disso elas continuam como cursores para seguir digitando. Backspace e Delete nunca juntam blocos.
- Esc, um clique, as setas ou qualquer outro atalho (formatação, Enter, `Cmd+Z` etc.) voltam a uma única seleção, a real, e então agem normalmente.
- As seleções extras são decorações: o Markdown só muda pelo texto editado.

## Fora do escopo

- Adicionar cursores com Alt+clique, selecionar todas as ocorrências de uma vez, pular uma ocorrência.
- Colar texto com várias linhas em todos os cursores (cola só na seleção real).
- Formatação aplicada a todas as seleções.

## Critérios de aceite

- [ ] `Cmd+D` seleciona a palavra e depois cada próxima ocorrência, voltando ao início do documento.
- [ ] Digitar troca todas as seleções, e um único `Cmd+Z` desfaz.
- [ ] Backspace apaga em todos os cursores.
- [ ] Esc, clique e setas voltam a uma seleção só.
- [ ] Salvar depois de editar com vários cursores gera o Markdown esperado.
