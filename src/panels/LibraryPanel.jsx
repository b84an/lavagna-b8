import { useState } from 'react'
import Panel, { Section } from './Panel.jsx'
import { Icon } from '../icons.jsx'
import { api } from '../lib/api.js'
import CatalogBrowser from './LibraryCatalog.jsx'

// Si apre dal pulsante «Sfoglia librerie» della Libreria di Excalidraw, che altrimenti
// porterebbe fuori dalla lavagna, su libraries.excalidraw.com.
export default function LibraryPanel({ xapi, user, isShared, onLogin, onClose }) {
  const [busy, setBusy] = useState('')
  const [added, setAdded] = useState({})
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  // Gli oggetti già presenti tra le librerie condivise non si duplicano nella propria.
  const addToLibrary = (items) => xapi.updateLibrary({
    libraryItems: items.filter((i) => !isShared(i.id)),
    merge: true,
    openLibraryMenu: true,
    defaultStatus: 'published',
  })

  const run = async (key, fn, done) => {
    setBusy(key)
    setErr('')
    setMsg('')
    try {
      await fn()
      if (done) setMsg(done)
    } catch (e) {
      setErr(e.message || 'Operazione non riuscita')
    } finally {
      setBusy('')
    }
  }

  const upload = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    // Excalidraw legge da sé il file .excalidrawlib e ne controlla il formato.
    run('upload', () => xapi.updateLibrary({ libraryItems: f, merge: true, openLibraryMenu: true }), `«${f.name}» aggiunta alla tua libreria.`)
  }

  const fromCatalog = (c) => run(c.source, async () => {
    const r = await api.libFetch(c.source)
    await addToLibrary(r.items)
    setAdded((a) => ({ ...a, [c.source]: true }))
  }, `«${c.name}» aggiunta alla tua libreria.`)

  const forEveryone = (c) => run('all:' + c.source, async () => {
    await api.libInstall(c.source)
    window.dispatchEvent(new Event('b8:libraries'))
  }, `«${c.name}» installata per tutti.`)

  return (
    <Panel title="Sfoglia librerie" onClose={onClose} side="left">
      <p className="panel-intro">
        Le librerie aggiunte qui entrano nella tua Libreria, qui a destra,{' '}
        {user ? 'e restano salvate nel tuo account.' : 'e restano salvate in questo browser.'}
      </p>
      <Section title="Da un file">
        <label className="btn">
          <Icon name="plus" size={18} /> {busy === 'upload' ? 'Aggiungo…' : 'Carica un file .excalidrawlib'}
          <input type="file" accept=".excalidrawlib,.json,application/json" onChange={upload} hidden disabled={!!busy} />
        </label>
      </Section>
      {msg && <p className="muted" role="status">{msg}</p>}
      {err && <p className="error" role="alert">{err}</p>}
      <Section title="Dal catalogo di Excalidraw">
        {user ? (
          <div className="libs">
            <CatalogBrowser actions={(c) => (
              <>
                <button type="button" className={`btn ${added[c.source] ? '' : 'btn--primary'}`} disabled={!!busy} onClick={() => fromCatalog(c)}>
                  {busy === c.source ? '…' : added[c.source] ? 'Aggiunta' : 'Aggiungi'}
                </button>
                {user.admin && (
                  <button type="button" className="btn" disabled={!!busy} onClick={() => forEveryone(c)} title="La vedrà chiunque usi la lavagna">
                    {busy === 'all:' + c.source ? '…' : 'Per tutti'}
                  </button>
                )}
              </>
            )} />
          </div>
        ) : (
          <>
            <p className="muted">Il catalogo (centinaia di librerie gratuite) si sfoglia con un account: è il server della scuola a scaricarle.</p>
            <button type="button" className="btn" onClick={onLogin}><Icon name="user" size={18} /> Accedi</button>
          </>
        )}
      </Section>
    </Panel>
  )
}
