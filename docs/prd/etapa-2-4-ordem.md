# PRD — Etapa 2.4: Ordem Manual e Mover

## Objetivo

Mover arquivos e pastas pelo projeto e definir a ordem dos itens de uma seção **Livro**.

## Decisões

- Arrastar um item para cima de uma pasta (ou do título do projeto) move o item para lá.
- Dentro de uma seção Livro, arrastar um item para cima ou para baixo de outro da mesma pasta muda a ordem; uma linha mostra onde ele vai cair. Numa pasta dentro do Livro, o meio da linha move para dentro e as bordas reordenam.
- A ordem manual existe só nas seções Livro. Fora delas, a ordem continua: pastas primeiro, depois alfabética.
- A ordem fica no `project.json`, na própria seção: `"order": ["prologo.md", "parte-2", "parte-2/cap-3.md"]` (caminhos relativos à pasta da seção). Os nomes dos arquivos não mudam. Itens fora da lista aparecem depois, na ordem de sempre.
- Renomear, mover ou mandar para a Lixeira atualiza a lista.
- Pastas de seção não podem ser movidas: seções ficam na raiz do projeto.
- O Rust confere que origem e destino estão dentro do projeto, nunca sobrescreve e não move uma pasta para dentro dela mesma.
- O arquivo aberto segue o mover; alterações não salvas continuam no editor.
- Alternativa sem arrastar, no menu de contexto: "Mover para ▸ (pasta)" em qualquer item e, no Livro, "Mover para cima" e "Mover para baixo".
- A janela não captura mais arquivos arrastados do Finder (`dragDropEnabled: false`), para o arrastar dentro da barra lateral funcionar.

## Fora do escopo

- Arrastar arquivos do Finder para dentro do app.
- Arrastar vários itens de uma vez.
- Reordenar arrastando um item vindo de outra pasta (ele é movido e vai para o fim).
- Numerar capítulos e exportar o livro inteiro.

## Critérios de aceite

- [ ] Arrastar um arquivo para uma pasta o move; o arquivo aberto continua aberto no novo lugar.
- [ ] Mover para uma pasta com um item de mesmo nome mostra erro e não altera nada.
- [ ] Num Livro, arrastar reordena e a ordem continua após reabrir o app.
- [ ] "Mover para cima/baixo" e "Mover para ▸" funcionam pelo menu.
- [ ] Pastas de seção não podem ser arrastadas nem movidas pelo menu.
