# ADR 0003: Metadados, Seções e Comentários Isolados em `.ogam/`

* **Status:** Aceito (revisado em 2026-12-16: perfis fixos substituídos por seções combináveis)
* **Data:** 2026-12-16

## Contexto
O aplicativo precisa organizar projetos de naturezas diferentes (diário, ficção, pesquisa, worldbuilding, trabalhos manuais), permitir ordenação manual de arquivos e comentários estilo Google Docs (balões flutuantes) sem poluir os arquivos `.md` com marcações proprietárias.

A primeira versão desta decisão previa perfis fixos por projeto (Diário Dev, Ficção, Acadêmico, Livre). Na prática, projetos reais misturam formas de trabalho: uma campanha de RPG tem um mundo (verbetes) e sessões (entradas datadas); uma dissertação tem fontes (fichamentos) e um texto em capítulos (livro). Um perfil único por projeto não representa isso, e um perfil por assunto faria a lista crescer sem fim.

## Decisão
Um projeto é organizado em **seções combináveis**. Cada seção é uma pasta na raiz do projeto com um **tipo**, que define o comportamento do app para ela. Os tipos seguem a forma do trabalho, não o assunto:

| Tipo (`kind`) | Forma |
|---|---|
| `diario` | Entradas datadas (`AAAA-MM-DD.md`) |
| `livro` | Partes em sequência, com ordem manual |
| `verbete` | Entradas interligadas, sem ordem |
| `projeto` | Trabalhos práticos, um por pasta |
| `fichamento` | Fontes, anotações e textos em produção |

Todos os metadados do projeto ficam em uma pasta oculta `.ogam/` na raiz do projeto (versionada no Git junto com os textos):
* `.ogam/project.json`: as seções do projeto e a ordem manual dos arquivos. Exemplo:
  ```json
  {
    "version": 1,
    "sections": [
      { "folder": "mundo", "kind": "verbete" },
      { "folder": "livro", "kind": "livro", "order": ["prologo.md", "cap-1.md"] },
      { "folder": "sessoes", "kind": "diario" }
    ]
  }
  ```
* `.ogam/comments.json`: os comentários de todos os arquivos do projeto. A âncora é o arquivo (relativo à raiz) e o trecho citado, com até 32 caracteres antes e depois para escolher a ocorrência certa. Exemplo:
  ```json
  {
    "version": 1,
    "comments": [
      { "id": "18b2…", "file": "livro/cap-1.md", "quote": "o labirinto", "prefix": "Era ", "suffix": " de vidro",
        "body": "Mais tensão aqui.", "author": "Você", "created": "2026-12-16T12:00:00Z", "resolved": false }
    ]
  }
  ```
* `assets/`: Pasta padrão na raiz do projeto para imagens inseridas nos documentos.

Regras:
* Abrir uma pasta não grava nada nela; `.ogam/` só é criada quando o usuário adiciona a primeira seção ou o primeiro comentário.
* Adicionar uma seção cria a pasta se ela não existir; remover uma seção só tira o registro e nunca apaga a pasta.
* Campos desconhecidos do `project.json` e do `comments.json` são preservados ao regravá-los, e um arquivo inválido nunca é sobrescrito.
* Renomear ou mover um arquivo atualiza os comentários dele; mandá-lo para a Lixeira os remove.

## Consequências
* **Positivas:** Arquivos `.md` permanecem 100% portáveis; comentários, seções e ordem manual sincronizam automaticamente entre dispositivos via Git. Novos usos cabem combinando tipos existentes, sem criar perfis novos.
* **Negativas:** Se um arquivo `.md` for editado externamente e um trecho comentado for alterado, o app precisará de uma lógica de fallback (*fuzzy match*) para reancorar o comentário. Montar um projeto exige escolher as seções; predefinições (conjuntos prontos de seções) podem ser adicionadas depois para reduzir esse passo.
