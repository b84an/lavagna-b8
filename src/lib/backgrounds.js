// Sfondi scolastici disegnati in coordinate di scena: seguono zoom e scorrimento.
// Unità: 1 cm = 40 unità di scena (i quadretti da 5 mm coincidono con la griglia di Excalidraw).
export const CM = 40

function range(start, end, step) {
  const out = []
  const first = Math.floor(start / step) * step
  for (let v = first; v <= end; v += step) out.push(v)
  return out
}

function lines(ctx, view, step, color, width, { vertical = true, horizontal = true } = {}) {
  const { x0, x1, y0, y1 } = view.bounds
  const s = view.zoom
  if (step * s < 4) return // troppo fitte: si confondono, meglio non disegnarle
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  if (vertical) {
    for (const x of range(x0, x1, step)) {
      const sx = Math.round((x + view.scrollX) * s) + 0.5
      ctx.moveTo(sx, 0)
      ctx.lineTo(sx, view.h)
    }
  }
  if (horizontal) {
    for (const y of range(y0, y1, step)) {
      const sy = Math.round((y + view.scrollY) * s) + 0.5
      ctx.moveTo(0, sy)
      ctx.lineTo(view.w, sy)
    }
  }
  ctx.stroke()
}

const toScreenX = (view, x) => (x + view.scrollX) * view.zoom
const toScreenY = (view, y) => (y + view.scrollY) * view.zoom

export const BACKGROUNDS = [
  { id: 'bianco', label: 'Foglio bianco', color: '#ffffff', ink: '#1e1e1e' },
  {
    id: 'quadretti5',
    label: 'Quadretti 5 mm',
    color: '#ffffff',
    ink: '#1e1e1e',
    draw: (ctx, v) => lines(ctx, v, CM / 2, '#cfdcf0', 1),
  },
  {
    id: 'quadretti10',
    label: 'Quadretti 1 cm',
    color: '#ffffff',
    ink: '#1e1e1e',
    draw: (ctx, v) => lines(ctx, v, CM, '#c3d3ec', 1),
  },
  {
    id: 'righe',
    label: 'Righe con margine',
    color: '#ffffff',
    ink: '#1e1e1e',
    draw: (ctx, v) => {
      lines(ctx, v, CM * 0.8, '#bcd0ee', 1, { vertical: false })
      const mx = toScreenX(v, 80)
      ctx.strokeStyle = '#f0a5a5'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(mx, 0)
      ctx.lineTo(mx, v.h)
      ctx.stroke()
    },
  },
  {
    id: 'puntini',
    label: 'Puntini',
    color: '#ffffff',
    ink: '#1e1e1e',
    draw: (ctx, v) => {
      const step = CM
      if (step * v.zoom < 8) return
      ctx.fillStyle = '#a9b8d0'
      const r = Math.max(1, 1.6 * Math.min(v.zoom, 1.5))
      for (const x of range(v.bounds.x0, v.bounds.x1, step)) {
        for (const y of range(v.bounds.y0, v.bounds.y1, step)) {
          ctx.beginPath()
          ctx.arc(toScreenX(v, x), toScreenY(v, y), r, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    },
  },
  {
    id: 'millimetrata',
    label: 'Carta millimetrata',
    color: '#fffdf6',
    ink: '#1e1e1e',
    draw: (ctx, v) => {
      lines(ctx, v, CM / 10, 'rgba(232,140,90,0.18)', 1)
      lines(ctx, v, CM / 2, 'rgba(232,140,90,0.35)', 1)
      lines(ctx, v, CM, 'rgba(220,110,60,0.55)', 1.2)
    },
  },
  {
    id: 'pentagramma',
    label: 'Pentagramma',
    color: '#ffffff',
    ink: '#1e1e1e',
    draw: (ctx, v) => {
      const gap = 12
      const block = 160
      if (gap * v.zoom < 3) return
      ctx.strokeStyle = '#6b7690'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (const top of range(v.bounds.y0 - block, v.bounds.y1, block)) {
        for (let i = 0; i < 5; i++) {
          const sy = Math.round(toScreenY(v, top + 60 + i * gap)) + 0.5
          ctx.moveTo(0, sy)
          ctx.lineTo(v.w, sy)
        }
      }
      ctx.stroke()
    },
  },
  {
    id: 'cartesiano',
    label: 'Piano cartesiano',
    color: '#ffffff',
    ink: '#1e1e1e',
    draw: (ctx, v) => {
      lines(ctx, v, CM / 2, '#e4ebf6', 1)
      lines(ctx, v, CM, '#c7d5ec', 1)
      const ox = toScreenX(v, 0)
      const oy = toScreenY(v, 0)
      ctx.strokeStyle = '#1D2B4F'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0, oy)
      ctx.lineTo(v.w, oy)
      ctx.moveTo(ox, 0)
      ctx.lineTo(ox, v.h)
      ctx.stroke()
      ctx.fillStyle = '#1D2B4F'
      ctx.beginPath()
      ctx.moveTo(v.w - 2, oy)
      ctx.lineTo(v.w - 14, oy - 6)
      ctx.lineTo(v.w - 14, oy + 6)
      ctx.moveTo(ox, 2)
      ctx.lineTo(ox - 6, 14)
      ctx.lineTo(ox + 6, 14)
      ctx.fill()
      // numeri: uno ogni cm, diradati se lo zoom è basso
      const every = v.zoom * CM < 22 ? 5 : v.zoom * CM < 34 ? 2 : 1
      ctx.font = `${Math.round(12 * Math.min(1.4, Math.max(0.8, v.zoom)))}px "Atkinson Hyperlegible Next", sans-serif`
      ctx.fillStyle = '#4a5878'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      for (const x of range(v.bounds.x0, v.bounds.x1, CM * every)) {
        const n = Math.round(x / CM)
        if (n === 0) continue
        ctx.fillText(String(n).replace('-', '−'), toScreenX(v, x), Math.min(Math.max(oy + 5, 4), v.h - 18))
      }
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      for (const y of range(v.bounds.y0, v.bounds.y1, CM * every)) {
        const n = -Math.round(y / CM)
        if (n === 0) continue
        ctx.fillText(String(n).replace('-', '−'), Math.min(Math.max(ox - 6, 24), v.w - 4), toScreenY(v, y))
      }
      ctx.textBaseline = 'top'
      ctx.fillText('0', ox - 5, oy + 5)
      ctx.font = `italic 15px "Atkinson Hyperlegible Next", sans-serif`
      ctx.fillText('x', v.w - 6, oy + 10)
      ctx.textAlign = 'left'
      ctx.fillText('y', ox + 10, 6)
    },
  },
  {
    id: 'ardesia',
    label: 'Lavagna verde',
    color: '#2c4a3e',
    ink: '#f4f1e8',
    dark: true,
    draw: (ctx, v) => lines(ctx, v, CM * 2, 'rgba(255,255,255,0.05)', 1),
  },
  { id: 'nera', label: 'Lavagna nera', color: '#1f2428', ink: '#f4f1e8', dark: true },
]

export function getBackground(id) {
  return BACKGROUNDS.find((b) => b.id === id) || BACKGROUNDS[0]
}

/** Disegna lo sfondo su un contesto 2D. view: {w,h,scrollX,scrollY,zoom} in pixel CSS. */
export function paintBackground(ctx, id, view) {
  const bg = getBackground(id)
  const v = {
    ...view,
    bounds: {
      x0: -view.scrollX,
      x1: -view.scrollX + view.w / view.zoom,
      y0: -view.scrollY,
      y1: -view.scrollY + view.h / view.zoom,
    },
  }
  ctx.fillStyle = bg.color
  ctx.fillRect(0, 0, view.w, view.h)
  if (bg.draw) bg.draw(ctx, v)
}
