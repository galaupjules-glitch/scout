#!/bin/bash
# Double-clic pour lancer VexaBot sur le Mac (le laisser ouvert : le bot s'arrête si on ferme la fenêtre).
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
./.venv/bin/pip install -q -r requirements.txt
if [ ! -f .token ]; then
  read -rsp "Colle le token du bot puis Entrée : " T; echo; printf '%s' "$T" > .token; chmod 600 .token
fi
while true; do
  DISCORD_TOKEN="$(cat .token)" ./.venv/bin/python vexa_bot.py
  echo "Le bot s'est arrêté, relance dans 10 s…"; sleep 10
done
