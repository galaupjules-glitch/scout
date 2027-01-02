import { useEffect, useRef, type ReactNode } from 'react'
import type { Look, TextOptions } from './types'

const traits = {
  creer: 'M4 5h10v14H4zM17 8h3v8h-3M9 9v6M6 12h6',
  biblio: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  planning: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  reglages: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6',
  plus: 'M12 5v14M5 12h14',
  croix: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  dossier: 'M3 6h7l2 3h9v10H3z',
  airdrop: 'M12 21l-4-5h8zM7 13a6 6 0 1 1 10 0M4.500 16a10 10 0 1 1 15 0',
  melange: 'M4 7h4l8 10h4M4 17h4l2-2.500M14 9.500L16 7h4M18 5l2 2-2 2M18 15l2 2-2 2',
  droite: 'M9 5l7 7-7 7',
  gauche: 'M15 5l-7 7 7 7',
  recherche: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  poubelle: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
}
export const Icon = ({ n }: { n: keyof typeof traits }) =>
  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={traits[n]} /></svg>

export const Logo = () =>
  <svg className="logo" viewBox="0 0 700 494" aria-hidden="true"><path d="M0 0h226l236 386-64 108h-96zM484 0h214L488 344 380 170z" /></svg>

export function Seg<T extends string>({ value, options, onChange, label }:
  { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>
    {options.map(([v, t]) =>
      <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}
  </div>
}

export const Switch = ({ on, set, children, id }: { on: boolean; set: (v: boolean) => void; children: ReactNode; id: string }) =>
  <label className="switch" htmlFor={id}>
    <span>{children}</span>
    <input id={id} type="checkbox" role="switch" checked={on} onChange={e => set(e.target.checked)} />
  </label>

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])
  return <dialog ref={ref} onClose={onClose} onClick={e => e.target === ref.current && onClose()} aria-label={title}>
    <div className="dlg">
      <header><h2>{title}</h2><button type="button" className="rond" aria-label="Fermer" onClick={onClose}><Icon n="croix" /></button></header>
      {children}
    </div>
  </dialog>
}

/** Image d'une variante, avec ses retouches et son texte incrusté. */
export const Frame = ({ poster, video, look, line, text, alt }:
  { poster: string; video?: string; look?: Look; line?: string; text?: TextOptions; alt: string }) =>
  <div className="frame">
    {video
      ? <video src={video} poster={poster} muted loop autoPlay playsInline aria-label={alt} style={look && { filter: look.filter, transform: look.transform }} />
      : <img src={poster} alt={alt} style={look && { filter: look.filter, transform: look.transform }} />}
    {line && text && <p className={`incruste ${text.pos}`} style={{ color: text.color, fontSize: `${text.size}cqw` }}>{line}</p>}
  </div>
