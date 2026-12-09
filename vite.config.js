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

// base relativa: l'app funziona in qualunque sottocartella (es. /board/).
export default defineConfig({
  base: './',
  plugins: [localExcalidrawFonts, react()],
  optimizeDeps: { exclude: ['@excalidraw/excalidraw'] },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 4000,
  },
  server: {
    // In sviluppo le chiamate all'API vanno all'Apache locale.
    proxy: { '/api.php': { target: 'http://127.0.0.1/board', changeOrigin: true } },
  },
})
