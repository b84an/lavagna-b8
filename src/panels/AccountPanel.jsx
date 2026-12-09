import { useEffect, useState } from 'react'
import qrcode from 'qrcode-generator'
import Panel, { Section } from './Panel.jsx'
import { Icon } from '../icons.jsx'
import { api, shareUrl } from '../lib/api.js'

const mb = (b) => (b / 1048576).toLocaleString('it-IT', { maximumFractionDigits: 1 })
const when = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
}

function qrSvg(text) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  return 'data:image/svg+xml;base64,' + btoa(qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true }))
}

function Login({ onLogin }) {
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const r = await api.login(u.trim(), p)
      onLogin(r.user)
    } catch (ex) {
      setErr(ex.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="login" onSubmit={submit}>
      <label className="field"><span>Nome utente</span><input autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} required autoCapitalize="none" /></label>
      <label className="field"><span>Password</span><input type="password" autoComplete="current-password" value={p} onChange={(e) => setP(e.target.value)} required /></label>
      {err && <p className="error" role="alert">{err}</p>}
      <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? 'Accesso…' : 'Accedi'}</button>
    </form>
  )
}

function ShareBox({ boardId, share, setShare }) {
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState('')
  const link = share ? shareUrl(share) : ''
  const toggle = async () => {
    setBusy(true)
    setErr('')
    try {
      const r = share ? await api.unshare(boardId) : await api.share(boardId)
      setShare(r.share)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }
  const copy = async () => {
    await navigator.clipboard.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }
  return (
    <div className="sharebox">
      {share ? (
        <>
          <p>Chi ha il link può vedere e sfogliare questa lavagna, senza modificarla. Vede sempre l'ultima versione salvata.</p>
          <div className="share-link">
            <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Link di condivisione" />
            <button type="button" className="btn btn--primary" onClick={copy}>{copied ? 'Copiato' : 'Copia'}</button>
          </div>
          <img className="share-qr" src={qrSvg(link)} alt="QR code del link" />
          <button type="button" className="btn btn--danger-ghost" onClick={toggle} disabled={busy}>Disattiva il link</button>
        </>
      ) : (
        <>
          <p>Crea un link in sola lettura da mandare a studenti e colleghi, oppure da proiettare come QR code.</p>
          <button type="button" className="btn btn--primary" onClick={toggle} disabled={busy || !boardId}>
            <Icon name="share" size={18} /> Crea il link di condivisione
          </button>
          {!boardId && <p className="muted small">Prima la lavagna deve essere salvata: succede da solo appena scrivi qualcosa.</p>}
        </>
      )}
      {err && <p className="error">{err}</p>}
    </div>
  )
}

function Boards({ currentId, onOpen, onNew }) {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const load = () => api.list().then((r) => setList(r), (e) => setErr(e.message))
  useEffect(() => { load() }, [currentId])
  const del = async (b) => {
    if (!window.confirm(`Eliminare «${b.title}»? Non si potrà recuperare.`)) return
    try {
      await api.remove(b.id)
      load()
      if (b.id === currentId) onNew()
    } catch (e) {
      setErr(e.message)
    }
  }
  if (err) return <p className="error">{err}</p>
  if (!list) return <p className="muted">Caricamento…</p>
  return (
    <>
      <div className="quota">
        <div className="quota-bar"><div style={{ width: `${Math.min(100, (list.used / ((list.quota_mb || 1) * 1048576)) * 100)}%` }} /></div>
        <span>{mb(list.used)} MB usati{list.quota_mb ? ` su ${list.quota_mb} MB` : ''}</span>
      </div>
      <button type="button" className="btn" onClick={onNew}><Icon name="plus" size={18} /> Nuova lavagna</button>
      {list.boards.length === 0 && <p className="muted">Non hai ancora lavagne salvate.</p>}
      <ul className="board-list">
        {list.boards.map((b) => (
          <li key={b.id} className={b.id === currentId ? 'is-current' : ''}>
            <button type="button" className="board-open" onClick={() => onOpen(b.id)}>
              <strong>{b.title}</strong>
              <small>{b.pages} {b.pages === 1 ? 'pagina' : 'pagine'} · {when(b.updated)}{b.share ? ' · condivisa' : ''}</small>
            </button>
            <button type="button" className="icon-btn" onClick={() => del(b)} aria-label={`Elimina ${b.title}`}><Icon name="trash" size={18} /></button>
          </li>
        ))}
      </ul>
    </>
  )
}

function Password() {
  const [o, setO] = useState('')
  const [n, setN] = useState('')
  const [msg, setMsg] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    try {
      await api.password(o, n)
      setMsg('Password cambiata.')
      setO(''); setN('')
    } catch (ex) {
      setMsg(ex.message)
    }
  }
  return (
    <form className="login" onSubmit={submit}>
      <label className="field"><span>Password attuale</span><input type="password" autoComplete="current-password" value={o} onChange={(e) => setO(e.target.value)} required /></label>
      <label className="field"><span>Nuova password (almeno 8 caratteri)</span><input type="password" autoComplete="new-password" minLength={8} value={n} onChange={(e) => setN(e.target.value)} required /></label>
      <button type="submit" className="btn">Cambia password</button>
      {msg && <p className="muted" role="status">{msg}</p>}
    </form>
  )
}

function Admin({ me }) {
  const [users, setUsers] = useState([])
  const [err, setErr] = useState('')
  const [form, setForm] = useState({ username: '', password: '', admin: false, quota_mb: 200 })
  const run = async (p) => {
    setErr('')
    try {
      const r = await p
      setUsers(r.users)
      return true
    } catch (e) {
      setErr(e.message)
      return false
    }
  }
  useEffect(() => { run(api.users()) }, [])
  const create = async (e) => {
    e.preventDefault()
    if (await run(api.userCreate(form))) setForm({ username: '', password: '', admin: false, quota_mb: 200 })
  }
  const resetPw = (u) => {
    const pw = window.prompt(`Nuova password per ${u.username} (almeno 8 caratteri):`)
    if (pw) run(api.userUpdate({ username: u.username, password: pw }))
  }
  const quota = (u) => {
    const q = window.prompt(`Spazio per ${u.username}, in MB (0 = illimitato):`, String(u.quota_mb))
    if (q !== null && q.trim() !== '') run(api.userUpdate({ username: u.username, quota_mb: Math.max(0, parseInt(q, 10) || 0) }))
  }
  const del = (u) => {
    if (window.confirm(`Eliminare l'account ${u.username} e tutte le sue ${u.boards} lavagne?`)) run(api.userDelete(u.username))
  }
  return (
    <>
      <table className="users">
        <thead><tr><th>Utente</th><th>Lavagne</th><th>Spazio</th><th><span className="sr-only">Azioni</span></th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.username} className={u.disabled ? 'is-off' : ''}>
              <td><strong>{u.username}</strong>{u.admin && <em className="badge">admin</em>}{u.disabled && <em className="badge badge--off">sospeso</em>}</td>
              <td>{u.boards}</td>
              <td>{mb(u.used)}{u.quota_mb ? `/${u.quota_mb}` : ''} MB</td>
              <td className="actions">
                <button type="button" className="link-btn" onClick={() => resetPw(u)}>Password</button>
                <button type="button" className="link-btn" onClick={() => quota(u)}>Spazio</button>
                {u.username !== me.name && (
                  <>
                    <button type="button" className="link-btn" onClick={() => run(api.userUpdate({ username: u.username, disabled: !u.disabled }))}>{u.disabled ? 'Riattiva' : 'Sospendi'}</button>
                    <button type="button" className="link-btn link-btn--danger" onClick={() => del(u)}>Elimina</button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="login" onSubmit={create}>
        <h4>Nuovo account</h4>
        <label className="field"><span>Nome utente (minuscole, numeri, . - _)</span><input value={form.username} pattern="[a-z0-9][a-z0-9._\-]{2,31}" onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} required autoComplete="off" /></label>
        <label className="field"><span>Password iniziale</span><input type="text" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required autoComplete="off" /></label>
        <div className="row3">
          <label className="field"><span>Spazio (MB)</span><input type="number" min={0} value={form.quota_mb} onChange={(e) => setForm({ ...form, quota_mb: +e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={form.admin} onChange={(e) => setForm({ ...form, admin: e.target.checked })} /> Amministratore</label>
        </div>
        <button type="submit" className="btn btn--primary">Crea l'account</button>
      </form>
      {err && <p className="error" role="alert">{err}</p>}
    </>
  )
}

export default function AccountPanel({ user, setUser, boardId, share, setShare, onOpen, onNew, onClose, initialTab }) {
  const [tab, setTab] = useState(initialTab || 'boards')
  if (!user) {
    return (
      <Panel title="Accedi" onClose={onClose}>
        <Section title="">
          <p className="panel-intro">Stai usando la lavagna in modo anonimo: il lavoro resta solo in questo browser e nulla viene salvato sul server. Con un account salvi le lavagne, le ritrovi da qualunque computer e puoi condividerle.</p>
          <Login onLogin={(u) => { setUser(u); }} />
          <p className="muted small">Gli account li crea l'amministratore della scuola.</p>
        </Section>
      </Panel>
    )
  }
  const logout = async () => {
    await api.logout().catch(() => {})
    setUser(null)
  }
  const tabs = [['boards', 'Le mie lavagne'], ['share', 'Condividi'], ['me', 'Account']]
  if (user.admin) tabs.push(['admin', 'Utenti'])
  return (
    <Panel title={user.name} onClose={onClose}>
      <div className="tabs" role="tablist">
        {tabs.map(([id, l]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`tab ${tab === id ? 'tab--on' : ''}`} onClick={() => setTab(id)}>{l}</button>
        ))}
      </div>
      <Section title="">
        {tab === 'boards' && <Boards currentId={boardId} onOpen={onOpen} onNew={onNew} />}
        {tab === 'share' && <ShareBox boardId={boardId} share={share} setShare={setShare} />}
        {tab === 'me' && (
          <>
            <Password />
            <button type="button" className="btn btn--ghost" onClick={logout}>Esci</button>
          </>
        )}
        {tab === 'admin' && user.admin && <Admin me={user} />}
      </Section>
    </Panel>
  )
}
