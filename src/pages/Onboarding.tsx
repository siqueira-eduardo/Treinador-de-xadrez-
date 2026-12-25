import { PawnFile } from '../components/PawnFile'
import { Mascot } from '../components/Mascot'
import { useState } from 'react'
import { todayKey } from '../lib/date'
import { update, type Platform } from '../lib/store'
import { initialPuzzleRating } from '../lib/puzzles'
import { syncNow, useSync } from '../lib/sync'
import { AuthScreen } from '../components/AuthScreen'

export default function Onboarding() {
  const [name, setName] = useState('')
  const [rating, setRating] = useState('800')
  const [platform, setPlatform] = useState<Platform>('chesscom')
  const [minutes, setMinutes] = useState(40)
  const [user, setUser] = useState('')
  const [showLogin, setShowLogin] = useState(false)
  const sync = useSync()

  const r = Number(rating)
  // tela própria de entrar (some sozinha quando o login dá certo)
  if (showLogin && !sync.userId)
    return (
      <main className="onboarding auth-page">
        <AuthScreen onBack={() => setShowLogin(false)} backLabel="Começar sem conta" />
      </main>
    )

  const valid = Number.isFinite(r) && r >= 100 && r <= 3000

  function start() {
    if (!valid) return
    update((s) => {
      s.profile = {
        name: name.trim(),
        rating: r,
        platform,
        dailyMinutes: minutes,
        goal: 1500,
        createdAt: new Date().toISOString(),
        chesscomUser: platform === 'chesscom' && user.trim() ? user.trim() : undefined,
        lichessUser: platform === 'lichess' && user.trim() ? user.trim() : undefined,
      }
      s.ratingLog = [{ date: todayKey(), rating: r }]
      s.puzzle.rating = initialPuzzleRating(r, platform)
    })
  }

  return (
    <main className="onboarding">
      <div className="onb-card">
        <div className="onb-hero">
          <Mascot size={88} title="Professor Peão, seu treinador" />
          <h1>Seu treinador de xadrez</h1>
          <PawnFile start={800} rating={800} goal={1500} compact />
          <p>
            Seu peão sai da 2ª casa e promove em <strong>1500 de rating</strong>. Todo dia um plano curto: táticas, partidas contra o
            computador, revisão dos seus erros, aberturas e finais.
          </p>
        </div>

        {sync.userId ? (
          sync.status === 'error' ? (
            <div className="onb-login">
              <p className="form-error">Não foi possível carregar seu progresso: {sync.error}</p>
              <button className="btn ghost" onClick={() => void syncNow()}>
                Tentar de novo
              </button>
            </div>
          ) : sync.status === 'syncing' || !sync.lastSync ? (
            <div className="onb-login">
              <p>Carregando seu progresso da nuvem…</p>
            </div>
          ) : (
            <div className="onb-login">
              <p>
                Conectado como <strong>{sync.email}</strong>. Complete seu perfil para começar — ele será salvo na sua conta.
              </p>
            </div>
          )
        ) : (
          <div className="onb-login compact">
            <span>Já treinou em outro aparelho?</span>
            <button className="btn ghost" onClick={() => setShowLogin(true)}>
              Entrar na minha conta
            </button>
          </div>
        )}

        <label className="field">
          <span>Como posso te chamar? (opcional)</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" />
        </label>

        <div className="field">
          <span>Onde você joga?</span>
          <div className="seg">
            {(
              [
                ['chesscom', 'Chess.com'],
                ['lichess', 'Lichess'],
                ['outro', 'Outro / não jogo online'],
              ] as [Platform, string][]
            ).map(([v, l]) => (
              <button key={v} className={'seg-btn' + (platform === v ? ' on' : '')} onClick={() => setPlatform(v)}>
                {l}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>Seu rating atual (rápidas/rapid). Se não souber, chute: iniciante ≈ 600–800.</span>
          <input type="number" inputMode="numeric" value={rating} onChange={(e) => setRating(e.target.value)} min={100} max={3000} />
        </label>

        {platform !== 'outro' && (
          <label className="field">
            <span>Seu usuário no {platform === 'chesscom' ? 'Chess.com' : 'Lichess'} (opcional — para importar e analisar suas partidas)</span>
            <input value={user} onChange={(e) => setUser(e.target.value)} placeholder="usuário" autoCapitalize="off" autoCorrect="off" />
          </label>
        )}

        <div className="field">
          <span>Quanto tempo por dia você tem para treinar?</span>
          <div className="seg">
            {[20, 40, 60].map((m) => (
              <button key={m} className={'seg-btn' + (minutes === m ? ' on' : '')} onClick={() => setMinutes(m)}>
                {m === 60 ? '1 hora+' : `${m} min`}
              </button>
            ))}
          </div>
        </div>

        <button className="btn primary big" disabled={!valid} onClick={start}>
          Começar o treino
        </button>
        <p className="muted small">
          {sync.userId
            ? 'Seu progresso será salvo neste navegador e na sua conta.'
            : 'Sem conta, seus dados ficam salvos só neste navegador. Você pode criar uma conta grátis depois, em Ajustes, para salvar na nuvem.'}
        </p>
      </div>
    </main>
  )
}
