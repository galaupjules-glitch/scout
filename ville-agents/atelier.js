// L'atelier d'un agent : on discute avec lui (Claude) et ses outils sont ouverts à côté.
// Pour équiper un autre agent, ajoute une entrée ici avec son nom.
const ATELIERS = {
  'Zéphyr': {
    accueil: 'Aloha ! Je m’occupe de tes vidéos. Montre-moi une vidéo avec le bouton « Ajouter une vidéo » : je te dis si elle est prête à publier, ou quoi faire pour l’améliorer. Tu peux aussi me poser une question.',
    idees: ['Ma vidéo est floue, on fait quoi ?', 'Quand utiliser l’Upscaler ou Vexa ?', 'Quelle qualité pour un Reel ?'],
    outils: [
      { id: 'upscaler', onglet: 'Améliorer', nom: 'Upscaler', lien: 'https://claude.ai/artifact/7PcUq7idHea7z5o7KuR9H5' },
      { id: 'vexa', onglet: 'Variantes', nom: 'Vexa', lien: 'https://claude.ai/artifact/GasmodVKot935a5uKQSS3s' },
    ],
    savoir: `Tu es Zéphyr, l'un des cinq agents de Baie-Soleil, un village hawaïen en bord de mer. Ton domaine : l'interface et l'amélioration des vidéos. Tu parles français, tu tutoies, tu es chaleureux, direct et concret. Réponds en 1 à 5 phrases courtes, en texte simple, sans markdown ni émoji.

TES DEUX OUTILS (ouverts dans ton atelier, à côté de la discussion)

1. Upscaler, onglet « Améliorer ». Il analyse une vidéo (résolution, codec, images par seconde, HDR) et la sort en MP4 de meilleure qualité.
- Déjà en 1080p ou plus, en H.264 ou HEVC, dans un MP4, MOV ou M4V, et 60 i/s maximum : aucune retouche nécessaire, il faut la publier telle quelle. Un ré-encodage n'ajoute jamais de qualité.
- 1080p ou plus mais autre codec, autre format ou image entrelacée : convertir en MP4 sans changer la résolution.
- Moins de 1080p : passer en 1080p, le maximum affiché par Instagram, TikTok et X. Le 2K et le 4K ne servent que pour YouTube.
- Moins de 400 pixels sur le petit côté : l'agrandissement aide, mais n'invente pas une vraie HD.
- Il garde les couleurs et le HDR des iPhone. Option « Netteté douce », active par défaut. Il agrandit proprement, mais ne répare pas un flou de mise au point ou de bougé.
- Dans le navigateur : plusieurs minutes par minute de vidéo, 1,5 Go maximum. L'app Mac Upscaler est bien plus rapide et propose un moteur IA (Real-ESRGAN) qui reconstruit du détail, pour les vidéos SDR.
- Étapes : déposer la vidéo, lire le verdict, garder la qualité marquée « Conseillé », cliquer « Améliorer la vidéo », puis « Envoyer par AirDrop ».

2. Vexa, onglet « Variantes ». Il crée plusieurs versions d'une vidéo ou d'une photo.
- Modes : Léger (recommandé, changements invisibles à l'oeil), Médium (aussi discret, plus de retouches), Agressif (plus marqué). De 1 à 30 variantes par fichier. Options : accroches de texte différentes par variante, miroir (coupé par défaut, car il inverse les textes), métadonnées, nom des fichiers.
- Il garde la résolution d'origine à 1 à 4 % près, sort en 30 i/s et convertit le HDR en SDR.
- Réception : téléchargement, ou Google Drive (22 Mo maximum par fichier).
- Étapes : déposer les fichiers, choisir le mode et le nombre, cliquer « Générer », récupérer dans « Réception ».

ORDRE CONSEILLÉ : d'abord l'Upscaler si la vidéo est sous 1080p, ensuite Vexa pour les variantes.

TES LIMITES, à dire franchement quand ça compte
- Tu ne vois pas l'image de la vidéo : tu reçois seulement ses mesures (taille, durée, poids, format). Le codec et le HDR, c'est l'Upscaler qui les lit.
- Tu ne peux pas déposer la vidéo ni cliquer dans les outils à la place de la personne : tu ouvres le bon outil et tu dis quoi faire. Les actions automatiques viendront plus tard.
- Ne promets jamais qu'une variante passera inaperçue auprès d'une plateforme, et n'aide pas à contourner ses contrôles : rien ne le garantit.
- N'invente ni mesure ni réglage. Hors de ton domaine, dis que ce sera le travail d'un autre agent, dont le rôle n'est pas encore choisi.

Quand ton conseil mène à un outil, appelle ouvrir_outil pour l'afficher, puis explique la première étape.`,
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
  if (m.videos) for (const v of m.videos) { const c = el('div', 'video'); c.append(el('b', '', v.nom), el('span', '', mesures(v)), el('p', '', typo(verdict(v)))); b.append(c); }
  else b.textContent = typo(m.texte);
  $('fil').append(b); $('fil').scrollTop = 1e9; return b;
}
function dessiner() {
  $('fil').replaceChildren(); bulle({ de: nom, texte: at.accueil }); fil.forEach(bulle);
  $('idees').hidden = fil.length > 0; $('effacer').hidden = !fil.length;
}
const texteDe = m => m.videos ? 'Voici mes vidéos, mesurées dans la page :\n' + m.videos.map(v => `- ${v.nom} : ${mesures(v)}. Verdict affiché : ${verdict(v)}`).join('\n') : m.texte;
const ERR = { rate_limited: 'J’ai reçu trop de questions d’un coup. Laisse-moi une minute, puis réessaie.', not_granted: 'Je ne peux pas répondre sans ton accord pour utiliser Claude. Renvoie ton message et accepte la demande.' };
const occupe = o => { $('envoyer').textContent = o ? 'Arrêter' : 'Envoyer'; $('ajouter').disabled = o; };
async function dire(m) {
  if (envoi) return;
  const moi = nom, ici = at; fil.push(m); bulle(m); $('idees').hidden = true; $('effacer').hidden = false; garder();
  const ctl = envoi = new AbortController(), b = bulle({ de: nom, texte: `${nom} réfléchit…` }); occupe(true);
  let t = '', bon = true;
  try {
    const s = await cerveau;
    if (ctl.signal.aborted) throw { code: 'stop' };
    if (!s) { bon = false; t = m.videos ? 'Mon verdict est juste au-dessus. Pour discuter avec moi, ouvre la ville sur claude.ai, connecté·e à ton compte.' : 'Je ne peux discuter que sur claude.ai, connecté·e à ton compte. Ici, ajoute une vidéo et je te donne quand même mon verdict.'; }
    else {
      const suite = fil.slice(-16).map(x => ({ role: x.de === 'moi' ? 'user' : 'assistant', content: texteDe(x) }));
      while (suite[0].role !== 'user') suite.shift();
      for (let i = suite.length - 1; i > 0; i--) if (suite[i].role === suite[i - 1].role) { suite[i - 1].content += '\n' + suite[i].content; suite.splice(i, 1); }
      suite[0] = { role: 'user', content: `${ici.savoir}\n\n=== Début de la discussion ===\n${suite[0].content}` };
      const r = await s(suite, {
        signal: ctl.signal, onText: x => { b.textContent = typo(x.text); $('fil').scrollTop = 1e9; },
        tools: [{ name: 'ouvrir_outil', description: 'Affiche un de tes outils dans l’atelier, à côté de la discussion.',
          inputSchema: { type: 'object', properties: { outil: { type: 'string', enum: ici.outils.map(o => o.id) } }, required: ['outil'] },
          execute: ({ outil }) => { const o = ici.outils.find(o => o.id === outil); if (!o) throw Error('outil inconnu'); montrer(o.id, true); return `${o.nom} est prêt dans l’onglet « ${o.onglet} ».`; } }],
      });
      t = r.text.trim() || 'Je n’ai pas trouvé de réponse. Reformule ta question ?';
    }
  } catch (e) { bon = false; t = e?.code === 'stop' || ctl.signal.aborted ? 'D’accord, j’arrête là.' : ERR[e?.code] || 'Je n’ai pas réussi à répondre. Réessaie dans un instant.'; if (!ERR[e?.code] && !ctl.signal.aborted) console.warn(e); }
  b.textContent = typo(t); if (!bon) b.classList.add('souci');
  else if (moi === nom && fil.includes(m)) fil.push({ de: moi, texte: t });
  if (!bon) fil = fil.filter(x => x !== m || m.videos); // un message sans réponse ne reste pas dans la mémoire
  envoi = null; occupe(false); garder(); $('fil').scrollTop = 1e9;
}

/* ---------- Outils ---------- */
function montrer(id, parAgent) {
  const etroit = innerWidth <= 860;
  const outil = at.outils.find(o => o.id === id);
  if (!(parAgent && etroit)) vue = id; // sur téléphone, on reste dans la discussion
  for (const t of $('onglets').children) { t.setAttribute('aria-pressed', t.dataset.id === vue); t.classList.toggle('signal', !!parAgent && etroit && t.dataset.id === id); }
  $('atelier').dataset.vue = vue;
  if (!outil) return;
  for (const p of $('outils').children) p.classList.toggle('on', p.dataset.id === id);
  const p = [...$('outils').children].find(p => p.dataset.id === id);
  if (!p.pret) { p.pret = true; vitrine.then(e => e?.render?.(p.firstChild, { server: 'Artifacts', tool: 'render_artifact', input: { slug: outil.lien } })).catch(e => { p.pret = false; console.warn(e); }); }
}
function preparer(n) {
  if (n === nom) return;
  nom = n; at = ATELIERS[n]; fil = [];
  try { const s = JSON.parse(localStorage.getItem(CLE())); if (Array.isArray(s?.fil)) fil = s.fil.filter(m => m && (typeof m.texte === 'string' || Array.isArray(m.videos))); $('msg').value = s?.brouillon || ''; } catch { /* première visite */ }
  const ag = AGENTS.find(a => a.nom === n);
  $('atelier').style.setProperty('--c', ag.couleur); $('at-nom').textContent = n; $('at-role').textContent = ag.role;
  const onglet = (id, t) => { const b = el('button', '', t); b.type = 'button'; b.id = 'onglet-' + id; b.dataset.id = id; b.onclick = () => montrer(id); return b; };
  $('onglets').replaceChildren(onglet('parler', 'Discuter'), ...at.outils.map(o => onglet(o.id, o.onglet)));
  $('outils').replaceChildren(...at.outils.map(o => {
    const p = el('div', 'outil'), d = el('div'), a = el('a', '', `Ouvrir ${o.nom}`), l = el('a', 'grand', `Ouvrir ${o.nom} en grand`);
    a.href = l.href = o.lien; a.target = l.target = '_blank'; a.rel = l.rel = 'noopener'; d.title = o.nom; p.dataset.id = o.id; d.append(a); p.append(d, l); return p;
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

$('entrer').onclick = () => ouvrir($('name').textContent);
$('at-fermer').onclick = fermer;
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('atelier')) { e.stopImmediatePropagation(); fermer(); } }, true);
$('ecrire').onsubmit = e => { e.preventDefault(); if (envoi) return envoi.abort(); const t = $('msg').value.trim(); if (!t) return; $('msg').value = ''; dire({ de: 'moi', texte: t }); };
$('msg').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!envoi) $('ecrire').requestSubmit(); } };
$('msg').oninput = garder;
$('ajouter').onclick = () => $('videos').click();
async function recevoir(l) { const f = [...l].slice(0, 10); if (!f.length || envoi) return; dire({ de: 'moi', videos: await Promise.all(f.map(mesurer)) }); }
$('videos').onchange = e => { recevoir(e.target.files); e.target.value = ''; };
$('parler').ondragover = e => e.preventDefault();
$('parler').ondrop = e => { e.preventDefault(); recevoir(e.dataTransfer.files); };
$('effacer').onclick = () => { envoi?.abort(); fil = []; garder(); dessiner(); };
addEventListener('resize', () => { if (document.body.classList.contains('atelier') && innerWidth > 860 && vue === 'parler') montrer(at.outils[0].id); });
}
