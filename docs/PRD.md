# PRD — Ogam (v1.0)

## 1. Visão Geral
O **Ogam** é um aplicativo de leitura, escrita e edição de textos **offline e local-first**, inspirado na fluidez do Obsidian e na organização estruturada do Notion. Ele combina escrita em texto contínuo (Markdown puro no disco) com barra de formatação visual, perfis opinativos de projeto, comentários ancorados com ação de IA e sincronização manual via Git para um servidor pessoal (notebook Linux).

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

### 4.2. Projetos, Perfis e Ordenação Manual
* Carregar qualquer diretório local como projeto.
* **Ordenação manual** de documentos e seções na barra lateral (salva em `.ogam/project.json`).
* **Perfis opinativos (editáveis pelo usuário):**
  * **Diário Dev:** Atalho para nota diária (`YYYY-MM-DD.md`), `diario/`, `projetos/`, `assets/`.
  * **Ficção / Romance:** `manuscrito/` (capítulos ordenáveis), `biblia-do-mundo/`, `assets/`.
  * **Acadêmico:** `textos/`, `referencias/`, `assets/`.
  * **Livre:** Estrutura raiz + `assets/`.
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
* **Etapa 2 (Projetos & Comentários):** Perfis, ordenação manual, busca `Ctrl+P` e balões de comentário.
* **Etapa 3 (Sync & Conflitos):** Notebook Linux (SSH + Tailscale + bare repo), botão Sincronizar e tela de conflitos.
* **Etapa 4 (Agentes de IA):** Integração CLI (Claude Code / Gemini CLI), API opcional e diff visual.
* **Etapa 5 (Multiplataforma & Android):** Builds automáticos no GitHub Releases (Win/Mac/Linux) e APK Android.
