// Tendina (nasconde e svela un po' alla volta) e riflettore (illumina solo una zona).
import { useEffect, useRef, useState } from 'react'

export function Curtain({ onClose }) {
  const [h, setH] = useState(() => Math.round(window.innerHeight * 0.6))
  const drag = (e) => {
    e.preventDefault()
    const el = e.currentTarget
    try { el.setPointerCapture(e.pointerId) } catch { /* puntatore non catturabile */ }
    const move = (ev) => setH(Math.max(0, Math.min(window.innerHeight, ev.clientY)))
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
  }
  return (
    <div className="curtain" style={{ height: h }}>
      <div className="curtain-cloth" />
      <div className="curtain-handle" onPointerDown={drag} role="slider" aria-label="Abbassa o alza la tendina" aria-valuenow={h} tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setH((v) => Math.min(window.innerHeight, v + 40))
          if (e.key === 'ArrowUp') setH((v) => Math.max(0, v - 40))
        }}>
        <span>Trascina per svelare</span>
      </div>
      <button type="button" className="focus-close" onClick={onClose}>Togli la tendina</button>
    </div>
  )
}

export function Spotlight({ onClose }) {
  const [pos, setPos] = useState({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
  const [r, setR] = useState(160)
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    const wheel = (e) => {
      e.preventDefault()
      setR((v) => Math.max(50, Math.min(600, v - e.deltaY * 0.4)))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])
  const drag = (e) => {
    const el = e.currentTarget
    try { el.setPointerCapture(e.pointerId) } catch { /* puntatore non catturabile */ }
    setPos({ x: e.clientX, y: e.clientY })
    const move = (ev) => setPos({ x: ev.clientX, y: ev.clientY })
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
  }
  return (
    <div
      ref={ref}
      className="spotlight"
      onPointerDown={drag}
      style={{ background: `radial-gradient(circle at ${pos.x}px ${pos.y}px, transparent ${r}px, rgba(8,12,24,0.88) ${r + 2}px)` }}
    >
      <div className="spot-controls" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => setR((v) => Math.max(50, v - 40))} aria-label="Riflettore più piccolo">−</button>
        <button type="button" onClick={() => setR((v) => Math.min(600, v + 40))} aria-label="Riflettore più grande">+</button>
        <button type="button" className="focus-close" onClick={onClose}>Spegni il riflettore</button>
      </div>
    </div>
  )
}
