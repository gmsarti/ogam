# PRD — Etapa 2.19: Corretor Ortográfico

## Objetivo

Sublinhar palavras com erro de grafia enquanto se escreve, em pt-BR, com sugestões no clique direito.

## Decisões

- Usa o corretor do macOS pelo próprio WKWebView: a área editável do editor recebe `spellcheck="true"` e `lang` com o idioma do documento. Nenhum dicionário ou integração nativa é empacotado.
- Idioma padrão `pt-BR`. Se o frontmatter YAML tiver `lang:` (ex.: `lang: en`, `lang: en_US`), esse valor é usado; o atributo acompanha edições no frontmatter.
- Blocos de código, código inline e o bloco de frontmatter têm `spellcheck="false"`. Os atributos só existem na tela: o Markdown salvo não muda.
- Clique direito no texto do editor mostra o menu nativo do WKWebView, que traz as sugestões de grafia no topo quando o clique cai numa palavra sublinhada. Nada no Ogam bloqueia o `contextmenu` no editor: os menus próprios (barra lateral) tratam só os seus elementos, e nem o Tauri nem o wry bloqueiam o menu no macOS (a opção `default_context_menus` do wry vale só para o WebView2 no Windows).
- A paleta tem "Desativar corretor ortográfico" / "Ativar corretor ortográfico". Começa ativado; a escolha fica em `localStorage` (`ogam.prefs.spellcheck`) até ir para Configurações (2.22). Ligar ou desligar não entra no histórico de desfazer.
- O idioma efetivo depende dos dicionários instalados no macOS (Ajustes > Teclado > Ortografia). O WebKit escolhe o dicionário pelo idioma do sistema/detecção automática; o `lang` é uma indicação, não uma garantia.

## Fora do escopo

- Integração nativa com `NSSpellChecker` ou dicionários próprios.
- Correção gramatical, "adicionar ao dicionário" próprio do Ogam e listas de palavras por projeto.
- Corretor no Windows e no Linux (depende do WebView de cada sistema).

## Critérios de aceite

- [ ] Uma palavra com erro aparece sublinhada no editor; o clique direito sobre ela mostra sugestões e trocar por uma sugestão corrige o texto.
- [ ] Texto dentro de blocos de código, código inline e frontmatter não é sublinhado.
- [ ] Um arquivo com `lang: en` no frontmatter tem `lang="en"` no editor.
- [ ] Desativar pela paleta remove os sublinhados; a escolha continua após reiniciar o app.
- [ ] O menu de contexto da barra lateral continua sendo o do Ogam.
- [ ] Abrir e salvar sem edições não muda o arquivo.
