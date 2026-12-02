---
name: memoire-creatrice
description: Mémoire corporelle des créatrices de l'agence + remplacement d'une personne dans une vidéo par une de nos créatrices, via Higgsfield. Utiliser quand l'utilisateur veut ajouter/entraîner une créatrice, ajouter des photos ou vidéos à sa mémoire, ou refaire la vidéo d'une autre créatrice avec la sienne ("mets Léa à la place", "swap", "refais cette vidéo avec ...").
---

# Mémoire créatrice + swap vidéo (Higgsfield)

Higgsfield reste l'outil et l'interface : tout ce qu'on crée (photos, Elements,
Soul, vidéos) apparaît dans le compte Higgsfield de l'utilisateur. Cette couche
ajoute la **mémoire** : pour chaque créatrice, une banque de références qui
grossit à chaque vidéo, et un registre qui dit quoi utiliser.

- Registre : `creatrices/registre.json`, géré **uniquement** via
  `python3 memoire_creatrice.py ...` (lire son docstring pour les commandes).
- Toujours commencer par `python3 memoire_creatrice.py voir` (et `voir "<nom>"`
  pour la créatrice concernée) : ça donne element_id, soul_id, références,
  notes corporelles et conseils.
- Après chaque modification du registre : commit + push sur la branche de
  travail (le conteneur est éphémère, sinon la mémoire est perdue).

## Règles fixes

1. **Consentement** : uniquement les créatrices de l'agence, réelles, qui ont
   donné leur accord. `ajouter` refuse sans `--consentement`. Ne jamais
   construire la mémoire de la créatrice *source* (celle de la vidéo à
   remplacer) : sa vidéo sert seulement de guide de mouvement, on ne garde rien
   de son visage ni de son corps.
2. **Crédits** : avant toute génération payante, `estimate_video_cost` /
   `estimate_image_cost` puis annoncer le prix et attendre le feu vert. Ne
   jamais lancer d'entraînement Soul sans accord explicite.
3. Pas de contenu sexuel explicite ni de nudité générés.

## A. Nouvelle créatrice (onboarding de sa mémoire)

1. `python3 memoire_creatrice.py ajouter "<Nom>" --consentement "<preuve>"`.
2. Récupérer 6 à 20 photos d'elle, variées : face, 3/4, profil, dos,
   plein pied, gros plan visage, 2-3 tenues. Upload : fichiers lisibles →
   `media_upload` + `curl -T` + `media_confirm` ; sinon `media_upload_widget`
   (seul outil du tour) ; URL → `media_import_url`.
3. Pour chaque média : `python3 memoire_creatrice.py reference "<Nom>" <media_id> --type image --note "<angle, tenue, cadrage>"`.
   Des vidéos d'elle (danse, marche, gestes) : `--type video`.
4. Créer son **Element** : `elements_create` category `character`,
   display_name = le nom, `medias` = ses photos, `video_medias` = ses vidéos,
   `description` = morphologie + gestuelle (taille apparente, silhouette,
   cheveux, tatouages, grains de beauté, tics de mouvement). Puis
   `memoire_creatrice.py lier "<Nom>" --element <id>`.
5. Si ≥ 5 photos et accord : Soul Character (`soul_train_wizard` si
   l'interface le permet, sinon `show_characters` action `train`), puis
   `memoire_creatrice.py soul-entraine "<Nom>" <soul_id>` une fois prêt.

## B. Remplacer une personne dans une vidéo par notre créatrice

1. Lire la fiche de la créatrice cible. Si pas d'Element → faire A d'abord.
2. Importer la vidéo source (upload ou `media_import_url`). Si on a le
   fichier : `memoire_creatrice.py extraire source.mp4 <scratch>/src --n 1`
   pour récupérer l'image 0 et regarder cadrage, pose, tenue, décor.
3. **Image de départ calée sur la vidéo** (c'est ce qui rend le swap fidèle) :
   `generate_image` avec `nano_banana_pro` (ou `soul_2` + soul_id si le Soul
   existe et que la fidélité visage prime), prompt =
   « <<<element_id>>> exactement dans la même pose, le même cadrage et la
   même tenue que l'image de référence ; décor : <identique / légèrement
   adapté : …> », image 0 de la source en référence. Ajouter les notes
   `corps` de la fiche au prompt. Montrer l'image, faire valider.
   Si l'utilisateur veut une tenue ou un décor à elle, le dire dans le prompt.
4. `motion_control` (Kling 3.0) : `image_id` = image de départ validée,
   `motion_video_id` = vidéo source, `resolution` 1080p par défaut,
   `scene_control` :
   - `image` → le décor vient de l'image de départ (décor réadapté) ;
   - `video` → décor de la vidéo d'origine conservé.
   Par défaut `image` (l'image de départ porte déjà le décor légèrement adapté).
   Estimer le coût d'abord, attendre l'accord, puis `jobs_wait` et montrer.
5. `memoire_creatrice.py swap "<Nom>" --source <id> --image-depart <id> --resultat <job_id> --scene <image|video>`.
6. Demander le verdict → `memoire_creatrice.py verdict "<Nom>" <job_id> ok|rejet --note "<pourquoi>"`.

## B2. Nouvelle vidéo sans vidéo source (« elle n'a rien à tourner »)

Quand l'utilisateur décrit une vidéo à faire (« Léa qui marche dans une rue
de Miami, 8 s, 9:16 ») sans vidéo de référence :

1. Lire la fiche ; choisir dans sa banque 3-8 photos les plus proches du
   plan voulu (cadrage, tenue) et jusqu'à 3 de ses **propres** vidéos dont
   le mouvement ressemble (marche, danse, gestes) : c'est sa gestuelle à elle.
2. `generate_video` model `seedance_2_0`, `aspect_ratio` 9:16,
   `resolution` 1080p, `mode` std, prompt = « <<<element_id>>> … » + notes
   `corps` de la fiche, `medias` : photos en `image_references`, ses vidéos
   en `video_references` (2-15 s chacune). Option : une image de départ
   générée d'abord (comme B.3) en `start_image` pour verrouiller le visage.
3. Coût d'abord, accord, génération, puis B.5-B.6 et C comme pour un swap
   (`--source prompt`).

## Utilisation directe dans l'interface higgsfield.ai

L'Element de chaque créatrice vit dans son compte Higgsfield (bibliothèque
Elements). Sur le site, elle s'appelle avec `@<handle>` dans le prompt des
modèles compatibles (Seedance 2.0, Kling 3.0 avec image de départ, Cinema
Studio, Nano Banana Pro…). Toute la mémoire enrichie ici est donc utilisable
directement depuis l'interface Higgsfield, sans passer par Claude.

## C. Enrichir la mémoire après chaque vidéo validée

C'est ici que la mémoire se construit à force de vidéos :

1. Sur un swap **ok** : télécharger le résultat, `memoire_creatrice.py
   extraire resultat.mp4 <scratch>/frames --n 8`, regarder les images, garder
   seulement celles où elle est nette, ressemblante, sous un angle ou une
   pose **absent** de sa banque (voir les notes des références).
   Ne jamais réinjecter une image où le visage ou le corps a dérivé : la
   mémoire se dégraderait.
2. Uploader les retenues, `reference ... --source swap:<job_id> --note "<angle/pose>"`,
   puis `elements_update` de son Element avec la liste **complète** des
   médias (anciens + nouveaux, `medias` remplace tout ; max 51 → retirer les
   moins bonnes). La vidéo validée elle-même peut aller dans `video_medias`.
3. Noter ce qu'on apprend de son corps et de sa gestuelle :
   `memoire_creatrice.py corps "<Nom>" --note "..."`, et le reporter dans la
   `description` de l'Element. Sur un **rejet**, noter la cause (ex. « bras
   trop fins », « tatouage poignet oublié ») : ces notes vont dans les prompts
   suivants.
4. Si `voir` conseille un ré-entraînement du Soul (≥ 10 nouvelles photos),
   le proposer.
5. Commit + push du registre.
