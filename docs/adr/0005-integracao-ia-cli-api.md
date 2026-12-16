# ADR 0005: Integração com Agentes de IA (CLI Primeiro, API Depois)

* **Status:** Aceito
* **Data:** 2026-12-16

## Contexto
O usuário deseja integrar ferramentas como Claude Code e assinatura Google Pro tanto para criar novos documentos no projeto quanto para editar parágrafos específicos (incluindo a partir de comentários).

## Decisão
Implementar a integração em duas camadas no backend Rust:
1. **Fase 1 (CLI Local):** Invocar `claude` CLI ou `gemini` CLI via subprocesso (`std::process::Command`), passando o diretório do projeto ou o trecho selecionado + instrução. Reaproveita assinaturas existentes sem custo extra de API.
2. **Fase 2 (API Direta Opcional):** Suporte a chaves de API (Anthropic/Google) configuradas na tela de Configurações para respostas com *streaming* de baixa latência em edições inline.
3. **UX de Aprovação:** Toda edição em texto existente passa por um bloco de **diff visual inline** (*Aceitar* / *Rejeitar* / *Refinar*) antes de alterar o arquivo.

## Consequências
* **Positivas:** Entrega valor rápido sem custo adicional de API na Fase 1; arquitetura desacoplada por uma interface/trait `AiProvider` em Rust.
* **Negativas:** CLIs locais têm latência maior de inicialização e dependem de estarem instaladas e autenticadas na máquina do usuário.
