# PRD — Etapa 2.9: Buscar e Substituir no Projeto

## Objetivo

Encontrar e substituir texto em todos os arquivos `.md` do projeto aberto.

## Decisões

- `Cmd+Shift+F` e o comando "Buscar no projeto" da paleta abrem a busca na barra lateral, no lugar da árvore de arquivos. O botão de fechar e Esc voltam à árvore. Só existe com um projeto aberto.
- Mesmas opções da busca no arquivo (2.8): diferenciar maiúsculas (`Aa`) e palavra inteira (`ab`), com texto literal (sem expressões regulares). Palavra inteira considera letras e números de qualquer idioma e o sublinhado.
- A busca roda no Rust sobre o texto bruto de cada `.md`, ignorando pastas ocultas e a `.ogam/`. Ela dispara 200 ms depois da última tecla.
- Os resultados ficam agrupados por arquivo (nome, pasta e número de ocorrências); cada ocorrência mostra o número da linha e um trecho com o termo destacado.
- A busca para em 1000 ocorrências e o painel avisa que mostra só as primeiras.
- Clicar numa ocorrência abre o arquivo (perguntando sobre alterações não salvas, como sempre) e a seleciona com a barra de busca do arquivo, já com o mesmo termo e opções.
- "Substituir todos" troca em todo o projeto depois de confirmar, informando ocorrências e arquivos e que não pode ser desfeito com `Cmd+Z`. "Substituir" ao lado de cada arquivo troca só nele, sem confirmação.
- Os arquivos são regravados pelo Rust com a mesma gravação atômica do salvar, e o painel informa quantas ocorrências foram substituídas.
- Se o arquivo aberto tem alterações não salvas e seria alterado, nada é substituído: o Ogam pede para salvar antes. Se estava salvo, é recarregado no editor.
- Comentários cujo trecho foi alterado perdem a âncora e passam a "Sem âncora".

## Fora do escopo

- Expressões regulares, preservar maiúsculas e buscar ignorando acentos.
- Desfazer uma substituição no projeto.
- Filtrar por pasta ou tipo de seção.
- Buscar num trecho que atravessa formatação (ex.: `gato **preto**` procurando "gato preto"), já que a busca é no texto bruto.

## Critérios de aceite

- [ ] `Cmd+Shift+F` mostra as ocorrências de todos os `.md` do projeto, agrupadas por arquivo, sem incluir `.ogam/` nem pastas ocultas.
- [ ] As opções de maiúsculas e palavra inteira mudam os resultados.
- [ ] Clicar numa ocorrência abre o arquivo com ela selecionada.
- [ ] "Substituir todos" pede confirmação e altera os arquivos no disco; o arquivo aberto e salvo é recarregado.
- [ ] Com alterações não salvas no arquivo aberto, a substituição que o alcançaria é bloqueada com um aviso.
- [ ] Esc volta à árvore de arquivos.
