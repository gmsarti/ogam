# PRD — Etapa 2.16: Links entre Arquivos e Referências

## Objetivo

Ligar arquivos do projeto com `[[nome]]` e ver quais arquivos apontam para o que está aberto, como nos verbetes interligados.

## Decisões

- Sintaxe: `[[nome]]` ou `[[nome|texto]]`, em que `nome` é o nome do arquivo sem `.md`. A busca ignora maiúsculas; se houver mais de um arquivo com o mesmo nome, vale o da mesma pasta do arquivo atual e, depois, o de caminho mais curto.
- Só funcionam em arquivos dentro de um projeto aberto; fora dele `[[...]]` é texto comum.
- O texto do arquivo não muda: `[[...]]` continua literal no Markdown e aparece como link (cor de destaque, sublinhado) com os colchetes esmaecidos. Um link sem arquivo correspondente aparece apagado, com sublinhado tracejado.
- `Cmd+clique` abre o arquivo do link (perguntando sobre alterações não salvas). Num link sem arquivo, pergunta "Criar <nome>.md?" e cria o arquivo na pasta do arquivo atual, já aberto.
- Ao digitar `[[`, uma lista mostra os arquivos do projeto, filtrada enquanto se digita (mesma busca aproximada da paleta). ↑↓ escolhem, Enter ou Tab completam `nome]]`, Esc fecha; também dá para clicar.
- Painel "Referências" no lado direito (um de três, com Comentários e Estrutura), aberto pelo ícone de link na barra de título ou pelo comando "Mostrar referências" da paleta. Lista os arquivos que apontam para o aberto, com o trecho da linha de cada link; clicar abre o arquivo. A lista é calculada no Rust ao abrir o painel e depois de cada salvamento.

## Fora do escopo

- Renomear ou mover um arquivo não atualiza os links que apontam para ele.
- Links para títulos (`[[nome#título]]`) e caminhos com pasta no nome (`[[pasta/nome]]`).
- Ignorar `[[...]]` dentro de código (eles também contam como links).

## Critérios de aceite

- [ ] Abrir e salvar um arquivo com `[[nome]]` e `[[nome|texto]]` sem editar mantém o texto idêntico (sem `\[`).
- [ ] Links existentes e inexistentes aparecem com estilos diferentes.
- [ ] `Cmd+clique` abre o arquivo do link; num link inexistente, cria o arquivo depois de confirmar.
- [ ] Digitar `[[` sugere arquivos e Enter completa o link.
- [ ] O painel Referências lista quem aponta para o arquivo aberto e abre cada um com um clique.
