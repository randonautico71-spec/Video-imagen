#!/bin/bash
# Codifica <dir_salida>/plano_NN.mp4 de cada plano terminado (con fichero COMPLETO) y aún sin MP4.
# Uso: bash codificar_planos.sh <dir_render> <dir_salida> [fps=30] [crf=16]
R=$1; S=$2; FPS=${3:-30}; CRF=${4:-16}; mkdir -p "$S"
for d in "$R"/p[0-9][0-9]; do
  [ -f "$d/COMPLETO" ] || continue
  n=${d##*/p}; out="$S/plano_$n.mp4"; [ -f "$out" ] && continue
  ffmpeg -y -v error -framerate $FPS -i "$d/f%04d.png" -c:v libx264 -preset slow -crf $CRF -pix_fmt yuv420p -movflags +faststart "$out" && echo "plano_$n.mp4 $(du -h "$out" | cut -f1)"
done
