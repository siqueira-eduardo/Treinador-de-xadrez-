import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { useStore } from './lib/store'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Puzzles from './pages/Puzzles'
import Play from './pages/Play'
import Analysis from './pages/Analysis'
import Openings from './pages/Openings'
import Endgames from './pages/Endgames'
import Settings from './pages/Settings'
import Fischer from './pages/Fischer'
import { AccountOverlays, SyncBadge } from './components/Account'

const NAV = [
  { to: '/', label: 'Painel', icon: '◎', end: true },
  { to: '/taticas', label: 'Táticas', icon: '⚡' },
  { to: '/jogar', label: 'Jogar', icon: '♟' },
  { to: '/analise', label: 'Análise', icon: '🔍' },
  { to: '/aberturas', label: 'Aberturas', icon: '📖' },
  { to: '/finais', label: 'Finais', icon: '♚' },
  { to: '/fischer', label: 'Fischer', icon: '♔' },
]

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
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            <span className="brand-icon">♞</span>
            <div>
              <div className="brand-name">Treinador</div>
              <div className="brand-sub">rumo aos {profile.goal}</div>
              <NavLink to="/config" className="sync-link">
                <SyncBadge />
              </NavLink>
            </div>
          </div>
          <nav className="nav">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
                <span className="nav-icon" aria-hidden>
                  {n.icon}
                </span>
                <span className="nav-label">{n.label}</span>
              </NavLink>
            ))}
          </nav>
          <NavLink to="/config" className={({ isActive }) => 'nav-item nav-settings' + (isActive ? ' active' : '')}>
            <span className="nav-icon" aria-hidden>
              ⚙
            </span>
            <span className="nav-label">Ajustes</span>
          </NavLink>
        </aside>
        <main className="main">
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
        </main>
      </div>
    </HashRouter>
  )
}
