# PRD — Etapa 2.7b: Tela Inicial e Projetos Recentes

## Objetivo

Dar ao app um ponto de partida, como no mockup `Gemini_Generated_Image_4d3c6d075e4da10a-main-screen.jpeg`: abrir um projeto, começar um documento ou voltar a um projeto recente.

## Decisões

- A tela inicial aparece quando não há projeto nem arquivo aberto e nenhum documento novo foi começado: na primeira vez que o app abre, ao fechar um projeto e quando o último projeto não pode ser reaberto.
- O app continua reabrindo, ao iniciar, o projeto que estava aberto quando foi fechado, com o último documento aberto nele. "Fechar projeto" fecha o documento (salvando ou perguntando antes se houver alterações não salvas), leva à tela inicial e o app passa a abrir nela.
- Abrir um projeto reabre o último documento aberto nele. Sem histórico, mostra a página do projeto (nome, documentos recentes e a dica "Escolha um documento na barra lateral ou ⌘N"), nunca um documento "Sem título" avulso. `Cmd+N` continua criando um "Sem título".
- Conteúdo: logo, nome e frase do app; cartões "Abrir pasta" e "Novo documento"; atalho "Abrir arquivo…"; lista de projetos recentes.
- Cada projeto recente mostra nome da pasta, caminho, os tipos das suas seções em etiquetas e quando foi aberto ("há 2 h"). O ícone é o do primeiro tipo de seção, ou uma pasta. Um campo filtra a lista; um "×" tira o projeto da lista sem mexer na pasta.
- A lista guarda até 12 projetos, o mais recente primeiro, e é atualizada sempre que um projeto é aberto ou suas seções mudam. Um projeto que não abre mais (pasta movida ou apagada) mostra o erro e sai da lista.
- A lista fica no armazenamento interno do app, não nas pastas dos projetos. Um registro corrompido é lido como lista vazia, sem travar o app.
- O logo "Ogam" no canto superior esquerdo leva à tela inicial, como o comando "Ir para a página inicial"; a paleta abre com `Cmd+P`. O campo "⌘P Ir para arquivo…" saiu da barra de título.
- A paleta tem o comando "Ir para a página inicial", que fecha o documento e o projeto (perguntando antes se houver alterações não salvas) e mostra a tela inicial.
- O editor continua montado, oculto, atrás da tela inicial; `Cmd+N`, `Cmd+O` e `Cmd+Shift+O` funcionam nela.

## Fora do escopo

- Versão do app e estado da sincronização no rodapé (Etapa 3).
- Filtro por tipo de seção.
- Mostrar `~` no lugar da pasta pessoal.

## Critérios de aceite

- [ ] Na primeira abertura aparece a tela inicial; "Novo documento" leva ao editor.
- [ ] Abrir e fechar um projeto o coloca na lista, com as etiquetas das seções.
- [ ] Clicar num projeto recente o abre; um projeto apagado mostra erro e sai da lista.
- [ ] O filtro e o "×" funcionam.
