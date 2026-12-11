// Pacchetto "Geografia": carte mute di Italia (regioni), Europa e Mondo da Natural Earth
// (pubblico dominio), con zone evidenziate, colori per gruppi, laghi e fiumi, reticolato,
// scala, nomi sulla carta o in elenco da trascinare, e simboli cartografici.
// Le carte stanno in ./maps/*.json, preparate da scripts/geografia/build_maps.py.
// Usato da src/panels/GeoPanel.jsx; inserimento e file dei simboli vengono da ../kit.js.
import { INK, svgWrap, svgDataURL, insertSymbol, placeAndAdd } from '../kit.js'
import { newElementWith } from '@excalidraw/excalidraw'
import { uid } from '../../lib/elements.js'

export const MAPS = {
  italia: {
    label: 'Italia', area: 'regione', areas: 'Regioni', colors: 'Colori per ripartizioni ISTAT',
    order: ['Nord-ovest', 'Nord-est', 'Centro', 'Sud', 'Isole'], load: () => import('./maps/italia.json'),
  },
  europa: {
    label: 'Europa', area: 'stato', areas: 'Stati', colors: 'Colori: Unione europea e fuori',
    order: ['Unione europea', 'Fuori dalla UE'], load: () => import('./maps/europa.json'),
  },
  mondo: {
    label: 'Mondo', area: 'stato', areas: 'Stati', colors: 'Colori per continenti',
    order: ['Europa', 'Asia', 'Africa', 'America del Nord', 'America del Sud', 'Oceania', 'Isole oceaniche'], load: () => import('./maps/mondo.json'),
  },
}

const cache = {}
export async function loadMap(id) {
  if (!cache[id]) cache[id] = MAPS[id].load().then((m) => m.default ?? m)
  return cache[id]
}

/** Gruppi della carta (ripartizioni, UE, continenti) nell'ordine di MAPS[id].order. */
export function groupsOf(id, map) {
  const found = new Set(map.areas.map((a) => a.grp))
  return [...MAPS[id].order.filter((g) => found.has(g)), ...[...found].filter((g) => !MAPS[id].order.includes(g))]
}

export const GROUP_COLORS = ['#ffd8a8', '#b2f2bb', '#a5d8ff', '#eebefa', '#ffec99', '#ffc9c9', '#c3fae8']
export const HL_COLORS = [
  { color: '#ffa94d', label: 'Arancione' },
  { color: '#69db7c', label: 'Verde' },
  { color: '#4dabf7', label: 'Azzurro' },
  { color: '#da77f2', label: 'Viola' },
  { color: '#ff6b6b', label: 'Rosso' },
]
const SEA = '#e3f2fb'
const WATER = '#4dabf7'

const NICE_KM = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000]

/** Barra della scala: la lunghezza "tonda" più grande che sta in circa 180 px. */
function scaleBar(map, h) {
  const km = [...NICE_KM].reverse().find((k) => k * map.km <= 180)
  if (!km) return ''
  const w = km * map.km, x = 24, y = h - 28, half = w / 2
  return `<g font-family="sans-serif" font-size="15" fill="${INK}" stroke="none">` +
    `<rect x="${x}" y="${y}" width="${half}" height="7" fill="${INK}"/>` +
    `<rect x="${x + half}" y="${y}" width="${half}" height="7" fill="#fff" stroke="${INK}" stroke-width="1.2"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="7" fill="none" stroke="${INK}" stroke-width="1.2"/>` +
    `<text x="${x}" y="${y - 6}">0</text><text x="${x + w}" y="${y - 6}" text-anchor="middle">${km} km</text></g>`
}

/**
 * SVG della carta.
 * opts: { hl: Set di id evidenziati, hlColor, byGroup, water, grid, sea, scale }
 */
export function mapSVG(id, map, { hl = new Set(), hlColor = HL_COLORS[0].color, byGroup = false, water = true, grid = false, sea = true, scale = true } = {}) {
  const { w, h } = map
  const groups = groupsOf(id, map)
  const sw = map.areas.length > 100 ? 0.6 : 1.1
  const fillOf = (a) => (hl.has(a.id) ? hlColor : byGroup ? GROUP_COLORS[groups.indexOf(a.grp) % GROUP_COLORS.length] : '#fff')
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`]
  out.push(`<rect width="${w}" height="${h}" fill="${sea ? SEA : '#fff'}"/>`)
  if (grid && map.grid.length) out.push(`<path d="${map.grid.join('')}" fill="none" stroke="#99c5d8" stroke-width="0.7"/>`)
  if (map.context.length) out.push(`<path d="${map.context.join('')}" fill="#e9ecef" stroke="#adb5bd" stroke-width="0.8" stroke-linejoin="round"/>`)
  // le zone dello stesso colore in un solo percorso: SVG più leggero
  const byFill = new Map()
  for (const a of map.areas) {
    const f = fillOf(a)
    byFill.set(f, (byFill.get(f) || '') + a.d)
  }
  for (const [f, d] of byFill) out.push(`<path d="${d}" fill="${f}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`)
  if (water) {
    if (map.rivers.length) out.push(`<path d="${map.rivers.map((r) => r.d).join('')}" fill="none" stroke="${WATER}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/>`)
    if (map.lakes.length) out.push(`<path d="${map.lakes.map((l) => l.d).join('')}" fill="${WATER}" stroke="#1c7ed6" stroke-width="0.6"/>`)
  }
  if (scale && map.km) out.push(scaleBar(map, h))
  out.push('</svg>')
  return out.join('')
}

// fileId stabile per le stesse scelte: la stessa carta non si duplica nel file della lavagna
function hashOf(s) {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = a[i]
    a[i] = a[j]
    a[j] = t
  }
  return a
}

const IMG_W = 900

/** Zone di cui scrivere il nome: le evidenziate se ce ne sono, altrimenti tutte (sulla carta, senza le piccole). */
export function namedAreas(map, hl, names) {
  if (hl.size) return map.areas.filter((a) => hl.has(a.id))
  return map.areas.filter((a) => names === 'side' || !a.mini)
}

/**
 * Mette la carta sulla lavagna.
 * names: 'none' | 'map' (sulla carta, raggruppati con lei) | 'side' (in elenco mescolato, da trascinare)
 */
export function insertMap(api, id, map, opts, names = 'none') {
  const svg = mapSVG(id, map, opts)
  const fileId = `geo-${id}-${hashOf(svg)}`
  api.addFiles([{ id: fileId, dataURL: svgDataURL(svg), mimeType: 'image/svg+xml', created: Date.now() }])
  const k = IMG_W / map.w
  const H = map.h * k
  const g = uid()
  const sk = [{ type: 'image', id: uid(), fileId, status: 'saved', x: 0, y: 0, width: IMG_W, height: H, groupIds: [g], customData: { simbolo: 'geografia', tipo: 'carta', carta: id } }]
  const named = names === 'none' ? [] : namedAreas(map, opts.hl ?? new Set(), names)
  if (names === 'map') {
    const fontSize = map.areas.length > 100 ? 10 : 17 // come in build_maps.py, che decide quali nomi ci stanno
    for (const a of named) {
      sk.push({ type: 'text', id: uid(), x: a.lx * k, y: a.ly * k, text: a.name, fontSize, textAlign: 'center', strokeColor: INK, groupIds: [g], customData: { geoNome: a.id, centra: 1 } })
    }
  } else if (names === 'side') {
    const rows = Math.max(12, Math.floor(H / 34))
    shuffle(named).forEach((a, i) => {
      sk.push({ type: 'text', id: uid(), x: IMG_W + 40 + Math.floor(i / rows) * 230, y: (i % rows) * 34, text: a.name, fontSize: 18, strokeColor: INK, customData: { geoNome: a.id } })
    })
  }
  const adjust = (els) => els.map((e) => (e.type === 'text' && e.customData?.centra ? newElementWith(e, { x: e.x - e.width / 2, y: e.y - e.height / 2 }) : e))
  return placeAndAdd(api, sk, { adjust })
}

// ---------------------------------------------------------------- simboli cartografici

const RED = '#e03131'
const BROWN = '#8c5a2b'
const letter = (x, y, t) => `<text x="${x}" y="${y}" font-family="sans-serif" font-size="15" font-weight="700" text-anchor="middle" fill="${INK}" stroke="none">${t}</text>`

export const GEO_SYMBOLS = {
  rosa: {
    label: 'Rosa dei venti', w: 110, h: 110, labelPos: 'none',
    svg: svgWrap(
      '<circle cx="55" cy="55" r="30" stroke-width="1.5"/>' +
      '<path d="M55 14 62 48 96 55 62 62 55 96 48 62 14 55 48 48z" fill="#fff" stroke-width="2"/>' +
      `<path d="M55 14 62 48 55 55zM96 55 62 62 55 55zM55 96 48 62 55 55zM14 55 48 48 55 55z" fill="${INK}" stroke="none"/>` +
      letter(55, 11, 'N') + letter(55, 109, 'S') + letter(104, 60, 'E') + letter(6, 60, 'O'), 110, 110, 2),
  },
  capitale: { label: 'Capitale', w: 30, h: 30, svg: svgWrap(`<circle cx="15" cy="15" r="11" fill="#fff" stroke-width="2.5"/><circle cx="15" cy="15" r="5" fill="${RED}" stroke="none"/>`, 30, 30) },
  citta: { label: 'Città', w: 22, h: 22, svg: svgWrap(`<circle cx="11" cy="11" r="7" fill="${INK}" stroke="none"/>`, 22, 22) },
  vetta: { label: 'Vetta', w: 30, h: 26, svg: svgWrap(`<path d="M15 3 28 24H2z" fill="${BROWN}" stroke="none"/>`, 30, 26) },
  vulcano: { label: 'Vulcano', w: 34, h: 32, svg: svgWrap(`<path d="M10 30 15 13h4l5 17z" fill="${BROWN}" stroke="none"/><path d="M14 10c-2-4 0-7 3-8M20 10c2-4 0-7-3-8M17 9V2" stroke="${RED}" stroke-width="2"/>`, 34, 32) },
  porto: { label: 'Porto', w: 30, h: 32, svg: svgWrap('<circle cx="15" cy="6" r="3.5"/><path d="M15 9.5V29M8 14h14M4 21c1 6 6 8 11 8s10-2 11-8"/>', 30, 32, 2.4) },
}
export const SYMBOL_ORDER = ['rosa', 'capitale', 'citta', 'vetta', 'vulcano', 'porto']

export const insertGeoSymbol = (api, kind) => insertSymbol(api, 'geografia', GEO_SYMBOLS, kind)
export const geoSymbolPreview = (kind) => svgDataURL(GEO_SYMBOLS[kind].svg)
