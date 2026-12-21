#!/bin/bash
# Double-clique ce fichier : ça ouvre l'Upscaler dans ton navigateur.
cd "$(dirname "$0")"
clear
if curl -s -o /dev/null http://127.0.0.1:8767/; then
  open "http://127.0.0.1:8767/"
  exit 0
fi
python3 -c "import flask, imageio_ffmpeg, cv2, numpy" 2>/dev/null || {
  echo "Installation des dépendances (une seule fois)..."
  python3 -m pip install --user flask imageio-ffmpeg opencv-python-headless numpy
}
echo "Upscaler lancé — laisse cette fenêtre ouverte tant que tu l'utilises (ferme-la pour quitter)."
echo "Tes vidéos finies sont aussi dans Documents/Upscaler/sorties."
python3 upscaler_web.py
