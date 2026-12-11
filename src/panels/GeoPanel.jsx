// Pannello "Geografia": carte mute (Italia, Europa, Mondo) con zone evidenziate, nomi e simboli.
import { useEffect, useMemo, useState } from 'react'
import Panel, { Section } from './Panel.jsx'
import {
  MAPS, loadMap, groupsOf, GROUP_COLORS, HL_COLORS, insertMap, namedAreas,
  GEO_SYMBOLS, SYMBOL_ORDER, insertGeoSymbol, geoSymbolPreview,
} from '../subjects/geografia/geo.js'

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export default function GeoPanel({ api, onClose }) {
  const [id, setId] = useState('italia')
  const [map, setMap] = useState(null)
  const [err, setErr] = useState('')
  const [hl, setHl] = useState(() => new Set())
  const [hlColor, setHlColor] = useState(HL_COLORS[0].color)
  const [byGroup, setByGroup] = useState(false)
  const [water, setWater] = useState(true)
  const [grid, setGrid] = useState(false)
  const [sea, setSea] = useState(true)
  const [scale, setScale] = useState(true)
  const [names, setNames] = useState('none')
  const [q, setQ] = useState('')

  useEffect(() => {
    let alive = true
    setMap(null)
    setErr('')
    setHl(new Set())
    setQ('')
    loadMap(id).then((m) => alive && setMap(m), () => alive && setErr('Non riesco a caricare la carta'))
    return () => { alive = false }
  }, [id])

  const info = MAPS[id]
  const groups = useMemo(() => (map ? groupsOf(id, map) : []), [id, map])
  const shown = useMemo(() => (map ? map.areas.filter((a) => norm(a.name).includes(norm(q.trim()))) : []), [map, q])

  const toggle = (aid) => setHl((cur) => {
    const next = new Set(cur)
    if (next.has(aid)) next.delete(aid)
    else next.add(aid)
    return next
  })
  const toggleGroup = (g) => setHl((cur) => {
    const ids = map.areas.filter((a) => a.grp === g).map((a) => a.id)
    const all = ids.every((x) => cur.has(x))
    const next = new Set(cur)
    ids.forEach((x) => (all ? next.delete(x) : next.add(x)))
    return next
  })
  const random = () => {
    const pool = map.areas.filter((a) => !a.mini)
    setHl(new Set([pool[Math.floor(Math.random() * pool.length)].id]))
  }

  const nameCount = map && names !== 'none' ? namedAreas(map, hl, names).length : 0

  return (
    <Panel title="Geografia" onClose={onClose}>
      <Section title="Carta muta" icon="map">
        <div className="chip-row" role="radiogroup" aria-label="Carta">
          {Object.entries(MAPS).map(([k, m]) => (
            <button key={k} type="button" role="radio" aria-checked={id === k} className={`chip${id === k ? ' chip--on' : ''}`} onClick={() => setId(k)}>{m.label}</button>
          ))}
        </div>
        {err && <p className="net-err">{err}</p>}
        {!map && !err && <p className="muted small">Carico la carta…</p>}
        {map && (
          <>
            <label className="check"><input type="checkbox" checked={sea} onChange={(e) => setSea(e.target.checked)} /> Mare azzurro</label>
            {(map.lakes.length > 0 || map.rivers.length > 0) && (
              <label className="check"><input type="checkbox" checked={water} onChange={(e) => setWater(e.target.checked)} /> Laghi e fiumi principali</label>
            )}
            {map.grid.length > 0 && <label className="check"><input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> Meridiani e paralleli</label>}
            {map.km && <label className="check"><input type="checkbox" checked={scale} onChange={(e) => setScale(e.target.checked)} /> Scala in km</label>}
            <label className="check"><input type="checkbox" checked={byGroup} onChange={(e) => setByGroup(e.target.checked)} /> {info.colors}</label>
            {byGroup && (
              <ul className="geo-legend">
                {groups.map((g, i) => <li key={g}><span className="geo-dot" style={{ background: GROUP_COLORS[i % GROUP_COLORS.length] }} />{g}</li>)}
              </ul>
            )}
            <label className="field">Nomi
              <select value={names} onChange={(e) => setNames(e.target.value)}>
                <option value="none">Nessuno (carta muta)</option>
                <option value="map">Sulla carta</option>
                <option value="side">In elenco a lato, mescolati, da trascinare</option>
              </select>
            </label>
            {names !== 'none' && (
              <p className="muted small">
                {hl.size
                  ? (hl.size === 1 ? `Solo la zona evidenziata` : `Solo le ${hl.size} zone evidenziate`)
                  : names === 'map' && map.areas.some((a) => a.mini) ? `Tutte tranne le più piccole (${nameCount})` : `Tutti (${nameCount})`}
              </p>
            )}
            <button type="button" className="btn" onClick={() => insertMap(api, id, map, { hl, hlColor, byGroup, water, grid, sea, scale }, names)}>Metti la carta</button>
          </>
        )}
      </Section>

      {map && (
        <Section title="Evidenzia" icon="focus">
          <div className="chip-row" aria-label="Colore">
            {HL_COLORS.map((c) => (
              <button key={c.color} type="button" className={`geo-swatch${hlColor === c.color ? ' geo-swatch--on' : ''}`} style={{ background: c.color }} title={c.label} aria-label={c.label} aria-pressed={hlColor === c.color} onClick={() => setHlColor(c.color)} />
            ))}
          </div>
          <div className="chip-row">
            {groups.map((g) => {
              const on = map.areas.filter((a) => a.grp === g).every((a) => hl.has(a.id))
              return <button key={g} type="button" className={`chip${on ? ' chip--on' : ''}`} aria-pressed={on} onClick={() => toggleGroup(g)}>{g}</button>
            })}
          </div>
          <label className="field">Cerca {info.area === 'regione' ? 'una regione' : 'uno stato'}<input value={q} onChange={(e) => setQ(e.target.value)} spellCheck="false" /></label>
          <div className="geo-list" role="group" aria-label={info.areas}>
            {shown.map((a) => (
              <label key={a.id} className="geo-item"><input type="checkbox" checked={hl.has(a.id)} onChange={() => toggle(a.id)} /> {a.name}</label>
            ))}
            {!shown.length && <p className="muted small">Nessun risultato</p>}
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn--small" onClick={random} title="Ne evidenzia una a caso, per chiedere: che cos'è?">Una a caso</button>
            <button type="button" className="btn btn--small btn--ghost" disabled={!hl.size} onClick={() => setHl(new Set())}>Nessuna ({hl.size})</button>
          </div>
        </Section>
      )}

      <Section title="Simboli" icon="sparkle">
        <div className="net-grid">
          {SYMBOL_ORDER.map((k) => (
            <button key={k} type="button" className="net-dev" onClick={() => insertGeoSymbol(api, k)}>
              <img src={geoSymbolPreview(k)} alt="" width="44" height="44" />
              <span>{GEO_SYMBOLS[k].label}</span>
            </button>
          ))}
        </div>
      </Section>
      <p className="muted small">Carte da Natural Earth, di pubblico dominio.</p>
    </Panel>
  )
}
