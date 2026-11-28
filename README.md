# @renda272026 — fábrica de vídeos + publicação automática

```
roteiros/*.json ──► voz (Voicebox) ──► trilha ──► render (Remotion) ──► videos/*.mp4
                                                                          │
agenda.json (data, legenda, resposta, passo a passo) ◄── gerar_agenda.py ─┘
        │  (GitHub: URLs públicas dos vídeos e da agenda)
        ▼
Google Apps Script (apps-script/Code.gs) ──► Instagram Graph API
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
1. Em script.google.com, crie um projeto. Cole o conteúdo de `apps-script/Code.gs`. Em Configurações do projeto, marque "Mostrar arquivo de manifesto" e cole `apps-script/appsscript.json`.
2. Em **Configurações do projeto > Propriedades do script**, adicione (você mesmo digita; **nunca** coloque isto no código ou no Git):

| Propriedade | Valor |
|---|---|
| `ACCESS_TOKEN` | token de acesso do app (usuário do sistema), gerado no painel do Meta |
| `IG_USER_ID` | ID numérico da conta Instagram profissional `renda272026` |
| `AGENDA_URL` | `https://marcoseng4.github.io/renda272026-videos/agenda.json` |
| `VIDEO_BASE_URL` | `https://marcoseng4.github.io/renda272026-videos/` (termina com `/`) |
| `MODO` | `TESTE` (padrão) ou `REAL` |
| `GRAPH_VERSION` | opcional, padrão `v23.0` |
| `MAX_RESPOSTAS_POR_EXECUCAO` | opcional, padrão `10` |

3. Rode, nesta ordem, e veja a planilha criada automaticamente ("Automação renda272026"), aba **Log**:
   - `testarConexao` (lê a conta, não altera nada),
   - `testarAgenda` (confere a agenda e se cada vídeo abre pela URL),
   - `testarFluxoCompleto` (simula publicar, responder um comentário e uma DM; **não envia nada**).
4. Quando tudo estiver certo: `instalarGatilhos` e depois `ativarModoReal`. Para parar: `ativarModoTeste` ou `removerGatilhos`.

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
