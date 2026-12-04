import { Icon } from './Icon'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { changePassword, finishRecovery, setNotice, signOutAndClear, syncNow, useSync } from '../lib/sync'

function ago(ts: number | null, now: number) {
  if (!ts) return ''
  const s = Math.max(0, Math.round((now - ts) / 1000))
  if (s < 10) return 'agora mesmo'
  if (s < 60) return `há ${s} s`
  const m = Math.round(s / 60)
  if (m < 60) return `há ${m} min`
  return `às ${new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

/** Resumo da conta na tela de Ajustes (a conta em si fica na tela /conta). */
export function AccountSummary() {
  const sync = useSync()
  return (
    <section className="card account-summary">
      <div className="acc-sum-row">
        <span className={'acc-avatar' + (sync.userId ? ' on' : '')} aria-hidden>
          {sync.userId && sync.email ? sync.email[0].toUpperCase() : <Icon name="nuvem" size={22} />}
        </span>
        <div className="acc-sum-text">
          <h2>Conta e nuvem</h2>
          {!sync.ready ? (
            <span className="muted small">Carregando…</span>
          ) : sync.userId ? (
            <span className="small">
              Conectado como <strong>{sync.email}</strong>
            </span>
          ) : (
            <span className="muted small">Sem conta, o progresso fica só neste aparelho.</span>
          )}
        </div>
      </div>
      <Link className={'btn ' + (sync.userId ? 'ghost' : 'primary')} to="/conta">
        {sync.userId ? 'Gerenciar conta' : 'Entrar ou criar conta'}
      </Link>
    </section>
  )
}

/** Conta conectada: status da sincronização, trocar senha e sair. */
export function AccountManage() {
  const sync = useSync()
  const [now, setNow] = useState(() => Date.now())
  const [pwOpen, setPwOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(t)
  }, [])

  async function logout() {
    setBusy(true)
    try {
      const ok = await syncNow()
      if (!ok && !confirm('Não foi possível salvar as últimas mudanças na nuvem. Sair mesmo assim? O que não foi sincronizado será perdido.')) return
      await signOutAndClear()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="card account-hero">
        <span className="acc-avatar big on" aria-hidden>
          {sync.email ? sync.email[0].toUpperCase() : '?'}
        </span>
        <div className="acc-hero-text">
          <span className="muted small">Conectado como</span>
          <strong className="acc-email">{sync.email}</strong>
          <span className={'sync-line ' + sync.status}>
            {sync.status === 'syncing'
              ? 'Sincronizando…'
              : sync.status === 'error'
                ? `Não foi possível sincronizar: ${sync.error ?? ''}`
                : sync.lastSync
                  ? `Progresso salvo na nuvem ${ago(sync.lastSync, now)}`
                  : 'Sincronização ativa'}
          </span>
        </div>
      </section>
      <section className="card">
        <h2>Usar em outro aparelho</h2>
        <p className="muted">
          No celular ou no computador, abra o treinador e toque em <strong>Entrar na minha conta</strong> com este mesmo e-mail. Tudo o que você
          treinar fica salvo sozinho.
        </p>
        <div className="actions">
          <button className="btn primary" disabled={sync.status === 'syncing'} onClick={() => void syncNow()}>
            Sincronizar agora
          </button>
          <button className="btn ghost" onClick={() => setPwOpen(!pwOpen)} aria-expanded={pwOpen}>
            Trocar senha
          </button>
        </div>
        {pwOpen && <NewPasswordForm onDone={() => setPwOpen(false)} />}
      </section>
      <section className="card">
        <h2>Sair da conta</h2>
        <p className="muted small">Ao sair, o progresso some deste aparelho, mas continua salvo na sua conta.</p>
        <div className="actions">
          <button className="btn danger" disabled={busy} onClick={() => void logout()}>
            {busy ? 'Saindo…' : 'Sair'}
          </button>
        </div>
      </section>
    </>
  )
}

function NewPasswordForm({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pw.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.')
    setBusy(true)
    const err = await changePassword(pw)
    setBusy(false)
    if (err) return setError(err)
    setNotice('Senha alterada!')
    onDone()
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="field">
        <span>Nova senha (mínimo 6 caracteres)</span>
        <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
      </label>
      {error && <p className="form-error">{error}</p>}
      <div className="actions">
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar nova senha'}
        </button>
      </div>
    </form>
  )
}

/** Avisos globais: mensagem rápida e o pedido de nova senha (link de recuperação). */
export function AccountOverlays() {
  const sync = useSync()

  useEffect(() => {
    if (!sync.notice) return
    const t = setTimeout(() => setNotice(null), 7000)
    return () => clearTimeout(t)
  }, [sync.notice])

  return (
    <>
      {sync.notice && (
        <div className="toast" role="status">
          <span>{sync.notice}</span>
          <button className="link-btn" onClick={() => setNotice(null)} aria-label="Fechar aviso">
            ✕
          </button>
        </div>
      )}
      {sync.recovery && sync.userId && (
        <div className="modal-backdrop">
          <div className="modal card">
            <h2>Crie uma nova senha</h2>
            <p className="muted small">Conta: {sync.email}</p>
            <NewPasswordForm onDone={finishRecovery} />
            <button className="link-btn" onClick={finishRecovery}>
              Agora não
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/** Indicador pequeno de sincronização (barra lateral). */
export function SyncBadge() {
  const sync = useSync()
  if (!sync.ready) return null
  if (!sync.userId)
    return (
      <span className="sync-badge off">
        <Icon name="nuvem" size={16} /> Entrar / criar conta
      </span>
    )
  const label = sync.status === 'syncing' ? 'Sincronizando…' : sync.status === 'error' ? 'Erro ao sincronizar' : 'Salvo na nuvem'
  return (
    <span className={'sync-badge ' + sync.status}>
      <Icon name="nuvem" size={16} /> {label}
    </span>
  )
}
