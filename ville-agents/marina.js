// La planche de Marina : une vidéo, trois photos à valider, puis la vidéo en 720p (Higgsfield).
// Les mémoires corporelles et les planches vivent dans la base privée de la page, jamais dans ce fichier.
const Planche = (() => {
const HF = 'Higgsfield', MAX = 40e6, BOUT = 90000, QUAND = [.12, .5, .88], OU = ['Début', 'Milieu', 'Fin'];
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const bouton = (x, f, c) => { const b = el('button', c, x); b.type = 'button'; b.onclick = f; return b; };
const ID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i, estId = s => typeof s === 'string' && s.length === 36 && ID.test(s);
const prixFr = n => n == null ? 'prix inconnu' : `${n.toLocaleString('fr-FR')} crédit${n >= 2 ? 's' : ''}`;
const pause = ms => new Promise(r => setTimeout(r, ms));
const use = n => window.claude?.use ? claude.use(n).catch(() => null) : Promise.resolve(null);
const urlSure = u => typeof u === 'string' && /^https:\/\/[^\s'"\\]+$/.test(u);
let mcp, db, racine, mems = [], liste = [], p = null, vues = {}, occupe = '', souci = '', prix = {}, suivi = 0, envois = null;

/* ---------- Higgsfield ---------- */
const dit = e => ({ server_not_connected: 'Connecte Higgsfield dans claude.ai : Réglages, Connecteurs.', needs_reauth: 'Reconnecte Higgsfield dans claude.ai : Réglages, Connecteurs.',
  not_in_manifest: 'Autorise Higgsfield pour cette page.', approval_required: 'Il me faut ton accord pour utiliser Higgsfield. Réessaie et accepte la demande.', consent_required: 'Il me faut ton accord pour utiliser Higgsfield. Réessaie et accepte la demande.',
  blocked_by_policy: 'Cette action Higgsfield n’est pas disponible depuis la page.', rate_limited: 'Higgsfield reçoit trop de demandes. Attends une minute, puis réessaie.', server_unavailable: 'Higgsfield ne répond pas. Réessaie dans un moment.' })[e?.code]
  || (e?.code === 'tool_error' ? 'Higgsfield a refusé : ' : '') + String(e?.message || 'Une erreur est survenue.').slice(0, 260);
// `sur` : l'appel peut être répété sans risque (jamais pour une génération payante)
async function hf(outil, input, sur = true) {
  for (let i = 0; ; i++) {
    try { return await mcp.callTool(HF, outil, input, { cache: false }); }
    catch (e) { if (!sur || !e?.retryable || i >= 3) throw e; await pause(e.retryAfterMs || 2000 * (i + 1)); }
  }
}
const textes = r => (r?.content || []).filter(c => c?.type === 'text').map(c => c.text).join('\n');
const contexte = 'Three-still board, then a 720p recast, from the Baie-Soleil page.';
async function labo(command, image_paths, timeout_seconds = 110) {
  const r = await hf('sandbox_exec', { command, context: contexte, timeout_seconds, ...(image_paths && { image_paths }) });
  const o = r.payload && typeof r.payload === 'object' ? r.payload : {};
  const code = o.exit_code ?? +(textes(r).match(/"exit_code":\s*(\d+)/)?.[1] ?? 1);
  if (code !== 0) throw { message: 'La préparation de la vidéo a échoué. Essaie une autre vidéo ou un export en MP4.' };
  return { dit: o.stdout ?? textes(r), images: (r.content || []).filter(c => c?.type === 'image' && /^image\/(png|jpeg)$/.test(c.mimeType)).map(c => `data:${c.mimeType};base64,${c.data}`) };
}
function idTache(r) {
  const o = r.payload, t = [o?.results, o?.jobs, o?.items].find(Array.isArray)?.[0], v = t?.job_id || t?.id || o?.job_id || o?.id;
  if (estId(v)) return v;
  const m = textes(r).match(new RegExp(`^\\s*-\\s*(${ID.source})`, 'im')) || textes(r).match(new RegExp(`job[^\\n]{0,40}?(${ID.source})`, 'i'));
  return m?.[1] || null;
}

/* ---------- Ce qu'on garde ---------- */
let file = Promise.resolve(); // une écriture à la fois
const garder = () => file = file.then(async () => { if (!p || !db) return; const { id, ...d } = p; try { await db.collection('planches').doc(id).set(JSON.parse(JSON.stringify(d))); } catch (e) { console.warn(e); souci = 'Je n’arrive pas à enregistrer la planche. Ne ferme pas cette page.'; } });
const memoire = () => mems.find(m => m.id === p?.memoire) || mems[0];
const refs = m => { const i = (m.refs || []).filter(r => estId(r?.mediaId) && r.type !== 'video'), t = mot => i.find(r => String(r.label).includes(mot)); return [...new Set([t('corps'), t('visage'), ...i])].filter(Boolean).slice(0, 2).map(r => ({ role: 'image_references', value: r.mediaId })); };

/* ---------- Les consignes ---------- */
const corrige = () => p.corriger?.trim() ? `\nRequested correction: ${p.corriger.trim()}` : '';
const photo = i => ({ model: 'seedream_5_5', resolution: '2k', aspect_ratio: 'auto', use_case: 'edit', count: 1,
  medias: [{ role: 'image_references', value: p.images[i] }, ...refs(memoire())],
  prompt: `Edit image 1, a real phone video still. Keep the place, light, camera angle, framing, pose, hand gestures, expression and any on-screen text, and the same clothes with their exact color, fit and neckline, never more revealing. Replace the person with the adult from the other reference images: face, hair, skin and body exactly as in those references. Take nothing from the original person's body: no glasses, piercing, tattoo or jewelry of theirs. Do not widen the framing. Realistic skin texture, photorealistic, unedited look.${corrige()}\nPhysical description to respect: ${memoire().fiche || ''}`.slice(0, 3900) });
const film = () => ({ model: 'hf_mult_motion_control_flash', resolution: '720p', count: 1,
  medias: [...p.photos.map(f => ({ role: 'image_references', value: f.tache })), ...refs(memoire()), { role: 'video_references', value: p.video }],
  prompt: `Recast the person in the video with the adult from the reference images. Keep exactly the same place, light, camera, movements, gestures, objects, timing and clothes as in the video, never more revealing. Face, hair, skin, tattoos and full body shape come from the reference images and stay stable from start to end. Nothing from the original person: no glasses, piercing, tattoo or jewelry of theirs. Photorealistic phone video.${corrige()}\nPhysical description to respect: ${memoire().fiche || ''}`.slice(0, 3900) });
async function chiffrer(quoi, outil, params) {
  const cle = quoi + p.id; if (prix[cle] !== undefined) return; prix[cle] = null;
  const r = await hf(outil, { params, context: contexte }).catch(() => null), c = r?.payload?.cost?.credits;
  if (typeof c === 'number') prix[cle] = c; else delete prix[cle];
  dessiner();
}

/* ---------- 1. La vidéo ---------- */
async function faire(quoi, f) {
  if (occupe) return; occupe = quoi; souci = ''; dessiner();
  try { await f(); } catch (e) { console.warn(e); souci = dit(e); }
  occupe = ''; dessiner();
}
const etape = t => { occupe = t; const o = racine?.querySelector('.pl-occupe'); if (o) o.textContent = t; else dessiner(); };
const nouvelle = nom => ({ id: crypto.randomUUID(), nom: String(nom).slice(0, 80), memoire: memoire()?.id, creeLe: new Date().toISOString(), photos: [{}, {}, {}], corriger: '' });
const b64 = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => ko({ message: 'Je n’arrive pas à lire ce fichier.' }); r.readAsDataURL(b); });
// Prépare trois images dans l'atelier Higgsfield. `source` = commandes qui déposent la vidéo dans v.
async function decouper(n, dossier, source, aEnvoyer) {
  const type = aEnvoyer === 'mov' ? 'video/quicktime' : 'video/mp4';
  const u = (await hf('media_upload', { files: [...OU.map((_, i) => ({ filename: `planche-${i + 1}.jpg`, content_type: 'image/jpeg' })), ...(aEnvoyer ? [{ filename: 'inspiration.' + aEnvoyer, content_type: type }] : [])] })).payload?.uploads;
  if (!Array.isArray(u) || u.length < 3 || !u.every(x => urlSure(x.upload_url) && estId(x.media_id))) throw { message: 'Higgsfield n’a pas ouvert l’envoi des images.' };
  const poser = (f, x, t) => `curl -sf -X PUT -H 'Content-Type: ${t}' --upload-file ${f} '${x.upload_url}'`;
  const r = await labo(['set -e', `mkdir -p ${dossier}`, `cd ${dossier}`, source,
    'D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 v)', 'echo "DUREE=$D"',
    ...QUAND.map((q, i) => `ffmpeg -v error -y -ss $(awk "BEGIN{d=$D; if(d>15)d=15; print d*${q}}") -i v -frames:v 1 -vf "scale='min(1440,iw)':-2" -q:v 2 f${i}.jpg`),
    ...OU.map((_, i) => poser(`f${i}.jpg`, u[i], 'image/jpeg')), ...(aEnvoyer ? [poser('v', u[3], type)] : []), 'cd ..', `rm -rf ${dossier}`].join('\n'));
  await hf('media_confirm', { type: 'image', media_ids: u.slice(0, 3).map(x => x.media_id) });
  if (aEnvoyer) { await hf('media_confirm', { type: 'video', media_id: u[3].media_id }); n.video = u[3].media_id; }
  n.images = u.slice(0, 3).map(x => x.media_id); n.urls = u.slice(0, 3).map(x => x.url).filter(urlSure);
  n.duree = Math.round(+(r.dit.match(/DUREE=([\d.]+)/)?.[1] || 0));
  p = n; vues = {}; liste = [n, ...liste]; await garder(); await montrer();
}
const recevoir = f => faire('J’ouvre ta vidéo…', async () => {
  if (!f) return;
  if (!mems.length) throw { message: 'Il me manque une mémoire corporelle.' };
  if (f.size > MAX) throw { message: `Cette vidéo pèse ${Math.round(f.size / 1e6)} Mo et je prends 40 Mo au maximum. Raccourcis-la à 15 secondes, ou envoie-la à Claude dans une discussion : elle apparaîtra ensuite dans « Déjà sur Higgsfield ».` };
  const n = nouvelle(f.name), d = '/home/user/marina-' + n.id, nb = Math.ceil(f.size / BOUT); let fait = 0, suite = 0;
  await labo(`mkdir -p ${d}`);
  const porteur = async () => { while (suite < nb) { const i = suite++, b = await b64(f.slice(i * BOUT, (i + 1) * BOUT)); await labo(`cd ${d} && printf %s '${b}' | base64 -d > p${String(i).padStart(4, '0')}`, null, 60); etape(`J’envoie ta vidéo sur ton compte Higgsfield : ${Math.round(++fait / nb * 100)} %`); } };
  await Promise.all([porteur(), porteur(), porteur()]);
  etape('Je choisis trois moments de la vidéo…');
  await decouper(n, d, `cat p???? > v\nrm p????\n[ "$(stat -c %s v)" = ${f.size} ]`, /\.mov$/i.test(f.name) ? 'mov' : 'mp4');
});
const reprendre = v => faire('Je choisis trois moments de la vidéo…', async () => {
  if (!mems.length) throw { message: 'Il me manque une mémoire corporelle.' };
  const n = nouvelle(v.nom); n.video = v.id; await decouper(n, '/home/user/marina-' + n.id, `curl -sf -o v '${v.url}'`);
});
const voirEnvois = () => faire('Je regarde tes vidéos Higgsfield…', async () => {
  const r = await hf('show_medias', { type: 'video', size: 12 }), o = r.payload?.items;
  const brut = Array.isArray(o) ? o.map(x => ({ id: x.id, url: x.url, nom: x.filename || 'Vidéo', t: x.created_at }))
    : [...textes(r).matchAll(new RegExp(`^\\s*(${ID.source}),video,"([^"]+)",([\\d.]+),(.*)$`, 'gim'))].map(m => ({ id: m[1], url: m[2], t: +m[3], nom: m[4].replace(/^"|"$/g, '') }));
  envois = brut.filter(x => estId(x.id) && urlSure(x.url));
});

/* ---------- Montrer les images (le navigateur ne peut pas les charger directement) ---------- */
async function montrer() {
  if (!p?.urls?.length) return;
  const moi = p.id, cle = JSON.stringify([p.urls, p.photos.map(f => f.url)]); if (vues.cle === cle) return;
  const d = '/home/user/vue-' + moi, prets = p.photos.map((f, i) => urlSure(f.url) ? i : -1).filter(i => i >= 0);
  const r = await labo(['set -e', `mkdir -p ${d}`, `cd ${d}`, ...p.urls.map((u, i) => `curl -sf -o s${i} '${u}'`),
    'convert s0 s1 s2 -resize x300 +append -quality 80 source.jpg', ...prets.flatMap(i => [`curl -sf -o g${i} '${p.photos[i].url}'`, `convert g${i} -resize 640x960 -quality 78 -define jpeg:extent=125kb photo${i}.jpg`])].join('\n'),
    [`${d}/source.jpg`, ...prets.map(i => `${d}/photo${i}.jpg`)]);
  if (p?.id !== moi) return;
  vues = { cle, source: r.images[0], photos: [] }; prets.forEach((i, k) => vues.photos[i] = r.images[k + 1]); dessiner();
}

/* ---------- 2. Les trois photos, 3. la vidéo ---------- */
async function lancer(cible, outil, params) { // une génération payante : un clic, un seul envoi
  if (['envoi', 'encours'].includes(cible.etat)) return;
  cible.etat = 'envoi'; cible.ok = false; delete cible.url; delete cible.tache; cible.souci = ''; await garder(); dessiner();
  try {
    const r = await hf(outil, { params: { ...params, use_unlim: false }, context: contexte }, false), t = idTache(r);
    if (t) { cible.tache = t; cible.etat = 'encours'; } else { cible.etat = 'erreur'; cible.souci = 'Pas de suivi reçu. Vérifie dans Higgsfield avant de relancer.'; }
  } catch (e) { cible.etat = 'erreur'; cible.souci = /tool_error|rate_limited|not_in_manifest|required|blocked|connected|reauth/.test(e?.code) ? dit(e) : 'Pas de réponse claire de Higgsfield. Regarde là-bas si c’est parti avant de relancer.'; }
  await garder(); dessiner();
}
const creer = l => faire('', async () => { await Promise.all(l.map(i => lancer(p.photos[i], 'generate_image', photo(i)))); suivre(); });
const filmer = () => faire('', async () => { if (fige() || !p.photos.every(f => f.ok)) return; p.film = {}; await lancer(p.film, 'generate_video', film()); suivre(); });
async function suivre() {
  const moi = ++suivi, q = p;
  while (moi === suivi && p === q) {
    const c = [...q.photos, q.film].filter(x => x?.etat === 'encours'); if (!c.length) break;
    let r; try { r = await hf('jobs_wait', { jobs: c.map((x, index) => ({ index, job_id: x.tache })), timeout_seconds: 15 }); }
    catch (e) { souci = dit(e); dessiner(); await pause(20000); continue; }
    let change = false;
    for (const j of r.payload?.jobs || []) {
      const x = c.find(x => x.tache === j.job_id); if (!x) continue;
      if (j.status === 'completed' && urlSure(j.result_url)) { x.etat = 'pret'; x.url = j.result_url; change = true; }
      else if (/fail|nsfw|ip_detected|cancel/.test(j.status)) { x.etat = 'erreur'; x.souci = /nsfw/.test(j.status) ? 'Bloqué par le filtre de contenu de Higgsfield.' : `Higgsfield n’a pas réussi.${typeof j.error === 'string' ? ' ' + j.error.slice(0, 160) : ''}`; change = true; }
    }
    if (change) { souci = ''; await garder(); dessiner(); montrer().catch(e => { souci = 'Les photos sont prêtes, mais je n’arrive pas à les afficher ici. Ouvre-les en grand.'; console.warn(e); dessiner(); }); }
    await pause(q.film?.etat === 'encours' ? 8000 : 1500);
  }
}
function ouvrir(x) {
  p = x; vues = {}; souci = ''; for (const c of [...p.photos, p.film]) if (c?.etat === 'envoi') { c.etat = 'erreur'; c.souci = 'L’envoi a été coupé. Vérifie dans Higgsfield avant de relancer.'; }
  dessiner(); montrer().catch(e => { souci = dit(e); dessiner(); }); suivre();
}

/* ---------- L'écran ---------- */
function lien(u, t) { const a = el('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; }
function volet(f, i) {
  const c = el('figure', 'volet' + (f.ok ? ' ok' : '')), cadre = el('div', 'cadre');
  if (vues.photos?.[i] && f.etat === 'pret') { const m = el('img'); m.src = vues.photos[i]; m.alt = `Photo ${i + 1}, ${OU[i].toLowerCase()} de la vidéo`; cadre.append(m); }
  else cadre.append(el('span', '', f.etat === 'erreur' ? f.souci : f.etat === 'pret' ? 'Photo prête, affichage…' : f.etat ? 'Photo en cours…' : 'À créer'));
  c.append(cadre, el('figcaption', '', OU[i]));
  if (f.etat === 'pret') { const a = el('div', 'actions'), o = bouton(f.ok ? 'Validée' : 'Valider', () => { f.ok = !f.ok; garder(); dessiner(); }, 'valider'); o.setAttribute('aria-pressed', !!f.ok); o.disabled = !vues.photos?.[i] && !f.ok; a.append(o); if (!fige()) a.append(bouton('Refaire', () => creer([i]))); a.append(lien(f.url, 'Voir en grand')); c.append(a); if (fige()) o.disabled = true; }
  else if (f.etat === 'erreur' && !fige()) c.append(bouton('Relancer', () => creer([i])));
  return c;
}
const fige = () => ['envoi', 'encours'].includes(p?.film?.etat);
function dessiner() {
  if (!racine) return;
  const foyer = document.activeElement?.id === 'pl-corriger' && document.activeElement, r = el('div', 'planche');
  if (mcp === undefined) r.append(el('p', '', 'J’ouvre mon atelier…'));
  else if (!mcp || !db) r.append(el('h3', '', 'La planche en trois volets'), el('p', '', 'Mon atelier marche sur claude.ai, connecté à ton compte et à Higgsfield.'));
  else {
    if (occupe) { const o = el('p', 'pl-occupe', occupe); o.setAttribute('role', 'status'); r.append(o); }
    if (souci) { const s = el('p', 'pl-souci', souci); s.setAttribute('role', 'alert'); r.append(s); }
    if (!p) accueil(r); else planche(r);
  }
  racine.replaceChildren(r);
  r.querySelectorAll('button').forEach(b => { if (occupe) b.disabled = true; });
  if (foyer) { const n = r.querySelector('#pl-corriger'); if (n) { n.focus(); n.setSelectionRange(foyer.selectionStart, foyer.selectionEnd); } }
}
function accueil(r) {
  r.append(el('h3', '', 'Donne-moi une vidéo'), el('p', '', 'Je remplace la personne par toi sur trois photos. Tu les valides, puis je lance la vidéo en 720p.'));
  if (!mems.length) { r.append(el('p', 'pl-souci', 'Je n’ai pas encore de mémoire corporelle. Demande à Claude de m’en donner une.')); return; }
  if (mems.length > 1) { const s = el('select'); s.id = 'pl-memoire'; s.setAttribute('aria-label', 'Mémoire corporelle'); for (const m of mems) { const o = el('option', '', m.nom); o.value = m.id; s.append(o); } s.onchange = () => { mems = [mems.find(m => m.id === s.value), ...mems.filter(m => m.id !== s.value)]; }; r.append(s); }
  else r.append(el('p', 'pl-mem', `Mémoire utilisée : ${mems[0].nom}`));
  const f = el('input'); f.type = 'file'; f.accept = 'video/mp4,video/quicktime,.mp4,.mov,.m4v'; f.hidden = true; f.id = 'pl-fichier'; f.onchange = () => recevoir(f.files[0]);
  const a = el('div', 'actions'); a.append(bouton('Choisir une vidéo', () => f.click(), 'fort'), bouton('Déjà sur Higgsfield', voirEnvois)); r.append(f, a);
  r.append(el('p', 'petit', 'Jusqu’à 15 secondes sont utilisées, 40 Mo au maximum. L’envoi est gratuit. Seulement toi, ou une personne adulte qui a donné son accord.'));
  if (envois) { r.append(el('h4', '', envois.length ? 'Tes dernières vidéos' : 'Aucune vidéo trouvée sur Higgsfield')); const l = el('div', 'rangs'); for (const v of envois) { const d = new Date(v.t * 1000); l.append(bouton(`${v.nom}${isNaN(d) ? '' : ' · ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`, () => reprendre(v))); } r.append(l); }
  if (liste.length) { r.append(el('h4', '', 'Tes planches')); const l = el('div', 'rangs'); for (const x of liste.slice(0, 12)) l.append(bouton(`${x.nom} · ${etatDe(x)}`, () => ouvrir(x))); r.append(l); }
}
const etatDe = x => x.film?.etat === 'pret' ? 'vidéo prête' : x.film?.etat === 'encours' ? 'vidéo en cours' : x.film?.etat === 'erreur' ? 'vidéo à relancer' : x.photos.every(f => f.ok) ? 'prête à lancer' : x.photos.some(f => f.tache) ? 'photos à valider' : 'photos à créer';
function planche(r) {
  const t = el('div', 'pl-tete'); t.append(el('h3', '', p.nom), bouton('Autre vidéo', () => { p = null; suivi++; souci = ''; dessiner(); })); r.append(t);
  if (!memoire()) { r.append(el('p', 'pl-souci', 'La mémoire de cette planche n’existe plus.')); return; }
  if (p.duree > 15) r.append(el('p', 'petit', `Ta vidéo dure ${p.duree} s : Higgsfield n’utilise que les 15 premières secondes.`));
  if (vues.source) { const m = el('img', 'source'); m.src = vues.source; m.alt = 'Les trois moments de la vidéo d’origine'; r.append(m, el('p', 'petit', 'La vidéo d’origine, à ces trois moments')); }
  const v = el('div', 'volets'); p.photos.forEach((f, i) => v.append(volet(f, i))); r.append(v);
  const vierge = p.photos.every(f => !f.etat), toutes = p.photos.every(f => f.ok), k = prix['photo' + p.id], kf = prix['film' + p.id];
  if (!fige()) {
    const l = el('label', '', 'À corriger (facultatif)'), c = el('textarea'); c.id = 'pl-corriger'; c.rows = 2; c.maxLength = 400; c.value = p.corriger || ''; c.placeholder = 'Exemple : garder le collier, cheveux plus longs';
    c.oninput = () => { p.corriger = c.value; }; c.onchange = garder; l.append(c); r.append(l);
  }
  const a = el('div', 'actions'); r.append(a);
  if (vierge) { a.append(bouton(`Créer les trois photos · ${prixFr(k == null ? null : k * 3)}`, () => creer([0, 1, 2]), 'fort')); chiffrer('photo', 'estimate_image_cost', photo(0)); }
  else if (!p.film || p.film.etat === 'erreur') {
    if (p.film?.souci) r.insertBefore(el('p', 'pl-souci', p.film.souci), a);
    const b = bouton(toutes ? `Lancer la vidéo en 720p · ${prixFr(kf)}` : `Valide les trois photos (${p.photos.filter(f => f.ok).length} sur 3)`, filmer, 'fort'); b.disabled = !toutes || kf == null; a.append(b);
    if (toutes) chiffrer('film', 'estimate_video_cost', film());
    if (k != null) r.append(el('p', 'petit', `Refaire une photo coûte ${prixFr(k)}.`)); else chiffrer('photo', 'estimate_image_cost', photo(0));
  } else if (p.film.etat === 'pret') { const f = lien(p.film.url, 'Ouvrir la vidéo 720p'); f.className = 'fort'; a.append(f); if (toutes) { a.append(bouton(`Refaire la vidéo · ${prixFr(kf)}`, filmer)); chiffrer('film', 'estimate_video_cost', film()); } r.append(el('p', 'petit', 'Ta vidéo est prête. Elle est aussi dans ton compte Higgsfield. Pour la passer en 1080p, donne-la à Zéphyr.')); }
  else { const s = el('p', 'pl-occupe', 'Ta vidéo se prépare en 720p, compte quelques minutes. Tu peux fermer la page : je la retrouverai.'); s.setAttribute('role', 'status'); r.insertBefore(s, a); }
}
async function demarrer() {
  [mcp, db] = await Promise.all([use('mcp'), use('db')]);
  if (db) try {
    const [m, l] = await Promise.all([db.collection('memoires').get(), db.collection('planches').orderBy('creeLe', 'desc').limit(12).get()]);
    mems = m.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.statut === 'prete' && refs(x).length);
    liste = l.docs.map(d => ({ ...JSON.parse(JSON.stringify(d.data())), id: d.id })).filter(x => Array.isArray(x.photos) && x.photos.length === 3 && Array.isArray(x.images));
  } catch (e) { console.warn(e); souci = 'Je n’arrive pas à lire mes mémoires. Recharge la page.'; }
  dessiner();
}
let pret;
return {
  ouvrir: e => { racine = e; dessiner(); return pret ||= demarrer(); },
  recevoir: async f => { await pret; if (!mcp || !db || occupe) return; if (p) { p = null; suivi++; } recevoir(f); },
  etat: () => !mcp || !db ? 'atelier non connecté' : occupe || (p ? `planche « ${p.nom} » : ${etatDe(p)}, ${p.photos.filter(f => f.ok).length} photo(s) validée(s) sur 3` : 'aucune planche ouverte') + (souci ? `. Problème affiché : ${souci}` : ''),
};
})();
