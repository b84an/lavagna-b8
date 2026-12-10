// Pannello "Elettronica": componenti, fili, legge di Ohm, codice colori, serie/parallelo, porte logiche.
import { useMemo, useState } from 'react'
import Panel, { Section } from './Panel.jsx'
import {
  PARTS, PART_ORDER, GATES, GATE_EXPR, WIRES, previewOf, insertPart, startWire, insertLedCircuit,
  parseSI, formatSI, ohm, COLORS, MULT, TOL, bandsValue, valueToBands, resistorSvg, insertResistor, insertText,
} from '../subjects/elettronica/elec.js'
import { svgDataURL } from '../subjects/kit.js'
import { insertTruthTable } from '../subjects/logic.js'

export default function ElecPanel({ api, onClose }) {
  const [o, setO] = useState({ V: '9', I: '', R: '220' })
  const [bands, setBands] = useState([2, 2, 1, 2]) // rosso rosso marrone oro = 220 Ω ±5%
  const [rv, setRv] = useState('')
  const [list, setList] = useState('100, 220, 330')

  const res = useMemo(() => {
    const val = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.trim() ? parseSI(v) : null]))
    const bad = Object.entries(o).find(([k, v]) => v.trim() && val[k] == null)
    if (bad) return { error: `Il valore di ${bad[0]} non è un numero (puoi usare k, M, m, µ: 2,2k · 15m)` }
    const filled = Object.values(val).filter((x) => x != null).length
    if (filled !== 2) return { error: 'Scrivi due valori su tre: il terzo lo calcolo io' }
    const r = ohm(val)
    return r ? { r, missing: Object.keys(val).find((k) => val[k] == null) } : { error: 'Con questi valori il calcolo non è possibile' }
  }, [o])

  const sp = useMemo(() => {
    const vals = list.split(/[,;]/).map((x) => x.trim()).filter(Boolean).map(parseSI)
    if (!vals.length || vals.some((x) => x == null || x <= 0)) return null
    return { serie: vals.reduce((a, b) => a + b, 0), parallelo: 1 / vals.reduce((a, b) => a + 1 / b, 0), n: vals.length }
  }, [list])

  const setBand = (i, v) => setBands((b) => b.map((x, j) => (j === i ? Number(v) : x)))
  const fromValue = (s) => {
    setRv(s)
    const b = valueToBands(parseSI(s))
    if (b) setBands((cur) => [...b, cur[3]])
  }
  const rValid = !rv.trim() || valueToBands(parseSI(rv))

  const ohmText = () => {
    const { r, missing } = res
    const f = { V: formatSI(r.V, 'V'), I: formatSI(r.I, 'A'), R: formatSI(r.R, 'Ω') }
    const eq = { V: `V = R · I = ${f.R} · ${f.I} = ${f.V}`, I: `I = V / R = ${f.V} / ${f.R} = ${f.I}`, R: `R = V / I = ${f.V} / ${f.I} = ${f.R}` }[missing]
    return `${eq}\nP = V · I = ${formatSI(r.P, 'W')}`
  }

  return (
    <Panel title="Elettronica" onClose={onClose}>
      <Section title="Componenti" icon="bolt">
        <div className="net-grid">
          {PART_ORDER.map((k) => (
            <button key={k} type="button" className="net-dev" onClick={() => insertPart(api, k)}>
              <img src={previewOf(k)} alt="" width="56" height={Math.min(48, Math.round(56 * (PARTS[k].h / PARTS[k].w)))} style={{ objectFit: 'contain' }} />
              <span>{PARTS[k].label}</span>
            </button>
          ))}
        </div>
        <p className="muted small">Ogni componente riceve un nome (R1, C1, LED1…): doppio clic per aggiungere il valore, per esempio "R1 220 Ω". Per girarlo usa la maniglia di rotazione.</p>
      </Section>

      <Section title="Fili" icon="cable">
        <div className="net-cables">
          {WIRES.map((c) => (
            <button key={c.id} type="button" className="net-cable" onClick={() => { startWire(api, c.id); onClose() }}>
              <svg width="44" height="10" aria-hidden="true"><line x1="2" y1="5" x2="42" y2="5" stroke={c.color} strokeWidth="3" strokeLinecap="round" /></svg>
              <span><strong>{c.label}</strong><small>{c.hint}</small></span>
            </button>
          ))}
        </div>
        <p className="muted small">Trascina da un componente all'altro: il filo resta attaccato. Per gli angoli del circuito usa il "Nodo".</p>
      </Section>

      <Section title="Porte logiche" icon="flow">
        <div className="net-grid">
          {Object.entries(GATES).map(([k, g]) => (
            <button key={k} type="button" className="net-dev" onClick={() => insertPart(api, k)}>
              <img src={previewOf(k)} alt="" width="56" height="35" />
              <span>{g.label}</span>
            </button>
          ))}
        </div>
        <div className="chip-row" aria-label="Tabella di verità di una porta">
          <span className="muted small">Tabella di verità:</span>
          {Object.entries(GATES).map(([k, g]) => (
            <button key={k} type="button" className="chip" onClick={() => insertTruthTable(api, GATE_EXPR[k], `${g.label}`)}>{g.label}</button>
          ))}
        </div>
      </Section>

      <Section title="Legge di Ohm" icon="hash">
        <div className="ohm-row">
          {[['V', 'Tensione (V)'], ['I', 'Corrente (A)'], ['R', 'Resistenza (Ω)']].map(([k, l]) => (
            <label key={k} className="field">{l}<input value={o[k]} onChange={(e) => setO({ ...o, [k]: e.target.value })} placeholder={res.missing === k ? '?' : ''} spellCheck="false" /></label>
          ))}
        </div>
        {res.error ? <p className="net-err">{res.error}</p> : (
          <dl className="net-out">
            <dt>{res.missing}</dt><dd>{formatSI(res.r[res.missing], { V: 'V', I: 'A', R: 'Ω' }[res.missing])}</dd>
            <dt>Potenza</dt><dd>{formatSI(res.r.P, 'W')}</dd>
          </dl>
        )}
        <div className="btn-row">
          <button type="button" className="btn btn--small" disabled={!!res.error} onClick={() => insertText(api, ohmText())}>Scrivi sulla lavagna</button>
          <button type="button" className="btn btn--small btn--ghost" onClick={() => setO({ V: '', I: '', R: '' })}>Svuota</button>
        </div>
      </Section>

      <Section title="Codice colori dei resistori" icon="palette">
        <img className="rcode" src={svgDataURL(resistorSvg(bands))} alt={`Resistore ${formatSI(bandsValue(bands), 'Ω')}`} />
        <div className="rcode-sel">
          {[['1ª cifra', COLORS], ['2ª cifra', COLORS], ['Moltiplicatore', MULT], ['Tolleranza', TOL]].map(([l, opts], i) => (
            <label key={l} className="field">{l}
              <select value={bands[i]} onChange={(e) => setBand(i, e.target.value)}>
                {opts.map(([n], j) => <option key={j} value={j}>{n}</option>)}
              </select>
            </label>
          ))}
        </div>
        <p className="rcode-val"><strong>{formatSI(bandsValue(bands), 'Ω')}</strong> {TOL[bands[3]][2]}</p>
        <label className="field">Oppure scrivi il valore (es. 4,7k)<input value={rv} onChange={(e) => fromValue(e.target.value)} spellCheck="false" /></label>
        {!rValid && <p className="net-err">Con 4 bande servono due cifre significative (es. 47, 4,7k, 220)</p>}
        <button type="button" className="btn btn--small" onClick={() => insertResistor(api, bands)}>Metti il resistore sulla lavagna</button>
      </Section>

      <Section title="Resistenze in serie e in parallelo" icon="hash">
        <label className="field">Valori, separati da virgole<input value={list} onChange={(e) => setList(e.target.value)} spellCheck="false" /></label>
        {sp ? (
          <dl className="net-out">
            <dt>Serie</dt><dd>{formatSI(sp.serie, 'Ω')}</dd>
            <dt>Parallelo</dt><dd>{formatSI(sp.parallelo, 'Ω')}</dd>
          </dl>
        ) : <p className="net-err">Scrivi almeno un valore positivo (puoi usare k e M)</p>}
        <button type="button" className="btn btn--small" disabled={!sp} onClick={() => {
          const vals = list.split(/[,;]/).map((x) => formatSI(parseSI(x.trim()), 'Ω'))
          insertText(api, `Serie: ${vals.join(' + ')} = ${formatSI(sp.serie, 'Ω')}\nParallelo: 1 / (${vals.map((v) => `1/${v}`).join(' + ')}) = ${formatSI(sp.parallelo, 'Ω')}`)
        }}>Scrivi sulla lavagna</button>
      </Section>

      <Section title="Schemi pronti" icon="pages">
        <div className="tile-grid">
          <button type="button" className="tile" onClick={() => { insertLedCircuit(api); onClose() }}>
            <strong>Circuito con LED</strong><small>Generatore, interruttore, resistore e LED in serie</small>
          </button>
        </div>
      </Section>
    </Panel>
  )
}

