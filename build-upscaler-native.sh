#!/bin/bash
# Construit Upscaler.app : une vraie fenêtre Mac (upscaler-native/main.swift)
# qui démarre et affiche son propre serveur local empaqueté (upscaler_web.py
# via PyInstaller). Même méthode que build-vexa-native.sh.
set -euo pipefail
cd "$(dirname "$0")"

APP="dist/Upscaler.app"
PYINSTALLER="${PYINSTALLER:-$HOME/Library/Python/3.9/bin/pyinstaller}"
[ -x "$PYINSTALLER" ] || PYINSTALLER="$(command -v pyinstaller || true)"
if [ -z "$PYINSTALLER" ]; then
  echo "PyInstaller introuvable : python3 -m pip install --user pyinstaller"; exit 1
fi
python3 -c "import flask, imageio_ffmpeg, cv2, numpy, PIL, pillow_heif" 2>/dev/null || \
  python3 -m pip install --user flask imageio-ffmpeg opencv-python-headless numpy pillow pillow-heif

echo "1/4 — Construction du serveur Python (PyInstaller)..."
rm -rf build-upscaler dist-upscaler-serveur
"$PYINSTALLER" --noconfirm --distpath dist-upscaler-serveur --workpath build-upscaler --specpath build-upscaler \
  --name Upscaler --onedir --console --collect-binaries imageio_ffmpeg --collect-all pillow_heif --hidden-import PIL.ImageCms \
  --add-data "$(pwd)/templates:templates" --add-data "$(pwd)/static:static" \
  upscaler_web.py >/dev/null

CIBLE_MIN="14.0"
echo "2/4 — Compilation de la fenêtre native (Swift, macOS $CIBLE_MIN+)..."
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp upscaler-native/AppIcon.icns "$APP/Contents/Resources/AppIcon.icns"  # icône (dessinée par upscaler-native/icone.py)
swiftc -O -target "$(uname -m)-apple-macos$CIBLE_MIN" \
  upscaler-native/main.swift -o "$APP/Contents/MacOS/Upscaler" -framework Cocoa -framework WebKit

echo "3/4 — Assemblage..."
cp -R dist-upscaler-serveur/Upscaler "$APP/Contents/Resources/upscaler_server"
# Moteur IA embarqué s'il a été téléchargé dans outils/realesrgan (fait
# automatiquement par la construction GitHub) : l'IA marche sans installation.
if [ -x outils/realesrgan/realesrgan-ncnn-vulkan ]; then
  mkdir -p "$APP/Contents/Resources/upscaler_server/_internal/outils"
  cp -R outils/realesrgan "$APP/Contents/Resources/upscaler_server/_internal/outils/"
  echo "    (moteur IA inclus)"
fi
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Upscaler</string>
  <key>CFBundleDisplayName</key><string>Upscaler</string>
  <key>CFBundleIdentifier</key><string>com.ryva.upscaler</string>
  <key>CFBundleExecutable</key><string>Upscaler</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.1.0</string>
  <key>LSMinimumSystemVersion</key><string>$CIBLE_MIN</string>
  <key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST

echo "4/4 — Signature ad-hoc..."
codesign --force --deep -s - "$APP"
rm -rf dist-upscaler-serveur build-upscaler
echo "Terminé : $APP  (clic droit → Ouvrir la première fois)"
