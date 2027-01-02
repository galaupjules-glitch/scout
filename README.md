# 🔎 Scout — lead-gen Instagram local (zéro token)

Outil qui trouve et pré-qualifie des modèles Instagram automatiquement, **sur ta machine, sans consommer de tokens Claude**. Il pilote le navigateur (via OpenCLI déjà installé), récolte les comptes, filtre sur des règles, et te sort une page de tri visuel.

## Comment ça marche

1. **Récolte** : part de comptes-graines, déroule leurs "Comptes similaires" + la page suggestions d'Instagram, en boucle (effet boule de neige — chaque bon lead trouvé devient une nouvelle graine).
2. **Filtre automatique** (zéro jugement humain nécessaire) :
   - Abonnés dans la fourchette (défaut 1 500–25 000)
   - Ratio abonnements/abonnés (élimine les comptes perso/college)
   - Bio : élimine marques, coachs, nail techs, agences, etc.
   - **Non suivi** par ton compte ni ton perso (= pas déjà contacté)
   - **Engagement : ≥ 500 likes** sur le post le plus récent (élimine les followers fantômes)
3. **Capture** : télécharge 1 screenshot par finaliste dans `resultats/shots/`.
4. **Tri visuel** : génère `resultats/review.html` — une page type Tinder où tu fais Garder/Jeter au clic. Le physique, c'est toi qui juges (1 sec par profil). Export final en CSV.

## Prérequis

Scout pilote Chrome avec son **propre moteur** (`navigateur.py`, aucune dépendance externe). Il ouvre un Chrome séparé, le « Chrome Scout », avec son propre profil dans `~/.scout-chrome`.

- 1re fois : `python3 navigateur.py ouvrir` → connecte-toi au **compte scouting** (pas ta modèle !) dans cette fenêtre. La session reste mémorisée.
- Vérifier : `python3 navigateur.py doctor` doit afficher le compte connecté.

Secours : l'ancien moteur OpenCLI reste utilisable avec `SCOUT_MOTEUR=opencli python3 scout.py ...`. Une copie complète d'OpenCLI 1.8.8 et de son extension est sauvegardée dans `vendor/opencli-1.8.8/`. Si un jour il disparaît d'internet, double-clique `reinstaller.command`.

## Utilisation

```bash
cd "01 - OFM Agency/scout"
python3 scout.py --target 100
```

Options :
- `--target 100` : nombre de leads à retenir (défaut 50)
- `--min 2000 --max 20000` : fourchette d'abonnés
- `--seeds compte1,compte2` : comptes de départ (sinon liste par défaut)
- `--out resultats` : dossier de sortie

À la fin :
- **`resultats/review.html`** → ouvre-le dans ton navigateur, swipe, exporte tes "gardés"
- `resultats/leads.csv` → tous les candidats retenus avec stats
- `resultats/candidates.json` → données brutes

## Réglages

Tout est en haut de `scout.py` (fourchette abonnés, ratio, mots-clés bio blacklist, likes min, comptes-graines). Modifie et relance.

## Limites

- Instagram throttle après ~90 profils d'affilée : si ça se tarit, laisse reposer quelques heures.
- Les likes masqués par certains comptes → le profil passe quand même (marqué "likes masqués"), à toi de juger au swipe.
- Le jugement du physique reste humain (au swipe) — c'est voulu : c'est gratuit et c'est toi qui juges le mieux.

## Vexa — spoofer vidéo & photo

Petite appli (web ou .app locale) pour générer des variantes d'une vidéo ou d'une photo (recadrage, couleurs, grain, métadonnées...) en mode léger ou agressif, avec localisation des métadonnées par pays.

```bash
python3 -m pip install --user flask moviepy numpy pillow opencv-python-headless imageio-ffmpeg piexif
python3 video_spoofer_web.py
```

Ou double-clique `lancer-spoofer.command` (serveur web + tunnel) ou l'app native `Vexa.app` (voir plus bas) pour une utilisation 100% locale, sans navigateur ni réseau. Ouvre http://127.0.0.1:8766/, choisis Vidéo ou Photo, dépose ton fichier, choisis un mode, le nombre de variantes et le pays, télécharge le résultat.

**Pays (métadonnées)** : France, États-Unis, Canada, Australie. Pour une vidéo : langue, position (ISO 6709) et fuseau horaire sur une grande ville du pays choisi. Pour une photo : GPS EXIF, date/heure, fabricant/logiciel randomisés.

**Inverser (miroir)** : désactivé par défaut (décoché) pour ne jamais inverser un texte présent dans le média ; à activer explicitement si besoin.

Ligne de commande directe : `python3 video_spoofer.py ma_video.mp4 --mode leger --locale us` ou `python3 image_spoofer.py ma_photo.jpg --mode agressif --locale fr`.

**Application native** (recommandé) : `./build-vexa-native.sh`, puis ouvre `dist/Vexa.app` (clic droit → Ouvrir la première fois, l'app n'étant pas signée). C'est une vraie fenêtre Mac (Swift + WKWebView, `vexa-native/app/main.swift`) qui démarre et affiche son propre serveur local empaqueté — jamais d'onglet de navigateur, jamais de dépendance à internet. Chaque personne qui l'installe a sa propre vitesse, sans dépendre du réseau de qui que ce soit d'autre.

Limite à garder en tête : ça change l'empreinte technique du fichier (hash, métadonnées, bitrate...), mais Instagram utilise aussi du hachage perceptuel sur l'image/le son — aucune garantie que le mode léger suffise à éviter une détection de contenu dupliqué.

## Upscaler — vidéos en qualité max pour les réseaux

Dépose une ou plusieurs vidéos : l'outil les analyse (« Vidéo déposée en 720p », codec, i/s, HDR...), te dit franchement si elles ont besoin d'être retouchées, pré-sélectionne la qualité conseillée (1080p = le maximum affiché par Insta, TikTok et X) et sort la vidéo finale en MP4, prête à télécharger, partager (AirDrop via Safari) ou ouvrir dans le Finder.

```bash
python3 -m pip install --user flask imageio-ffmpeg opencv-python-headless numpy
python3 upscaler_web.py        # ou double-clique lancer-upscaler.command
```

- **Déjà en 1080p ou plus, en H.264/HEVC** → verdict « aucune retouche nécessaire » : rien à faire, publie-la telle quelle (bouton « Traiter quand même » si tu insistes).
- **Moteur fidèle** (défaut) : agrandissement Lanczos haute précision + netteté douce, encodage quasi sans perte (H.264 CRF 15). Couleurs strictement conservées (conversion BT.601→BT.709 des vidéos SD pour éviter le décalage de teinte), HDR iPhone conservé en HEVC 10 bits, rotation respectée.
- **Moteur IA** (optionnel) : Real-ESRGAN, reconstruit vraiment du détail. Double-clique `installer-ia-upscaler.command` une fois pour l'installer. Réglage « Intensité IA » (80 % par défaut) pour garder une peau naturelle. Plus lent, SDR uniquement.
- Fichiers finis aussi enregistrés dans `Documents/Upscaler/sorties`.

**Application Mac (recommandé)** : `./build-upscaler-native.sh`, puis ouvre `dist/Upscaler.app` (clic droit → Ouvrir la première fois). Vraie fenêtre Mac : dépose autant de vidéos que tu veux d'un coup (glisser-déposer ou clic), « Tout améliorer avec le conseil », puis coche les vidéos prêtes et **Partager / AirDrop** ouvre le menu de partage de macOS (AirDrop, Messages, Mail...) avec toutes les vidéos cochées en une fois. Les vidéos d'origine ne sont ni copiées ni modifiées. Journal en cas de souci : `~/Library/Logs/Upscaler.log` et `Upscaler-serveur.log`.

Ligne de commande : `python3 upscaler.py ma_video.mp4` (analyse + conseil), `--go` pour traiter, `--cible 2160 --moteur ia` pour forcer.

## Baie-Soleil — la ville des agents IA

Village 3D de bord de mer avec cinq cabanes hawaïennes et la grande cabane du chef, un agent par cabane. Ouvre `ville-agents/index.html` dans un navigateur (marche sans internet, rien à installer).

Les noms et les rôles sont dans la liste `AGENTS`, tout en haut de `ville-agents/ville.js`. 
- **Zéphyr** : interface et amélioration des vidéos. Son atelier réunit une discussion avec Claude et l’Upscaler (la discussion et les outils intégrés marchent sur claude.ai ; en local, il donne seulement son verdict sur une vidéo). Son savoir et ses outils sont dans `ville-agents/atelier.js`.
- **Marina** : mémoire corporelle. Elle prend une vidéo (fichier, Google Drive ou Higgsfield), choisit trois moments, prépare une planche de trois photos où la personne est remplacée par toi et la contrôle. Tu valides ou tu refuses ; elle lance la vidéo en 720p. Une fois validée, la vidéo passe toute seule chez Zéphyr, qui la met en 1080p (MP4 H.264) et la range dans ton Drive (`ville-agents/marina.js`, sur claude.ai seulement). Les mémoires, la méthode apprise et tes refus restent dans la base privée de la page, pas dans ce dépôt.
- **Océane** : variantes. Elle fabrique 1 à 30 versions par vidéo avec le moteur de Vexa et les range dans le dossier Drive choisi (`ville-agents/oceane.js`). Le moteur (dossier `vexa/`) vient de la page Vexa et n'est pas copié dans ce dépôt : sans lui, l'atelier le dit et s'arrête.
- **Hélios**, le chef, dans la grande cabane : il reçoit l'ordre, le confie à l'agent concerné et suit les missions (`ville-agents/helios.js`).
- **Coralie**, la publication : elle prend les vidéos du dossier du jour rempli par Océane, prépare la nuit de Reels Test, la personne valide, puis tout part dans Publer. Elle lit aussi les résultats (`ville-agents/coralie.js`).
- **Solal** : rôle à définir.

## La mémoire du village (Baie-Soleil)

`ville-agents/cahier.js` est la mémoire commune, dans la base privée de la page (`lecons`) : notes, décisions avec leur résultat, et savoir-faire étape par étape avec leurs versions. Chaque agent la relit avant de répondre et y écrit. Hélios fait le point (bouton, ou tout seul après 6 nouveautés, au plus toutes les 6 heures) : il transforme les notes en savoir-faire. Une note reprise est rangée, jamais effacée.
Aucune clé ni mot de passe dans la mémoire.
