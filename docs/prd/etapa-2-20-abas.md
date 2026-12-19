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
- Arrastar uma aba muda a ordem das abas; a ordem volta com o projeto. Soltar um arquivo da barra lateral na barra de abas o abre numa aba nova naquele lugar (ou leva até lá a aba que já o tem).
- Tela dividida: até três painéis lado a lado, com uma barra de abas só. Cada painel mostra uma aba, e a aba do painel em foco fica destacada; as que estão à vista em outro painel ficam meio destacadas. Uma linha no topo marca o painel em foco.
- Para dividir: "Dividir à direita" na paleta (abre um painel vazio), "Abrir à direita" no menu de uma aba escondida, ou soltar uma aba ou um arquivo na borda direita do texto. Soltar no resto do painel abre ali.
- Clicar num painel lhe dá o foco. A barra de status, a busca, os comentários, a estrutura e as referências seguem o painel em foco. Sair de um painel salva o documento dele, como trocar de aba; um painel sem foco nunca tem alterações não salvas, e o que mudar no disco aparece nele na hora.
- O divisor entre painéis se arrasta para redimensionar (ou com as setas, com o divisor em foco); nenhum painel fica com menos de 15% da largura.
- Fechar a aba de um painel fecha o painel. O × do painel fecha só o painel: a aba continua aberta, escondida.
- Um documento aparece em um painel só, como em uma aba só.
- O corretor e os modos de escrita valem para todos os painéis e abas.

## Fora do escopo

- Fixar abas, uma barra de abas por painel, dividir na vertical (um painel em cima do outro) e o mesmo documento em dois painéis.
- Reabrir a tela dividida com o projeto: as abas voltam, num painel só.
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
- [ ] Arrastar abas muda a ordem, e um arquivo solto na barra de abas abre numa aba nova naquele lugar.
- [ ] "Dividir à direita" e soltar na borda direita abrem um segundo e um terceiro painel; o quarto não é oferecido.
- [ ] Clicar num painel muda a aba ativa, a barra de status e os painéis laterais; sair dele salva o documento.
- [ ] O divisor redimensiona os painéis com o mouse e com as setas.
