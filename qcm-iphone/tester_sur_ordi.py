"""Teste le prompt QCM depuis un ordinateur, avant de configurer l'iPhone.

Usage :
    pip install anthropic
    ant auth login            # ou : export ANTHROPIC_API_KEY=...
    python tester_sur_ordi.py capture.png
"""
import base64
import mimetypes
import sys

import anthropic

SYSTEME = (
    "Tu reçois une capture d'écran contenant une question à choix multiples (QCM). "
    "Lis la question et les propositions, puis trouve la ou les bonnes réponses. "
    "Réponds UNIQUEMENT avec la ou les lettres/numéros des bonnes réponses suivis du "
    "texte court de la réponse, par exemple : « B — Paris ». S'il y a plusieurs questions "
    "visibles, donne une ligne par question (« Q1 : B — Paris »). Aucune explication. "
    "Si aucun QCM n'est visible, réponds « Aucun QCM détecté »."
)


def main(chemin: str) -> None:
    media_type = mimetypes.guess_type(chemin)[0] or "image/png"
    with open(chemin, "rb") as f:
        donnees = base64.standard_b64encode(f.read()).decode()

    client = anthropic.Anthropic()
    reponse = client.beta.messages.create(
        model="claude-opus-5-5",
        max_tokens=2000,
        output_config={"effort": "low"},
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        system=SYSTEME,
        messages=[{
            "role": "user",
            "content": [
                {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": donnees}},
                {"type": "text", "text": "Quelle est la bonne réponse ?"},
            ],
        }],
    )
    if reponse.stop_reason == "refusal":
        print("Requête refusée.")
        return
    print("".join(b.text for b in reponse.content if b.type == "text").strip())


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage : python tester_sur_ordi.py capture.png")
    main(sys.argv[1])
