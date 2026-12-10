// Icone a tratto (24×24), disegnate per la lavagna.
const P = {
  pages: 'M7 3h9l4 4v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM15 3v5h5M9 13h7M9 17h5',
  network: 'M9.5 3h5v4h-5zM3 17h5v4H3zM9.5 17h5v4h-5zM16 17h5v4h-5zM12 7v10M5.5 17v-4h13v4',
  cable: 'M4 20c0-6 4-6 8-8s8-2 8-8M2.5 18.5l3 3M18.5 2.5l3 3',
  hash: 'M9 4 7 20M17 4l-2 16M4.5 9h16M3.5 15h16',
  math: 'M4 7h7M7.5 3.5v7M14 5l5 5M19 5l-5 5M4 17h7M14 15h6M14 19h6',
  ruler: 'M3 16.5 16.5 3 21 7.5 7.5 21zM7 12.5l2 2M10 9.5l2 2M13 6.5l2 2M5.5 14l1.5 1.5',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z',
  class: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 20a5.5 5.5 0 0 1 11 0M16.5 11a2.5 2.5 0 1 0 0-5M17 14.2a4.8 4.8 0 0 1 4.5 4.8',
  palette: 'M12 3a9 9 0 0 0 0 18c1.2 0 1.8-.9 1.5-1.9-.4-1.2.4-2.1 1.6-2.1H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10zM7.5 12a1 1 0 1 0 0-.01M10 7.5a1 1 0 1 0 0-.01M14.5 7.5a1 1 0 1 0 0-.01',
  focus: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  present: 'M3 4h18v12H3zM12 16v4M8 20h8M10 8l4 2-4 2z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  cloud: 'M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.5A3.8 3.8 0 0 1 17.5 18z',
  plus: 'M12 5v14M5 12h14',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  x: 'M6 6l12 12M18 6 6 18',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  up: 'M12 19V5M5 12l7-7 7 7',
  down: 'M12 5v14M5 12l7 7 7-7',
  bg: 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M9 2h6',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  speak: 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2zM6.5 6.5h1v1h-1zM16.5 6.5h1v1h-1zM6.5 16.5h1v1h-1z',
  map: 'M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20',
  video: 'M3 6h13v12H3zM16 10l5-3v10l-5-3z',
  image: 'M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15.5 9a1.5 1.5 0 1 0 0-.01',
  book: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
  laser: 'M5 19 15 9M15 9l1.5-4.5L21 3l-1.5 4.5zM4 14l2 .5M9 20l.5-2',
  curtain: 'M3 3h18M5 3v12c2 0 3 2 3 4M19 3v12c-2 0-3 2-3 4M5 15c3-1 4-6 4-12M19 15c-3-1-4-6-4-12',
  menu: 'M4 7h16M4 12h16M4 17h16',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  pdf: 'M7 3h9l4 4v14H7zM15 3v5h5M9.5 17v-4h1.5a1.3 1.3 0 0 1 0 2.6H9.5M14 13v4M14 13h2M14 15h1.5',
  lock: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  graph: 'M4 4v16h16M7 16c2-7 4-9 6-4s4 3 6-6',
  sigma: 'M18 5H7l6 7-6 7h11',
  pie: 'M12 3a9 9 0 1 0 9 9h-9zM15 3.5A9 9 0 0 1 20.5 9H15z',
  line: 'M3 12h18M6 9v6M12 9v6M18 9v6',
  protractor: 'M3 18a9 9 0 0 1 18 0zM12 18 17 11M7 18v-1.5M12 18v-2M17 18v-1.5',
  compass: 'M12 3v3M12 6 6.5 20M12 6l5.5 14M8.5 14.5h7M12 6a1.5 1.5 0 1 0 0-.01',
  square: 'M4 4v16h16zM8 11v5h5z',
  dice: 'M5 5h14v14H5zM9 9h.01M15 15h.01M12 12h.01',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  key: 'M14.5 10a4.5 4.5 0 1 0-4.4 4.5L12 16.5h2v2h2v2h3v-3l-4.6-4.6a4.5 4.5 0 0 0 .1-2.9zM8.5 9.5h.01',
}

export function Icon({ name, size = 22, className, title }) {
  return (
    <svg className={`ico ${className || ''}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      <path d={P[name] || ''} />
    </svg>
  )
}
