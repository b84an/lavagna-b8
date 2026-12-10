// Pannello "Informatica": diagrammi di flusso ed ER, classe UML, array, tabelle di verità, codice.
import { useMemo, useState } from 'react'
import Panel, { Section } from './Panel.jsx'
import { FLOW, FLOW_ORDER, ER, ER_ORDER, LINKS, insertBlock, startLink, insertIfElse, insertWhile, insertErExample, insertUmlClass, insertArray, insertCode } from '../subjects/informatica/info.js'
import { truthRows, insertTruthTable } from '../subjects/logic.js'

/** Anteprima della forma di un blocco, disegnata come sulla lavagna. */
function Shape({ s }) {
  const st = { fill: s.fill || '#fff', stroke: '#1D2B4F', strokeWidth: 1.5 }
  let el
  if (s.shape === 'ellipse') el = <ellipse cx="30" cy="16" rx="27" ry="13" {...st} />
  else if (s.shape === 'diamond') el = <path d="M30 2 57 16 30 30 3 16Z" {...st} />
  else if (s.shape === 'rectangle') el = <rect x="4" y="5" width="52" height="22" {...st} />
  else if (s.label === 'Sottoprogramma') el = <><rect x="4" y="5" width="52" height="22" {...st} fill="#e3fafc" /><path d="M10 5v22M50 5v22" stroke="#1D2B4F" strokeWidth="1.5" /></>
  else el = <path d="M13 5h44l-10 22H3Z" {...st} fill={s.label === 'Input' ? '#e5dbff' : '#ffe8cc'} />
  return <svg width="60" height="32" viewBox="0 0 60 32" aria-hidden="true">{el}</svg>
}

export default function InfoPanel({ api, onClose }) {
  const [expr, setExpr] = useState('A AND NOT B')
  const [arrName, setArrName] = useState('v')
  const [arrVals, setArrVals] = useState('7, 3, 9, 1, 5')
  const [code, setCode] = useState('for i in range(1, 11):\n    print(i)')
  const [cls, setCls] = useState({ name: 'Studente', attrs: '- nome: String\n- eta: int', methods: '+ saluta(): void' })

  const truth = useMemo(() => {
    try {
      return { rows: truthRows(expr) }
    } catch (e) {
      return { error: e.message }
    }
  }, [expr])

  return (
    <Panel title="Informatica" onClose={onClose}>
      <Section title="Diagramma di flusso" icon="flow">
        <div className="net-grid">
          {FLOW_ORDER.map((k) => (
            <button key={k} type="button" className="net-dev" onClick={() => insertBlock(api, k)}>
              <Shape s={FLOW[k]} />
              <span>{FLOW[k].label}</span>
            </button>
          ))}
        </div>
        <button type="button" className="net-cable net-cable--wide" onClick={() => { startLink(api, 'flusso'); onClose() }}>
          <svg width="44" height="12" aria-hidden="true"><path d="M2 6h36M33 2l6 4-6 4" stroke="#1D2B4F" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span><strong>Freccia del flusso</strong><small>Trascina da un blocco al successivo</small></span>
        </button>
        <p className="muted small">Doppio clic su un blocco per cambiarne il testo; doppio clic su una freccia per scriverci sopra (Sì, No).</p>
      </Section>

      <Section title="Diagramma ER" icon="table">
        <div className="net-grid net-grid--4">
          {ER_ORDER.map((k) => (
            <button key={k} type="button" className="net-dev" onClick={() => insertBlock(api, k)}>
              <Shape s={ER[k]} />
              <span>{ER[k].label}</span>
            </button>
          ))}
        </div>
        <button type="button" className="net-cable net-cable--wide" onClick={() => { startLink(api, 'linea'); onClose() }}>
          <svg width="44" height="12" aria-hidden="true"><path d="M2 6h40" stroke="#1D2B4F" strokeWidth="2.5" strokeLinecap="round" /></svg>
          <span><strong>{LINKS.linea.label}</strong><small>Tra entità, relazioni e attributi</small></span>
        </button>
      </Section>

      <Section title="Schemi pronti" icon="pages">
        <div className="tile-grid">
          <button type="button" className="tile" onClick={() => { insertIfElse(api); onClose() }}>
            <strong>Se… altrimenti</strong><small>Un numero è positivo?</small>
          </button>
          <button type="button" className="tile" onClick={() => { insertWhile(api); onClose() }}>
            <strong>Ciclo mentre</strong><small>Scrive i numeri da 1 a 10</small>
          </button>
          <button type="button" className="tile" onClick={() => { insertErExample(api); onClose() }}>
            <strong>ER: studenti e corsi</strong><small>Entità, relazione, attributi, cardinalità</small>
          </button>
        </div>
      </Section>

      <Section title="Tabella di verità" icon="table">
        <label className="field">
          Espressione
          <input value={expr} onChange={(e) => setExpr(e.target.value)} spellCheck="false" placeholder="(A OR B) AND NOT C" />
        </label>
        <div className="chip-row">
          {['AND', 'OR', 'NOT', 'XOR', 'NAND', 'NOR', '(', ')'].map((op) => (
            <button key={op} type="button" className="chip" onClick={() => setExpr((x) => `${x.trimEnd()} ${op}${op === '(' ? '' : ' '}`.trimStart())}>{op}</button>
          ))}
        </div>
        {truth.error ? (
          <p className="net-err">{truth.error}</p>
        ) : (
          <table className="truth">
            <thead><tr>{truth.rows[0].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
            <tbody>
              {truth.rows.slice(1, 9).map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={j === r.length - 1 ? (v === '1' ? 'on' : 'off') : ''}>{v}</td>)}</tr>)}
            </tbody>
          </table>
        )}
        {!truth.error && truth.rows.length > 9 && <p className="muted small">… e altre {truth.rows.length - 9} righe sulla lavagna.</p>}
        <button type="button" className="btn btn--small" disabled={!!truth.error} onClick={() => insertTruthTable(api, expr)}>Metti la tabella sulla lavagna</button>
      </Section>

      <Section title="Array" icon="hash">
        <div className="inline-2">
          <label className="field">Nome<input value={arrName} onChange={(e) => setArrName(e.target.value)} spellCheck="false" /></label>
          <label className="field">Valori, separati da virgole<input value={arrVals} onChange={(e) => setArrVals(e.target.value)} spellCheck="false" /></label>
        </div>
        <button type="button" className="btn btn--small" disabled={!arrVals.trim()} onClick={() => insertArray(api, arrName, arrVals)}>Metti l'array sulla lavagna</button>
      </Section>

      <Section title="Classe UML" icon="table">
        <label className="field">Nome della classe<input value={cls.name} onChange={(e) => setCls({ ...cls, name: e.target.value })} spellCheck="false" /></label>
        <label className="field">Attributi, uno per riga<textarea rows="3" value={cls.attrs} onChange={(e) => setCls({ ...cls, attrs: e.target.value })} spellCheck="false" /></label>
        <label className="field">Metodi, uno per riga<textarea rows="2" value={cls.methods} onChange={(e) => setCls({ ...cls, methods: e.target.value })} spellCheck="false" /></label>
        <button type="button" className="btn btn--small" disabled={!cls.name.trim()} onClick={() => insertUmlClass(api, cls.name.trim(), cls.attrs, cls.methods)}>Metti la classe sulla lavagna</button>
      </Section>

      <Section title="Codice" icon="code">
        <label className="field">
          Programma
          <textarea className="code-input" rows="5" value={code} onChange={(e) => setCode(e.target.value)} spellCheck="false" onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault()
              const t = e.target, a = t.selectionStart
              setCode(code.slice(0, a) + '    ' + code.slice(t.selectionEnd))
              requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = a + 4 })
            }
          }} />
        </label>
        <button type="button" className="btn btn--small" disabled={!code.trim()} onClick={() => insertCode(api, code)}>Metti il codice sulla lavagna</button>
      </Section>
    </Panel>
  )
}
