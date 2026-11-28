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

## Produzir vídeos
```
python3 ferramentas/gerar_voz.py roteiros/01-brigadeiro-gourmet.json        # Voicebox aberto
python3 ferramentas/adicionar_fundo.py 01-brigadeiro-gourmet
npx remotion render src/index.ts Renda videos/01-brigadeiro-gourmet.mp4 --props=roteiros/01-brigadeiro-gourmet.render.json
# ou vários de uma vez:
bash ferramentas/produzir_lote.sh roteiros/0[3-9]-*.json roteiros/10-*.json
python3 ferramentas/gerar_agenda.py --inicio 2026-11-30 --hora 12:00      # atualiza agenda.json
```
Depois: `git add -A && git commit && git push`. O Apps Script lê `agenda.json` e os vídeos direto do GitHub.

## Configurar o Apps Script (uma vez)
1. Em script.google.com, crie um projeto. Cole o conteúdo de `apps-script/Code.gs`. Em Configurações do projeto, marque "Mostrar arquivo de manifesto" e cole `apps-script/appsscript.json`.
2. Em **Configurações do projeto > Propriedades do script**, adicione (você mesmo digita; **nunca** coloque isto no código ou no Git):

| Propriedade | Valor |
|---|---|
| `ACCESS_TOKEN` | token de acesso do app (usuário do sistema), gerado no painel do Meta |
| `IG_USER_ID` | ID numérico da conta Instagram profissional `renda272026` |
| `AGENDA_URL` | `https://raw.githubusercontent.com/<usuario>/<repo>/main/agenda.json` |
| `VIDEO_BASE_URL` | `https://raw.githubusercontent.com/<usuario>/<repo>/main/` (termina com `/`) |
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
- O repositório precisa ser **público** para o Instagram baixar os vídeos.
- O Apps Script verifica a cada 10–15 min (não é instantâneo).
