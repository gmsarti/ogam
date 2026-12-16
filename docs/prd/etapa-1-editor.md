# PRD — Etapa 1: Editor Isolado

## Objetivo
Abrir, editar e salvar arquivos `.md` isolados com TipTap e Bubble Menu, mantendo o arquivo em Markdown puro.

## Decisões
* **Markdown:** extensão oficial `@tiptap/markdown` (TipTap 3). O arquivo salvo termina sempre em exatamente uma quebra de linha.
* **Disco só pelo Rust:** comandos `read_markdown` e `write_markdown` (apenas `.md`). A escrita é atômica: grava em arquivo temporário e renomeia sobre o original.
* **Diálogos nativos:** `tauri-plugin-dialog` apenas escolhe caminhos e mostra avisos; não lê nem grava arquivos.
* **Alterações não salvas:** aviso antes de fechar a janela, abrir outro arquivo ou criar um novo.
* **Links estilo Obsidian:** digitar `[texto](url)` vira link mostrando só o texto; com o cursor dentro do link, a sintaxe aparece para edição e some ao sair. URLs soltas continuam soltas ao salvar. `Cmd+clique` abre o link no navegador (só `http`, `https`, `mailto` e `tel`; domínios sem esquema ganham `https://`).
* **Frontmatter YAML:** aparece no topo como bloco de código YAML editável e é regravado como `---` ao salvar.

## Escopo
1. Elementos: títulos (1–3), negrito, itálico, riscado, código, link, listas, citação, bloco de código e linha horizontal, com sintaxe Markdown ao digitar.
2. Bubble Menu: negrito, itálico, estilo do bloco, link, citação, lista e código.
3. Atalhos: `Cmd+N` novo, `Cmd+O` abrir, `Cmd+S` salvar, `Cmd+Shift+S` salvar como.
4. Cabeçalho com nome do arquivo, indicador de alterações não salvas e botões Novo, Abrir e Salvar.
5. Placeholder "Comece a escrever…" no documento vazio.
6. Tokens de cor do [`design-system.md`](../design-system.md) no Tailwind.

## Fora do Escopo
* Tabelas, imagens em `assets/` e Mermaid (Etapa 1.1).
* Sidebar, abas, paleta `Cmd+P`, barra de status e comentários (Etapa 2).

## Critérios de Aceite
- [ ] Abrir um `.md`, editar e salvar preserva o Markdown e o frontmatter (teste de ida e volta no Vitest).
- [ ] Falha na gravação não corrompe o arquivo original (teste em Rust).
- [ ] Fechar com alterações pendentes pede confirmação.
- [ ] Checks locais do [`commit-rules.md`](../../commit-rules.md) passam e o CI fica verde.
