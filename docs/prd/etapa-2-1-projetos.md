# PRD — Etapa 2.1: Projetos

## Objetivo

Abrir uma pasta como projeto e navegar pelos seus arquivos `.md` numa barra lateral.

## Decisões

- A Etapa 2 foi dividida em 2.1 (projetos), 2.2 (seções), 2.3 (ações na barra lateral), 2.4 (ordem manual), 2.5 (paleta `Cmd+P`) e 2.6 (comentários), um PR cada.
- Abrir uma pasta não grava nada nela. A `.ogam/` só é criada na 2.2, ao adicionar a primeira seção.
- O último projeto aberto é lembrado no armazenamento local do app (não no projeto) e reaberto ao iniciar. A tela inicial com projetos recentes fica para depois da Etapa 2.
- A árvore vem do Rust (`list_project`): pastas e arquivos `.md`, pastas primeiro, ordem alfabética; ignora itens ocultos e links simbólicos.

## Escopo

- Botão "Abrir pasta" e `Cmd+Shift+O`.
- Barra lateral com o nome do projeto e a árvore; pastas abrem e fecham; o arquivo atual fica destacado.
- Clicar num arquivo abre esse arquivo, com aviso se houver alterações não salvas.
- `Cmd+\` mostra e esconde a barra lateral.
- "Salvar" de um documento novo sugere a pasta do projeto; a árvore é atualizada depois de salvar.
- Documentos isolados continuam funcionando sem projeto.

## Fora do Escopo

- Abas e barra de status.
- Renomear, mover ou apagar arquivos pelo app.
- Detectar mudanças feitas fora do app (a árvore só atualiza ao abrir a pasta ou salvar).

## Critérios de Aceite

- [ ] `Cmd+Shift+O` abre a pasta e mostra a árvore de `.md`, sem `.git`, `.ogam` ou outros ocultos.
- [ ] Clicar num arquivo da árvore abre o arquivo e o destaca.
- [ ] Com alterações não salvas, trocar de arquivo pede confirmação.
- [ ] Ao reiniciar o app, o último projeto reaparece; se não for possível reabrir, o app mostra o erro e abre sem projeto.
- [ ] Nenhum arquivo é criado na pasta ao abri-la.
- [ ] Todos os checks de TS e Rust passam.
