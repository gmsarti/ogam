# ADR 0004: Sincronização Manual via Git + SSH + Tailscale

* **Status:** Aceito
* **Data:** 2026-12-16

## Contexto
O usuário possui um notebook Linux dedicado para atuar como servidor pessoal de sincronização entre dispositivos (uso não simultâneo), sem depender de serviços de nuvem pagos ou exposição de portas na internet pública.

## Decisão
* **Rede:** Conectar os dispositivos ao notebook Linux usando **Tailscale** (VPN mesh privada).
* **Transporte e Armazenamento:** Repositórios Git *bare* no notebook Linux acessados via **SSH** com chave privada.
* **Fluxo do botão "Sincronizar":** `git add` → `git commit` automático → `git pull --rebase` → `git push`.
* **Conflitos:** Ao detectar conflito no pull/rebase, o backend em Rust extrai as versões *Local* e *Remota* e abre a tela dedicada de resolução visual lado a lado.

## Consequências
* **Positivas:** Histórico completo de versões gratuito, zero dependência de nuvem de terceiros, segurança forte via SSH + Tailscale.
* **Negativas:** Exige configuração inicial única no notebook Linux e manejo cuidadoso de conflitos no arquivo `.ogam/comments.json`.
