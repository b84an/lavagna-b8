// Barra dello zoom per le pagine web incorporate: compare sopra la pagina selezionata.
// Sta fuori dalla pagina perché Excalidraw rende cliccabile l'interno solo dopo un secondo clic.
import { updateElement, toScreen } from '../lib/elements.js'
import { isScaledWeb, webZoomOf, fitZoom, WEB_ZOOMS } from '../widgets.jsx'

export default function WebZoomBar({ el, view, api }) {
  if (!el || !api || !isScaledWeb(el) || el.locked) return null
  const z = webZoomOf(el)
  const setZoom = (v) => updateElement(api, el.id, { customData: { ...el.customData, webZoom: Math.round(v * 100) / 100 } })
  const smaller = [...WEB_ZOOMS].reverse().find((v) => v < z - 0.001)
  const bigger = WEB_ZOOMS.find((v) => v > z + 0.001)
  const fit = fitZoom(el)

  const p = toScreen(view, el.x, el.y)
  const w = el.width * view.zoom
  const h = el.height * view.zoom
  // sopra la pagina; se lì c'è la barra degli strumenti, sotto; se manca spazio anche sotto
  // (barra delle pagine), appena dentro il bordo superiore
  const BAR_H = 46, TOP_FREE = 70, BOTTOM_FREE = 90
  let top = p.y - BAR_H - 6
  if (top < TOP_FREE) top = p.y + h + 6 + BAR_H < view.h - BOTTOM_FREE ? p.y + h + 6 : Math.max(TOP_FREE, p.y + 8)
  // la barra è larga circa 380 px ed è centrata su "left": resta dentro lo schermo
  const left = Math.max(200, Math.min(p.x + w / 2, view.w - 200))

  return (
    <div className="webzoom" style={{ left, top }} role="toolbar" aria-label="Zoom della pagina web">
      <button type="button" onClick={() => smaller && setZoom(smaller)} disabled={!smaller} aria-label="Rimpicciolisci la pagina" title="Rimpicciolisci la pagina">−</button>
      <span className="webzoom-pct" aria-live="polite">{Math.round(z * 100)}%</span>
      <button type="button" onClick={() => bigger && setZoom(bigger)} disabled={!bigger} aria-label="Ingrandisci la pagina" title="Ingrandisci la pagina">+</button>
      <span className="webzoom-sep" />
      <button type="button" className={Math.abs(z - fit) < 0.01 ? 'on' : ''} onClick={() => setZoom(fit)} title="Mostra tutta la larghezza della pagina">Adatta</button>
      <button type="button" className={Math.abs(z - 1) < 0.01 ? 'on' : ''} onClick={() => setZoom(1)} title="Dimensione reale della pagina">100%</button>
      <span className="webzoom-sep" />
      <a href={el.link} target="_blank" rel="noopener noreferrer" title="Apri la pagina in una nuova scheda">Apri ↗</a>
    </div>
  )
}
