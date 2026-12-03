# QCM pour Mac : bouton flottant

Un rond bleu **QCM** reste au-dessus de toutes tes fenêtres, sur tous les bureaux et même en plein écran.

- **Clic** : capture de l'écran, analyse par Gemini (gratuit), puis une bulle à côté du bouton affiche la ou les réponses.
- **Glisser** : déplace le bouton. Sa position est mémorisée.
- **Clic droit** : changer la clé API, ou quitter.
- **Clic sur la bulle** : la ferme. Elle disparaît aussi toute seule après 30 secondes.

## Installation (une seule fois)

1. **Clé gratuite** : va sur https://aistudio.google.com/apikey, clique sur **Create API key** et copie la clé (`AIza...`).
2. **Outils Apple** : si tu ne les as pas déjà (tu les as si tu construis Vexa), ouvre le Terminal et lance la commande ci-dessous.
   ```bash
   xcode-select --install
   ```
3. **Construire l'app** : double-clique `construire.command` dans le dossier `qcm-mac`.
   L'app `QCM.app` est créée puis lancée. Colle ta clé quand elle te la demande.
4. **Autoriser la capture d'écran** : au premier clic, macOS demande l'autorisation.
   Va dans **Réglages Système → Confidentialité et sécurité → Enregistrement de l'écran** (ou « Enregistrement de l'écran et de l'audio système »), active **QCM**, puis quitte et relance l'app (clic droit → Quitter, puis rouvre `QCM.app`).

> Si la bulle répond « Aucun QCM détecté » alors qu'un QCM est affiché, c'est presque toujours l'autorisation de l'étape 4 qui manque.
> Sans elle, macOS ne capture que le fond d'écran.
>
> Après chaque reconstruction de l'app, macOS peut redemander cette autorisation.
> Retire QCM de la liste avec « – », puis ajoute-le à nouveau.

## Utilisation

1. Affiche le QCM à l'écran.
2. Clique sur le rond **QCM**. Il devient orange pendant l'analyse.
3. Après quelques secondes, la bulle affiche par exemple :
   ```
   Q1 : B — Paris
   Q2 : A, C — 12 et 24
   ```

Le bouton capture l'écran sur lequel il se trouve. Avec plusieurs écrans, place-le sur celui du QCM.

## Lancer l'app automatiquement au démarrage (facultatif)

Va dans **Réglages Système → Général → Ouverture** et ajoute `QCM.app` avec le bouton « + ».

## Dépannage

| Message dans la bulle | Solution |
|---|---|
| Clé API invalide | Clic droit sur le bouton → Changer la clé |
| Limite gratuite atteinte | Attends une minute, ou le lendemain |
| Capture impossible | Vérifie l'autorisation d'enregistrement de l'écran (étape 4) |
| Pas de connexion | Vérifie internet |
