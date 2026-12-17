# PRD — Etapa 2.7a: Visual da Janela e do Editor

## Objetivo

Aproximar a janela e o editor dos mockups em `docs/mockups/` e do `docs/design-system.md`, sem novas funcionalidades.

## Decisões

- A 2.7 foi dividida em 2.7a (janela e editor) e 2.7b (tela inicial com projetos recentes).
- **Barra de título integrada** (`titleBarStyle: "Overlay"`): os botões de janela do macOS ficam sobre a barra do app, que serve para arrastar a janela. Nela ficam o logo, o botão da barra lateral, o nome do arquivo (com ● se houver alterações não salvas), o campo "⌘P Ir para arquivo…" e o botão do painel de comentários.
- **Ações de arquivo no menu nativo** "Arquivo" (Novo documento, Abrir…, Abrir pasta…, Salvar, Salvar como…), além dos atalhos de sempre. Os botões de texto saíram do cabeçalho. O menu mantém os menus padrão do macOS (Ogam, Editar, Janela) para copiar, colar e desfazer continuarem funcionando.
- **Ícones e logo em SVG próprios** (`src/icons.tsx`), sem biblioteca de ícones. Cada tipo de seção tem um ícone: Diário (calendário), Livro (livro), Verbete (marcador), Projeto (esquadro), Fichamento (ficha).
- **Barra lateral:** nome do projeto em versalete, ícones de pasta, arquivo e seção, item aberto destacado com fundo e borda índigo, e rodapé fixo com "Adicionar seção" e "Fechar projeto".
- **Editor:** fonte Inter empacotada no app (`@fontsource-variable/inter`, licença OFL; nada é baixado da internet), títulos com `#`/`##`/`###` esmaecidos à esquerda (só visual, o Markdown não muda), e estilos para tabela, citação e código.
- **Barra de status:** caminho (projeto / pastas / arquivo), contagem de palavras e caracteres, "Markdown" e "Salvo" ou "Não salvo".
- O painel de comentários pode ser ocultado; criar um comentário o mostra de novo.

## Fora do escopo

- Tela inicial com projetos recentes (2.7b).
- Abas, botão Sincronizar e ramo do Git (Etapa 3), Tags e Configurações.
- Barra de título em Windows e Linux (o recuo para os botões de janela é do macOS).
- Ícone do aplicativo a partir do novo logo.

## Critérios de aceite

- [ ] A janela pode ser arrastada pela barra de título, e os botões do macOS não cobrem o logo.
- [ ] O menu "Arquivo" abre, salva e cria documentos; copiar, colar e desfazer continuam funcionando.
- [ ] A barra lateral mostra ícones por tipo de seção e destaca o arquivo aberto.
- [ ] Títulos mostram os marcadores esmaecidos e o arquivo salvo continua igual.
- [ ] A barra de status mostra o caminho e as contagens, que mudam ao digitar.
