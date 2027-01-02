// Hélios, le chef : il reçoit l'ordre, le confie au bon agent et suit les missions.
const Equipe = (() => {
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const CLE = 'baie-soleil.missions', OUTILS = { Zéphyr: ['upscaler', 'marina'], Marina: ['planche', 'studio'], Océane: ['variantes', 'vexa'], Coralie: ['publication', 'publer'] };
let racine, missions = [], vu = '';
try { const l = JSON.parse(localStorage.getItem(CLE)); if (Array.isArray(l)) missions = l.filter(m => m && OUTILS[m.agent]?.includes(m.outil) && typeof m.quoi === 'string'); } catch { /* première visite */ }
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(missions.slice(0, 20))); } catch { /* stockage indisponible */ } };
function etat(m) {
  if (m.agent === 'Océane' && m.ref) { const c = Variantes.commande(m.ref); if (!c) return m.fin || 'coupée par la fermeture de la page : redonne l’ordre'; const t = Variantes.etatDe(c); if (c.etat === 'finie' && m.fin !== t) { m.fin = t; garder(); } return t; }
  if (m.agent === 'Marina' && m.ref) return Planche.etatPlanche(m.ref);
  if (m.agent === 'Coralie' && m.ref) return Publication.etatDe(m.ref);
  return 'à faire avec toi dans son atelier';
}
function confier(agent, outil, quoi, ref) { missions.unshift({ agent, outil, quoi: String(quoi).slice(0, 160), ref, le: new Date().toISOString() }); missions = missions.slice(0, 20); garder(); dessiner(); }
function dessiner() {
  if (!racine) return;
  const l = missions.map(m => [m, etat(m)]), cle = JSON.stringify(l); if (cle === vu) return; vu = cle;
  const r = el('div', 'planche'); r.append(el('h3', '', 'Missions'), el('p', '', 'Donne-moi un ordre dans la discussion : je le confie au bon agent et tu suis son travail ici.'));
  if (!l.length) r.append(el('p', 'petit', 'Aucune mission pour le moment.'));
  for (const [m, t] of l) {
    const c = el('div', 'mission'), b = el('b'), i = el('i'), a = el('div', 'actions'), v = el('button', '', `Voir chez ${m.agent}`); v.type = 'button'; v.onclick = () => Atelier.aller(m.agent, m.outil);
    c.style.setProperty('--m', AGENTS.find(x => x.nom === m.agent).couleur); b.append(i, `${m.agent} · ${AGENTS.find(x => x.nom === m.agent).role}`); a.append(v); c.append(b, el('p', '', m.quoi), el('p', 'petit', t), a); r.append(c);
  }
  if (l.length) { const e = el('button', '', 'Vider la liste'); e.type = 'button'; e.onclick = () => { missions = []; garder(); dessiner(); }; r.append(e); }
  racine.replaceChildren(r);
}
setInterval(() => document.body.classList.contains('atelier') && dessiner(), 1500);
const objet = (properties, required = []) => ({ type: 'object', properties, required });
return {
  ouvrir: e => { racine = e; vu = ''; dessiner(); Planche.veiller().then(dessiner); },
  etat: () => `MISSIONS\n${missions.slice(0, 10).map(m => `- ${m.agent} : ${m.quoi} → ${etat(m)}`).join('\n') || 'aucune'}\n\nOCÉANE\n${Variantes.etat()}\n\nZÉPHYR\n${Planche.etatZephyr()}\n\nCORALIE\n${Publication.etat()}`,
  gestes: [...Variantes.voir, Variantes.destination,
    { name: 'confier_oceane', description: 'Confie des variantes à Océane : elle les fabrique et les range dans le Drive (gratuit).', inputSchema: Variantes.schema,
      execute: i => { const c = Variantes.faire(i, 'Hélios'); confier('Océane', 'variantes', `${c.total} variante${c.total > 1 ? 's' : ''} de ${c.l.length === 1 ? `« ${c.l[0].nom} »` : c.l.length + ' vidéos'}`, c.id); if (c.r.jour) confier('Coralie', 'publication', `Planche de la nuit du ${Publication.court(c.r.jour)}`, c.r.jour); return `Confié à Océane : ${Variantes.etatDe(c)}.${c.r.jour ? ' Coralie préparera la planche dès que le dossier sera prêt.' : ''}`; } },
    { name: 'confier_coralie', description: 'Demande à Coralie de préparer la planche d’une nuit avec les vidéos déjà rangées dans le dossier du jour. Rien ne part dans Publer sans la validation de la personne.', inputSchema: objet({ jour: Publication.JOUR }),
      execute: async i => { const p = await Publication.preparer(Publication.leJour(i)); confier('Coralie', 'publication', `Planche de la nuit du ${Publication.court(p.jour)}`, p.jour); return Publication.resume(p); } },
    { name: 'confier_marina', description: 'Confie une vidéo du Drive ou donnée dans la page à Marina : elle prépare la planche de trois photos (gratuit, les générations attendent le clic de la personne). « variantes » : nombre de versions qu’Océane fera automatiquement une fois la vidéo validée et passée par Zéphyr, seulement si la personne en veut.',
      inputSchema: objet({ video: { type: 'string', description: 'identifiant' }, variantes: { type: 'integer', minimum: 1, maximum: 30 } }, ['video']),
      execute: async i => { const x = Variantes.trouver(i.video); if (x.url) throw Error('cette vidéo est déjà finie'); await Planche.veiller(); const id = crypto.randomUUID(), n = Math.min(30, Math.max(0, Math.round(+i.variantes) || 0));
        Planche.confier(x, { id, ...(n && { suite: n }) }); confier('Marina', 'planche', `Planche de « ${x.nom} »${n ? `, puis ${n} variante${n > 1 ? 's' : ''} par Océane` : ''}`, id); return 'Confié à Marina. La personne validera la planche chez elle.'; } },
    { name: 'orienter', description: 'Note une mission que la personne doit faire elle-même dans un outil : upscaler (Zéphyr, améliorer une vidéo), vexa (Océane, variantes à télécharger ou avec du texte), studio (Marina), publer (Coralie, déplacer ou supprimer une publication déjà programmée, poster à la main).', inputSchema: objet({ outil: { type: 'string', enum: ['upscaler', 'vexa', 'studio', 'publer'] }, quoi: { type: 'string', description: 'la tâche, en français, en une phrase' } }, ['outil', 'quoi']),
      execute: i => { const a = Object.keys(OUTILS).find(a => OUTILS[a].includes(i.outil)); if (!a) throw Error('outil inconnu'); confier(a, i.outil, i.quoi); return `Noté chez ${a}. La personne touche « Voir chez ${a} » dans l’onglet Missions.`; } }],
};
})();
