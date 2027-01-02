import { useEffect, useMemo, useRef, useState } from 'react'
import { bridge } from '../bridge'
import { chemin, duree, lignes, pl, poids } from '../lib'
import type { Media, Options, Output, TextOptions } from '../types'
import { Frame, Icon, Seg, Switch } from '../ui'
import FolderDialog from './FolderDialog'

interface Props {
  files: Media[]; setFiles: React.Dispatch<React.SetStateAction<Media[]>>
  opts: Options; setOpts: React.Dispatch<React.SetStateAction<Options>>
  outputs: Output[]; run: (j: Output[]) => void; cancel: () => void
  say: (t: string, undo?: () => void) => void
  airdrop: (l: Output[]) => void; reveal: (o: Output) => void; planifier: (l: Output[]) => void
}
const COULEURS = [['#ffffff', 'Blanc'], ['#111111', 'Noir'], ['#f6e7c8', 'Crème'], ['#ffd84d', 'Jaune']] as const
// Le lot affiché survit au changement d'écran.
let dernierLot = ''

export default function Create({ files, setFiles, opts, setOpts, outputs, run, cancel, say, airdrop, reveal, planifier }: Props) {
  const [srcId, setSrc] = useState(files[0]?.id ?? '')
  const [sel, setSel] = useState(1)               // 0 = original
  const [seed, setSeed] = useState(1)
  const [refaits, setRefaits] = useState<Record<string, number>>({})
  const [lot, setLotEtat] = useState(dernierLot)
  const setLot = (l: string) => { dernierLot = l; setLotEtat(l) }
  const [survol, setSurvol] = useState(false)
  const [lecture, setLecture] = useState(0)
  const [choixDossier, setChoix] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const src = files.find(f => f.id === srcId) ?? files[0]
  const textes = opts.text.on ? lignes(opts.text.lines) : []
  const total = files.length * opts.count
  const duLot = outputs.filter(o => o.batch === lot)
  const actif = duLot.some(o => o.status === 'attente' || o.status === 'encours')
  const finis = duLot.filter(o => o.status === 'fini')
  const rates = duLot.filter(o => o.status === 'erreur')
  const pct = duLot.length ? duLot.reduce((s, o) => s + (o.status === 'attente' ? 0 : o.pct), 0) / duLot.length : 0

  const set = (p: Partial<Options>) => { setOpts(o => ({ ...o, ...p })); setLot('') }
  const setT = (p: Partial<TextOptions>) => set({ text: { ...opts.text, ...p } })

  const graine = (m: Media, i: number) => files.indexOf(m) * 1000 + i * 17 + seed * 7919 + (refaits[m.id + i] ?? 0) * 101
  const variantes = useMemo(() => src ? Array.from({ length: opts.count }, (_, k) => ({
    i: k + 1, look: bridge.preview(opts.mode, graine(src, k + 1), opts.flip), line: textes.length ? textes[k % textes.length] : '',
  })) : [], [src, opts, seed, refaits, files])
  const vue = Math.min(sel, opts.count)
  const v = variantes[vue - 1]

  const ajouter = async (liste: FileList | null) => {
    const l = [...(liste ?? [])].filter(f => /^(video|image)\//.test(f.type) || /\.(mov|mp4|m4v|mkv|webm|heic)$/i.test(f.name))
    if (!l.length) { if (liste?.length) say('Dépose une vidéo ou une photo.'); return }
    setLecture(n => n + l.length)
    const rates: string[] = []
    let premier = ''
    for (const f of l) {
      try { const m = await bridge.probe(f); premier ||= m.id; setFiles(p => [...p.filter(x => !(bridge.demo && /^s\d$/.test(x.id))), m]) }
      catch (e) { rates.push(`${f.name} : ${(e as Error).message}`) }
      setLecture(n => n - 1)
    }
    if (premier) { setSrc(premier); setLot('') }
    if (rates.length) say(rates.join(' · '))
  }
  const retirer = (m: Media) => {
    const avant = files
    setFiles(files.filter(f => f !== m)); setLot('')
    say(`${m.name} retiré du lot.`, () => setFiles(avant))
  }

  const lancer = () => {
    if (!total || actif || lecture) return
    const batch = crypto.randomUUID()
    const pris = new Set(outputs.map(o => o.name))
    run(files.flatMap(m => Array.from({ length: opts.count }, (_, k): Output => {
      const base = m.name.replace(/\.\w+$/, ''), ext = m.kind === 'video' ? '.mp4' : '.jpg'
      let n = k + 1, name = `${base}_v${n}${ext}`
      while (pris.has(name)) name = `${base}_v${++n}${ext}`
      pris.add(name)
      return {
        id: crypto.randomUUID(), batch, srcId: m.id, index: k + 1, name, kind: m.kind, poster: m.poster, url: m.url,
        look: bridge.preview(opts.mode, graine(m, k + 1), opts.flip), line: textes.length ? textes[k % textes.length] : '',
        text: opts.text, dest: opts.dest, country: opts.country, flip: opts.flip, status: 'attente', pct: 0, at: Date.now(),
      }
    })))
    setLot(batch)
  }
  const ref = useRef(lancer)
  ref.current = lancer
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !document.querySelector('dialog[open]')) { e.preventDefault(); ref.current() } }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [])

  const choisir = () => input.current?.click()
  return <div className={`creer${survol ? ' survol' : ''}`}
    onDragOver={e => { e.preventDefault(); setSurvol(true) }}
    onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSurvol(false) }}
    onDrop={e => { e.preventDefault(); setSurvol(false); if (!actif) void ajouter(e.dataTransfer.files) }}>
    <input ref={input} id="fichiers" type="file" multiple accept="video/*,image/*" hidden onChange={e => { void ajouter(e.target.files); e.target.value = '' }} />

    <section className="scene" aria-label="Aperçu du lot">
      <div className="sources">
        {files.map(m => <div key={m.id} className="source" data-on={m === src || undefined}>
          <button type="button" onClick={() => setSrc(m.id)} aria-pressed={m === src}>
            <img src={m.poster} alt="" /><span><b>{m.name}</b><small>{m.w} × {m.h} · {m.dur ? duree(m.dur) + ' · ' : ''}{poids(m.size)}</small></span>
          </button>
          {!actif && <button type="button" className="rond" aria-label={`Retirer ${m.name}`} onClick={() => retirer(m)}><Icon n="croix" /></button>}
        </div>)}
        {files.length > 0 && <button type="button" className="ajout" onClick={choisir} disabled={actif}><Icon n="plus" />{lecture ? `Lecture de ${pl(lecture, 'fichier')}…` : 'Ajouter'}</button>}
      </div>

      {!src ? <button type="button" className="depot" onClick={choisir}>
        <Icon n="plus" /><b>{lecture ? 'Lecture en cours…' : 'Dépose tes vidéos ou tes photos'}</b><span>ou clique pour les choisir, plusieurs à la fois</span>
      </button> : <div className="table">
        <div className="grand">
          <Frame poster={src.poster} video={src.kind === 'video' && src.url !== src.poster ? src.url : undefined} alt={vue ? `Variante ${vue}` : 'Original'}
            look={vue ? v?.look : undefined} line={vue ? v?.line : ''} text={opts.text} />
          <div className="compare">
            <Seg label="Comparer" value={vue ? 'v' : 'o'} options={[['o', 'Original'], ['v', `Variante ${vue || 1}`]]} onChange={x => setSel(x === 'o' ? 0 : vue || 1)} />
            {vue > 0 && !lot && <button type="button" className="rond" aria-label={`Refaire la variante ${vue}`} title="Refaire cette variante" onClick={() => setRefaits(r => ({ ...r, [src.id + vue]: (r[src.id + vue] ?? 0) + 1 }))}><Icon n="melange" /></button>}
          </div>
          <p className="modifs">{vue ? v?.look.changes.join(' · ') : 'Fichier d’origine, jamais modifié'}</p>
        </div>
        <div className={`planche${opts.count <= 6 ? ' ample' : ''}`}>
          {variantes.map(x => {
            const o = duLot.find(o => o.srcId === src.id && o.index === x.i)
            return <button type="button" key={x.i} className="tuile" data-s={o?.status} aria-pressed={vue === x.i} onClick={() => setSel(x.i)}
              aria-label={`Variante ${x.i}${o ? ', ' + { attente: 'en attente', encours: 'en cours', fini: 'terminée', erreur: 'en erreur', annule: 'annulée' }[o.status] : ''}`}>
              <Frame poster={src.poster} look={x.look} line={x.line} text={opts.text} alt="" />
              {o?.status === 'encours' && <span className="jauge" style={{ height: `${100 - o.pct}%` }} />}
              <em>{o?.status === 'fini' ? <Icon n="check" /> : o?.status === 'encours' ? `${Math.round(o.pct)} %` : o?.status === 'erreur' ? 'Erreur' : o?.status === 'annule' ? 'Annulée' : x.i}</em>
            </button>
          })}
        </div>
      </div>}
    </section>

    <fieldset className="panneau" disabled={actif}>
      <legend className="cache">Réglages du lot</legend>
      <div className="bloc">
        <div className="tete"><h2>Variantes par fichier</h2>
          <button type="button" className="lien" onClick={() => { setSeed(s => s + 1); setLot('') }}><Icon n="melange" />Tout remélanger</button></div>
        <div className="compte">
          <output htmlFor="nombre">{opts.count}</output>
          <input id="nombre" type="range" min={1} max={20} value={opts.count} aria-label="Variantes par fichier" onChange={e => set({ count: +e.target.value })} />
        </div>
        <Seg label="Intensité" value={opts.mode} options={[['leger', 'Léger'], ['agressif', 'Agressif']]} onChange={mode => set({ mode })} />
        <p className="aide">{opts.mode === 'leger' ? 'Retouches discrètes, rendu presque identique à l’œil.' : 'Recadrage et couleurs plus marqués, visibles côte à côte.'}</p>
      </div>

      <div className="bloc">
        <Switch id="texte-on" on={opts.text.on} set={on => setT({ on })}><b>Texte incrusté</b></Switch>
        {opts.text.on && <>
          <textarea id="texte-lignes" rows={4} value={opts.text.lines} onChange={e => setT({ lines: e.target.value })} aria-label="Accroches, une par ligne" placeholder="Une accroche par ligne" />
          <p className="aide">{textes.length ? `Une accroche par ligne. ${pl(textes.length, 'accroche répartie', 'accroches réparties')} sur les variantes.` : 'Écris au moins une accroche, sinon aucun texte ne sera ajouté.'}</p>
          <Seg label="Position du texte" value={opts.text.pos} options={[['haut', 'Haut'], ['milieu', 'Milieu'], ['bas', 'Bas']]} onChange={pos => setT({ pos })} />
          <div className="style">
            <div className="teintes" role="group" aria-label="Couleur du texte">{COULEURS.map(([c, n]) =>
              <button type="button" key={c} aria-label={n} title={n} aria-pressed={opts.text.color === c} onClick={() => setT({ color: c })}><i style={{ background: c }} /></button>)}</div>
            <label htmlFor="taille">Taille<input id="taille" type="range" min={6} max={14} step={0.5} value={opts.text.size} onChange={e => setT({ size: +e.target.value })} /></label>
          </div>
        </>}
      </div>

      <div className="bloc">
        <label className="champ" htmlFor="pays"><b>Pays des métadonnées</b>
          <select id="pays" value={opts.country} onChange={e => set({ country: e.target.value })}>{['France', 'États-Unis', 'Canada', 'Australie'].map(p => <option key={p}>{p}</option>)}</select></label>
        <Switch id="miroir" on={opts.flip} set={flip => set({ flip })}><b>Effet miroir</b></Switch>
        {opts.flip && <p className="aide">Le texte déjà présent dans l’image sera inversé.</p>}
      </div>

      <div className="bloc">
        <h2>Réception</h2>
        <button type="button" className="dest" onClick={() => setChoix(true)}><Icon n="dossier" /><span>{chemin(opts.dest)}</span><b>Changer</b></button>
      </div>
    </fieldset>

    <footer className="barre" aria-live="polite">
      {actif && <span className="avance" style={{ width: `${pct}%` }} />}
      <p>{actif ? <><b>{finis.length} sur {duLot.length}</b> terminées</>
        : lot && duLot.length ? <><b>{pl(finis.length, 'variante prête', 'variantes prêtes')}</b>{rates.length ? `, ${rates.length} en erreur` : ''} dans {chemin(duLot[0].dest)}</>
          : total ? <><b>{pl(total, 'variante')}</b> à créer, soit {pl(files.length, 'fichier')} × {opts.count}</> : 'Ajoute un fichier pour commencer'}</p>
      <div>
        {actif ? <button type="button" className="btn" onClick={cancel}>Arrêter</button>
          : lot && duLot.length ? <>
            <button type="button" className="btn" onClick={() => setLot('')}>Nouveau lot</button>
            {finis.length > 0 && <>
              <button type="button" className="btn" onClick={() => reveal(finis[0])}>Ouvrir le dossier</button>
              <button type="button" className="btn" onClick={() => planifier(finis)}>Planifier</button>
              <button type="button" className="btn fort" onClick={() => airdrop(finis)}><Icon n="airdrop" />AirDrop ({finis.length})</button></>}
          </> : <button type="button" className="btn fort" disabled={!total || lecture > 0} onClick={lancer} title="⌘ Entrée">Créer les variantes</button>}
      </div>
    </footer>
    {choixDossier && <FolderDialog value={opts.dest} onClose={() => setChoix(false)} onPick={dest => { set({ dest }); setChoix(false) }} />}
  </div>
}
