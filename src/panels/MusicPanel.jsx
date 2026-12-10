// Pannello "Musica": pentagramma, melodia scritta con i nomi delle note, simboli, tastiera che suona.
import { useMemo, useState } from 'react'
import Panel, { Section } from './Panel.jsx'
import {
  PALETTE, previewOf, labelOf, insertMusicSymbol, parseMelody, defaultOctave, insertStaff, insertKeyboard,
  playNote, playMelody, EXAMPLES,
} from '../subjects/musica/music.js'

const WHITE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si']
const WHITE_SEMI = [0, 2, 4, 5, 7, 9, 11]

export default function MusicPanel({ api, onClose }) {
  const [clef, setClef] = useState('violino')
  const [time, setTime] = useState('4/4')
  const [measures, setMeasures] = useState(4)
  const [notes, setNotes] = useState(EXAMPLES[1].notes)
  const [bpm, setBpm] = useState(96)
  const [playing, setPlaying] = useState(false)
  const [names, setNames] = useState(true)

  const mel = useMemo(() => { try { return { ev: parseMelody(notes, defaultOctave(clef)) } } catch (e) { return { error: e.message } } }, [notes, clef])
  const listen = () => {
    if (mel.error || playing) return
    setPlaying(true)
    setTimeout(() => setPlaying(false), playMelody(mel.ev, bpm) * 1000)
  }

  return (
    <Panel title="Musica" onClose={onClose}>
      <Section title="Pentagramma" icon="music">
        <div className="inline-2">
          <label className="field">Chiave
            <select value={clef} onChange={(e) => setClef(e.target.value)}>
              <option value="violino">di violino</option>
              <option value="basso">di basso</option>
            </select>
          </label>
          <label className="field">Tempo
            <select value={time} onChange={(e) => setTime(e.target.value)}>
              {['4/4', '3/4', '2/4', '6/8'].map((t) => <option key={t}>{t}</option>)}
              <option value="">nessuno</option>
            </select>
          </label>
        </div>
        <label className="field">Battute vuote: {measures}<input type="range" min="1" max="8" value={measures} onChange={(e) => setMeasures(Number(e.target.value))} /></label>
        <button type="button" className="btn btn--small" onClick={() => insertStaff(api, { clef, time, measures })}>Metti il pentagramma vuoto</button>
      </Section>

      <Section title="Scrivi una melodia" icon="pages">
        <div className="chip-row">
          {EXAMPLES.map((x) => <button key={x.label} type="button" className="chip" onClick={() => setNotes(x.notes)}>{x.label}</button>)}
        </div>
        <label className="field">Note
          <textarea className="code-input" rows="3" value={notes} onChange={(e) => setNotes(e.target.value)} spellCheck="false" />
        </label>
        <p className="muted small">
          Nomi italiani: <b>do re mi fa sol la si</b>. Alterazioni <b>#</b> e <b>b</b> (fa#, sib), ottava con un numero (do5),
          durata dopo il trattino: <b>-1</b> semibreve, <b>-2</b> minima, <b>-4</b> semiminima, <b>-8</b> croma, con il punto per il punto di valore (mi-4.).
          <b> p</b> è una pausa, <b>|</b> la stanghetta.
        </p>
        {mel.error && <p className="net-err">{mel.error}</p>}
        <label className="field">Velocità: {bpm} battiti al minuto<input type="range" min="50" max="180" step="2" value={bpm} onChange={(e) => setBpm(Number(e.target.value))} /></label>
        <div className="btn-row">
          <button type="button" className="btn btn--small" disabled={!!mel.error} onClick={() => insertStaff(api, { clef, time, events: mel.ev })}>Metti sul pentagramma</button>
          <button type="button" className="btn btn--small btn--ghost" disabled={!!mel.error || playing} onClick={listen}>{playing ? 'Suona…' : '▶ Ascolta'}</button>
        </div>
      </Section>

      <Section title="Simboli" icon="sparkle">
        <div className="net-grid net-grid--4">
          {PALETTE.map((k) => (
            <button key={k} type="button" className="net-dev" title={labelOf(k)} onClick={() => insertMusicSymbol(api, k)}>
              <img src={previewOf(k)} alt="" height={k === 'semibreve' ? 18 : 40} style={{ width: 'auto', maxWidth: 48 }} />
              <span>{labelOf(k).replace('Pausa di ', 'P. ').replace('Chiave di ', 'Ch. ')}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Tastiera" icon="music">
        <div className="piano" aria-label="Tastiera: clicca un tasto per sentirlo">
          {[0, 1].flatMap((o) => WHITE.map((n, i) => (
            <button key={`${o}${n}`} type="button" className="piano-w" onPointerDown={() => playNote(60 + 12 * o + WHITE_SEMI[i])}>{n}</button>
          )))}
          {[0, 1].flatMap((o) => [0, 1, 3, 4, 5].map((i) => (
            <button key={`b${o}${i}`} type="button" className="piano-b" aria-label={`${WHITE[i]} diesis`}
              style={{ left: `${(o * 7 + i + 1) * (100 / 14) - 2.2}%` }}
              onPointerDown={() => playNote(60 + 12 * o + WHITE_SEMI[i] + 1)} />
          )))}
        </div>
        <label className="check"><input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} /> Con i nomi delle note</label>
        <button type="button" className="btn btn--small" onClick={() => insertKeyboard(api, { names })}>Metti la tastiera sulla lavagna</button>
      </Section>
    </Panel>
  )
}
