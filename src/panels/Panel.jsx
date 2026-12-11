import { Icon } from '../icons.jsx'

export default function Panel({ title, intro, onClose, children, side }) {
  return (
    <aside className={`panel${side === 'left' ? ' panel--left' : ''}`} aria-label={title}>
      <header className="panel-head">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Chiudi il pannello">
          <Icon name="x" />
        </button>
      </header>
      {intro && <p className="panel-intro">{intro}</p>}
      <div className="panel-body">{children}</div>
    </aside>
  )
}

export function Section({ title, children, icon }) {
  return (
    <section className="psec">
      {title && <h3>{icon && <Icon name={icon} size={18} />}{title}</h3>}
      {children}
    </section>
  )
}
