# Design System — Ogam

## Identidade Visual
* **Estilo:** Técnico, limpo e focado em leitura/escrita (inspirado em Linear e Obsidian).
* **Símbolo:** Árvore geométrica minimalista (referência ao alfabeto Ogham).
* **Tipografia:** Inter (variável), empacotada no app.
* **Ícones:** SVG próprios em `src/icons.tsx` (traço de 1,75 sobre grade de 24, cor do texto); sem biblioteca de ícones.

## Tokens de Cor
Definidos em `src/index.css` (`@theme`, escuro) e trocados por `data-theme="light"` no `<html>` (Configurações → Aparência; "Sistema" segue `prefers-color-scheme`). No Tailwind viram classes (`bg-elevated`, `text-link`, `shadow-elevated`…). O tema claro usa papel quente, sem branco puro.

| Token | Escuro | Claro | Uso |
| :--- | :--- | :--- | :--- |
| `canvas` | `#111215` | `#FAF8F3` | Fundo do editor |
| `surface` | `#17181D` | `#F2EEE6` | Sidebar, barras, cards |
| `elevated` | `#1E1F26` | `#FDFBF7` | Paleta, busca, popups, menu de formatação, modais |
| `line` | `#262830` | `#E2DDD1` | Bordas sutis (1px) |
| `line-strong` | `#2E3039` | `#D6D0C2` | Borda de `elevated`, barra da citação |
| `accent` | `#5B5BD6` | `#4F46E5` | **Só** foco (`:focus-visible`, `accent-color`), ação primária e estado selecionado/ligado (fundo 15% + anel 40%) |
| `link` | `#A5B4FC` | `#4F46E5` | Links e `[[wiki-links]]` (colchetes a 40%) |
| `ink` / `muted` | `#E4E4E9` / `#90929D` | `#24221E` / `#5F5B54` | Texto / texto secundário |
| `selection` | índigo 35% | índigo 22% | `::selection` e seleções extras (Cmd+D) |
| `search` / `search-current` | âmbar 28% / `#F59E0B` | âmbar 35% / `#F59E0B` | Ocorrências de busca / atual |
| `warning` | `#F5B041` (usar a 80%) | `#B45309` | Estado pendente ("Não salvo") |
| `danger` / `danger-text` | `#EF4444` (fundo 10%, borda 40%) / `#FCA5A5` | `#DC2626` / `#B91C1C` | Erros (ex.: mermaid) |
| `control` | `#6B6D78` | `#8F897D` | Borda de checkbox |
| `scrim` | preto 55% + `blur(2px)` | `#24221E` 25% | Fundo atrás de modais |
| `shadow-elevated` | `0 24px 64px` preto 55% | idem, `#24221E` 18% | Sombra de `elevated` |

* **Botões:** `Button` e `IconButton` em `src/Button.tsx`. Variantes: primário (`bg-accent`, texto branco), secundário (borda `line-strong`), ghost (texto `muted`, fundo `line` no hover) e destrutivo (texto `danger-text`, fundo `danger` 10% no hover). Altura mínima de 28px; botões só de ícone têm área de clique de pelo menos 24×24px, com o nome e o atalho no `title`.
* **Chips** são neutros (`bg-line` + `text-muted`); o índigo não marca categoria.
* **Selects** são nativos, sem a aparência do sistema: chevron em `muted` à direita (`index.css`); o menu que abre segue o tema via `color-scheme`.
* **Painéis da direita** (estrutura, quem cita, comentários) têm 18rem, título em caixa-alta 11px `muted` e não cobrem o texto: a coluna do texto fica centrada e só se desloca quando falta espaço. Trechos de arquivos aparecem sem Markdown (`snippet.ts`). A barra de busca flutua sobre o texto.
* **Comentário resolvido:** sem esmaecer (a opacidade derruba o contraste); corpo em `muted` e selo "Resolvido".
* **Contraste (WCAG):** texto ≥ 4.5:1 sobre `canvas`, `surface` e `elevated` nos dois temas; foco e bordas de controle ≥ 3:1.
* **Diff de IA (futuro):** remoção em vermelho translúcido + riscado; adição em verde esmeralda translúcido. **Conflito Git:** âmbar sutil.

## Tipografia do Editor
Corpo em 17px (padrão das Configurações), `line-height: 1.7`, medida de `36em` (~70 caracteres por linha). Os marcadores `#` dos títulos ficam pendurados na margem esquerda (0.6em, 35% de opacidade) e dão lugar à seta de recolher no hover. A fonte (Serifada / Sem serifa / Mono) e o tamanho escolhidos valem só para o texto do editor; a interface continua em Inter.

## Telas Mapeadas (Referências em `docs/mockups/`)
1. **Tela Inicial:** Ações rápidas (Abrir Pasta / Novo Documento) + Projetos Recentes com badges das seções.
2. **Workspace Principal:** Sidebar esquerda retrátil + abas no topo + editor contínuo central + barra de status com botão `Sincronizar`.
3. **Comentários Flutuantes:** Balões ancorados na margem direita (estilo Google Docs) sem aba fixa, com botão `Aplicar com IA`.
4. **Diff Visual de IA:** Bloco inline com original/sugestão e barra de ações (`Aceitar`, `Rejeitar`, `Refinar`).
5. **Resolução de Conflitos:** Tela dividida (*Sua versão local* vs. *Versão remota Linux*) com ações por bloco.
6. **Paleta de Comandos (`Ctrl+P`):** Modal centralizado para busca de arquivos e ações rápidas.
7. **Configurações:** Navegação lateral cobrindo Geral, Aparência, Seções, Sincronização Git (SSH/Tailscale) e Agentes de IA.
