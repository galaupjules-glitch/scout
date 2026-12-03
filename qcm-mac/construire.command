#!/bin/bash
# Double-clique ce fichier : construit QCM.app (bouton flottant) puis la lance.
# Nécessite les outils de développement Apple (sinon : xcode-select --install).
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v swiftc >/dev/null; then
  echo "Il manque les outils de développement Apple. Lance : xcode-select --install"
  read -r -p "Appuie sur Entrée pour fermer..." _
  exit 1
fi

APP="QCM.app"
CIBLE_MIN="13.0"

echo "1/3 — Compilation (Swift)..."
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS"
ARCH="$(uname -m)"
EXTRA=()
[ "$ARCH" = "x86_64" ] && EXTRA=(-D SANS_IA_LOCALE)  # pas d'Apple Intelligence sur Mac Intel
swiftc -O -target "$ARCH-apple-macos$CIBLE_MIN" ${EXTRA[@]+"${EXTRA[@]}"} main.swift \
  -o "$APP/Contents/MacOS/QCM" -framework Cocoa

echo "2/3 — Assemblage..."
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>QCM</string>
  <key>CFBundleDisplayName</key><string>QCM</string>
  <key>CFBundleIdentifier</key><string>com.ryva.qcm</string>
  <key>CFBundleExecutable</key><string>QCM</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0.0</string>
  <key>LSMinimumSystemVersion</key><string>$CIBLE_MIN</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST

echo "3/3 — Signature ad-hoc..."
codesign --force --deep -s - "$APP"

echo "Terminé : $(pwd)/$APP — lancement..."
open "$APP"
