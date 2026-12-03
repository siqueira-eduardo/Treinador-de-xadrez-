import { Icon } from './Icon'
import { useEffect, useState, type FormEvent } from 'react'
import { changePassword, finishRecovery, sendPasswordReset, setNotice, signIn, signOutAndClear, signUp, syncNow, useSync } from '../lib/sync'

type Mode = 'login' | 'signup' | 'reset'

/** Formulário de entrar / criar conta / recuperar senha. */
export function AuthForm({ initial = 'login' }: { initial?: Mode }) {
  const [mode, setMode] = useState<Mode>(initial)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  function switchTo(m: Mode) {
    setMode(m)
    setError('')
    setDone('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setDone('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Digite um e-mail válido.')
    if (mode !== 'reset' && password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.')
    setBusy(true)
    try {
      if (mode === 'login') {
        const err = await signIn(email, password)
        if (err) setError(err)
        else setNotice('Conectado! Seu progresso agora é salvo na nuvem.')
      } else if (mode === 'signup') {
        const r = await signUp(email, password)
        if (r.error) setError(r.error)
        else if (r.needsConfirm) setDone(`Conta criada! Enviamos um link de confirmação para ${email.trim()}. Abra o e-mail (veja também o spam) e toque no link para entrar.`)
        else setNotice('Conta criada! Seu progresso agora é salvo na nuvem.')
      } else {
        const err = await sendPasswordReset(email)
        if (err) setError(err)
        else setDone(`Se existir uma conta com ${email.trim()}, enviamos um link para criar uma nova senha.`)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      {mode !== 'reset' && (
        <div className="seg">
          <button type="button" className={'seg-btn' + (mode === 'login' ? ' on' : '')} onClick={() => switchTo('login')}>
            Entrar
          </button>
          <button type="button" className={'seg-btn' + (mode === 'signup' ? ' on' : '')} onClick={() => switchTo('signup')}>
            Criar conta
          </button>
        </div>
      )}
      {mode === 'reset' && <p className="muted small">Digite seu e-mail para receber um link de nova senha.</p>}
      <label className="field">
        <span>E-mail</span>
        <input type="email" autoComplete="email" inputMode="email" autoCapitalize="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" />
      </label>
      {mode !== 'reset' && (
        <label className="field">
          <span>Senha {mode === 'signup' && <em className="muted">(mínimo 6 caracteres)</em>}</span>
          <div className="pw-row">
            <input
              type={show ? 'text' : 'password'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" className="btn ghost pw-toggle" onClick={() => setShow(!show)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>
              {show ? 'Esconder' : 'Mostrar'}
            </button>
          </div>
        </label>
      )}
      {error && <p className="form-error">{error}</p>}
      {done && <p className="success-msg">{done}</p>}
      <div className="actions">
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Enviar link'}
        </button>
        {mode === 'login' && (
          <button type="button" className="link-btn" onClick={() => switchTo('reset')}>
            Esqueci minha senha
          </button>
        )}
        {mode === 'reset' && (
          <button type="button" className="link-btn" onClick={() => switchTo('login')}>
            ← Voltar para entrar
          </button>
        )}
      </div>
    </form>
  )
}

function ago(ts: number | null, now: number) {
  if (!ts) return ''
  const s = Math.max(0, Math.round((now - ts) / 1000))
  if (s < 10) return 'agora mesmo'
  if (s < 60) return `há ${s} s`
  const m = Math.round(s / 60)
  if (m < 60) return `há ${m} min`
  return `às ${new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

/** Cartão "Conta" da tela de Ajustes. */
export function AccountCard() {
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
    <section className="card account-card">
      <h2>Conta e nuvem</h2>
      {!sync.ready ? (
        <p className="muted">Carregando…</p>
      ) : sync.userId ? (
        <>
          <p>
            Conectado como <strong>{sync.email}</strong>
          </p>
          <p className={'sync-line ' + sync.status}>
            {sync.status === 'syncing'
              ? 'Sincronizando…'
              : sync.status === 'error'
                ? `Não foi possível sincronizar: ${sync.error ?? ''}`
                : sync.lastSync
                  ? `Progresso salvo na nuvem ${ago(sync.lastSync, now)}`
                  : 'Sincronização ativa'}
          </p>
          <p className="muted small">Entre com a mesma conta em outro aparelho (celular, computador) para continuar de onde parou.</p>
          <div className="actions">
            <button className="btn primary" disabled={sync.status === 'syncing'} onClick={() => void syncNow()}>
              Sincronizar agora
            </button>
            <button className="btn ghost" onClick={() => setPwOpen(!pwOpen)}>
              Trocar senha
            </button>
            <button className="btn danger" disabled={busy} onClick={() => void logout()}>
              {busy ? 'Saindo…' : 'Sair'}
            </button>
          </div>
          {pwOpen && <NewPasswordForm onDone={() => setPwOpen(false)} />}
        </>
      ) : (
        <>
          <p className="muted">
            Sem conta, o progresso fica só neste navegador. Crie uma conta grátis para salvar na nuvem e usar no celular e no computador.
          </p>
          <AuthForm />
        </>
      )}
    </section>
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
