# PRD — Etapa 2.6: Comentários Ancorados (primeira parte)

## Objetivo

Comentar trechos de um arquivo do projeto, com balões na margem direita alinhados ao trecho, sem alterar o `.md`.

## Decisões

- Selecionar um trecho e clicar em **Comentar** no menu flutuante (ou `Cmd+Alt+M`) abre um campo na margem direita. `Enter` ou "Comentar" salva; `Shift+Enter` quebra a linha; `Esc` cancela.
- Comentários só funcionam em arquivos dentro de um projeto aberto. Fora dele, o botão fica inativo e explica o motivo.
- Os comentários ficam em `.ogam/comments.json` (formato no ADR 0003). O `.md` nunca é alterado. O primeiro comentário cria a pasta `.ogam/` se ela ainda não existir.
- A âncora é o trecho citado, com até 32 caracteres antes e depois para escolher a ocorrência certa quando o trecho se repete. O trecho comentado aparece destacado no texto (sem gravar nada no Markdown).
- Ao editar, o app procura o trecho de novo. Se ele não for encontrado (foi alterado ou apagado), o comentário vai para o fim da margem, em **Sem âncora**, mostrando o trecho original.
- Cada balão mostra autor ("Você"), tempo relativo ("agora", "há 5 min"), o texto e as ações **Resolver** (ou **Reabrir**) e **Excluir** (com confirmação). Clicar no balão seleciona o trecho.
- Resolvidos ficam ocultos e sem destaque; **Mostrar resolvidos** os exibe na margem.
- Renomear ou mover um arquivo (ou a pasta dele) leva os comentários junto; mandar para a Lixeira os remove. Nada é gravado quando nenhum comentário é afetado.
- O Rust gera o id e a data, confere que o arquivo está dentro do projeto, grava de forma atômica, preserva campos desconhecidos e nunca sobrescreve um `comments.json` inválido.

## Fora do escopo

- Respostas e conversas ("Responder").
- "Aplicar com IA" (Etapa 4).
- Editar o texto de um comentário.
- Comentários em documentos fora de um projeto.
- Reancorar por semelhança (*fuzzy match*) depois de edições grandes no trecho.

## Critérios de aceite

- [ ] Selecionar um trecho, clicar em Comentar e salvar cria um balão alinhado ao trecho, que fica destacado.
- [ ] O `.md` salvo é idêntico ao de antes do comentário.
- [ ] Resolver esconde o balão e o destaque; "Mostrar resolvidos" o traz de volta com "Reabrir".
- [ ] Excluir pede confirmação e remove o comentário.
- [ ] Apagar o trecho comentado leva o balão para "Sem âncora".
- [ ] Renomear ou mover o arquivo mantém os comentários; mandar para a Lixeira os remove.
- [ ] Os comentários continuam após reabrir o app.
