# PRD — Etapa 2.18: Metas de Escrita

## Objetivo

Acompanhar quanto se escreveu: uma meta de palavras por documento e uma meta diária.

## Decisões

- A meta do documento fica no frontmatter YAML do próprio arquivo, como `meta: 2000` (palavras). O comando da paleta "Definir meta deste documento…" pede o número; vazio ou 0 remove a linha. Só a linha `meta:` muda: as outras linhas do frontmatter continuam idênticas. Sem frontmatter, ele é criado; se a única linha for `meta:`, removê-la remove o frontmatter. A mudança é desfeita com um único `Cmd+Z`.
- A meta diária é uma preferência do app (por enquanto no armazenamento local, vai para o arquivo de configurações na 2.22), definida pelo comando "Definir meta diária…".
- Palavras de hoje: a soma líquida das palavras acrescentadas em todos os documentos no dia (local). Cada edição soma a diferença de palavras do documento; abrir um arquivo não soma nada; o total nunca fica abaixo de 0 e recomeça quando a data muda.
- As palavras são contadas como na barra de status (o frontmatter conta, inclusive a própria linha `meta:`).
- A barra de status mostra, ao lado da contagem, "1.240 / 2.000" para o documento e "hoje 312 / 1.000" para o dia, em pt-BR, na cor de destaque quando a meta é atingida. Cada parte some quando sua meta não está definida.

## Fora do escopo

- Histórico, sequências de dias e gráficos.
- Notificações ao atingir a meta.
- Metas por seção ou por Livro e prazos.

## Critérios de aceite

- [ ] Definir a meta do documento grava `meta: N` no frontmatter sem alterar as outras linhas, e abrir e salvar o arquivo devolve o mesmo texto.
- [ ] Definir 0 ou vazio remove a meta e a barra de status deixa de mostrá-la.
- [ ] Digitar aumenta "hoje", apagar diminui sem passar de 0, e abrir outro arquivo não altera o total.
- [ ] A contagem fica na cor de destaque ao atingir a meta.
