# PRD — Etapa 2.13: Imagens

## Objetivo

Colar ou arrastar imagens para o texto, salvando-as em `assets/` e gravando Markdown puro (`![](caminho)`).

## Decisões

- Colar uma imagem (dados da área de transferência) ou arrastar arquivos PNG, JPG/JPEG, GIF, WebP ou SVG para o editor salva a imagem e insere `![](caminho)` no cursor ou no ponto onde foi solta. O texto alternativo começa vazio e pode ser editado no Markdown.
- Onde salvar: num projeto, em `assets/` na raiz do projeto; num arquivo fora de projeto, em `assets/` ao lado do arquivo. A pasta é criada se não existir. Documento sem título mostra "Salve o documento antes de adicionar imagens."
- O caminho gravado é relativo ao arquivo, com barras normais (ex.: `../assets/foto.png`).
- Nome: o nome original higienizado ao arrastar (letras, números, `-`, `_` e `.`; o resto vira `-`), mantendo a extensão; `imagem-AAAAMMDD-HHMMSS.<ext>` ao colar. Nunca sobrescreve: acrescenta `-2`, `-3`…
- O Rust valida tudo: extensão de imagem, limite de 20 MB, nome sem caminho, pasta dentro do projeto (ou ao lado do arquivo). A leitura para exibir só aceita imagens dentro do projeto, ou da pasta do arquivo quando fora de projeto.
- As imagens locais são exibidas por URLs `blob:` criadas a partir dos bytes lidos pelo Rust (cache por arquivo aberto, liberado ao trocar de arquivo). O protocolo `asset:` do Tauri continua desligado.
- Imagens remotas (`http`/`https`) não são carregadas: aparecem como a caixa tracejada com o endereço, para o app continuar offline e não carregar pixels de rastreamento. O Markdown não muda. Imagens `data:` são mostradas como estão.
- Imagem que não abre mostra um marcador discreto com o caminho.
- A imagem fica na linha, como o Markdown a lê: sozinha num parágrafo ou no meio do texto. `![alt](caminho "título")` é preservado ao salvar.

## Fora do escopo

- Atualizar os caminhos quando uma imagem ou arquivo é movido ou renomeado na barra lateral.
- Editar o texto alternativo por interface, redimensionar ou alinhar imagens.
- Baixar imagens remotas para `assets/`.
- Limpar imagens que não são mais usadas.

## Critérios de aceite

- [ ] Colar um print num arquivo do projeto cria `assets/imagem-….png` e mostra a imagem no texto.
- [ ] Arrastar `Foto da praia.jpg` cria `assets/Foto-da-praia.jpg`; arrastar de novo cria `Foto-da-praia-2.jpg`.
- [ ] Num arquivo em subpasta, o Markdown salvo tem `../assets/…`.
- [ ] Num documento sem título, aparece o aviso e nada é salvo.
- [ ] Abrir e salvar um arquivo com imagens, sem editar, não muda o texto.
- [ ] Uma imagem com caminho inexistente mostra o caminho em vez de quebrar.
