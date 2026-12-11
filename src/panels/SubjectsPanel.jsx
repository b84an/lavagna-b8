// Pannello "Materie": accende e spegne i pacchetti delle materie (vedi src/subjects/index.js).
import Panel, { Section } from './Panel.jsx'
import { Icon } from '../icons.jsx'
import { SUBJECTS, COMING } from '../subjects/index.js'

export default function SubjectsPanel({ enabled, toggle, onClose }) {
  return (
    <Panel title="Materie" intro="Accendi le materie che insegni: ognuna aggiunge alla barra i suoi strumenti. Le altre restano nascoste." onClose={onClose}>
      <Section>
        <div className="subj-list">
          {SUBJECTS.map((s) => {
            const on = enabled.includes(s.id)
            return (
              <button key={s.id} type="button" role="switch" aria-checked={on} className={`subj ${on ? 'subj--on' : ''}`} onClick={() => toggle(s.id)}>
                <Icon name={s.icon} size={28} />
                <span className="subj-text">
                  <strong>{s.label}</strong>
                  <small>{s.hint}</small>
                </span>
                <span className="subj-switch" aria-hidden="true" />
              </button>
            )
          })}
        </div>
        <p className="muted small">{COMING.length > 0 && `In arrivo: ${COMING.join(', ')}. `}La scelta resta salvata in questo browser.</p>
      </Section>
    </Panel>
  )
}
