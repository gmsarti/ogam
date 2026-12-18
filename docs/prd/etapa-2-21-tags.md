# PRD — Etapa 2.21: Tags

## Objetivo

Agrupar arquivos do projeto por tags e filtrar a barra lateral por elas.

## Decisões

- As tags ficam só na chave `tags:` do frontmatter YAML no topo do arquivo. Formas aceitas: `tags: [a, b]`, `tags: a, b`, `tags: a` e a lista em bloco (`tags:` seguido de linhas `  - a`). Aspas e um `#` inicial são removidos.
- Tags não diferenciam maiúsculas: `Ideia` e `ideia` são a mesma tag, mostrada como apareceu primeiro.
- O Rust lê as tags de todos os `.md` do projeto (as mesmas pastas da busca no projeto, sem `.ogam/` e pastas ocultas), com um leitor pequeno só para essa chave, sem nova dependência de YAML.
- A barra lateral tem uma área "Tags" com todas as tags e o número de arquivos de cada uma. Clicar numa tag filtra a árvore aos arquivos com ela (pastas só aparecem se tiverem algum); o filtro ativo aparece como um chip com × para limpar; clicar de novo na tag ativa também limpa.
- A paleta tem "Filtrar por tag…", que lista as tags.
- A lista de tags é atualizada junto com a árvore: ao salvar, nas ações da barra lateral e quando arquivos mudam no disco.
- Tags são editadas no próprio frontmatter; não há editor de tags.

## Fora do escopo

- Tags no texto (`#tag`).
- Tags aninhadas (`a/b`).
- Renomear uma tag em todos os arquivos.
- Autocompletar tags.

## Critérios de aceite

- [ ] As quatro formas de `tags:` são reconhecidas; frontmatter fora do topo do arquivo é ignorado.
- [ ] A área "Tags" mostra cada tag uma vez, com a contagem de arquivos.
- [ ] Clicar numa tag mostra só os arquivos com ela; o × do chip ou um novo clique volta à árvore completa.
- [ ] "Filtrar por tag…" na paleta aplica o mesmo filtro.
- [ ] Adicionar uma tag no frontmatter e salvar atualiza a lista.
