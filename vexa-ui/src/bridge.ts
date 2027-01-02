/**
 * LE SEUL fichier à raccorder au vrai moteur.
 *
 * L'interface ne parle jamais à `window.vexa` directement : elle passe par `bridge`.
 * Aujourd'hui `bridge` est une démo : rien n'est écrit sur le disque. Pour brancher l'app,
 * écrire un second objet `Bridge` qui appelle le preload, puis changer la dernière ligne.
 */
import type { Account, Kind, Look, Media, Mode, Output } from './types'

export type JobEvent = { id: string } & Partial<Pick<Output, 'status' | 'pct' | 'error' | 'url' | 'poster'>>

export interface Bridge {
  demo: boolean
  /** Sonde FFprobe d'un fichier déposé. Rejette avec un message lisible si le fichier est illisible. */
  probe(file: File): Promise<Media>
  /** Réglages prévus pour une variante, montrés avant l'export. */
  preview(mode: Mode, seed: number, flip: boolean): Look
  /** Lance les exports. N'émettre `fini` qu'après relecture du fichier produit. Renvoie l'annulation. */
  run(jobs: Output[], emit: (e: JobEvent) => void): () => void
  airdrop(items: Output[]): Promise<string>
  reveal(item: Output): Promise<string>
  folders(root: 'local' | 'drive', path: string[]): Promise<string[]>
  createFolder(root: 'local' | 'drive', path: string[], name: string): Promise<void>
  accounts(): Promise<Account[]>
}

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const mesure = (url: string, kind: Kind) => new Promise<Pick<Media, 'w' | 'h' | 'dur' | 'poster'>>((ok, ko) => {
  const refuse = () => ko(new Error('format illisible par le navigateur'))
  if (kind === 'photo') {
    const i = new Image()
    i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight, dur: 0, poster: url })
    i.onerror = refuse
    i.src = url
    return
  }
  const v = document.createElement('video')
  const limite = setTimeout(refuse, 12000)
  v.muted = true; v.playsInline = true; v.preload = 'auto'
  v.onloadeddata = () => { v.currentTime = Math.min(0.5, v.duration / 2 || 0) }
  v.onseeked = () => {
    clearTimeout(limite)
    const c = document.createElement('canvas')
    const k = Math.min(1, 480 / v.videoWidth)
    c.width = v.videoWidth * k; c.height = v.videoHeight * k
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height)
    ok({ w: v.videoWidth, h: v.videoHeight, dur: v.duration, poster: c.toDataURL('image/jpeg', 0.8) })
  }
  v.onerror = () => { clearTimeout(limite); refuse() }
  v.src = url
})

const arbre: Record<string, string[]> = {
  'drive:': ['Contenus', 'Clients', 'Archives'],
  'drive:Contenus': ['Janvier', 'Février', 'À publier'],
  'drive:Clients': ['Studio Lumen', 'Maison Orée'],
  'local:': ['Téléchargements', 'Films', 'Bureau'],
  'local:Films': ['Vexa'],
}
const cle = (r: string, p: string[]) => `${r}:${p.join('/')}`
const signe = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)

export const demo: Bridge = {
  demo: true,

  async probe(file) {
    const kind: Kind = file.type.startsWith('image/') ? 'photo' : 'video'
    const url = URL.createObjectURL(file)
    try {
      return { id: crypto.randomUUID(), name: file.name, kind, url, size: file.size, ...(await mesure(url, kind)) }
    } catch (e) {
      URL.revokeObjectURL(url)
      throw e
    }
  },

  // Approximation visuelle. Le vrai profil vient de shared/pipeline.mjs.
  preview(mode, seed, flip) {
    const r = rng(seed)
    const zeros = mode === 'leger' ? 0.45 : 0.15
    const cran = () => (r() < zeros ? 0 : Math.round(r() * 7) - 3)
    const [lum, con, sat] = [cran(), cran(), cran()]
    const zoom = 1 + Math.round((mode === 'leger' ? 1 + r() * 2 : 2 + r() * 4) * 2) / 200
    const changes = [
      `Cadre ${((zoom - 1) * 100).toLocaleString('fr-FR')} %`,
      ...([['Lumière', lum], ['Contraste', con], ['Saturation', sat]] as const)
        .filter(([, v]) => v).map(([n, v]) => `${n} ${signe(v)}`),
      ...(flip ? ['Miroir'] : []),
    ]
    return {
      filter: `brightness(${1 + lum * 0.02}) contrast(${1 + con * 0.02}) saturate(${1 + sat * 0.03})`,
      transform: `scale(${flip ? -zoom : zoom}, ${zoom})`,
      changes,
    }
  },

  run(jobs, emit) {
    const file = [...jobs]
    const actifs = new Map<string, number>()
    const t = setInterval(() => {
      while (actifs.size < 2 && file.length) {
        const j = file.shift()!
        actifs.set(j.id, 0)
        emit({ id: j.id, status: 'encours', pct: 0 })
      }
      for (const [id, p] of actifs) {
        const pct = Math.min(100, p + 6 + Math.random() * 12)
        if (pct >= 100) { actifs.delete(id); emit({ id, status: 'fini', pct: 100 }) }
        else { actifs.set(id, pct); emit({ id, pct }) }
      }
      if (!actifs.size && !file.length) clearInterval(t)
    }, 160)
    return () => clearInterval(t)
  },

  async airdrop(items) { return `Démo : AirDrop s'ouvrirait avec ${items.length} fichier${items.length > 1 ? 's' : ''}.` },
  async reveal(item) { return `Démo : le Finder s'ouvrirait sur ${item.name}.` },
  async folders(root, path) { return arbre[cle(root, path)] ?? [] },
  async createFolder(root, path, name) { (arbre[cle(root, path)] ??= []).push(name) },
  async accounts() {
    return [
      { id: 'a1', net: 'Instagram', handle: '@atelier.demo', on: true },
      { id: 'a2', net: 'TikTok', handle: '@atelier.demo', on: true },
      { id: 'a3', net: 'X', handle: '@atelier_demo', on: false },
    ]
  },
}

export const bridge: Bridge = demo
