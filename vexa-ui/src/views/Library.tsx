import { useState } from 'react'
import { chemin, pl } from '../lib'
import type { Kind, Output } from '../types'
import { Frame, Icon, Seg } from '../ui'

interface Props {
  outputs: Output[]; setOutputs: React.Dispatch<React.SetStateAction<Output[]>>
  say: (t: string, undo?: () => void) => void; creer: () => void
  airdrop: (l: Output[]) => void; reveal: (o: Output) => void; planifier: (l: Output[]) => void
}
export default function Library({ outputs, setOutputs, say, creer, airdrop, reveal, planifier }: Props) {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<Kind | 'tout'>('tout')
  const [pris, setPris] = useState<Set<string>>(new Set())
  const finis = outputs.filter(o => o.status === 'fini')
  const vus = finis.filter(o => (kind === 'tout' || o.kind === kind) && (o.name + ' ' + o.line).toLowerCase().includes(q.trim().toLowerCase()))
  // La sélection ne porte que sur ce qui est affiché : jamais d'action sur un fichier caché par le filtre.
  const choix = vus.filter(o => pris.has(o.id))
  const basculer = (id: string) => setPris(s => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n })
  const jours = Map.groupBy(vus, o => new Date(o.at).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))
  const retirer = () => {
    const ids = new Set(choix.map(o => o.id)), enleves = choix
    setOutputs(l => l.filter(o => !ids.has(o.id))); setPris(new Set())
    say(`${pl(ids.size, 'élément retiré', 'éléments retirés')} de la liste. Les fichiers restent dans leur dossier.`,
      () => setOutputs(l => [...enleves, ...l].sort((a, b) => b.at - a.at)))
  }
  return <div className="page">
    <header><h1>Bibliothèque</h1>
      <div className="outils">
        <label className="cherche"><Icon n="recherche" /><input id="recherche" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Nom ou accroche" aria-label="Rechercher" /></label>
        <Seg label="Type" value={kind} options={[['tout', 'Tout'], ['video', 'Vidéos'], ['photo', 'Photos']]} onChange={setKind} />
      </div></header>
    {vus.length > 0 && <div className="selection">
      <button type="button" className="lien" onClick={() => setPris(choix.length === vus.length ? new Set() : new Set(vus.map(o => o.id)))}>{choix.length === vus.length ? 'Tout décocher' : 'Tout cocher'}</button>
      <p>{choix.length ? pl(choix.length, 'sélectionné') : 'Coche des fichiers pour les envoyer ensemble'}</p>
      {choix.length > 0 && <div>
        <button type="button" className="btn" onClick={retirer}><Icon n="poubelle" />Retirer</button>
        <button type="button" className="btn" onClick={() => planifier(choix)}>Planifier</button>
        <button type="button" className="btn fort" onClick={() => airdrop(choix)}><Icon n="airdrop" />AirDrop ({choix.length})</button></div>}
    </div>}
    {!vus.length && <div className="rien"><h2>{finis.length ? 'Aucun résultat' : 'Rien ici pour l’instant'}</h2>
      <p>{finis.length ? 'Essaie un autre nom ou enlève le filtre.' : 'Tes variantes terminées apparaîtront ici.'}</p>
      <button type="button" className="btn fort" onClick={finis.length ? () => { setQ(''); setKind('tout') } : creer}>{finis.length ? 'Tout afficher' : 'Créer des variantes'}</button></div>}
    {[...jours].map(([j, l]) => <section key={j}><h2>{j}</h2><div className="grille">
      {l.map(o => <article key={o.id} data-on={pris.has(o.id) || undefined}>
        <label><Frame poster={o.poster} look={o.look} line={o.line} text={o.text} alt={o.name} /><input type="checkbox" id={'c-' + o.id} checked={pris.has(o.id)} onChange={() => basculer(o.id)} aria-label={`Sélectionner ${o.name}`} /></label>
        <b title={o.name}><span>{o.name.replace(/_v\d+\.\w+$/, '')}</span><i>{o.name.match(/_v\d+\.\w+$/)?.[0]}</i></b><small>{chemin(o.dest)}</small>
        <button type="button" className="lien" onClick={() => reveal(o)}>Afficher dans le Finder</button>
      </article>)}</div></section>)}
  </div>
}
