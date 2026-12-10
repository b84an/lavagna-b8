// Pacchetto "Musica": pentagramma, chiavi, note e pause disegnate qui (niente font musicali
// esterni), scrittura di una melodia con i nomi italiani delle note, tastiera e ascolto.
// Usato da src/panels/MusicPanel.jsx; inserimento e file dei simboli vengono da ../kit.js.
import { INK, svgWrap, svgDataURL, insertSymbol, placeAndAdd, registerSymbols, fileIdOf } from '../kit.js'
import { uid } from '../../lib/elements.js'

export const S = 20 // distanza tra due righe del pentagramma

// ---------------------------------------------------------------- simboli

const head = (cx, cy, open) => `<ellipse cx="${cx}" cy="${cy}" rx="10" ry="7.2" transform="rotate(-20 ${cx} ${cy})" fill="${open ? '#fff' : INK}" stroke-width="${open ? 2.6 : 1}"/>`
// note con gambo: riquadro 36×90; testa in basso (gambo su) o in alto (gambo giù)
const upNote = (open, flag) => svgWrap(`${head(13, 80, open)}<path d="M22.5 78V10"/>${flag ? '<path d="M22.5 10c2 12 13 16 11 32" fill="none" stroke-width="3"/>' : ''}`, 36, 90)
const downNote = (open, flag) => svgWrap(`${head(13, 10, open)}<path d="M3.5 12V80"/>${flag ? '<path d="M3.5 80c2-12 13-16 11-32" fill="none" stroke-width="3"/>' : ''}`, 36, 90)

export const NOTE_KINDS = {
  semibreve: { label: 'Semibreve', w: 28, h: 18, svg: svgWrap('<ellipse cx="14" cy="9" rx="12" ry="7.5" fill="#fff" stroke-width="3.2"/>', 28, 18) },
  'minima-su': { label: 'Minima', w: 36, h: 90, svg: upNote(true, false) },
  'minima-giu': { label: 'Minima', w: 36, h: 90, svg: downNote(true, false) },
  'semiminima-su': { label: 'Semiminima', w: 36, h: 90, svg: upNote(false, false) },
  'semiminima-giu': { label: 'Semiminima', w: 36, h: 90, svg: downNote(false, false) },
  'croma-su': { label: 'Croma', w: 36, h: 90, svg: upNote(false, true) },
  'croma-giu': { label: 'Croma', w: 36, h: 90, svg: downNote(false, true) },
}

// pause: riquadri alti quanto il pentagramma (80), da mettere con l'angolo sulla prima riga
export const RESTS = {
  'pausa-1': { label: 'Pausa di semibreve', w: 30, h: 80, svg: svgWrap(`<rect x="4" y="20" width="22" height="10" fill="${INK}"/>`, 30, 80) },
  'pausa-2': { label: 'Pausa di minima', w: 30, h: 80, svg: svgWrap(`<rect x="4" y="30" width="22" height="10" fill="${INK}"/>`, 30, 80) },
  'pausa-4': { label: 'Pausa di semiminima', w: 30, h: 80, svg: svgWrap('<path d="M10 10l10 13-8 10 10 14c-8-4-14 0-7 9" fill="none" stroke-width="4"/>', 30, 80) },
  'pausa-8': { label: 'Pausa di croma', w: 30, h: 80, svg: svgWrap(`<circle cx="10" cy="30" r="4.5" fill="${INK}"/><path d="M8 34c6 3 11 0 15-5L13 62" fill="none" stroke-width="3"/>`, 30, 80) },
}

// chiavi: riquadro con il pentagramma alle y 25…105 (violino) o 0…80 (basso)
export const CLEFS = {
  violino: {
    label: 'Chiave di violino', w: 44, h: 132, top: 25,
    svg: svgWrap(`<path d="M24 90c-8 0-9-12 0-14 11-2 15 14 7 22-8 8-24 2-24-14 0-18 24-28 26-48 1-14-4-24-8-22-6 3-6 18-2 36l6 70c1 10-12 12-13 4" fill="none" stroke-width="3.4"/><circle cx="17" cy="123" r="4.5" fill="${INK}"/>`, 44, 132),
  },
  basso: {
    label: 'Chiave di basso', w: 48, h: 80, top: 0,
    svg: svgWrap(`<circle cx="9" cy="21" r="6" fill="${INK}"/><path d="M8 20C8 4 36 2 36 22c0 22-16 36-32 46" fill="none" stroke-width="3.4"/><circle cx="43" cy="12" r="3" fill="${INK}"/><circle cx="43" cy="28" r="3" fill="${INK}"/>`, 48, 80),
  },
}

// alterazioni: cy = altezza, nel riquadro, della riga della nota
export const ACCIDENTALS = {
  diesis: { label: 'Diesis', w: 18, h: 44, cy: 22, svg: svgWrap('<path d="M6 4v38M12 2v38" stroke-width="2"/><path d="M2 18l14-5M2 32l14-5" stroke-width="4.5"/>', 18, 44) },
  bemolle: { label: 'Bemolle', w: 16, h: 40, cy: 30, svg: svgWrap('<path d="M3 2v36c6-3 11-7 11-12 0-6-6-7-11-2" fill="none" stroke-width="2.6"/>', 16, 40) },
  bequadro: { label: 'Bequadro', w: 14, h: 44, cy: 22, svg: svgWrap('<path d="M3 2v30M11 12v30" stroke-width="2"/><path d="M3 17l8-4M3 32l8-4" stroke-width="4"/>', 14, 44) },
}

const SYMBOLS = { ...NOTE_KINDS, ...RESTS, ...CLEFS, ...ACCIDENTALS }
for (const s of Object.values(SYMBOLS)) Object.assign(s, { prefix: '', labelPos: 'none' })

export const PALETTE = ['violino', 'basso', 'semibreve', 'minima-su', 'semiminima-su', 'croma-su', 'pausa-1', 'pausa-2', 'pausa-4', 'pausa-8', 'diesis', 'bemolle', 'bequadro']
export const previewOf = (k) => svgDataURL(SYMBOLS[k].svg)
export const labelOf = (k) => SYMBOLS[k].label
export const insertMusicSymbol = (api, k) => insertSymbol(api, 'musica', SYMBOLS, k, '')

// ---------------------------------------------------------------- melodia

const NAMES = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si']
const SEMI = [0, 2, 4, 5, 7, 9, 11]
const DUR = { 1: 4, 2: 2, 4: 1, 8: 0.5 } // in semiminime

/**
 * "do re mi-2 | sol#5-8 p-4 sib" → lista di eventi.
 * Nota: nome italiano, # o b, ottava (1–7, di solito 4), "-" e durata (1, 2, 4, 8; di solito 4),
 * un punto dopo la durata la allunga di metà. "p" è una pausa, "|" una stanghetta.
 */
export function parseMelody(src, defOct = 4) {
  const out = []
  const tokens = String(src).toLowerCase().replace(/\|/g, ' | ').split(/[\s,]+/).filter(Boolean)
  if (!tokens.length) throw new Error('Scrivi qualche nota: do re mi fa sol')
  for (const t of tokens) {
    if (t === '|') { out.push({ bar: true }); continue }
    const m = /^(do|re|mi|fa|sol|la|si|p|pausa)(#|b)?([1-7])?(?:-(1|2|4|8)(\.)?)?$/.exec(t)
    if (!m) throw new Error(`Non capisco "${t}": scrivi per esempio do, re#, sol5, mi-2, p-4`)
    const dur = Number(m[4] || 4)
    const beats = DUR[dur] * (m[5] ? 1.5 : 1)
    if (m[1] === 'p' || m[1] === 'pausa') { out.push({ rest: true, dur, beats }); continue }
    const step = NAMES.indexOf(m[1])
    const oct = m[3] ? Number(m[3]) : defOct
    const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0
    out.push({ step, oct, acc, dur, dot: !!m[5], beats, d: oct * 7 + step, midi: 12 * (oct + 1) + SEMI[step] + acc })
  }
  if (!out.some((e) => e.midi || e.rest)) throw new Error('Mancano le note')
  return out
}

const CLEF_REF = { violino: { bottom: 30, middle: 34, oct: 4 }, basso: { bottom: 18, middle: 22, oct: 3 } } // mi4 / sol2 sulla prima riga
export const defaultOctave = (clef) => CLEF_REF[clef].oct

/** Pentagramma con chiave, tempo e (se c'è) la melodia. */
export function staffSkeletons({ clef = 'violino', time = '4/4', events = [], measures = 4, x0 = 0, y0 = 0 }) {
  const g = uid()
  const sk = []
  const ref = CLEF_REF[clef]
  const C = CLEFS[clef]
  const img = (kind, x, y) => sk.push({ type: 'image', fileId: fileIdOf('musica', kind), status: 'saved', x, y, width: SYMBOLS[kind].w, height: SYMBOLS[kind].h, groupIds: [g], customData: { simbolo: 'musica', tipo: kind } })
  const line = (x, y, pts, w = 1.5) => sk.push({ type: 'line', x, y, points: pts, strokeColor: INK, strokeWidth: w, roughness: 0, groupIds: [g] })
  const yOf = (d) => y0 + 4 * S - (d - ref.bottom) * S / 2

  img(clef, x0 + 8, y0 - C.top)
  let x = x0 + 8 + C.w + 14
  if (time) {
    const [a, b] = time.split('/')
    for (const [n, yy] of [[a, y0 - 6], [b, y0 + 2 * S - 6]]) sk.push({ type: 'text', x, y: yy, text: n, fontSize: 40, strokeColor: INK, groupIds: [g], fontFamily: 2 })
    x += 40
  }
  x += 14
  const beatW = { 6: 80, 4: 62, 3: 54, 2: 44, 1.5: 42, 1: 40, 0.75: 38, 0.5: 36 }
  if (!events.length) {
    for (let i = 0; i < measures; i++) { x += 190; line(x, y0, [[0, 0], [0, 4 * S]], 2) }
  }
  for (const e of events) {
    if (e.bar) { x += 6; line(x, y0, [[0, 0], [0, 4 * S]], 2); x += 22; continue }
    const step = (beatW[e.beats] ?? 40) + (e.dot ? 14 : 0)
    if (e.rest) { img(`pausa-${e.dur}`, x, y0); x += step + 10; continue }
    const ny = yOf(e.d)
    if (e.acc) {
      const k = e.acc > 0 ? 'diesis' : 'bemolle'
      img(k, x, ny - ACCIDENTALS[k].cy)
      x += 22
    }
    // tagli addizionali sotto e sopra il pentagramma
    for (let d = ref.bottom - 2; d >= e.d; d -= 2) line(x - 6, yOf(d), [[0, 0], [38, 0]])
    for (let d = ref.bottom + 10; d <= e.d; d += 2) line(x - 6, yOf(d), [[0, 0], [38, 0]])
    if (e.dur === 1) img('semibreve', x - 1, ny - 9)
    else {
      const up = e.d < ref.middle
      img(`${{ 2: 'minima', 4: 'semiminima', 8: 'croma' }[e.dur]}-${up ? 'su' : 'giu'}`, x, up ? ny - 80 : ny - 10)
    }
    // punto di valore: nello spazio, quindi un po' più su se la nota è su una riga
    if (e.dot) sk.push({ type: 'ellipse', x: x + 30, y: ny - ((e.d - ref.bottom) % 2 === 0 ? 13 : 3), width: 6, height: 6, strokeColor: INK, backgroundColor: INK, fillStyle: 'solid', strokeWidth: 1, groupIds: [g] })
    x += step + 10
  }
  // doppia stanghetta finale e le cinque righe
  if (events.length) { x += 6; line(x, y0, [[0, 0], [0, 4 * S]], 1.5); line(x + 7, y0, [[0, 0], [0, 4 * S]], 4.5); x += 9 }
  for (let i = 0; i < 5; i++) line(x0, y0 + i * S, [[0, 0], [x - x0, 0]], 1.2)
  return sk
}

export function insertStaff(api, opts) {
  registerSymbols(api, 'musica', SYMBOLS)
  return placeAndAdd(api, staffSkeletons(opts), { select: false })
}

/** Tastiera di pianoforte da do, con o senza i nomi dei tasti bianchi. */
export function insertKeyboard(api, { octaves = 2, names = true } = {}) {
  const g = uid()
  const WW = 44, WH = 180, BW = 28, BH = 112
  const sk = []
  const n = octaves * 7 + 1
  for (let i = 0; i < n; i++) {
    sk.push({ type: 'rectangle', x: i * WW, y: 0, width: WW, height: WH, strokeColor: INK, strokeWidth: 1, backgroundColor: '#ffffff', fillStyle: 'solid', roughness: 0, groupIds: [g] })
    if (names) sk.push({ type: 'text', x: i * WW + (NAMES[i % 7].length > 2 ? 7 : 11), y: WH - 30, text: NAMES[i % 7], fontSize: 18, strokeColor: INK, groupIds: [g] })
  }
  for (let i = 0; i < n - 1; i++) {
    if (i % 7 === 2 || i % 7 === 6) continue // niente tasto nero tra mi-fa e si-do
    sk.push({ type: 'rectangle', x: (i + 1) * WW - BW / 2, y: 0, width: BW, height: BH, strokeColor: INK, strokeWidth: 1, backgroundColor: INK, fillStyle: 'solid', roughness: 0, groupIds: [g] })
  }
  return placeAndAdd(api, sk, { select: false })
}

// ---------------------------------------------------------------- ascolto (Web Audio)

let ctx = null
const audio = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)())
export const freqOf = (midi) => 440 * 2 ** ((midi - 69) / 12)

function tone(midi, at, len) {
  const ac = audio()
  const o = ac.createOscillator(), v = ac.createGain()
  o.type = 'triangle'
  o.frequency.value = freqOf(midi)
  v.gain.setValueAtTime(0, at)
  v.gain.linearRampToValueAtTime(0.35, at + 0.02)
  v.gain.exponentialRampToValueAtTime(0.001, at + Math.max(0.15, len * 0.95))
  o.connect(v).connect(ac.destination)
  o.start(at)
  o.stop(at + len + 0.05)
}

export function playNote(midi, len = 0.6) {
  const ac = audio()
  if (ac.state === 'suspended') ac.resume()
  tone(midi, ac.currentTime + 0.01, len)
}

/** Suona la melodia; restituisce la durata in secondi. */
export function playMelody(events, bpm = 96) {
  const ac = audio()
  if (ac.state === 'suspended') ac.resume()
  const q = 60 / bpm
  const t0 = ac.currentTime + 0.05
  let t = t0
  for (const e of events) {
    if (e.bar) continue
    if (!e.rest) tone(e.midi, t, e.beats * q)
    t += e.beats * q
  }
  return t - t0
}

// melodie tradizionali o di pubblico dominio, per provare subito
export const EXAMPLES = [
  { label: 'Scala di do', notes: 'do re mi fa sol la si do5-2' },
  { label: 'Fra Martino', notes: 'do re mi do | do re mi do | mi fa sol-2 | mi fa sol-2' },
  { label: 'Inno alla gioia', notes: 'mi mi fa sol | sol fa mi re | do do re mi | mi-4. re-8 re-2' },
]
