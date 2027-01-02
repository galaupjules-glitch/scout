import { useState } from 'react'
import { jour, lundi, pl, plusJours } from '../lib'
import type { Account, Output, Post } from '../types'
import { Dialog, Icon } from '../ui'

const demain = () => jour(plusJours(new Date(), 1))
const passe = (date: string, time: string) => new Date(`${date}T${time}`) <= new Date()

/** Un ou plusieurs fichiers : au-delà du premier, chacun est décalé d'un jour. */
export function PostDialog({ outputs, accounts, post, date, onClose, onSave, onDelete }: {
  outputs: Output[]; accounts: Account[]; post?: Post; date?: string
  onClose: () => void; onSave: (p: Post[]) => void; onDelete?: () => void
}) {
  const dispo = accounts.filter(a => a.on)
  const lot = !post && !date && outputs.length > 1
  const [f, setF] = useState({
    outputId: post?.outputId ?? outputs[0]?.id ?? '', account: post?.account ?? dispo[0]?.id ?? '',
    date: post?.date ?? date ?? demain(), time: post?.time ?? '18:30', caption: post?.caption ?? '',
  })
  const [err, setErr] = useState('')
  const maj = (p: Partial<typeof f>) => { setF({ ...f, ...p }); setErr('') }
  const ok = (e: React.FormEvent) => {
    e.preventDefault()
    if (passe(f.date, f.time)) return setErr('Cette date est déjà passée.')
    const l = lot ? outputs : outputs.filter(o => o.id === f.outputId)
    const [y, m, d] = f.date.split('-').map(Number)
    if (!l.length && post) return onSave([{ ...post, ...f }])
    onSave(l.map((o, i) => ({ ...f, id: post?.id ?? crypto.randomUUID(), outputId: o.id, name: o.name, poster: o.poster, date: jour(new Date(y, m - 1, d + i)) })))
  }
  const absent = post && !outputs.some(o => o.id === post.outputId)
  return <Dialog title={post ? 'Modifier la publication' : lot ? `Planifier ${outputs.length} fichiers` : 'Planifier une publication'} onClose={onClose}>
    {!outputs.length && !post ? <p>Crée d’abord des variantes : elles seront proposées ici.</p>
      : !dispo.length ? <p>Aucun compte connecté. Active un compte dans Réglages.</p>
        : <form className="forme" onSubmit={ok}>
          {lot ? <p className="aide">Un fichier par jour à la même heure, à partir de la date choisie.</p>
            : <label className="champ" htmlFor="p-fichier">Fichier<select id="p-fichier" value={f.outputId} onChange={e => maj({ outputId: e.target.value })}>{absent && <option value={post.outputId}>{post.name}</option>}{outputs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
          <label className="champ" htmlFor="p-compte">Compte<select id="p-compte" value={f.account} onChange={e => maj({ account: e.target.value })}>{dispo.map(a => <option key={a.id} value={a.id}>{a.net} {a.handle}</option>)}</select></label>
          <div className="duo">
            <label className="champ" htmlFor="p-date">{lot ? 'Premier jour' : 'Jour'}<input id="p-date" type="date" required value={f.date} onChange={e => maj({ date: e.target.value })} /></label>
            <label className="champ" htmlFor="p-heure">Heure<input id="p-heure" type="time" required value={f.time} onChange={e => maj({ time: e.target.value })} /></label>
          </div>
          <label className="champ" htmlFor="p-legende">Légende<textarea id="p-legende" rows={3} value={f.caption} onChange={e => maj({ caption: e.target.value })} /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="fin">{onDelete && <button type="button" className="btn" onClick={onDelete}><Icon n="poubelle" />Supprimer</button>}<button className="btn fort">{post ? 'Enregistrer' : 'Planifier'}</button></div>
        </form>}
  </Dialog>
}

export default function Planning({ posts, setPosts, outputs, accounts, say }: {
  posts: Post[]; setPosts: React.Dispatch<React.SetStateAction<Post[]>>; outputs: Output[]; accounts: Account[]
  say: (t: string, undo?: () => void) => void
}) {
  const [debut, setDebut] = useState(() => lundi(new Date()))
  const [ouvert, setOuvert] = useState<{ post?: Post; date?: string } | null>(null)
  const jours = Array.from({ length: 7 }, (_, i) => plusJours(debut, i))
  const auj = jour(new Date())
  const finis = outputs.filter(o => o.status === 'fini')
  const nb = posts.filter(p => p.date >= jour(jours[0]) && p.date <= jour(jours[6])).length
  const f = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('fr-FR', o)
  return <div className="page">
    <header><div><h1>Planning</h1><p>Du {f(jours[0], { day: 'numeric', month: 'long' })} au {f(jours[6], { day: 'numeric', month: 'long', year: 'numeric' })}, {nb ? pl(nb, 'publication') : 'aucune publication'}</p></div>
      <div className="outils">
        <button type="button" className="rond" aria-label="Semaine précédente" onClick={() => setDebut(plusJours(debut, -7))}><Icon n="gauche" /></button>
        <button type="button" className="btn" onClick={() => setDebut(lundi(new Date()))}>Cette semaine</button>
        <button type="button" className="rond" aria-label="Semaine suivante" onClick={() => setDebut(plusJours(debut, 7))}><Icon n="droite" /></button>
        <button type="button" className="btn fort" onClick={() => setOuvert({ date: demain() })}><Icon n="plus" />Planifier</button>
      </div></header>
    <div className="semaine">{jours.map(d => {
      const k = jour(d)
      return <section key={k} data-auj={k === auj || undefined}>
        <h2><span>{f(d, { weekday: 'short' })}</span>{d.getDate()}</h2>
        {posts.filter(p => p.date === k).sort((a, b) => a.time.localeCompare(b.time)).map(p => {
          const a = accounts.find(a => a.id === p.account)
          return <button type="button" key={p.id} className="post" data-passe={passe(p.date, p.time) || undefined} onClick={() => setOuvert({ post: p })}>
            <img src={p.poster} alt="" /><span><b>{p.time.replace(':', ' h ')}</b>{a?.net ?? 'Compte retiré'}<small>{p.name}</small></span></button>
        })}
        {k >= auj && <button type="button" className="ajout" aria-label={`Planifier le ${f(d, { weekday: 'long', day: 'numeric', month: 'long' })}`} onClick={() => setOuvert({ date: k })}><Icon n="plus" /></button>}
      </section>
    })}</div>
    {ouvert && <PostDialog key={ouvert.post?.id ?? ouvert.date} outputs={finis} accounts={accounts} {...ouvert} onClose={() => setOuvert(null)}
      onSave={l => { setPosts(p => [...p.filter(x => x.id !== ouvert.post?.id), ...l]); setOuvert(null); say(ouvert.post ? 'Publication modifiée.' : 'Publication ajoutée au planning.') }}
      onDelete={ouvert.post && (() => { const p = ouvert.post!; setPosts(l => l.filter(x => x.id !== p.id)); setOuvert(null); say('Publication supprimée.', () => setPosts(l => [...l, p])) })} />}
  </div>
}
