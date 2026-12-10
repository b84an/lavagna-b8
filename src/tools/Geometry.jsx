// Strumenti di geometria sovrapposti alla lavagna, in coordinate di scena: righello, squadra,
// goniometro e compasso. Si trascinano, si ruotano e disegnano veri elementi Excalidraw.
import { useRef, useState } from 'react'
import { convertToExcalidrawElements } from '@excalidraw/excalidraw'
import { CM } from '../lib/backgrounds.js'
import { addElements, withDefaults } from '../lib/elements.js'

const DEG = Math.PI / 180

function rot(x, y, a) {
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) }
}

/** Da evento puntatore a coordinate di scena. */
function eventToScene(e, view, host) {
  const r = host.getBoundingClientRect()
  return { x: (e.clientX - r.left) / view.zoom - view.scrollX, y: (e.clientY - r.top) / view.zoom - view.scrollY }
}

function snapAngle(a) {
  const d = a / DEG
  const near = Math.round(d / 15) * 15
  return Math.abs(d - near) < 2.5 ? near * DEG : a
}

function strokeStyle(api) {
  const s = api.getAppState()
  return { strokeColor: s.currentItemStrokeColor, strokeWidth: s.currentItemStrokeWidth || 0.7, roughness: 0, opacity: s.currentItemOpacity ?? 100 }
}

function insertPolyline(api, pts) {
  if (pts.length < 2) return
  const [x0, y0] = [pts[0].x, pts[0].y]
  const [el] = convertToExcalidrawElements([
    withDefaults({ type: 'line', x: x0, y: y0, points: pts.map((p) => [p.x - x0, p.y - y0]), ...strokeStyle(api) }),
  ])
  addElements(api, [el], { select: false })
}

/** Drag generico con cattura del puntatore. */
function useDrag() {
  const st = useRef(null)
  return (e, onMove, onEnd) => {
    e.preventDefault()
    e.stopPropagation()
    const target = e.currentTarget
    try { target.setPointerCapture(e.pointerId) } catch { /* puntatore non catturabile */ }
    st.current = { onMove, onEnd }
    const move = (ev) => st.current?.onMove(ev)
    const up = (ev) => {
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', up)
      target.removeEventListener('pointercancel', up)
      st.current?.onEnd?.(ev)
      st.current = null
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
    target.addEventListener('pointercancel', up)
  }
}

function Placed({ view, x, y, angle = 0, children, className }) {
  const sx = (x + view.scrollX) * view.zoom
  const sy = (y + view.scrollY) * view.zoom
  return (
    <div className={`geo ${className || ''}`} style={{ transform: `translate(${sx}px, ${sy}px) rotate(${angle}rad) scale(${view.zoom})` }}>
      {children}
    </div>
  )
}

function CloseKnob({ x, y, onClose, label }) {
  return (
    <g className="geo-close" transform={`translate(${x} ${y})`} onPointerDown={(e) => { e.stopPropagation(); onClose() }} role="button" aria-label={label}>
      <circle r="13" />
      <path d="M-5 -5 L5 5 M5 -5 L-5 5" />
    </g>
  )
}

// ---------------- Righello e squadra: bordi da cui tracciare ----------------

function EdgeTool({ kind, state, setState, view, host, api, onClose }) {
  const drag = useDrag()
  const [preview, setPreview] = useState(null)
  const isRuler = kind === 'ruler'
  const L = isRuler ? 30 * CM : 12 * CM
  const H = isRuler ? 2.2 * CM : 12 * CM
  const poly = isRuler ? [[0, 0], [L, 0], [L, H], [0, H]] : [[0, 0], [L, 0], [0, H]]
  const edges = isRuler ? [[0, 1], [2, 3]] : [[0, 1], [2, 0], [1, 2]]

  const toLocal = (p) => rot(p.x - state.x, p.y - state.y, -state.angle)
  const toWorld = (l) => {
    const r = rot(l.x, l.y, state.angle)
    return { x: r.x + state.x, y: r.y + state.y }
  }

  function nearestEdge(l) {
    let best = null
    for (const [i, j] of edges) {
      const a = { x: poly[i][0], y: poly[i][1] }
      const b = { x: poly[j][0], y: poly[j][1] }
      const dx = b.x - a.x, dy = b.y - a.y
      const len2 = dx * dx + dy * dy
      const t = Math.max(0, Math.min(1, ((l.x - a.x) * dx + (l.y - a.y) * dy) / len2))
      const px = a.x + t * dx, py = a.y + t * dy
      const d = Math.hypot(l.x - px, l.y - py)
      if (!best || d < best.d) best = { d, a, b, t }
    }
    return best
  }

  const onBodyDown = (e) => {
    const p0 = eventToScene(e, view, host)
    const l0 = toLocal(p0)
    const edge = nearestEdge(l0)
    if (edge && edge.d < 16 / Math.min(1, view.zoom)) {
      // traccia lungo il bordo
      const at = (t) => toWorld({ x: edge.a.x + (edge.b.x - edge.a.x) * t, y: edge.a.y + (edge.b.y - edge.a.y) * t })
      const tOf = (p) => {
        const l = toLocal(p)
        const dx = edge.b.x - edge.a.x, dy = edge.b.y - edge.a.y
        return Math.max(0, Math.min(1, ((l.x - edge.a.x) * dx + (l.y - edge.a.y) * dy) / (dx * dx + dy * dy)))
      }
      const t0 = edge.t
      drag(
        e,
        (ev) => {
          const t1 = tOf(eventToScene(ev, view, host))
          const len = Math.abs(t1 - t0) * Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y)
          setPreview({ a: at(t0), b: at(t1), cm: len / CM })
        },
        (ev) => {
          const t1 = tOf(eventToScene(ev, view, host))
          setPreview(null)
          if (Math.abs(t1 - t0) > 0.002) insertPolyline(api, [at(t0), at(t1)])
        },
      )
      return
    }
    // sposta
    const start = { ...state }
    drag(e, (ev) => {
      const p = eventToScene(ev, view, host)
      setState({ ...start, x: start.x + p.x - p0.x, y: start.y + p.y - p0.y })
    })
  }

  const onRotateDown = (e) => {
    const c = toWorld({ x: isRuler ? L / 2 : L / 3, y: isRuler ? H / 2 : H / 3 })
    const start = { ...state }
    const p0 = eventToScene(e, view, host)
    const a0 = Math.atan2(p0.y - c.y, p0.x - c.x)
    drag(e, (ev) => {
      const p = eventToScene(ev, view, host)
      const a = snapAngle(start.angle + Math.atan2(p.y - c.y, p.x - c.x) - a0)
      // ruota intorno al centro c
      const o = rot(start.x - c.x, start.y - c.y, a - start.angle)
      setState({ ...start, angle: a, x: c.x + o.x, y: c.y + o.y })
    })
  }

  const ticks = []
  if (isRuler) {
    for (let mm = 0; mm <= 300; mm++) {
      const x = mm * (CM / 10)
      const h = mm % 10 === 0 ? 16 : mm % 5 === 0 ? 11 : 6
      ticks.push(<line key={'t' + mm} x1={x} y1={0} x2={x} y2={h} />)
      if (mm % 10 === 0) ticks.push(<text key={'n' + mm} x={x} y={30}>{mm / 10}</text>)
    }
  } else {
    for (let mm = 0; mm <= 110; mm++) {
      const v = mm * (CM / 10)
      const h = mm % 10 === 0 ? 14 : mm % 5 === 0 ? 9 : 5
      ticks.push(<line key={'a' + mm} x1={v} y1={0} x2={v} y2={h} />)
      ticks.push(<line key={'b' + mm} x1={0} y1={v} x2={h} y2={v} />)
      if (mm % 10 === 0 && mm) {
        ticks.push(<text key={'na' + mm} x={v} y={26}>{mm / 10}</text>)
        ticks.push(<text key={'nb' + mm} x={24} y={v + 4}>{mm / 10}</text>)
      }
    }
  }
  const knob = isRuler ? { x: L - 26, y: H / 2 } : { x: L * 0.22, y: H * 0.22 }
  const degrees = Math.round(((state.angle / DEG) % 360 + 360) % 360)

  return (
    <>
      <Placed view={view} x={state.x} y={state.y} angle={state.angle} className="geo-edge">
        <svg width={L + 20} height={H + 20} viewBox={`-10 -10 ${L + 20} ${H + 20}`} style={{ marginLeft: -10, marginTop: -10 }}>
          <polygon className="geo-body" points={poly.map((p) => p.join(',')).join(' ')} onPointerDown={onBodyDown} />
          <g className="geo-ticks">{ticks}</g>
          <g className="geo-rotate" transform={`translate(${knob.x} ${knob.y})`} onPointerDown={onRotateDown} role="button" aria-label="Ruota">
            <circle r="15" />
            <path d="M-6 2 A6 6 0 1 1 2 6 M2 6 L-1 1 M2 6 L7 4" />
            <text y="34" className="geo-angle">{degrees}°</text>
          </g>
          <CloseKnob x={isRuler ? L - 60 : L * 0.22} y={isRuler ? H / 2 : H * 0.22 + 44} onClose={onClose} label={isRuler ? 'Chiudi il righello' : 'Chiudi la squadra'} />
        </svg>
      </Placed>
      {preview && <PreviewLine view={view} a={preview.a} b={preview.b} label={`${preview.cm.toLocaleString('it-IT', { maximumFractionDigits: 1 })} cm`} />}
    </>
  )
}

function PreviewLine({ view, a, b, label }) {
  const A = { x: (a.x + view.scrollX) * view.zoom, y: (a.y + view.scrollY) * view.zoom }
  const B = { x: (b.x + view.scrollX) * view.zoom, y: (b.y + view.scrollY) * view.zoom }
  return (
    <svg className="geo-preview">
      <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} />
      {label && <text x={(A.x + B.x) / 2} y={(A.y + B.y) / 2 - 12}>{label}</text>}
    </svg>
  )
}

// ---------------- Goniometro ----------------

function Protractor({ state, setState, view, host, api, onClose }) {
  const drag = useDrag()
  const R = 5 * CM
  const arm = state.arm ?? 60
  const toWorld = (l) => {
    const r = rot(l.x, l.y, state.angle)
    return { x: r.x + state.x, y: r.y + state.y }
  }
  const onBody = (e) => {
    const p0 = eventToScene(e, view, host)
    const start = { ...state }
    drag(e, (ev) => {
      const p = eventToScene(ev, view, host)
      setState({ ...start, x: start.x + p.x - p0.x, y: start.y + p.y - p0.y })
    })
  }
  const onRotate = (e) => {
    const start = { ...state }
    const p0 = eventToScene(e, view, host)
    const a0 = Math.atan2(p0.y - start.y, p0.x - start.x)
    drag(e, (ev) => {
      const p = eventToScene(ev, view, host)
      setState({ ...start, angle: snapAngle(start.angle + Math.atan2(p.y - start.y, p.x - start.x) - a0) })
    })
  }
  const onArm = (e) => {
    drag(e, (ev) => {
      const p = eventToScene(ev, view, host)
      const l = rot(p.x - state.x, p.y - state.y, -state.angle)
      let deg = Math.round(-Math.atan2(l.y, l.x) / DEG)
      if (deg < 0) deg = l.x > 0 ? 0 : 180
      setState((s) => ({ ...s, arm: Math.max(0, Math.min(180, deg)) }))
    })
  }
  const drawAngle = () => {
    const c = { x: state.x, y: state.y }
    const L = R * 1.15
    const p1 = toWorld({ x: L, y: 0 })
    const p2 = toWorld({ x: L * Math.cos(arm * DEG), y: -L * Math.sin(arm * DEG) })
    insertPolyline(api, [p1, c, p2])
    const arc = []
    for (let a = 0; a <= arm; a += Math.max(1, arm / 30)) arc.push(toWorld({ x: 50 * Math.cos(a * DEG), y: -50 * Math.sin(a * DEG) }))
    arc.push(toWorld({ x: 50 * Math.cos(arm * DEG), y: -50 * Math.sin(arm * DEG) }))
    insertPolyline(api, arc)
    const mid = toWorld({ x: 78 * Math.cos((arm / 2) * DEG), y: -78 * Math.sin((arm / 2) * DEG) })
    const [t] = convertToExcalidrawElements([withDefaults({ type: 'text', x: mid.x - 18, y: mid.y - 12, text: `${arm}°`, fontSize: 20, strokeColor: strokeStyle(api).strokeColor })])
    addElements(api, [t], { select: false })
  }

  const ticks = []
  for (let d = 0; d <= 180; d++) {
    const a = d * DEG
    const len = d % 10 === 0 ? 18 : d % 5 === 0 ? 12 : 6
    const c = Math.cos(a), s = -Math.sin(a)
    ticks.push(<line key={d} x1={R * c} y1={R * s} x2={(R - len) * c} y2={(R - len) * s} />)
    if (d % 10 === 0) {
      ticks.push(<text key={'o' + d} x={(R - 30) * c} y={(R - 30) * s + 4}>{d}</text>)
      ticks.push(<text key={'i' + d} className="geo-inner" x={(R - 52) * c} y={(R - 52) * s + 4}>{180 - d}</text>)
    }
  }
  const tip = { x: (R + 30) * Math.cos(arm * DEG), y: -(R + 30) * Math.sin(arm * DEG) }
  return (
    <Placed view={view} x={state.x} y={state.y} angle={state.angle} className="geo-protractor">
      <svg width={2 * R + 100} height={R + 100} viewBox={`${-R - 50} ${-R - 50} ${2 * R + 100} ${R + 100}`} style={{ marginLeft: -R - 50, marginTop: -R - 50 }}>
        <path className="geo-body" d={`M${-R} 0 A${R} ${R} 0 0 1 ${R} 0 Z`} onPointerDown={onBody} />
        <g className="geo-ticks">{ticks}</g>
        <circle className="geo-center" r="4" />
        <line className="geo-arm" x1="0" y1="0" x2={tip.x} y2={tip.y} />
        <g className="geo-armtip" transform={`translate(${tip.x} ${tip.y})`} onPointerDown={onArm} role="button" aria-label="Sposta il lato dell'angolo">
          <circle r="14" />
        </g>
        <text className="geo-readout" x="0" y={-R * 0.42}>{arm}°</text>
        <g className="geo-rotate" transform={`translate(${R - 10} 24)`} onPointerDown={onRotate} role="button" aria-label="Ruota il goniometro">
          <circle r="15" />
          <path d="M-6 2 A6 6 0 1 1 2 6 M2 6 L-1 1 M2 6 L7 4" />
        </g>
        <g className="geo-action" transform={`translate(${-R + 100} 26)`} onPointerDown={(e) => { e.stopPropagation(); drawAngle() }} role="button">
          <rect x="-62" y="-14" width="124" height="28" rx="14" />
          <text y="5">Disegna l'angolo</text>
        </g>
        <CloseKnob x={-R + 14} y={26} onClose={onClose} label="Chiudi il goniometro" />
      </svg>
    </Placed>
  )
}

// ---------------- Compasso ----------------

function Compass({ state, setState, view, host, api, onClose }) {
  const drag = useDrag()
  const [arcPts, setArcPts] = useState(null)
  const { cx, cy, r, a } = state
  const tip = { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }
  const S = (p) => ({ x: (p.x + view.scrollX) * view.zoom, y: (p.y + view.scrollY) * view.zoom })
  const sc = S({ x: cx, y: cy })
  const st = S(tip)
  // cerniera sopra il punto medio, a formare le due gambe
  const mid = { x: (sc.x + st.x) / 2, y: (sc.y + st.y) / 2 }
  const lenS = r * view.zoom
  const nx = -(st.y - sc.y) / (lenS || 1), ny = (st.x - sc.x) / (lenS || 1)
  const hingeH = Math.max(40, lenS * 0.6)
  const hinge = { x: mid.x - nx * hingeH, y: mid.y - ny * hingeH }

  const onPin = (e) => {
    const p0 = eventToScene(e, view, host)
    const start = { ...state }
    drag(e, (ev) => {
      const p = eventToScene(ev, view, host)
      setState({ ...start, cx: start.cx + p.x - p0.x, cy: start.cy + p.y - p0.y })
    })
  }
  const onRadius = (e) => {
    drag(e, (ev) => {
      const p = eventToScene(ev, view, host)
      let nr = Math.hypot(p.x - cx, p.y - cy) / 0.72
      // aggancio ai mezzi centimetri
      const half = Math.round(nr / (CM / 2)) * (CM / 2)
      if (Math.abs(nr - half) < 4) nr = half
      setState((s) => ({ ...s, r: Math.max(10, nr), a: Math.atan2(p.y - cy, p.x - cx) }))
    })
  }
  const onDraw = (e) => {
    let last = a
    let total = 0
    const pts = [tip]
    drag(
      e,
      (ev) => {
        const p = eventToScene(ev, view, host)
        const na = Math.atan2(p.y - cy, p.x - cx)
        let d = na - last
        if (d > Math.PI) d -= 2 * Math.PI
        if (d < -Math.PI) d += 2 * Math.PI
        total = Math.max(-2 * Math.PI, Math.min(2 * Math.PI, total + d))
        last = na
        const ang = a + total
        pts.push({ x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) })
        setArcPts([...pts])
        setState((s) => ({ ...s, a: na }))
      },
      () => {
        setArcPts(null)
        if (Math.abs(total) > 0.02) {
          const n = Math.max(8, Math.ceil(Math.abs(total) / (2 * DEG)))
          const arc = []
          for (let i = 0; i <= n; i++) {
            const ang = a + (total * i) / n
            arc.push({ x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) })
          }
          insertPolyline(api, arc)
        }
      },
    )
  }
  const full = () => {
    const arc = []
    for (let i = 0; i <= 120; i++) arc.push({ x: cx + r * Math.cos((i / 120) * 2 * Math.PI), y: cy + r * Math.sin((i / 120) * 2 * Math.PI) })
    insertPolyline(api, arc)
  }
  const knob = { x: sc.x + (st.x - sc.x) * 0.72, y: sc.y + (st.y - sc.y) * 0.72 }
  return (
    <svg className="geo-compass">
      {arcPts && <polyline className="geo-arcpreview" points={arcPts.map((p) => { const s = S(p); return `${s.x},${s.y}` }).join(' ')} />}
      <line className="geo-radius" x1={sc.x} y1={sc.y} x2={st.x} y2={st.y} />
      <text className="geo-readout-s" x={mid.x + nx * 22} y={mid.y + ny * 22}>
        r = {(r / CM).toLocaleString('it-IT', { maximumFractionDigits: 1 })} cm
      </text>
      <line className="geo-leg" x1={hinge.x} y1={hinge.y} x2={sc.x} y2={sc.y} />
      <line className="geo-leg" x1={hinge.x} y1={hinge.y} x2={st.x} y2={st.y} />
      <circle className="geo-hinge" cx={hinge.x} cy={hinge.y} r="9" />
      <g className="geo-pin" onPointerDown={onPin} role="button" aria-label="Sposta il centro">
        <circle cx={sc.x} cy={sc.y} r="16" />
        <circle cx={sc.x} cy={sc.y} r="3" className="geo-pin-dot" />
      </g>
      <g className="geo-radiusknob" onPointerDown={onRadius} role="button" aria-label="Cambia l'apertura">
        <circle cx={knob.x} cy={knob.y} r="13" />
        <path d={`M${knob.x - 6} ${knob.y} h12`} />
      </g>
      <g className="geo-pencil" onPointerDown={onDraw} role="button" aria-label="Traccia l'arco">
        <circle cx={st.x} cy={st.y} r="17" />
        <circle cx={st.x} cy={st.y} r="4" className="geo-pin-dot" />
      </g>
      <g className="geo-action" transform={`translate(${hinge.x} ${hinge.y - 34})`} onPointerDown={(e) => { e.stopPropagation(); full() }} role="button">
        <rect x="-62" y="-14" width="124" height="28" rx="14" />
        <text y="5">Cerchio intero</text>
      </g>
      <CloseKnob x={hinge.x + 84} y={hinge.y - 34} onClose={onClose} label="Chiudi il compasso" />
    </svg>
  )
}

export default function Geometry({ tools, setTool, view, host, api }) {
  if (!api || !host) return null
  const close = (k) => setTool(k, null)
  return (
    <div className="geo-layer">
      {tools.ruler && <EdgeTool kind="ruler" state={tools.ruler} setState={(s) => setTool('ruler', s)} view={view} host={host} api={api} onClose={() => close('ruler')} />}
      {tools.square && <EdgeTool kind="square" state={tools.square} setState={(s) => setTool('square', s)} view={view} host={host} api={api} onClose={() => close('square')} />}
      {tools.protractor && <Protractor state={tools.protractor} setState={(s) => setTool('protractor', s)} view={view} host={host} api={api} onClose={() => close('protractor')} />}
      {tools.compass && <Compass state={tools.compass} setState={(s) => setTool('compass', s)} view={view} host={host} api={api} onClose={() => close('compass')} />}
    </div>
  )
}

// ---------------------------------------------------------------- posizionamento
// Quando si apre uno strumento lo si mette nel primo posto libero, dall'alto e verso il centro
// dello schermo, senza coprire gli strumenti già aperti né finire sotto le barre dell'interfaccia.

const PAD = 24 // margine per pomelli, etichette e pulsanti attorno al corpo dello strumento

function bboxOf(points) {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/** Riquadro occupato (in coordinate di scena) da uno strumento con il suo stato. */
export function toolBox(kind, s, zoom = 1) {
  if (kind === 'ruler' || kind === 'square') {
    const L = kind === 'ruler' ? 30 * CM : 12 * CM
    const H = kind === 'ruler' ? 2.2 * CM : 12 * CM
    const corners = [[0, 0], [L, 0], [L, H], [0, H]].map(([x, y]) => {
      const r = rot(x, y, s.angle || 0)
      return { x: r.x + s.x, y: r.y + s.y }
    })
    const [x0, y0, x1, y1] = bboxOf(corners)
    return [x0 - PAD, y0 - PAD, x1 + PAD, y1 + PAD + 20]
  }
  if (kind === 'protractor') {
    const R = 5 * CM + 46 // con il braccio mobile che sporge dal bordo
    // dritto: mezzo cerchio sopra il centro più i pulsanti sotto; ruotato: tutto il cerchio
    if (!s.angle) return [s.x - R - PAD, s.y - R - PAD, s.x + R + PAD, s.y + 44 + PAD]
    return [s.x - R - PAD, s.y - R - PAD, s.x + R + PAD, s.y + R + PAD]
  }
  // compasso: punta, matita, cerniera sopra e pulsanti accanto alla cerniera
  const tip = { x: s.cx + s.r * Math.cos(s.a), y: s.cy + s.r * Math.sin(s.a) }
  const hingeH = Math.max(40 / zoom, s.r * 0.6)
  const [x0, y0, x1, y1] = bboxOf([{ x: s.cx, y: s.cy }, tip])
  // le maniglie del compasso hanno dimensione fissa sullo schermo: margini divisi per lo zoom
  return [x0 - 30 / zoom, y0 - hingeH - 60 / zoom - PAD, x1 + 110 / zoom + PAD, y1 + 34 / zoom]
}

/** Stato iniziale di uno strumento, prima di sceglierne la posizione. */
const BASE = {
  ruler: { x: 0, y: 0, angle: 0 },
  square: { x: 0, y: 0, angle: 0 },
  protractor: { x: 0, y: 0, angle: 0, arm: 60 },
  compass: { cx: 0, cy: 0, r: 4 * CM, a: 0 },
}

function shift(kind, st, dx, dy) {
  return kind === 'compass' ? { ...st, cx: st.cx + dx, cy: st.cy + dy } : { ...st, x: st.x + dx, y: st.y + dy }
}

/**
 * Sceglie dove aprire lo strumento `kind`. `tools` sono gli strumenti già aperti, `view` la
 * vista corrente ({ scrollX, scrollY, zoom, w, h }).
 */
export function placeTool(kind, tools, view) {
  const z = view.zoom || 1
  // area utile dello schermo, in coordinate di scena (barre in alto, in basso e a destra escluse)
  const vx0 = -view.scrollX + 16 / z, vy0 = -view.scrollY + 76 / z
  const vx1 = -view.scrollX + (view.w - 110) / z, vy1 = -view.scrollY + (view.h - 96) / z
  const cx = (vx0 + vx1) / 2, cy = (vy0 + vy1) / 2

  // misura del riquadro dello strumento da aprire (nello stato di partenza)
  const pb = toolBox(kind, BASE[kind], z)
  const w = pb[2] - pb[0], h = pb[3] - pb[1]
  const make = (bx, by) => shift(kind, BASE[kind], bx - pb[0], by - pb[1])

  const taken = Object.entries(tools).filter(([, s]) => s).map(([k, s]) => toolBox(k, s, z))
  const GAP = 12 / z
  const free = (x, y) => !taken.some(([a, b, c, d]) => x < c + GAP && x + w > a - GAP && y < d + GAP && y + h > b - GAP)
  const inside = (x, y) => x >= vx0 && y >= vy0 && x + w <= vx1 && y + h <= vy1

  // candidati su una griglia attorno al centro, dal più vicino al più lontano
  const step = Math.max(10, CM / 2) / Math.min(1, z)
  const spanX = Math.max(vx1 - vx0, w) * 1.5, spanY = Math.max(vy1 - vy0, h) * 1.5
  const cands = []
  for (let dx = -spanX; dx <= spanX; dx += step) {
    for (let dy = -spanY; dy <= spanY; dy += step) cands.push([cx - w / 2 + dx, cy - h / 2 + dy])
  }
  // a file dall'alto (come sul banco), e in ogni fila il più vicino possibile al centro:
  // così gli strumenti aperti uno dopo l'altro lasciano spazio ai successivi
  const row = (y) => Math.round((y - vy0) / step)
  cands.sort((p, q) => {
    const ra = row(p[1]), rb = row(q[1])
    const pa = ra < 0 ? 1e6 - ra : ra, pb = rb < 0 ? 1e6 - rb : rb // le file sopra lo schermo per ultime
    return pa - pb || Math.abs(p[0] + w / 2 - cx) - Math.abs(q[0] + w / 2 - cx)
  })

  // libero e tutto visibile; altrimenti libero e con la parte nascosta più piccola possibile
  let best = cands.find(([x, y]) => inside(x, y) && free(x, y))
  if (!best) {
    const hidden = (x, y) => w * h - Math.max(0, Math.min(x + w, vx1) - Math.max(x, vx0)) * Math.max(0, Math.min(y + h, vy1) - Math.max(y, vy0))
    let min = Infinity
    for (const [x, y] of cands) {
      if (!free(x, y)) continue
      const hid = hidden(x, y)
      if (hid < min - 1) { min = hid; best = [x, y] }
    }
  }
  best = best || [cx - w / 2, cy - h / 2]
  return make(best[0], best[1])
}
