# Discord Vexa + site de candidature

- `construire_serveur.py` : a construit le serveur Vexa Agency (rôles 👑 Boss / Management / Chatter / Trainee,
  catégories Welcome, Training, Shift, Voice Channels, Management, messages, webhook `#applications`).
- `site/` : version du site de candidature **sans serveur**. Chaque candidature (et chaque arrêt : débutant,
  test de frappe raté) est envoyée dans le salon privé `#applications` avec profil, localisation GPS + ville,
  score de frappe, agence, chiffres, shifts et captures.

Fabriquer le site (le webhook n'est jamais mis dans le dépôt) :

    WEBHOOK=https://discord.com/api/webhooks/... ADMIN=motdepasse python3 site/build.py sortie/

Puis glisser le dossier `sortie/` sur https://app.netlify.com/drop.
Mode admin : ajouter `#admin-<motdepasse>` à la fin du lien.

## Changements faits après la construction (14/11)

- `#start-here` supprimé ; les membres ne peuvent plus créer de fils (`@everyone` sans « Créer des fils »).
- `#apply` déplacé dans **Management** et rendu privé : il contient le lien de candidature à envoyer aux candidats.
- Lien de candidature retiré de `#training-doc` et `#wpm-test` (les membres acceptés ne repassent pas le test).
- Serveur passé en **Communauté** avec l'écran **« accepter les règles »** obligatoire à l'arrivée (reprend les 7 règles de `#rules`).

## VexaBot : les automatisations (`bot/`)

Mêmes automatisations que Nexaris : `!ci`/`!co` + rapport de fin de shift (→ `#shift-handover`), `!break`/`!back`
(12 min, rappel si dépassé), `!mma`, `!farm Fan $850`, `!custom` (formulaire → « Custom #N »), `!ticket` (fil privé),
`!mypay` (DM heures/ventes de la période de 2 semaines), `!shifts` (heures dans le fuseau de chacun), `!who` (staff),
suivi du partage d'écran dans les vocaux (→ `#manager-private`), bouton « I accept the rules » (donne Trainee).

1. Portail développeur > Bot : activer **Message Content Intent** et **Server Members Intent**.
2. Lancer le bot (Mac : double-clic sur `bot/lancer-bot.command`, ou hébergeur avec le `Dockerfile`, variable `DISCORD_TOKEN`).
3. Sur Discord, taper `!setup` (Boss) : crée les salons qui manquent (Shift, Operations, Models, shadowing-notes,
   manager-private, Manager Call) et poste les explications. Relançable sans doublons.

Réglages (variables d'environnement) : `FUSEAU_SHIFTS` (Europe/Paris), `PAUSE_MIN` (12), `FARM_MIN` (300),
`PAIE_DEBUT` (2027-01-04), `PAIE_POURCENT` / `PAIE_HEURE` (0 = pas de montant de paie affiché).
