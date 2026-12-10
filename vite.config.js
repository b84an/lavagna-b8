import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Excalidraw, se un font non è nella cartella indicata, prova a scaricarlo da esm.sh.
// Lo facciamo puntare alla nostra copia locale: l'app non dipende da CDN esterni.
const localExcalidrawFonts = {
  name: 'local-excalidraw-fonts',
  enforce: 'pre',
  transform(code, id) {
    if (!id.includes('@excalidraw') || !code.includes('ASSETS_FALLBACK_URL')) return null
    const out = code.replace(
      /("ASSETS_FALLBACK_URL",\s*)`https:\/\/esm\.sh\/[\s\S]*?\/dist\/prod\/`/,
      '$1(window.EXCALIDRAW_ASSET_PATH || "/")',
    )
    return out === code ? null : { code: out, map: null }
  },
}

// Spessori del tratto: quelli di Excalidraw (1 / 2 / 4) su una LIM risultano troppo grossi.
// Il "grosso" diventa il vecchio "sottile"; gli altri due sono più fini.
export const STROKE = { thin: 0.4, bold: 0.7, extraBold: 1 }
const thinnerStrokes = {
  name: 'thinner-strokes',
  enforce: 'pre',
  transform(code, id) {
    if (!id.includes('@excalidraw') || !code.includes('extraBold')) return null
    const out = code.replace(
      /(STROKE_WIDTH\s*=\s*\{\s*thin:\s*)1(,\s*bold:\s*)2(,\s*extraBold:\s*)4/,
      `$1${STROKE.thin}$2${STROKE.bold}$3${STROKE.extraBold}`,
    ).replace(
      /\{thin:1,bold:2,extraBold:4\}/,
      `{thin:${STROKE.thin},bold:${STROKE.bold},extraBold:${STROKE.extraBold}}`,
    )
    return out === code ? null : { code: out, map: null }
  },
}

// Ritocchi a Excalidraw fatti in fase di build (node_modules resta intatto).
const itExtra = JSON.parse(readFileSync(new URL('./src/excalidraw-it.json', import.meta.url), 'utf8'))
// Siti didattici che funzionano solo con allow-same-origin nell'iframe (es. OpenStreetMap resta
// bianca senza). Sono domini esterni: il permesso vale per la loro origine, non per la lavagna.
const SAME_ORIGIN_SITES = ['openstreetmap.org', 'geogebra.org', 'phet.colorado.edu', 'scratch.mit.edu', '*.wikipedia.org', 'learningapps.org', 'wordwall.net', 'artcraft.ivanbertotto.it']
const excalidrawTweaks = {
  name: 'excalidraw-tweaks',
  enforce: 'pre',
  transform(code, id) {
    if (!id.includes('@excalidraw')) return null
    let out = code
    // 1. elenco dei siti con allow-same-origin: Excalidraw lo legge da due insiemi, entrambi chiusi da "reddit.com"
    const extra = SAME_ORIGIN_SITES.map((d) => JSON.stringify(d)).join(',')
    out = out.replace(/("reddit\.com")(\s*)\]\)/g, `$1,${extra}$2])`)
    // 2. niente icona "apri collegamento" sui widget della lavagna (formule, frazioni)
    out = out.replace(
      /(\w+)\.link(\s*)&&(\s*)!(\w+)\.selectedElementIds\[\1\.id\]/g,
      '$1.link$2&&!$1.link.startsWith("https://lavagna.b8/")&&$3!$4.selectedElementIds[$1.id]',
    )
    // 3. iframe incorporati: al sito esterno arriva solo l'origine, mai l'indirizzo completo
    //    (che nei link condivisi contiene il codice ?v=… della lavagna)
    out = out.replace(/(["'`])no-referrer-when-downgrade\1/g, '$1strict-origin-when-cross-origin$1')
    // 4. traduzioni italiane mancanti, aggiunte all'oggetto della lingua prima dell'export
    if (/locales[\\/]it-IT-/.test(id)) {
      const m = out.match(/(\w+) as default/)
      if (m) {
        const merge = `;(function m(t,s){for(const k in s){if(s[k]&&typeof s[k]==="object"){t[k]=t[k]||{};m(t[k],s[k])}else if(!t[k])t[k]=s[k]}})(${m[1]},${JSON.stringify(itExtra)});\nexport`
        out = out.replace(/;?\s*export\s*\{(?=[^{}]*\bas default\b)/, (x) => merge + x.slice(x.indexOf('export') + 6))
      }
    }
    return out === code ? null : { code: out, map: null }
  },
}

// base relativa: l'app funziona in qualunque sottocartella (es. /board/).
export default defineConfig({
  base: './',
  plugins: [localExcalidrawFonts, thinnerStrokes, excalidrawTweaks, react()],
  // Excalidraw resta fuori dal pre-bundling (serve ai ritocchi qui sopra), ma le sue dipendenze
  // CommonJS vanno convertite, altrimenti in sviluppo la pagina resta bianca.
  optimizeDeps: { exclude: ['@excalidraw/excalidraw'], include: [
    'es6-promise-pool', 'png-chunks-extract', 'png-chunks-encode', 'png-chunk-text', 'pako', 'pica', 'image-blob-reduce',
    'lodash.throttle', 'lodash.debounce', 'fuzzy', 'points-on-curve', 'roughjs', 'perfect-freehand', 'clsx',
    'canvas-roundrect-polyfill', 'browser-fs-access', 'fractional-indexing', 'jotai', 'jotai-scope', 'tunnel-rat',
    '@radix-ui/react-popover', '@radix-ui/react-tabs', '@braintree/sanitize-url', '@excalidraw/laser-pointer',
  ].map((d) => `@excalidraw/excalidraw > ${d}`) },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 4000,
  },
  server: {
    // In sviluppo le chiamate all'API vanno all'Apache locale.
    // cookiePathRewrite: il PHP imposta il cookie per /board/, qui la pagina è servita da /
    proxy: { '/api.php': { target: 'http://127.0.0.1/board', changeOrigin: true, cookiePathRewrite: { '/board/': '/' } } },
  },
})
