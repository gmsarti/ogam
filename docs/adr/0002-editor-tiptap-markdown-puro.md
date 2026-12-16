# ADR 0002: TipTap (ProseMirror) como Motor de Edição com Markdown Puro

* **Status:** Aceito
* **Data:** 2026-12-16

## Contexto
O editor precisa oferecer escrita contínua estilo Obsidian (sem blocos arrastáveis), suportar sintaxe Markdown para usuários avançados, oferecer barra de formatação visual para iniciantes e permitir seleção de elementos ricos (tabelas, imagens, gráficos) para comentários.

## Decisão
Utilizar **TipTap** (construído sobre ProseMirror) com:
* Serialização e desserialização limpa para arquivos `.md` padrão no disco.
* *Bubble Menu* flutuante ao selecionar texto ou elementos.
* Extensões dedicadas para tabelas, imagens locais (`assets/`) e blocos Mermaid.

## Consequências
* **Positivas:** Controle granular sobre nós do documento (essencial para ancorar comentários e renderizar diffs inline de IA).
* **Negativas:** Exige cuidado na serialização de elementos complexos para garantir que o `.md` salvo permaneça limpo e compatível com outros editores.
