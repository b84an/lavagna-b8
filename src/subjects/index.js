// Materie attivabili: ognuna aggiunge un pulsante alla barra laterale con il suo pannello.
// La scelta resta nel browser (prefs 'materie'); App.jsx costruisce la barra da qui.
import { useCallback, useState } from 'react'
import { prefs } from '../lib/localstore.js'

export const SUBJECTS = [
  { id: 'math', label: 'Matematica', rail: 'Matematica', icon: 'math', hint: 'Grafici, formule, frazioni, righello, squadra, goniometro e compasso' },
  { id: 'reti', label: 'Sistemi e reti', rail: 'Reti', icon: 'network', hint: 'Router, switch, PC e cavi; conversioni, sottoreti e pila ISO/OSI' },
  { id: 'info', label: 'Informatica', rail: 'Informatica', icon: 'code', hint: 'Diagrammi di flusso ed ER, classe UML, array, tabelle di verità, codice' },
  { id: 'elettronica', label: 'Elettronica', rail: 'Elettronica', icon: 'bolt', hint: 'Componenti e porte logiche, fili, legge di Ohm, codice colori, serie e parallelo' },
  { id: 'chimica', label: 'Chimica', rail: 'Chimica', icon: 'flask', hint: 'Tavola periodica, schede degli elementi, massa molare, equazioni bilanciate, vetreria' },
  { id: 'musica', label: 'Musica', rail: 'Musica', icon: 'music', hint: 'Pentagramma, melodie scritte con do re mi e ascoltate, note e pause, tastiera che suona' },
  { id: 'geografia', label: 'Geografia', rail: 'Geografia', icon: 'map', hint: 'Carte mute di Italia, Europa e mondo, zone da evidenziare, nomi da trascinare, simboli' },
]

export const COMING = []

const DEFAULT = ['math']

export function useSubjects() {
  const [on, setOn] = useState(() => {
    const v = prefs.get('materie', DEFAULT)
    return Array.isArray(v) ? v.filter((id) => SUBJECTS.some((s) => s.id === id)) : DEFAULT
  })
  const toggle = useCallback((id) => {
    setOn((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : SUBJECTS.map((s) => s.id).filter((x) => x === id || cur.includes(x))
      prefs.set('materie', next)
      return next
    })
  }, [])
  return [on, toggle]
}
