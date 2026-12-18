# Etapa 2.25: salvar sem escapar à toa

## Problema
O `@tiptap/markdown` coloca barra invertida antes de `\ ` * _ [ ] ~` e troca `& < >` por entidades HTML em todo texto. Abrir e salvar `a [b] c` gravava `a \[b\] c`; `nome_arquivo` virava `nome\_arquivo`; `a < b` virava `a &lt; b`. O texto aparece igual, mas o arquivo muda e isso polui o Git.

Durante a investigação apareceram dois problemas do mesmo tipo, corrigidos aqui:
- Listas de tarefas (`- [ ]`, `- [x]`) perdiam a caixa ao salvar, porque o editor não tinha a extensão de tarefas.
- Um parágrafo que começa com `#`, `-`, `+` ou `1.` (escrito como `\# x`) era salvo sem a barra e virava título ou lista ao reabrir.

## Decisões
- O texto só recebe escape onde, sem ele, seria lido como Markdown: `*`/`_`/`~` que podem abrir ou fechar ênfase, `[` cujo `]` é seguido de `(`, `[` ou `:`, `&` antes de `nome;`, `<` antes de uma tag, `\` antes de pontuação, e marcadores de título, lista e citação no início da linha.
- Cada resultado é conferido: o Markdown gerado é lido de novo e precisa dar o mesmo documento. Tenta primeiro a versão mais enxuta, depois uma mais cautelosa, e por último a saída original da biblioteca. Assim, um caso que as regras não previram nunca altera o conteúdo; no máximo volta a ter barras.
- A troca é feita no próprio gerenciador de Markdown do editor (`encodeTextForMarkdown`), em `src/markdown-escape.ts`. Blocos e trechos de código continuam literais.
- Tarefas: `TaskList` e `TaskItem` de `@tiptap/extension-list` (MIT, mesma versão das outras extensões), com tarefas aninhadas.

## Fora do escopo
- Escapes que o autor escreveu sem necessidade (`\]` depois de um `\[`, `&amp;`) são normalizados para a forma mínima equivalente.
- Ênfase com `_x_` continua sendo salva como `*x*`, e `* item` como `- item`: o editor não guarda qual marcador foi usado.
- HTML no meio do texto (`<b>`) continua sendo descartado pelo leitor de Markdown.

## Critérios de aceite
- [ ] Abrir e salvar `a [b] c`, `nome_arquivo`, `2 * 3`, `~5 km`, `a < b & c`, `C:\pasta` e `[[Ideias]]` não muda o arquivo.
- [ ] `- [ ] tarefa` e `- [x] feita` aparecem como caixas marcáveis e voltam iguais ao salvar.
- [ ] Digitar no editor `*não é itálico*`, `[não é](link)` ou `# não é título` e salvar grava o texto com os escapes necessários, e ao reabrir aparece o mesmo texto.
- [ ] Tabelas, código e links continuam voltando iguais.
