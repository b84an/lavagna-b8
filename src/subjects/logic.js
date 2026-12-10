// Espressioni logiche e tabelle di verità, per Informatica ed Elettronica.
// Operatori: NOT (¬ !), AND (∧ & && ·), NAND, XOR (⊕ ^), OR (∨ | || +), NOR, parentesi.
// Variabili: lettere singole A–Z (al massimo 5).
import { placeAndAdd, tableSkeletons } from './kit.js'

const ALIASES = [
  [/¬|!/g, ' NOT '],
  [/∧|&&|&|·/g, ' AND '],
  [/∨|\|\||\||\+/g, ' OR '],
  [/⊕|\^/g, ' XOR '],
]

function tokenize(src) {
  let s = ` ${src} `
  for (const [re, w] of ALIASES) s = s.replace(re, w)
  s = s.replace(/([()])/g, ' $1 ')
  const out = []
  for (const raw of s.trim().split(/\s+/)) {
    if (!raw) continue
    const t = raw.toUpperCase()
    if (['AND', 'OR', 'NOT', 'XOR', 'NAND', 'NOR', '(', ')', '0', '1'].includes(t)) out.push(t)
    else if (/^[A-Z]$/.test(t)) out.push({ v: t })
    else throw new Error(`Non capisco "${raw}": usa lettere singole (A, B, C…) e AND, OR, NOT, XOR, NAND, NOR`)
  }
  return out
}

/** Analizza l'espressione; restituisce { vars, ev(valori) } oppure lancia un errore leggibile. */
export function parseLogic(src) {
  const toks = tokenize(src)
  if (!toks.length) throw new Error("Scrivi un'espressione, per esempio A AND NOT B")
  let i = 0
  const peek = () => toks[i]
  const take = (t) => (toks[i] === t ? (i++, true) : false)
  // precedenza: NOT > AND/NAND > XOR > OR/NOR
  const prim = () => {
    const t = peek()
    if (t === 'NOT') { i++; const a = prim(); return (e) => !a(e) }
    if (t === '(') {
      i++
      const a = orE()
      if (!take(')')) throw new Error('Manca una parentesi chiusa')
      return a
    }
    if (t === '0' || t === '1') { i++; return () => t === '1' }
    if (t && t.v) { i++; return (e) => e[t.v] }
    throw new Error(t ? `Mi aspettavo una variabile, non "${t}"` : "L'espressione finisce troppo presto")
  }
  const andE = () => {
    let a = prim()
    for (;;) {
      if (take('AND')) { const l = a, r = prim(); a = (e) => l(e) && r(e) }
      else if (take('NAND')) { const l = a, r = prim(); a = (e) => !(l(e) && r(e)) }
      else return a
    }
  }
  const xorE = () => {
    let a = andE()
    while (take('XOR')) { const l = a, r = andE(); a = (e) => l(e) !== r(e) }
    return a
  }
  const orE = () => {
    let a = xorE()
    for (;;) {
      if (take('OR')) { const l = a, r = xorE(); a = (e) => l(e) || r(e) }
      else if (take('NOR')) { const l = a, r = xorE(); a = (e) => !(l(e) || r(e)) }
      else return a
    }
  }
  const ev = orE()
  if (i < toks.length) throw new Error(`Non capisco "${toks[i].v ?? toks[i]}" a questo punto`)
  const vars = [...new Set(toks.filter((t) => t.v).map((t) => t.v))].sort()
  if (vars.length > 5) throw new Error('Al massimo 5 variabili (32 righe)')
  return { vars, ev }
}

/** Righe della tabella di verità: intestazione e una riga per combinazione (0/1). */
export function truthRows(expr, label) {
  const { vars, ev } = parseLogic(expr)
  const rows = [[...vars, label || expr.trim()]]
  for (let n = 0; n < 2 ** vars.length; n++) {
    const env = {}
    vars.forEach((v, k) => { env[v] = Boolean((n >> (vars.length - 1 - k)) & 1) })
    rows.push([...vars.map((v) => (env[v] ? '1' : '0')), ev(env) ? '1' : '0'])
  }
  return rows
}

export function insertTruthTable(api, expr, label) {
  const rows = truthRows(expr, label)
  const nv = rows[0].length - 1
  const lastW = Math.max(90, Math.min(360, rows[0][nv].length * 11 + 30))
  // risultato 1 in verde chiaro, così si legge a colpo d'occhio
  const fills = rows.map((r, i) => (i === 0 ? null : r.map((v, c) => (c === nv ? (v === '1' ? '#d3f9d8' : '#fff5f5') : undefined))))
  return placeAndAdd(api, tableSkeletons(rows, { cellW: 60, cellH: 40, colW: { [nv]: lastW }, fills, fontSize: 18 }))
}
