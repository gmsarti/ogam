# Design System — Ogam

## Identidade Visual
* **Estilo:** Técnico, limpo e focado em leitura/escrita (inspirado em Linear e Obsidian).
* **Símbolo:** Árvore geométrica minimalista (referência ao alfabeto Ogham).
* **Tipografia:** Inter (variável), empacotada no app.
* **Ícones:** SVG próprios em `src/icons.tsx` (traço de 1,75 sobre grade de 24, cor do texto); sem biblioteca de ícones.

## Paleta de Cores (Dark Mode Padrão)
* **Fundo principal (Editor):** `#121316`
* **Fundo secundário (Sidebar / Modais):** `#16171C`
* **Bordas sutis (1px):** `#262830`
* **Destaque primário (Foco, Sync, Aplicar com IA):** `#5B5BD6` / `#6366F1` (Índigo)
* **Diff Remoção:** Fundo vermelho escuro translúcido + texto riscado
* **Diff Adição:** Fundo verde esmeralda escuro translúcido
* **Conflito Git:** Destaque âmbar sutil

## Telas Mapeadas (Referências em `docs/mockups/`)
1. **Tela Inicial:** Ações rápidas (Abrir Pasta / Novo Documento) + Projetos Recentes com badges das seções.
2. **Workspace Principal:** Sidebar esquerda retrátil + abas no topo + editor contínuo central + barra de status com botão `Sincronizar`.
3. **Comentários Flutuantes:** Balões ancorados na margem direita (estilo Google Docs) sem aba fixa, com botão `Aplicar com IA`.
4. **Diff Visual de IA:** Bloco inline com original/sugestão e barra de ações (`Aceitar`, `Rejeitar`, `Refinar`).
5. **Resolução de Conflitos:** Tela dividida (*Sua versão local* vs. *Versão remota Linux*) com ações por bloco.
6. **Paleta de Comandos (`Ctrl+P`):** Modal centralizado para busca de arquivos e ações rápidas.
7. **Configurações:** Navegação lateral cobrindo Geral, Aparência, Seções, Sincronização Git (SSH/Tailscale) e Agentes de IA.
