# PRD — Etapa 2.26: Cópias Locais de Cada Arquivo

## Objetivo

Guardar cópias recentes de cada arquivo do projeto e permitir restaurar uma delas, como a Recuperação de arquivos do Obsidian.

## Decisões

- Ao salvar um arquivo de um projeto aberto (`Cmd+S` ou salvamento automático), o Ogam guarda uma cópia do texto salvo, no máximo uma a cada 5 minutos por arquivo, e só se o texto for diferente da cópia mais recente.
- As cópias ficam em `.ogam/versions/<caminho do arquivo no projeto>/<AAAAMMDD-HHMMSS>.md` (horário UTC, para que a ordem dos nomes seja a ordem do tempo). Cada arquivo guarda no máximo 50 cópias; as mais antigas são apagadas.
- Uma falha ao guardar a cópia nunca impede o salvamento: ela só é registrada no log.
- A paleta tem "Versões anteriores…" quando um arquivo do projeto está aberto. A janela lista as cópias à esquerda, da mais recente para a mais antiga ("hoje, 14:32", "ontem, 09:10", "12 dez, 18:05", no horário local) com o número de palavras, e mostra à direita o texto da cópia selecionada, só para leitura.
- "Restaurar esta versão" troca o texto do editor pelo da cópia num único passo: `Cmd+Z` traz o texto atual de volta. O documento fica com alterações não salvas e é gravado pelo fluxo normal de salvamento. Antes de restaurar, o texto que está no disco vira uma cópia (se for diferente da mais recente), para que nada se perca.
- "Fechar" ou Esc fecha a janela. Sem cópias, a janela diz: "Ainda não há versões anteriores deste arquivo. Elas são criadas enquanto você escreve, no máximo uma a cada 5 minutos."
- `.ogam/versions/` não aparece na barra lateral nem na busca no projeto (pastas ocultas já são ignoradas).
- Renomear ou mover um arquivo deixa as cópias no caminho antigo; o histórico com Git da Etapa 3 substitui este recurso.

## Fora do escopo

- Comparar versões (diff).
- Cópias de arquivos fora de um projeto.
- Configurar o intervalo ou o limite de cópias.

## Critérios de aceite

- [ ] Editar e salvar um arquivo do projeto cria uma cópia em `.ogam/versions/`; salvar de novo antes de 5 minutos não cria outra.
- [ ] Salvar sem mudar o texto não cria cópia repetida, e nunca há mais de 50 cópias por arquivo.
- [ ] "Versões anteriores…" lista as cópias com data e hora locais e mostra o texto da selecionada.
- [ ] Restaurar troca o texto, marca o documento como não salvo e `Cmd+Z` volta ao texto anterior.
- [ ] A pasta `.ogam/versions/` não aparece na barra lateral nem nos resultados da busca no projeto.
