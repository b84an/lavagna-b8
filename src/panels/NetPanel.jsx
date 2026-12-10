// Pannello "Sistemi e reti": apparati, cavi, conversioni, sottoreti e schemi pronti.
import { useMemo, useState } from 'react'
import Panel, { Section } from './Panel.jsx'
import { SYMBOLS, SYMBOL_ORDER, CABLES, svgDataURL } from '../subjects/reti/symbols.js'
import { insertDevice, startCable, insertCableLegend, convertNumber, insertConversion, subnet, insertSubnet, insertOsi, insertTwoLans } from '../subjects/reti/net.js'

const PREVIEW = Object.fromEntries(SYMBOL_ORDER.map((k) => [k, svgDataURL(SYMBOLS[k].svg)]))

export default function NetPanel({ api, onClose }) {
  const [num, setNum] = useState('202')
  const [base, setBase] = useState(10)
  const [addr, setAddr] = useState('192.168.1.10/26')
  const [withBin, setWithBin] = useState(false)
  const conv = useMemo(() => convertNumber(num, base), [num, base])
  const sub = useMemo(() => subnet(addr), [addr])

  return (
    <Panel title="Sistemi e reti" onClose={onClose}>
      <Section title="Apparati" icon="network">
        <div className="net-grid">
          {SYMBOL_ORDER.map((k) => (
            <button key={k} type="button" className="net-dev" onClick={() => insertDevice(api, k)} title={`Metti un ${SYMBOLS[k].label.toLowerCase()} sulla lavagna`}>
              <img src={PREVIEW[k]} alt="" width="48" height="48" />
              <span>{SYMBOLS[k].label}</span>
            </button>
          ))}
        </div>
        <p className="muted small">Ogni apparato riceve un nome (R1, SW1, PC1…): fai doppio clic sul nome per cambiarlo o aggiungere l'indirizzo IP.</p>
      </Section>

      <Section title="Cavi" icon="cable">
        <div className="net-cables">
          {CABLES.map((c) => (
            <button key={c.id} type="button" className="net-cable" onClick={() => { startCable(api, c.id); onClose() }}>
              <svg width="44" height="10" aria-hidden="true">
                <line x1="2" y1="5" x2="42" y2="5" stroke={c.color} strokeWidth="3" strokeLinecap="round" strokeDasharray={c.style === 'dashed' ? '8 6' : c.style === 'dotted' ? '1 6' : undefined} />
              </svg>
              <span><strong>{c.label}</strong><small>{c.hint}</small></span>
            </button>
          ))}
        </div>
        <p className="muted small">Scegli il cavo, poi trascina da un apparato all'altro: il cavo resta attaccato quando li sposti.</p>
        <button type="button" className="btn btn--small" onClick={() => insertCableLegend(api)}>Metti la legenda dei cavi</button>
      </Section>

      <Section title="Conversione di base" icon="hash">
        <div className="chip-row" role="radiogroup" aria-label="Base del numero scritto">
          {[[10, 'Decimale'], [2, 'Binario'], [16, 'Esadecimale']].map(([b, l]) => (
            <button key={b} type="button" role="radio" aria-checked={base === b} className={`chip ${base === b ? 'chip--on' : ''}`} onClick={() => setBase(b)}>{l}</button>
          ))}
        </div>
        <label className="field">
          Numero
          <input value={num} onChange={(e) => setNum(e.target.value)} inputMode={base === 10 ? 'numeric' : 'text'} spellCheck="false" />
        </label>
        {conv ? (
          <dl className="net-out">
            <dt>Decimale</dt><dd>{conv.dec}</dd>
            <dt>Binario</dt><dd>{conv.bin}</dd>
            <dt>Esadecimale</dt><dd>{conv.hex}</dd>
          </dl>
        ) : (
          <p className="net-err">{num.trim() ? `Non è un numero ${base === 10 ? 'decimale' : base === 2 ? 'binario' : 'esadecimale'} valido (massimo 32 bit)` : 'Scrivi un numero'}</p>
        )}
        <button type="button" className="btn btn--small" disabled={!conv} onClick={() => insertConversion(api, conv)}>Scrivi sulla lavagna</button>
      </Section>

      <Section title="Calcolo di sottorete" icon="network">
        <label className="field">
          Indirizzo e maschera
          <input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="192.168.1.10/24" spellCheck="false" />
        </label>
        {sub.error ? (
          <p className="net-err">{sub.error}</p>
        ) : (
          <>
            <dl className="net-out">
              <dt>Maschera</dt><dd>{sub.mask} <span className="muted">/{sub.bits}</span></dd>
              <dt>Rete</dt><dd>{sub.network}</dd>
              <dt>Broadcast</dt><dd>{sub.broadcast}</dd>
              <dt>Host</dt><dd>{sub.first} – {sub.last}</dd>
              <dt>Quanti</dt><dd>{sub.hosts.toLocaleString('it-IT')}</dd>
            </dl>
            <p className="net-bin" aria-label="Indirizzo e maschera in binario">
              <BinRow bits={sub.bits} value={sub.ipBin} />
              <BinRow bits={sub.bits} value={sub.maskBin} />
            </p>
            <p className="muted small">{sub.note}. In grassetto i bit della parte di rete.{!sub.isHost && sub.bits < 31 ? ' Attenzione: questo è l\'indirizzo di rete o di broadcast, non di un host.' : ''}</p>
          </>
        )}
        <label className="check"><input type="checkbox" checked={withBin} onChange={(e) => setWithBin(e.target.checked)} /> Con indirizzo e maschera in binario</label>
        <button type="button" className="btn btn--small" disabled={!!sub.error} onClick={() => insertSubnet(api, sub, withBin)}>Scrivi sulla lavagna</button>
      </Section>

      <Section title="Schemi pronti" icon="pages">
        <div className="tile-grid">
          <button type="button" className="tile" onClick={() => insertOsi(api)}>
            <strong>Pila ISO/OSI e TCP/IP</strong><small>I 7 livelli accanto ai 4 di TCP/IP, con esempi</small>
          </button>
          <button type="button" className="tile" onClick={() => { insertTwoLans(api); onClose() }}>
            <strong>Rete con due LAN</strong><small>Router, due switch e quattro PC da completare</small>
          </button>
        </div>
      </Section>
    </Panel>
  )
}

/** Riga di 32 bit con la parte di rete in grassetto. */
function BinRow({ bits, value }) {
  let seen = 0
  const net = [], host = []
  for (const ch of value) {
    ;(seen < bits ? net : host).push(ch)
    if (ch !== '.') seen++
  }
  return <span className="net-binrow"><b>{net.join('')}</b>{host.join('')}</span>
}
