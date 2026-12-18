# PRD — Etapa 2.23: Exportar para PDF, DOCX e HTML

## Objetivo

Levar o texto para fora do Ogam em formatos de leitura e de revisão, um documento por vez ou o Livro inteiro na ordem manual.

## Decisões

- Com um documento aberto, a paleta tem "Exportar como HTML…", "Exportar como PDF…" e "Exportar como DOCX…". Quando o arquivo aberto está numa seção Livro, aparece também "Exportar o Livro inteiro…", que pergunta o formato numa lista no estilo da paleta.
- O Livro junta os arquivos `.md` da pasta na ordem manual da barra lateral (subpastas no lugar delas). Cada capítulo começa numa página nova no PDF e no DOCX. O arquivo aberto entra como está no editor, com as alterações ainda não salvas; os outros são lidos do disco.
- Sai só o corpo do texto: sem o bloco YAML do frontmatter, sem destaques de comentários, de busca, de dobras ou outras marcas da interface. `[[nome]]` e `[[nome|texto]]` viram texto simples.
- Títulos, listas (inclusive de tarefas), tabelas, citações, blocos de código, links, negrito, itálico, riscado e código no texto são mantidos.
- Imagens do projeto vão embutidas (no HTML como `data:`, no DOCX como imagem PNG, JPG ou GIF). Imagens remotas não são baixadas — o app é offline — e saem como link com o texto alternativo. No DOCX, SVG e WebP saem como texto.
- Diagramas Mermaid saem desenhados (SVG em tema claro) no HTML e no PDF; se o código tiver erro, sai o bloco de código. No DOCX saem como bloco de código.
- HTML: um único arquivo, com o CSS embutido, num estilo de leitura claro e com fonte serifada (não o tema escuro do app).
- PDF: abre a janela de impressão do sistema, onde o macOS oferece "Salvar como PDF". Só o texto exportado vai para o papel; a tela do app não muda.
- DOCX: gerado com a biblioteca `docx`. Títulos usam os estilos de Título do Word, citações o estilo "Quote", código fonte monoespaçada e listas numeradas recomeçam em cada lista.
- HTML e DOCX: o usuário escolhe onde salvar; o nome sugerido é o do documento (ou da pasta do Livro) com a nova extensão. O destino pode ficar fora do projeto. O Rust só grava arquivos `.html` ou `.docx`.

## Fora do escopo

- EPUB, LaTeX e modelos ou estilos personalizados.
- Sumário, números de página, cabeçalho e rodapé.
- Exportar comentários.
- Escolher margens ou tamanho de página do PDF (ficam na janela de impressão).

## Critérios de aceite

- [ ] As opções de exportar só aparecem com um documento aberto; a do Livro, só dentro de uma seção Livro.
- [ ] O HTML abre em qualquer navegador sem depender de outros arquivos, com as imagens do projeto visíveis.
- [ ] O frontmatter, os comentários e os destaques de busca não aparecem em nenhum formato.
- [ ] O DOCX abre no Word e no Pages com títulos, listas, tabelas, imagens e links.
- [ ] "Salvar como PDF" na janela de impressão gera o texto com cada capítulo do Livro numa página nova.
- [ ] Os capítulos do Livro saem na ordem manual da barra lateral.
