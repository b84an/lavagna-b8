// Pacchetto "Informatica": diagrammi di flusso, diagrammi ER, classe UML, array, codice.
// Usato da src/panels/InfoPanel.jsx; simboli e collegamenti vengono da ../kit.js.
import { INK, MONO, svgWrap, insertSymbol, startConnector, placeAndAdd, symbolSkeletons, registerSymbols, tableSkeletons } from '../kit.js'
import { uid } from '../../lib/elements.js'

// Blocchi dei diagrammi di flusso. Le forme di Excalidraw (ellisse, rettangolo, rombo) tengono
// il testo dentro e si allargano da sole; parallelogramma e sottoprogramma non esistono tra le
// forme, quindi sono immagini con il testo sopra.
export const FLOW = {
  inizio: { label: 'Inizio', shape: 'ellipse', w: 160, h: 64, fill: '#d3f9d8', text: 'Inizio' },
  fine: { label: 'Fine', shape: 'ellipse', w: 160, h: 64, fill: '#ffe3e3', text: 'Fine' },
  istruzione: { label: 'Istruzione', shape: 'rectangle', w: 220, h: 70, fill: '#e7f5ff', text: 'x ← x + 1' },
  decisione: { label: 'Decisione', shape: 'diamond', w: 220, h: 120, fill: '#fff3bf', text: 'x > 0 ?' },
  input: {
    label: 'Input', w: 220, h: 70, labelPos: 'inside', text: 'Leggi x',
    svg: svgWrap('<path d="M34 3H217L186 67H3Z" fill="#e5dbff"/>', 220, 70, 2),
  },
  output: {
    label: 'Output', w: 220, h: 70, labelPos: 'inside', text: 'Scrivi x',
    svg: svgWrap('<path d="M34 3H217L186 67H3Z" fill="#ffe8cc"/>', 220, 70, 2),
  },
  sotto: {
    label: 'Sottoprogramma', w: 220, h: 70, labelPos: 'inside', text: 'Calcola()',
    svg: svgWrap('<rect x="3" y="3" width="214" height="64" fill="#e3fafc"/><path d="M19 3v64M201 3v64"/>', 220, 70, 2),
  },
}
export const FLOW_ORDER = ['inizio', 'fine', 'istruzione', 'decisione', 'input', 'output', 'sotto']

export const ER = {
  entita: { label: 'Entità', shape: 'rectangle', w: 170, h: 70, fill: '#e7f5ff', text: 'Studente' },
  relazione: { label: 'Relazione', shape: 'diamond', w: 180, h: 100, fill: '#fff3bf', text: 'Frequenta' },
  attributo: { label: 'Attributo', shape: 'ellipse', w: 150, h: 56, fill: '#ffffff', text: 'nome', fontSize: 18 },
  chiave: { label: 'Chiave', shape: 'ellipse', w: 150, h: 56, fill: '#ffe8cc', text: 'id 🔑', fontSize: 18 },
}
export const ER_ORDER = ['entita', 'relazione', 'attributo', 'chiave']

const SYMBOLS = { ...FLOW, ...ER }

export const LINKS = {
  flusso: { id: 'flusso', label: 'Freccia del flusso', color: INK, end: 'arrow' },
  linea: { id: 'linea', label: 'Collegamento ER', color: INK },
}

export const insertBlock = (api, kind) => insertSymbol(api, 'info', SYMBOLS, kind, SYMBOLS[kind].text)
export const startLink = (api, id) => startConnector(api, LINKS[id])

// ---------------------------------------------------------------- schemi pronti

function block(kind, x, y, text, id = uid()) {
  return { id, sk: symbolSkeletons('info', kind, SYMBOLS[kind], x - (SYMBOLS[kind].w ?? 80) / 2, y, text, id) }
}

function build(api, blocks, links) {
  registerSymbols(api, 'info', SYMBOLS)
  return placeAndAdd(api, blocks.flatMap((b) => b.sk), { select: false, links })
}

/** Se… altrimenti: legge un numero e dice se è positivo. */
export function insertIfElse(api) {
  const F = LINKS.flusso
  const b = {
    start: block('inizio', 0, 0, 'Inizio'),
    read: block('input', 0, 110, 'Leggi x'),
    dec: block('decisione', 0, 230, 'x > 0 ?'),
    yes: block('output', -230, 410, 'Scrivi "positivo"'),
    no: block('output', 230, 410, 'Scrivi "non positivo"'),
    end: block('fine', 0, 560, 'Fine'),
  }
  return build(api, Object.values(b), [
    [b.start.id, b.read.id, F], [b.read.id, b.dec.id, F],
    [b.dec.id, b.yes.id, F, 'Sì'], [b.dec.id, b.no.id, F, 'No'],
    [b.yes.id, b.end.id, F], [b.no.id, b.end.id, F],
  ])
}

/** Ciclo "mentre": scrive i numeri da 1 a 10. */
export function insertWhile(api) {
  const F = LINKS.flusso
  const b = {
    start: block('inizio', 0, 0, 'Inizio'),
    init: block('istruzione', 0, 110, 'i ← 1'),
    dec: block('decisione', 0, 230, 'i ≤ 10 ?'),
    out: block('output', 330, 255, 'Scrivi i'),
    inc: block('istruzione', 330, 400, 'i ← i + 1'),
    end: block('fine', 0, 430, 'Fine'),
  }
  return build(api, Object.values(b), [
    [b.start.id, b.init.id, F], [b.init.id, b.dec.id, F],
    [b.dec.id, b.out.id, F, 'Sì'], [b.out.id, b.inc.id, F], [b.inc.id, b.dec.id, F],
    [b.dec.id, b.end.id, F, 'No'],
  ])
}

/** Diagramma ER: Studente frequenta Corso. */
export function insertErExample(api) {
  const L = LINKS.linea
  const b = {
    stu: block('entita', 0, 120, 'Studente'),
    rel: block('relazione', 300, 105, 'Frequenta'),
    cor: block('entita', 600, 120, 'Corso'),
    s1: block('chiave', -120, 0, 'matricola 🔑'),
    s2: block('attributo', 110, 0, 'nome'),
    s3: block('attributo', 0, 260, 'classe'),
    c1: block('chiave', 500, 0, 'codice 🔑'),
    c2: block('attributo', 720, 0, 'titolo'),
    c3: block('attributo', 600, 260, 'ore'),
  }
  return build(api, Object.values(b), [
    [b.stu.id, b.rel.id, L, '(1,N)'], [b.rel.id, b.cor.id, L, '(0,N)'],
    [b.s1.id, b.stu.id, L], [b.s2.id, b.stu.id, L], [b.s3.id, b.stu.id, L],
    [b.c1.id, b.cor.id, L], [b.c2.id, b.cor.id, L], [b.c3.id, b.cor.id, L],
  ])
}

/** Classe UML: nome, attributi, metodi in tre scomparti. */
export function insertUmlClass(api, name, attrs, methods) {
  const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean)
  const a = lines(attrs), m = lines(methods)
  const all = [name, ...a, ...m]
  // Comic Shanns a 18 px è largo circa 11 px per carattere: margine abbondante per i bordi interni
  const w = Math.max(240, Math.min(640, Math.max(...all.map((x) => x.length)) * 13 + 60))
  const g = uid()
  const box = (y, h, text, fill, bold) => ({
    type: 'rectangle', x: 0, y, width: w, height: h, strokeColor: INK, strokeWidth: 1, backgroundColor: fill, fillStyle: 'solid', groupIds: [g],
    label: { text, fontSize: bold ? 22 : 18, strokeColor: INK, textAlign: bold ? 'center' : 'left', ...(bold ? {} : { fontFamily: MONO }) },
  })
  const hA = Math.max(1, a.length) * 26 + 20, hM = Math.max(1, m.length) * 26 + 20
  return placeAndAdd(api, [
    box(0, 52, name, '#e7f5ff', true),
    box(52, hA, a.join('\n') || ' ', '#ffffff'),
    box(52 + hA, hM, m.join('\n') || ' ', '#ffffff'),
  ])
}

// ---------------------------------------------------------------- strumenti

/** Array: celle con i valori e, sotto, gli indici. */
export function insertArray(api, name, values) {
  const vals = values.split(/[,;]/).map((x) => x.trim()).filter((x) => x !== '')
  if (!vals.length) return null
  const cellW = Math.max(56, Math.min(160, Math.max(...vals.map((v) => v.length)) * 13 + 24))
  const sk = tableSkeletons([vals], { header: false, cellW, cellH: 56, fontSize: 22, x: 0, y: 0, fill: '#fff9db' })
  const g = sk[0].groupIds[0]
  vals.forEach((_, i) => sk.push({ type: 'text', x: i * cellW + cellW / 2 - 6, y: 62, text: String(i), fontSize: 16, strokeColor: '#7a88a8', groupIds: [g] }))
  if (name.trim()) sk.push({ type: 'text', x: -10 - name.trim().length * 14, y: 14, text: name.trim(), fontSize: 24, strokeColor: INK, groupIds: [g] })
  return placeAndAdd(api, sk)
}

/** Blocco di codice: carattere a spaziatura fissa su fondo chiaro. */
export function insertCode(api, code) {
  const text = code.replace(/\t/g, '    ').replace(/\s+$/, '')
  if (!text) return null
  const lines = text.split('\n')
  const w = Math.max(...lines.map((l) => l.length)) * 12.2 + 40, h = lines.length * 27 + 32
  const g = uid()
  return placeAndAdd(api, [
    { type: 'rectangle', x: 0, y: 0, width: w, height: h, strokeColor: '#dfe5f0', strokeWidth: 1, backgroundColor: '#f8f9fa', fillStyle: 'solid', roundness: { type: 3 }, groupIds: [g] },
    { type: 'text', x: 20, y: 16, text, fontSize: 20, fontFamily: MONO, strokeColor: INK, groupIds: [g] },
  ])
}
