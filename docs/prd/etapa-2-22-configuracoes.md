# PRD — Etapa 2.22: Configurações

## Objetivo

Reunir as preferências do app numa tela de Configurações, guardadas num arquivo do app, e oferecer tema claro, fonte e tamanho do texto.

## Decisões

- As preferências ficam em `settings.json`, na pasta de configuração do app (no macOS, `~/Library/Application Support/com.gmsarti.ogam/`), fora das pastas dos projetos. A gravação é atômica, como a dos documentos.
- Arquivo ausente: no primeiro início ele é criado a partir das preferências que estavam no armazenamento local (salvamento automático, corretor ortográfico, modos de escrita e meta diária). Arquivo inválido, ilegível ou grande demais (64 KB): valem os padrões, o problema fica no log e o arquivo só é reescrito na próxima mudança. Valores inválidos de uma chave voltam ao padrão; chaves desconhecidas são ignoradas e somem na próxima gravação.
- Continuam no armazenamento local: projetos e arquivos recentes, o último projeto aberto e as palavras escritas hoje (são estado, não preferência).
- As configurações são lidas antes da primeira renderização, então o editor já começa com elas e o tema não pisca.
- A tela abre com `Cmd+,` ou com o comando "Configurações…" da paleta, no estilo da paleta, e fecha com `Esc` ou clicando fora. Toda mudança vale na hora e é salva.
- **Geral:** Salvamento automático, Corretor ortográfico, Tipografia automática, Modo foco, Modo máquina de escrever (liga/desliga) e Meta diária (0 = sem meta). Os comandos da paleta que já ligavam e desligavam essas opções continuam funcionando e alteram as mesmas configurações.
- **Aparência:** Tema Escuro (padrão, o visual atual), Claro ou Sistema (segue o macOS, inclusive se ele mudar com o app aberto); Fonte do texto Serifada, Sem serifa (padrão, Inter) ou Mono; Tamanho do texto de 13 a 21 px (padrão 15). Fonte e tamanho valem só para o texto do editor, não para a interface.
- O tema claro usa os mesmos tokens do design system com outra paleta (papel quente), documentada em `docs/design-system.md`. Os diagramas Mermaid seguem o tema; os já desenhados mudam quando o diagrama é editado ou o arquivo reaberto.

## Fora do escopo

- Seções de Sincronização e Agentes de IA (Etapas 3 e 4).
- Editar atalhos de teclado.
- Configurações por projeto.
- Escolher o modelo de ditado.

## Critérios de aceite

- [ ] `Cmd+,` e "Configurações…" abrem a tela; `Esc` fecha.
- [ ] Desligar o corretor, o salvamento automático ou um modo de escrita na tela vale na hora e aparece igual na paleta, e vice-versa.
- [ ] Escolher Claro troca as cores de toda a interface; Sistema acompanha o macOS.
- [ ] Fonte e tamanho mudam o texto do editor, não a barra lateral nem a barra de status.
- [ ] Reiniciar o app mantém as escolhas; quem já usava o app mantém as preferências que tinha antes desta etapa.
- [ ] Um `settings.json` inválido não impede o app de abrir (valem os padrões).
