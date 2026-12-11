import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Excalidraw,
  MainMenu,
  WelcomeScreen,
  CaptureUpdateAction,
  FONT_FAMILY,
  convertToExcalidrawElements,
  getSceneVersion,
} from '@excalidraw/excalidraw'
import { api as server } from './lib/api.js'
import { localBoard, localLibrary } from './lib/localstore.js'
import { BACKGROUNDS, getBackground, paintBackground } from './lib/backgrounds.js'
import { uid, blobToDataURL, insertImage, WIDGET_PREFIX } from './lib/elements.js'
import { downloadPagePNG, printPDF, pdfToImages, downloadBlob, safeName, renderPage } from './lib/exporter.js'
import { renderWidget, widgetApi } from './widgets.jsx'
import { Icon } from './icons.jsx'
import Geometry, { placeTool } from './tools/Geometry.jsx'
import WebZoomBar from './tools/WebZoom.jsx'
import NetPanel from './panels/NetPanel.jsx'
import InfoPanel from './panels/InfoPanel.jsx'
import ElecPanel from './panels/ElecPanel.jsx'
import ChemPanel from './panels/ChemPanel.jsx'
import MusicPanel from './panels/MusicPanel.jsx'
import GeoPanel from './panels/GeoPanel.jsx'
import SubjectsPanel from './panels/SubjectsPanel.jsx'
import { SUBJECTS, useSubjects } from './subjects/index.js'
import { restoreConnectorStyle } from './subjects/kit.js'
import ClassTools from './tools/ClassTools.jsx'
import { Curtain, Spotlight } from './tools/Focus.jsx'
import MathPanel from './panels/MathPanel.jsx'
import WebPanel from './panels/WebPanel.jsx'
import ClassPanel from './panels/ClassPanel.jsx'
import ArtCraftPanel from './panels/ArtCraftPanel.jsx'
import AccountPanel from './panels/AccountPanel.jsx'
import LibraryPanel from './panels/LibraryPanel.jsx'

// ---------------------------------------------------------------- modello

const today = () => new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const newPage = (bg = 'quadretti5') => ({ id: uid(), bg, elements: [], view: null })
const blankBoard = () => ({ app: 'lavagna-b8', v: 1, title: `Lezione del ${today()}`, current: 0, pages: [newPage()], files: {} })

function isBoard(b) {
  return b && Array.isArray(b.pages) && b.pages.length > 0
}

function pageAppState(bg) {
  return { viewBackgroundColor: 'transparent', currentItemStrokeColor: getBackground(bg).ink }
}

function initialAppState(bg) {
  return {
    ...pageAppState(bg),
    currentItemRoughness: 0,
    currentItemFontFamily: FONT_FAMILY.Nunito ?? FONT_FAMILY.Helvetica,
    currentItemStrokeWidth: 0.7,
    theme: 'light',
  }
}

// Il carattere dei testi va caricato prima di inserire schede, grafici e formule: Excalidraw
// misura il testo una volta sola, e se lo misura con il carattere di riserva poi esce tagliato.
// Excalidraw registra il carattere nel browser poco dopo l'avvio: si aspetta che ci sia.
async function preloadTextFont() {
  if (!document.fonts) return
  for (let i = 0; i < 100 && ![...document.fonts].some((f) => f.family === 'Nunito'); i++) {
    await new Promise((r) => setTimeout(r, 100))
  }
  await document.fonts.load('20px Nunito', 'Aaàèìòù').catch(() => {})
}

const SAVE_DELAY_LOCAL = 1200
const SAVE_DELAY_SERVER = 2500

// ---------------------------------------------------------------- avvio

async function boot() {
  const params = new URLSearchParams(location.search)
  const token = params.get('v')
  if (token) {
    try {
      const r = await server.shared(token)
      if (isBoard(r.board)) return { mode: 'shared', board: r.board, owner: r.owner, user: null }
      throw new Error('Lavagna non leggibile')
    } catch (e) {
      return { mode: 'shared-error', error: e.message, board: blankBoard(), user: null }
    }
  }
  let user = null
  try {
    user = (await server.me()).user
  } catch {
    /* server non raggiungibile: si lavora comunque in locale */
  }
  const saved = await localBoard.load()
  let board = isBoard(saved) ? saved : blankBoard()
  let boardId = null
  let share = null
  const owner = saved?.meta?.user || null
  if (owner && (!user || owner !== user.name)) {
    board = blankBoard() // copia di lavoro di un altro utente: non si mostra
  } else if (owner && user) {
    boardId = saved.meta.boardId || null
    share = saved.meta.share || null
  }
  return { mode: 'edit', board, user, boardId, share }
}

// ---------------------------------------------------------------- sfondo

function BgCanvas({ bg, view }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const dpr = window.devicePixelRatio || 1
    const w = view.w, h = view.h
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    const ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    paintBackground(ctx, bg, view)
  }, [bg, view])
  return <canvas ref={ref} className="bg-canvas" style={{ width: view.w, height: view.h }} aria-hidden="true" />
}

// ---------------------------------------------------------------- app

export default function App() {
  const bootPromise = useMemo(() => boot(), [])
  const [ready, setReady] = useState(null) // risultato di boot()
  const [xapi, setXapi] = useState(null)
  const apiRef = useRef(null)
  const hostRef = useRef(null)

  const boardRef = useRef(blankBoard()) // pagine, file, titolo
  const [current, setCurrent] = useState(0)
  const [, setPagesTick] = useState(0) // forza il ridisegno della striscia pagine
  const [title, setTitle] = useState('')
  const [user, setUser] = useState(null)
  const [boardId, setBoardId] = useState(null)
  const boardIdRef = useRef(null)
  const [share, setShare] = useState(null)
  const [mode, setMode] = useState('edit')
  const [status, setStatus] = useState({ kind: 'idle' })

  const [view, setView] = useState({ scrollX: 0, scrollY: 0, zoom: 1, w: window.innerWidth, h: window.innerHeight })
  const [panel, setPanel] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false) // Libreria di Excalidraw aperta a destra
  const [subjects, toggleSubject] = useSubjects()
  // spegnendo una materia se ne chiude anche il pannello
  useEffect(() => {
    setPanel((p) => (SUBJECTS.some((s) => s.id === p) && !subjects.includes(p) ? null : p))
  }, [subjects])
  const [accountTab, setAccountTab] = useState(null)
  const [tools, setTools] = useState({})
  const [classOpen, setClassOpen] = useState([])
  const [focus, setFocus] = useState(null)
  const [presenting, setPresenting] = useState(false)
  const [selected, setSelected] = useState(null)
  const [bgMenu, setBgMenu] = useState(false)
  const [about, setAbout] = useState(false)
  const [busy, setBusy] = useState('')
  const thumbs = useRef({})
  const [, setThumbTick] = useState(0)

  const versionRef = useRef(-1)
  const saveTimer = useRef(0)
  const userRef = useRef(null)
  const shareRef = useRef(null)
  const readOnly = mode !== 'edit'
  const readOnlyRef = useRef(false)

  useEffect(() => { userRef.current = user }, [user])
  useEffect(() => { shareRef.current = share }, [share])
  useEffect(() => { boardIdRef.current = boardId }, [boardId])
  useEffect(() => { readOnlyRef.current = readOnly }, [readOnly])

  const board = boardRef.current
  const page = board.pages[current] || board.pages[0]

  // ------------------------------------------------ avvio
  useEffect(() => {
    bootPromise.then((r) => {
      boardRef.current = r.board
      const cur = Math.min(r.board.current || 0, r.board.pages.length - 1)
      r.board.current = cur
      setCurrent(cur)
      setTitle(r.board.title || '')
      setUser(r.user)
      userRef.current = r.user
      setBoardId(r.boardId || null)
      boardIdRef.current = r.boardId || null
      setShare(r.share || null)
      setMode(r.mode)
      setStatus(r.mode === 'edit' ? { kind: r.user ? (r.boardId ? 'saved' : 'idle') : 'local' } : { kind: 'idle' })
      setReady(r)
    })
  }, [bootPromise])

  const initialData = useMemo(
    () =>
      bootPromise.then((r) => {
        const cur = Math.min(r.board.current || 0, r.board.pages.length - 1)
        const p = r.board.pages[cur]
        return {
          elements: p.elements,
          files: r.board.files || {},
          appState: { ...initialAppState(p.bg), ...(p.view ? { scrollX: p.view.scrollX, scrollY: p.view.scrollY, zoom: { value: p.view.zoom } } : { scrollX: 60, scrollY: 60 }) },
          scrollToContent: !p.view && p.elements.length > 0,
        }
      }),
    [bootPromise],
  )

  const onApi = useCallback((a) => {
    apiRef.current = a
    widgetApi.current = a
    setXapi(a)
    preloadTextFont()
  }, [])

  // ------------------------------------------------ istantanea e salvataggio

  const flushPage = useCallback(() => {
    const a = apiRef.current
    if (!a) return
    const b = boardRef.current
    const p = b.pages[b.current]
    if (!p) return
    p.elements = [...a.getSceneElements()]
    const s = a.getAppState()
    p.view = { scrollX: s.scrollX, scrollY: s.scrollY, zoom: s.zoom.value }
  }, [])

  const snapshot = useCallback(() => {
    flushPage()
    const b = boardRef.current
    const all = apiRef.current?.getFiles() || {}
    const used = new Set()
    for (const p of b.pages) for (const e of p.elements) if (e.type === 'image' && e.fileId) used.add(e.fileId)
    const files = {}
    for (const id of used) {
      const f = all[id] || b.files?.[id]
      if (f) files[id] = { id: f.id, mimeType: f.mimeType, dataURL: f.dataURL, created: f.created }
    }
    b.files = files
    return { app: 'lavagna-b8', v: 1, title: b.title, current: b.current, pages: b.pages.map((p) => ({ id: p.id, bg: p.bg, elements: p.elements, view: p.view })), files }
  }, [flushPage])

  const saveNow = useCallback(async () => {
    clearTimeout(saveTimer.current)
    saveTimer.current = 0
    if (!apiRef.current || readOnlyRef.current) return
    const snap = snapshot()
    const u = userRef.current
    localBoard.save({ ...snap, meta: { boardId: boardIdRef.current, user: u?.name || null, share: shareRef.current } }).catch(() => {})
    if (!u) {
      setStatus({ kind: 'local' })
      return
    }
    setStatus({ kind: 'saving' })
    try {
      const r = await server.save(boardIdRef.current || '', snap)
      boardIdRef.current = r.id
      setBoardId(r.id)
      setStatus({ kind: 'saved', at: new Date() })
      localBoard.save({ ...snap, meta: { boardId: r.id, user: u.name, share: shareRef.current } }).catch(() => {})
    } catch (e) {
      if (e.status === 401) {
        setUser(null)
        userRef.current = null
      }
      setStatus({ kind: 'error', message: e.message })
    }
  }, [snapshot])

  const scheduleSave = useCallback(() => {
    if (readOnlyRef.current) return
    clearTimeout(saveTimer.current)
    setStatus((s) => (s.kind === 'saving' ? s : { kind: 'dirty' }))
    saveTimer.current = setTimeout(saveNow, userRef.current ? SAVE_DELAY_SERVER : SAVE_DELAY_LOCAL)
  }, [saveNow])

  // salva prima di chiudere la scheda
  useEffect(() => {
    const h = (e) => {
      if (saveTimer.current) {
        saveNow()
        if (userRef.current) {
          e.preventDefault()
          e.returnValue = ''
        }
      }
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [saveNow])

  // ------------------------------------------------ cambiamenti della scena

  const onChange = useCallback(
    (elements, appState) => {
      setView((v) => {
        const nv = { scrollX: appState.scrollX, scrollY: appState.scrollY, zoom: appState.zoom.value, w: appState.width, h: appState.height }
        return v.scrollX === nv.scrollX && v.scrollY === nv.scrollY && v.zoom === nv.zoom && v.w === nv.w && v.h === nv.h ? v : nv
      })
      if (apiRef.current) restoreConnectorStyle(apiRef.current, appState)
      const ids = Object.keys(appState.selectedElementIds || {})
      const sel = ids.length === 1 ? elements.find((e) => e.id === ids[0]) || null : null
      setSelected((s) => (s === sel ? s : sel))
      setSidebarOpen(!!appState.openSidebar)
      const ver = getSceneVersion(elements)
      if (versionRef.current === -1) {
        versionRef.current = ver
        return
      }
      if (ver !== versionRef.current) {
        versionRef.current = ver
        scheduleSave()
      }
    },
    [scheduleSave],
  )

  // ------------------------------------------------ pagine

  const makeThumb = useCallback(async (p) => {
    try {
      const c = await renderPage(p, apiRef.current?.getFiles() || boardRef.current.files, { scale: 0.25, maxSide: 220 })
      thumbs.current[p.id] = c.toDataURL('image/png')
      setThumbTick((t) => t + 1)
    } catch {
      /* miniatura facoltativa */
    }
  }, [])

  const showPage = useCallback((i) => {
    const a = apiRef.current
    const b = boardRef.current
    const p = b.pages[i]
    b.current = i
    const st = a.getAppState()
    const v = p.view || {
      scrollX: p.bg === 'cartesiano' ? st.width / 2 : 60,
      scrollY: p.bg === 'cartesiano' ? st.height / 2 : 60,
      zoom: 1,
    }
    a.updateScene({
      elements: p.elements,
      appState: { ...pageAppState(p.bg), scrollX: v.scrollX, scrollY: v.scrollY, zoom: { value: v.zoom }, selectedElementIds: {}, selectedGroupIds: {}, editingGroupId: null },
      captureUpdate: CaptureUpdateAction.NEVER,
    })
    a.history.clear()
    versionRef.current = getSceneVersion(a.getSceneElementsIncludingDeleted())
    setCurrent(i)
  }, [])

  const goTo = useCallback(
    (i) => {
      const b = boardRef.current
      if (!apiRef.current || i < 0 || i >= b.pages.length || i === b.current) return
      flushPage()
      makeThumb(b.pages[b.current])
      showPage(i)
      scheduleSave()
    },
    [flushPage, makeThumb, showPage, scheduleSave],
  )

  const addPage = useCallback(
    (bg) => {
      flushPage()
      const b = boardRef.current
      makeThumb(b.pages[b.current])
      b.pages.splice(b.current + 1, 0, newPage(bg || b.pages[b.current].bg))
      setPagesTick((t) => t + 1)
      showPage(b.current + 1)
      scheduleSave()
    },
    [flushPage, makeThumb, showPage, scheduleSave],
  )

  const duplicatePage = useCallback(() => {
    flushPage()
    const b = boardRef.current
    const src = b.pages[b.current]
    const copy = { id: uid(), bg: src.bg, view: src.view, elements: convertToExcalidrawElements(src.elements.map((e) => ({ ...e })), { regenerateIds: true }) }
    b.pages.splice(b.current + 1, 0, copy)
    setPagesTick((t) => t + 1)
    showPage(b.current + 1)
    makeThumb(copy)
    scheduleSave()
  }, [flushPage, showPage, makeThumb, scheduleSave])

  const deletePage = useCallback(() => {
    const b = boardRef.current
    flushPage()
    if (b.pages[b.current].elements.length && !window.confirm('Eliminare questa pagina e tutto quello che contiene?')) return
    if (b.pages.length === 1) {
      b.pages[0] = newPage(b.pages[0].bg)
      showPage(0)
    } else {
      b.pages.splice(b.current, 1)
      showPage(Math.min(b.current, b.pages.length - 1))
    }
    setPagesTick((t) => t + 1)
    scheduleSave()
  }, [flushPage, showPage, scheduleSave])

  const movePage = useCallback(
    (d) => {
      const b = boardRef.current
      const i = b.current, j = i + d
      if (j < 0 || j >= b.pages.length) return
      flushPage()
      ;[b.pages[i], b.pages[j]] = [b.pages[j], b.pages[i]]
      b.current = j
      setCurrent(j)
      setPagesTick((t) => t + 1)
      scheduleSave()
    },
    [flushPage, scheduleSave],
  )

  const setBackground = useCallback(
    (id) => {
      const b = boardRef.current
      const p = b.pages[b.current]
      const wasDark = !!getBackground(p.bg).dark
      p.bg = id
      if (wasDark !== !!getBackground(id).dark) apiRef.current?.updateScene({ appState: { currentItemStrokeColor: getBackground(id).ink } })
      setPagesTick((t) => t + 1)
      setBgMenu(false)
      scheduleSave()
    },
    [scheduleSave],
  )

  // Libreria di Excalidraw = librerie condivise (installate dall'amministratore, id stabili
  // assegnati dal server) + libreria personale (nell'account, o nel browser per chi è anonimo).
  // Si salva solo la parte personale, e solo dopo averla caricata: prima Excalidraw è vuota.
  const sharedLib = useRef(new Set())
  const libReady = useRef(false)
  const libSave = useRef({ timer: 0, run: null })
  const userName = user?.name || null
  useEffect(() => {
    if (!xapi || readOnly) return
    let alive = true
    libReady.current = false
    ;(async () => {
      const shared = await server.libraryItems().then((r) => r.items, () => [])
      let mine = null
      if (userName) {
        mine = await server.myLibrary().then((r) => r.items, () => undefined)
        if (mine === undefined) return // server irraggiungibile: meglio non salvare sopra
        // primo accesso: si porta nell'account quello che si era raccolto da anonimi
        if (mine === null) mine = await localLibrary.load()
      } else {
        mine = await localLibrary.load()
      }
      if (!alive) return
      sharedLib.current = new Set(shared.map((i) => i.id))
      const own = (Array.isArray(mine) ? mine : []).filter((i) => !sharedLib.current.has(i.id))
      await xapi.updateLibrary({ libraryItems: [...shared, ...own], merge: false, defaultStatus: 'published' })
      if (alive) libReady.current = true
    })().catch(() => {})
    // l'amministratore ha cambiato le librerie condivise: si sostituiscono, le personali restano
    const reloadShared = () => server.libraryItems()
      .then((r) => {
        if (!alive || !libReady.current) return
        const prev = sharedLib.current
        const next = new Set(r.items.map((i) => i.id))
        sharedLib.current = next
        return xapi.updateLibrary({
          libraryItems: (cur) => [...r.items, ...cur.filter((i) => !prev.has(i.id) && !next.has(i.id))],
          defaultStatus: 'published',
        })
      })
      .catch(() => {})
    window.addEventListener('b8:libraries', reloadShared)
    return () => {
      alive = false
      libReady.current = false
      window.removeEventListener('b8:libraries', reloadShared)
      // un salvataggio in attesa va fatto subito, per l'utente di prima
      clearTimeout(libSave.current.timer)
      libSave.current.run?.()
      libSave.current.run = null
    }
  }, [xapi, readOnly, userName])

  const onLibraryChange = useCallback((items) => {
    if (!libReady.current) return
    const own = items.filter((i) => !sharedLib.current.has(i.id))
    const toServer = !!userRef.current
    clearTimeout(libSave.current.timer)
    libSave.current.run = () => {
      libSave.current.run = null
      const p = toServer ? server.myLibrarySave(own) : localLibrary.save(own)
      p.catch((e) => apiRef.current?.setToast({ message: `Libreria non salvata: ${e?.message || 'errore'}` }))
    }
    libSave.current.timer = setTimeout(() => libSave.current.run?.(), 800)
  }, [])

  // «Sfoglia librerie» di Excalidraw porterebbe su libraries.excalidraw.com: apre il nostro pannello.
  useEffect(() => {
    const onClick = (e) => {
      if (!e.target.closest?.('.library-menu-browse-button')) return
      e.preventDefault()
      e.stopPropagation()
      setPanel('libraries')
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  // miniature iniziali
  useEffect(() => {
    if (!ready || !xapi) return
    let alive = true
    ;(async () => {
      for (const p of boardRef.current.pages) {
        if (!alive) return
        if (!thumbs.current[p.id]) await makeThumb(p)
      }
    })()
    return () => { alive = false }
  }, [ready, xapi, makeThumb])

  // ------------------------------------------------ aprire e creare lavagne

  const loadBoard = useCallback(
    (b, { id = null, share: sh = null } = {}) => {
      const a = apiRef.current
      if (!a || !isBoard(b)) return
      clearTimeout(saveTimer.current)
      saveTimer.current = 0
      thumbs.current = {}
      b.files = b.files || {}
      boardRef.current = b
      a.addFiles(Object.values(b.files))
      setTitle(b.title || '')
      setBoardId(id)
      boardIdRef.current = id
      setShare(sh)
      shareRef.current = sh
      setPagesTick((t) => t + 1)
      showPage(0)
      if (!b.pages[0].view && b.pages[0].elements.length) a.scrollToContent(undefined, { fitToViewport: true, viewportZoomFactor: 0.9 })
      setStatus({ kind: id ? 'saved' : userRef.current ? 'idle' : 'local' })
      b.pages.forEach((p) => makeThumb(p))
    },
    [showPage, makeThumb],
  )

  const newBoard = useCallback(async () => {
    if (saveTimer.current) await saveNow()
    loadBoard(blankBoard())
    localBoard.save({ ...blankBoard(), meta: { user: userRef.current?.name || null } }).catch(() => {})
    setPanel(null)
  }, [saveNow, loadBoard])

  const openServerBoard = useCallback(
    async (id) => {
      if (saveTimer.current) await saveNow()
      setBusy('Apro la lavagna…')
      try {
        const r = await server.load(id)
        loadBoard(r.board, { id: r.id, share: r.share })
        setPanel(null)
      } catch (e) {
        apiRef.current?.setToast({ message: e.message })
      } finally {
        setBusy('')
      }
    },
    [saveNow, loadBoard],
  )

  const onLogin = useCallback(
    (u) => {
      setUser(u)
      userRef.current = u
      if (u) {
        // la lavagna aperta passa nell'account
        const hasContent = apiRef.current?.getSceneElements().length || boardRef.current.pages.some((p) => p.elements.length)
        boardIdRef.current = null
        setBoardId(null)
        if (hasContent) saveNow()
        else setStatus({ kind: 'idle' })
        setAccountTab('boards')
      } else {
        // uscita: niente resta su questo computer (utile sui PC condivisi della scuola)
        localBoard.clear().catch(() => {})
        loadBoard(blankBoard())
        setStatus({ kind: 'local' })
      }
    },
    [saveNow, loadBoard],
  )

  // ------------------------------------------------ file: apri, salva, importa

  const fileInput = useRef(null)
  const importFiles = useCallback(
    async (files) => {
      const a = apiRef.current
      for (const f of files) {
        const name = f.name.toLowerCase()
        if (f.type === 'application/pdf' || name.endsWith('.pdf')) {
          setBusy('Importo il PDF…')
          try {
            const { images, total } = await pdfToImages(f, (i, n) => setBusy(`Importo il PDF: pagina ${i} di ${n}`))
            flushPage()
            const b = boardRef.current
            const emptyHere = !b.pages[b.current].elements.some((e) => !e.isDeleted)
            const at = emptyHere ? b.current : b.current + 1
            const newPages = images.map((im) => {
              const fileId = uid()
              a.addFiles([{ id: fileId, dataURL: im.dataURL, mimeType: 'image/jpeg', created: Date.now() }])
              const k = Math.min(1, 1200 / im.w)
              const [el] = convertToExcalidrawElements([{ type: 'image', fileId, x: 0, y: 0, width: im.w * k, height: im.h * k, locked: true, status: 'saved' }])
              return { id: uid(), bg: 'bianco', view: null, elements: [el] }
            })
            b.pages.splice(at, emptyHere ? 1 : 0, ...newPages)
            setPagesTick((t) => t + 1)
            showPage(at)
            a.scrollToContent(undefined, { fitToViewport: true, viewportZoomFactor: 0.95 })
            newPages.forEach((p) => makeThumb(p))
            scheduleSave()
            a.setToast({ message: `PDF importato in ${images.length} pagine${total > images.length ? ` (le prime ${images.length} di ${total})` : ''}: puoi scriverci sopra.` })
          } catch (e) {
            a.setToast({ message: 'PDF non leggibile: ' + e.message })
          } finally {
            setBusy('')
          }
        } else if (name.endsWith('.lavagna') || name.endsWith('.json') || name.endsWith('.excalidraw')) {
          try {
            const data = JSON.parse(await f.text())
            if (isBoard(data)) loadBoard(data)
            else if (data.type === 'excalidraw' && Array.isArray(data.elements)) {
              loadBoard({ app: 'lavagna-b8', v: 1, title: f.name.replace(/\.\w+$/, ''), pages: [{ id: uid(), bg: 'bianco', elements: data.elements, view: null }], files: data.files || {} })
            } else throw new Error()
            scheduleSave()
          } catch {
            a.setToast({ message: 'Questo file non è una lavagna.' })
          }
        } else if (f.type.startsWith('image/')) {
          await insertImage(a, await blobToDataURL(f))
        }
      }
    },
    [flushPage, showPage, makeThumb, scheduleSave, loadBoard],
  )

  const saveFile = useCallback(() => {
    const snap = snapshot()
    downloadBlob(new Blob([JSON.stringify(snap)], { type: 'application/json' }), `${safeName(snap.title)}.lavagna`)
  }, [snapshot])

  const exportPNG = useCallback(() => {
    flushPage()
    const b = boardRef.current
    downloadPagePNG(b.pages[b.current], apiRef.current.getFiles(), `${b.title} - pagina ${b.current + 1}`)
  }, [flushPage])

  const exportPDF = useCallback(async () => {
    flushPage()
    const b = boardRef.current
    setBusy('Preparo le pagine…')
    try {
      await printPDF(b.pages, apiRef.current.getFiles(), b.title, (i, n) => setBusy(`Preparo la pagina ${i} di ${n}…`))
    } finally {
      setBusy('')
    }
  }, [flushPage])

  // PDF e file .lavagna trascinati sulla lavagna (le immagini le gestisce Excalidraw)
  const onDropCapture = useCallback(
    (e) => {
      if (readOnlyRef.current) return
      const files = [...(e.dataTransfer?.files || [])].filter((f) => /pdf|json|lavagna|excalidraw/i.test(f.type + f.name))
      if (!files.length) return
      e.preventDefault()
      e.stopPropagation()
      importFiles(files)
    },
    [importFiles],
  )

  // ------------------------------------------------ presentazione e tastiera

  const startPresenting = useCallback(() => {
    setPanel(null)
    setPresenting(true)
    document.documentElement.requestFullscreen?.().catch(() => {})
  }, [])
  const stopPresenting = useCallback(() => {
    setPresenting(false)
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
  }, [])
  useEffect(() => {
    const h = () => !document.fullscreenElement && setPresenting(false)
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])

  useEffect(() => {
    const noSelection = () => !Object.keys(apiRef.current?.getAppState().selectedElementIds || {}).length
    const h = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
      const b = boardRef.current
      if (e.key === 'PageDown' || (presenting && (e.key === 'ArrowRight' || e.key === ' ') && noSelection())) {
        e.preventDefault()
        goTo(b.current + 1)
      } else if (e.key === 'PageUp' || (presenting && e.key === 'ArrowLeft' && noSelection())) {
        e.preventDefault()
        goTo(b.current - 1)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [goTo, presenting])

  // ------------------------------------------------ strumenti

  const setTool = useCallback((k, v) => {
    setTools((t) => ({ ...t, [k]: typeof v === 'function' ? v(t[k]) : v }))
  }, [])

  const toggleTool = useCallback((k) => {
    setTools((t) => {
      if (t[k]) return { ...t, [k]: null }
      // nel primo posto libero dall'alto, verso il centro, senza coprire gli strumenti già aperti
      const a = apiRef.current.getAppState()
      const view = { scrollX: a.scrollX, scrollY: a.scrollY, zoom: a.zoom.value, w: a.width, h: a.height }
      return { ...t, [k]: placeTool(k, t, view) }
    })
  }, [])

  const selectedText = useCallback(() => {
    const a = apiRef.current
    const els = a.getSceneElements()
    const ids = a.getAppState().selectedElementIds || {}
    const sel = els.filter((e) => ids[e.id] || (e.containerId && ids[e.containerId]))
    const pick = (sel.length ? sel : els).filter((e) => e.type === 'text').sort((p, q) => p.y - q.y || p.x - q.x)
    return pick.map((e) => e.originalText || e.text).join('. ')
  }, [])

  const openPanel = useCallback((p) => {
    setPanel((cur) => (cur === p ? null : p))
    setBgMenu(false)
  }, [])

  // ------------------------------------------------ interfaccia

  const statusText = (() => {
    switch (status.kind) {
      case 'local': return 'Solo in questo browser'
      case 'dirty': return user ? 'Modifiche in corso' : 'Solo in questo browser'
      case 'saving': return 'Salvataggio…'
      case 'saved': return status.at ? `Salvata alle ${status.at.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : 'Salvata nel tuo account'
      case 'error': return `Non salvata: ${status.message}`
      default: return user ? 'Si salva da sola' : 'Solo in questo browser'
    }
  })()

  const renderTopRightUI = (isMobile) => {
    if (readOnly || presenting) return null
    return (
      <div className="topright">
        {!isMobile && (
          <div className="doc">
            <input
              className="doc-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                boardRef.current.title = e.target.value
                scheduleSave()
              }}
              aria-label="Titolo della lavagna"
              spellCheck={false}
            />
            {status.kind === 'error' ? (
              <button type="button" className="doc-status doc-status--error link-btn" onClick={saveNow}>{statusText} · Riprova</button>
            ) : (
              <span className={`doc-status doc-status--${status.kind}`}>{statusText}</span>
            )}
          </div>
        )}
        <button type="button" className="account-btn" onClick={() => { setAccountTab(user ? 'share' : null); openPanel('account') }}>
          <Icon name={user ? 'share' : 'user'} size={18} />
          {user ? 'Condividi' : 'Accedi'}
        </button>
      </div>
    )
  }

  // prima le materie accese, poi gli strumenti di tutti; in fondo il pulsante "Materie"
  const RAIL = [
    ...SUBJECTS.filter((s) => subjects.includes(s.id)).map((s) => [s.id, s.rail, s.icon]),
    ['web', 'Web', 'globe'],
    ['class', 'Classe', 'class'],
    ['artcraft', 'ArtCraft', 'palette'],
    ['materie', 'Materie', 'book'],
  ]

  const bgDef = getBackground(page?.bg)

  return (
    <div className={`app ${bgDef.dark ? 'app--dark-bg' : ''} ${presenting ? 'app--presenting' : ''} ${readOnly ? 'app--readonly' : ''} ${sidebarOpen ? 'app--sidebar' : ''}`} ref={hostRef} onDropCapture={onDropCapture}>
      <BgCanvas bg={page?.bg} view={view} />
      <div className="excalidraw-host">
        <Excalidraw
          excalidrawAPI={onApi}
          initialData={initialData}
          onChange={onChange}
          onLibraryChange={readOnly ? undefined : onLibraryChange}
          langCode="it-IT"
          theme="light"
          viewModeEnabled={readOnly}
          zenModeEnabled={presenting}
          name={title}
          aiEnabled={false}
          validateEmbeddable={(link) => /^https:\/\//i.test(link)}
          onLinkOpen={(el, e) => { if (el.link?.startsWith(WIDGET_PREFIX)) e.preventDefault() }}
          renderEmbeddable={renderWidget}
          renderTopRightUI={renderTopRightUI}
          UIOptions={{
            canvasActions: { changeViewBackgroundColor: false, toggleTheme: false, export: false, loadScene: false, saveToActiveFile: false, saveAsImage: true, clearCanvas: true },
          }}
        >
          <MainMenu>
            {!readOnly && <MainMenu.Item icon={<Icon name="plus" size={16} />} onSelect={newBoard}>Nuova lavagna</MainMenu.Item>}
            {!readOnly && <MainMenu.Item icon={<Icon name="upload" size={16} />} onSelect={() => fileInput.current?.click()}>Apri o importa (lavagna, PDF, immagini)…</MainMenu.Item>}
            <MainMenu.Item icon={<Icon name="download" size={16} />} onSelect={saveFile}>Salva come file .lavagna</MainMenu.Item>
            <MainMenu.Separator />
            <MainMenu.Item icon={<Icon name="image" size={16} />} onSelect={exportPNG}>Esporta la pagina come immagine</MainMenu.Item>
            <MainMenu.Item icon={<Icon name="pdf" size={16} />} onSelect={exportPDF}>Stampa o salva tutte le pagine in PDF</MainMenu.Item>
            <MainMenu.Item icon={<Icon name="present" size={16} />} onSelect={startPresenting}>Presenta a schermo intero</MainMenu.Item>
            <MainMenu.Separator />
            {!readOnly && <MainMenu.DefaultItems.ClearCanvas />}
            <MainMenu.DefaultItems.Help />
            <MainMenu.Item icon={<Icon name="sparkle" size={16} />} onSelect={() => setAbout(true)}>Informazioni e licenze</MainMenu.Item>
          </MainMenu>
          {!readOnly && (
            <WelcomeScreen>
              <WelcomeScreen.Center>
                <WelcomeScreen.Center.Logo>
                  <span className="wordmark">Lavagna <b>B8</b></span>
                </WelcomeScreen.Center.Logo>
                <WelcomeScreen.Center.Heading>Scrivi, disegna e porta il web in classe.</WelcomeScreen.Center.Heading>
                <WelcomeScreen.Center.Menu>
                  <WelcomeScreen.Center.MenuItem onSelect={() => openPanel('math')} icon={<Icon name="math" size={16} />}>Strumenti di matematica e geometria</WelcomeScreen.Center.MenuItem>
                  <WelcomeScreen.Center.MenuItem onSelect={() => openPanel('web')} icon={<Icon name="globe" size={16} />}>Wikipedia, immagini, video e mappe</WelcomeScreen.Center.MenuItem>
                  <WelcomeScreen.Center.MenuItem onSelect={() => fileInput.current?.click()} icon={<Icon name="pdf" size={16} />}>Importa un PDF e scrivici sopra</WelcomeScreen.Center.MenuItem>
                  {!user && <WelcomeScreen.Center.MenuItem onSelect={() => openPanel('account')} icon={<Icon name="user" size={16} />}>Accedi per salvare e condividere</WelcomeScreen.Center.MenuItem>}
                </WelcomeScreen.Center.Menu>
              </WelcomeScreen.Center>
              <WelcomeScreen.Hints.ToolbarHint>Penne, forme, testo e gomma</WelcomeScreen.Hints.ToolbarHint>
              <WelcomeScreen.Hints.MenuHint>Apri, salva, esporta in PDF</WelcomeScreen.Hints.MenuHint>
            </WelcomeScreen>
          )}
        </Excalidraw>
      </div>

      {xapi && !readOnly && <Geometry tools={tools} setTool={setTool} view={view} host={hostRef.current} api={xapi} />}
      {xapi && !readOnly && <WebZoomBar el={selected} view={view} api={xapi} />}

      {/* l'astuccio: strumenti didattici */}
      {!presenting && !readOnly && (
        <nav className="rail" aria-label="Strumenti didattici">
          {RAIL.map(([id, label, icon]) => (
            <button key={id} type="button" className={`rail-btn ${panel === id ? 'rail-btn--on' : ''}`} onClick={() => openPanel(id)} aria-pressed={panel === id}>
              <Icon name={icon} size={24} />
              <span>{label}</span>
            </button>
          ))}
          <span className="rail-sep" />
          <button type="button" className="rail-btn" onClick={startPresenting}>
            <Icon name="present" size={24} />
            <span>Presenta</span>
          </button>
        </nav>
      )}

      {/* pagine */}
      <div className={`pages ${presenting ? 'pages--present' : ''}`}>
        <button type="button" className="pg-arrow" onClick={() => goTo(current - 1)} disabled={current === 0} aria-label="Pagina precedente"><Icon name="left" /></button>
        {!presenting && (
          <ol className="pg-strip">
            {board.pages.map((p, i) => (
              <li key={p.id}>
                <button type="button" className={`pg-thumb ${i === current ? 'pg-thumb--on' : ''}`} onClick={() => goTo(i)} aria-label={`Pagina ${i + 1}`} aria-current={i === current ? 'page' : undefined}>
                  {thumbs.current[p.id] ? <img src={thumbs.current[p.id]} alt="" /> : <span className="pg-blank" style={{ background: getBackground(p.bg).color }} />}
                  <em>{i + 1}</em>
                </button>
              </li>
            ))}
          </ol>
        )}
        {presenting && <span className="pg-count">{current + 1} / {board.pages.length}</span>}
        <button type="button" className="pg-arrow" onClick={() => goTo(current + 1)} disabled={current >= board.pages.length - 1} aria-label="Pagina successiva"><Icon name="right" /></button>
        {!readOnly && !presenting && (
          <div className="pg-actions">
            <button type="button" className="pg-add" onClick={() => addPage()}><Icon name="plus" size={18} /> Pagina</button>
            <div className="pg-more">
              <button type="button" className={`icon-btn ${bgMenu ? 'icon-btn--on' : ''}`} onClick={() => setBgMenu((v) => !v)} aria-expanded={bgMenu} aria-label="Sfondo e pagina">
                <Icon name="bg" size={20} />
              </button>
              {bgMenu && (
                <div className="bg-menu" role="dialog" aria-label="Sfondo e pagina">
                  <h4>Sfondo</h4>
                  <div className="bg-grid">
                    {BACKGROUNDS.map((b) => (
                      <button key={b.id} type="button" className={`bg-opt ${page.bg === b.id ? 'bg-opt--on' : ''}`} onClick={() => setBackground(b.id)}>
                        <BgSwatch id={b.id} />
                        <span>{b.label}</span>
                      </button>
                    ))}
                  </div>
                  <h4>Pagina {current + 1}</h4>
                  <div className="btn-row">
                    <button type="button" className="btn btn--small" onClick={() => { duplicatePage(); setBgMenu(false) }}><Icon name="copy" size={16} /> Duplica</button>
                    <button type="button" className="btn btn--small" onClick={() => movePage(-1)} disabled={current === 0}><Icon name="up" size={16} /> Prima</button>
                    <button type="button" className="btn btn--small" onClick={() => movePage(1)} disabled={current >= board.pages.length - 1}><Icon name="down" size={16} /> Dopo</button>
                    <button type="button" className="btn btn--small btn--danger-ghost" onClick={() => { deletePage(); setBgMenu(false) }}><Icon name="trash" size={16} /> Elimina</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        {presenting && <button type="button" className="pg-exit" onClick={stopPresenting}>Esci</button>}
      </div>

      {/* pannelli */}
      {xapi && panel === 'reti' && <NetPanel api={xapi} onClose={() => setPanel(null)} />}
      {xapi && panel === 'info' && <InfoPanel api={xapi} onClose={() => setPanel(null)} />}
      {xapi && panel === 'elettronica' && <ElecPanel api={xapi} onClose={() => setPanel(null)} />}
      {xapi && panel === 'chimica' && <ChemPanel api={xapi} onClose={() => setPanel(null)} />}
      {xapi && panel === 'musica' && <MusicPanel api={xapi} onClose={() => setPanel(null)} />}
      {xapi && panel === 'geografia' && <GeoPanel api={xapi} onClose={() => setPanel(null)} />}
      {panel === 'materie' && <SubjectsPanel enabled={subjects} toggle={toggleSubject} onClose={() => setPanel(null)} />}
      {xapi && panel === 'math' && <MathPanel api={xapi} onClose={() => setPanel(null)} tools={tools} toggleTool={toggleTool} setBackground={setBackground} selected={selected} />}
      {xapi && panel === 'web' && <WebPanel api={xapi} onClose={() => setPanel(null)} shareLink={share ? new URL(`?v=${share}`, document.baseURI).href : ''} />}
      {xapi && panel === 'class' && (
        <ClassPanel
          api={xapi}
          onClose={() => setPanel(null)}
          openTools={classOpen}
          openTool={(id) => setClassOpen((o) => (o.includes(id) ? o : [...o, id]))}
          focus={focus}
          setFocus={setFocus}
          selectedText={selectedText}
        />
      )}
      {panel === 'artcraft' && <ArtCraftPanel onClose={() => setPanel(null)} />}
      {xapi && panel === 'libraries' && !readOnly && (
        <LibraryPanel
          xapi={xapi}
          user={user}
          isShared={(id) => sharedLib.current.has(id)}
          onLogin={() => { setAccountTab(null); setPanel('account') }}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'account' && (
        <AccountPanel
          key={(user?.name || '-') + (accountTab || '')}
          user={user}
          setUser={onLogin}
          boardId={boardId}
          share={share}
          setShare={(s) => { setShare(s); shareRef.current = s; saveNow() }}
          onOpen={openServerBoard}
          onNew={newBoard}
          onClose={() => setPanel(null)}
          initialTab={accountTab}
        />
      )}

      <ClassTools open={classOpen} onClose={(id) => setClassOpen((o) => o.filter((x) => x !== id))} />
      {focus === 'curtain' && <Curtain onClose={() => setFocus(null)} />}
      {focus === 'spot' && <Spotlight onClose={() => setFocus(null)} />}

      {readOnly && ready && (
        <div className="shared-banner" role="status">
          {mode === 'shared-error' ? (
            <span>{ready.error}</span>
          ) : (
            <span><strong>{title}</strong> · condivisa da {ready.owner} · sola lettura</span>
          )}
          <a className="btn btn--small" href={new URL('./', document.baseURI).href}>Apri una lavagna nuova</a>
        </div>
      )}

      {busy && <div className="busy" role="status"><span className="spinner" />{busy}</div>}

      {about && <About onClose={() => setAbout(false)} />}

      <input
        ref={fileInput}
        type="file"
        hidden
        multiple
        accept=".lavagna,.excalidraw,.json,application/pdf,image/*"
        onChange={(e) => {
          importFiles([...e.target.files])
          e.target.value = ''
        }}
      />
    </div>
  )
}

function BgSwatch({ id }) {
  const ref = useRef(null)
  useEffect(() => {
    const ctx = ref.current.getContext('2d')
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    paintBackground(ctx, id, { w: 64, h: 44, scrollX: id === 'cartesiano' ? 80 : 4, scrollY: id === 'cartesiano' ? 55 : 4, zoom: 0.4 })
  }, [id])
  return <canvas ref={ref} width={128} height={88} className="bg-swatch" aria-hidden="true" />
}

function About({ onClose }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Informazioni" onClick={(e) => e.stopPropagation()}>
        <header className="panel-head">
          <h2>Lavagna B8</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Chiudi"><Icon name="x" /></button>
        </header>
        <p>Una lavagna interattiva per la scuola, libera e senza installazione. In modo anonimo non salva nulla sul server: il lavoro resta nel browser. Con un account le lavagne si salvano in semplici file di testo sul server della scuola, senza database.</p>
        <h3>Costruita con software libero</h3>
        <ul className="credits">
          <li><a href="https://github.com/excalidraw/excalidraw" target="_blank" rel="noopener noreferrer">Excalidraw</a>: la tela da disegno (MIT)</li>
          <li><a href="https://katex.org" target="_blank" rel="noopener noreferrer">KaTeX</a>: le formule (MIT)</li>
          <li><a href="https://mozilla.github.io/pdf.js/" target="_blank" rel="noopener noreferrer">pdf.js</a>: l'importazione dei PDF (Apache 2.0)</li>
          <li><a href="https://github.com/kazuhikoarase/qrcode-generator" target="_blank" rel="noopener noreferrer">qrcode-generator</a>: i QR code (MIT)</li>
          <li>Atkinson Hyperlegible Next, del Braille Institute: il carattere dell'interfaccia, pensato per la massima leggibilità; Playwrite IT Moderna: il corsivo della scuola italiana (OFL)</li>
          <li>Contenuti da Wikipedia e Wikimedia Commons (CC BY-SA e licenze libere) e mappe © OpenStreetMap (ODbL)</li>
        </ul>
        <h3>Scorciatoie</h3>
        <ul className="credits">
          <li><kbd>Pag ↓</kbd> e <kbd>Pag ↑</kbd>: pagina successiva e precedente</li>
          <li><kbd>K</kbd> puntatore laser, <kbd>P</kbd> penna, <kbd>E</kbd> gomma, <kbd>T</kbd> testo</li>
          <li><kbd>?</kbd>: tutte le scorciatoie di disegno</li>
        </ul>
      </div>
    </div>
  )
}
