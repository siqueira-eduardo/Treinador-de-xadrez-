import { Suspense, lazy, useEffect, useState } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useStore } from './lib/store'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import { AccountOverlays, SyncBadge } from './components/Account'
import { Icon, type IconName } from './components/Icon'

// cada área só é baixada quando aberta (app mais leve no celular)
const Puzzles = lazy(() => import('./pages/Puzzles'))
const Play = lazy(() => import('./pages/Play'))
const Analysis = lazy(() => import('./pages/Analysis'))
const Openings = lazy(() => import('./pages/Openings'))
const Endgames = lazy(() => import('./pages/Endgames'))
const Settings = lazy(() => import('./pages/Settings'))
const Fischer = lazy(() => import('./pages/Fischer'))

type NavEntry = { to: string; label: string; icon: IconName; end?: boolean }

const MAIN: NavEntry[] = [
  { to: '/', label: 'Painel', icon: 'painel', end: true },
  { to: '/taticas', label: 'Táticas', icon: 'taticas' },
  { to: '/jogar', label: 'Jogar', icon: 'jogar' },
  { to: '/analise', label: 'Análise', icon: 'analise' },
]
const MORE: NavEntry[] = [
  { to: '/aberturas', label: 'Aberturas', icon: 'aberturas' },
  { to: '/finais', label: 'Finais', icon: 'finais' },
  { to: '/fischer', label: 'Fischer', icon: 'fischer' },
]
const SETTINGS: NavEntry = { to: '/config', label: 'Ajustes', icon: 'ajustes' }

export default function App() {
  const profile = useStore((s) => s.profile)
  if (!profile)
    return (
      <>
        <Onboarding />
        <AccountOverlays />
      </>
    )
  return (
    <HashRouter>
      <AccountOverlays />
      <Shell goal={profile.goal} />
    </HashRouter>
  )
}

function NavItem({ n, onClick }: { n: NavEntry; onClick?: () => void }) {
  return (
    <NavLink to={n.to} end={n.end} onClick={onClick} className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
      <Icon name={n.icon} />
      <span className="nav-label">{n.label}</span>
    </NavLink>
  )
}

function Shell({ goal }: { goal: number }) {
  const location = useLocation()
  // o menu "Mais" fica aberto só na página em que foi aberto (trocar de página fecha)
  const [sheetAt, setSheetAt] = useState<string | null>(null)
  const sheet = sheetAt === location.pathname
  const setSheet = (open: boolean | ((v: boolean) => boolean)) => {
    const next = typeof open === 'function' ? open(sheet) : open
    setSheetAt(next ? location.pathname : null)
  }
  const inMore = [...MORE, SETTINGS].some((n) => location.pathname.startsWith(n.to))

  // ao trocar de página, volta ao topo
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    if (!sheet) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheetAt(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet])

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Menu principal">
        <div className="brand">
          <svg className="brand-mark" viewBox="0 0 24 24" aria-hidden>
            <rect x="2" y="2" width="20" height="20" rx="4" />
            <path d="M2 12h10v10H6a4 4 0 0 1-4-4zM12 2h6a4 4 0 0 1 4 4v6H12z" />
          </svg>
          <div>
            <div className="brand-name">Treinador</div>
            <div className="brand-sub">rumo aos {goal}</div>
          </div>
        </div>
        <NavLink to="/config" className="sync-link">
          <SyncBadge />
        </NavLink>
        <nav className="nav">
          {[...MAIN, ...MORE].map((n) => (
            <NavItem key={n.to} n={n} />
          ))}
        </nav>
        <div className="nav-bottom">
          <NavItem n={SETTINGS} />
        </div>
      </aside>

      <main className="main">
        <Suspense fallback={<div className="page page-loading" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/taticas" element={<Puzzles />} />
            <Route path="/jogar" element={<Play />} />
            <Route path="/analise" element={<Analysis />} />
            <Route path="/aberturas" element={<Openings />} />
            <Route path="/finais" element={<Endgames />} />
            <Route path="/fischer" element={<Fischer />} />
            <Route path="/config" element={<Settings />} />
            <Route path="*" element={<Dashboard />} />
          </Routes>
        </Suspense>
      </main>

      {/* celular: 4 abas + "Mais" */}
      <nav className="tabbar" aria-label="Menu principal">
        {MAIN.map((n) => (
          <NavItem key={n.to} n={n} />
        ))}
        <button className={'nav-item' + (inMore || sheet ? ' active' : '')} aria-expanded={sheet} aria-controls="mais-menu" onClick={() => setSheet((v) => !v)}>
          <Icon name="mais" />
          <span className="nav-label">Mais</span>
        </button>
      </nav>
      {sheet && (
        <div className="sheet-backdrop" onClick={() => setSheet(false)}>
          <div className="sheet" id="mais-menu" role="dialog" aria-label="Mais áreas" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" aria-hidden />
            <nav className="sheet-nav">
              {[...MORE, SETTINGS].map((n) => (
                <NavItem key={n.to} n={n} onClick={() => setSheet(false)} />
              ))}
            </nav>
            <NavLink to="/config" className="sync-link" onClick={() => setSheet(false)}>
              <SyncBadge />
            </NavLink>
          </div>
        </div>
      )}
    </div>
  )
}
