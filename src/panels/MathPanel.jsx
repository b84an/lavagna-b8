import { useEffect, useMemo, useState } from 'react'
import katex from 'katex'
import Panel, { Section } from './Panel.jsx'
import { Icon } from '../icons.jsx'
import { compile } from '../lib/mathparse.js'
import { CM } from '../lib/backgrounds.js'
import { insertSkeletons, insertWidget, uid, updateElement } from '../lib/elements.js'
import { isWidget } from '../widgets.jsx'

const CURVE_COLORS = ['#1971c2', '#e03131', '#2f9e44', '#9c36b5', '#f08c00']

const PRESETS = [
  ['Frazione', '\\frac{a}{b}'],
  ['Potenza', 'x^{2}'],
  ['Radice', '\\sqrt{x}'],
  ['Equazione', 'ax^2+bx+c=0'],
  ['Soluzioni', 'x_{1,2}=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}'],
  ['Pitagora', 'a^2+b^2=c^2'],
  ['Sistema', '\\begin{cases} x+y=5 \\\\ x-y=1 \\end{cases}'],
  ['Area cerchio', 'A=\\pi r^2'],
  ['Somma', '\\sum_{i=1}^{n} i=\\frac{n(n+1)}{2}'],
  ['Limite', '\\lim_{x\\to 0}\\frac{\\sin x}{x}=1'],
  ['Integrale', '\\int_a^b f(x)\\,dx'],
  ['Proporzione', 'a:b=c:d'],
]

const GEO = [
  ['ruler', 'Righello', 'ruler', 'Trascina lungo il bordo per tracciare'],
  ['square', 'Squadra', 'square', 'Angolo retto e cateti graduati'],
  ['protractor', 'Goniometro', 'protractor', 'Misura e disegna angoli'],
  ['compass', 'Compasso', 'compass', 'Archi e cerchi di raggio preciso'],
]

export default function MathPanel({ api, onClose, tools, toggleTool, setBackground, selected }) {
  const [fx, setFx] = useState('x^2 - 3')
  const [xmin, setXmin] = useState(-6)
  const [xmax, setXmax] = useState(6)
  const [unit, setUnit] = useState(1)
  const [plotErr, setPlotErr] = useState('')
  const [latex, setLatex] = useState('\\frac{3}{4}+\\frac{1}{4}=1')
  const [nl, setNl] = useState({ from: -5, to: 5, step: 1 })

  const selFormula = selected && isWidget(selected) && selected.customData?.widget === 'formula' ? selected : null
  useEffect(() => {
    if (selFormula) setLatex(selFormula.customData.latex)
  }, [selFormula?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const preview = useMemo(() => {
    try {
      return { html: katex.renderToString(latex, { displayMode: true, throwOnError: true, trust: false, strict: 'ignore' }), err: '' }
    } catch (e) {
      return { html: '', err: e.message.replace('KaTeX parse error: ', '') }
    }
  }, [latex])

  const plot = () => {
    const exprs = fx.split(/;|\n/).map((s) => s.trim()).filter(Boolean)
    let fns
    try {
      fns = exprs.map(compile)
    } catch (e) {
      setPlotErr(e.message)
      return
    }
    setPlotErr('')
    const a = Math.min(+xmin, +xmax), b = Math.max(+xmin, +xmax)
    const u = CM * unit
    const ylim = 7
    const gid = uid()
    const g = { groupIds: [gid], roughness: 0 }
    const sk = []
    const ax = { strokeColor: '#1D2B4F', strokeWidth: 2, ...g }
    sk.push({ type: 'arrow', x: (a - 0.5) * u, y: 0, points: [[0, 0], [(b - a + 1) * u, 0]], endArrowhead: 'triangle', ...ax })
    sk.push({ type: 'arrow', x: 0, y: ylim * u, points: [[0, 0], [0, -2 * ylim * u]], endArrowhead: 'triangle', ...ax })
    sk.push({ type: 'text', x: (b + 0.6) * u, y: 6, text: 'x', fontSize: 20, strokeColor: '#1D2B4F', ...g })
    sk.push({ type: 'text', x: 8, y: -ylim * u - 8, text: 'y', fontSize: 20, strokeColor: '#1D2B4F', ...g })
    const tick = { strokeColor: '#1D2B4F', strokeWidth: 1, ...g }
    const every = (b - a) > 16 ? 2 : 1
    for (let i = Math.ceil(a); i <= Math.floor(b); i += 1) {
      if (i === 0 || i % every) continue
      sk.push({ type: 'line', x: i * u, y: -5, points: [[0, 0], [0, 10]], ...tick })
      sk.push({ type: 'text', x: i * u - 6, y: 9, text: String(i).replace('-', '−'), fontSize: 14, strokeColor: '#4a5878', ...g })
    }
    for (let j = -ylim + 1; j < ylim; j++) {
      if (j === 0 || j % every) continue
      sk.push({ type: 'line', x: -5, y: -j * u, points: [[0, 0], [10, 0]], ...tick })
      sk.push({ type: 'text', x: -26, y: -j * u - 9, text: String(j).replace('-', '−'), fontSize: 14, strokeColor: '#4a5878', ...g })
    }
    sk.push({ type: 'text', x: -18, y: 6, text: '0', fontSize: 14, strokeColor: '#4a5878', ...g })
    fns.forEach((f, k) => {
      const color = CURVE_COLORS[k % CURVE_COLORS.length]
      const N = 400
      let seg = []
      const flush = () => {
        if (seg.length > 1) {
          const [x0, y0] = seg[0]
          sk.push({ type: 'line', x: x0, y: y0, points: seg.map(([x, y]) => [x - x0, y - y0]), strokeColor: color, strokeWidth: 3, ...g })
        }
        seg = []
      }
      let prev = null
      for (let i = 0; i <= N; i++) {
        const x = a + ((b - a) * i) / N
        const y = f(x)
        if (!Number.isFinite(y) || Math.abs(y) > ylim) { flush(); prev = null; continue }
        if (prev !== null && Math.abs(y - prev) > ylim) flush() // discontinuità (es. 1/x)
        seg.push([x * u, -y * u])
        prev = y
      }
      flush()
      sk.push({ type: 'text', x: (b - 2.5) * u, y: (-ylim + 0.6 + k * 0.8) * u, text: `y = ${exprs[k]}`, fontSize: 18, strokeColor: color, ...g })
    })
    insertSkeletons(api, sk)
  }

  const numberLine = () => {
    const from = +nl.from, to = +nl.to, step = Math.abs(+nl.step) || 1
    if (!(to > from)) return
    const n = Math.round((to - from) / step)
    if (n > 60) return
    const u = Math.max(CM, Math.min(3 * CM, 900 / n))
    const gid = uid()
    const g = { groupIds: [gid], roughness: 0, strokeColor: '#1D2B4F' }
    const sk = [{ type: 'arrow', x: -20, y: 0, points: [[0, 0], [n * u + 50, 0]], endArrowhead: 'triangle', strokeWidth: 2, ...g }]
    for (let i = 0; i <= n; i++) {
      const v = +(from + i * step).toFixed(4)
      sk.push({ type: 'line', x: i * u, y: -10, points: [[0, 0], [0, 20]], strokeWidth: 2, ...g })
      const label = String(v).replace('.', ',').replace('-', '−')
      sk.push({ type: 'text', x: i * u - label.length * 5, y: 16, text: label, fontSize: 18, ...g })
    }
    insertSkeletons(api, sk)
  }

  const insertFormula = () => {
    if (preview.err) return
    const lines = (latex.match(/\\\\/g) || []).length + 1
    const w = Math.min(900, Math.max(160, latex.length * 13))
    const h = Math.max(90, 70 * lines)
    if (selFormula) updateElement(api, selFormula.id, { customData: { ...selFormula.customData, latex } })
    else insertWidget(api, 'formula', { latex, color: api.getAppState().currentItemStrokeColor }, w, h)
  }

  return (
    <Panel title="Matematica" onClose={onClose}>
      <Section title="Strumenti da disegno" icon="ruler">
        <div className="tile-grid">
          {GEO.map(([id, label, icon, hint]) => (
            <button key={id} type="button" className={`tile ${tools[id] ? 'tile--on' : ''}`} onClick={() => toggleTool(id)} aria-pressed={!!tools[id]}>
              <Icon name={icon} size={26} />
              <strong>{label}</strong>
              <small>{hint}</small>
            </button>
          ))}
        </div>
        <button type="button" className="btn btn--ghost" onClick={() => setBackground('cartesiano')}>Usa lo sfondo con il piano cartesiano</button>
      </Section>

      <Section title="Grafico di funzione" icon="graph">
        <label className="field">
          <span>y = (più funzioni separate da ;)</span>
          <input value={fx} onChange={(e) => setFx(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && plot()} spellCheck={false} />
        </label>
        <div className="chip-row">
          {['2x+1', 'x^2-3', 'x^3-3x', 'sin(x)', '1/x', 'radice(x)', 'abs(x)-2'].map((f) => (
            <button key={f} type="button" className="chip" onClick={() => setFx(f)}>{f}</button>
          ))}
        </div>
        <div className="row3">
          <label className="field"><span>x da</span><input type="number" value={xmin} onChange={(e) => setXmin(e.target.value)} /></label>
          <label className="field"><span>a</span><input type="number" value={xmax} onChange={(e) => setXmax(e.target.value)} /></label>
          <label className="field"><span>1 unità</span>
            <select value={unit} onChange={(e) => setUnit(+e.target.value)}>
              <option value={0.5}>5 mm</option><option value={1}>1 cm</option><option value={2}>2 cm</option>
            </select>
          </label>
        </div>
        {plotErr && <p className="error">{plotErr}</p>}
        <button type="button" className="btn btn--primary" onClick={plot}>Disegna il grafico</button>
        <p className="muted small">Il grafico diventa parte della lavagna: puoi spostarlo, colorarlo e scriverci sopra.</p>
      </Section>

      <Section title={selFormula ? 'Modifica la formula selezionata' : 'Formula'} icon="sigma">
        <div className="chip-row">
          {PRESETS.map(([l, t]) => <button key={l} type="button" className="chip" onClick={() => setLatex(t)}>{l}</button>)}
        </div>
        <label className="field">
          <span>Scrivi in LaTeX</span>
          <textarea rows={3} value={latex} onChange={(e) => setLatex(e.target.value)} spellCheck={false} className="mono" />
        </label>
        <div className="formula-preview" aria-live="polite">
          {preview.err ? <span className="error">{preview.err}</span> : <div dangerouslySetInnerHTML={{ __html: preview.html }} />}
        </div>
        <button type="button" className="btn btn--primary" disabled={!!preview.err} onClick={insertFormula}>
          {selFormula ? 'Aggiorna la formula' : 'Inserisci la formula'}
        </button>
      </Section>

      <Section title="Frazioni da manipolare" icon="pie">
        <p className="muted small">Una torta o una barra con numeratore e denominatore da cambiare in classe: clicca la frazione sulla lavagna, poi usa + e −.</p>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => insertWidget(api, 'fraction', { n: 3, d: 4, mode: 'pie', color: 0 }, 380, 180)}>Torta</button>
          <button type="button" className="btn" onClick={() => insertWidget(api, 'fraction', { n: 2, d: 5, mode: 'bar', color: 1 }, 460, 150)}>Barra</button>
        </div>
      </Section>

      <Section title="Retta dei numeri" icon="line">
        <div className="row3">
          <label className="field"><span>Da</span><input type="number" value={nl.from} onChange={(e) => setNl({ ...nl, from: e.target.value })} /></label>
          <label className="field"><span>A</span><input type="number" value={nl.to} onChange={(e) => setNl({ ...nl, to: e.target.value })} /></label>
          <label className="field"><span>Passo</span><input type="number" step="0.1" value={nl.step} onChange={(e) => setNl({ ...nl, step: e.target.value })} /></label>
        </div>
        <button type="button" className="btn" onClick={numberLine}>Disegna la retta</button>
      </Section>
    </Panel>
  )
}
