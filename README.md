# @renda272026 — fábrica de vídeos + publicação automática

```
roteiros/*.json ──► voz (Voicebox) ──► trilha ──► render (Remotion) ──► videos/*.mp4
                                                                          │
agenda.json (data, legenda, resposta, passo a passo) ◄── gerar_agenda.py ─┘
        │  (GitHub: URLs públicas dos vídeos e da agenda)
        ▼
Google Apps Script + Planilha (apps-script/Code.gs) ──► Instagram Graph API
   publica Reels agendados · responde comentários · responde mensagens
```

## Produzir vídeos (~1 minuto cada)
```
python3 ferramentas/gerar_roteiros60.py                  # (re)gera os 10 roteiros a partir dos dados do arquivo
bash ferramentas/produzir_lote.sh roteiros/0[1-9]-*.json roteiros/10-*.json   # voz + trilha + render -> videos/
python3 ferramentas/gerar_agenda.py --inicio 2026-11-30 --hora 12:00          # atualiza agenda.json
```
- **Voz:** Luciana (pt-BR do macOS), com velocidade ajustada automaticamente para fechar perto de 62 s (`--alvo`).
  `VOZ_MOTOR=voicebox` usa o Voicebox/Kokoro; `VOZ_MAC=<nome>` troca a voz do macOS.
- Um vídeo só: `python3 ferramentas/gerar_voz.py roteiros/X.json --alvo 62`, depois `adicionar_fundo.py X` e
  `npx remotion render src/index.ts Renda videos/X.mp4 --props=roteiros/X.render.json`.
- Depois: `git add -A && git commit && git push`. O Apps Script lê `agenda.json` e os vídeos do GitHub Pages.

## Configurar o Apps Script (uma vez)
1. Em script.google.com, crie um projeto, cole `apps-script/Code.gs` e, em Configurações do projeto, mostre o manifesto e cole `apps-script/appsscript.json`.
2. Em **Propriedades do script** adicione só os segredos (você digita; **nunca** no código ou no Git):
   `ACCESS_TOKEN` (token do app no Meta) e `IG_USER_ID` (ID numérico da conta `renda272026`).
   Opcionais: `GRAPH_HOST` (`graph.facebook.com` padrão; `graph.instagram.com` se o token for do tipo Instagram), `GRAPH_VERSION`, `MODO`.
   As URLs do GitHub Pages já são o padrão no código.
3. Rode **`prepararPlanilha`** (autorize o Google quando pedir). Ela cria a planilha "Automação renda272026" e importa a agenda.
4. Rode, nesta ordem, e leia a aba **Log**: `testarConexao` → `testarAgenda` → `testarFluxoCompleto` (nada é enviado em modo TESTE).
5. Para valer: `instalarGatilhos` e depois `zLigarModoReal`. Para parar: `ativarModoTeste` / `removerGatilhos`.

### Tudo na planilha
- **Agenda:** uma linha por vídeo (data/hora, legenda, palavras-chave, respostas públicas separadas por `|`, passo a passo do direct). Mudou a data? Edite a célula e deixe o status em `aguardando`. Status: `publicado`, `erro`, `pausado`.
- **Mensagens:** `gatilhos_dm` (quem escreve "eu quero", "quero", "passo a passo"... no direct recebe o passo a passo do último vídeo), `dm_padrao` e `resposta_publica_padrao`.
- Comentário com uma palavra-chave (ex.: "Eu quero!!") → resposta pública + passo a passo no direct. Só palavras inteiras: "querido" não dispara.

## Regras da Meta que o script respeita
- Resposta privada (DM) a um comentário: 1 por comentário, em até 7 dias.
- Mensagem a quem escreveu no direct: só dentro de 24 h da última mensagem da pessoa.
- Mensagem do Instagram: até 1000 caracteres (o gerador da agenda confere).
- Reels pela API: vídeo em URL pública; o script espera o processamento antes de publicar.
- Ritmo: pausas aleatórias entre respostas e limite por execução, para não parecer spam.

## Limites
- Em modo de desenvolvimento do app, só a sua conta (testador) funciona. Atender o público geral exige revisão do app pela Meta.
- O repositório precisa ser **público** e os vídeos são lidos pelo **GitHub Pages** (serve `video/mp4`; o `raw.githubusercontent.com` serve `octet-stream`, que o Instagram pode recusar). Depois de um `git push`, o Pages leva ~1 a 2 min para atualizar.
- O Apps Script verifica a cada 10–15 min (não é instantâneo).
