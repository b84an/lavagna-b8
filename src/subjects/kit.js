// Attrezzi comuni ai pacchetti delle materie: simboli da mettere sulla lavagna (immagini SVG
// o forme di Excalidraw), nomi numerati (R1, C2, PC3…), collegamenti agganciati (cavi, fili,
// frecce dei diagrammi) e inserimento in un posto libero della vista.
// Usato da src/subjects/*/ e, per restoreConnectorStyle, dall'onChange di App.jsx.
import { convertToExcalidrawElements, newElementWith, FONT_FAMILY, CaptureUpdateAction } from '@excalidraw/excalidraw'
import { withDefaults, addElements, freeSpot, viewCenter, uid } from '../lib/elements.js'

export const INK = '#1D2B4F'
export const MONO = FONT_FAMILY['Comic Shanns'] ?? FONT_FAMILY.Cascadia ?? 3
export const svgDataURL = (svg) => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg.replace(/\s*\n\s*/g, ''))))

/** SVG con il tratto della lavagna; `body` usa le coordinate del viewBox w×h. */
export const svgWrap = (body, w = 96, h = 96, sw = 2.5) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none"><g fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`

/** È un simbolo di un pacchetto (a cui agganciare i collegamenti)? */
export const isSymbol = (e) => !e.isDeleted && e.type !== 'text' && (e.customData?.simbolo || e.customData?.reti)

// ---------------------------------------------------------------- nomi

/** Prossimo nome libero con quel prefisso (R1, R2…). Senza prefisso: il nome del simbolo. */
export function nextLabel(api, prefix, fallback, taken = new Set()) {
  if (!prefix) return fallback
  const used = new Set(taken)
  for (const e of api.getSceneElements()) if (e.type === 'text' && !e.isDeleted) used.add(e.text)
  let n = 1
  while (used.has(prefix + n)) n++
  return prefix + n
}

/** Nomi numerati per uno schema intero: ogni chiamata dà il successivo libero. */
export function labeler(api) {
  const taken = new Set()
  return (prefix, fallback) => {
    const l = nextLabel(api, prefix, fallback, taken)
    taken.add(l)
    return l
  }
}

// ---------------------------------------------------------------- simboli

export const fileIdOf = (pack, kind) => `${pack}-${kind}-v1`

/**
 * Scheletri di un simbolo con angolo in (x, y).
 * sym: { svg, w=80, h=80, label, prefix, labelPos } oppure { shape: 'rectangle'|'diamond'|'ellipse', w, h, fill }
 * text: nome sotto il simbolo (immagini) o testo dentro la forma (forme).
 */
export function symbolSkeletons(pack, kind, sym, x, y, text, id = uid()) {
  let w = sym.w ?? 80
  const h = sym.h ?? 80
  // immagini con il testo dentro (parallelogrammi…): si allargano se il testo è lungo
  if (sym.svg && sym.labelPos === 'inside' && text) w = Math.max(w, Math.round(text.length * (sym.fontSize ?? 20) * 0.56 + 76))
  const data = { simbolo: pack, tipo: kind, ...(pack === 'reti' ? { reti: kind } : {}) }
  if (sym.shape && text) {
    // nel rombo il testo ha circa metà della larghezza, nell'ellisse circa i due terzi
    const tw = text.split('\n').reduce((m, l) => Math.max(m, l.length), 0) * (sym.fontSize ?? 20) * 0.58
    const k = sym.shape === 'diamond' ? 2 : sym.shape === 'ellipse' ? 1.45 : 1
    w = Math.max(w, Math.round(tw * k + 40))
  }
  if (sym.shape) {
    return [{
      type: sym.shape, id, x, y, width: w, height: h, strokeColor: INK, strokeWidth: 1, backgroundColor: sym.fill || 'transparent', fillStyle: 'solid',
      roundness: sym.shape === 'rectangle' && sym.round ? { type: 3 } : sym.shape === 'diamond' ? { type: 2 } : null,
      customData: data, label: text ? { text, fontSize: sym.fontSize ?? 20, strokeColor: INK } : undefined,
    }]
  }
  const g = uid()
  const out = [{ type: 'image', id, fileId: fileIdOf(pack, kind), status: 'saved', x, y, width: w, height: h, groupIds: [g], customData: data }]
  if (text && sym.labelPos !== 'none') {
    out.push(sym.labelPos === 'inside'
      ? { type: 'text', id: id + '-t', x, y: y + h / 2 - 13, text, fontSize: sym.fontSize ?? 20, textAlign: 'center', strokeColor: INK, groupIds: [g], customData: { etichetta: 'inside' } }
      : { type: 'text', id: id + '-t', x, y: y + h + 4, text, fontSize: sym.fontSize ?? 20, textAlign: 'center', strokeColor: INK, groupIds: [g], customData: { etichetta: 'below' } })
  }
  return out
}

/** Registra nella scena i file SVG dei simboli (idempotente). */
export function registerSymbols(api, pack, symbols, kinds = Object.keys(symbols)) {
  const files = kinds.filter((k) => symbols[k].svg).map((k) => ({ id: fileIdOf(pack, k), dataURL: svgDataURL(symbols[k].svg), mimeType: 'image/svg+xml', created: Date.now() }))
  if (files.length) api.addFiles(files)
}

/** Dopo la conversione, centra ogni nome sotto (o dentro) il suo simbolo. */
function centerLabels(els) {
  const byId = new Map(els.map((e) => [e.id, e]))
  return els.map((e) => {
    if (e.type !== 'text' || !(e.customData?.etichetta || e.customData?.retiLabel)) return e
    const img = byId.get(e.id.slice(0, -2))
    if (!img) return e
    const patch = { x: img.x + (img.width - e.width) / 2 }
    if (e.customData.etichetta === 'inside') patch.y = img.y + (img.height - e.height) / 2
    return newElementWith(e, patch)
  })
}

// ---------------------------------------------------------------- collegamenti

/** Punto del bordo di E sulla retta che va dal suo centro verso `to`, più un distacco. */
function edgePoint(E, to, gap) {
  const c = { x: E.x + E.width / 2, y: E.y + E.height / 2 }
  const dx = to.x - c.x, dy = to.y - c.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len, uy = dy / len
  let t
  // rombo ed ellisse sono più stretti del loro riquadro
  if (E.type === 'diamond') t = 1 / (Math.abs(ux) / (E.width / 2) + Math.abs(uy) / (E.height / 2))
  else if (E.type === 'ellipse') t = 1 / Math.hypot(ux / (E.width / 2), uy / (E.height / 2))
  else t = Math.min(E.width / 2 / (Math.abs(ux) || 1e-9), E.height / 2 / (Math.abs(uy) || 1e-9))
  t += gap
  return { x: c.x + ux * t, y: c.y + uy * t }
}

const center = (E) => ({ x: E.x + E.width / 2, y: E.y + E.height / 2 })

/** Patch di una freccia agganciata da A a B (o con un estremo libero, se manca A o B). */
function linkPatch(A, B, p0, p1, gap) {
  const s = A ? edgePoint(A, B ? center(B) : p1, gap) : p0
  const e = B ? edgePoint(B, A ? center(A) : p0, gap) : p1
  return {
    x: s.x, y: s.y, points: [[0, 0], [e.x - s.x, e.y - s.y]], width: Math.abs(e.x - s.x), height: Math.abs(e.y - s.y),
    startBinding: A ? { elementId: A.id, focus: 0, gap } : null,
    endBinding: B ? { elementId: B.id, focus: 0, gap } : null,
  }
}

const GAP = 6

/**
 * Collegamenti agganciati tra elementi già convertiti: links = [[idA, idB, stile, testo?]].
 * Gli scheletri di Excalidraw agganciano le frecce solo a rettangoli, ellissi e testi (non alle
 * immagini): qui si fa a mano, con gli stessi campi che usa Excalidraw.
 * stile: { id, color, style, start=null, end=null }
 */
function withLinks(els, links) {
  const byId = new Map(els.map((e) => [e.id, e]))
  const bound = new Map()
  const extra = []
  for (const [a, b, st, text] of links) {
    const A = byId.get(a), B = byId.get(b)
    if (!A || !B) continue
    const [base] = convertToExcalidrawElements([withDefaults({
      type: 'arrow', x: 0, y: 0, points: [[0, 0], [1, 1]], startArrowhead: st.start ?? null, endArrowhead: st.end ?? null,
      strokeColor: st.color, strokeStyle: st.style || 'solid', strokeWidth: 1, customData: { collegamento: st.id },
    })])
    const arrow = newElementWith(base, linkPatch(A, B, null, null, GAP))
    extra.push(arrow)
    for (const id of [a, b]) bound.set(id, [...(bound.get(id) || []), { id: arrow.id, type: 'arrow' }])
    if (text) {
      // testo sul collegamento (es. "Sì"/"No" nei diagrammi di flusso), legato alla freccia
      const [t] = convertToExcalidrawElements([withDefaults({ type: 'text', x: 0, y: 0, text, fontSize: 18, strokeColor: INK })])
      const mid = { x: arrow.x + arrow.points[1][0] / 2, y: arrow.y + arrow.points[1][1] / 2 }
      extra.push(newElementWith(t, { containerId: arrow.id, x: mid.x - t.width / 2, y: mid.y - t.height / 2, textAlign: 'center', verticalAlign: 'middle' }))
      bound.set(arrow.id, [{ id: t.id, type: 'text' }])
    }
  }
  const all = [...els, ...extra]
  return all.map((e) => (bound.has(e.id) ? newElementWith(e, { boundElements: [...(e.boundElements || []), ...bound.get(e.id)] }) : e))
}

/**
 * Converte, centra i nomi, aggiunge i collegamenti e mette tutto in un posto libero.
 * adjust(els): ritocchi dopo la conversione, quando servono le misure vere dei testi.
 */
export function placeAndAdd(api, skeletons, { select = true, links = [], adjust } = {}) {
  let els = centerLabels(convertToExcalidrawElements(skeletons.map(withDefaults), { regenerateIds: false }))
  if (adjust) els = adjust(els)
  if (links.length) els = withLinks(els, links)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const e of els) {
    minX = Math.min(minX, e.x); minY = Math.min(minY, e.y)
    maxX = Math.max(maxX, e.x + Math.abs(e.width)); maxY = Math.max(maxY, e.y + Math.abs(e.height))
  }
  const c = viewCenter(api)
  const w = maxX - minX, h = maxY - minY
  const spot = freeSpot(api, c.x - w / 2, c.y - h / 2, w, h)
  els = els.map((e) => newElementWith(e, { x: e.x + spot.x - minX, y: e.y + spot.y - minY }))
  return addElements(api, els, { select })
}

/** Mette un simbolo con il suo nome numerato (o con `text`). */
export function insertSymbol(api, pack, symbols, kind, text) {
  const sym = symbols[kind]
  registerSymbols(api, pack, symbols, [kind])
  return placeAndAdd(api, symbolSkeletons(pack, kind, sym, 0, 0, text ?? nextLabel(api, sym.prefix, sym.label)))
}

// ---------------------------------------------------------------- modalità collegamento
// Si imposta lo stile corrente di Excalidraw e si attiva lo strumento freccia; quando
// Excalidraw torna a un altro strumento (lo fa da solo dopo aver disegnato) le frecce nuove
// vengono agganciate ai simboli e si rimette lo stile di prima.

const STYLE_KEYS = ['currentItemStrokeColor', 'currentItemStrokeStyle', 'currentItemStrokeWidth', 'currentItemStartArrowhead', 'currentItemEndArrowhead', 'currentItemArrowType', 'currentItemRoughness']
let pending = null // { saved: stile di prima, before: frecce già presenti, type }

export function startConnector(api, st) {
  const s = api.getAppState()
  pending = {
    saved: pending?.saved ?? Object.fromEntries(STYLE_KEYS.map((k) => [k, s[k]])),
    before: new Set(api.getSceneElementsIncludingDeleted().filter((e) => e.type === 'arrow').map((e) => e.id)),
    type: st.id,
  }
  api.updateScene({
    appState: {
      currentItemStrokeColor: st.color,
      currentItemStrokeStyle: st.style || 'solid',
      currentItemStrokeWidth: 1,
      currentItemStartArrowhead: st.start ?? null,
      currentItemEndArrowhead: st.end ?? null,
      currentItemArrowType: 'sharp',
      currentItemRoughness: 0,
    },
  })
  api.setActiveTool({ type: 'arrow' })
}

/** Da chiamare a ogni cambiamento della scena (onChange di App.jsx). */
export function restoreConnectorStyle(api, appState) {
  if (!pending || appState.activeTool?.type === 'arrow') return
  const { saved, before, type } = pending
  pending = null
  setTimeout(() => {
    api.updateScene({ appState: saved })
    snapNewArrows(api, before, type)
  }, 0)
}

/**
 * Excalidraw aggancia una freccia solo se la si comincia o finisce vicino al bordo di un
 * oggetto; su una LIM invece si parte dal centro. Per le frecce appena disegnate, ogni estremo
 * che cade dentro un simbolo viene agganciato a quel simbolo e portato sul suo bordo.
 */
function snapNewArrows(api, before, type) {
  const MARGIN = 12
  const all = api.getSceneElementsIncludingDeleted()
  const targets = all.filter(isSymbol)
  const fresh = all.filter((e) => !e.isDeleted && e.type === 'arrow' && !before.has(e.id) && e.points.length >= 2)
  if (!fresh.length || !targets.length) return
  // il più piccolo che contiene il punto (un simbolo dentro un riquadro vince sul riquadro)
  const inside = (p) => targets
    .filter((d) => p.x >= d.x - MARGIN && p.x <= d.x + d.width + MARGIN && p.y >= d.y - MARGIN && p.y <= d.y + d.height + MARGIN)
    .sort((a, b) => a.width * a.height - b.width * b.height)[0]
  const byId = new Map(all.map((e) => [e.id, e]))
  const patches = new Map()
  const addBound = (el, id) => {
    const cur = patches.get(el.id)?.boundElements ?? el.boundElements ?? []
    if (!cur.some((b) => b.id === id)) patches.set(el.id, { ...(patches.get(el.id) || {}), boundElements: [...cur, { id, type: 'arrow' }] })
  }
  for (const a of fresh) {
    const p0 = { x: a.x + a.points[0][0], y: a.y + a.points[0][1] }
    const pl = a.points.at(-1)
    const p1 = { x: a.x + pl[0], y: a.y + pl[1] }
    const A = (a.startBinding && byId.get(a.startBinding.elementId)) || inside(p0)
    const B = (a.endBinding && byId.get(a.endBinding.elementId)) || inside(p1)
    if ((!A && !B) || A === B) continue
    patches.set(a.id, { ...linkPatch(A, B, p0, p1, GAP), customData: { ...(a.customData || {}), collegamento: type } })
    if (A) addBound(A, a.id)
    if (B) addBound(B, a.id)
  }
  if (!patches.size) return
  api.updateScene({
    elements: all.map((el) => (patches.has(el.id) ? newElementWith(el, patches.get(el.id)) : el)),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  })
}

// ---------------------------------------------------------------- legende e tabelle

/** Legenda dei tipi di collegamento: una riga per tipo, con titolo. */
export function insertLegend(api, title, styles) {
  const g = uid()
  const sk = [{ type: 'text', x: 0, y: -40, text: title, fontSize: 24, strokeColor: INK, groupIds: [g] }]
  styles.forEach((c, i) => {
    const y = i * 38
    sk.push({ type: 'arrow', x: 0, y: y + 12, points: [[0, 0], [70, 0]], strokeColor: c.color, strokeStyle: c.style || 'solid', strokeWidth: 1, startArrowhead: c.start ?? null, endArrowhead: c.end ?? null, groupIds: [g] })
    sk.push({ type: 'text', x: 86, y, text: c.hint ? `${c.label} — ${c.hint}` : c.label, fontSize: 18, strokeColor: INK, groupIds: [g] })
  })
  return placeAndAdd(api, sk)
}

/**
 * Tabella di celle (rettangoli con testo), modificabili una per una.
 * rows: righe di stringhe; la prima è l'intestazione se header=true. fills[r][c]: colore di una cella.
 */
export function tableSkeletons(rows, { x = 0, y = 0, cellW = 90, cellH = 44, colW = [], header = true, fontSize = 18, headFill = '#e7f5ff', fill = '#ffffff', fills } = {}) {
  const g = uid()
  const sk = []
  let yy = y
  rows.forEach((row, r) => {
    let xx = x
    row.forEach((txt, c) => {
      const w = colW[c] ?? cellW
      const bg = fills?.[r]?.[c] ?? (header && r === 0 ? headFill : fill)
      sk.push({ type: 'rectangle', x: xx, y: yy, width: w, height: cellH, strokeColor: INK, strokeWidth: 1, backgroundColor: bg, fillStyle: 'solid', groupIds: [g], label: { text: String(txt), fontSize, strokeColor: INK } })
      xx += w
    })
    yy += cellH
  })
  return sk
}
