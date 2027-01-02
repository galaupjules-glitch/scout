# Vexa, nouvelle interface

Interface React + TypeScript + Vite de Vexa. **C'est une démo** : elle n'appelle pas encore le
moteur et ne produit aucun fichier. Le code Electron n'est pas dans ce dépôt.

```bash
npm install
npm run dev
npm run build   # types + dist/index.html (un seul fichier)
```

## Raccorder au vrai moteur

Tout passe par `src/bridge.ts`. Écrire un second objet `Bridge` (avec `demo: false`) et changer la
dernière ligne du fichier. Les noms des canaux IPC sont à lire dans `electron/preload.cjs` : seul
`vexa:airdropMany` est cité dans la fiche de passation.

| Méthode | À brancher sur |
|---|---|
| `probe` | `electron/media.cjs` (FFprobe), `url` en `media://` |
| `preview` | `buildSpoofProfile(...)` de `shared/pipeline.mjs`, champ `changes[]` |
| `run` | exports de `electron/media.cjs`, `fini` seulement après vérification du fichier |
| `airdrop` | `vexa:airdropMany` |
| `reveal` | ouverture dans le Finder |
| `folders`, `createFolder` | `electron/drive.cjs` |
| `accounts` | `electron/social.cjs` |

Reste aussi à faire au raccordement :

- le planning est enregistré dans `localStorage` : le relier à `electron/planner.cjs`, sinon rien ne sera publié ;
- l'activation des comptes dans Réglages n'est pas enregistrée ;
- l'interface range ses préférences sous `vexa.ui.*`, sans toucher aux clés existantes (`vexa.simpleDest`, etc.).
