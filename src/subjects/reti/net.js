// Pacchetto "Sistemi e reti": inserimento di apparati, cavi, calcoli e schemi pronti.
// Usato da src/panels/NetPanel.jsx; restoreCableStyle è chiamato dall'onChange di App.jsx.
import { convertToExcalidrawElements, newElementWith, FONT_FAMILY, CaptureUpdateAction } from '@excalidraw/excalidraw'
import { withDefaults, addElements, freeSpot, viewCenter, uid } from '../../lib/elements.js'
import { SYMBOLS, CABLES, svgDataURL } from './symbols.js'

const INK = '#1D2B4F'
const SIZE = 80 // lato dei simboli sulla lavagna
const MONO = FONT_FAMILY['Comic Shanns'] ?? FONT_FAMILY.Cascadia ?? 3

// ---------------------------------------------------------------- apparati

const fileIdOf = (kind) => `reti-${kind}-v1`

function registerFile(api, kind) {
  api.addFiles([{ id: fileIdOf(kind), dataURL: svgDataURL(SYMBOLS[kind].svg), mimeType: 'image/svg+xml', created: Date.now() }])
}

/** Prossima etichetta libera per il tipo: R1, R2… (Internet non si numera). */
function nextLabel(api, kind, taken = new Set()) {
  const { prefix, label } = SYMBOLS[kind]
  if (!prefix) return label
  const used = new Set(taken)
  for (const e of api.getSceneElements()) if (e.type === 'text' && !e.isDeleted) used.add(e.text)
  let n = 1
  while (used.has(prefix + n)) n++
  return prefix + n
}

/** Scheletri di un apparato (immagine + etichetta sotto) raggruppati, con angolo in (x, y). */
function deviceSkeletons(kind, x, y, label, id = uid()) {
  const g = uid()
  return [
    { type: 'image', id, fileId: fileIdOf(kind), status: 'saved', x, y, width: SIZE, height: SIZE, groupIds: [g], customData: { reti: kind } },
    { type: 'text', id: id + '-t', x, y: y + SIZE + 4, text: label, fontSize: 20, textAlign: 'center', strokeColor: INK, groupIds: [g], customData: { retiLabel: kind } },
  ]
}

/** Dopo la conversione, centra ogni etichetta sotto il suo apparato. */
function centerLabels(els) {
  const byId = new Map(els.map((e) => [e.id, e]))
  return els.map((e) => {
    if (e.type !== 'text' || !e.customData?.retiLabel) return e
    const img = byId.get(e.id.slice(0, -2))
    return img ? newElementWith(e, { x: img.x + (SIZE - e.width) / 2 }) : e
  })
}

/**
 * Cavi agganciati tra apparati già convertiti. Gli scheletri di Excalidraw agganciano le
 * frecce solo a rettangoli, ellissi e testi, non alle immagini: qui si fa a mano, con gli
 * stessi campi (startBinding/endBinding e boundElements) che Excalidraw usa quando si
 * disegna un cavo con il mouse.
 */
function withCables(els, cables) {
  const GAP = 6
  const byId = new Map(els.map((e) => [e.id, e]))
  const bound = new Map()
  const arrows = []
  for (const [a, b, type] of cables) {
    const A = byId.get(a), B = byId.get(b)
    const c = CABLES.find((x) => x.id === type) || CABLES[0]
    if (!A || !B) continue
    const ca = { x: A.x + A.width / 2, y: A.y + A.height / 2 }, cb = { x: B.x + B.width / 2, y: B.y + B.height / 2 }
    const dx = cb.x - ca.x, dy = cb.y - ca.y
    const len = Math.hypot(dx, dy) || 1
    // punto in cui la retta tra i centri esce dal riquadro, più un piccolo distacco
    const edge = (E) => Math.min(E.width / 2 / (Math.abs(dx) || 1e-9), E.height / 2 / (Math.abs(dy) || 1e-9)) * len + GAP
    const ta = edge(A), tb = edge(B)
    const s = { x: ca.x + (dx / len) * ta, y: ca.y + (dy / len) * ta }
    const e = { x: cb.x - (dx / len) * tb, y: cb.y - (dy / len) * tb }
    const [arrow] = convertToExcalidrawElements([withDefaults({
      type: 'arrow', x: s.x, y: s.y, points: [[0, 0], [e.x - s.x, e.y - s.y]],
      startArrowhead: null, endArrowhead: null, strokeColor: c.color, strokeStyle: c.style, strokeWidth: 1,
      customData: { cavo: c.id },
    })])
    arrows.push(newElementWith(arrow, {
      startBinding: { elementId: a, focus: 0, gap: GAP },
      endBinding: { elementId: b, focus: 0, gap: GAP },
    }))
    for (const id of [a, b]) bound.set(id, [...(bound.get(id) || []), { id: arrow.id, type: 'arrow' }])
  }
  const out = els.map((e) => (bound.has(e.id) ? newElementWith(e, { boundElements: [...(e.boundElements || []), ...bound.get(e.id)] }) : e))
  return [...out, ...arrows]
}

function placeAndAdd(api, skeletons, { select = true, cables = [] } = {}) {
  let els = centerLabels(convertToExcalidrawElements(skeletons.map(withDefaults), { regenerateIds: false }))
  if (cables.length) els = withCables(els, cables)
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

export function insertDevice(api, kind) {
  registerFile(api, kind)
  return placeAndAdd(api, deviceSkeletons(kind, 0, 0, nextLabel(api, kind)))
}

// ---------------------------------------------------------------- cavi
// Un cavo è una freccia senza punte con colore e tratto del tipo scelto. Si imposta lo stile
// corrente di Excalidraw e si attiva lo strumento freccia; appena si torna a un altro
// strumento (Excalidraw lo fa da solo dopo aver disegnato) lo stile di prima viene ripristinato.

const STYLE_KEYS = ['currentItemStrokeColor', 'currentItemStrokeStyle', 'currentItemStrokeWidth', 'currentItemStartArrowhead', 'currentItemEndArrowhead', 'currentItemArrowType', 'currentItemRoughness']
let savedStyle = null
let cableBefore = null // id delle frecce già presenti quando si è scelto il cavo
let cableType = null

export function startCable(api, cableId) {
  const c = CABLES.find((x) => x.id === cableId)
  if (!c) return
  const s = api.getAppState()
  if (!savedStyle) savedStyle = Object.fromEntries(STYLE_KEYS.map((k) => [k, s[k]]))
  cableBefore = new Set(api.getSceneElementsIncludingDeleted().filter((e) => e.type === 'arrow').map((e) => e.id))
  cableType = c.id
  api.updateScene({
    appState: {
      currentItemStrokeColor: c.color,
      currentItemStrokeStyle: c.style,
      currentItemStrokeWidth: 1,
      currentItemStartArrowhead: null,
      currentItemEndArrowhead: null,
      currentItemArrowType: 'sharp',
      currentItemRoughness: 0,
    },
  })
  api.setActiveTool({ type: 'arrow' })
}

/** Da chiamare a ogni cambiamento: finito il cavo, lo aggancia e rimette lo stile di prima. */
export function restoreCableStyle(api, appState) {
  if (!savedStyle || appState.activeTool?.type === 'arrow') return
  const prev = savedStyle
  const before = cableBefore, type = cableType
  savedStyle = null
  cableBefore = cableType = null
  setTimeout(() => {
    api.updateScene({ appState: prev })
    if (before) snapNewCables(api, before, type)
  }, 0)
}

/** Punto del bordo del riquadro E sulla retta che va dal suo centro verso `to`, più un distacco. */
function edgePoint(E, to, gap) {
  const c = { x: E.x + E.width / 2, y: E.y + E.height / 2 }
  const dx = to.x - c.x, dy = to.y - c.y
  const len = Math.hypot(dx, dy) || 1
  const t = Math.min(E.width / 2 / (Math.abs(dx) || 1e-9), E.height / 2 / (Math.abs(dy) || 1e-9)) * len + gap
  return { x: c.x + (dx / len) * t, y: c.y + (dy / len) * t }
}

/**
 * Excalidraw aggancia una freccia solo se la si comincia o finisce vicino al bordo di un
 * oggetto; su una LIM invece si parte dal centro dell'apparato. Qui, per i cavi appena
 * disegnati, ogni estremo che cade dentro un apparato viene agganciato a quell'apparato e
 * portato sul suo bordo, con gli stessi campi che Excalidraw usa per i suoi agganci.
 */
function snapNewCables(api, before, type) {
  const GAP = 6, MARGIN = 12
  const all = api.getSceneElementsIncludingDeleted()
  const devices = all.filter((e) => !e.isDeleted && e.type === 'image' && e.customData?.reti)
  const fresh = all.filter((e) => !e.isDeleted && e.type === 'arrow' && !before.has(e.id) && e.points.length >= 2)
  if (!fresh.length || !devices.length) return
  const inside = (p) => devices.find((d) => p.x >= d.x - MARGIN && p.x <= d.x + d.width + MARGIN && p.y >= d.y - MARGIN && p.y <= d.y + d.height + MARGIN)
  const byId = new Map(all.map((e) => [e.id, e]))
  const patches = new Map() // id → modifiche
  const addBound = (dev, arrowId) => {
    const cur = patches.get(dev.id)?.boundElements ?? dev.boundElements ?? []
    if (!cur.some((b) => b.id === arrowId)) patches.set(dev.id, { boundElements: [...cur, { id: arrowId, type: 'arrow' }] })
  }
  for (const a of fresh) {
    const p0 = { x: a.x + a.points[0][0], y: a.y + a.points[0][1] }
    const pl = a.points.at(-1)
    const p1 = { x: a.x + pl[0], y: a.y + pl[1] }
    const A = (a.startBinding && byId.get(a.startBinding.elementId)) || inside(p0)
    const B = (a.endBinding && byId.get(a.endBinding.elementId)) || inside(p1)
    if ((!A && !B) || A === B) continue
    const center = (E) => ({ x: E.x + E.width / 2, y: E.y + E.height / 2 })
    const s = A ? edgePoint(A, B ? center(B) : p1, GAP) : p0
    const e = B ? edgePoint(B, A ? center(A) : p0, GAP) : p1
    patches.set(a.id, {
      x: s.x, y: s.y,
      points: [[0, 0], [e.x - s.x, e.y - s.y]],
      width: Math.abs(e.x - s.x), height: Math.abs(e.y - s.y),
      startBinding: A ? { elementId: A.id, focus: 0, gap: GAP } : null,
      endBinding: B ? { elementId: B.id, focus: 0, gap: GAP } : null,
      customData: { ...(a.customData || {}), cavo: type },
    })
    if (A) addBound(A, a.id)
    if (B) addBound(B, a.id)
  }
  if (!patches.size) return
  api.updateScene({
    elements: all.map((el) => (patches.has(el.id) ? newElementWith(el, patches.get(el.id)) : el)),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  })
}

/** Legenda dei cavi, da proiettare accanto allo schema. */
export function insertCableLegend(api) {
  const sk = []
  const g = uid()
  sk.push({ type: 'text', x: 0, y: -40, text: 'Cavi', fontSize: 24, strokeColor: INK, groupIds: [g] })
  CABLES.forEach((c, i) => {
    const y = i * 38
    sk.push({ type: 'line', x: 0, y: y + 12, points: [[0, 0], [70, 0]], strokeColor: c.color, strokeStyle: c.style, strokeWidth: 1, groupIds: [g] })
    sk.push({ type: 'text', x: 86, y, text: `${c.label} — ${c.hint}`, fontSize: 18, strokeColor: INK, groupIds: [g] })
  })
  return placeAndAdd(api, sk)
}

// ---------------------------------------------------------------- numeri e indirizzi

const BASES = { 10: /^\d+$/, 2: /^[01]+$/, 16: /^[0-9a-f]+$/i }

/** Converte un numero tra basi 10, 2 e 16 (fino a 32 bit). Restituisce null se non valido. */
export function convertNumber(text, base) {
  const t = String(text).replace(/[\s_.]/g, '')
  if (!t || !BASES[base].test(t)) return null
  const n = parseInt(t, base)
  if (!Number.isSafeInteger(n) || n > 0xffffffff) return null
  const bin = n.toString(2)
  const padded = bin.padStart(Math.ceil(bin.length / 4) * 4, '0')
  return {
    dec: n.toString(10),
    bin: padded.replace(/(.{4})(?=.)/g, '$1 '),
    hex: n.toString(16).toUpperCase(),
  }
}

const SUB = { 2: '₂', 10: '₁₀', 16: '₁₆' }

export function insertConversion(api, r) {
  return placeAndAdd(api, [{ type: 'text', x: 0, y: 0, text: `${r.dec}${SUB[10]} = ${r.bin}${SUB[2]} = ${r.hex}${SUB[16]}`, fontSize: 28, strokeColor: INK }])
}

const ipToInt = (p) => p.reduce((a, o) => a * 256 + o, 0)
const intToIp = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.')
const binOctets = (n) => [24, 16, 8, 0].map((s) => (Math.floor(n / 2 ** s) % 256).toString(2).padStart(8, '0')).join('.')

function parseIp(s) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s.trim())
  if (!m) return null
  const p = m.slice(1).map(Number)
  return p.every((o) => o <= 255) ? p : null
}

/**
 * Calcolo di sottorete. Accetta "192.168.1.10/26", "192.168.1.10 255.255.255.192" o
 * "192.168.1.10/255.255.255.192". Restituisce { error } oppure i campi calcolati.
 */
export function subnet(input) {
  const parts = String(input).trim().split(/[\s/]+/)
  if (parts.length !== 2) return { error: 'Scrivi indirizzo e maschera, per esempio 192.168.1.10/24' }
  const ip = parseIp(parts[0])
  if (!ip) return { error: "L'indirizzo IP non è valido: quattro numeri da 0 a 255 separati da punti" }
  let bits
  if (/^\d{1,2}$/.test(parts[1])) {
    bits = Number(parts[1])
    if (bits > 32) return { error: 'Il prefisso va da /0 a /32' }
  } else {
    const m = parseIp(parts[1])
    if (!m) return { error: 'La maschera non è valida' }
    const b = binOctets(ipToInt(m)).replace(/\./g, '')
    if (!/^1*0*$/.test(b)) return { error: 'La maschera non è valida: gli 1 devono stare tutti a sinistra' }
    bits = b.indexOf('0') === -1 ? 32 : b.indexOf('0')
  }
  const ipN = ipToInt(ip)
  const size = 2 ** (32 - bits)
  const net = Math.floor(ipN / size) * size
  const bc = net + size - 1
  const maskN = 2 ** 32 - size
  const hosts = bits === 32 ? 1 : bits === 31 ? 2 : size - 2
  const first = bits >= 31 ? net : net + 1
  const last = bits >= 31 ? bc : bc - 1
  const o = ip[0], o2 = ip[1]
  const priv = o === 10 || (o === 172 && o2 >= 16 && o2 <= 31) || (o === 192 && o2 === 168)
  const cls = o < 128 ? 'A' : o < 192 ? 'B' : o < 224 ? 'C' : o < 240 ? 'D (multicast)' : 'E (riservata)'
  return {
    ip: intToIp(ipN),
    bits,
    mask: intToIp(maskN),
    wildcard: intToIp(size - 1),
    network: intToIp(net),
    broadcast: intToIp(bc),
    first: intToIp(first),
    last: intToIp(last),
    hosts,
    ipBin: binOctets(ipN),
    maskBin: binOctets(maskN),
    note: `Classe ${cls}${priv ? ' · indirizzo privato' : o === 127 ? ' · loopback' : ''}`,
    isHost: ipN !== net && ipN !== bc,
  }
}

export function insertSubnet(api, r, withBinary) {
  const rows = [
    ['Indirizzo', `${r.ip}/${r.bits}`],
    ['Maschera', r.mask],
    ['Rete', r.network],
    ['Broadcast', r.broadcast],
    ['Host', `${r.first} – ${r.last}  (${r.hosts.toLocaleString('it-IT')})`],
  ]
  if (withBinary) rows.splice(2, 0, ['IP binario', r.ipBin], ['Masch. bin.', r.maskBin])
  const w = Math.max(...rows.map((x) => x[0].length))
  const text = rows.map(([k, v]) => k.padEnd(w + 2, ' ') + v).join('\n')
  return placeAndAdd(api, [{ type: 'text', x: 0, y: 0, text, fontSize: 22, fontFamily: MONO, strokeColor: INK }])
}

// ---------------------------------------------------------------- pila ISO/OSI e TCP/IP

const OSI = [
  ['7 · Applicazione', '#ffe3e3'],
  ['6 · Presentazione', '#ffe8cc'],
  ['5 · Sessione', '#fff3bf'],
  ['4 · Trasporto', '#d3f9d8'],
  ['3 · Rete', '#c5f6fa'],
  ['2 · Collegamento dati', '#d0ebff'],
  ['1 · Fisico', '#e5dbff'],
]
// [nome, primo livello OSI, ultimo livello OSI (indici in OSI), esempi]
const TCPIP = [
  ['Applicazione', 0, 2, 'HTTP · DNS · SMTP · FTP'],
  ['Trasporto', 3, 3, 'TCP · UDP'],
  ['Internet', 4, 4, 'IP · ICMP · ARP'],
  ['Accesso alla rete', 5, 6, 'Ethernet · Wi-Fi · cavi e segnali'],
]

export function insertOsi(api) {
  const H = 50, W1 = 280, W2 = 220, W3 = 330, GAP = 16
  const sk = []
  const g = uid()
  const box = (x, y, w, h, text, bg, extra = {}) =>
    sk.push({ type: 'rectangle', x, y, width: w, height: h, backgroundColor: bg, fillStyle: 'solid', strokeColor: INK, strokeWidth: 1, roundness: { type: 3 }, groupIds: [g], label: { text, fontSize: 20, strokeColor: INK, ...extra } })
  sk.push({ type: 'text', x: 0, y: -40, text: 'ISO/OSI', fontSize: 24, strokeColor: INK, groupIds: [g] })
  sk.push({ type: 'text', x: W1 + GAP, y: -40, text: 'TCP/IP', fontSize: 24, strokeColor: INK, groupIds: [g] })
  sk.push({ type: 'text', x: W1 + W2 + GAP * 2, y: -40, text: 'Esempi', fontSize: 24, strokeColor: INK, groupIds: [g] })
  OSI.forEach(([t, bg], i) => box(0, i * H, W1, H - 4, t, bg))
  for (const [t, a, b, ex] of TCPIP) {
    const y = a * H, h = (b - a + 1) * H - 4
    box(W1 + GAP, y, W2, h, t, OSI[a][1])
    box(W1 + W2 + GAP * 2, y, W3, h, ex, '#ffffff', { fontSize: 18 })
  }
  return placeAndAdd(api, sk)
}

// ---------------------------------------------------------------- rete di esempio

/** Due LAN collegate da un router: punto di partenza da completare con la classe. */
export function insertTwoLans(api) {
  for (const k of ['router', 'switch', 'pc', 'cloud']) registerFile(api, k)
  const taken = new Set()
  const lab = (k) => {
    const l = nextLabel(api, k, taken)
    taken.add(l)
    return l
  }
  const ids = { inet: uid(), r: uid(), sw1: uid(), sw2: uid(), pc: [uid(), uid(), uid(), uid()] }
  const sk = [
    ...deviceSkeletons('cloud', 640, -20, 'Internet', ids.inet), // a lato: il cavo non attraversa le etichette
    ...deviceSkeletons('router', 360, 0, lab('router'), ids.r),
    ...deviceSkeletons('switch', 120, 170, lab('switch'), ids.sw1),
    ...deviceSkeletons('switch', 600, 170, lab('switch'), ids.sw2),
    ...deviceSkeletons('pc', 0, 350, lab('pc'), ids.pc[0]),
    ...deviceSkeletons('pc', 240, 350, lab('pc'), ids.pc[1]),
    ...deviceSkeletons('pc', 480, 350, lab('pc'), ids.pc[2]),
    ...deviceSkeletons('pc', 720, 350, lab('pc'), ids.pc[3]),
  ]
  const cables = [
    [ids.inet, ids.r, 'seriale'],
    [ids.r, ids.sw1, 'dritto'],
    [ids.r, ids.sw2, 'dritto'],
    [ids.sw1, ids.pc[0], 'dritto'],
    [ids.sw1, ids.pc[1], 'dritto'],
    [ids.sw2, ids.pc[2], 'dritto'],
    [ids.sw2, ids.pc[3], 'dritto'],
  ]
  sk.push({ type: 'text', x: 40, y: 480, text: 'LAN 1 · 192.168.1.0/24', fontSize: 20, strokeColor: '#1971c2' })
  sk.push({ type: 'text', x: 520, y: 480, text: 'LAN 2 · 192.168.2.0/24', fontSize: 20, strokeColor: '#2f9e44' })
  return placeAndAdd(api, sk, { select: false, cables })
}
