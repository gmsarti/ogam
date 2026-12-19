# PRD — Etapa 2.20: Abas

## Objetivo

Manter vários documentos abertos ao mesmo tempo e alternar entre eles sem perder o lugar, como no Obsidian.

## Decisões

- As abas ficam no cabeçalho, no lugar do nome do arquivo. Cada uma mostra o nome e um botão de fechar; o botão `+` abre uma aba vazia.
- Um clique na barra lateral abre o arquivo na aba atual; `Cmd+clique` abre numa aba nova. Um arquivo fica aberto em uma aba só: abrir de novo um arquivo que já tem aba vai para ela.
- Atalhos: `Cmd+T` abre uma aba vazia, `Cmd+W` fecha a aba, `Ctrl+Tab`/`Ctrl+Shift+Tab` e `Cmd+Shift+[`/`]` passam para a próxima ou a anterior, `Cmd+1` a `Cmd+8` vão para a aba nessa posição e `Cmd+9` para a última. "Nova aba" e "Fechar aba" também estão na paleta.
- `Cmd+W` sai do item nativo "Fechar janela", que agora é `Cmd+Shift+W` e continua perguntando sobre alterações não salvas.
- Há um editor só. Cada aba escondida guarda o estado dele: desfazer, cursor, seleção e rolagem.
- Trocar de aba salva a que fica para trás, como trocar de arquivo. Se as alterações forem descartadas, a aba reabre com o texto do disco.
- Ao voltar a uma aba, o Ogam relê o arquivo. Se ele mudou fora do Ogam enquanto a aba estava escondida, a aba recarrega do disco (sem o desfazer anterior). Se o arquivo sumiu, a aba fecha com um aviso.
- Fechar a última aba volta para a página inicial do projeto, ou para a tela inicial.
- Renomear ou mover um arquivo ou pasta atualiza todas as abas abertas. Mover para a Lixeira fecha as abas dos arquivos apagados.
- As abas com arquivo do projeto voltam quando o projeto reabre, com a mesma aba ativa; só a ativa é lida na hora, as outras carregam quando você passa para elas. Abas sem título não voltam.
- Abrir um arquivo não entra no histórico de desfazer: `Cmd+Z` logo depois de abrir não traz de volta o texto do arquivo anterior.

## Fora do escopo

- Arrastar abas para reordenar, fixar abas e dividir a tela em dois painéis.
- Manter alterações não salvas numa aba escondida com o salvamento automático desligado: trocar de aba pergunta, como trocar de arquivo.
- Mais de um rascunho de recuperação: continua havendo um só, o da aba ativa.

## Critérios de aceite

- [ ] `Cmd+clique` na barra lateral abre o arquivo numa aba nova; um clique simples num arquivo já aberto vai para a aba dele.
- [ ] Voltar a uma aba mostra o texto, o cursor e a rolagem de quando ela foi deixada, e `Cmd+Z` desfaz o que foi digitado nela.
- [ ] Trocar de aba salva a anterior.
- [ ] `Cmd+T`, `Cmd+W`, `Ctrl+Tab`, `Cmd+Shift+[`/`]` e `Cmd+1`–`Cmd+9` funcionam.
- [ ] Fechar a última aba volta para a página inicial do projeto.
- [ ] Reabrir o projeto (ou o app) restaura as abas e a aba ativa.
- [ ] Renomear, mover e apagar arquivos mantém as abas coerentes.
