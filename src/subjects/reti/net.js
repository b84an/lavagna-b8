// Pacchetto "Sistemi e reti": apparati, cavi, calcoli e schemi pronti.
// Usato da src/panels/NetPanel.jsx; simboli, collegamenti e posizionamento vengono da ../kit.js.
import { INK, MONO, insertSymbol, startConnector, insertLegend, placeAndAdd, symbolSkeletons, registerSymbols, labeler } from '../kit.js'
import { SYMBOLS, CABLES } from './symbols.js'
import { uid } from '../../lib/elements.js'

export const insertDevice = (api, kind) => insertSymbol(api, 'reti', SYMBOLS, kind)

/** Cavo: freccia senza punte con colore e tratto del tipo; si aggancia agli apparati. */
export function startCable(api, cableId) {
  const c = CABLES.find((x) => x.id === cableId)
  if (c) startConnector(api, c)
}

export const insertCableLegend = (api) => insertLegend(api, 'Cavi', CABLES)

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
  registerSymbols(api, 'reti', SYMBOLS, ['router', 'switch', 'pc', 'cloud'])
  const lab = labeler(api)
  const dev = (k, x, y, id) => symbolSkeletons('reti', k, SYMBOLS[k], x, y, lab(SYMBOLS[k].prefix, SYMBOLS[k].label), id)
  const ids = { inet: uid(), r: uid(), sw1: uid(), sw2: uid(), pc: [uid(), uid(), uid(), uid()] }
  const sk = [
    ...dev('cloud', 640, -20, ids.inet), // a lato: il cavo non attraversa le etichette
    ...dev('router', 360, 0, ids.r),
    ...dev('switch', 120, 170, ids.sw1),
    ...dev('switch', 600, 170, ids.sw2),
    ...dev('pc', 0, 350, ids.pc[0]),
    ...dev('pc', 240, 350, ids.pc[1]),
    ...dev('pc', 480, 350, ids.pc[2]),
    ...dev('pc', 720, 350, ids.pc[3]),
    { type: 'text', x: 40, y: 480, text: 'LAN 1 · 192.168.1.0/24', fontSize: 20, strokeColor: '#1971c2' },
    { type: 'text', x: 520, y: 480, text: 'LAN 2 · 192.168.2.0/24', fontSize: 20, strokeColor: '#2f9e44' },
  ]
  const C = Object.fromEntries(CABLES.map((c) => [c.id, c]))
  const links = [
    [ids.inet, ids.r, C.seriale],
    [ids.r, ids.sw1, C.dritto],
    [ids.r, ids.sw2, C.dritto],
    [ids.sw1, ids.pc[0], C.dritto],
    [ids.sw1, ids.pc[1], C.dritto],
    [ids.sw2, ids.pc[2], C.dritto],
    [ids.sw2, ids.pc[3], C.dritto],
  ]
  return placeAndAdd(api, sk, { select: false, links })
}
