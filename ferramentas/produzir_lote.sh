#!/usr/bin/env bash
# Produz vídeos (voz + trilha + render) na identidade @renda272026 para os roteiros pedidos.
# Uso: bash ferramentas/produzir_lote.sh roteiros/01-*.json roteiros/03-*.json ...
set -uo pipefail
export PATH="$HOME/.local/node/bin:$HOME/.local/bin:$PATH"
cd "$(dirname "$0")/.."
for f in "$@"; do
  slug=$(basename "$f" .json)
  [ -f "videos/$slug.mp4" ] && { echo "pulando $slug (já existe)"; continue; }
  echo "== $slug: voz"; python3 ferramentas/gerar_voz.py "$f" --alvo 62 || { echo "FALHOU voz $slug"; continue; }
  echo "== $slug: trilha"; python3 ferramentas/adicionar_fundo.py "$slug" || { echo "FALHOU trilha $slug"; continue; }
  echo "== $slug: render"
  npx remotion render src/index.ts Renda "videos/$slug.mp4" --props="roteiros/$slug.render.json" --codec h264 --crf 20 --concurrency 3 2>&1 | tail -1 || echo "FALHOU render $slug"
done
echo "LOTE CONCLUÍDO"
