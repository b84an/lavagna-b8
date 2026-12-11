import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'

// Catalogo di libraries.excalidraw.com, letto attraverso il server (la CSP non lascia
// scaricare file da altri siti). Le anteprime sono immagini: quelle arrivano direttamente.
const CATALOG_FILES = 'https://libraries.excalidraw.com/libraries/'
const SHOWN = 40

/** Elenco ricercabile del catalogo; i pulsanti di ogni voce li decide chi lo usa. */
export default function CatalogBrowser({ actions }) {
  const [catalog, setCatalog] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')

  useEffect(() => {
    let alive = true
    api.libCatalog().then((r) => alive && setCatalog(r.catalog), (e) => alive && setErr(e.message))
    return () => { alive = false }
  }, [])

  if (err) return <p className="error" role="alert">{err}</p>
  if (!catalog) return <p className="muted">Apro il catalogo…</p>

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const found = catalog.filter((c) => {
    const hay = `${c.name} ${c.description} ${c.author}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })

  return (
    <>
      <label className="field"><span>Cerca tra {catalog.length} librerie (i nomi sono quasi tutti in inglese)</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="es. arrows, flowchart, network, science" />
      </label>
      <ul className="lib-catalog">
        {found.slice(0, SHOWN).map((c) => (
          <li key={c.source}>
            {c.preview && <img src={CATALOG_FILES + c.preview} alt="" loading="lazy" referrerPolicy="no-referrer" />}
            <div className="lib-meta">
              <strong>{c.name}</strong>
              {c.author && <small>{c.author}</small>}
              {c.description && <p>{c.description}</p>}
            </div>
            <div className="lib-buttons">{actions(c)}</div>
          </li>
        ))}
      </ul>
      {found.length > SHOWN && <p className="muted small">Ne mostro {SHOWN} su {found.length}: affina la ricerca.</p>}
      {found.length === 0 && <p className="muted">Nessuna libreria trovata.</p>}
    </>
  )
}
