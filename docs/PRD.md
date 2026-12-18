# PRD — Ogam (v1.0)

## 1. Visão Geral
O **Ogam** é um aplicativo de leitura, escrita e edição de textos **offline e local-first**, inspirado na fluidez do Obsidian e na organização estruturada do Notion. Ele combina escrita em texto contínuo (Markdown puro no disco) com barra de formatação visual, projetos organizados em seções combináveis, comentários ancorados com ação de IA e sincronização manual via Git para um servidor pessoal (notebook Linux).

## 2. Objetivos do Projeto
* **Propriedade total dos dados:** Todos os textos são arquivos `.md` padrão, legíveis em qualquer editor.
* **Acessibilidade dupla:** Produtivo para quem domina sintaxe Markdown e intuitivo via botões para quem não conhece.
* **Sincronização sob controle:** Uso em múltiplos dispositivos (não simultâneos) sem depender de nuvem proprietária.
* **IA integrada ao fluxo de revisão:** Criação de novos textos e edição cirúrgica de parágrafos com aprovação via diff visual.
* **Aprendizado estruturado:** Construído em etapas incrementais com entregáveis verificáveis e qualidade garantida via CI/CD no GitHub.

## 3. Plataformas Alvo
* **Fase 1 (Desktop):** Windows, macOS e Linux.
* **Fase 2 (Mobile):** Android (reaproveitando a base Tauri v2).

## 4. Requisitos Funcionais

### 4.1. Editor de Texto Contínuo
* Edição em texto contínuo (sem blocos arrastáveis).
* Suporte simultâneo a sintaxe Markdown em tempo real e barra flutuante (*Bubble Menu*) ao selecionar texto.
* Suporte a elementos ricos: títulos, listas, blocos de código, tabelas, imagens (salvas em `assets/`) e gráficos (ex: Mermaid).
* Suporte tanto a **documentos isolados** quanto a **projetos (diretórios)**.

### 4.2. Projetos, Seções e Ordenação Manual
* Carregar qualquer diretório local como projeto.
* **Seções combináveis:** um projeto é organizado em seções. Cada seção é uma pasta na raiz do projeto com um **tipo**, que define o que o app faz por ela. Um projeto pode ter qualquer combinação de seções, inclusive várias do mesmo tipo, ou nenhuma (projeto livre).
* **Tipos de seção** (definidos pela forma do trabalho, não pelo assunto):

  | Tipo | Forma | Comportamento | Exemplos de uso |
  |---|---|---|---|
  | **Diário** | Entradas datadas que se acumulam | Atalho "Entrada de hoje" (`AAAA-MM-DD.md`) | diário pessoal, diário dev, observação de aves, sessões de RPG, playtests |
  | **Livro** | Partes em sequência que formam um todo | Ordem manual dos capítulos; no futuro, exportar o todo | ficção, livro, dissertação, artigo |
  | **Verbete** | Entradas interligadas, sem ordem | Organização por categorias; no futuro, links entre verbetes | worldbuilding, cenário de RPG, documento de design de jogo, guia de espécies |
  | **Projeto** | Trabalhos práticos com materiais, medidas, etapas e imagens | Um projeto por pasta; no futuro, criado a partir de um modelo | marcenaria, encadernação |
  | **Fichamento** | Fontes, anotações e textos em produção | Referências separadas das anotações; no futuro, citações | pesquisa acadêmica, P&D, ciência de dados |

  Exemplos de combinação: campanha de RPG = Verbete `mundo/` + Diário `sessoes/`; jogo = Verbete `design/` + Diário `playtests/`; dissertação = Fichamento `fontes/` + Livro `texto/`.
* Seções ficam registradas em `.ogam/project.json`. Adicionar uma seção cria a pasta se ela não existir; remover uma seção só tira o registro e nunca apaga a pasta.
* **Ordenação manual** de documentos e seções na barra lateral (salva em `.ogam/project.json`).
* Imagens ficam em `assets/` na raiz do projeto.
* **Fora do v1.0 por enquanto:** modelos de nota (ex.: ficha de projeto de marcenaria, ficha de observação de ave, ficha de sessão de RPG) e predefinições de projeto (conjuntos prontos de seções).
* Busca rápida e paleta de comandos (`Ctrl+P` / `⌘P`).

### 4.3. Comentários Ancorados (Estilo Google Docs)
* Selecionar qualquer parágrafo, tabela, imagem ou gráfico para anexar um comentário.
* Exibição em **balões flutuantes na margem direita** alinhados ao trecho (sem barra lateral fixa ocupando espaço permanente).
* Comentários salvos em `.ogam/comments.json` sem sujar o arquivo `.md`.
* Botão **"Aplicar com IA"** dentro do balão de comentário.

### 4.4. Sincronização Local-First (Notebook Linux)
* Botão manual **"Sincronizar"** na barra de status inferior (sem sincronização em tempo real).
* Sincronização via Git sobre SSH conectado ao notebook Linux via Tailscale.
* **Tela de Resolução de Conflitos:** Quando houver divergência entre dispositivos, exibir comparação lado a lado (*Local* vs. *Remoto*) com ações por bloco: *Manter Local*, *Aceitar Remoto*, *Manter Ambos* ou *Editar manualmente*.

### 4.5. Integração com Agentes de IA
* **Criação de textos:** Acionar agente (CLI ou API) com contexto da pasta do projeto para gerar novos `.md`.
* **Edição cirúrgica:** Selecionar parágrafo ou clicar em "Aplicar com IA" em um comentário.
* **Diff visual inline:** Exibir texto original riscado em vermelho e sugestão em verde com botões *Aceitar*, *Rejeitar* e *Refinar*.

## 5. Requisitos Não Funcionais
* **Offline-first:** 100% funcional sem internet (exceto sync e chamadas de IA).
* **Performance:** Inicialização rápida e baixo consumo de RAM (binário nativo Tauri v2).
* **Segurança:** Nenhum segredo/chave de API versionado no Git; chaves armazenadas localmente no sistema.

## 6. Roadmap e Entregáveis Verificáveis
* **Etapa 0 (Fundação & CI):** Monorepo Tauri v2 + TS strict + Rust + GitHub Actions travando PRs com erro de lint/tipo/segurança.
* **Etapa 1 (Editor Isolado):** Abrir, editar e salvar `.md` isolados com TipTap e Bubble Menu.
* **Etapa 2 (Projetos & Comentários):** Seções combináveis, ordenação manual, busca `Ctrl+P` e balões de comentário.
  * Entregue em partes: 2.1 projetos, 2.2 seções, 2.3 ações na barra lateral, 2.4 ordem manual, 2.5 paleta `Cmd+P`, 2.6 comentários, 2.7 visual (2.7a janela e editor; 2.7b tela inicial com projetos recentes).
  * **2.7 (Visual):** aproxima a interface dos mockups em `docs/mockups/` e do `docs/design-system.md`, sem novas funcionalidades.
  * **Recursos de escrita (2.8 em diante),** na ordem prevista:
    * 2.8 Buscar e substituir no arquivo (`Cmd+F`, `Cmd+Alt+F`).
    * 2.9 Buscar e substituir no projeto (`Cmd+Shift+F`).
    * 2.10 Recolher o texto abaixo de um título e painel de estrutura do documento.
    * 2.11 Salvamento automático e recuperação após falha.
    * 2.12 Detectar mudanças feitas fora do app no arquivo aberto e na árvore.
    * 2.13 Imagens: colar ou arrastar para o texto, salvas em `assets/`.
    * 2.14 Tabelas: inserir e editar linhas e colunas.
    * 2.15 Diagramas Mermaid.
    * 2.16 Links entre arquivos (`[[nome]]`) e referências de volta.
    * 2.17 Modo foco, modo máquina de escrever e tipografia automática (aspas curvas, travessão, reticências).
    * 2.18 Metas de escrita (palavras por dia e por documento).
    * 2.19 Corretor ortográfico em pt-BR.
    * 2.20 Abas.
    * 2.21 Tags.
    * 2.22 Configurações: geral e aparência (tema claro, fonte, tamanho). As seções de Sincronização e Agentes de IA entram nas Etapas 3 e 4.
    * 2.23 Exportar para PDF, DOCX e HTML, incluindo o Livro inteiro na ordem manual.
    * 2.24 Selecionar a próxima ocorrência da palavra (`Cmd+D`) e editar várias de uma vez com múltiplos cursores, como nos editores de código.
    * 2.25 Salvar o texto sem escapar à toa `[ ] _ * ~` (hoje `a [b] c` vira `a \[b\] c`), e manter listas de tarefas `- [ ]`.
    * 2.26 Cópias locais de cada arquivo, como a Recuperação de arquivos do Obsidian: um instantâneo a cada poucos minutos de edição em `.ogam/`, com uma janela "Versões anteriores" para restaurar. Substituídas pelo histórico com Git na Etapa 3.
    * 2.27 Ditado em pt-BR, sem internet: transcrição local com Whisper e detecção de voz, texto inserido frase a frase no cursor. O modelo é baixado na primeira ativação. Detalhes em [`docs/prd/etapa-2-27-ditado.md`](prd/etapa-2-27-ditado.md).
  * Histórico de versões de um arquivo fica na Etapa 3, junto com o Git.
* **Etapa 3 (Sync & Conflitos):** Notebook Linux (SSH + Tailscale + bare repo), botão Sincronizar e tela de conflitos.
* **Etapa 4 (Agentes de IA):** Integração CLI (Claude Code / Gemini CLI), API opcional e diff visual.
* **Etapa 5 (Multiplataforma & Android):** Builds automáticos no GitHub Releases (Win/Mac/Linux) e APK Android.
