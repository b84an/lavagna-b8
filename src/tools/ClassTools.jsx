// Strumenti per la gestione della classe, in schede mobili sopra la lavagna.
// Niente viene inviato al server: l'elenco della classe resta nel browser.
import { useEffect, useRef, useState } from 'react'
import { prefs } from '../lib/localstore.js'

let audioCtx = null
function chime(times = 3) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    for (let i = 0; i < times; i++) {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      const t = audioCtx.currentTime + i * 0.45
      o.frequency.value = i % 2 ? 660 : 880
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4)
      o.connect(g).connect(audioCtx.destination)
      o.start(t)
      o.stop(t + 0.42)
    }
  } catch {
    /* audio non disponibile */
  }
}

function Card({ title, onClose, children, initial, wide }) {
  const [pos, setPos] = useState(initial)
  const drag = (e) => {
    if (e.target.closest('button')) return
    const el = e.currentTarget
    try { el.setPointerCapture(e.pointerId) } catch { /* puntatore non catturabile */ }
    const dx = e.clientX - pos.x, dy = e.clientY - pos.y
    const move = (ev) => setPos({ x: Math.max(0, Math.min(window.innerWidth - 120, ev.clientX - dx)), y: Math.max(0, Math.min(window.innerHeight - 60, ev.clientY - dy)) })
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
  }
  return (
    <section className={`class-card ${wide ? 'class-card--wide' : ''}`} style={{ left: pos.x, top: pos.y }} aria-label={title}>
      <header onPointerDown={drag}>
        <h3>{title}</h3>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={`Chiudi ${title}`}>×</button>
      </header>
      <div className="class-body">{children}</div>
    </section>
  )
}

const fmt = (s) => {
  const m = Math.floor(s / 60)
  const ss = Math.floor(s % 60)
  return `${m}:${String(ss).padStart(2, '0')}`
}

function Timer({ onClose, initial }) {
  const [total, setTotal] = useState(300)
  const [left, setLeft] = useState(300)
  const [running, setRunning] = useState(false)
  const end = useRef(0)
  useEffect(() => {
    if (!running) return
    end.current = Date.now() + left * 1000
    const id = setInterval(() => {
      const l = Math.max(0, (end.current - Date.now()) / 1000)
      setLeft(l)
      if (l <= 0) {
        setRunning(false)
        chime()
      }
    }, 200)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  const set = (s) => {
    setRunning(false)
    setTotal(s)
    setLeft(s)
  }
  const frac = total ? left / total : 0
  const color = frac > 0.5 ? '#2b8a3e' : frac > 0.2 ? '#e8a40c' : '#d6336c'
  return (
    <Card title="Timer" onClose={onClose} initial={initial}>
      <div className="timer-face" style={{ '--p': frac, '--c': color }}>
        <span className={left <= 0 ? 'timer-done' : ''}>{left <= 0 ? 'Tempo!' : fmt(Math.ceil(left))}</span>
      </div>
      <div className="chip-row">
        {[1, 3, 5, 10, 15, 20].map((m) => (
          <button key={m} type="button" className="chip" onClick={() => set(m * 60)}>{m} min</button>
        ))}
      </div>
      <div className="btn-row">
        <button type="button" className="btn btn--primary" onClick={() => (left <= 0 ? set(total) : setRunning((r) => !r))}>
          {running ? 'Pausa' : left <= 0 ? 'Ricomincia' : 'Avvia'}
        </button>
        <button type="button" className="btn" onClick={() => set(total)}>Azzera</button>
        <button type="button" className="btn" onClick={() => { setLeft((l) => l + 60); setTotal((t) => t + 60) }}>+1 min</button>
      </div>
    </Card>
  )
}

function Stopwatch({ onClose, initial }) {
  const [ms, setMs] = useState(0)
  const [running, setRunning] = useState(false)
  const [laps, setLaps] = useState([])
  const start = useRef(0)
  useEffect(() => {
    if (!running) return
    start.current = Date.now() - ms
    const id = setInterval(() => setMs(Date.now() - start.current), 50)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  const t = `${fmt(ms / 1000)},${String(Math.floor((ms % 1000) / 100))}`
  return (
    <Card title="Cronometro" onClose={onClose} initial={initial}>
      <div className="big-digits">{t}</div>
      <div className="btn-row">
        <button type="button" className="btn btn--primary" onClick={() => setRunning((r) => !r)}>{running ? 'Ferma' : 'Avvia'}</button>
        <button type="button" className="btn" disabled={!running} onClick={() => setLaps((l) => [t, ...l].slice(0, 8))}>Giro</button>
        <button type="button" className="btn" onClick={() => { setRunning(false); setMs(0); setLaps([]) }}>Azzera</button>
      </div>
      {laps.length > 0 && <ol className="laps">{laps.map((l, i) => <li key={i}>{l}</li>)}</ol>}
    </Card>
  )
}

// L'elenco è condiviso tra "Estrai un nome" e "Crea gruppi": chi lo modifica avvisa gli altri.
const CLASS_EVENT = 'lavagna-b8:classe'

function useClassList() {
  const [text, setTextState] = useState(() => prefs.get('classe', ''))
  useEffect(() => {
    const sync = () => setTextState(prefs.get('classe', ''))
    window.addEventListener(CLASS_EVENT, sync)
    return () => window.removeEventListener(CLASS_EVENT, sync)
  }, [])
  const setText = (v) => {
    setTextState(v)
    prefs.set('classe', v)
    window.dispatchEvent(new Event(CLASS_EVENT))
  }
  const names = text.split(/\n|,/).map((s) => s.trim()).filter(Boolean)
  return [text, setText, names]
}

function Picker({ onClose, initial }) {
  const [text, setText, names] = useClassList()
  const [drawn, setDrawn] = useState([])
  const [current, setCurrent] = useState('')
  const [spinning, setSpinning] = useState(false)
  const [noRepeat, setNoRepeat] = useState(true)
  const [edit, setEdit] = useState(names.length === 0)
  const pool = noRepeat ? names.filter((n) => !drawn.includes(n)) : names
  const draw = () => {
    if (!pool.length) return
    setSpinning(true)
    let i = 0
    const steps = 14
    const id = setInterval(() => {
      setCurrent(pool[Math.floor(Math.random() * pool.length)])
      if (++i >= steps) {
        clearInterval(id)
        const pick = pool[Math.floor(Math.random() * pool.length)]
        setCurrent(pick)
        setDrawn((d) => [...d, pick])
        setSpinning(false)
      }
    }, 70)
  }
  return (
    <Card title="Estrai un nome" onClose={onClose} initial={initial}>
      {edit ? (
        <>
          <label className="field">
            <span>Un nome per riga (resta solo in questo browser)</span>
            <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Anna\nBruno\nCarla'} />
          </label>
          <button type="button" className="btn btn--primary" onClick={() => setEdit(false)} disabled={!names.length}>Fatto</button>
        </>
      ) : (
        <>
          <div className={`picked ${spinning ? 'picked--spin' : ''}`} aria-live="polite">{current || 'Pronti?'}</div>
          <div className="btn-row">
            <button type="button" className="btn btn--primary" onClick={draw} disabled={spinning || !pool.length}>
              {pool.length ? 'Estrai' : 'Estratti tutti'}
            </button>
            <button type="button" className="btn" onClick={() => { setDrawn([]); setCurrent('') }}>Ricomincia</button>
            <button type="button" className="btn" onClick={() => setEdit(true)}>Modifica elenco</button>
          </div>
          <label className="check">
            <input type="checkbox" checked={noRepeat} onChange={(e) => setNoRepeat(e.target.checked)} /> Senza ripetizioni
            <span className="muted"> · {drawn.length} di {names.length} estratti</span>
          </label>
        </>
      )}
    </Card>
  )
}

function Groups({ onClose, initial }) {
  const [, , names] = useClassList()
  const [size, setSize] = useState(4)
  const [groups, setGroups] = useState([])
  const make = () => {
    const a = [...names]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    const n = Math.max(1, Math.round(a.length / size))
    const g = Array.from({ length: n }, () => [])
    a.forEach((name, i) => g[i % n].push(name))
    setGroups(g)
  }
  return (
    <Card title="Crea gruppi" onClose={onClose} initial={initial} wide>
      {names.length < 2 ? (
        <p className="muted">Scrivi prima l'elenco della classe in “Estrai un nome”.</p>
      ) : (
        <>
          <div className="btn-row">
            <label className="inline">
              Persone per gruppo
              <input type="number" min={2} max={12} value={size} onChange={(e) => setSize(Math.max(2, Math.min(12, +e.target.value || 2)))} />
            </label>
            <button type="button" className="btn btn--primary" onClick={make}>Mescola</button>
          </div>
          <div className="groups">
            {groups.map((g, i) => (
              <div key={i} className="group">
                <strong>Gruppo {i + 1}</strong>
                <ul>{g.map((n) => <li key={n}>{n}</li>)}</ul>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  )
}

function Noise({ onClose, initial }) {
  const [level, setLevel] = useState(0)
  const [limit, setLimit] = useState(prefs.get('rumore', 55))
  const [error, setError] = useState('')
  const [on, setOn] = useState(false)
  const stop = useRef(() => {})
  useEffect(() => prefs.set('rumore', limit), [limit])
  useEffect(() => () => stop.current(), [])
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const src = ctx.createMediaStreamSource(stream)
      const an = ctx.createAnalyser()
      an.fftSize = 1024
      src.connect(an)
      const buf = new Float32Array(an.fftSize)
      let raf = 0
      let smooth = 0
      const tick = () => {
        an.getFloatTimeDomainData(buf)
        let sum = 0
        for (const v of buf) sum += v * v
        const rms = Math.sqrt(sum / buf.length)
        const val = Math.max(0, Math.min(100, (20 * Math.log10(rms + 1e-6) + 60) * 1.6))
        smooth = smooth * 0.85 + val * 0.15
        setLevel(smooth)
        raf = requestAnimationFrame(tick)
      }
      tick()
      setOn(true)
      setError('')
      stop.current = () => {
        cancelAnimationFrame(raf)
        stream.getTracks().forEach((t) => t.stop())
        ctx.close()
        setOn(false)
      }
    } catch {
      setError('Il browser non ha dato accesso al microfono: consentilo dalle impostazioni del sito.')
    }
  }
  const state = level > limit ? 'red' : level > limit * 0.75 ? 'yellow' : 'green'
  return (
    <Card title="Semaforo del rumore" onClose={() => { stop.current(); onClose() }} initial={initial}>
      <div className="traffic" data-state={on ? state : 'off'} aria-live="polite">
        <span className="tl tl--red" /><span className="tl tl--yellow" /><span className="tl tl--green" />
      </div>
      <div className="meter"><div style={{ width: `${level}%` }} /><i style={{ left: `${limit}%` }} /></div>
      <label className="field">
        <span>Soglia: {Math.round(limit)}</span>
        <input type="range" min={20} max={95} value={limit} onChange={(e) => setLimit(+e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="button" className="btn btn--primary" onClick={() => (on ? stop.current() : start())}>{on ? 'Spegni il microfono' : 'Ascolta la classe'}</button>
      <p className="muted small">Il suono viene solo misurato, mai registrato né inviato.</p>
    </Card>
  )
}

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
function Dice({ onClose, initial }) {
  const [n, setN] = useState(2)
  const [vals, setVals] = useState([3, 5])
  const [rolling, setRolling] = useState(false)
  const roll = () => {
    setRolling(true)
    let i = 0
    const id = setInterval(() => {
      setVals(Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6)))
      if (++i > 10) {
        clearInterval(id)
        setRolling(false)
      }
    }, 60)
  }
  return (
    <Card title="Dadi" onClose={onClose} initial={initial}>
      <div className={`dice ${rolling ? 'dice--rolling' : ''}`}>
        {vals.slice(0, n).map((v, i) => (
          <div key={i} className="die" aria-label={`Dado: ${v}`}>
            {Array.from({ length: 9 }, (_, k) => <span key={k} className={PIPS[v].includes(k) ? 'pip' : ''} />)}
          </div>
        ))}
      </div>
      <p className="dice-sum">Somma: <strong>{vals.slice(0, n).reduce((a, b) => a + b, 0)}</strong></p>
      <div className="btn-row">
        <button type="button" className="btn btn--primary" onClick={roll}>Lancia</button>
        {[1, 2, 3].map((k) => (
          <button key={k} type="button" className={`chip ${n === k ? 'chip--on' : ''}`} onClick={() => { setN(k); setVals((v) => [...v, 1, 1, 1].slice(0, 3)) }}>{k}</button>
        ))}
      </div>
    </Card>
  )
}

export const CLASS_TOOLS = [
  { id: 'timer', label: 'Timer', hint: 'Conto alla rovescia con avviso sonoro', C: Timer },
  { id: 'stopwatch', label: 'Cronometro', hint: 'Misura i tempi, anche a giri', C: Stopwatch },
  { id: 'picker', label: 'Estrai un nome', hint: 'Interrogazioni e turni, senza ripetizioni', C: Picker },
  { id: 'groups', label: 'Crea gruppi', hint: 'Gruppi casuali dall’elenco della classe', C: Groups },
  { id: 'noise', label: 'Semaforo del rumore', hint: 'Mostra quando la classe alza la voce', C: Noise },
  { id: 'dice', label: 'Dadi', hint: 'Da uno a tre dadi, con la somma', C: Dice },
]

export default function ClassTools({ open, onClose }) {
  return open.map((id, i) => {
    const t = CLASS_TOOLS.find((x) => x.id === id)
    if (!t) return null
    const C = t.C
    return <C key={id} onClose={() => onClose(id)} initial={{ x: Math.max(8, Math.min(window.innerWidth - 470, 90 + (i % 3) * 345)), y: 86 + Math.floor(i / 3) * 48 + (i % 3) * 14 }} />
  })
}
