"""Teste le prompt QCM (Gemini, gratuit) depuis un ordinateur, sans rien installer.

Usage :
    export GEMINI_API_KEY=ta_cle
    python3 tester_sur_ordi.py capture.jpg
"""
import base64
import json
import mimetypes
import os
import pathlib
import sys
import urllib.request

MODELE = "gemini-flash-latest"


def main(chemin: str) -> None:
    cle = os.environ.get("GEMINI_API_KEY")
    if not cle:
        sys.exit("Définis d'abord GEMINI_API_KEY.")

    corps = json.loads((pathlib.Path(__file__).parent / "corps-requete.json").read_text())
    image = corps["contents"][0]["parts"][0]["inline_data"]
    image["mime_type"] = mimetypes.guess_type(chemin)[0] or "image/png"
    image["data"] = base64.b64encode(pathlib.Path(chemin).read_bytes()).decode()

    requete = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODELE}:generateContent",
        data=json.dumps(corps).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": cle},
    )
    with urllib.request.urlopen(requete, timeout=60) as r:
        reponse = json.load(r)

    parts = reponse["candidates"][0]["content"]["parts"]
    print("".join(p.get("text", "") for p in parts if not p.get("thought")).strip())


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage : python3 tester_sur_ordi.py capture.jpg")
    main(sys.argv[1])
