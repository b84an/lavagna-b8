// Il web in classe: Wikipedia, immagini libere (Wikimedia Commons), video e siti, mappe, QR code.
// Le ricerche partono dal browser verso servizi pubblici; il nostro server non vede nulla.
import { useState } from 'react'
import qrcode from 'qrcode-generator'
import Panel, { Section } from './Panel.jsx'
import { Icon } from '../icons.jsx'
import { blobToDataURL, imageSkeleton, insertImage, insertSkeletons, addElements, viewCenter, webEmbedElement, uid, freeSpot, fitIfNeeded } from '../lib/elements.js'

const TABS = [
  ['wiki', 'Wikipedia', 'book'],
  ['img', 'Immagini', 'image'],
  ['embed', 'Video e siti', 'video'],
  ['map', 'Mappe', 'map'],
  ['qr', 'QR code', 'qr'],
]

const textOf = (html) => new DOMParser().parseFromString(html || '', 'text/html').body.textContent.trim()

// fetch che, se manca la rete o il servizio non risponde, spiega il problema in italiano
async function fetchOrExplain(url, opts) {
  try {
    return await fetch(url, opts)
  } catch {
    throw new Error('Il servizio non risponde: controlla la connessione a internet e riprova.')
  }
}

async function getJSON(url) {
  const r = await fetchOrExplain(url, { headers: { Accept: 'application/json' } })
  if (!r.ok) throw new Error(`Il servizio ha risposto con errore ${r.status}`)
  return r.json()
}

async function urlToDataURL(url) {
  const r = await fetchOrExplain(url)
  if (!r.ok) throw new Error('Immagine non scaricabile')
  return blobToDataURL(await r.blob())
}

function Wiki({ api, busy, setBusy, setMsg }) {
  const [q, setQ] = useState('')
  const [lang, setLang] = useState('it')
  const [results, setResults] = useState([])
  const search = async (e) => {
    e?.preventDefault()
    if (!q.trim()) return
    setBusy(true); setMsg('')
    try {
      const d = await getJSON(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=8&srsearch=${encodeURIComponent(q)}`)
      setResults(d.query.search.map((s) => ({ title: s.title, snippet: textOf(s.snippet) })))
      if (!d.query.search.length) setMsg('Nessuna voce trovata: prova con parole diverse.')
    } catch (err) { setMsg(err.message) } finally { setBusy(false) }
  }
  const insert = async (title) => {
    setBusy(true); setMsg('')
    try {
      const s = await getJSON(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`)
      const url = s.content_urls?.desktop?.page || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title)}`
      const gid = uid()
      const W = 620
      const sk = []
      let imgH = 0
      if (s.thumbnail?.source) {
        try {
          const src = s.originalimage?.source && s.originalimage.width <= 1600 ? s.originalimage.source : s.thumbnail.source
          const im = await imageSkeleton(api, await urlToDataURL(src), { x: W + 24, y: 0, maxW: 300, maxH: 340 })
          imgH = im.height
          sk.push({ ...im, groupIds: [gid] })
        } catch { /* immagine facoltativa */ }
      }
      const extract = (s.extract || '').slice(0, 900)
      sk.push({ type: 'text', x: 0, y: 0, text: s.title, fontSize: 32, strokeColor: '#1D2B4F', groupIds: [gid] })
      sk.push({
        type: 'rectangle', x: 0, y: 52, width: W, height: Math.max(imgH - 52, 60 + Math.ceil(extract.length / 62) * 27),
        strokeColor: 'transparent', backgroundColor: 'transparent', groupIds: [gid], link: url,
        label: { text: extract, fontSize: 18, textAlign: 'left', verticalAlign: 'top', strokeColor: '#1e1e1e' },
      })
      const bottom = Math.max(imgH, 52 + 60 + Math.ceil(extract.length / 62) * 27) + 12
      sk.push({ type: 'text', x: 0, y: bottom, text: `Fonte: Wikipedia, «${s.title}» (CC BY-SA)`, fontSize: 14, strokeColor: '#5b6b8c', groupIds: [gid], link: url })
      insertSkeletons(api, sk)
    } catch (err) { setMsg(err.message) } finally { setBusy(false) }
  }
  return (
    <>
      <form className="search" onSubmit={search}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca una voce, es. fotosintesi" aria-label="Cerca su Wikipedia" />
        <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Lingua">
          <option value="it">IT</option><option value="en">EN</option><option value="fr">FR</option><option value="es">ES</option><option value="de">DE</option>
        </select>
        <button type="submit" className="btn btn--primary" disabled={busy}>Cerca</button>
      </form>
      <ul className="results">
        {results.map((r) => (
          <li key={r.title}>
            <div><strong>{r.title}</strong><p>{r.snippet}…</p></div>
            <button type="button" className="btn btn--small" disabled={busy} onClick={() => insert(r.title)}>Inserisci la scheda</button>
          </li>
        ))}
      </ul>
      <p className="muted small">La scheda porta titolo, riassunto, immagine e il collegamento alla fonte: un buon modo per insegnare a citare.</p>
    </>
  )
}

function Images({ api, busy, setBusy, setMsg }) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const search = async (e) => {
    e?.preventDefault()
    if (!q.trim()) return
    setBusy(true); setMsg('')
    try {
      const d = await getJSON(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=24&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=360&format=json&origin=*&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}`)
      const pages = Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index)
      setItems(pages.map((p) => {
        const ii = p.imageinfo?.[0] || {}
        const m = ii.extmetadata || {}
        return { title: p.title, thumb: ii.thumburl, page: ii.descriptionurl, author: textOf(m.Artist?.value).slice(0, 80) || 'autore sconosciuto', license: m.LicenseShortName?.value || 'licenza libera' }
      }).filter((x) => x.thumb))
      if (!pages.length) setMsg('Nessuna immagine trovata: prova in inglese o con un termine più generale.')
    } catch (err) { setMsg(err.message) } finally { setBusy(false) }
  }
  const insert = async (it) => {
    setBusy(true); setMsg('')
    try {
      const d = await getJSON(`https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(it.title)}&prop=imageinfo&iiprop=url&iiurlwidth=1400&format=json&origin=*`)
      const ii = Object.values(d.query.pages)[0].imageinfo[0]
      const im = await imageSkeleton(api, await urlToDataURL(ii.thumburl || ii.url), { maxW: 640, maxH: 480 })
      const gid = uid()
      insertSkeletons(api, [
        { ...im, groupIds: [gid], link: it.page },
        { type: 'text', x: 0, y: im.height + 8, text: `${it.author} · ${it.license} · Wikimedia Commons`, fontSize: 13, strokeColor: '#5b6b8c', groupIds: [gid], link: it.page },
      ])
    } catch (err) { setMsg(err.message) } finally { setBusy(false) }
  }
  return (
    <>
      <form className="search" onSubmit={search}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca, es. vulcano, Colosseo, cellula" aria-label="Cerca immagini libere" />
        <button type="submit" className="btn btn--primary" disabled={busy}>Cerca</button>
      </form>
      <div className="img-grid">
        {items.map((it) => (
          <button key={it.title} type="button" className="img-cell" onClick={() => insert(it)} disabled={busy} title={`${it.author} · ${it.license}`}>
            <img src={it.thumb} alt={it.title.replace(/^File:/, '').replace(/\.\w+$/, '')} loading="lazy" referrerPolicy="no-referrer" />
          </button>
        ))}
      </div>
      <p className="muted small">Solo immagini con licenza libera: autore e licenza vengono scritti sotto l'immagine.</p>
    </>
  )
}

function Embed({ api, setMsg }) {
  const [url, setUrl] = useState('')
  const add = (e, direct) => {
    e?.preventDefault()
    let u = (direct || url).trim()
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u
    try {
      const parsed = new URL(u)
      if (parsed.protocol !== 'https:') throw new Error()
    } catch {
      setMsg('Indirizzo non valido: deve iniziare con https://')
      return
    }
    const c = viewCenter(api)
    const yt = /youtu\.?be/.test(u)
    const el = webEmbedElement(u, yt ? 640 : 800, yt ? 360 : 520)
    addElements(api, [{ ...el, ...freeSpot(api, c.x - el.width / 2, c.y - el.height / 2, el.width, el.height) }])
    setUrl('')
    setMsg('')
  }
  return (
    <>
      <form className="search" onSubmit={add}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Incolla un link: YouTube, Vimeo, GeoGebra, una pagina…" aria-label="Indirizzo da incorporare" />
        <button type="submit" className="btn btn--primary">Inserisci</button>
      </form>
      <ul className="tips">
        <li><strong>Video</strong>: YouTube e Vimeo si guardano dentro la lavagna, senza pubblicità attorno.</li>
        <li><strong>Simulazioni</strong>: GeoGebra, le simulazioni PhET e molti altri siti si usano direttamente.</li>
        <li>Alcuni siti non si lasciano incorporare: in quel caso resta il collegamento cliccabile.</li>
        <li>Per usare la pagina incorporata, cliccaci sopra una volta.</li>
      </ul>
      <div className="chip-row">
        {[
          // solo indirizzi che si lasciano incorporare (il catalogo PhET e l'editor di Scratch no)
          ['GeoGebra grafici', 'https://www.geogebra.org/calculator'],
          ['GeoGebra geometria', 'https://www.geogebra.org/geometry'],
          ['PhET frazioni', 'https://phet.colorado.edu/sims/html/build-a-fraction/latest/build-a-fraction_all.html?locale=it'],
          ['PhET rette', 'https://phet.colorado.edu/sims/html/graphing-lines/latest/graphing-lines_all.html?locale=it'],
        ].map(([l, u]) => <button key={l} type="button" className="chip" onClick={() => add(null, u)}>{l}</button>)}
      </div>
    </>
  )
}

function MapTab({ api, busy, setBusy, setMsg }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const search = async (e) => {
    e?.preventDefault()
    if (!q.trim()) return
    setBusy(true); setMsg('')
    try {
      const d = await getJSON(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=it&q=${encodeURIComponent(q)}`)
      setResults(d)
      if (!d.length) setMsg('Luogo non trovato.')
    } catch (err) { setMsg(err.message) } finally { setBusy(false) }
  }
  const insert = (r) => {
    const [s, n, w, e] = r.boundingbox.map(Number)
    const pad = Math.max(0.01, (n - s) * 0.15)
    const bbox = [w - pad, s - pad, e + pad, n + pad].map((v) => v.toFixed(5)).join(',')
    const url = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${(+r.lat).toFixed(5)},${(+r.lon).toFixed(5)}`
    const c = viewCenter(api)
    const el = webEmbedElement(url, 720, 480)
    const spot = freeSpot(api, c.x - 360, c.y - 260, 720, 530)
    const title = insertSkeletons(api, [{ type: 'text', x: spot.x, y: spot.y, text: r.name || r.display_name.split(',')[0], fontSize: 26, strokeColor: '#1D2B4F' }], { select: false, center: false })
    const map = addElements(api, [{ ...el, x: spot.x, y: spot.y + 50 }], { fit: false })
    fitIfNeeded(api, [...title, ...map])
  }
  return (
    <>
      <form className="search" onSubmit={search}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca un luogo, es. Monte Bianco" aria-label="Cerca un luogo" />
        <button type="submit" className="btn btn--primary" disabled={busy}>Cerca</button>
      </form>
      <ul className="results">
        {results.map((r) => (
          <li key={r.place_id}>
            <div><strong>{r.name || r.display_name.split(',')[0]}</strong><p>{r.display_name}</p></div>
            <button type="button" className="btn btn--small" onClick={() => insert(r)}>Inserisci la mappa</button>
          </li>
        ))}
      </ul>
      <p className="muted small">Mappe © OpenStreetMap, dati liberi. Con la mappa attiva si può zoomare e spostarsi.</p>
    </>
  )
}

function QR({ api, setMsg, shareLink }) {
  const [text, setText] = useState(shareLink || '')
  const make = () => {
    if (!text.trim()) return
    try {
      const qr = qrcode(0, 'M')
      qr.addData(text.trim())
      qr.make()
      const svg = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true })
      const dataURL = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)))
      insertImage(api, dataURL, { maxW: 260, maxH: 260 })
      setMsg('')
    } catch {
      setMsg('Testo troppo lungo per un QR code.')
    }
  }
  return (
    <>
      <label className="field">
        <span>Link o testo</span>
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="https://…" />
      </label>
      {shareLink && <button type="button" className="chip" onClick={() => setText(shareLink)}>Usa il link di questa lavagna</button>}
      <button type="button" className="btn btn--primary" onClick={make}>Metti il QR code sulla lavagna</button>
      <p className="muted small">Gli studenti lo inquadrano con il telefono e aprono subito il link: niente indirizzi da dettare.</p>
    </>
  )
}

export default function WebPanel({ api, onClose, shareLink }) {
  const [tab, setTab] = useState('wiki')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const props = { api, busy, setBusy, setMsg, shareLink }
  return (
    <Panel title="Il web in classe" onClose={onClose}>
      <div className="tabs" role="tablist">
        {TABS.map(([id, label, icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`tab ${tab === id ? 'tab--on' : ''}`} onClick={() => { setTab(id); setMsg('') }}>
            <Icon name={icon} size={18} />{label}
          </button>
        ))}
      </div>
      <Section title="">
        {tab === 'wiki' && <Wiki {...props} />}
        {tab === 'img' && <Images {...props} />}
        {tab === 'embed' && <Embed {...props} />}
        {tab === 'map' && <MapTab {...props} />}
        {tab === 'qr' && <QR {...props} />}
        {busy && <p className="muted" aria-live="polite">Un momento…</p>}
        {msg && <p className="error" role="alert">{msg}</p>}
      </Section>
    </Panel>
  )
}
