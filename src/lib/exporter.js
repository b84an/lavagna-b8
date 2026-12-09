// Esportazione delle pagine (PNG / PDF via stampa) con lo sfondo scolastico, e importazione di PDF.
import { exportToCanvas, getCommonBounds } from '@excalidraw/excalidraw'
import { paintBackground } from './backgrounds.js'
import { WIDGET_PREFIX } from './elements.js'

const PAD = 40

/** Disegna una pagina su canvas: sfondo + elementi. I widget sono resi come segnaposto. */
export async function renderPage(page, files, { scale = 2, maxSide = 4000 } = {}) {
  const elements = (page.elements || []).filter((e) => !e.isDeleted)
  let [x0, y0, x1, y1] = elements.length ? getCommonBounds(elements) : [0, 0, 1280, 720]
  x0 -= PAD; y0 -= PAD; x1 += PAD; y1 += PAD
  const w = Math.max(320, x1 - x0)
  const h = Math.max(240, y1 - y0)
  const k = Math.min(scale, maxSide / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * k)
  canvas.height = Math.round(h * k)
  const ctx = canvas.getContext('2d')
  ctx.save()
  ctx.scale(k, k)
  paintBackground(ctx, page.bg, { w, h, scrollX: -x0, scrollY: -y0, zoom: 1 })
  ctx.restore()
  if (elements.length) {
    const drawable = elements.filter((e) => e.type !== 'embeddable' && e.type !== 'iframe')
    const content = await exportToCanvas({
      elements: drawable.length ? drawable : elements,
      files,
      appState: { exportBackground: false, exportWithDarkMode: false },
      exportPadding: 0,
      getDimensions: (cw, ch) => ({ width: Math.ceil(cw * k), height: Math.ceil(ch * k), scale: k }),
    })
    // exportToCanvas allinea il contenuto ai propri limiti: lo riportiamo nell'origine giusta.
    const [cx0, cy0] = getCommonBounds(drawable.length ? drawable : elements)
    ctx.drawImage(content, (cx0 - x0) * k, (cy0 - y0) * k)
    // Segnaposto per pagine web, video, mappe e widget (non esportabili come immagine).
    for (const e of elements) {
      if (e.type !== 'embeddable' && e.type !== 'iframe') continue
      const ex = (e.x - x0) * k, ey = (e.y - y0) * k, ew = e.width * k, eh = e.height * k
      ctx.fillStyle = '#f2f5fb'
      ctx.fillRect(ex, ey, ew, eh)
      ctx.strokeStyle = '#1D2B4F'
      ctx.lineWidth = 2 * k
      ctx.strokeRect(ex, ey, ew, eh)
      ctx.fillStyle = '#1D2B4F'
      ctx.font = `${16 * k}px "Atkinson Hyperlegible Next", sans-serif`
      const label = e.link?.startsWith(WIDGET_PREFIX) ? widgetLabel(e) : e.link || ''
      wrapText(ctx, label, ex + 14 * k, ey + 28 * k, ew - 28 * k, 22 * k)
    }
  }
  return canvas
}

function widgetLabel(e) {
  const d = e.customData || {}
  if (d.widget === 'formula') return `Formula: ${d.latex}`
  if (d.widget === 'fraction') return `Frazione ${d.n}/${d.d}`
  return 'Elemento interattivo'
}

function wrapText(ctx, text, x, y, maxW, lh) {
  let line = ''
  for (const ch of String(text)) {
    if (ctx.measureText(line + ch).width > maxW) {
      ctx.fillText(line, x, y)
      line = ch
      y += lh
    } else line += ch
  }
  ctx.fillText(line, x, y)
}

export async function downloadPagePNG(page, files, name) {
  const canvas = await renderPage(page, files)
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'))
  downloadBlob(blob, `${safeName(name)}.png`)
}

/** Prepara tutte le pagine e apre la stampa del browser (da lì: "Salva come PDF"). */
export async function printPDF(pages, files, title, onProgress) {
  const holder = document.createElement('div')
  holder.className = 'print-holder'
  for (let i = 0; i < pages.length; i++) {
    onProgress?.(i + 1, pages.length)
    const canvas = await renderPage(pages[i], files, { scale: 1.6 })
    const img = document.createElement('img')
    img.src = canvas.toDataURL('image/png')
    img.alt = `Pagina ${i + 1}`
    const sheet = document.createElement('section')
    sheet.className = 'print-sheet'
    sheet.appendChild(img)
    holder.appendChild(sheet)
  }
  document.body.appendChild(holder)
  const oldTitle = document.title
  document.title = title
  await Promise.all([...holder.querySelectorAll('img')].map((i) => i.decode().catch(() => {})))
  const cleanup = () => {
    holder.remove()
    document.title = oldTitle
    window.removeEventListener('afterprint', cleanup)
  }
  window.addEventListener('afterprint', cleanup)
  window.print()
  setTimeout(() => document.body.contains(holder) && cleanup(), 60000)
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function safeName(s) {
  return (String(s || 'lavagna').normalize('NFKD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'lavagna').slice(0, 60)
}

/** Converte ogni pagina di un PDF in un'immagine (dataURL). */
export async function pdfToImages(file, onProgress) {
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise
  const out = []
  const max = Math.min(doc.numPages, 60)
  for (let i = 1; i <= max; i++) {
    onProgress?.(i, max)
    const page = await doc.getPage(i)
    const vp = page.getViewport({ scale: 1 })
    const scale = Math.min(2, 1600 / Math.max(vp.width, vp.height))
    const v = page.getViewport({ scale })
    const c = document.createElement('canvas')
    c.width = Math.round(v.width)
    c.height = Math.round(v.height)
    await page.render({ canvasContext: c.getContext('2d'), viewport: v }).promise
    out.push({ dataURL: c.toDataURL('image/jpeg', 0.85), w: c.width, h: c.height })
  }
  return { images: out, total: doc.numPages }
}
