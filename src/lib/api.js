// Client dell'API su file (public/api.php). Il token CSRF arriva da "me" e va su ogni POST.
let csrf = ''

async function call(action, { method = 'GET', body, params } = {}) {
  const qs = new URLSearchParams({ a: action, ...(params || {}) })
  const res = await fetch(`api.php?${qs}`, {
    method,
    credentials: 'same-origin',
    headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-CSRF': csrf } : {},
    body: method === 'POST' ? JSON.stringify(body || {}) : undefined,
  })
  let data = null
  try {
    data = await res.json()
  } catch {
    throw new Error(res.ok ? 'Risposta del server non leggibile' : `Il server non risponde (errore ${res.status})`)
  }
  if (data && data.csrf) csrf = data.csrf
  if (!res.ok) {
    const err = new Error(data?.error || `Errore ${res.status}`)
    err.status = res.status
    throw err
  }
  return data
}

export const api = {
  me: () => call('me'),
  login: (username, password) => call('login', { method: 'POST', body: { username, password } }),
  logout: () => call('logout', { method: 'POST' }),
  password: (oldPw, newPw) => call('password', { method: 'POST', body: { old: oldPw, new: newPw } }),
  list: () => call('list'),
  load: (id) => call('load', { params: { id } }),
  save: (id, board) => call('save', { method: 'POST', body: { id, board } }),
  remove: (id) => call('delete', { method: 'POST', body: { id } }),
  share: (id) => call('share', { method: 'POST', body: { id } }),
  unshare: (id) => call('unshare', { method: 'POST', body: { id } }),
  shared: (t) => call('shared', { params: { t } }),
  users: () => call('users'),
  userCreate: (u) => call('user_create', { method: 'POST', body: u }),
  userUpdate: (u) => call('user_update', { method: 'POST', body: u }),
  userDelete: (username) => call('user_delete', { method: 'POST', body: { username } }),
  libraries: () => call('libraries'),
  libraryItems: () => call('library_items'),
  libCatalog: () => call('lib_catalog'),
  libFetch: (source) => call('lib_fetch', { method: 'POST', body: { source } }),
  myLibrary: () => call('my_library'),
  myLibrarySave: (items) => call('my_library_save', { method: 'POST', body: { items } }),
  libInstall: (source) => call('lib_install', { method: 'POST', body: { source } }),
  libUpload: (name, content) => call('lib_upload', { method: 'POST', body: { name, content } }),
  libRemove: (id) => call('lib_remove', { method: 'POST', body: { id } }),
}

export function shareUrl(token) {
  const u = new URL(document.baseURI)
  u.search = `?v=${token}`
  u.hash = ''
  return u.href
}
