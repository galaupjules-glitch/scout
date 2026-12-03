# Bouton QCM gratuit pour iPhone

Tu appuies sur un **bouton flottant** à l'écran. Le téléphone fait une capture d'écran, l'IA l'analyse,
puis **la ou les bonnes réponses** s'affichent automatiquement dans une notification :

```
Q1 : B — Paris
Q2 : A, C — 12 et 24
```

**100 % gratuit** : on utilise l'offre gratuite de l'API Google Gemini.
Pas de carte bancaire, pas d'abonnement, pas d'app à installer (Raccourcis est déjà sur l'iPhone).

> Le bouton flottant, c'est **AssistiveTouch**, un rond intégré à iOS.
> Il reste au-dessus de toutes les apps, tu peux le déplacer où tu veux, et il lance le raccourci d'un appui.

---

## 1. Obtenir une clé gratuite (2 minutes)

**Tu as déjà une clé pour l'app Mac ? Réutilise la même**, rien à créer.

Sinon :
1. Va sur https://aistudio.google.com/apikey avec ton compte Google.
2. Clique sur **Créer une clé**, laisse les réglages par défaut, puis **Copier la clé**.
   Elle commence par `AQ.` (nouveau format) ou `AIza` (ancien) : les deux marchent.

Ne relie **pas** de compte de facturation au projet : tant qu'il n'y en a pas, rien ne peut t'être facturé.
Si tu dépasses la limite gratuite du jour, tu obtiens simplement une erreur jusqu'au lendemain.
La limite exacte s'affiche dans AI Studio. Elle est largement suffisante pour un usage perso.

⚠️ Sur l'offre gratuite, Google peut utiliser les images envoyées pour améliorer ses modèles.
N'analyse pas d'écrans contenant des infos personnelles.

## 2. Créer le Raccourci (app « Raccourcis »)

> **Astuce : fais-le sur ton Mac**, dans l'app **Raccourcis** du Mac (plus confortable avec un clavier et un grand écran).
> Grâce à iCloud, le raccourci apparaît tout seul sur ton iPhone quelques secondes après.
> Vérifie juste que **Réglages Système → [ton nom] → iCloud → Raccourcis** est activé sur le Mac, et la même chose dans **Réglages → [ton nom] → iCloud** sur l'iPhone.
> Sur Mac, l'action « Faire une capture d'écran » capture l'écran du Mac : c'est normal, sur l'iPhone elle capturera l'écran de l'iPhone.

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
  - `x-goog-api-key` → ta clé (`AQ.…` ou `AIza…`)
  - `Content-Type` → `application/json`
- Corps de la requête : **Fichier** → choisis la variable **Texte** (étape 5)

`gemini-flash-latest` pointe toujours vers le dernier modèle Flash gratuit.
Tu n'auras donc rien à changer quand Google sortira une nouvelle version.

## 3. Créer le bouton flottant (AssistiveTouch)

1. **Réglages → Accessibilité → Toucher → AssistiveTouch** → active-le.
   Un rond gris apparaît à l'écran.
2. Dans la même page, sous **Actions personnalisées**, touche **Toucher une fois** et choisis **QCM**
   (les raccourcis sont tout en bas de la liste).
3. Fais glisser le rond à l'endroit qui te gêne le moins, par exemple dans un coin.
4. Facultatif : règle **Opacité au repos** sur 15 à 20 % pour qu'il soit presque invisible.

Pour activer ou désactiver le bouton, va dans **Réglages → Accessibilité → Raccourci d'accessibilité**,
choisis **AssistiveTouch**, puis appuie **3 fois sur le bouton latéral** : le rond apparaît ou disparaît.

Autres déclencheurs possibles (facultatifs) :
- **Centre de contrôle** (iOS 18+) : maintiens le doigt dans le Centre de contrôle → **Ajouter une commande** → **Raccourci** → QCM.
- **Bouton Action** (iPhone 15 Pro et plus récents) : **Réglages → Bouton Action → Raccourci → QCM**.
- **Toucher le dos** : **Réglages → Accessibilité → Toucher → Toucher le dos → Toucher deux fois → QCM**.

## 4. Utilisation

1. Affiche le QCM à l'écran (une ou plusieurs questions).
2. Appuie sur le bouton flottant.
3. Après quelques secondes, la notification affiche la ou les réponses.

La première fois, iOS demande l'autorisation de contacter `generativelanguage.googleapis.com`. Choisis **Toujours autoriser**.

## Dépannage

| Problème | Solution |
|----------|----------|
| Erreur `API_KEY_INVALID` | Clé incorrecte dans l'en-tête `x-goog-api-key` |
| Erreur `RESOURCE_EXHAUSTED` (429) | Limite gratuite atteinte : attends une minute, ou le lendemain |
| Erreur sur l'image (400) | Vérifie « Retours à la ligne : Aucun » à l'étape 4 et le JPEG à l'étape 3 |
| Message « high demand » ou `UNAVAILABLE` (503) | Gemini est surchargé : réessaie quelques secondes plus tard, ou remplace `gemini-flash-latest` par `gemini-flash-lite-latest` dans l'URL de l'étape 6 |
| Notification vide ou étrange | Ajoute **Afficher le résultat** juste après l'étape 6 pour voir la réponse brute |
| Trop lent | Baisse la largeur de l'étape 2 à `1000` |

## Tester depuis un ordinateur (facultatif)

Aucune installation nécessaire, Python suffit :

```bash
export GEMINI_API_KEY=AIza...
python3 tester_sur_ordi.py capture.jpg
```
