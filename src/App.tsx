import { Suspense, lazy, useEffect, useState, type ComponentType } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useStore } from './lib/store'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import { AccountOverlays, SyncBadge } from './components/Account'
import { Icon, type IconName } from './components/Icon'

// Cada área é um arquivo separado: o app abre rápido e as outras telas
// são baixadas logo depois, em segundo plano (troca de aba instantânea e uso sem internet).
const PAGES = {
  Puzzles: () => import('./pages/Puzzles'),
  Play: () => import('./pages/Play'),
  Analysis: () => import('./pages/Analysis'),
  Openings: () => import('./pages/Openings'),
  Endgames: () => import('./pages/Endgames'),
  Settings: () => import('./pages/Settings'),
  Fischer: () => import('./pages/Fischer'),
  Calc: () => import('./pages/Calc'),
  Conta: () => import('./pages/Conta'),
  Lessons: () => import('./pages/Lessons'),
  Challenges: () => import('./pages/Challenges'),
  Insights: () => import('./pages/Insights'),
}

// Se o site foi atualizado com o app aberto, a tela antiga pode não existir mais: recarrega uma vez.
function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  return lazy(() =>
    load().catch((err: unknown) => {
      const key = 'treinador-reload-at'
      const last = Number(sessionStorage.getItem(key) || 0)
      if (Date.now() - last > 30_000) {
        sessionStorage.setItem(key, String(Date.now()))
        location.reload()
        return new Promise<never>(() => {})
      }
      throw err
    }),
  )
}

const Puzzles = lazyPage(PAGES.Puzzles)
const Play = lazyPage(PAGES.Play)
const Analysis = lazyPage(PAGES.Analysis)
const Openings = lazyPage(PAGES.Openings)
const Endgames = lazyPage(PAGES.Endgames)
const Settings = lazyPage(PAGES.Settings)
const Fischer = lazyPage(PAGES.Fischer)
const Calc = lazyPage(PAGES.Calc)
const Conta = lazyPage(PAGES.Conta)
const Lessons = lazyPage(PAGES.Lessons)
const Challenges = lazyPage(PAGES.Challenges)
const Insights = lazyPage(PAGES.Insights)

function usePreloadPages() {
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (conn?.saveData) return // modo economia de dados: baixa só o que abrir
    let t = 0
    let cancelled = false
    const run = () => {
      for (const load of Object.values(PAGES)) load().catch(() => {})
      // banco de puzzles para treinar táticas sem internet
      fetch(new URL('puzzles.json', document.baseURI).href).catch(() => {})
    }
    const later = () => {
      if (!cancelled) t = window.setTimeout(run, 2500)
    }
    // no site publicado, espera o service worker assumir a página para que tudo fique salvo offline
    // (se ele não puder ser instalado, por exemplo em aba anônima, segue mesmo assim após alguns segundos)
    if (import.meta.env.PROD && 'serviceWorker' in navigator)
      Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(r, 6000))]).then(later, later)
    else later()
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [])
}

type NavEntry = { to: string; label: string; icon: IconName; end?: boolean }

const MAIN: NavEntry[] = [
  { to: '/', label: 'Painel', icon: 'painel', end: true },
  { to: '/aulas', label: 'Aulas', icon: 'aulas' },
  { to: '/taticas', label: 'Táticas', icon: 'taticas' },
  { to: '/jogar', label: 'Jogar', icon: 'jogar' },
]
const MORE: NavEntry[] = [
  { to: '/desafios', label: 'Desafios', icon: 'cronometro' },
  { to: '/analise', label: 'Análise', icon: 'analise' },
  { to: '/raiox', label: 'Raio-X', icon: 'raiox' },
  { to: '/calculo', label: 'Cálculo', icon: 'calculo' },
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
  usePreloadPages()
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
        <NavLink to="/conta" className="sync-link">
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
            <Route path="/aulas" element={<Lessons />} />
            <Route path="/aulas/:id" element={<Lessons />} />
            <Route path="/taticas" element={<Puzzles />} />
            <Route path="/jogar" element={<Play />} />
            <Route path="/analise" element={<Analysis />} />
            <Route path="/aberturas" element={<Openings />} />
            <Route path="/finais" element={<Endgames />} />
            <Route path="/fischer" element={<Fischer />} />
            <Route path="/calculo" element={<Calc />} />
            <Route path="/desafios" element={<Challenges />} />
            <Route path="/raiox" element={<Insights />} />
            <Route path="/desafios/:modo" element={<Challenges />} />
            <Route path="/conta" element={<Conta />} />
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
            <NavLink to="/conta" className="sync-link" onClick={() => setSheet(false)}>
              <SyncBadge />
            </NavLink>
          </div>
        </div>
      )}
    </div>
  )
}
