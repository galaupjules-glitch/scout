import { useState } from 'react'
import type { Theme } from '../App'
import { bridge } from '../bridge'
import { chemin } from '../lib'
import type { Account, Options } from '../types'
import { Icon, Seg, Switch } from '../ui'
import FolderDialog from './FolderDialog'

export default function Settings({ opts, setOpts, theme, setTheme, accounts, setAccounts }: {
  opts: Options; setOpts: React.Dispatch<React.SetStateAction<Options>>; theme: Theme; setTheme: (t: Theme) => void
  accounts: Account[]; setAccounts: React.Dispatch<React.SetStateAction<Account[]>>
}) {
  const [choix, setChoix] = useState(false)
  return <div className="page etroite">
    <header><h1>Réglages</h1></header>
    <section className="rang"><div><h2>Apparence</h2><p>Automatique suit le réglage du Mac.</p></div>
      <Seg label="Apparence" value={theme} options={[['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']]} onChange={setTheme} /></section>
    <section className="rang"><div><h2>Dossier de réception</h2><p>Là où arrivent les variantes terminées.</p></div>
      <button type="button" className="dest" onClick={() => setChoix(true)}><Icon n="dossier" /><span>{chemin(opts.dest)}</span><b>Changer</b></button></section>
    <section className="rang"><div><h2>Comptes</h2><p>Seuls les comptes actifs sont proposés dans le planning.</p></div>
      <div className="comptes">{accounts.map(a => <Switch key={a.id} id={'compte-' + a.id} on={a.on} set={on => setAccounts(l => l.map(x => x.id === a.id ? { ...x, on } : x))}><b>{a.net}</b> {a.handle}</Switch>)}</div></section>
    <section className="rang"><div><h2>Moteur</h2><p>FFmpeg et ExifTool, embarqués dans l’app.</p></div>
      <p>{bridge.demo ? 'Non raccordé : cette version est une démo de l’interface.' : 'Raccordé'}</p></section>
    {choix && <FolderDialog value={opts.dest} onClose={() => setChoix(false)} onPick={dest => { setOpts(o => ({ ...o, dest })); setChoix(false) }} />}
  </div>
}
