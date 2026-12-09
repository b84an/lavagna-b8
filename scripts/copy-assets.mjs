// Copia i font di Excalidraw accanto all'app, così non vengono scaricati da CDN esterni.
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'node_modules/@excalidraw/excalidraw/dist/prod/fonts')
const targets = [join(root, 'public/excalidraw-assets/fonts')]
if (existsSync(join(root, 'dist'))) targets.push(join(root, 'dist/excalidraw-assets/fonts'))
for (const t of targets) {
  mkdirSync(t, { recursive: true })
  cpSync(src, t, { recursive: true })
}
console.log('Font di Excalidraw copiati in', targets.join(', '))
