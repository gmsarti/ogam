# ADR 0001: Uso de Tauri v2 (Rust + TypeScript) em Monorepo

* **Status:** Aceito
* **Data:** 2026-12-16

## Contexto
Precisamos de um aplicativo desktop multiplataforma (Windows, macOS, Linux) com suporte futuro a Android, que utilize Rust no backend e TypeScript no frontend, mantendo baixo consumo de memória e acesso nativo ao sistema de arquivos e Git.

## Decisão
Adotar **Tauri v2** em um **único repositório (monorepo)** com:
* **Backend (`src-tauri/`):** Rust para manipulação de arquivos, execução de comandos Git e ponte com CLIs/APIs de IA.
* **Frontend (`src/`):** React + TypeScript (modo `strict`) + Tailwind CSS.
* **Ambiente de dev no Windows:** Compilação e execução nativa no Windows (PowerShell), evitando rodar a interface gráfica do Tauri dentro do WSL2.

## Consequências
* **Positivas:** Binários leves, suporte nativo a Android no v2, CI/CD unificado e contrato tipado entre Rust e TypeScript.
* **Negativas:** Curva de aprendizado inicial em Rust e TypeScript simultaneamente; exige ferramentas de build nativas em cada SO.
