// Pannello "Chimica": tavola periodica, schede degli elementi, massa molare, equazioni, vetreria.
import { useMemo, useState } from 'react'
import Panel, { Section } from './Panel.jsx'
import {
  ELEMENTS, CATEGORIES, insertPeriodicTable, insertElementCard, molarMass, insertMolarMass, prettyFormula,
  parseEquation, insertEquation, GLASS, GLASS_ORDER, glassPreview, insertGlass,
} from '../subjects/chimica/chem.js'

const it = (v, d = 2) => v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d })
const attempt = (fn) => { try { return { ok: fn() } } catch (e) { return { error: e.message } } }
const findElement = (q) => {
  const t = q.trim().toLowerCase()
  if (!t) return null
  return ELEMENTS.find((e) => e.sym.toLowerCase() === t || String(e.z) === t) || ELEMENTS.find((e) => e.name.toLowerCase().startsWith(t)) || null
}

export default function ChemPanel({ api, onClose }) {
  const [sel, setSel] = useState(26)
  const [q, setQ] = useState('')
  const [formula, setFormula] = useState('H2SO4')
  const [eq, setEq] = useState('2H2 + O2 -> 2H2O')

  const el = ELEMENTS[sel - 1]
  const found = useMemo(() => findElement(q), [q])
  const mm = useMemo(() => attempt(() => molarMass(formula)), [formula])
  const eqr = useMemo(() => attempt(() => parseEquation(eq)), [eq])

  return (
    <Panel title="Chimica" onClose={onClose}>
      <Section title="Tavola periodica" icon="table">
        <div className="ptable" role="grid" aria-label="Tavola periodica: scegli un elemento">
          {ELEMENTS.map((e) => (
            <button key={e.z} type="button" title={`${e.z} ${e.name}`}
              className={`ptable-cell${e.z === sel ? ' ptable-cell--on' : ''}`}
              style={{ gridRow: e.row + (e.row >= 8 ? 1 : 0), gridColumn: e.col, background: CATEGORIES[e.cat].color }}
              onClick={() => setSel(e.z)}>{e.sym}</button>
          ))}
        </div>
        <label className="field">Cerca per nome, simbolo o numero
          <input value={q} onChange={(ev) => { setQ(ev.target.value); const f = findElement(ev.target.value); if (f) setSel(f.z) }} spellCheck="false" />
        </label>
        {q.trim() && !found && <p className="net-err">Nessun elemento trovato</p>}
        <div className="pcard" style={{ background: CATEGORIES[el.cat].color }}>
          <span className="pcard-z">{el.z}</span>
          <strong className="pcard-sym">{el.sym}</strong>
          <span>{el.name}</span>
          <small>{el.massText} · {CATEGORIES[el.cat].label} · gruppo {el.group}, periodo {el.period}</small>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn--small" onClick={() => insertElementCard(api, el)}>Metti la scheda</button>
          <button type="button" className="btn btn--small btn--ghost" onClick={() => { insertPeriodicTable(api); onClose() }}>Tavola intera</button>
        </div>
      </Section>

      <Section title="Massa molare" icon="hash">
        <label className="field">Formula (es. Ca(OH)2, CuSO4·5H2O)<input value={formula} onChange={(e) => setFormula(e.target.value)} spellCheck="false" /></label>
        {mm.error ? <p className="net-err">{mm.error}</p> : (
          <>
            <p className="chem-big">{prettyFormula(formula)} = <strong>{it(mm.ok.M)} g/mol</strong></p>
            <table className="chem-comp">
              <tbody>
                {mm.ok.rows.map((r) => (
                  <tr key={r.el}><td>{r.el}</td><td>{r.name}</td><td>× {r.n}</td><td>{it(r.m)}</td><td>{it(r.pct, 1)}%</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        <button type="button" className="btn btn--small" disabled={!!mm.error} onClick={() => insertMolarMass(api, formula)}>Scrivi il calcolo sulla lavagna</button>
      </Section>

      <Section title="Equazione chimica" icon="flow">
        <label className="field">Reagenti → prodotti (usa -&gt; per la freccia)<input value={eq} onChange={(e) => setEq(e.target.value)} spellCheck="false" /></label>
        {eqr.error ? <p className="net-err">{eqr.error}</p> : (
          <>
            <p className="chem-big">{eqr.ok.text}</p>
            {eqr.ok.balanced
              ? <p className="chem-ok">✓ Bilanciata</p>
              : <p className="net-err">Non bilanciata — {eqr.ok.diff.join('; ')}</p>}
          </>
        )}
        <button type="button" className="btn btn--small" disabled={!!eqr.error} onClick={() => insertEquation(api, eq)}>Scrivi sulla lavagna</button>
      </Section>

      <Section title="Vetreria di laboratorio" icon="flask">
        <div className="net-grid">
          {GLASS_ORDER.map((k) => (
            <button key={k} type="button" className="net-dev" onClick={() => insertGlass(api, k)}>
              <img src={glassPreview(k)} alt="" width="44" height="44" />
              <span>{GLASS[k].label}</span>
            </button>
          ))}
        </div>
      </Section>
    </Panel>
  )
}
