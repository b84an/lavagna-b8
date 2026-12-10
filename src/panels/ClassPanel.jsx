import { useEffect, useRef, useState } from 'react'
import Panel, { Section } from './Panel.jsx'
import { Icon } from '../icons.jsx'
import { CLASS_TOOLS } from '../tools/ClassTools.jsx'
import { insertSkeletons } from '../lib/elements.js'

const ICONS = { timer: 'timer', stopwatch: 'timer', picker: 'sparkle', groups: 'class', noise: 'mic', dice: 'dice' }

const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)

export default function ClassPanel({ api, onClose, openTool, openTools, focus, setFocus, selectedText }) {
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const rec = useRef(null)
  useEffect(() => () => rec.current?.abort(), [])

  const speak = () => {
    const text = selectedText()
    if (!text) return
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'it-IT'
    u.rate = 0.95
    speechSynthesis.speak(u)
  }
  const dictate = () => {
    if (listening) {
      rec.current?.stop()
      return
    }
    const r = new Recognition()
    r.lang = 'it-IT'
    r.interimResults = true
    r.continuous = true
    let finalText = ''
    r.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' '
        else interim += e.results[i][0].transcript
      }
      setHeard(finalText + interim)
    }
    r.onend = () => {
      setListening(false)
      const t = finalText.trim()
      if (t) insertSkeletons(api, [{ type: 'text', x: 0, y: 0, text: t.charAt(0).toUpperCase() + t.slice(1), fontSize: 28, strokeColor: api.getAppState().currentItemStrokeColor }])
      setHeard('')
    }
    r.onerror = () => setListening(false)
    rec.current = r
    r.start()
    setListening(true)
  }

  return (
    <Panel title="Classe" onClose={onClose}>
      <Section title="Gestione della classe" icon="class">
        <div className="tile-grid">
          {CLASS_TOOLS.map((t) => (
            <button key={t.id} type="button" className={`tile ${openTools.includes(t.id) ? 'tile--on' : ''}`} onClick={() => openTool(t.id)}>
              <Icon name={ICONS[t.id]} size={26} />
              <strong>{t.label}</strong>
              <small>{t.hint}</small>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Attenzione su un punto" icon="focus">
        <div className="tile-grid">
          <button type="button" className={`tile ${focus === 'curtain' ? 'tile--on' : ''}`} onClick={() => { const on = focus !== 'curtain'; setFocus(on ? 'curtain' : null); if (on) onClose() }}>
            <Icon name="curtain" size={26} /><strong>Tendina</strong><small>Svela la lavagna un po' alla volta</small>
          </button>
          <button type="button" className={`tile ${focus === 'spot' ? 'tile--on' : ''}`} onClick={() => { const on = focus !== 'spot'; setFocus(on ? 'spot' : null); if (on) onClose() }}>
            <Icon name="focus" size={26} /><strong>Riflettore</strong><small>Illumina solo ciò di cui parli</small>
          </button>
          <button type="button" className="tile" onClick={() => { api.setActiveTool({ type: 'laser' }); onClose() }}>
            <Icon name="laser" size={26} /><strong>Puntatore laser</strong><small>Indica senza lasciare segni</small>
          </button>
        </div>
      </Section>
      <Section title="Voce" icon="speak">
        <div className="btn-row">
          <button type="button" className="btn" onClick={speak}><Icon name="speak" size={18} /> Leggi ad alta voce</button>
          {Recognition && (
            <button type="button" className={`btn ${listening ? 'btn--rec' : ''}`} onClick={dictate}>
              <Icon name="mic" size={18} /> {listening ? 'Fine dettatura' : 'Detta un testo'}
            </button>
          )}
        </div>
        {heard && <p className="heard">{heard}</p>}
        <p className="muted small">“Leggi” pronuncia i testi selezionati (o tutta la pagina): aiuta chi ha difficoltà di lettura. La dettatura scrive sulla lavagna ciò che dici.</p>
      </Section>
    </Panel>
  )
}
