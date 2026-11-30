#!/bin/sh
# Télécharge les polices de la maquette (licence SIL OFL) depuis le dépôt google/fonts.
# Sans elles, l'app se replie sur SF Pro / SF Mono.
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)/CarteTopo/Resources/Fonts"
mkdir -p "$DIR"
BASE="https://github.com/google/fonts/raw/main/ofl"
for f in barlow/Barlow-Regular barlow/Barlow-Medium barlow/Barlow-SemiBold \
         barlowcondensed/BarlowCondensed-SemiBold barlowcondensed/BarlowCondensed-Bold \
         ibmplexmono/IBMPlexMono-Regular ibmplexmono/IBMPlexMono-Medium; do
  curl -fsSL "$BASE/$f.ttf" -o "$DIR/$(basename "$f").ttf"
  echo "ok  $(basename "$f").ttf"
done
