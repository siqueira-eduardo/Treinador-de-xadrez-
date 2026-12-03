import { useState } from 'react'
import { todayKey } from '../lib/chess'
import { update, type Platform } from '../lib/store'
import { initialPuzzleRating } from '../lib/puzzles'

export default function Onboarding() {
  const [name, setName] = useState('')
  const [rating, setRating] = useState('800')
  const [platform, setPlatform] = useState<Platform>('chesscom')
  const [minutes, setMinutes] = useState(40)
  const [user, setUser] = useState('')

  const r = Number(rating)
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
    <div className="onboarding">
      <div className="onb-card">
        <div className="onb-hero">
          <span className="onb-icon">♞</span>
          <h1>Seu treinador de xadrez</h1>
          <p>
            Meta: <strong>1500 de rating</strong>. Vamos montar um plano diário com táticas, partidas contra o computador, análise dos seus
            erros, aberturas e finais.
          </p>
        </div>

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
        <p className="muted small">Seus dados ficam salvos só neste navegador. Você pode exportar um backup em Ajustes.</p>
      </div>
    </div>
  )
}
