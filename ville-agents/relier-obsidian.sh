#!/bin/bash
# Relie Obsidian (module « Local REST API ») à l'app Claude de ce Mac, pour que Baie-Soleil y garde son cahier.
# La clé est demandée ici et rangée dans ~/.baie-soleil, lisible par toi seulement. Elle ne part nulle part.
set -euo pipefail
TTY="${BS_TTY:-/dev/tty}"; URL="https://127.0.0.1:${OBSIDIAN_PORT:-27124}"; D="$HOME/.baie-soleil"
CONF="${CLAUDE_CONF:-$HOME/Library/Application Support/Claude/claude_desktop_config.json}"
fin() { echo; echo "ARRÊT : $1"; exit 1; }
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
command -v npx >/dev/null || fin "il manque Node.js. Installe-le depuis https://nodejs.org (bouton LTS), puis relance cette commande."
mkdir -p "$D"; chmod 700 "$D"
curl -fsSk -m 10 "$URL/obsidian-local-rest-api.crt" -o "$D/obsidian.crt" || fin "Obsidian ne répond pas. Ouvre Obsidian et vérifie que le module « Local REST API » est activé, puis relance."
if { : <"$TTY"; } 2>/dev/null; then
  printf 'Colle ta clé Obsidian puis touche Entrée (elle reste invisible) : '
  IFS= read -rs CLE <"$TTY" || true; echo
elif command -v osascript >/dev/null; then # lancé par Claude, sans terminal : une fenêtre du Mac demande la clé
  CLE="$(osascript -e 'text returned of (display dialog "Colle ta clé Obsidian (Réglages, Local REST API). Elle reste sur ce Mac." default answer "" with hidden answer with title "Baie-Soleil")')" || fin "fenêtre fermée sans clé."
else fin "lance cette commande dans l'app Terminal."; fi
CLE="$(printf %s "$CLE" | tr -d '[:space:]')"
[ -n "$CLE" ] || fin "aucune clé collée."
( umask 077; printf 'Authorization: Bearer %s\n' "$CLE" > "$D/entetes.txt" )
CODE=$(curl -s -m 10 --cacert "$D/obsidian.crt" -H @"$D/entetes.txt" -o /dev/null -w '%{http_code}' "$URL/vault/" || true)
[ "$CODE" = 200 ] || { rm -f "$D/entetes.txt"; fin "Obsidian a refusé la clé (réponse $CODE). Copie-la depuis Réglages, Local REST API."; }
mkdir -p "$(dirname "$CONF")"
CONF="$CONF" D="$D" URL="$URL" NPX="$(command -v npx)" node -e '
const fs = require("fs"), p = require("path"), { CONF, D, URL, NPX } = process.env; let c = {};
if (fs.existsSync(CONF)) { const t = fs.readFileSync(CONF, "utf8"); try { c = t.trim() ? JSON.parse(t) : {}; } catch { console.error("Le fichier de réglages de Claude est illisible, je n’y touche pas : " + CONF); process.exit(1); } fs.copyFileSync(CONF, CONF + ".avant-obsidian"); }
c.mcpServers = { ...c.mcpServers, obsidian: { command: NPX, args: ["-y", "mcp-remote@0.21.6", URL + "/mcp/", "--header-file", p.join(D, "entetes.txt")], env: { NODE_EXTRA_CA_CERTS: p.join(D, "obsidian.crt"), PATH: p.dirname(NPX) + ":/usr/bin:/bin" } } };
fs.writeFileSync(CONF, JSON.stringify(c, null, 2) + "\n");'
echo; echo "C’EST BON : la clé est acceptée. Quitte complètement l’app Claude (Cmd+Q), rouvre-la, puis ouvre Baie-Soleil dedans."
