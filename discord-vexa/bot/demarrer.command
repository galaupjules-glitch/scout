#!/bin/bash
# VexaBot : tout en un. Lancer avec :  bash demarrer.command
cd "$(dirname "$0")"
clear
echo "=============================="
echo "        VexaBot - Vexa"
echo "=============================="
if ! command -v python3 >/dev/null; then
  echo "❌ Python manque. Une fenêtre va proposer d'installer les outils : clique sur Installer, puis relance."
  xcode-select --install; exit 1
fi
if [ ! -x .venv/bin/python ]; then
  echo "Installation (1 minute, seulement la première fois)…"
  python3 -m venv .venv && ./.venv/bin/pip install -q --disable-pip-version-check -r requirements.txt || { echo "❌ Installation ratée"; exit 1; }
fi

demander_token() {
  while true; do
    echo
    echo "👉 Colle le token du bot (Cmd + V) puis appuie sur Entrée :"
    read -r T
    T="$(printf '%s' "$T" | tr -d ' \r\n\t')"
    [ -z "$T" ] && { echo "Rien n'a été collé. Recommence."; continue; }
    CODE=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bot $T" https://discord.com/api/v10/users/@me)
    if [ "$CODE" = "200" ]; then
      printf '%s' "$T" > .token; chmod 600 .token; clear; echo "✅ Token OK"; return
    fi
    echo "❌ Ce token ne marche pas (code $CODE). Sur discord.com/developers/applications > VexaBot > Bot :"
    echo "   clique « Réinitialiser le token », puis « Copier », et colle-le ici."
  done
}

[ -s .token ] || demander_token
while true; do
  DISCORD_TOKEN="$(cat .token)" ./.venv/bin/python vexa_bot.py
  CODE=$?
  if [ $CODE = 2 ]; then rm -f .token; demander_token; continue; fi
  if [ $CODE = 3 ]; then echo; read -r -p "Quand c'est fait, appuie sur Entrée pour relancer…" _; continue; fi
  echo "Le bot s'est arrêté, il redémarre dans 10 secondes…"; sleep 10
done
