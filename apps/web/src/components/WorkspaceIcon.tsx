const paths = {
  library: 'M4 4h4v16H4z M11 4v16 M14 5l4-1 4 15-4 1z',
  book: 'M5 5a2 2 0 0 1 2-2h12v17H7a2 2 0 0 1 0-4h12 M5 5v13 M9 6h6',
  sidebar: 'M4 4h16v16H4z M10 4v16',
  settings: 'M3 7h7m4 0h7M3 17h12m4 0h2 M10 4h4v6h-4z M15 14h4v6h-4z',
  data: 'M3 7h7l2 2h9v10H3z M4 7V5h6l2 2h7v2',
  sun: 'M12 8a4 4 0 1 0 .01 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5L19 19 M5 19l1.5-1.5 M17.5 6.5L19 5',
  moon: 'M20 14a8.5 8.5 0 0 1-10-11 9 9 0 1 0 10 11z',
  plus: 'M12 5v14 M5 12h14',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M15 15l5 5',
  arrow: 'M4 12h15 M13 6l6 6-6 6',
  history: 'M4 10a8 8 0 1 1 1 7 M4 4v6h6 M12 7v5l3 2',
}
export function WorkspaceIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  )
}
