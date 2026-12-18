# PRD — Etapas 2.11 e 2.12: Salvamento Automático, Recuperação e Mudanças Externas

## Objetivo

Nunca perder texto: salvar sozinho, recuperar o que não foi salvo após uma falha e acompanhar mudanças feitas nos arquivos fora do Ogam.

## Decisões

### Salvamento automático e recuperação (2.11)

- Um documento com caminho é salvo sozinho 2 s depois da última edição (como no Obsidian) e também ao trocar de arquivo, fechar o projeto, ir para a página inicial, fechar a janela e quando a janela perde o foco. Usa o mesmo caminho do `Cmd+S` (mesma serialização, gravação atômica). `Cmd+S` continua salvando na hora.
- O salvamento automático pode ser desligado pela paleta ("Desativar salvamento automático"), guardado em `localStorage` `ogam.prefs.autosave` até as configurações da 2.22. Desligado, só o `Cmd+S` grava o arquivo; o texto alterado continua indo para a cópia de recuperação e trocar de arquivo volta a perguntar "Descartar?". O tempo não é configurável: como no Obsidian e no Google Docs, a proteção contra arrependimento fica nas cópias locais (2.26) e no histórico da Etapa 3.
- A barra de status continua mostrando "Salvo" / "Não salvo".
- Se o salvamento automático falhar, a mensagem de erro aparece uma vez (não a cada pausa na digitação) e o documento continua "Não salvo". A mensagem volta a aparecer só depois de um salvamento bem-sucedido seguido de nova falha.
- Um documento sem título nunca é gravado nas pastas do usuário: o texto vai para uma cópia de recuperação na pasta de dados do app (`<app data>/recovery/draft.json`), 2 s depois da última edição e ao perder o foco.
- Um documento com título cujo salvamento falhou também vai para a cópia de recuperação, com o seu caminho.
- Existe uma única cópia de recuperação (o app tem um documento aberto). Ela é apagada depois de um salvamento bem-sucedido, ao abrir outro arquivo ou documento novo e quando o usuário escolhe descartar as alterações. O tamanho é limitado a 20 MB.
- Ao iniciar, se há uma cópia de recuperação, o app pergunta "Encontramos um texto não salvo de <data>. Recuperar?". "Recuperar" abre o texto como "Não salvo", com o caminho original se tinha um (o próximo salvamento grava lá); "Descartar" apaga a cópia.
- Trocar de arquivo com um documento com título e alterações não salvas salva em vez de perguntar; a pergunta "Descartar?" fica para documentos sem título ou quando o salvamento falha.

### Mudanças feitas fora do app (2.12)

- O backend observa a pasta do projeto aberto (recursivamente) ou, sem projeto, a pasta do arquivo aberto (apenas ela), com a crate `notify` (via `notify-debouncer-mini`). As mudanças são agrupadas em ~300 ms e enviadas ao frontend no evento `disk-changed`. Pastas e arquivos ocultos (`.ogam/`, `.git/`, `.DS_Store`) e os arquivos temporários do próprio Ogam são ignorados.
- A cada evento a árvore do projeto é recarregada.
- Se o arquivo aberto mudou e o conteúdo é diferente do último lido ou gravado pelo Ogam:
  - sem alterações não salvas, ele é recarregado sem perguntar;
  - com alterações, o app pergunta "Este arquivo mudou fora do Ogam. Recarregar e perder suas alterações?" — "Recarregar" ou "Manter as minhas" (o próximo salvamento sobrescreve o arquivo).
- As gravações do próprio Ogam não disparam recarga (o conteúdo é comparado com o último gravado).
- Se o arquivo aberto foi removido ou renomeado fora do Ogam, o texto continua no editor como "Sem título" e "Não salvo", com o aviso "O arquivo foi removido ou renomeado fora do Ogam." Assim o salvamento automático não recria o arquivo antigo; `Cmd+S` pergunta onde salvar.

## Fora do escopo

- Indicador "Salvando…" na barra de status.
- Histórico de versões e várias cópias de recuperação.
- Atualizar os resultados da busca no projeto quando os arquivos mudam.
- Acompanhar um arquivo fora do projeto quando há um projeto aberto.
- Manter a posição de rolagem ao recarregar.

## Critérios de aceite

- [ ] Editar um arquivo e parar de digitar por 2 s grava o arquivo; a barra mostra "Salvo".
- [ ] Trocar de arquivo, fechar o projeto ou sair da janela salva as alterações.
- [ ] Um documento sem título não cria arquivos nas pastas do usuário; após fechar o app à força, ao reabrir ele oferece recuperar o texto.
- [ ] Um erro de gravação aparece uma vez e o documento fica "Não salvo".
- [ ] Editar o arquivo aberto em outro editor recarrega o texto no Ogam (ou pergunta, se houver alterações).
- [ ] Criar, renomear ou apagar arquivos no Finder atualiza a barra lateral.
- [ ] Apagar o arquivo aberto no Finder mantém o texto no editor como "Sem título".
- [ ] Salvar no Ogam não dispara a pergunta de mudança externa.
- [ ] Com o salvamento automático desligado pela paleta, editar não grava o arquivo, trocar de arquivo pergunta "Descartar?" e `Cmd+S` grava.
