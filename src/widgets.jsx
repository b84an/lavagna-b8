// Widget interattivi incorporati nella lavagna (elementi "embeddable" con link WIDGET_PREFIX).
import katex from 'katex'
import { useMemo } from 'react'
import { WIDGET_PREFIX, updateElement } from './lib/elements.js'

export const widgetApi = { current: null }

export function isWidget(el) {
  return typeof el?.link === 'string' && el.link.startsWith(WIDGET_PREFIX)
}

// ---------------------------------------------------------------- pagine web scalate
// Una pagina incorporata viene mostrata come su uno schermo largo PAGE_W pixel e poi
// rimpicciolita per entrare nel riquadro: si vede tutta, non solo un angolo. Lo zoom si
// cambia dalla barra che compare sopra la pagina selezionata (WebZoomBar).

export const PAGE_W = 1280
export const WEB_ZOOMS = [0.25, 0.33, 0.4, 0.5, 0.6, 0.67, 0.75, 0.85, 1, 1.25, 1.5, 2]
const VIDEO_RE = /(youtube\.com|youtu\.be|vimeo\.com)/i

/** Pagine web da scalare: tutto tranne i widget e i video (che si adattano da soli). */
export function isScaledWeb(el) {
  return el?.type === 'embeddable' && typeof el.link === 'string' && /^https:\/\//i.test(el.link) && !isWidget(el) && !VIDEO_RE.test(el.link)
}

/** Zoom della pagina: quello scelto, altrimenti quanto basta a mostrarla tutta in larghezza. */
export function webZoomOf(el) {
  const z = el.customData?.webZoom
  if (typeof z === 'number' && z > 0) return z
  if (/openstreetmap\.org/i.test(el.link)) return 1 // le mappe si adattano già al riquadro
  return fitZoom(el)
}

export function fitZoom(el) {
  return Math.max(0.25, Math.min(1, el.width / PAGE_W))
}

function sameOriginAllowed(link) {
  try {
    // allow-same-origin solo per siti esterni: per la lavagna stessa sarebbe una via di fuga dal sandbox
    return new URL(link).host !== window.location.host
  } catch {
    return false
  }
}

function ScaledWeb({ el }) {
  const z = webZoomOf(el)
  const pct = `${100 / z}%`
  return (
    <div className="web-scaled">
      <iframe
        src={el.link}
        title="Pagina web incorporata"
        style={{ width: pct, height: pct, transform: `scale(${z})` }}
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        sandbox={`${sameOriginAllowed(el.link) ? 'allow-same-origin ' : ''}allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation allow-downloads`}
      />
    </div>
  )
}

export function renderWidget(el) {
  if (isScaledWeb(el)) return <ScaledWeb el={el} />
  if (!isWidget(el)) return null
  const d = el.customData || {}
  if (d.widget === 'formula') return <FormulaWidget el={el} />
  if (d.widget === 'fraction') return <FractionWidget el={el} />
  return <div className="widget widget--unknown">Elemento non riconosciuto</div>
}

function FormulaWidget({ el }) {
  const d = el.customData
  const html = useMemo(() => {
    try {
      return katex.renderToString(d.latex || '', { displayMode: true, throwOnError: false, trust: false, strict: 'ignore' })
    } catch {
      return ''
    }
  }, [d.latex])
  return (
    <div
      className="widget widget--formula"
      style={{ color: d.color || '#1e1e1e', fontSize: `${Math.max(12, el.height * 0.3)}px` }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

const FR_COLORS = ['#2f7fd8', '#e8590c', '#2b8a3e', '#c2255c', '#7048e8']

function FractionWidget({ el }) {
  const d = el.customData
  const n = Math.max(0, Math.min(d.n ?? 1, 48))
  const den = Math.max(1, Math.min(d.d ?? 4, 24))
  const color = FR_COLORS[(d.color ?? 0) % FR_COLORS.length]
  const set = (patch) => widgetApi.current && updateElement(widgetApi.current, el.id, { customData: { ...d, ...patch } })
  const wholes = Math.max(1, Math.ceil(n / den))
  const shapes = []
  for (let w = 0; w < wholes; w++) {
    const filled = Math.min(den, Math.max(0, n - w * den))
    shapes.push(d.mode === 'bar' ? <Bar key={w} den={den} filled={filled} color={color} /> : <Pie key={w} den={den} filled={filled} color={color} />)
  }
  return (
    <div className="widget widget--fraction">
      <div className="fr-shapes">{shapes}</div>
      <div className="fr-side">
        <div className="fr-num">
          <button type="button" aria-label="Diminuisci il numeratore" onClick={() => set({ n: Math.max(0, n - 1) })}>−</button>
          <span>{n}</span>
          <button type="button" aria-label="Aumenta il numeratore" onClick={() => set({ n: Math.min(48, n + 1) })}>+</button>
        </div>
        <div className="fr-bar" />
        <div className="fr-num">
          <button type="button" aria-label="Diminuisci il denominatore" onClick={() => set({ d: Math.max(1, den - 1) })}>−</button>
          <span>{den}</span>
          <button type="button" aria-label="Aumenta il denominatore" onClick={() => set({ d: Math.min(24, den + 1) })}>+</button>
        </div>
        <button type="button" className="fr-mode" onClick={() => set({ mode: d.mode === 'bar' ? 'pie' : 'bar' })}>
          {d.mode === 'bar' ? 'Torta' : 'Barra'}
        </button>
        <span className="fr-dec">{(n / den).toLocaleString('it-IT', { maximumFractionDigits: 3 })}</span>
      </div>
    </div>
  )
}

function Pie({ den, filled, color }) {
  const r = 46
  const slices = []
  for (let i = 0; i < den; i++) {
    const a0 = (i / den) * Math.PI * 2 - Math.PI / 2
    const a1 = ((i + 1) / den) * Math.PI * 2 - Math.PI / 2
    const large = a1 - a0 > Math.PI ? 1 : 0
    const p = den === 1
      ? `M50 4 A46 46 0 1 1 49.99 4 Z`
      : `M50 50 L${50 + r * Math.cos(a0)} ${50 + r * Math.sin(a0)} A${r} ${r} 0 ${large} 1 ${50 + r * Math.cos(a1)} ${50 + r * Math.sin(a1)} Z`
    slices.push(<path key={i} d={p} fill={i < filled ? color : '#fff'} stroke="#1D2B4F" strokeWidth="1.5" />)
  }
  return <svg viewBox="0 0 100 100" className="fr-shape">{slices}</svg>
}

function Bar({ den, filled, color }) {
  const w = 100 / den
  return (
    <svg viewBox="0 0 102 30" className="fr-shape fr-shape--bar">
      {Array.from({ length: den }, (_, i) => (
        <rect key={i} x={1 + i * w} y="1" width={w} height="28" fill={i < filled ? color : '#fff'} stroke="#1D2B4F" strokeWidth="1.2" />
      ))}
    </svg>
  )
}
