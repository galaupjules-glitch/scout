import { useEffect, useState } from 'react'

export function useStored<T>(key: string, init: T, pack: (v: T) => T = v => v) {
  const [v, set] = useState<T>(() => {
    try { const s = localStorage.getItem('vexa.ui.' + key); return s ? JSON.parse(s) as T : init } catch { return init }
  })
  useEffect(() => {
    try { localStorage.setItem('vexa.ui.' + key, JSON.stringify(pack(v))) } catch { /* stockage plein ou refusé */ }
  }, [v])
  return [v, set] as const
}

const deux = (n: number) => String(n).padStart(2, '0')
/** Date locale : toISOString décalerait le jour autour de minuit. */
export const jour = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`
export const plusJours = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const lundi = (d: Date) => plusJours(d, -((d.getDay() + 6) % 7))

export const pl = (n: number, mot: string, pluriel = mot + 's') => `${n} ${n > 1 ? pluriel : mot}`
export const poids = (o: number) => `${(o / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
export const duree = (s: number) => `${Math.floor(s / 60)}:${deux(Math.round(s) % 60)}`
export const lignes = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean)
export const chemin = (d: { type: string; path: string[] }) => [d.type === 'drive' ? 'Mon Drive' : 'Ce Mac', ...d.path].join(' / ')
