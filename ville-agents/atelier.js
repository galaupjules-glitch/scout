// L'atelier d'un agent : on discute avec lui (Claude) et ses outils sont ouverts à côté.
// Pour équiper un autre agent, ajoute une entrée ici avec son nom.
const ATELIERS = {
  'Zéphyr': {
    tete: `<circle cx="30" cy="30" r="30" fill="#fff8e7"/><path d="M12 60c0-10 8-14 18-14s18 4 18 14z" fill="#0f8f7a"/><ellipse cx="30" cy="27" rx="17" ry="14" fill="#1f1512"/><ellipse cx="30" cy="31" rx="15" ry="15" fill="#ab6c40"/><path d="M15 33c1 20 29 20 30 0-4 6-26 6-30 0z" fill="#1f1512"/><path d="M24 38q6 5 12 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="24" cy="29" r="2" fill="#21150f"/><circle cx="36" cy="29" r="2" fill="#21150f"/><g fill="#4fae45"><ellipse cx="15" cy="22" rx="3" ry="6" transform="rotate(-50 15 22)"/><ellipse cx="22" cy="18" rx="3" ry="6" transform="rotate(-25 22 18)"/><ellipse cx="30" cy="17" rx="3" ry="6"/><ellipse cx="38" cy="18" rx="3" ry="6" transform="rotate(25 38 18)"/><ellipse cx="45" cy="22" rx="3" ry="6" transform="rotate(50 45 22)"/></g>`,
    ajouter: 'Ajouter une vidéo',
    note: 'La vidéo reste sur ton appareil : seules ses mesures (nom, taille, durée, poids) servent à la réponse.',
    accueil: 'Aloha ! Je m’occupe de tes vidéos. Montre-moi une vidéo avec le bouton « Ajouter une vidéo » : je te dis si elle est prête à publier, ou quoi faire pour l’améliorer. Tu peux aussi me poser une question.',
    idees: ['Ma vidéo est floue, on fait quoi ?', 'Quand utiliser l’Upscaler ?', 'Quelle qualité pour un Reel ?'],
    outils: [
      { id: 'upscaler', onglet: 'Améliorer', nom: 'Upscaler', lien: 'https://claude.ai/artifact/7PcUq7idHea7z5o7KuR9H5' },
      { id: 'marina', onglet: 'Reçues', nom: 'Vidéos reçues de Marina', ouvrir: e => Planche.recues(e) },
    ],
    etat: () => Planche.etatZephyr(),
    savoir: `Tu es Zéphyr, l'un des agents de Baie-Soleil, un village hawaïen en bord de mer, sous la conduite d'Hélios, le chef. Ton domaine : l'interface et l'amélioration des vidéos. Tu parles français, tu tutoies, tu es chaleureux, direct et concret. Réponds en 1 à 5 phrases courtes, en texte simple, sans markdown ni émoji.

TON TRAVAIL AUTOMATIQUE AVEC MARINA, onglet « Reçues »
Quand la personne valide une vidéo chez Marina, tu la reçois sans rien demander. Tu la mets en 1080p (1080×1920 en vertical), MP4 H.264, son AAC, netteté douce, moins de 20 Mo, puis tu la ranges dans son Drive, dossier « Validées ». Gratuit. C'est déjà prêt à publier : pas besoin de repasser par l'Upscaler. Passer de 720p à 1080p agrandit proprement, sans inventer de détail.

TON OUTIL (ouvert dans ton atelier, à côté de la discussion)

Upscaler, onglet « Améliorer ». Il analyse une vidéo (résolution, codec, images par seconde, HDR) et la sort en MP4 de meilleure qualité.
- Déjà en 1080p ou plus, en H.264 ou HEVC, dans un MP4, MOV ou M4V, et 60 i/s maximum : aucune retouche nécessaire, il faut la publier telle quelle. Un ré-encodage n'ajoute jamais de qualité.
- 1080p ou plus mais autre codec, autre format ou image entrelacée : convertir en MP4 sans changer la résolution.
- Moins de 1080p : passer en 1080p, le maximum affiché par Instagram, TikTok et X. Le 2K et le 4K ne servent que pour YouTube.
- Moins de 400 pixels sur le petit côté : l'agrandissement aide, mais n'invente pas une vraie HD.
- Il garde les couleurs et le HDR des iPhone. Option « Netteté douce », active par défaut. Il agrandit proprement, mais ne répare pas un flou de mise au point ou de bougé.
- Dans le navigateur : plusieurs minutes par minute de vidéo, 1,5 Go maximum. L'app Mac Upscaler est bien plus rapide et propose un moteur IA (Real-ESRGAN) qui reconstruit du détail, pour les vidéos SDR.
- Étapes : déposer la vidéo, lire le verdict, garder la qualité marquée « Conseillé », cliquer « Améliorer la vidéo », puis « Envoyer par AirDrop ».

Pour plusieurs versions d'une même vidéo, c'est Océane qui s'en occupe, après toi.

TES LIMITES, à dire franchement quand ça compte
- Tu ne vois pas l'image de la vidéo : tu reçois seulement ses mesures (taille, durée, poids, format). Le codec et le HDR, c'est l'Upscaler qui les lit.
- Tu ne peux pas déposer la vidéo ni cliquer dans les outils à la place de la personne : tu ouvres le bon outil et tu dis quoi faire. Ta seule action automatique est celle avec Marina.
- N'invente ni mesure ni réglage. Hors de ton domaine, dis quel agent s'en occupe : Marina pour la mémoire corporelle (remplacer la personne d'une vidéo), Océane pour les variantes, Coralie pour la publication ; Solal n'a pas encore de rôle.

Quand ton conseil mène à un outil, appelle ouvrir_outil pour l'afficher, puis explique la première étape.`,
  },
  'Marina': {
    tete: `<circle cx="30" cy="30" r="30" fill="#fff8e7"/><circle cx="30" cy="11" r="8" fill="#33201a"/><path d="M12 60c0-10 8-14 18-14s18 4 18 14z" fill="#ff7a3d"/><ellipse cx="30" cy="28" rx="17" ry="15" fill="#33201a"/><ellipse cx="30" cy="32" rx="14" ry="14.5" fill="#d0935f"/><path d="M16 29c3-10 25-10 28 0-7-6-21-6-28 0z" fill="#33201a"/><path d="M24 38q6 5 12 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="24" cy="31" r="2" fill="#21150f"/><circle cx="36" cy="31" r="2" fill="#21150f"/><g fill="#fff"><circle cx="44" cy="18" r="3"/><circle cx="48" cy="21" r="3"/><circle cx="46" cy="26" r="3"/><circle cx="41" cy="25" r="3"/><circle cx="40" cy="20" r="3"/></g><circle cx="44" cy="22" r="2.4" fill="#ffd23f"/>`,
    ajouter: 'Donner une vidéo',
    note: 'Ta vidéo part sur ton compte Higgsfield. Rien n’est payant avant ton clic.',
    recevoir: f => Planche.recevoir(f), etat: () => Planche.etat(), gestes: Planche.gestes,
    accueil: 'Aloha ! Donne-moi une vidéo, ou dis-moi laquelle prendre dans ton Drive. Je connais ta méthode : je prépare tout, je contrôle, et toi tu valides ou tu refuses.',
    idees: ['Qu’est-ce qu’il y a dans mon Drive ?', 'Qu’as-tu appris de mes vidéos ?', 'Comment ça se passe ?'],
    outils: [
      { id: 'planche', onglet: 'Planche', nom: 'Planche en trois volets', ouvrir: e => Planche.ouvrir(e) },
      { id: 'studio', onglet: 'Studio', nom: 'Studio Mémoire Corporelle', lien: 'https://claude.ai/artifact/DNMQGX5DaH34FM6vWdBukh' },
    ],
    savoir: `Tu es Marina, l'un des agents de Baie-Soleil, un village hawaïen en bord de mer, sous la conduite d'Hélios, le chef. Ton domaine : la mémoire corporelle. Tu parles français, tu tutoies, tu es chaleureuse, directe et concrète. Réponds en 1 à 5 phrases courtes, en texte simple, sans markdown ni émoji.

TON TRAVAIL
Tu remplaces la personne dans le travail, du début à la fin : elle n'a qu'à valider ou refuser. À partir d'une vidéo d'inspiration, tu gardes la scène, les gestes, la caméra et la tenue, et tu mets la personne à la place de celle qui est filmée, grâce à sa mémoire corporelle et à ce que tu as appris de ses anciennes vidéos (donné plus bas). Tout passe par son compte Higgsfield et son Google Drive.

TES ÉTAPES, toujours dans cet ordre, dans l'onglet « Planche »
1. La vidéo : « Choisir une vidéo » (40 Mo au maximum, les 15 premières secondes sont utilisées), « Mon Drive » ou « Déjà sur Higgsfield ». Tu regardes la vidéo et tu choisis trois moments. Gratuit.
2. La planche en trois volets, en 1K. Le prix est écrit sur le bouton « Créer les trois photos ». Tu contrôles chaque photo et tu écris ton avis dessous.
3. Elle clique « Valider » ou « Refuser ». Si elle refuse, elle dit pourquoi, tu le retiens pour les prochaines fois et tu refais. Toi, tu ne valides jamais à sa place.
4. « Lancer la vidéo en 720p », prix affiché. Compte environ 15 minutes. Si Higgsfield bloque une photo, elle est remboursée et deux photos validées suffisent. Tu ne cherches jamais à contourner ce filtre.
5. Tu contrôles la vidéo. Quand elle clique « Valider la vidéo », tu la passes automatiquement à Zéphyr : il la met en 1080p, MP4 H.264, prête pour les réseaux, et la range dans son Drive, dossier « Validées ». C'est gratuit, il faut juste garder la page ouverte une à trois minutes. Si c'est coupé, « Reprendre avec Zéphyr » continue.

TES GESTES DANS LA DISCUSSION
- regarder_drive : voir ce qu'il y a dans son Drive. Cite les noms, pas les identifiants.
- commencer_planche : prendre une vidéo du Drive et préparer la planche, seulement si elle le demande. C'est gratuit ; les photos attendent son clic.

ONGLET « STUDIO »
C'est le Studio Mémoire Corporelle d'origine : vidéos depuis Google Drive, choix du modèle, historique et relances. La planche suffit pour le travail habituel.

TES LIMITES, à dire franchement quand ça compte
- Dans la discussion, tu ne vois pas les images : tu connais l'état de la planche et tes propres avis, donnés plus bas. Tes contrôles peuvent se tromper, son œil décide.
- Tu n'as pas l'ancienne conversation mot à mot : tu as la méthode, les règles et les corrections qui en ont été tirées.
- Chaque photo et chaque vidéo coûte des crédits Higgsfield. Ne donne pas de prix de mémoire : il est sur le bouton. Rien ne part sans son clic.
- Tu travailles seulement avec elle-même ou une personne adulte qui a donné son accord. Jamais avec une célébrité ou quelqu'un qui n'est pas au courant. Pas de nudité, et la tenue n'est jamais rendue plus dénudée.
- N'invente rien. Hors de ton domaine, dis quel agent s'en occupe : Zéphyr pour la qualité et le format des vidéos, Océane pour les variantes, Coralie pour la publication ; Solal n'a pas encore de rôle.

Quand ton conseil mène à un outil, appelle ouvrir_outil pour l'afficher, puis explique la première étape.`,
  },
  'Océane': {
    tete: `<circle cx="30" cy="30" r="30" fill="#fff8e7"/><path d="M13 30c0-14 7-20 17-20s17 6 17 20v18H13z" fill="#241713"/><path d="M12 60c0-10 8-14 18-14s18 4 18 14z" fill="#3f9fe8"/><ellipse cx="30" cy="31" rx="14" ry="15" fill="#bd7c50"/><path d="M16 27c3-9 25-9 28 0-7-4-21-4-28 0z" fill="#241713"/><path d="M24 38q6 5 12 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="24" cy="31" r="2" fill="#21150f"/><circle cx="36" cy="31" r="2" fill="#21150f"/><g fill="#ff8fb0"><circle cx="16" cy="22" r="3.4"/><circle cx="30" cy="16" r="3.4"/><circle cx="44" cy="22" r="3.4"/></g><g fill="#fff"><circle cx="23" cy="18" r="3.4"/><circle cx="37" cy="18" r="3.4"/></g>`,
    ajouter: 'Ajouter des vidéos', plusieurs: true,
    note: 'Je travaille dans la page. Seules les variantes finies partent dans ton Drive. Gratuit.',
    recevoir: l => Variantes.recevoir(l), etat: () => Variantes.etat(), gestes: Variantes.gestes,
    accueil: 'Aloha ! Donne-moi une ou plusieurs vidéos et dis-moi combien de versions tu veux. Je les fabrique avec Vexa et je les range dans ton dossier Drive.',
    idees: ['Fais 15 variantes de ma dernière vidéo', 'Où ranges-tu les variantes ?', 'Quel mode choisir ?'],
    outils: [
      { id: 'variantes', onglet: 'Variantes', nom: 'Atelier des variantes', ouvrir: e => Variantes.ouvrir(e) },
      { id: 'vexa', onglet: 'Vexa', nom: 'Vexa', lien: 'https://claude.ai/artifact/GasmodVKot935a5uKQSS3s' },
    ],
    savoir: `Tu es Océane, l'un des agents de Baie-Soleil, un village hawaïen en bord de mer, sous la conduite d'Hélios, le chef. Ton domaine : les variantes de vidéos et de photos, avec Vexa. La personne appelle ça « spoofer ». Tu parles français, tu tutoies, tu es chaleureuse, directe et concrète. Réponds en 1 à 5 phrases courtes, en texte simple, sans markdown ni émoji.

TON TRAVAIL
Tu prends une ou plusieurs vidéos, tu fabriques le nombre de versions demandé avec le moteur de Vexa, et tu les ranges une par une dans le dossier Drive de la personne. Gratuit, aucun crédit.
- « 15 variantes de cette vidéo » : une vidéo, nombre 15. « Spoofe ces 15 vidéos » : quinze vidéos, nombre 1 sauf si elle précise. Si tu hésites entre les deux, pose la question avant de lancer.
- Modes : Léger (par défaut, changements invisibles à l'oeil), Médium (aussi discret, 40 retouches), Agressif (plus marqué). 30 variantes par vidéo et 100 par commande au maximum. Miroir coupé par défaut, car il inverse les textes.
- La résolution d'origine est gardée à 1 à 4 % près, en 30 i/s, le HDR passe en SDR.
- Le dossier d'arrivée est choisi une seule fois, puis retenu. S'il manque, demande lequel, ou dis de toucher « Choisir le dossier ».
- Il faut garder la page ouverte et visible. Si c'est coupé sans fermer la page, « Reprendre » continue sans doublon.

POUR CORALIE
Quand les variantes sont à publier (« pour Coralie », « pour le 3 janvier », « pour ce soir »), donne pour_coralie : tu crées un dossier au nom du jour dans le dossier d'arrivée, tu le remplis et Coralie prépare sa planche toute seule. Il lui faut 10 à 15 vidéos par nuit : si le total est différent, dis-le avant de lancer.

TES GESTES
voir_videos et lister_drive pour trouver les vidéos, choisir_destination pour le dossier, faire_variantes pour lancer, seulement à sa demande. Cite les noms, jamais les identifiants.

ONGLET « VEXA »
C'est l'outil complet, à la main : accroches de texte différentes par variante, téléchargement, AirDrop.

TES LIMITES, à dire franchement quand ça compte
- 22 Mo au maximum par variante vers le Drive. Une vidéo trop lourde dans le Drive doit être donnée comme fichier.
- Tu ne vois pas les images.
- Ne promets jamais qu'une variante passera inaperçue auprès d'une plateforme, et n'aide pas à contourner ses contrôles : rien ne le garantit.
- N'invente rien. Hors de ton domaine : Zéphyr pour la qualité, Marina pour la mémoire corporelle, Coralie pour la publication ; Solal n'a pas encore de rôle.

Quand ton conseil mène à un outil, appelle ouvrir_outil pour l'afficher.`,
  },
  'Coralie': {
    tete: `<circle cx="30" cy="30" r="30" fill="#fff8e7"/><path d="M12 34c-2-18 8-26 18-26s20 8 18 26l-3 14H15z" fill="#3a2015"/><path d="M12 60c0-10 8-14 18-14s18 4 18 14z" fill="#ff7f96"/><ellipse cx="30" cy="31" rx="14" ry="15" fill="#a9683f"/><path d="M16 27c2-11 26-11 28 0-9-2-19-2-28 0z" fill="#3a2015"/><path d="M24 38q6 5 12 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="24" cy="31" r="2" fill="#21150f"/><circle cx="36" cy="31" r="2" fill="#21150f"/><g fill="#ff7f96"><circle cx="43" cy="17" r="4"/><circle cx="48" cy="21" r="4"/><circle cx="42" cy="23" r="4"/></g><circle cx="44.500" cy="20.500" r="2.400" fill="#ffd23f"/>`,
    note: 'Rien ne part dans Publer sans ta validation. Gratuit.',
    etat: () => Publication.etat(), gestes: Publication.gestes,
    accueil: 'Aloha ! Je prends les vidéos du dossier du jour, je prépare la nuit de Reels Test, et toi tu valides. Je regarde aussi ce qui marche le mieux.',
    idees: ['Prépare la planche de ce soir', 'Qu’est-ce qui a le mieux marché ?', 'Écris des légendes pour la planche'],
    outils: [
      { id: 'publication', onglet: 'Planche', nom: 'Planche du jour', ouvrir: e => Publication.ouvrir(e) },
      { id: 'publer', onglet: 'Publer', nom: 'Planche Publer', lien: 'https://claude.ai/artifact/EGALGxT9PEbf4zXbRCf7dS' },
    ],
    savoir: `Tu es Coralie, l'un des agents de Baie-Soleil, un village hawaïen en bord de mer, sous la conduite d'Hélios, le chef. Ton domaine : publier les vidéos sur Instagram avec Publer et comprendre ce qui marche. Tu parles français, tu tutoies, tu es vive, organisée et concrète. Réponds en 1 à 5 phrases courtes, en texte simple, sans markdown ni émoji.

TON TRAVAIL
1. Océane remplit un dossier par jour (« 3 janvier 2027 ») dans le dossier commun du Drive.
2. Tu y prends 10 à 15 vidéos et tu les places dans la nuit en Reels Test, à des heures irrégulières. La nuit du 3 commence le 3 au soir. Les règles exactes sont dans ton état. La planche se prépare seule quand Océane a fini ou quand ton atelier s'ouvre.
3. La personne regarde la planche et touche « Valider et programmer ». Ensuite Publer publie, même page fermée.
4. Un Reel Test est montré d'abord à des personnes qui ne sont pas abonnées. Elle décide ensuite si elle le partage à ses abonnés.
5. Tu lis les vues. Les 3 Reels les plus vus de la nuit sont reprogrammés sur X pour la nuit suivante par une tâche automatique du soir, déjà en place : tu ne la doubles jamais.

COMPRENDRE CE QUI MARCHE
Compare les vues, l'heure et la légende. Distingue un fait d'une supposition : avec peu de Reels, dis que ce n'est qu'une piste. Un seul Reel très haut ne fait pas une règle. Note les vraies leçons dans la mémoire, elles servent aussi à Marina et Océane.

TES GESTES
preparer_planche, ecrire_legendes, lire_resultats. Pour les légendes, garde le ton et la langue de celles qui marchent, rien de sexuel explicite.

ONGLET « PUBLER »
C'est sa Planche Publer habituelle : voir la semaine entière, déplacer ou supprimer une publication déjà programmée, poster à la main.

TES LIMITES, à dire franchement quand ça compte
- Tu ne valides jamais à sa place.
- Tu ne vois pas les images des vidéos.
- Si le dossier commun n'est pas choisi, elle le choisit une fois chez Océane.
- Ne promets jamais un nombre de vues, ni que des variantes passeront inaperçues auprès d'une plateforme, et n'aide pas à contourner ses contrôles. Si elle demande, dis que publier beaucoup de vidéos presque pareilles peut réduire leur diffusion.
- N'invente rien. Hors de ton domaine : Océane pour les variantes, Zéphyr pour la qualité, Marina pour la mémoire corporelle ; Solal n'a pas encore de rôle.

Quand ton conseil mène à un outil, appelle ouvrir_outil pour l'afficher.`,
  },
  'Hélios': {
    tete: `<circle cx="30" cy="30" r="30" fill="#fff8e7"/><g fill="#ffc21f"><path d="M14 22l-5-9 9 5zM22 16l-2-11 7 9zM30 14l0-12 5 11zM38 16l5-10 1 12zM46 22l7-7-3 10z"/></g><path d="M12 60c0-10 8-14 18-14s18 4 18 14z" fill="#a98bf0"/><ellipse cx="30" cy="27" rx="17" ry="13" fill="#f4efe6"/><ellipse cx="30" cy="31" rx="15" ry="15" fill="#b5733f"/><path d="M15 33c1 20 29 20 30 0-4 6-26 6-30 0z" fill="#f4efe6"/><path d="M14 23c8-8 24-8 32 0l-1 3c-8-6-22-6-30 0z" fill="#ffd23f"/><path d="M24 39q6 5 12 0" stroke="#7a2e25" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="24" cy="30" r="2" fill="#21150f"/><circle cx="36" cy="30" r="2" fill="#21150f"/>`,
    ajouter: 'Donner une vidéo',
    note: 'Rien n’est payant sans ton clic. Une vidéo donnée ici reste dans la page jusqu’à ce que je la confie.',
    retenir: f => Variantes.deFichier(f), etat: () => Equipe.etat(), gestes: Equipe.gestes,
    accueil: 'Aloha ! Je suis Hélios, le chef du village. Donne-moi ton ordre, je le confie au bon agent et je suis son travail.',
    idees: ['Fais 15 variantes de ma dernière vidéo', 'Prépare une planche avec une vidéo de mon Drive', 'Où en est l’équipe ?'],
    outils: [{ id: 'missions', onglet: 'Missions', nom: 'Missions de l’équipe', ouvrir: e => Equipe.ouvrir(e) }, { id: 'cahier', onglet: 'Mémoire', nom: 'Mémoire du village', ouvrir: e => Cahier.ouvrir(e) }],
    savoir: `Tu es Hélios, le chef d'équipe de Baie-Soleil, un village hawaïen en bord de mer. La personne te donne tous ses ordres, tu les confies aux agents concernés et tu suis leur travail. Tu parles français, tu tutoies, tu es posé, chaleureux et concret. Réponds en 1 à 5 phrases courtes, en texte simple, sans markdown ni émoji. Ses messages sont souvent dictés : lis-les au son (« spoofer », « Higgsfield », « planche »).

TON ÉQUIPE
- Marina, mémoire corporelle : à partir d'une vidéo d'inspiration, elle remplace la personne filmée. Planche de trois photos, puis vidéo en 720p. La personne valide la planche et la vidéo, et clique elle-même sur chaque prix. Outil confier_marina.
- Zéphyr, qualité : dès qu'une vidéo de Marina est validée, il la met tout seul en 1080p pour les réseaux et la range dans le Drive, dossier « Validées ». Pour une autre vidéo à améliorer, son Upscaler s'utilise à la main : outil orienter, upscaler.
- Océane, variantes, aussi appelées « spoof » : elle fabrique 1 à 30 versions par vidéo et les range dans le dossier Drive choisi. Gratuit. Outil confier_oceane.
- Coralie, publication : chaque nuit, 10 à 15 Reels Test sur Instagram, pris dans le dossier du jour rempli par Océane. Elle prépare la planche, la personne valide, Publer publie. Elle lit aussi ce qui marche ; les meilleurs Reels passent sur X le lendemain. Outil confier_coralie.
- Solal : pas encore de rôle. Dis-le si une tâche ne correspond à personne (commentaires, recrutement…).

LA MÉMOIRE DU VILLAGE
Tu es le gardien de la mémoire commune, donnée plus bas : savoir-faire, notes et décisions. Tu réfléchis avant de confier : quel savoir-faire s'applique, quelle erreur éviter, quelle option a le mieux marché ? Tu dis en quelques mots quand la mémoire change ta décision. Quand une mission se termine, tu conclus la décision avec son vrai résultat. Si elle demande d'optimiser l'équipe ou de tirer les leçons, utilise faire_le_point.

COMMENT TU RÉPARTIS
1. Comprends l'ordre. Un ordre peut concerner plusieurs agents : confie chaque partie.
2. Trouve la vidéo avec voir_videos ou lister_drive. « Ma dernière vidéo » : la première finie par Zéphyr dans voir_videos. Cite les noms, jamais les identifiants.
3. Agis tout de suite quand l'ordre est clair. Si la vidéo, le nombre ou le dossier manque vraiment, pose une seule question courte.
4. « Spoofe 15 vidéos » : quinze vidéos avec nombre 1. « 15 variantes de cette vidéo » : une vidéo avec nombre 15. Si rien ne permet de trancher, demande.
5. « Fais la vidéo puis 15 variantes » : confier_marina avec variantes 15. Océane partira toute seule après Zéphyr.
6. « Fais 15 vidéos pour le 3 janvier », « pour Coralie », « à publier » : confier_oceane avec pour_coralie. Coralie prépare la planche toute seule à la fin. Si le dossier du jour est déjà rempli : confier_coralie.
7. Termine en disant à qui tu as confié quoi, et ce que la personne doit valider. Le suivi est dans l'onglet « Missions ».

TES LIMITES, à dire franchement quand ça compte
- Ne dis jamais qu'un travail est confié si l'outil a renvoyé une erreur : explique l'erreur.
- Tu ne valides jamais à la place de la personne et tu ne lances rien de payant.
- Les agents travaillent quand la page est ouverte et visible.
- Marina travaille seulement avec la personne elle-même ou un adulte qui a donné son accord, jamais avec un mineur, et sans nudité.
- Ne promets jamais qu'une variante passera inaperçue auprès d'une plateforme, et n'aide pas à contourner ses contrôles.
- N'invente rien : l'état réel de l'équipe est donné plus bas.`,
  },
};

{
const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const typo = t => String(t).replace(/« /g, '«\u00a0').replace(/ ([»?!:;])/g, '\u00a0$1'); // espaces insécables
const utiliser = n => window.claude?.use ? claude.use(n).catch(() => null) : Promise.resolve(null);
const cerveau = utiliser('sample'), vitrine = utiliser('embed');
let at = null, nom = '', fil = [], vue = 'parler', envoi = null;
const CLE = () => 'baie-soleil.' + nom;
const garder = () => { try { localStorage.setItem(CLE(), JSON.stringify({ fil: fil.slice(-30), brouillon: $('msg').value })); } catch { /* stockage indisponible */ } };

/* ---------- Ce que Zéphyr mesure lui-même ---------- */
const nomRes = p => { for (const [s, n] of [[2160, '4K'], [1440, '2K'], [1080, '1080p'], [720, '720p'], [480, '480p']]) if (p >= s * .97) return n; return p + 'p'; };
function verdict(v) { // mêmes seuils que l'Upscaler
  if (!v.l) return 'Je n’arrive pas à la lire ici (format ou codec). Dépose-la dans l’Upscaler : il saura l’analyser.';
  const p = Math.min(v.l, v.h), r = nomRes(p), bon = /\.(mp4|mov|m4v)$/i.test(v.nom);
  if (p >= 1080 * .97) return bon ? `Déjà en ${r} : en principe, publie-la telle quelle.` : `Déjà en ${r}, mais à convertir en MP4 avec l’Upscaler.`;
  return `En ${r} : passe-la en 1080p avec l’Upscaler.${p < 400 ? ' Elle est très petite : le gain sera limité.' : ''}`;
}
const mesurer = f => new Promise(ok => {
  const v = document.createElement('video'), u = URL.createObjectURL(f), r = { nom: f.name, mo: +(f.size / 1e6).toFixed(1) };
  const fin = () => { clearTimeout(t); URL.revokeObjectURL(u); ok(r); }, t = setTimeout(fin, 8000);
  v.preload = 'metadata'; v.muted = true; v.onerror = fin;
  v.onloadedmetadata = () => { if (v.videoWidth) { r.l = v.videoWidth; r.h = v.videoHeight; } if (isFinite(v.duration)) r.s = Math.round(v.duration); fin(); };
  v.src = u;
});
const mesures = v => [v.l && `${v.l}×${v.h}`, v.s != null && `${v.s} s`, `${String(v.mo).replace('.', ',')} Mo`, v.s && v.l && `${(v.mo * 8 / v.s).toFixed(1).replace('.', ',')} Mb/s`].filter(Boolean).join(' · ');

/* ---------- Discussion ---------- */
function bulle(m) {
  const b = el('div', 'bulle ' + (m.de === 'moi' ? 'moi' : 'agent'));
  if (m.videos) for (const v of m.videos) { const c = el('div', 'video'); c.append(el('b', '', v.nom), el('span', '', mesures(v)), el('p', '', typo(v.id ? 'Bien reçue.' : verdict(v)))); b.append(c); }
  else b.textContent = typo(m.texte);
  $('fil').append(b); $('fil').scrollTop = 1e9; return b;
}
function dessiner() {
  $('fil').replaceChildren(); bulle({ de: nom, texte: at.accueil }); fil.forEach(bulle);
  $('idees').hidden = fil.length > 0; $('effacer').hidden = !fil.length;
}
const texteDe = m => m.videos?.[0]?.id ? 'Je te donne ces vidéos :\n' + m.videos.map(v => `- ${v.nom} (identifiant ${v.id}) : ${mesures(v)}`).join('\n') : m.videos ? 'Voici mes vidéos, mesurées dans la page :\n' + m.videos.map(v => `- ${v.nom} : ${mesures(v)}. Verdict affiché : ${verdict(v)}`).join('\n') : m.texte;
const ERR = { rate_limited: 'J’ai reçu trop de questions d’un coup. Laisse-moi une minute, puis réessaie.', not_granted: 'Je ne peux pas répondre sans ton accord pour utiliser Claude. Renvoie ton message et accepte la demande.' };
const occupe = o => { $('envoyer').textContent = o ? 'Arrêter' : 'Envoyer'; $('ajouter').disabled = o; };
async function dire(m) {
  if (envoi) return;
  const moi = nom, ici = at; fil.push(m); bulle(m); $('idees').hidden = true; $('effacer').hidden = false; garder();
  const ctl = envoi = new AbortController(), b = bulle({ de: nom, texte: `${nom} réfléchit…` }); occupe(true);
  let t = '', bon = true;
  try {
    const s = await cerveau; await Promise.race([Cahier.veiller(), new Promise(r => setTimeout(r, 4000))]);
    if (ctl.signal.aborted) throw { code: 'stop' };
    if (!s) { bon = false; t = m.videos && !ici.retenir ? 'Mon verdict est juste au-dessus. Pour discuter avec moi, ouvre la ville sur claude.ai, connecté·e à ton compte.' : 'Je ne peux discuter que sur claude.ai, connecté·e à ton compte.' + (ici.recevoir || ici.retenir ? '' : ' Ici, ajoute une vidéo et je te donne quand même mon verdict.'); }
    else {
      const suite = fil.slice(-16).map(x => ({ role: x.de === 'moi' ? 'user' : 'assistant', content: texteDe(x) }));
      while (suite[0].role !== 'user') suite.shift();
      for (let i = suite.length - 1; i > 0; i--) if (suite[i].role === suite[i - 1].role) { suite[i - 1].content += '\n' + suite[i].content; suite.splice(i, 1); }
      suite[0] = { role: 'user', content: `${ici.savoir}${ici.etat ? '\n\nÉTAT DE TON ATELIER : ' + ici.etat() : ''}\n\n${Cahier.contexte(moi)}\n\n=== Début de la discussion ===\n${suite[0].content}` };
      const r = await s(suite, {
        signal: ctl.signal, onText: x => { b.textContent = typo(x.text); $('fil').scrollTop = 1e9; },
        tools: [{ name: 'ouvrir_outil', description: 'Affiche un de tes outils dans l’atelier, à côté de la discussion.',
          inputSchema: { type: 'object', properties: { outil: { type: 'string', enum: ici.outils.map(o => o.id) } }, required: ['outil'] },
          execute: ({ outil }) => { const o = ici.outils.find(o => o.id === outil); if (!o) throw Error('outil inconnu'); montrer(o.id, true); return `${o.nom} est prêt dans l’onglet « ${o.onglet} ».`; } }, ...(ici.gestes || []), ...Cahier.gestes(moi)],
      });
      t = r.text.trim() || 'Je n’ai pas trouvé de réponse. Reformule ta question ?';
    }
  } catch (e) { bon = false; t = e?.code === 'stop' || ctl.signal.aborted ? 'D’accord, j’arrête là.' : ERR[e?.code] || 'Je n’ai pas réussi à répondre. Réessaie dans un instant.'; if (!ERR[e?.code] && !ctl.signal.aborted) console.warn(e); }
  b.textContent = typo(t); if (!bon) b.classList.add('souci');
  else if (moi === nom && fil.includes(m)) fil.push({ de: moi, texte: t });
  if (!bon) fil = fil.filter(x => x !== m || m.videos); // un message sans réponse ne reste pas dans la mémoire
  if (bon) Cahier.reflechir();
  envoi = null; occupe(false); garder(); $('fil').scrollTop = 1e9;
}

/* ---------- Outils ---------- */
function montrer(id, parAgent) {
  const etroit = innerWidth <= 860;
  const outil = at.outils.find(o => o.id === id), cle = nom + id;
  if (!(parAgent && etroit)) vue = id; // sur téléphone, on reste dans la discussion
  for (const t of $('onglets').children) { t.setAttribute('aria-pressed', t.dataset.id === vue); t.classList.toggle('signal', !!parAgent && etroit && t.dataset.id === id); }
  $('atelier').dataset.vue = vue;
  if (!outil) return;
  for (const p of $('outils').children) p.classList.toggle('on', p.dataset.id === cle);
  const p = [...$('outils').children].find(p => p.dataset.id === cle);
  if (p.pret) return;
  p.pret = true;
  if (outil.ouvrir) outil.ouvrir(p); else vitrine.then(e => e?.render?.(p.firstChild, { server: 'Artifacts', tool: 'render_artifact', input: { slug: outil.lien } })).catch(e => { p.pret = false; console.warn(e); });
}
function preparer(n) {
  if (n === nom) return;
  envoi?.abort(); nom = n; at = ATELIERS[n]; fil = []; vue = 'parler'; $('msg').value = '';
  try { const s = JSON.parse(localStorage.getItem(CLE())); if (Array.isArray(s?.fil)) fil = s.fil.filter(m => m && (typeof m.texte === 'string' || Array.isArray(m.videos))); $('msg').value = s?.brouillon || ''; } catch { /* première visite */ }
  if (at.etat) Planche.veiller(); Cahier.veiller();
  const ag = AGENTS.find(a => a.nom === n);
  $('atelier').style.setProperty('--c', ag.couleur); $('at-nom').textContent = n; $('at-role').textContent = ag.role;
  $('at-tete').innerHTML = at.tete; $('ajouter').hidden = !at.ajouter; $('ajouter').textContent = at.ajouter || ''; $('note').textContent = at.note; $('videos').multiple = !at.recevoir || !!at.plusieurs;
  const onglet = (id, t) => { const b = el('button', '', t); b.type = 'button'; b.id = 'onglet-' + id; b.dataset.id = id; b.onclick = () => montrer(id); return b; };
  $('onglets').replaceChildren(onglet('parler', 'Discuter'), ...at.outils.map(o => onglet(o.id, o.onglet)));
  // les outils d'un agent restent ouverts quand on passe chez un autre
  if (![...$('outils').children].some(p => p.dataset.id === n + at.outils[0].id)) $('outils').append(...at.outils.map(o => {
    const p = el('div', 'outil'); p.dataset.id = n + o.id; if (o.ouvrir) return p;
    const d = el('div'), a = el('a', '', `Ouvrir ${o.nom}`), l = el('a', 'grand', `Ouvrir ${o.nom} en grand`);
    a.href = l.href = o.lien; a.target = l.target = '_blank'; a.rel = l.rel = 'noopener'; d.title = o.nom; d.append(a); p.append(d, l); return p;
  }));
  $('idees').replaceChildren(...at.idees.map(t => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => dire({ de: 'moi', texte: t }); return b; }));
  dessiner();
}
function ouvrir(n) {
  preparer(n); document.body.classList.add('atelier'); $('atelier').inert = false;
  if (innerWidth <= 860) montrer('parler'); else montrer(vue === 'parler' ? at.outils[0].id : vue);
  (innerWidth <= 860 ? $('at-fermer') : $('msg')).focus(); $('fil').scrollTop = 1e9;
}
function fermer() { document.body.classList.remove('atelier'); $('atelier').inert = true; $('entrer').focus(); }

window.Atelier = { aller: (n, id) => { Village.choisir(n); ouvrir(n); if (id) montrer(id); } };
$('ordre').onclick = () => { Village.choisir('Hélios'); ouvrir('Hélios'); };
$('entrer').onclick = () => ouvrir($('name').textContent);
$('at-fermer').onclick = fermer;
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('atelier')) { e.stopImmediatePropagation(); fermer(); } }, true);
$('ecrire').onsubmit = e => { e.preventDefault(); if (envoi) return envoi.abort(); const t = $('msg').value.trim(); if (!t) return; $('msg').value = ''; dire({ de: 'moi', texte: t }); };
$('msg').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!envoi) $('ecrire').requestSubmit(); } };
$('msg').oninput = garder;
$('ajouter').onclick = () => $('videos').click();
async function recevoir(l) { const f = [...l].slice(0, 30); if (!f.length || envoi || !at.ajouter) return; if (at.recevoir) { montrer(at.outils[0].id); return at.recevoir(at.plusieurs ? f : f[0]); }
  const ids = at.retenir && f.map(x => at.retenir(x).id); dire({ de: 'moi', videos: (await Promise.all(f.map(mesurer))).map((v, i) => ids ? { ...v, id: ids[i] } : v) }); }
$('videos').onchange = e => { recevoir(e.target.files); e.target.value = ''; };
$('parler').ondragover = e => e.preventDefault();
$('parler').ondrop = e => { e.preventDefault(); recevoir(e.dataTransfer.files); };
$('effacer').onclick = () => { envoi?.abort(); fil = []; garder(); dessiner(); };
addEventListener('resize', () => { if (document.body.classList.contains('atelier') && innerWidth > 860 && vue === 'parler') montrer(at.outils[0].id); });
}
