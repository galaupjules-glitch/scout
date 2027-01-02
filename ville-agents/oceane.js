// Les variantes d'Océane : elle fabrique les versions avec le moteur de Vexa (dossier vexa/), dans la page,
// puis les range une par une dans le dossier Drive choisi. Gratuit : aucun crédit.
const Variantes = (() => {
const GD = 'Google Drive', DOSSIER = 'application/vnd.google-apps.folder', TOTAL = 100;
const { hf, dit, image, urlSure, nu, lien, rapatrier, telecharger } = Planche.partage;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const bouton = (x, f, c) => { const b = el('button', c, x); b.type = 'button'; b.onclick = f; return b; };
const pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const MODES = { leger: 'Léger (recommandé)', medium: 'Médium', agressif: 'Agressif' };
const PAYS = { us: 'États-Unis', uk: 'Royaume-Uni', au: 'Australie', ca: 'Canada', aucune: 'Aucune (ne pas toucher)' };
const media = n => /\.(mp4|mov|m4v|webm|mkv|ts|mts|jpe?g|png|webp|heic|heif)$/i.test(n);
let racine, choix = [], commandes = [], nav = null, souci = '', travaille = false, moteur, demande = 0;
const connus = new Map(); // tout ce qu'un agent peut désigner par son identifiant
let regl = { nombre: 1, mode: 'leger', pays: 'us', miroir: false, discrets: true, coralie: false, jour: null }, dossier = null;
try { const s = JSON.parse(localStorage.getItem('baie-soleil.variantes')) || {}; regl = reglages(s.regl); if (nu(s.dossier?.id)) dossier = { id: s.dossier.id, nom: String(s.dossier.nom) }; } catch { /* première visite */ }
function reglages(r = {}) {
  r ||= {}; return { nombre: Math.min(30, Math.max(1, Math.round(+r.nombre) || 1)), mode: r.mode in MODES ? r.mode : 'leger', pays: r.pays in PAYS ? r.pays : 'us', miroir: r.miroir === true, discrets: r.discrets !== false, coralie: r.coralie === true || Publication.estJour(r.jour), jour: Publication.estJour(r.jour) ? r.jour : null };
}
const retenir = () => { try { localStorage.setItem('baie-soleil.variantes', JSON.stringify({ regl, dossier })); } catch { /* stockage indisponible */ } };
// le moteur est chargé à la première commande
const charger = () => moteur ||= Promise.all([import('./vexa/moteur.js'), import('./vexa/profil.js'), import('./vexa/drive.js')]).then(([m, p, d]) => ({ ...m, tirer: p.tirer, Drive: d }))
  .catch(e => { moteur = null; console.warn(e); throw { message: 'Le moteur de Vexa n’est pas disponible ici. Ouvre Baie-Soleil sur claude.ai.' }; });
const cible = () => Planche.partage.dossier() || dossier;
async function choisirDossier(d) {
  dossier = { id: d.id, nom: d.nom }; nav = null; souci = ''; retenir(); dessiner();
  await Planche.partage.retenirDossier(dossier).catch(e => console.warn(e));
  for (const c of commandes) if (c.etat === 'dossier') c.etat = 'attente';
  dessiner(); traiter();
}

/* ---------- Trouver les vidéos ---------- */
const source = x => { connus.set(x.id, x); return x; };
const ajouter = l => { for (const x of l) if (!choix.some(y => y.id === x.id)) choix.push(source(x)); souci = ''; dessiner(); };
const deFichier = f => source({ id: 'fichier-' + Math.random().toString(36).slice(2, 8), nom: f.name, mo: f.size / 1e6, fichier: f });
const finies = () => Planche.partage.finies().map(x => source({ id: x.id, nom: x.nom + ' (finie par Zéphyr)', url: x.film.hd }));
async function lister(query) {
  let l = [], pageToken;
  for (let i = 0; i < 10; i++) {
    const o = (await hf('search_files', { query, excludeContentSnippets: true, pageSize: 50, ...(pageToken && { pageToken }) }, true, GD)).payload;
    l.push(...(o?.files || [])); pageToken = o?.nextPageToken; if (!pageToken || !o.files?.length) break;
  }
  l = l.filter((x, i) => nu(x?.id) && l.findIndex(y => y.id === x.id) === i);
  return { dossiers: l.filter(x => x.mimeType === DOSSIER).map(x => ({ id: x.id, nom: String(x.title || '').trim(), ajout: x.capabilities?.canAddChildren !== false })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { numeric: true })),
    medias: l.filter(x => /^(video|image)\//.test(x.mimeType)).map(x => source({ id: x.id, nom: String(x.title || 'Sans nom'), mo: +x.fileSize / 1e6 || 0, drive: true })) };
}
async function parcourir(pour, chemin = [{ id: 'root', nom: 'Mon Drive' }]) {
  const n = ++demande; nav = { pour, chemin, etat: 'J’ouvre ton Drive…' }; dessiner();
  try { await Planche.veiller(); const r = await lister(`parentId = '${chemin.at(-1).id}'`); if (n === demande && nav) nav = { pour, chemin, ...r }; }
  catch (e) { if (n === demande && nav) nav.etat = dit({ ...e, message: e?.message, code: e?.code, server: GD }); console.warn(e); }
  dessiner();
}

/* ---------- Le travail ---------- */
// l : vidéos ou photos ; r : réglages à changer, ou seulement le nombre
function commander(l, r, de = 'toi') {
  const q = reglages({ ...regl, ...(typeof r === 'number' ? { nombre: r } : r) });
  if (!l.length) throw Error('aucune vidéo choisie');
  if (l.length * q.nombre > TOTAL) throw Error(`${l.length * q.nombre} variantes d’un coup, c’est trop : ${TOTAL} au maximum`);
  if (q.coralie && l.some(x => /\.(jpe?g|png|webp|heic|heif)$/i.test(x.nom))) throw Error('Coralie publie des vidéos, pas des photos');
  if (q.coralie) q.jour ||= Publication.prochaine();
  const c = { id: crypto.randomUUID(), faits: [], l, r: q, de, k: 0, total: l.length * q.nombre, etat: 'attente', etape: '', part: 0, pris: new Set() };
  commandes.unshift(c); dessiner(); traiter(); return c;
}
const nomme = l => l.length === 1 ? `« ${l[0].nom} »` : pl(l.length, 'vidéo');
const etatDe = c => c.etat === 'finie' ? `${pl(c.total, 'variante')} dans « ${c.cible.nom} »` : c.etat === 'attente' ? 'en attente' : c.etat === 'dossier' ? 'choisis le dossier d’arrivée chez Océane' : `${c.k} sur ${c.total} rangée${c.k > 1 ? 's' : ''}${c.etat === 'cours' ? (c.etape ? ` · ${c.etape}` : '') : `, arrêtée${c.souci ? ` : ${c.souci}` : ''}`}`;
async function ouvrir(s, dire) {
  if (s.fichier) return s.fichier;
  const type = media(s.nom) && /\.(jpe?g|png|webp|heic|heif)$/i.test(s.nom) ? 'image/jpeg' : 'video/mp4';
  const b = s.url ? await rapatrier(s.url, x => dire(`je récupère la vidéo, ${x} %`)) : image(`data:${type};base64,` + await telecharger(s.id));
  return new File([b], s.nom.replace(/ \(finie par Zéphyr\)$/, '') + (media(s.nom) ? '' : '.mp4'), { type });
}
async function traiter() {
  if (travaille) return; travaille = true;
  for (let c; (c = commandes.findLast(x => x.etat === 'attente'));) {
    c.stop = new AbortController();
    const dire = (t, part = 0) => { c.etape = t; c.part = part; avancer(c); }, fini = () => { if (c.stop.signal.aborted) throw { arret: true }; };
    try {
      await Planche.veiller(); c.cible = cible();
      if (!Planche.partage.connecte()) throw { message: 'Je range les variantes dans ton Drive : ouvre Baie-Soleil sur claude.ai, connecté à ton compte.' };
      if (!c.cible) { c.etat = 'dossier'; dessiner(); continue; }
      c.etat = 'cours'; dire('je prépare'); dessiner();
      const M = await charger(); let info, i = -1;
      if (c.r.jour) { // pour Coralie : un dossier par jour, réutilisé s'il existe déjà
        dire('je prépare le dossier du jour'); const nom = Publication.nomDossier(c.r.jour);
        try { c.jourDossier ||= (await M.Drive.dossiers(c.cible.id)).find(d => d.nom.trim().toLowerCase() === nom.toLowerCase()) || await M.Drive.creerDossier(nom, c.cible.id); } catch (e) { throw { message: M.Drive.expliquer(e), detail: e }; }
        c.cible = { id: c.jourDossier.id, nom: c.jourDossier.nom };
      }
      while (c.k < c.total) {
        fini();
        const s = c.l[Math.floor(c.k / c.r.nombre)], no = c.k % c.r.nombre + 1;
        if (!c.reste) {
          if (i !== Math.floor(c.k / c.r.nombre)) {
            i = Math.floor(c.k / c.r.nombre); dire('j’ouvre la vidéo');
            const f = await ouvrir(s, dire);
            info = await M.analyser(f).catch(e => { throw { message: `« ${s.nom} » : ${e?.message || 'fichier illisible'}.` }; });
          }
          fini();
          const p = M.tirer(info, c.r), base = c.r.discrets ? p.exportOptions.metaFields.title.replace(/^.../, info.photo ? 'IMG' : 'VID') : `${info.nom}_v${no}`, ext = info.photo ? '.jpg' : '.mp4';
          let nom = base + ext; for (let n = 2; c.pris.has(nom); n++) nom = `${base}_${n}${ext}`; c.pris.add(nom);
          dire(`variante ${c.k + 1}`);
          const r = await (info.photo ? M.exporterPhoto : M.exporterVideo)(info, p, { signal: c.stop.signal, progres: x => dire(`variante ${c.k + 1}, ${Math.round(x * 100)} %`, x * .9) });
          fini(); if (r.blob.size > M.Drive.MAX) throw { message: `Les variantes de « ${s.nom} » dépassent 22 Mo, la limite vers le Drive. Passe par l’onglet Vexa pour les télécharger.` };
          c.reste = { nom, blob: r.blob, essai: false };
        }
        dire(`je range la variante ${c.k + 1}`, .95);
        const essai = c.reste.essai; c.reste.essai = true; // un envoi interrompu est d'abord recherché dans le Drive, jamais doublé
        try { const f = await M.Drive.envoyer(c.reste.nom, c.reste.blob, c.cible.id, essai); if (f?.id) c.faits.push({ id: f.id, nom: c.reste.nom }); } catch (e) { throw { message: M.Drive.expliquer(e), detail: e }; }
        c.reste = null; c.k++; c.part = 0; dessiner();
      }
      c.etat = 'finie'; if (c.r.jour) Publication.arrive(c.r.jour, c.cible, c.faits);
    } catch (e) {
      if (e?.arret || c.stop.signal.aborted) c.souci = ''; else { console.warn(e); c.souci = e instanceof Error || !e?.code ? String(e?.message || 'une erreur est survenue').slice(0, 260) : dit(e); }
      c.etat = 'arretee'; if (c.souci && !e?.detail && !e?.code && c.cible) Cahier.apprendre('erreur', c.souci, 'Océane');
    }
    dessiner();
  }
  travaille = false;
}
const reprendre = c => { c.etat = 'attente'; c.souci = ''; dessiner(); traiter(); };

/* ---------- L'écran ---------- */
const avancer = c => { const j = racine?.querySelector(`[data-c="${c.id}"]`); if (!j) return; j.querySelector('.etat').textContent = etatDe(c); j.querySelector('.jauge div').style.width = (c.k + c.part) / c.total * 100 + '%'; };
function navigateur() {
  const b = el('div', 'mission'), ici = nav.chemin.at(-1), dest = nav.pour === 'dossier'; b.append(el('h4', '', dest ? 'Où ranger les variantes ?' : 'Choisis tes vidéos'), el('p', 'petit', nav.chemin.map(d => d.nom).join(' › ')));
  const l = el('div', 'rangs');
  if (nav.chemin.length > 1) l.append(bouton('Dossier précédent', () => parcourir(nav.pour, nav.chemin.slice(0, -1))));
  if (nav.etat) { const s = el('p', '', nav.etat); s.setAttribute('role', 'status'); l.append(s); }
  for (const d of nav.dossiers || []) l.append(bouton('Dossier : ' + d.nom, () => parcourir(nav.pour, [...nav.chemin, d])));
  if (!dest) for (const m of nav.medias || []) { const x = el('label', 'coche'), i = el('input'); i.type = 'checkbox'; i.checked = choix.some(y => y.id === m.id); i.onchange = () => i.checked ? ajouter([m]) : (choix = choix.filter(y => y.id !== m.id), dessiner()); x.append(i, `${m.nom}${m.mo ? ` · ${Math.round(m.mo)} Mo` : ''}`); l.append(x); }
  if (nav.medias && !nav.dossiers.length && (dest || !nav.medias.length)) l.append(el('p', 'petit', dest ? 'Pas de sous-dossier ici.' : 'Aucune vidéo ici.'));
  const a = el('div', 'actions');
  if (dest && nav.dossiers && ici.ajout !== false) a.append(bouton(`Ranger dans « ${ici.nom} »`, () => choisirDossier(ici), 'fort'));
  if (!dest && nav.medias?.length) a.append(bouton('Tout prendre', () => ajouter(nav.medias)));
  a.append(bouton(dest ? 'Annuler' : 'C’est bon', () => { nav = null; dessiner(); })); b.append(l, a); return b;
}
function dessiner() {
  if (!racine) return; const haut = racine.scrollTop, f = document.activeElement?.id, r = el('div', 'planche'), c = cible();
  r.append(el('h3', '', 'Variantes'), el('p', '', 'Donne-moi tes vidéos et le nombre de versions. Je les fabrique avec Vexa, puis je les range dans ton dossier Drive. Gratuit.'));
  if (souci) { const s = el('p', 'pl-souci', souci); s.setAttribute('role', 'alert'); r.append(s); }
  for (const c of commandes) {
    const m = el('div', 'mission'), j = el('div', 'jauge'), a = el('div', 'actions'); m.dataset.c = c.id; j.append(el('div'));
    m.append(el('b', '', `${pl(c.r.nombre, 'variante')} de ${nomme(c.l)}${c.de === 'toi' ? '' : ` · demandé par ${c.de}`}`), el('p', 'etat', etatDe(c)), j, a);
    if (c.etat === 'cours' || c.etat === 'attente') a.append(bouton('Arrêter', () => { if (c.etat === 'attente') { c.etat = 'arretee'; dessiner(); } else c.stop.abort(); }));
    if (c.etat === 'arretee') a.append(bouton('Reprendre', () => reprendre(c)));
    if (c.etat === 'dossier') a.append(bouton('Choisir le dossier', () => parcourir('dossier'), 'fort'));
    if (c.k && c.cible) { const v = lien(c.cible.id === 'root' ? 'https://drive.google.com/drive/my-drive' : 'https://drive.google.com/drive/folders/' + encodeURIComponent(c.cible.id), 'Ouvrir le dossier'); v.className = 'bord'; a.append(v); }
    r.append(m);
  }
  if (commandes.some(c => c.etat === 'cours')) r.append(el('p', 'petit', 'Garde cette page ouverte et visible jusqu’à la fin.'));
  r.append(el('h4', '', 'Tes vidéos'));
  const l = el('div', 'rangs'); for (const x of choix) { const g = el('div', 'rang'), q = bouton('Retirer', () => { choix = choix.filter(y => y !== x); dessiner(); }); q.setAttribute('aria-label', 'Retirer ' + x.nom); g.append(el('span', '', x.nom), q); l.append(g); } if (choix.length) r.append(l);
  const i = el('input'); i.type = 'file'; i.id = 'va-fichiers'; i.multiple = true; i.hidden = true; i.accept = 'video/*,image/*,.mov,.m4v,.mkv'; i.onchange = () => ajouter([...i.files].map(deFichier));
  const a = el('div', 'actions'); a.append(i, bouton('Choisir des fichiers', () => i.click()), bouton('Mon Drive', () => parcourir('videos')));
  for (const x of finies().slice(0, 4)) if (!choix.some(y => y.id === x.id)) a.append(bouton(x.nom, () => ajouter([x]))); r.append(a);
  if (nav?.pour === 'videos') r.append(navigateur());
  r.append(el('h4', '', 'Variantes par vidéo'));
  const pas = el('div', 'pas'), bouge = d => { regl.nombre = Math.min(30, Math.max(1, regl.nombre + d)); retenir(); dessiner(); }, m = bouton('−', () => bouge(-1)), q = bouton('+', () => bouge(1)); m.id = 'va-moins'; q.id = 'va-plus'; m.setAttribute('aria-label', 'Moins'); q.setAttribute('aria-label', 'Plus'); m.disabled = regl.nombre <= 1; q.disabled = regl.nombre >= 30; pas.append(m, el('output', '', regl.nombre), q); r.append(pas);
  const g = el('div', 'regl'), menu = (t, cle, o) => { const x = el('label', '', t), s = el('select'); s.id = 'va-' + cle; for (const [v, n] of Object.entries(o)) { const e = el('option', '', n); e.value = v; s.append(e); } s.value = regl[cle]; s.onchange = () => { regl[cle] = s.value; retenir(); }; x.append(s); return x; };
  const coche = (t, cle) => { const x = el('label', 'coche'), b = el('input'); b.type = 'checkbox'; b.id = 'va-' + cle; b.checked = regl[cle]; b.onchange = () => { regl[cle] = b.checked; retenir(); }; x.append(b, t); return x; };
  g.append(menu('Mode', 'mode', MODES), menu('Métadonnées (pays)', 'pays', PAYS), coche('Noms de fichiers discrets', 'discrets'), coche('Inverser (miroir)', 'miroir'), coche('Pour Coralie : dossier de la prochaine nuit', 'coralie')); r.append(g);
  r.append(el('h4', '', 'Dossier d’arrivée')); const z = el('div', 'actions'); z.append(el('span', '', c ? `« ${c.nom} »` : 'Pas encore choisi'), bouton(c ? 'Changer' : 'Choisir le dossier', () => parcourir('dossier'))); r.append(z);
  if (nav?.pour === 'dossier') r.append(navigateur());
  const n = choix.length * regl.nombre, go = bouton(n ? `Faire ${pl(n, 'variante')}` : 'Choisis d’abord une vidéo', () => { try { commander(choix, null); choix = []; souci = ''; dessiner(); racine.scrollTop = 0; } catch (e) { souci = e.message[0].toUpperCase() + e.message.slice(1) + '.'; dessiner(); } }, 'fort'); go.disabled = !n; r.append(go);
  racine.replaceChildren(r); commandes.forEach(avancer); racine.scrollTop = haut; if (f?.startsWith('va-')) document.getElementById(f)?.focus();
}

/* ---------- Ce que les agents peuvent faire en discutant ---------- */
const objet = (properties, required = []) => ({ type: 'object', properties, required });
const trouver = id => { const x = connus.get(String(id)); if (!x) throw Error(`« ${id} » n’est pas dans la page : regarde d’abord le Drive ou les vidéos disponibles, ou demande à la personne de la redonner`); return x; };
const voir = [{ name: 'voir_videos', description: 'Liste les vidéos déjà dans la page : celles que la personne vient de donner et celles finies par Zéphyr. Rend les identifiants.', inputSchema: objet({}),
  execute: () => { finies(); const l = [...connus.values()].filter(x => x.fichier || x.url).map(x => ({ id: x.id, nom: x.nom })); return l.length ? l : 'aucune'; } },
{ name: 'lister_drive', description: 'Regarde dans le Google Drive de la personne : un dossier (son nom ou son identifiant, « racine » pour Mon Drive) ou une recherche de vidéos par nom. Rend les sous-dossiers et les vidéos ou photos avec leurs identifiants.', inputSchema: objet({ dossier: { type: 'string' }, recherche: { type: 'string' } }),
  execute: async i => {
    await Planche.veiller(); if (!Planche.partage.connecte()) throw Error('Drive non connecté');
    const ok = t => String(t).trim().slice(0, 80).replace(/[\\']/g, '\\$&');
    try {
      if (i.recherche) { const r = await lister(`title contains '${ok(i.recherche)}' and (mimeType contains 'video/' or mimeType contains 'image/')`); return r.medias.slice(0, 60).map(x => ({ id: x.id, nom: x.nom, mo: Math.round(x.mo) })); }
      let id = /^(racine|root|mon drive)?$/i.test(String(i.dossier || '').trim()) ? 'root' : String(i.dossier).trim();
      if (id !== 'root' && !/^[\w-]{25,}$/.test(id)) { const d = (await lister(`mimeType = '${DOSSIER}' and title contains '${ok(id)}'`)).dossiers; if (d.length !== 1) return d.length ? { plusieurs_dossiers: d.slice(0, 20).map(({ id, nom }) => ({ id, nom })) } : 'aucun dossier de ce nom'; id = d[0].id; }
      const r = await lister(`parentId = '${id}'`); return { dossiers: r.dossiers.map(({ id, nom }) => ({ id, nom })), videos: r.medias.slice(0, 100).map(x => ({ id: x.id, nom: x.nom, mo: Math.round(x.mo) })) };
    } catch (e) { throw Error(dit(e)); }
  } }];
const destination = { name: 'choisir_destination', description: 'Retient le dossier Drive où ranger toutes les variantes, seulement si la personne l’a nommé. Donne l’identifiant et le nom rendus par lister_drive.', inputSchema: objet({ id: { type: 'string' }, nom: { type: 'string' } }, ['id', 'nom']),
  execute: async i => { if (!nu(String(i.id))) throw Error('dossier inconnu'); await choisirDossier({ id: String(i.id), nom: String(i.nom).slice(0, 80) }); return `Les variantes iront dans « ${i.nom} ».`; } };
const schema = objet({ videos: { type: 'array', items: { type: 'string' }, description: 'identifiants' }, nombre: { type: 'integer', minimum: 1, maximum: 30, description: 'variantes par vidéo' }, mode: { type: 'string', enum: Object.keys(MODES) }, pays: { type: 'string', enum: Object.keys(PAYS) }, miroir: { type: 'boolean' }, pour_coralie: { type: 'string', description: 'à donner si les variantes sont à publier : date du soir AAAA-MM-JJ, ou « prochaine ». Elles vont dans le dossier de ce jour et Coralie prépare sa planche' } }, ['videos', 'nombre']);
const faire = (i, de) => { const { videos, nombre, mode, pays, miroir, pour_coralie: pc } = i, jour = pc ? /^proch/i.test(pc) ? Publication.prochaine() : pc : null; if (jour && !Publication.estJour(jour)) throw Error('date attendue : AAAA-MM-JJ'); return commander([...new Set(videos)].map(trouver), { nombre, ...(mode && { mode }), ...(pays && { pays }), ...(miroir != null && { miroir }), ...(jour && { jour }) }, de); };
return {
  ouvrir: e => { racine = e; dessiner(); return Planche.veiller().then(dessiner); },
  recevoir: l => ajouter(l.map(deFichier)), deFichier, cible, trouver, commander, faire, schema, voir, destination, etatDe,
  commande: id => commandes.find(c => c.id === id),
  etat: () => `dossier d’arrivée : ${cible() ? `« ${cible().nom} »` : 'pas encore choisi'} ; réglages : ${pl(regl.nombre, 'variante')} par vidéo, mode ${MODES[regl.mode]}, métadonnées ${PAYS[regl.pays]} ; vidéos choisies dans l’onglet : ${choix.map(x => `${x.nom} (${x.id})`).join(', ') || 'aucune'}\nCommandes :\n${commandes.slice(0, 8).map(c => `- ${pl(c.r.nombre, 'variante')} de ${nomme(c.l)} : ${etatDe(c)}`).join('\n') || 'aucune'}`,
  gestes: [...voir, destination, { name: 'faire_variantes', description: 'Lance la fabrication des variantes et leur rangement dans le Drive (gratuit). Seulement si la personne le demande.', inputSchema: schema, execute: i => `Commande lancée : ${etatDe(faire(i, 'toi'))}.` }],
};
})();
