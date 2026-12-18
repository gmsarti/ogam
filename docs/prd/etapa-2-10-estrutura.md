# PRD — Etapa 2.10: Recolher Títulos e Estrutura do Documento

## Objetivo

Navegar em documentos longos: recolher o texto abaixo de um título e ver a estrutura do documento num painel.

## Decisões

- Ao passar o mouse sobre um título, aparece uma seta na margem esquerda. Clicar nela recolhe tudo até o próximo título de nível igual ou maior (ou o fim do documento); clicar de novo expande. Um título recolhido mostra a seta para a direita e "…".
- `Cmd+Alt+[` recolhe e `Cmd+Alt+]` expande o título da seção onde está o cursor. A paleta tem "Recolher todos os títulos" e "Expandir todos os títulos".
- Recolher só esconde blocos com decorações: o Markdown nunca muda, e salvar com títulos recolhidos grava exatamente o mesmo arquivo.
- Os títulos recolhidos valem para o documento aberto e não são salvos; trocar de arquivo os desfaz. Eles acompanham as edições e somem se o título deixar de existir.
- Se o cursor entrar num trecho recolhido (busca, `Cmd+Z`, clique num comentário ou na estrutura), o título se expande. Recolher a seção onde está o cursor leva o cursor para o título.
- O painel de estrutura, à direita, lista os títulos (H1 a H6) recuados por nível e se atualiza enquanto se escreve. Clicar num título leva o cursor até ele; a seção onde está o cursor fica destacada. Sem títulos: "Nenhum título neste documento."
- O painel abre pelo botão na barra de título, ao lado do botão de comentários, ou pelo comando "Mostrar estrutura do documento". A direita mostra um painel por vez: abrir a estrutura fecha os comentários e vice-versa.

## Fora do escopo

- Guardar os títulos recolhidos por arquivo.
- Arrastar títulos no painel para reordenar seções.
- Recolher listas, citações ou blocos de código.

## Critérios de aceite

- [ ] Recolher um título esconde o texto até o próximo título de nível igual ou maior.
- [ ] Salvar com títulos recolhidos grava o mesmo arquivo.
- [ ] Buscar um texto dentro de um trecho recolhido expande o título.
- [ ] O painel de estrutura acompanha a digitação e leva o cursor ao título clicado.
- [ ] Abrir a estrutura fecha os comentários, e vice-versa.
