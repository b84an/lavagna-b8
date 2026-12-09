import Panel, { Section } from './Panel.jsx'
import { Icon } from '../icons.jsx'

const BASE = 'https://artcraft.ivanbertotto.it/'
const APPS = [
  ['photocraft', 'PhotoCraft', 'Fotoritocco con livelli, maschere e testo'],
  ['vectorcraft', 'VectorCraft', 'Illustrazione vettoriale, loghi e icone'],
  ['designcraft', 'DesignCraft', 'Volantini, riviste e cataloghi'],
  ['deckcraft', 'DeckCraft', 'Presentazioni e diapositive'],
  ['wordcraft', 'WordCraft', 'Testi e documenti, .docx e .odt'],
  ['gridcraft', 'GridCraft', 'Fogli di calcolo e grafici'],
  ['pdfcraft', 'PdfCraft', 'Leggere e annotare i PDF'],
  ['cadcraft', 'CADCraft', 'Disegno tecnico 2D con quote'],
  ['solidcraft', 'SolidCraft', 'Progettazione 3D parametrica'],
  ['figcraft', 'FigCraft', 'Interfacce e prototipi'],
  ['lightcraft', 'LightCraft', 'Archivio foto e sviluppo raw'],
  ['filmcraft', 'FilmCraft', 'Montaggio video'],
  ['effectcraft', 'EffectCraft', 'Titoli, animazioni ed effetti'],
  ['soundcraft', 'SoundCraft', 'Registrazione e montaggio audio'],
  ['texturecraft', 'TextureCraft', 'Texture dipinte sui modelli 3D'],
  ['materialcraft', 'MaterialCraft', 'Materiali 3D con editor a nodi'],
]

function openSide(url) {
  const w = Math.round(window.screen.availWidth / 2)
  const h = window.screen.availHeight
  const win = window.open(url, 'artcraft', `popup=yes,width=${w},height=${h},left=${w},top=0`)
  if (!win) window.open(url, '_blank', 'noopener')
}

export default function ArtCraftPanel({ onClose }) {
  return (
    <Panel title="ArtCraft" onClose={onClose} intro="Gli strumenti creativi di ArtCraft si aprono in una finestra affiancata alla lavagna. Quando hai finito, esporta in PNG, SVG o PDF e trascina il file qui: diventa parte della lezione.">
      <Section title="Apri un'app">
        <div className="app-grid">
          {APPS.map(([id, name, desc]) => (
            <button key={id} type="button" className="app-card" onClick={() => openSide(BASE + id + '/')}>
              <img src={`${BASE}img/${id}.webp`} alt="" loading="lazy" />
              <span><strong>{name}</strong><small>{desc}</small></span>
            </button>
          ))}
        </div>
        <div className="btn-row">
          <a className="btn btn--ghost" href={BASE} target="_blank" rel="noopener noreferrer"><Icon name="open" size={18} /> Tutte le app ArtCraft</a>
        </div>
      </Section>
      <Section title="Dall'app alla lavagna" icon="download">
        <ol className="steps">
          <li>Crea il tuo lavoro nell'app (un disegno, una foto ritoccata, uno schema CAD).</li>
          <li>Esportalo come immagine (PNG, JPG, SVG) o come PDF.</li>
          <li>Trascina il file sulla lavagna: le immagini diventano oggetti, i PDF diventano pagine.</li>
        </ol>
      </Section>
    </Panel>
  )
}
