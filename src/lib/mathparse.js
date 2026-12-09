// Parser di espressioni matematiche senza eval.
// Accetta: + - * / ^ · ×, parentesi, virgola decimale (2,5), moltiplicazione implicita (2x, 3sin(x), (x+1)(x-1)),
// funzioni sin cos tan asin acos atan sqrt radice abs ln log exp floor ceil round sign, costanti pi π e.
const FUNCS = {
  sin: Math.sin, sen: Math.sin, cos: Math.cos, tan: Math.tan, tg: Math.tan,
  asin: Math.asin, arcsin: Math.asin, acos: Math.acos, arccos: Math.acos, atan: Math.atan, arctan: Math.atan,
  sqrt: Math.sqrt, radice: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10, exp: Math.exp,
  floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign,
}
const CONSTS = { pi: Math.PI, 'π': Math.PI, e: Math.E }

function tokenize(src) {
  const s = src.replace(/\s+/g, '').replace(/[·×]/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/²/g, '^2').replace(/³/g, '^3')
  const out = []
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (/[0-9.,]/.test(c)) {
      let j = i
      while (j < s.length && /[0-9.,]/.test(s[j])) j++
      const num = Number(s.slice(i, j).replace(',', '.'))
      if (Number.isNaN(num)) throw new Error(`Numero non valido: ${s.slice(i, j)}`)
      out.push({ t: 'num', v: num })
      i = j
    } else if (/[a-zπ]/i.test(c)) {
      let j = i
      while (j < s.length && /[a-zπ]/i.test(s[j])) j++
      let word = s.slice(i, j).toLowerCase()
      // separa nomi attaccati come "xsin" o "2pix"
      while (word.length) {
        const fn = Object.keys(FUNCS).sort((a, b) => b.length - a.length).find((f) => word.startsWith(f))
        if (fn) { out.push({ t: 'fn', v: fn }); word = word.slice(fn.length); continue }
        if (word.startsWith('pi')) { out.push({ t: 'num', v: Math.PI }); word = word.slice(2); continue }
        const ch = word[0]
        if (ch === 'x') out.push({ t: 'var' })
        else if (CONSTS[ch] !== undefined) out.push({ t: 'num', v: CONSTS[ch] })
        else throw new Error(`Simbolo sconosciuto: "${ch}" (usa la variabile x)`)
        word = word.slice(1)
      }
      i = j
    } else if ('+-*/^()'.includes(c)) {
      out.push({ t: 'op', v: c })
      i++
    } else {
      throw new Error(`Carattere non valido: "${c}"`)
    }
  }
  // moltiplicazione implicita
  const res = []
  for (let k = 0; k < out.length; k++) {
    const a = res[res.length - 1]
    const b = out[k]
    const aEnds = a && (a.t === 'num' || a.t === 'var' || (a.t === 'op' && a.v === ')'))
    const bStarts = b.t === 'num' || b.t === 'var' || b.t === 'fn' || (b.t === 'op' && b.v === '(')
    if (aEnds && bStarts) res.push({ t: 'op', v: '*' })
    res.push(b)
  }
  return res
}

export function compile(src) {
  const toks = tokenize(String(src || ''))
  if (!toks.length) throw new Error('Scrivi una funzione, per esempio x^2 - 1')
  let p = 0
  const peek = () => toks[p]
  const eat = (v) => {
    const t = toks[p]
    if (!t || t.v !== v) throw new Error(v === ')' ? 'Manca una parentesi chiusa' : `Atteso "${v}"`)
    p++
  }
  function expr() {
    let left = term()
    while (peek() && (peek().v === '+' || peek().v === '-')) {
      const op = toks[p++].v
      const r = term()
      const l = left
      left = op === '+' ? (x) => l(x) + r(x) : (x) => l(x) - r(x)
    }
    return left
  }
  function term() {
    let left = unary()
    while (peek() && (peek().v === '*' || peek().v === '/')) {
      const op = toks[p++].v
      const r = unary()
      const l = left
      left = op === '*' ? (x) => l(x) * r(x) : (x) => l(x) / r(x)
    }
    return left
  }
  function unary() {
    if (peek() && peek().v === '-') { p++; const u = unary(); return (x) => -u(x) }
    if (peek() && peek().v === '+') { p++; return unary() }
    return power()
  }
  function power() {
    const base = atom()
    if (peek() && peek().v === '^') {
      p++
      const ex = unary()
      return (x) => Math.pow(base(x), ex(x))
    }
    return base
  }
  function atom() {
    const t = toks[p++]
    if (!t) throw new Error('Espressione incompleta')
    if (t.t === 'num') return () => t.v
    if (t.t === 'var') return (x) => x
    if (t.t === 'fn') {
      const f = FUNCS[t.v]
      if (peek() && peek().v === '(') {
        p++
        const a = expr()
        eat(')')
        return (x) => f(a(x))
      }
      const a = power()
      return (x) => f(a(x))
    }
    if (t.v === '(') {
      const e = expr()
      eat(')')
      return e
    }
    throw new Error(`"${t.v}" fuori posto`)
  }
  const fn = expr()
  if (p < toks.length) throw new Error(`"${toks[p].v}" fuori posto`)
  return fn
}
