# Bouton QCM gratuit pour iPhone

Tu tapes deux fois au dos de l'iPhone. Le téléphone fait une capture d'écran, l'IA l'analyse,
puis **la ou les bonnes réponses** s'affichent automatiquement dans une notification :

```
Q1 : B — Paris
Q2 : A, C — 12 et 24
```

**100 % gratuit** : on utilise l'offre gratuite de l'API Google Gemini.
Pas de carte bancaire, pas d'abonnement, pas d'app à installer (Raccourcis est déjà sur l'iPhone).

> iOS ne laisse aucune app afficher un bouton flottant par-dessus les autres.
> Le « bouton », c'est donc **Toucher le dos** (ou le **bouton Action** sur iPhone 15 Pro et plus récents).
> Il marche n'importe où, dans n'importe quelle app.

---

## 1. Obtenir une clé gratuite (2 minutes)

1. Va sur https://aistudio.google.com/apikey avec ton compte Google.
2. Clique sur **Create API key** et copie la clé (elle commence par `AIza...`).

Ne relie **pas** de compte de facturation au projet : tant qu'il n'y en a pas, rien ne peut t'être facturé.
Si tu dépasses la limite gratuite du jour, tu obtiens simplement une erreur jusqu'au lendemain.
La limite exacte s'affiche dans AI Studio. Elle est largement suffisante pour un usage perso.

⚠️ Sur l'offre gratuite, Google peut utiliser les images envoyées pour améliorer ses modèles.
N'analyse pas d'écrans contenant des infos personnelles.

## 2. Créer le Raccourci (app « Raccourcis »)

Crée un nouveau raccourci nommé **QCM**, puis ajoute ces actions dans l'ordre :

| # | Action | Réglage |
|---|--------|---------|
| 1 | **Faire une capture d'écran** | — |
| 2 | **Redimensionner l'image** | Largeur `1300`, hauteur automatique |
| 3 | **Convertir l'image** | Format **JPEG** |
| 4 | **Encoder en base64** | Touche « Afficher plus » et règle **Retours à la ligne : Aucun** (important) |
| 5 | **Texte** | Colle le contenu de [`corps-requete.json`](corps-requete.json), puis remplace `IMAGE_BASE64` par la variable **Texte encodé en base64** (étape 4) |
| 6 | **Obtenir le contenu de l'URL** | Voir les détails ci-dessous |
| 7 | **Obtenir la valeur du dictionnaire** | Clé `candidates` |
| 8 | **Obtenir l'élément de la liste** | **Premier élément** |
| 9 | **Obtenir la valeur du dictionnaire** | Clé `content` |
| 10 | **Obtenir la valeur du dictionnaire** | Clé `parts` |
| 11 | **Obtenir l'élément de la liste** | **Dernier élément** |
| 12 | **Obtenir la valeur du dictionnaire** | Clé `text` |
| 13 | **Afficher la notification** | Corps : la valeur de l'étape 12 |

### Détails de l'étape 6 (Obtenir le contenu de l'URL)

- URL : `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent`
- Méthode : **POST**
- En-têtes :
  - `x-goog-api-key` → ta clé `AIza...`
  - `Content-Type` → `application/json`
- Corps de la requête : **Fichier** → choisis la variable **Texte** (étape 5)

`gemini-flash-latest` pointe toujours vers le dernier modèle Flash gratuit.
Tu n'auras donc rien à changer quand Google sortira une nouvelle version.

## 3. Activer le bouton : Toucher le dos

**Réglages → Accessibilité → Toucher → Toucher le dos → Toucher deux fois → QCM**

Sur iPhone 15 Pro et plus récents, tu peux aussi l'associer au **bouton Action** :
**Réglages → Bouton Action → Raccourci → QCM**.

Pour désactiver le bouton, remets ce réglage sur « Aucun ».

## 4. Utilisation

1. Affiche le QCM à l'écran (une ou plusieurs questions).
2. Tape deux fois au dos de l'iPhone.
3. Après quelques secondes, la notification affiche la ou les réponses.

La première fois, iOS demande l'autorisation de contacter `generativelanguage.googleapis.com`. Choisis **Toujours autoriser**.

## Dépannage

| Problème | Solution |
|----------|----------|
| Erreur `API_KEY_INVALID` | Clé incorrecte dans l'en-tête `x-goog-api-key` |
| Erreur `RESOURCE_EXHAUSTED` (429) | Limite gratuite atteinte : attends une minute, ou le lendemain |
| Erreur sur l'image (400) | Vérifie « Retours à la ligne : Aucun » à l'étape 4 et le JPEG à l'étape 3 |
| Notification vide ou étrange | Ajoute **Afficher le résultat** juste après l'étape 6 pour voir la réponse brute |
| Trop lent | Baisse la largeur de l'étape 2 à `1000` |

## Tester depuis un ordinateur (facultatif)

Aucune installation nécessaire, Python suffit :

```bash
export GEMINI_API_KEY=AIza...
python3 tester_sur_ordi.py capture.jpg
```
