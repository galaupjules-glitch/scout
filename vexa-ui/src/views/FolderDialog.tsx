import { useEffect, useState } from 'react'
import { bridge } from '../bridge'
import type { Dest } from '../types'
import { Dialog, Icon, Seg } from '../ui'

export default function FolderDialog({ value, onClose, onPick }: { value: Dest; onClose: () => void; onPick: (d: Dest) => void }) {
  const [d, setD] = useState(value)
  const [list, setList] = useState<string[] | null>(null)
  const [nom, setNom] = useState('')
  const [err, setErr] = useState('')
  const lire = () => bridge.folders(d.type, d.path).then(l => { setList([...l]); setErr('') }, e => { setList([]); setErr(e.message) })
  useEffect(() => { setList(null); void lire() }, [d])

  const creer = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = nom.trim()
    if (!n) return
    if (/[/:]/.test(n)) return setErr('Un nom de dossier ne peut pas contenir « / » ni « : ».')
    if (list?.includes(n)) return setErr('Ce dossier existe déjà.')
    try { await bridge.createFolder(d.type, d.path, n); setNom(''); setD({ ...d, path: [...d.path, n] }) }
    catch (x) { setErr((x as Error).message) }
  }
  return <Dialog title="Dossier de réception" onClose={onClose}>
    <Seg label="Emplacement" value={d.type} options={[['drive', 'Google Drive'], ['local', 'Ce Mac']]} onChange={type => setD({ type, path: [] })} />
    <div className="fil">
      {[d.type === 'drive' ? 'Mon Drive' : 'Ce Mac', ...d.path].map((p, i) =>
        <button type="button" key={i} onClick={() => setD({ ...d, path: d.path.slice(0, i) })}>{p}</button>)}
    </div>
    <ul className="dossiers">
      {list?.map(n => <li key={n}><button type="button" onClick={() => setD({ ...d, path: [...d.path, n] })}><Icon n="dossier" />{n}<Icon n="droite" /></button></li>)}
      {list?.length === 0 && <li className="vide">Aucun sous-dossier ici.</li>}
    </ul>
    <form className="ligne" onSubmit={creer}>
      <input id="nouveau-dossier" value={nom} onChange={e => setNom(e.target.value)} placeholder="Nouveau dossier" aria-label="Nom du nouveau dossier" />
      <button className="btn" disabled={!nom.trim()}>Créer</button>
    </form>
    {err && <p className="err" role="alert">{err}</p>}
    <button type="button" className="btn fort" onClick={() => onPick(d)}>Choisir {d.path.at(-1) ?? (d.type === 'drive' ? 'Mon Drive' : 'Ce Mac')}</button>
  </Dialog>
}
