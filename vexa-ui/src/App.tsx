import { useCallback, useEffect, useRef, useState } from 'react'
import { bridge } from './bridge'
import { jour, lundi, plusJours, useStored } from './lib'
import { SAMPLES } from './samples'
import type { Account, Media, Options, Output, Post } from './types'
import { Icon, Logo } from './ui'
import Create from './views/Create'
import Library from './views/Library'
import Planning, { PostDialog } from './views/Planning'
import Settings from './views/Settings'

const VUES = [['creer', 'Créer'], ['biblio', 'Bibliothèque'], ['planning', 'Planning'], ['reglages', 'Réglages']] as const
type Vue = typeof VUES[number][0]
export type Theme = 'auto' | 'light' | 'dark'

const DEFAUT: Options = {
  mode: 'leger', count: 6, country: 'France', flip: false,
  text: { on: true, lines: 'On se retrouve ici ce soir ?\nLe meilleur moment de la journée\nAttends la fin…', pos: 'bas', color: '#ffffff', size: 9 },
  dest: { type: 'drive', path: ['Contenus', 'À publier'] },
}

const exemples = (): Output[] => SAMPLES.flatMap((m, k) => [1, 2, 3].slice(k ? 1 : 0).map(i => ({
  id: `ex-${m.id}-${i}`, batch: 'ex', srcId: m.id, index: i, kind: m.kind, poster: m.poster, url: m.url,
  name: m.name.replace(/\.\w+$/, '') + `_v${i}` + (m.kind === 'video' ? '.mp4' : '.jpg'),
  look: bridge.preview('leger', k * 50 + i, false), line: '', text: { ...DEFAUT.text, on: false }, dest: DEFAUT.dest, country: DEFAUT.country, flip: false,
  status: 'fini' as const, pct: 100, at: Date.now() - (k + 1) * 86400e3,
})))

const postsExemple = (): Post[] => {
  const l = lundi(new Date()), o = exemples()
  return ([[0, 1, '18:30', 'a1'], [3, 2, '12:15', 'a2'], [5, 4, '09:00', 'a1'], [1, 4, '19:00', 'a2']] as const).map(([i, d, time, account], n) => ({
    id: 'p' + n, outputId: o[i].id, name: o[i].name, poster: o[i].poster, account, date: jour(plusJours(l, d)), time, caption: '',
  }))
}

export interface Toast { text: string; undo?: () => void }

export default function App() {
  const [vue, setVue] = useState<Vue>(() => VUES.find(([v]) => '#' + v === location.hash)?.[0] ?? 'creer')
  const [files, setFiles] = useState<Media[]>(bridge.demo ? SAMPLES : [])
  const [opts, setOpts] = useStored<Options>('options', DEFAUT)
  // Les fichiers déposés (blob:) ne survivent pas au rechargement ; un export interrompu n'est pas un succès.
  const [outputs, setOutputs] = useStored<Output[]>('sorties', bridge.demo ? exemples() : [],
    l => l.filter(o => o.status === 'fini' && !o.url.startsWith('blob:')))
  const [posts, setPosts] = useStored<Post[]>('planning', bridge.demo ? postsExemple() : [])
  const [theme, setTheme] = useStored<Theme>('theme', 'auto')
  const [accounts, setAccounts] = useState<Account[]>([])
  const [toast, setToast] = useState<Toast | null>(null)
  const [aPlanifier, setAPlanifier] = useState<Output[] | null>(null)
  const stop = useRef<(() => void) | null>(null)
  const themeHote = useRef(document.documentElement.getAttribute('data-theme'))

  const say = useCallback((text: string, undo?: () => void) => setToast({ text, undo }), [])
  const tenter = (p: Promise<string>) => p.then(t => say(t), e => say(`Échec : ${e.message}`))

  useEffect(() => { bridge.accounts().then(setAccounts, e => say(`Comptes indisponibles : ${e.message}`)) }, [say])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.undo ? 7000 : 4000); return () => clearTimeout(t) }, [toast])
  useEffect(() => {
    const h = () => { const v = VUES.find(([x]) => '#' + x === location.hash); if (v) setVue(v[0]) }
    addEventListener('hashchange', h)
    return () => removeEventListener('hashchange', h)
  }, [])
  useEffect(() => {
    const r = document.documentElement, t = theme === 'auto' ? themeHote.current : theme
    if (t) r.setAttribute('data-theme', t); else r.removeAttribute('data-theme')
  }, [theme])

  const run = (jobs: Output[]) => {
    setOutputs(l => [...jobs, ...l])
    stop.current = bridge.run(jobs, e => setOutputs(l => l.map(o => o.id === e.id ? { ...o, ...e } : o)))
  }
  const cancel = () => {
    stop.current?.()
    setOutputs(l => l.map(o => o.status === 'attente' || o.status === 'encours' ? { ...o, status: 'annule' } : o))
    say('Export arrêté. Les variantes déjà terminées sont gardées.')
  }
  const aller = (v: Vue) => { setVue(v); location.hash = v }
  const actions = {
    airdrop: (l: Output[]) => void tenter(bridge.airdrop(l)),
    reveal: (o: Output) => void tenter(bridge.reveal(o)),
    planifier: setAPlanifier,
  }
  const restants = outputs.filter(o => o.status === 'attente' || o.status === 'encours').length

  return <div className="app">
    <nav aria-label="Navigation principale">
      <div className="marque"><Logo /><b>Vexa</b></div>
      {VUES.map(([v, t]) => <a key={v} href={'#' + v} aria-current={v === vue ? 'page' : undefined} onClick={e => { e.preventDefault(); aller(v) }}>
        <Icon n={v} /><span>{t}</span>{v === 'creer' && restants > 0 && <i>{restants}</i>}
      </a>)}
      {bridge.demo && <p className="demo">Démo avec contenus d’exemple. Aucun fichier n’est produit.</p>}
    </nav>
    <main>
      {vue === 'creer' && <Create {...{ files, setFiles, opts, setOpts, outputs, run, cancel, say }} {...actions} />}
      {vue === 'biblio' && <Library {...{ outputs, setOutputs, say }} {...actions} creer={() => aller('creer')} />}
      {vue === 'planning' && <Planning {...{ posts, setPosts, outputs, accounts, say }} />}
      {vue === 'reglages' && <Settings {...{ opts, setOpts, theme, setTheme, accounts, setAccounts }} />}
    </main>
    {aPlanifier && <PostDialog outputs={aPlanifier} accounts={accounts} onClose={() => setAPlanifier(null)}
      onSave={l => { setPosts(p => [...p, ...l]); setAPlanifier(null); say(l.length > 1 ? `${l.length} publications ajoutées au planning.` : 'Publication ajoutée au planning.') }} />}
    <div className="toast" role="status">{toast && <p>{toast.text}{toast.undo && <button type="button" onClick={() => { toast.undo!(); setToast(null) }}>Annuler</button>}</p>}</div>
  </div>
}
