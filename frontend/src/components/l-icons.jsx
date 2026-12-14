const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }
const S = ({ children }) => <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" {...P}>{children}</svg>

export const ICONS = {
  mapper: <S><circle cx="13" cy="13" r="8" /><path d="M19 19l8 8" /><circle cx="13" cy="13" r="2.5" /></S>,
  roadmap: <S><path d="M4 26c6 0 4-8 10-8s4-8 10-8" /><circle cx="5" cy="26" r="2" /><circle cx="26" cy="10" r="2.5" /></S>,
  xray: <S><rect x="4" y="4" width="24" height="24" rx="2" /><path d="M4 12h24M4 20h24M12 4v24M20 4v24" /><rect x="12" y="12" width="8" height="8" fill="currentColor" opacity=".35" /></S>,
  bridge: <S><path d="M3 22h26M6 22V12M26 22V12M6 12c4 8 16 8 20 0M11 22v-5M16 22v-3M21 22v-5" /></S>,
  compare: <S><rect x="3" y="7" width="10" height="18" rx="1.5" /><rect x="19" y="7" width="10" height="18" rx="1.5" /><path d="M13 16h6M17 13l3 3-3 3" /></S>,
  chat: <S><path d="M5 6h22v15H15l-6 5v-5H5z" /><path d="M10 12h12M10 16h7" /></S>,
  grow: <S><path d="M16 28V12" /><path d="M16 18c-6 0-8-4-8-8 5 0 8 3 8 8zM16 14c0-5 3-8 8-8 0 5-3 8-8 8z" /></S>,
  lab: <S><path d="M12 4h8M13 4v8L5 25a2 2 0 002 3h18a2 2 0 002-3L19 12V4" /><path d="M9 20h14" /></S>,
  cite: <S><path d="M7 4h14l5 5v19H7z" /><path d="M21 4v5h5M11 15h11M11 19h11M11 23h7" /></S>,
  honest: <S><circle cx="16" cy="16" r="12" /><path d="M10 16h12" /><path d="M16 10v1M16 21v1" opacity=".5" /></S>,
  local: <S><rect x="5" y="6" width="22" height="15" rx="2" /><path d="M12 27h8M16 21v6" /><path d="M12 14l3 3 5-6" /></S>,
  tested: <S><path d="M5 27V5M5 27h22" /><path d="M9 21l5-6 4 3 7-9" /><circle cx="25" cy="9" r="1.5" fill="currentColor" /></S>,
}
