import { useRef, useState, type ChangeEvent } from 'react'
import { exportData, importData, resetAll, update, useStore, type Platform } from '../lib/store'

export default function Settings() {
  const profile = useStore((s) => s.profile)!
  const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  function set<K extends keyof typeof profile>(k: K, v: (typeof profile)[K]) {
    update((d) => {
      if (d.profile) d.profile[k] = v
    })
  }

  function download() {
    const blob = new Blob([exportData()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `treinador-xadrez-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    f.text()
      .then((t) => {
        importData(t)
        setMsg('Backup restaurado com sucesso.')
      })
      .catch(() => setMsg('Arquivo inválido.'))
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Ajustes</h1>
        </div>
      </header>
      <section className="card">
        <h2>Perfil</h2>
        <label className="field">
          <span>Nome</span>
          <input value={profile.name} onChange={(e) => set('name', e.target.value)} />
        </label>
        <div className="field">
          <span>Plataforma principal</span>
          <div className="seg">
            {(
              [
                ['chesscom', 'Chess.com'],
                ['lichess', 'Lichess'],
                ['outro', 'Outro'],
              ] as [Platform, string][]
            ).map(([v, l]) => (
              <button key={v} className={'seg-btn' + (profile.platform === v ? ' on' : '')} onClick={() => set('platform', v)}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Usuário no Chess.com</span>
          <input value={profile.chesscomUser ?? ''} onChange={(e) => set('chesscomUser', e.target.value)} autoCapitalize="off" />
        </label>
        <label className="field">
          <span>Usuário no Lichess</span>
          <input value={profile.lichessUser ?? ''} onChange={(e) => set('lichessUser', e.target.value)} autoCapitalize="off" />
        </label>
        <div className="field">
          <span>Tempo de treino por dia</span>
          <div className="seg">
            {[20, 40, 60].map((m) => (
              <button key={m} className={'seg-btn' + (profile.dailyMinutes === m ? ' on' : '')} onClick={() => set('dailyMinutes', m)}>
                {m === 60 ? '1 hora+' : `${m} min`}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Meta de rating</span>
          <input type="number" value={profile.goal} onChange={(e) => set('goal', Math.max(500, Math.min(3000, Number(e.target.value) || 1500)))} />
        </label>
      </section>

      <section className="card">
        <h2>Seus dados</h2>
        <p className="muted">Tudo fica salvo neste navegador. Faça backup para não perder o progresso (ou para levar para outro aparelho).</p>
        <div className="actions">
          <button className="btn primary" onClick={download}>
            ⬇ Exportar backup
          </button>
          <button className="btn ghost" onClick={() => fileRef.current?.click()}>
            ⬆ Importar backup
          </button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={onFile} />
          <button
            className="btn danger"
            onClick={() => {
              if (confirm('Apagar todo o progresso? Isso não pode ser desfeito.')) resetAll()
            }}
          >
            Apagar tudo
          </button>
        </div>
        {msg && <p className="success-msg">{msg}</p>}
      </section>

      <section className="card">
        <h2>Créditos</h2>
        <p className="small muted">
          Puzzles: banco aberto do Lichess (CC0). Motor: Stockfish 19 (GPLv3) via stockfish.js. Tabuleiro: react-chessboard. Regras: chess.js.
        </p>
      </section>
    </div>
  )
}
