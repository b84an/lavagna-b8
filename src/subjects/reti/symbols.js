// Simboli degli apparati di rete, disegnati per la Lavagna B8 (non sono le icone Cisco).
// Ogni simbolo è un SVG 96×96: tratto blu notte della lavagna, riempimenti tenui che si
// leggono sia sullo sfondo bianco sia su quelli scuri.

const INK = '#1D2B4F'

const wrap = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><g fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`

const BRICKS = (() => {
  let d = 'M12 34h72M12 48h72M12 62h72'
  const rows = [[20, 34, [36, 60]], [34, 48, [24, 48, 72]], [48, 62, [36, 60]], [62, 76, [24, 48, 72]]]
  for (const [y0, y1, xs] of rows) for (const x of xs) d += `M${x} ${y0}V${y1}`
  return d
})()

/** kind → { label, prefix (per numerare: R1, SW1…), svg } */
export const SYMBOLS = {
  router: {
    label: 'Router',
    prefix: 'R',
    svg: wrap(`
      <path d="M8 40v18c0 8.3 17.9 15 40 15s40-6.7 40-15V40" fill="#bcd6ff"/>
      <ellipse cx="48" cy="40" rx="40" ry="15" fill="#e3eeff"/>
      <path d="M21 40h15M21 40l5-4M21 40l5 4M75 40H60M75 40l-5-4M75 40l-5 4M48 28v8M48 28l-4 4M48 28l4 4M48 52v-8M48 52l-4-4M48 52l4-4"/>`),
  },
  switch: {
    label: 'Switch',
    prefix: 'SW',
    svg: wrap(`
      <path d="M8 40 22 28h66L74 40z" fill="#e6fcf5"/>
      <path d="M74 40 88 28v22L74 62z" fill="#96f2d7"/>
      <rect x="8" y="40" width="66" height="22" fill="#c3fae8"/>
      <path d="M18 47h40M53 43l5 4-5 4M64 56H24M29 52l-5 4 5 4"/>`),
  },
  hub: {
    label: 'Hub',
    prefix: 'HUB',
    svg: wrap(`
      <path d="M8 40 22 28h66L74 40z" fill="#fff9db"/>
      <path d="M74 40 88 28v22L74 62z" fill="#ffe066"/>
      <rect x="8" y="40" width="66" height="22" fill="#fff3bf"/>
      <path d="M16 51h6v5h-6zM28 51h6v5h-6zM40 51h6v5h-6zM52 51h6v5h-6zM64 46h3" stroke-width="2"/>`),
  },
  pc: {
    label: 'PC',
    prefix: 'PC',
    svg: wrap(`
      <rect x="12" y="12" width="72" height="50" rx="4" fill="#e7f5ff"/>
      <rect x="19" y="19" width="58" height="36" rx="1.5" fill="#a5d8ff"/>
      <path d="M40 62l-3 11h22l-3-11" fill="#dee2e6"/>
      <rect x="26" y="73" width="44" height="8" rx="3" fill="#dee2e6"/>`),
  },
  laptop: {
    label: 'Portatile',
    prefix: 'LAP',
    svg: wrap(`
      <rect x="20" y="18" width="56" height="42" rx="3.5" fill="#e7f5ff"/>
      <rect x="26" y="24" width="44" height="30" rx="1.5" fill="#a5d8ff"/>
      <path d="M10 64h76l-7 12H17z" fill="#dee2e6"/>
      <path d="M40 70h16"/>`),
  },
  server: {
    label: 'Server',
    prefix: 'SRV',
    svg: wrap(`
      <rect x="16" y="12" width="64" height="22" rx="3" fill="#e5dbff"/>
      <rect x="16" y="37" width="64" height="22" rx="3" fill="#e5dbff"/>
      <rect x="16" y="62" width="64" height="22" rx="3" fill="#e5dbff"/>
      <path d="M26 23h26M26 48h26M26 73h26"/>
      <circle cx="68" cy="23" r="3" fill="#40c057"/><circle cx="68" cy="48" r="3" fill="#40c057"/><circle cx="68" cy="73" r="3" fill="#40c057"/>`),
  },
  printer: {
    label: 'Stampante',
    prefix: 'PRN',
    svg: wrap(`
      <path d="M28 40V14h40v26" fill="#fff"/>
      <rect x="10" y="38" width="76" height="32" rx="5" fill="#e9ecef"/>
      <path d="M26 62v20h44V62" fill="#fff"/>
      <path d="M34 70h28M34 76h18M72 48h6"/>`),
  },
  ap: {
    label: 'Access point',
    prefix: 'AP',
    svg: wrap(`
      <path d="M36 54 30 30M60 54l6-24"/>
      <rect x="16" y="54" width="64" height="18" rx="9" fill="#ffe8cc"/>
      <path d="M40 32a12 12 0 0 1 16 0M33 25a22 22 0 0 1 30 0M26 18a32 32 0 0 1 44 0"/>
      <circle cx="30" cy="63" r="2.5" fill="#40c057"/><circle cx="40" cy="63" r="2.5" fill="#40c057"/>`),
  },
  firewall: {
    label: 'Firewall',
    prefix: 'FW',
    svg: wrap(`
      <rect x="12" y="20" width="72" height="56" fill="#ffc9c9"/>
      <path d="${BRICKS}" stroke-width="2"/>`),
  },
  cloud: {
    label: 'Internet',
    prefix: '',
    svg: wrap(`
      <path d="M26 72a16 16 0 0 1-1.5-31.9A23 23 0 0 1 68 34.5 18.8 18.8 0 0 1 70 72z" fill="#f1f3f5"/>`),
  },
  voip: {
    label: 'Telefono IP',
    prefix: 'TEL',
    svg: wrap(`
      <path d="M12 44h72l-6 34H18z" fill="#e9ecef"/>
      <path d="M14 38c0-14 68-14 68 0v6H66v-7H30v7H14z" fill="#adb5bd"/>
      <rect x="54" y="50" width="20" height="10" rx="1.5" fill="#a5d8ff"/>
      <path d="M26 54h4M36 54h4M26 62h4M36 62h4M26 70h4M36 70h4" stroke-width="3"/>`),
  },
  modem: {
    label: 'Modem',
    prefix: 'MODEM',
    svg: wrap(`
      <rect x="10" y="42" width="76" height="26" rx="7" fill="#e3fafc"/>
      <circle cx="24" cy="55" r="3" fill="#40c057"/><circle cx="35" cy="55" r="3" fill="#40c057"/><circle cx="46" cy="55" r="3" fill="#fab005"/>
      <path d="M58 55q4-7 8 0t8 0M70 42V26"/>`),
  },
  phone: {
    label: 'Smartphone',
    prefix: 'CELL',
    svg: wrap(`
      <rect x="32" y="10" width="32" height="76" rx="6" fill="#e7f5ff"/>
      <rect x="37" y="19" width="22" height="54" rx="1.5" fill="#a5d8ff"/>
      <path d="M45 79h6"/>`),
  },
}

export const SYMBOL_ORDER = ['router', 'switch', 'hub', 'pc', 'laptop', 'server', 'printer', 'ap', 'firewall', 'cloud', 'voip', 'modem', 'phone']

export const svgDataURL = (svg) => 'data:image/svg+xml;base64,' + btoa(svg.replace(/\s*\n\s*/g, ''))

/**
 * Cavi: colore e tratto distinti, come nei simulatori di rete. I cavi sono frecce senza
 * punta, così restano agganciati agli apparati quando li si sposta.
 */
export const CABLES = [
  { id: 'dritto', label: 'Dritto', hint: 'PC–switch, switch–router', color: INK, style: 'solid' },
  { id: 'incrociato', label: 'Incrociato', hint: 'Tra apparati uguali', color: INK, style: 'dashed' },
  { id: 'seriale', label: 'Seriale', hint: 'Router–router (WAN)', color: '#e03131', style: 'solid' },
  { id: 'fibra', label: 'Fibra ottica', hint: 'Lunghe distanze', color: '#f08c00', style: 'solid' },
  { id: 'console', label: 'Console', hint: 'Configurazione', color: '#1971c2', style: 'dashed' },
  { id: 'wireless', label: 'Wireless', hint: 'Collegamento Wi-Fi', color: '#9c36b5', style: 'dotted' },
]
