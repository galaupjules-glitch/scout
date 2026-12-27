#!/bin/bash
# Installe (ou met à jour) Upscaler sur ce Mac, puis l'ouvre.
# - Télécharge la dernière version construite par GitHub (Apple Silicon ou Intel).
# - La place dans Applications (remplace l'ancienne si elle existe).
# - Retire le blocage « app téléchargée sur Internet » pour qu'elle s'ouvre directement.
set -euo pipefail

DEPOT="galaupjules-glitch/scout"
if [ "$(uname -m)" = "arm64" ]; then ARCH="apple-silicon"; else ARCH="intel"; fi
URL="https://github.com/$DEPOT/releases/download/upscaler-latest/Upscaler-macOS-$ARCH.zip"

echo "== Installation d'Upscaler (Mac $ARCH) =="

# Dossier d'installation : Applications, ou ~/Applications si pas les droits
DEST="/Applications"
if [ ! -w "$DEST" ]; then DEST="$HOME/Applications"; mkdir -p "$DEST"; fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "1/4 Téléchargement (environ 120 Mo)…"
curl -fL --progress-bar "$URL" -o "$TMP/Upscaler.zip"

echo "2/4 Décompression…"
ditto -x -k "$TMP/Upscaler.zip" "$TMP/app"
[ -d "$TMP/app/Upscaler.app" ] || { echo "Erreur : le zip ne contient pas Upscaler.app"; exit 1; }

echo "3/4 Installation dans $DEST…"
osascript -e 'quit app "Upscaler"' >/dev/null 2>&1 || true
pkill -f "Upscaler.app/Contents/Resources/upscaler_server/Upscaler" >/dev/null 2>&1 || true
sleep 1
rm -rf "$DEST/Upscaler.app"
ditto "$TMP/app/Upscaler.app" "$DEST/Upscaler.app"
xattr -dr com.apple.quarantine "$DEST/Upscaler.app" 2>/dev/null || true
touch "$DEST/Upscaler.app"  # pour que le Dock affiche tout de suite la nouvelle icône

echo "4/4 Ouverture…"
open "$DEST/Upscaler.app"

echo ""
echo "✓ Upscaler est installé dans $DEST et ouvert."
echo "  Tes fichiers améliorés vont dans Documents/Upscaler/sorties."
echo "  Pour mettre à jour plus tard : relance simplement cette même commande."
