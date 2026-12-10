// Pacchetto "Elettronica": simboli dei componenti (norme IEC, come nei libri di scuola),
// fili agganciati, legge di Ohm, codice colori, serie/parallelo, porte logiche.
// Usato da src/panels/ElecPanel.jsx; simboli e collegamenti vengono da ../kit.js.
import { INK, svgWrap, svgDataURL, insertSymbol, startConnector, placeAndAdd, symbolSkeletons, registerSymbols, labeler } from '../kit.js'
import { uid } from '../../lib/elements.js'

const W = '#ffffff'
const txt = (x, y, s, size = 22) => `<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="700" fill="${INK}" stroke="none" text-anchor="middle">${s}</text>`
// componenti a due terminali: 96×48, terminali a sinistra e a destra a metà altezza
const two = (body, h = 48) => ({ svg: svgWrap(body, 96, h), w: 100, h: Math.round(h * 100 / 96) })
const LEADS = (a, b, y = 24) => `<path d="M0 ${y}H${a}M${b} ${y}H96"/>`

export const PARTS = {
  resistore: { label: 'Resistore', prefix: 'R', ...two(`${LEADS(24, 72)}<rect x="24" y="15" width="48" height="18" fill="${W}"/>`) },
  condensatore: { label: 'Condensatore', prefix: 'C', ...two(`${LEADS(42, 54)}<path d="M42 7V41M54 7V41" stroke-width="3.5"/>`) },
  elettrolitico: { label: 'Cond. elettrolitico', prefix: 'C', ...two(`${LEADS(42, 52)}<path d="M42 7V41" stroke-width="3.5"/><path d="M57 7Q49 24 57 41" stroke-width="3.5"/><path d="M30 9h7M33.5 5.5v7" stroke-width="2"/>`) },
  induttore: { label: 'Induttore', prefix: 'L', ...two('<path d="M0 24H18a7.5 7.5 0 0 1 15 0a7.5 7.5 0 0 1 15 0a7.5 7.5 0 0 1 15 0a7.5 7.5 0 0 1 15 0H96"/>') },
  diodo: { label: 'Diodo', prefix: 'D', ...two(`${LEADS(34, 62)}<path d="M34 10V38L62 24Z" fill="${W}"/><path d="M62 10V38" stroke-width="3"/>`) },
  led: { label: 'LED', prefix: 'LED', ...two(`${LEADS(34, 62, 32)}<path d="M34 18V46L62 32Z" fill="#ffc9c9"/><path d="M62 18V46" stroke-width="3"/><path d="M50 16l9-9M55 7h4v4M60 19l9-9M65 10h4v4" stroke-width="2"/>`, 64) },
  batteria: { label: 'Generatore DC', prefix: 'E', ...two(`${LEADS(42, 54)}<path d="M42 5V43" stroke-width="2.5"/><path d="M54 14V34" stroke-width="5"/><path d="M30 8h7M33.5 4.5v7" stroke-width="2"/>`) },
  ac: { label: 'Generatore AC', prefix: 'G', ...two(`${LEADS(30, 66)}<circle cx="48" cy="24" r="18" fill="${W}"/><path d="M37 24q5.5-11 11 0t11 0"/>`) },
  lampadina: { label: 'Lampadina', prefix: 'LP', ...two(`${LEADS(30, 66)}<circle cx="48" cy="24" r="18" fill="#fff9db"/><path d="M35.3 11.3l25.4 25.4M60.7 11.3L35.3 36.7"/>`) },
  interruttore: { label: 'Interruttore', prefix: 'S', ...two(`${LEADS(30, 66)}<circle cx="30" cy="24" r="3" fill="${W}"/><circle cx="66" cy="24" r="3" fill="${W}"/><path d="M32.5 22.5 62 8"/>`) },
  fusibile: { label: 'Fusibile', prefix: 'F', ...two(`<rect x="24" y="16" width="48" height="16" fill="${W}"/><path d="M0 24H96"/>`) },
  motore: { label: 'Motore', prefix: 'M', ...two(`${LEADS(30, 66)}<circle cx="48" cy="24" r="18" fill="${W}"/>${txt(48, 32, 'M')}`) },
  amperometro: { label: 'Amperometro', prefix: 'A', ...two(`${LEADS(30, 66)}<circle cx="48" cy="24" r="18" fill="#e7f5ff"/>${txt(48, 32, 'A')}`) },
  voltmetro: { label: 'Voltmetro', prefix: 'V', ...two(`${LEADS(30, 66)}<circle cx="48" cy="24" r="18" fill="#e7f5ff"/>${txt(48, 32, 'V')}`) },
  npn: {
    label: 'Transistor NPN', prefix: 'Q', w: 76, h: 76,
    svg: svgWrap(`<circle cx="42" cy="38" r="23" fill="${W}"/><path d="M0 38H29M29 24V52" stroke-width="3"/><path d="M29 31 52 18V0M29 45l23 13v18"/><path d="M52 58l-10-1 5-7z" fill="${INK}"/>`, 76, 76),
  },
  massa: { label: 'Massa', prefix: '', labelPos: 'none', w: 48, h: 48, svg: svgWrap('<path d="M24 0V22M6 22H42M13 30H35M20 38H28"/>', 48, 48) },
  nodo: { label: 'Nodo', prefix: '', labelPos: 'none', w: 14, h: 14, svg: svgWrap(`<circle cx="7" cy="7" r="4.5" fill="${INK}"/>`, 14, 14) },
}
export const PART_ORDER = ['resistore', 'condensatore', 'elettrolitico', 'induttore', 'diodo', 'led', 'batteria', 'ac', 'lampadina', 'interruttore', 'fusibile', 'motore', 'amperometro', 'voltmetro', 'npn', 'massa', 'nodo']

// porte logiche (forme "distintive", le più usate a scuola): ingressi a sinistra, uscita a destra
const gate = (body, label) => ({ label, prefix: '', labelPos: 'none', w: 100, h: 62, svg: svgWrap(body, 96, 60) })
const OR_BODY = (dx = 0) => `<path d="M${20 + dx} 6Q${34 + dx} 30 ${20 + dx} 54Q${60 + dx} 54 ${78 + dx} 30Q${60 + dx} 6 ${20 + dx} 6Z" fill="${W}"/>`
const IN2 = (x) => `<path d="M0 18H${x}M0 42H${x}"/>`
export const GATES = {
  and: gate(`${IN2(24)}<path d="M24 6H50A24 24 0 0 1 50 54H24Z" fill="${W}"/><path d="M74 30H96"/>`, 'AND'),
  or: gate(`${IN2(27)}${OR_BODY()}<path d="M78 30H96"/>`, 'OR'),
  not: gate(`<path d="M0 30H24"/><path d="M24 10V50L62 30Z" fill="${W}"/><circle cx="67" cy="30" r="5" fill="${W}"/><path d="M72 30H96"/>`, 'NOT'),
  nand: gate(`${IN2(24)}<path d="M24 6H50A24 24 0 0 1 50 54H24Z" fill="${W}"/><circle cx="79" cy="30" r="5" fill="${W}"/><path d="M84 30H96"/>`, 'NAND'),
  nor: gate(`${IN2(27)}${OR_BODY(-2)}<circle cx="81" cy="30" r="5" fill="${W}"/><path d="M86 30H96"/>`, 'NOR'),
  xor: gate(`${IN2(31)}<path d="M15 6Q29 30 15 54"/>${OR_BODY(4)}<path d="M82 30H96"/>`, 'XOR'),
}
export const GATE_EXPR = { and: 'A AND B', or: 'A OR B', not: 'NOT A', nand: 'A NAND B', nor: 'A NOR B', xor: 'A XOR B' }

const SYMBOLS = { ...PARTS, ...GATES }

export const WIRES = [
  { id: 'filo', label: 'Filo', hint: 'Collegamento', color: INK },
  { id: 'filo+', label: 'Filo +', hint: 'Verso il positivo', color: '#e03131' },
  { id: 'filo-', label: 'Filo −', hint: 'Verso il negativo / massa', color: '#1971c2' },
]

export const previewOf = (kind) => svgDataURL(SYMBOLS[kind].svg)
export const insertPart = (api, kind) => insertSymbol(api, 'elettronica', SYMBOLS, kind)
export const startWire = (api, id) => startConnector(api, WIRES.find((w) => w.id === id))

/** Circuito con LED: generatore, interruttore, resistore di protezione e LED in serie. */
export function insertLedCircuit(api) {
  registerSymbols(api, 'elettronica', SYMBOLS, ['batteria', 'interruttore', 'resistore', 'led', 'nodo'])
  const lab = labeler(api)
  const part = (k, x, y, text) => {
    const id = uid()
    const s = SYMBOLS[k]
    return { id, sk: symbolSkeletons('elettronica', k, s, x - (s.w ?? 80) / 2, y - (s.h ?? 80) / 2, text ?? lab(s.prefix, s.label), id) }
  }
  const p = {
    s: part('interruttore', 150, 0),
    r: part('resistore', 330, 0),
    led: part('led', 510, 0),
    e: part('batteria', 330, 260),
    n1: part('nodo', 0, 0, ''), n2: part('nodo', 660, 0, ''), n3: part('nodo', 660, 260, ''), n4: part('nodo', 0, 260, ''),
  }
  const F = WIRES[0]
  const sk = Object.values(p).flatMap((x) => x.sk)
  // valori sopra i componenti (i nomi stanno sotto)
  sk.push({ type: 'text', x: 305, y: -58, text: '220 Ω', fontSize: 18, strokeColor: '#7a88a8' })
  sk.push({ type: 'text', x: 316, y: 202, text: '9 V', fontSize: 18, strokeColor: '#7a88a8' })
  return placeAndAdd(api, sk, {
    select: false,
    links: [[p.n1.id, p.s.id, F], [p.s.id, p.r.id, F], [p.r.id, p.led.id, F], [p.led.id, p.n2.id, F], [p.n2.id, p.n3.id, F], [p.n3.id, p.e.id, F], [p.e.id, p.n4.id, F], [p.n4.id, p.n1.id, F]],
  })
}

// ---------------------------------------------------------------- numeri con prefissi SI

const SI = { G: 1e9, M: 1e6, k: 1e3, '': 1, m: 1e-3, u: 1e-6, µ: 1e-6, μ: 1e-6, n: 1e-9, p: 1e-12 }

/** "2,2k" → 2200, "47 µ" → 4.7e-5, "10m" → 0.01 ("M" mega, "m" milli); null se non è un numero. */
export function parseSI(s) {
  const m = /^\s*([0-9]+(?:[.,][0-9]+)?)\s*([GMkKmuµμnp]?)\s*(?:Ω|ohm|V|A|W|F|H)?\s*$/.exec(String(s))
  if (!m) return null
  const mult = SI[m[2] === 'K' ? 'k' : m[2]]
  return mult == null ? null : parseFloat(m[1].replace(',', '.')) * mult
}

/** 2200 → "2,2 kΩ", 0.015 → "15 mA". */
export function formatSI(v, unit) {
  if (!isFinite(v)) return '—'
  if (v === 0) return `0 ${unit}`
  const steps = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]
  const [k, p] = steps.find(([k]) => Math.abs(v) >= k * 0.9995) || steps.at(-1)
  return `${(v / k).toLocaleString('it-IT', { maximumSignificantDigits: 3 })} ${p}${unit}`
}

/** Legge di Ohm: dati due tra V, I, R calcola il terzo e la potenza. */
export function ohm({ V, I, R }) {
  const has = (x) => x != null && isFinite(x)
  if (has(V) && has(I) && !has(R)) R = V / I
  else if (has(V) && has(R) && !has(I)) I = V / R
  else if (has(I) && has(R) && !has(V)) V = R * I
  else return null
  if (![V, I, R].every((x) => isFinite(x) && x >= 0)) return null
  return { V, I, R, P: V * I }
}

// ---------------------------------------------------------------- codice colori

export const COLORS = [
  ['nero', '#1d1d1d'], ['marrone', '#7b4a24'], ['rosso', '#e03131'], ['arancione', '#f76707'], ['giallo', '#fcc419'],
  ['verde', '#2f9e44'], ['blu', '#1971c2'], ['viola', '#7048e8'], ['grigio', '#868e96'], ['bianco', '#ffffff'],
]
export const MULT = [...COLORS.map(([n, c], i) => [n, c, 10 ** i]), ['oro', '#d4a017', 0.1], ['argento', '#c0c0c0', 0.01]]
export const TOL = [['marrone', '#7b4a24', '±1%'], ['rosso', '#e03131', '±2%'], ['oro', '#d4a017', '±5%'], ['argento', '#c0c0c0', '±10%']]

export const bandsValue = ([d1, d2, m]) => (d1 * 10 + d2) * MULT[m][2]

/** Valore → bande (due cifre e moltiplicatore), se il valore si scrive con due cifre significative. */
export function valueToBands(v) {
  if (!(v > 0)) return null
  for (let m = MULT.length - 1; m >= 0; m--) {
    const mant = v / MULT[m][2]
    if (mant >= 10 - 1e-9 && mant < 100 - 1e-9 && Math.abs(mant - Math.round(mant)) < 1e-6) {
      const n = Math.round(mant)
      return [Math.floor(n / 10), n % 10, m]
    }
  }
  return null
}

/** Disegno del resistore con le bande colorate. */
export function resistorSvg([d1, d2, m, t]) {
  const band = (x, c) => `<rect x="${x}" y="13" width="9" height="34" fill="${c}" stroke="#00000033" stroke-width="1"/>`
  return svgWrap(
    `<path d="M0 30H40M200 30H240"/><rect x="40" y="12" width="160" height="36" rx="16" fill="#f3d9a4"/>` +
    band(66, COLORS[d1][1]) + band(90, COLORS[d2][1]) + band(114, MULT[m][1]) + band(170, TOL[t][1]),
    240, 60,
  )
}

export function insertResistor(api, bands) {
  const kind = `r${bands.join('-')}`
  const sym = { svg: resistorSvg(bands), w: 240, h: 60, label: 'Resistore' }
  registerSymbols(api, 'elettronica', { [kind]: sym })
  const text = `${formatSI(bandsValue(bands), 'Ω')} ${TOL[bands[3]][2]}`
  return placeAndAdd(api, symbolSkeletons('elettronica', kind, sym, 0, 0, text))
}

export function insertText(api, text) {
  return placeAndAdd(api, [{ type: 'text', x: 0, y: 0, text, fontSize: 26, strokeColor: INK }])
}
