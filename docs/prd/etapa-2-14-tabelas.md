# PRD — Etapa 2.14: Tabelas

## Objetivo

Abrir, inserir e editar tabelas GFM no editor, gravando-as de volta como tabelas Markdown.

## Situação anterior

O editor não tinha extensão de tabela: uma tabela GFM aberta não aparecia e **era apagada ao salvar**.

## Decisões

- Extensão oficial `@tiptap/extension-table` (MIT, mesma versão dos outros pacotes `@tiptap`), que já lê tabelas GFM pelo `@tiptap/markdown`.
- **Formato gravado:** tabela compacta, sem alinhar colunas com espaços: `| a | b |` e `| --- | :---: |`. Assim, editar uma célula muda só uma linha no diff do Git. A primeira linha é sempre o cabeçalho (o GFM exige um).
- **Ida e volta:** tabelas já nesse formato voltam idênticas, com negrito, itálico, código, links, `\|` escapado e alinhamento. Tabelas escritas em outro formato (ex.: `|a|b|` ou colunas com espaços extras) são reescritas no formato compacto no primeiro salvamento, com o mesmo conteúdo e alinhamento.
- **Alinhamento:** `:---`, `:---:` e `---:` são lidos e gravados. "Alinhar coluna ▸ Esquerda" grava `:---` (explícito), não `---`.
- **Inserir:** comando "Inserir tabela" na paleta cria uma tabela 3×3 com cabeçalho no cursor.
- **Editar:** clique direito numa célula abre o menu nativo com inserir linha acima/abaixo, inserir coluna à esquerda/direita, excluir linha/coluna/tabela e "Alinhar coluna ▸ Esquerda / Centro / Direita". Com várias células selecionadas, as ações valem para toda a seleção.
- **Teclado:** Tab e Shift+Tab andam entre as células; Tab na última célula cria uma linha.
- **Uma linha por célula:** células GFM não têm várias linhas, então Enter, Shift+Enter e Cmd+Enter não fazem nada dentro da tabela, e a célula aceita só um parágrafo (atalhos de lista ou título não funcionam nela). Texto colado com várias linhas é gravado com as linhas unidas por espaço.
- **Sem células mescladas:** os comandos de mesclar e dividir células estão desativados.
- **Visual:** bordas de 1px na cor de borda, cabeçalho em peso 600 sobre o fundo secundário, células selecionadas destacadas em índigo e rolagem horizontal quando a tabela é mais larga que o editor.

## Fora do escopo

- Redimensionar colunas e alternar cabeçalho (o Markdown não guarda larguras e o GFM exige cabeçalho).
- Mesclar células e células com várias linhas.
- Mover linhas e colunas arrastando.
- HTML colado com `colspan`/`rowspan` ainda cria células mescladas no editor; elas são gravadas como células simples.

## Critérios de aceite

- [ ] Abrir e salvar um arquivo com tabela no formato compacto não muda o arquivo, inclusive com formatação, `\|` e alinhamento.
- [ ] "Inserir tabela" cria uma tabela 3×3 com cabeçalho.
- [ ] O menu de contexto insere e exclui linhas e colunas e alinha colunas, e o Markdown gravado reflete a mudança.
- [ ] Tab na última célula cria uma linha; Enter dentro da célula não quebra a tabela.
