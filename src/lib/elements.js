// Helper per creare e inserire elementi Excalidraw dalla nostra interfaccia.
import { convertToExcalidrawElements, newElementWith, CaptureUpdateAction, FONT_FAMILY } from '@excalidraw/excalidraw'

const TEXT_FONT = FONT_FAMILY.Nunito ?? FONT_FAMILY.Helvetica

/** Valori predefiniti per gli elementi generati: carattere leggibile e tratto preciso. */
export function withDefaults(sk) {
  const out = { roughness: 0, ...sk }
  // Per linee e frecce date per punti, larghezza e altezza vanno ricavate dai punti:
  // altrimenti restano a 100×0 e falsano posizionamento e adattamento della vista.
  if ((out.type === 'line' || out.type === 'arrow') && Array.isArray(out.points) && out.points.length > 1 && out.width == null) {
    const xs = out.points.map((p) => p[0]), ys = out.points.map((p) => p[1])
    out.width = Math.max(...xs) - Math.min(...xs)
    out.height = Math.max(...ys) - Math.min(...ys)
  }
  if (out.type === 'text' && out.fontFamily == null) out.fontFamily = TEXT_FONT
  if (out.label && out.label.fontFamily == null) out.label = { ...out.label, fontFamily: TEXT_FONT }
  return out
}

export const WIDGET_PREFIX = 'https://lavagna.b8/w/'

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

/** Centro dell'area visibile, in coordinate di scena. */
export function viewCenter(api) {
  const s = api.getAppState()
  const z = s.zoom.value
  return { x: s.width / 2 / z - s.scrollX, y: s.height / 2 / z - s.scrollY }
}

/** Converte coordinate dello schermo (rispetto al contenitore) in coordinate di scena e viceversa. */
export function toScene(view, x, y) {
  return { x: x / view.zoom - view.scrollX, y: y / view.zoom - view.scrollY }
}
export function toScreen(view, x, y) {
  return { x: (x + view.scrollX) * view.zoom, y: (y + view.scrollY) * view.zoom }
}

/**
 * Aggiunge elementi (scheletri o elementi completi) alla scena, centrati nella vista se
 * center=true, e li seleziona. Restituisce gli elementi creati.
 */
export function insertSkeletons(api, skeletons, { center = true, select = true } = {}) {
  let els = convertToExcalidrawElements(skeletons.map(withDefaults), { regenerateIds: false })
  if (center && els.length) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const e of els) {
      minX = Math.min(minX, e.x)
      minY = Math.min(minY, e.y)
      maxX = Math.max(maxX, e.x + Math.abs(e.width))
      maxY = Math.max(maxY, e.y + Math.abs(e.height))
    }
    const c = viewCenter(api)
    const w = maxX - minX, h = maxY - minY
    const spot = freeSpot(api, c.x - w / 2, c.y - h / 2, w, h)
    const dx = spot.x - minX
    const dy = spot.y - minY
    els = els.map((e) => newElementWith(e, { x: e.x + dx, y: e.y + dy }))
  }
  return addElements(api, els, { select })
}

/**
 * Cerca, a partire da (x,y), un posto in cui un riquadro w×h non copre ciò che è già sulla
 * lavagna: prova a destra, sotto, a sinistra e sopra, allontanandosi un po' per volta.
 */
export function freeSpot(api, x, y, w, h) {
  const boxes = api
    .getSceneElements()
    .filter((e) => !e.containerId && !e.locked)
    .map((e) => [e.x, e.y, e.x + Math.abs(e.width), e.y + Math.abs(e.height)])
  const GAP = 30
  const clear = (px, py) => !boxes.some(([a, b, c, d]) => px < c + GAP && px + w > a - GAP && py < d + GAP && py + h > b - GAP)
  if (clear(x, y)) return { x, y }
  for (let ring = 1; ring <= 8; ring++) {
    const sx = (w + GAP) * ring * 0.5, sy = (h + GAP) * ring * 0.5
    for (const [ox, oy] of [[sx, 0], [0, sy], [-sx, 0], [0, -sy], [sx, sy], [-sx, sy], [sx, -sy], [-sx, -sy]]) {
      if (clear(x + ox, y + oy)) return { x: x + ox, y: y + oy }
    }
  }
  return { x, y }
}

export function addElements(api, els, { select = true, fit = select } = {}) {
  const current = api.getSceneElementsIncludingDeleted()
  let appState
  if (select) {
    appState = { selectedElementIds: Object.fromEntries(els.filter((e) => !e.containerId).map((e) => [e.id, true])) }
    // se gli elementi formano un unico gruppo, si seleziona il gruppo (un solo riquadro)
    const g = els[0]?.groupIds?.[0]
    if (g && els.every((e) => e.groupIds?.includes(g))) appState.selectedGroupIds = { [g]: true }
  }
  api.updateScene({
    elements: [...current, ...els],
    appState,
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  })
  if (fit && els.length) fitIfNeeded(api, els)
  return els
}

/** Se gli elementi non entrano nella vista, allontana lo zoom per mostrarli tutti. */
export function fitIfNeeded(api, els) {
  const s = api.getAppState()
  const z = s.zoom.value
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const e of els) {
    minX = Math.min(minX, e.x); minY = Math.min(minY, e.y)
    maxX = Math.max(maxX, e.x + Math.abs(e.width)); maxY = Math.max(maxY, e.y + Math.abs(e.height))
  }
  // margini: barra degli strumenti in alto, pannelli a destra, barra delle pagine in basso
  const vx0 = -s.scrollX, vy0 = -s.scrollY, vx1 = vx0 + s.width / z, vy1 = vy0 + s.height / z
  if (minX < vx0 || minY < vy0 + 70 / z || maxX > vx1 - 120 / z || maxY > vy1 - 110 / z) {
    api.scrollToContent(els, { fitToViewport: true, viewportZoomFactor: 0.75, animate: true })
  }
}

export function updateElement(api, id, patch) {
  const els = api.getSceneElementsIncludingDeleted().map((e) => (e.id === id ? newElementWith(e, patch) : e))
  api.updateScene({ elements: els, captureUpdate: CaptureUpdateAction.IMMEDIATELY })
}

export function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

export function imageSize(dataURL) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight })
    img.onerror = () => reject(new Error('Immagine non leggibile'))
    img.src = dataURL
  })
}

/** Riduce le immagini troppo grandi, per non appesantire la lavagna salvata. */
export async function shrinkImage(dataURL, maxSide = 1600) {
  const { w, h } = await imageSize(dataURL)
  if (Math.max(w, h) <= maxSide || dataURL.startsWith('data:image/svg')) return { dataURL, w, h }
  const k = maxSide / Math.max(w, h)
  const c = document.createElement('canvas')
  c.width = Math.round(w * k)
  c.height = Math.round(h * k)
  const img = new Image()
  img.src = dataURL
  await img.decode()
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  const type = dataURL.startsWith('data:image/png') ? 'image/png' : 'image/jpeg'
  return { dataURL: c.toDataURL(type, 0.88), w: c.width, h: c.height }
}

/** Crea lo scheletro di un'immagine (aggiungendo il file alla scena). */
export async function imageSkeleton(api, dataURL, { x = 0, y = 0, maxW = 560, maxH = 420 } = {}) {
  const img = await shrinkImage(dataURL)
  const mimeType = img.dataURL.slice(5, img.dataURL.indexOf(';'))
  const fileId = uid()
  api.addFiles([{ id: fileId, dataURL: img.dataURL, mimeType, created: Date.now() }])
  const k = Math.min(1, maxW / img.w, maxH / img.h)
  return { type: 'image', fileId, x, y, width: img.w * k, height: img.h * k, status: 'saved' }
}

export async function insertImage(api, dataURL, opts = {}) {
  const sk = await imageSkeleton(api, dataURL, opts)
  return insertSkeletons(api, [sk], { center: opts.center !== false })
}

/** Widget interattivo (formula, frazione…) reso da renderEmbeddable. */
export function widgetElement(kind, data, width, height) {
  const [base] = convertToExcalidrawElements([
    { type: 'rectangle', x: 0, y: 0, width, height, strokeColor: 'transparent', backgroundColor: 'transparent' },
  ])
  return {
    ...base,
    type: 'embeddable',
    link: WIDGET_PREFIX + kind,
    strokeWidth: 0,
    roundness: null,
    customData: { widget: kind, ...data },
  }
}

export function webEmbedElement(url, width = 640, height = 400) {
  const [base] = convertToExcalidrawElements([
    { type: 'rectangle', x: 0, y: 0, width, height, strokeColor: '#1D2B4F', backgroundColor: 'transparent' },
  ])
  return { ...base, type: 'embeddable', link: url, strokeWidth: 1, roundness: null }
}

export function insertWidget(api, kind, data, width, height) {
  const el = widgetElement(kind, data, width, height)
  const c = viewCenter(api)
  const spot = freeSpot(api, c.x - width / 2, c.y - height / 2, width, height)
  return addElements(api, [{ ...el, ...spot }])
}
