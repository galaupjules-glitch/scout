import type { Media } from './types'

const svg = (body: string) =>
  'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640" width="720" height="1280">${body}</svg>`)

const mer = svg(`<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#3b6f95"/><stop offset=".55" stop-color="#f3b08c"/><stop offset="1" stop-color="#ffd9a8"/></linearGradient><linearGradient id="b" x2="0" y2="1"><stop stop-color="#e79a7f"/><stop offset="1" stop-color="#1d4a66"/></linearGradient></defs>
<path fill="url(#a)" d="M0 0h360v340H0z"/><circle cx="232" cy="292" r="46" fill="#fff0cf"/><path fill="#7d7f9a" d="M0 300q50-46 96-30t84 44 90 16 90-8v20H0z"/><path fill="url(#b)" d="M0 332h360v200H0z"/>
<path d="M196 348h74M182 366h98M204 386h60M188 410h84M212 436h40" stroke="#ffe2b8" stroke-width="5" stroke-linecap="round" opacity=".8"/>
<path fill="#f0d2ad" d="M0 520q90-46 190-18t170-10v148H0z"/><path fill="#fff6e6" d="M0 520q90-46 190-18t170-10v12q-80 30-172 10T0 534z"/><path fill="#173447" d="M84 226l8 290h12l-10-290z"/><path fill="#1f4a52" d="M88 232q-60-44-98 14 54-18 98-14zM88 232q-38-76-92-62 62 14 92 62zM88 232q14-84 78-78-58 24-78 78zM88 232q62-42 98 20-46-24-98-20zM88 232q44 10 40 78-10-50-40-78z"/>`)

const ville = svg(`<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#1a1f4a"/><stop offset="1" stop-color="#c0577e"/></linearGradient></defs><path fill="url(#a)" d="M0 0h360v640H0z"/><circle cx="270" cy="104" r="30" fill="#ffe7cf"/>
<path fill="#5a3a72" d="M0 250h60v-50h50v90h40v-130h56v110h40v-40h60v60h54v350H0z"/><path fill="#2c2350" d="M0 330h84v-70h46v380H0zM236 300h60v-60h64v400H236z"/>
<g fill="#ffd28a">${Array.from({ length: 30 }, (_, i) => (i * 7) % 4 ? `<path d="M${(i % 3) * 32 + (i % 6 < 3 ? 18 : 258)} ${Math.floor(i / 6) * 42 + 350}h13v18h-13z"/>` : '').join('')}</g>
<path fill="#171533" d="M130 640l34-240h32l40 240z"/><path fill="#ffe7cf" d="M177 420h6v24h-6zM175 470h10v34h-10zM172 540h16v54h-16z"/><path fill="#f26d7e" d="M132 388h96v-26q-48-20-96 0z"/>`)

const cafe = svg(`<path fill="#d9b18e" d="M0 0h360v640H0z"/><path fill="#c79a74" d="M0 120h360v6H0zM0 300h360v6H0zM0 480h360v6H0z"/><path fill="#8f5f43" opacity=".35" d="M70 610l250-300 40 20v310z"/>
<circle cx="180" cy="330" r="132" fill="#f7f3ec"/><circle cx="180" cy="330" r="104" fill="#e5ddd0"/><circle cx="180" cy="326" r="86" fill="#fff"/><circle cx="180" cy="326" r="74" fill="#8a5232"/><path fill="#f3dcc0" d="M180 384q-58-38-46-74 16-26 46 2 30-28 46-2 12 36-46 74z"/><path fill="none" stroke="#8a5232" stroke-width="5" d="M180 366q-38-26-30-48 12-14 30 8 18-22 30-8 8 22-30 48z"/>
<path fill="none" stroke="#fff" stroke-width="18" d="M262 300q52-6 48 28t-56 26"/><path fill="#35566a" d="M0 0h150l-34 130L0 166z"/><path fill="#4a7088" d="M0 0h110L84 96 0 124z"/><path d="M60 560l150-44" stroke="#efe9de" stroke-width="12" stroke-linecap="round"/>`)

export const SAMPLES: Media[] = [
  { id: 's1', name: 'plage-coucher-soleil.mp4', kind: 'video', url: mer, poster: mer, w: 1080, h: 1920, dur: 14, size: 28.4e6 },
  { id: 's2', name: 'rue-de-nuit.mov', kind: 'video', url: ville, poster: ville, w: 2160, h: 3840, dur: 22, size: 91.2e6 },
  { id: 's3', name: 'cafe-du-matin.jpg', kind: 'photo', url: cafe, poster: cafe, w: 3024, h: 5376, dur: 0, size: 4.1e6 },
]
