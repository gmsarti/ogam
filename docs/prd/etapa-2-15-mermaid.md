# PRD — Etapa 2.15: Diagramas Mermaid

## Objetivo

Ver blocos de código ` ```mermaid ` como diagramas dentro do editor, sem mudar o Markdown.

## Decisões

- Um bloco de código com a linguagem `mermaid` mostra o diagrama no lugar do código. Clicar no diagrama põe o cursor no fim do código, que aparece para edição com o diagrama logo abaixo; ao sair do bloco, só o diagrama fica visível.
- O diagrama é uma decoração (widget) depois do bloco: o documento não muda e o arquivo continua um bloco ` ```mermaid ` comum.
- Ao digitar, o diagrama é redesenhado após 400 ms sem digitação; o anterior continua visível enquanto isso. O primeiro desenho de cada bloco é imediato.
- Erro de sintaxe: o código continua visível e a mensagem do Mermaid aparece numa caixa discreta logo abaixo, sem stack trace.
- A biblioteca `mermaid` (MIT) entra no build e é carregada com `import()` só quando um documento tem um diagrama: não pesa na abertura do app e funciona offline. Configuração: `securityLevel: "strict"`, `startOnLoad: false`, tema escuro com as cores do design system.
- A paleta tem "Inserir diagrama", que insere um bloco com um exemplo pequeno (`graph TD` / `A --> B`).

## Fora do escopo

- Exportar o diagrama como imagem.
- Editor visual de diagramas e pré-visualização lado a lado.
- Tema claro.

## Critérios de aceite

- [ ] Um arquivo com um bloco ` ```mermaid ` abre mostrando o diagrama e é salvo sem nenhuma alteração.
- [ ] Clicar no diagrama mostra o código; ao sair do bloco, o diagrama volta, já atualizado.
- [ ] Um diagrama com erro mostra a mensagem e mantém o código visível.
- [ ] "Inserir diagrama" na paleta cria um diagrama funcional.
- [ ] O app abre sem carregar o Mermaid enquanto nenhum documento tem diagrama.
