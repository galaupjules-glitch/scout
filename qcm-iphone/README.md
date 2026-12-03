# Bouton QCM pour iPhone

Tu tapes deux fois au dos de l'iPhone. Le téléphone fait une capture d'écran et l'envoie à Claude.
La bonne réponse s'affiche ensuite dans une notification, par exemple `B — Paris`.

> iOS ne laisse aucune app afficher un bouton flottant par-dessus les autres.
> On passe donc par un **Raccourci** déclenché par **Toucher le dos** (ou par le bouton Action sur iPhone 15 Pro et plus récents).
> Le résultat est le même : un geste, n'importe où, dans n'importe quelle app.

---

## 1. Obtenir une clé API Claude

1. Va sur https://platform.claude.com, crée un compte et ajoute un peu de crédit (quelques dollars suffisent).
2. Dans **API Keys**, clique sur **Create Key** et copie la clé (`sk-ant-...`).

Coût indicatif : environ 1 à 2 centimes par QCM analysé.

## 2. Créer le Raccourci (app « Raccourcis »)

Crée un nouveau raccourci nommé **QCM**, puis ajoute ces actions dans l'ordre :

| # | Action | Réglage |
|---|--------|---------|
| 1 | **Faire une capture d'écran** | — |
| 2 | **Redimensionner l'image** | Largeur `1300`, hauteur automatique |
| 3 | **Convertir l'image** | Format **JPEG**, qualité ~0,8 |
| 4 | **Encoder en base64** | Ouvre « Afficher plus » et règle **Retours à la ligne : Aucun** (important) |
| 5 | **Texte** | Colle le contenu de [`corps-requete.json`](corps-requete.json), puis remplace `IMAGE_BASE64` par la variable **Texte encodé en base64** (étape 4) |
| 6 | **Obtenir le contenu de l'URL** | Voir les détails ci-dessous |
| 7 | **Obtenir la valeur du dictionnaire** | Clé `content` |
| 8 | **Obtenir l'élément de la liste** | **Dernier élément** |
| 9 | **Obtenir la valeur du dictionnaire** | Clé `text` |
| 10 | **Afficher la notification** | Corps : la valeur de l'étape 9 |

### Détails de l'étape 6 (Obtenir le contenu de l'URL)

- URL : `https://api.anthropic.com/v1/messages`
- Méthode : **POST**
- En-têtes :
  - `x-api-key` → ta clé `sk-ant-...`
  - `anthropic-version` → `2023-06-01`
  - `anthropic-beta` → `server-side-fallback-2026-07-01`
  - `content-type` → `application/json`
- Corps de la requête : **Fichier** → choisis la variable **Texte** (étape 5)

> À l'étape 8, on prend le **dernier** élément parce que la réponse de Claude commence par un bloc de réflexion vide. Le texte de la réponse vient en dernier.

## 3. Créer le « bouton » : Toucher le dos

**Réglages → Accessibilité → Toucher → Toucher le dos → Toucher deux fois → QCM**

Sur iPhone 15 Pro et plus récents, tu peux aussi l'associer au **bouton Action** :
**Réglages → Bouton Action → Raccourci → QCM**.

Pour activer ou désactiver le bouton, change ce réglage (choisis « Aucun » pour le couper).

## 4. Utilisation

1. Affiche le QCM à l'écran.
2. Tape deux fois au dos de l'iPhone.
3. Après 3 à 8 secondes, une notification affiche la réponse.

La première fois, iOS demande l'autorisation de se connecter à `api.anthropic.com`. Choisis **Toujours autoriser**.

## Dépannage

| Problème | Solution |
|----------|----------|
| Erreur `authentication_error` | Clé API incorrecte dans l'en-tête `x-api-key` |
| Erreur `invalid_request_error` sur l'image | Vérifie les retours à la ligne « Aucun » à l'étape 4 et le format JPEG à l'étape 3 |
| La notification est vide | Ajoute une action **Afficher le résultat** après l'étape 6 pour voir la réponse brute |
| Trop lent | Baisse la largeur de l'étape 2 à `1000` |

## Tester depuis un ordinateur

Pour vérifier le prompt sur une capture avant de configurer l'iPhone :

```bash
pip install anthropic
ant auth login   # ou : export ANTHROPIC_API_KEY=sk-ant-...
python tester_sur_ordi.py capture.png
```
