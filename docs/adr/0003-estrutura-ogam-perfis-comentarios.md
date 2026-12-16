# ADR 0003: Metadados, Perfis e Comentários Isolados em `.ogam/`

* **Status:** Aceito
* **Data:** 2026-12-16

## Contexto
O aplicativo precisa suportar perfis opinativos de projeto (Ficção, Diário Dev, Acadêmico), ordenação manual de arquivos e comentários estilo Google Docs (balões flutuantes) sem poluir os arquivos `.md` com marcações proprietárias.

## Decisão
Armazenar todos os metadados do projeto em uma pasta oculta `.ogam/` na raiz do projeto (versionada no Git junto com os textos):
* `.ogam/project.json`: Define o perfil ativo, seções customizadas da barra lateral e a ordem manual dos arquivos.
* `.ogam/comments.json`: Armazena os comentários, timestamps, status (aberto/resolvido) e a âncora (arquivo + trecho/hash do bloco).
* `assets/`: Pasta padrão na raiz do projeto para imagens inseridas nos documentos.

## Consequências
* **Positivas:** Arquivos `.md` permanecem 100% portáveis; comentários e ordem manual sincronizam automaticamente entre dispositivos via Git.
* **Negativas:** Se um arquivo `.md` for editado externamente e um trecho comentado for alterado, o app precisará de uma lógica de fallback (*fuzzy match*) para reancorar o comentário.
