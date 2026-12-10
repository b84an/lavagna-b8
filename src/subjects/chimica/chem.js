// Pacchetto "Chimica": tavola periodica, schede degli elementi, massa molare, equazioni
// chimiche con controllo del bilanciamento, vetreria di laboratorio.
// Usato da src/panels/ChemPanel.jsx; inserimento e simboli vengono da ../kit.js.
import { INK, svgWrap, svgDataURL, insertSymbol, placeAndAdd } from '../kit.js'
import { uid } from '../../lib/elements.js'
import { ELEMENTS, BY_SYMBOL, CATEGORIES } from './elements.js'

export { ELEMENTS, CATEGORIES }

// ---------------------------------------------------------------- formule

const SUB = '₀₁₂₃₄₅₆₇₈₉', SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const toSub = (d) => d.replace(/\d/g, (c) => SUB[c])
const toSup = (d) => d.replace(/\d/g, (c) => SUP[c]).replace(/\+/g, '⁺').replace(/-|−/g, '⁻')

/**
 * Conta gli atomi di una formula: "Ca(OH)2", "CuSO4·5H2O", "[Fe(CN)6]3-".
 * Restituisce { counts: {El: n}, charge } oppure lancia un errore leggibile.
 */
export function parseFormula(src) {
  let s = String(src).trim().replace(/\s+/g, '')
  if (!s) throw new Error('Scrivi una formula, per esempio H2SO4')
  if (/^e\^?[-−]$/.test(s)) return { counts: {}, charge: -1 } // elettrone, nelle semireazioni
  // carica in fondo: ^2-, ^+, oppure 2- / + senza ^ (solo se dopo una cifra o lettera finale)
  let charge = 0
  const cm = /\^?(\d*)([+-])$/.exec(s)
  if (cm && (s.includes('^') || /[A-Za-z)\]]\d*[+-]$/.test(s))) {
    charge = (cm[2] === '+' ? 1 : -1) * (cm[1] ? parseInt(cm[1], 10) : 1)
    s = s.slice(0, cm.index)
  }
  const counts = {}
  for (const part of s.split(/[·*•]/)) {
    const m = /^(\d*)(.*)$/.exec(part)
    const k = m[1] ? parseInt(m[1], 10) : 1
    const c = parseGroup(m[2])
    for (const [el, n] of Object.entries(c)) counts[el] = (counts[el] || 0) + n * k
  }
  return { counts, charge }
}

function parseGroup(s) {
  let i = 0
  const read = () => {
    const out = {}
    while (i < s.length) {
      const ch = s[i]
      if (ch === '(' || ch === '[') {
        i++
        const inner = read()
        const close = s[i]
        if (close !== ')' && close !== ']') throw new Error('Manca una parentesi chiusa')
        i++
        const n = num()
        for (const [el, c] of Object.entries(inner)) out[el] = (out[el] || 0) + c * n
      } else if (ch === ')' || ch === ']') {
        return out
      } else if (/[A-Z]/.test(ch)) {
        let sym = ch
        i++
        while (i < s.length && /[a-z]/.test(s[i])) sym += s[i++]
        if (!BY_SYMBOL[sym]) throw new Error(`"${sym}" non è il simbolo di un elemento (attenzione a maiuscole e minuscole: Co è cobalto, CO è monossido di carbonio)`)
        const n = num()
        out[sym] = (out[sym] || 0) + n
      } else if (/[a-z]/.test(ch)) {
        throw new Error(`I simboli degli elementi iniziano con la maiuscola: "${ch}" non va bene (es. CO2, non co2)`)
      } else {
        throw new Error(`Non capisco "${ch}" nella formula`)
      }
    }
    return out
  }
  const num = () => {
    let d = ''
    while (i < s.length && /\d/.test(s[i])) d += s[i++]
    return d ? parseInt(d, 10) : 1
  }
  const r = read()
  if (i < s.length) throw new Error('Una parentesi chiusa è di troppo')
  if (!Object.keys(r).length) throw new Error('Nella formula non c\'è nessun elemento')
  return r
}

/** "Ca(OH)2" → "Ca(OH)₂", "SO4^2-" → "SO₄²⁻", "CuSO4·5H2O" → "CuSO₄·5H₂O". */
export function prettyFormula(src) {
  let s = String(src).trim()
  if (/^e\^?[-−]$/.test(s)) return 'e⁻'
  let charge = ''
  const cm = /\^(\d*[+-])$/.exec(s) || /([A-Za-z)\]])(\d*[+-])$/.exec(s)
  if (cm) {
    if (cm[0].startsWith('^')) { charge = toSup(cm[1]); s = s.slice(0, cm.index) }
    else { charge = toSup(cm[2]); s = s.slice(0, cm.index + cm[1].length) }
  }
  // cifre dopo un elemento o una parentesi → pedici; il coefficiente iniziale resta normale
  s = s.replace(/([A-Za-z)\]])(\d+)/g, (_, a, d) => a + toSub(d)).replace(/\*/g, '·')
  return s + charge
}

/** Massa molare in g/mol con la composizione (elemento, atomi, massa, % in massa). */
export function molarMass(src) {
  const { counts, charge } = parseFormula(src)
  const rows = Object.entries(counts).map(([el, n]) => ({ el, n, name: BY_SYMBOL[el].name, m: BY_SYMBOL[el].mass * n }))
  const M = rows.reduce((a, r) => a + r.m, 0)
  rows.forEach((r) => { r.pct = (r.m / M) * 100 })
  return { M, rows, charge }
}

const it = (v, d = 2) => v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d })

export function insertMolarMass(api, src) {
  const { M, rows } = molarMass(src)
  const detail = rows.map((r) => `${r.n > 1 ? r.n + ' × ' : ''}${it(BY_SYMBOL[r.el].mass, 3)} (${r.el})`).join(' + ')
  const text = `M(${prettyFormula(src)}) = ${detail}\n= ${it(M)} g/mol`
  return placeAndAdd(api, [{ type: 'text', x: 0, y: 0, text, fontSize: 26, strokeColor: INK }])
}

// ---------------------------------------------------------------- equazioni

/** "2H2 + O2 -> 2H2O": coefficienti, formule, bilanciamento. */
export function parseEquation(src) {
  const sides = String(src).split(/\s*(?:->|→|⟶|=>|⇌|<=>|=)\s*/)
  if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) throw new Error('Scrivi reagenti e prodotti separati da una freccia: 2H2 + O2 -> 2H2O')
  const arrow = /⇌|<=>/.test(src) ? '⇌' : '→'
  const side = (t) => t.split(/\s+\+\s+/).map((term) => {
    const m = /^(\d*)\s*(.+)$/.exec(term.trim())
    const k = m[1] ? parseInt(m[1], 10) : 1
    const f = m[2]
    return { k, f, ...parseFormula(f) }
  })
  const left = side(sides[0]), right = side(sides[1])
  const total = (terms) => {
    const t = {}, q = { charge: 0 }
    for (const x of terms) {
      for (const [el, n] of Object.entries(x.counts)) t[el] = (t[el] || 0) + n * x.k
      q.charge += x.charge * x.k
    }
    return [t, q.charge]
  }
  const [tl, ql] = total(left), [tr, qr] = total(right)
  const els = [...new Set([...Object.keys(tl), ...Object.keys(tr)])]
  const diff = els.filter((e) => (tl[e] || 0) !== (tr[e] || 0)).map((e) => `${e}: ${tl[e] || 0} a sinistra, ${tr[e] || 0} a destra`)
  if (ql !== qr) diff.push(`carica: ${ql} a sinistra, ${qr} a destra`)
  const pretty = (terms) => terms.map((x) => (x.k > 1 ? x.k : '') + prettyFormula(x.f)).join(' + ')
  return { text: `${pretty(left)} ${arrow} ${pretty(right)}`, balanced: !diff.length, diff, atoms: els.map((e) => [e, tl[e] || 0, tr[e] || 0]) }
}

export function insertEquation(api, src) {
  const { text } = parseEquation(src)
  return placeAndAdd(api, [{ type: 'text', x: 0, y: 0, text, fontSize: 32, strokeColor: INK }])
}

// ---------------------------------------------------------------- tavola e schede

/** Tavola periodica completa: celle colorate per famiglia, numero atomico e simbolo. */
export function insertPeriodicTable(api) {
  const CW = 64, CH = 70
  const g = uid()
  const sk = []
  for (const e of ELEMENTS) {
    const x = (e.col - 1) * CW
    const y = (e.row - 1) * CH + (e.row >= 8 ? 24 : 0) // lantanidi e attinidi un po' staccati
    sk.push({ type: 'rectangle', x, y, width: CW, height: CH, strokeColor: INK, strokeWidth: 1, backgroundColor: CATEGORIES[e.cat].color, fillStyle: 'solid', groupIds: [g], label: { text: e.sym, fontSize: 24, strokeColor: INK, verticalAlign: 'middle' }, customData: { elemento: e.z } })
    sk.push({ type: 'text', x: x + 5, y: y + 3, text: String(e.z), fontSize: 12, strokeColor: INK, groupIds: [g] })
  }
  // segnaposto di lantanidi e attinidi nel gruppo 3
  sk.push({ type: 'text', x: 2 * CW + 6, y: 5 * CH + 26, text: '57–71', fontSize: 13, strokeColor: INK, groupIds: [g] })
  sk.push({ type: 'text', x: 2 * CW + 6, y: 6 * CH + 26, text: '89–103', fontSize: 13, strokeColor: INK, groupIds: [g] })
  // numeri dei gruppi e dei periodi
  for (let c = 1; c <= 18; c++) {
    const top = ELEMENTS.filter((e) => e.col === c && e.row <= 7).reduce((m, e) => Math.min(m, e.row), 9)
    sk.push({ type: 'text', x: (c - 1) * CW + CW / 2 - 7, y: (top - 1) * CH - 22, text: String(c), fontSize: 14, strokeColor: '#7a88a8', groupIds: [g] })
  }
  for (let r = 1; r <= 7; r++) sk.push({ type: 'text', x: -22, y: (r - 1) * CH + CH / 2 - 10, text: String(r), fontSize: 14, strokeColor: '#7a88a8', groupIds: [g] })
  // legenda delle famiglie, in due colonne sotto la tavola
  Object.values(CATEGORIES).forEach((c, i) => {
    const x = (i % 2) * 300 + 3 * CW, y = 9 * CH + 50 + Math.floor(i / 2) * 30
    sk.push({ type: 'rectangle', x, y, width: 22, height: 22, strokeColor: INK, strokeWidth: 1, backgroundColor: c.color, fillStyle: 'solid', groupIds: [g] })
    sk.push({ type: 'text', x: x + 30, y: y + 1, text: c.label, fontSize: 16, strokeColor: INK, groupIds: [g] })
  })
  return placeAndAdd(api, sk, { select: false })
}

/** Scheda grande di un elemento: numero atomico, simbolo, nome, massa (testi centrati nei riquadri). */
export function insertElementCard(api, e) {
  const g = uid()
  const W = 200
  const box = (y, h, text, fontSize, color = INK) => ({ type: 'rectangle', x: 0, y, width: W, height: h, strokeColor: 'transparent', backgroundColor: 'transparent', groupIds: [g], label: { text, fontSize, strokeColor: color } })
  return placeAndAdd(api, [
    { type: 'rectangle', x: 0, y: 0, width: W, height: 220, strokeColor: INK, strokeWidth: 1, backgroundColor: CATEGORIES[e.cat].color, fillStyle: 'solid', roundness: { type: 3 }, groupIds: [g], customData: { elemento: e.z } },
    { type: 'text', x: 14, y: 10, text: String(e.z), fontSize: 24, strokeColor: INK, groupIds: [g] },
    box(40, 92, e.sym, 64),
    box(130, 40, e.name, 22),
    box(168, 40, e.massText, 18, '#44547a'),
  ])
}

// ---------------------------------------------------------------- vetreria

const LIQ = '#a5d8ff'
export const GLASS = {
  becher: { label: 'Becher', svg: svgWrap(`<path d="M27 52h42v28a6 6 0 0 1-6 6H33a6 6 0 0 1-6-6z" fill="${LIQ}" stroke="none"/><path d="M21 12h54M25 12v68a6 6 0 0 0 6 6h34a6 6 0 0 0 6-6V12M58 32h9M58 44h9M58 56h9" />`) },
  beuta: { label: 'Beuta', svg: svgWrap(`<path d="M27 62h42l10 18a4 4 0 0 1-3.5 6h-55A4 4 0 0 1 17 80z" fill="${LIQ}" stroke="none"/><path d="M36 8h24M39 8v28L16 80a4 4 0 0 0 3.5 6h57a4 4 0 0 0 3.5-6L57 36V8"/>`) },
  provetta: { label: 'Provetta', svg: svgWrap(`<path d="M40 52h16v24a8 8 0 0 1-16 0z" fill="${LIQ}" stroke="none"/><path d="M35 8h26M39 8v68a9 9 0 0 0 18 0V8"/>`) },
  cilindro: { label: 'Cilindro graduato', svg: svgWrap(`<path d="M37 40h22v42H37z" fill="${LIQ}" stroke="none"/><path d="M33 6h30M36 6v76h24V6M26 82h44v7H26zM52 20h8M52 30h8M52 40h8M52 50h8M52 60h8M52 70h8"/>`) },
  pallone: { label: 'Pallone', svg: svgWrap(`<path d="M22 62a26 26 0 0 0 52 0z" fill="${LIQ}" stroke="none"/><path d="M41 6h14M43 6v26a28 28 0 1 0 10 0V6"/>`) },
  imbuto: { label: 'Imbuto', svg: svgWrap('<path d="M12 12h72L55 48v38H41V48z"/>') },
  bunsen: { label: 'Becco Bunsen', svg: svgWrap('<path d="M48 6c-9 11-9 20 0 25 9-5 9-14 0-25z" fill="#ffa94d"/><path d="M48 14c-4 6-4 11 0 14 4-3 4-8 0-14z" fill="#4dabf7" stroke="none"/><path d="M41 32h14v50H41zM24 82h48v8H24zM55 66h12"/>') },
  buretta: { label: 'Buretta', svg: svgWrap(`<path d="M45 30h6v40h-6z" fill="${LIQ}" stroke="none"/><path d="M44 4h8v66h-8zM36 72h24M48 70v6M46 76l2 14 2-14M52 14h4M52 24h4M52 34h4M52 44h4M52 54h4"/>`) },
  pipetta: { label: 'Pipetta', svg: svgWrap(`<ellipse cx="48" cy="42" rx="8" ry="12" fill="${LIQ}"/><path d="M48 4v26M48 54v32l-1 6"/>`) },
  vetrino: { label: 'Vetro d\'orologio', svg: svgWrap('<path d="M10 44q38 26 76 0" />') },
}
export const GLASS_ORDER = Object.keys(GLASS)
for (const k of GLASS_ORDER) Object.assign(GLASS[k], { prefix: '', w: 80, h: 80 })

export const glassPreview = (k) => svgDataURL(GLASS[k].svg)
export const insertGlass = (api, k) => insertSymbol(api, 'chimica', GLASS, k, GLASS[k].label)
