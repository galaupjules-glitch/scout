export type Kind = 'video' | 'photo'
export type Mode = 'leger' | 'agressif'
export type Pos = 'haut' | 'milieu' | 'bas'

export interface Media {
  id: string; name: string; kind: Kind
  url: string      // lecture (media:// dans Electron, blob: dans le navigateur)
  poster: string   // image fixe pour les vignettes
  w: number; h: number; dur: number; size: number
}
export interface TextOptions { on: boolean; lines: string; pos: Pos; color: string; size: number }
export interface Dest { type: 'local' | 'drive'; path: string[] }
export interface Options {
  mode: Mode; count: number; country: string; flip: boolean; text: TextOptions; dest: Dest
}
/** Ce que le moteur va changer sur une variante. `changes` est lisible par l'utilisateur. */
export interface Look { filter: string; transform: string; changes: string[] }

export type Status = 'attente' | 'encours' | 'fini' | 'erreur' | 'annule'
export interface Output {
  id: string; batch: string; srcId: string; index: number
  name: string; kind: Kind; poster: string; url: string
  look: Look; line: string; text: TextOptions; dest: Dest; country: string; flip: boolean
  status: Status; pct: number; error?: string; at: number
}
export interface Account { id: string; net: 'Instagram' | 'TikTok' | 'X'; handle: string; on: boolean }
export interface Post {
  id: string; outputId: string; name: string; poster: string
  account: string; date: string; time: string; caption: string
}
