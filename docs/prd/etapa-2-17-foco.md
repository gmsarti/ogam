# PRD — Etapa 2.17: Modo Foco, Máquina de Escrever e Tipografia Automática

## Objetivo

Ajudar a escrever sem distrações e com a pontuação tipográfica do português, sem alterar o Markdown além do que a pessoa digita.

## Decisões

- **Modo foco:** esmaece (opacidade reduzida, com transição suave) todos os blocos do documento menos o que contém o cursor. É só decoração: o Markdown nunca muda.
- **Modo máquina de escrever:** mantém a linha do cursor no meio da área do editor ao digitar e ao mover o cursor pelo teclado. Uma margem em cima e embaixo deixa a primeira e a última linha chegarem ao meio. Seleção com o mouse não rola a tela.
- **Tipografia automática:** ao digitar, `"` vira “ ou ” e `'` vira ‘ ou ’ conforme o contexto (apóstrofo dentro da palavra vira ’), `--` vira travessão (—) e `...` vira reticências (…). Nunca dentro de código (bloco ou inline). Backspace logo após a troca desfaz e devolve o que foi digitado. Aspas retas que já estão nos arquivos não são alteradas.
- As regras são escritas no próprio Ogam (as mesmas expressões do `@tiptap/extension-typography`, que traz muitas outras trocas como setas, frações e ©), sem nova dependência.
- Os três modos ligam e desligam pela paleta: "Ativar/Desativar modo foco", "Ativar/Desativar modo máquina de escrever" e "Ativar/Desativar tipografia automática". Sem atalhos de teclado.
- Padrões: foco e máquina de escrever desligados, tipografia ligada. A escolha é lembrada entre sessões (vai para o arquivo de configurações na 2.22).
- A barra de status mostra "Foco" e "Máquina de escrever" quando ligados.

## Fora do escopo

- Atalhos de teclado para os modos.
- Esmaecer por frase ou por parágrafo dentro de listas (o foco é por bloco de primeiro nível).
- Aspas angulares («»), setas, frações e outros símbolos.
- Converter as aspas retas de arquivos existentes.

## Critérios de aceite

- [ ] Com o modo foco ligado, só o bloco do cursor fica em destaque e o destaque acompanha o cursor.
- [ ] Com a máquina de escrever ligada, a linha do cursor fica no meio da tela ao digitar; clicar com o mouse não faz a tela pular.
- [ ] `"olá"`, `d'água`, `--` e `...` viram “olá”, d’água, — e … ao digitar, mas não dentro de código.
- [ ] Backspace logo após a troca devolve o texto digitado.
- [ ] Abrir e salvar um arquivo com aspas retas não muda o arquivo.
- [ ] As escolhas continuam valendo depois de reiniciar o app.
