# PRD — Etapa 2.27: Ditado

## Objetivo

Escrever falando: ligar o ditado, falar em pt-BR e ver o texto entrar no cursor do editor, frase a frase, já pontuado, sem internet.

## Antes de implementar

- **Testar o ditado do macOS no Ogam** (Fn duas vezes). Se for bom o bastante no uso real, esta etapa não é necessária.
- **Medir a qualidade do Whisper** com a voz do usuário: gravar de 2 a 3 minutos de um texto real ditado e transcrever com `whisper.cpp` pela linha de comando, nos modelos `small` e `large-v3-turbo` (q5). Escolher o modelo pelo resultado: acertos em pt-BR, pontuação, perguntas e velocidade.
- Registrar a decisão num ADR (transcrição local com Whisper), já que ela adiciona um modelo de IA local ao app.

## Decisões

- **Transcrição local com Whisper** via `whisper.cpp` no backend Rust (crate `whisper-rs`), com aceleração Metal no macOS. Funciona sem internet, como o resto do app.
- **Modelo padrão `large-v3-turbo` quantizado** (cerca de 550 MB). O `small` (cerca de 470 MB) fica como alternativa se o teste mostrar que basta. Os modelos `tiny` e `base` não são oferecidos: erram demais em português e pontuam mal.
- **O modelo não vai no instalador.** Na primeira vez que o ditado é ativado, o app pede confirmação, baixa o modelo para a pasta de dados do app e mostra o progresso. O app continua com o tamanho atual para quem não usa ditado.
- **Pontuação e maiúsculas vêm do próprio Whisper**, que distingue pergunta de afirmação pelo contexto. Não há um segundo modelo nesta etapa.
- **Detecção de voz (VAD)** com Silero VAD (cerca de 2 MB) antes do Whisper: só trechos com fala são transcritos. Sem isso o Whisper inventa texto no silêncio (ex.: "Legendas pela comunidade Amara.org").
- **Texto frase a frase:** quando o VAD detecta uma pausa, a frase é transcrita e inserida no cursor, com cerca de 0,5 a 2 s de atraso. Não há texto palavra a palavra.
- **Captura do microfone no Rust** (crate `cpal`), não no WebView. O `Info.plist` ganha `NSMicrophoneUsageDescription`, e o build assinado, o entitlement `com.apple.security.device.audio-input`.
- **Ligar e desligar** por atalho (`Cmd+Shift+M`; o `Cmd+Shift+D` já abre o Diário) e pela paleta ("Iniciar ditado" / "Parar ditado"). Enquanto grava, a barra de status mostra um indicador de microfone ativo.
- **Inserção no editor:** cada frase entra como texto comum no cursor, com um espaço antes quando necessário, e cada frase é um passo do desfazer (`Cmd+Z` desfaz a última frase). Se o usuário clicar em outro ponto, as frases seguintes entram no novo cursor.
- **Comandos de voz fixos**, sem IA: "nova linha" e "novo parágrafo" viram quebra de linha e de parágrafo. Mais nada.
- Idioma fixo em pt-BR nesta etapa.

## Fora do escopo

- **Revisão do ditado com IA** (tirar "é...", "tipo", repetições; passar de fala para texto escrito). Fica para a Etapa 4 como comando "Limpar ditado", usando o agente configurado e o diff de Aceitar/Rejeitar do ADR 0005. Nenhum modelo de linguagem local.
- Texto aparecendo palavra a palavra (streaming real).
- Outros idiomas e detecção automática de idioma.
- Comandos de voz para formatação ("título", "negrito", "apaga a última frase").
- APIs de transcrição na nuvem e a API de fala nativa da Apple (SpeechAnalyzer).
- Windows, Linux e Android.
- Escolher o modelo em Configurações (entra na 2.22, se fizer sentido).

## Critérios de aceite

- [ ] Na primeira ativação, o app pede para baixar o modelo, mostra o progresso e, ao fim, começa a ditar. Cancelar o download não deixa arquivo pela metade.
- [ ] Sem internet, com o modelo já baixado, o ditado funciona.
- [ ] Ditar "Você vai amanhã? Eu vou." insere o texto com o ponto de interrogação, o ponto final e as maiúsculas.
- [ ] Ficar em silêncio por 30 s com o ditado ligado não insere nenhum texto.
- [ ] Dizer "novo parágrafo" começa um parágrafo novo.
- [ ] `Cmd+Z` desfaz a última frase ditada, e não o ditado inteiro.
- [ ] O macOS pede permissão de microfone na primeira vez. Se a permissão for negada, o app mostra uma mensagem clara e não quebra.
- [ ] O indicador na barra de status aparece só enquanto o microfone está ativo; desligar o ditado libera o microfone.
- [ ] O instalador do app não cresce por causa do ditado.
- [ ] Abrir e salvar sem edições não muda o arquivo.
