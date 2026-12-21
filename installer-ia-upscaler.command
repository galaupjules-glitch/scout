#!/bin/bash
# Installe (une seule fois) le moteur IA de l'Upscaler : Real-ESRGAN
# (projet open source, ~60 Mo, utilise la puce graphique du Mac).
set -e
cd "$(dirname "$0")"
DEST="$HOME/Documents/Upscaler/outils/realesrgan"  # lu par le script ET par Upscaler.app
URL="https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-macos.zip"
if [ -x "$DEST/realesrgan-ncnn-vulkan" ]; then
  echo "Le moteur IA est déjà installé."
  exit 0
fi
echo "Téléchargement du moteur IA..."
TMP="$(mktemp -d)"
curl -L --fail -o "$TMP/esrgan.zip" "$URL"
unzip -q "$TMP/esrgan.zip" -d "$TMP/x"
mkdir -p "$DEST"
cp "$TMP/x/realesrgan-ncnn-vulkan" "$DEST/"
cp -R "$TMP/x/models" "$DEST/"
chmod +x "$DEST/realesrgan-ncnn-vulkan"
xattr -dr com.apple.quarantine "$DEST" 2>/dev/null || true
rm -rf "$TMP"
echo "Moteur IA installé. Relance l'Upscaler pour l'utiliser."
