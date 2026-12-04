// Tela própria de entrar / criar conta / recuperar senha.
import { useState, type FormEvent } from 'react'
import { Icon } from './Icon'
import { sendPasswordReset, setNotice, signIn, signUp } from '../lib/sync'

export type AuthMode = 'login' | 'signup' | 'reset'

const TITLE: Record<AuthMode, string> = {
  login: 'Entre na sua conta',
  signup: 'Crie sua conta grátis',
  reset: 'Recuperar a senha',
}
const SUBTITLE: Record<AuthMode, string> = {
  login: 'Entre para continuar de onde parou, em qualquer aparelho.',
  signup: 'Leva 10 segundos e seu progresso fica salvo para sempre.',
  reset: 'Digite seu e-mail e enviamos um link para criar uma nova senha.',
}

const PERKS: [string, string][] = [
  ['nuvem', 'Progresso salvo na nuvem: puzzles, partidas, aberturas, tudo'],
  ['aparelhos', 'Continue no celular e no computador com a mesma conta'],
  ['cadeado', 'Grátis, sem anúncios e sem e-mail de confirmação'],
]

export function AuthScreen({ initial = 'login', onBack, backLabel = 'Voltar' }: { initial?: AuthMode; onBack?: () => void; backLabel?: string }) {
  const [mode, setMode] = useState<AuthMode>(initial)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  function switchTo(m: AuthMode) {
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
    <div className="auth-screen">
      {onBack && (
        <button className="link-btn back" onClick={onBack}>
          ← {backLabel}
        </button>
      )}
      <div className="auth-card">
        <div className="auth-hero">
          <svg className="auth-mark" viewBox="0 0 24 24" aria-hidden>
            <rect x="2" y="2" width="20" height="20" rx="4" />
            <path d="M2 12h10v10H6a4 4 0 0 1-4-4zM12 2h6a4 4 0 0 1 4 4v6H12z" />
          </svg>
          <h1>{TITLE[mode]}</h1>
          <p className="muted">{SUBTITLE[mode]}</p>
        </div>

        {mode !== 'reset' && (
          <div className="auth-tabs" role="group" aria-label="Entrar ou criar conta">
            <button type="button" className={'auth-tab' + (mode === 'login' ? ' on' : '')} aria-pressed={mode === 'login'} onClick={() => switchTo('login')}>
              Entrar
            </button>
            <button type="button" className={'auth-tab' + (mode === 'signup' ? ' on' : '')} aria-pressed={mode === 'signup'} onClick={() => switchTo('signup')}>
              Criar conta
            </button>
          </div>
        )}

        <form className="auth-form" onSubmit={submit} noValidate>
          <label className="auth-field">
            <span>E-mail</span>
            <span className="auth-input">
              <Icon name="email" size={20} />
              <input
                type="email"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
              />
            </span>
          </label>
          {mode !== 'reset' && (
            <label className="auth-field">
              <span>
                Senha {mode === 'signup' && <em className="muted">(mínimo 6 caracteres)</em>}
              </span>
              <span className="auth-input">
                <Icon name="cadeado" size={20} />
                <input
                  type={show ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Crie uma senha' : 'Sua senha'}
                />
                <button type="button" className="auth-eye" onClick={() => setShow(!show)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>
                  <Icon name={show ? 'olho-off' : 'olho'} size={20} />
                </button>
              </span>
            </label>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {done && <p className="success-msg">{done}</p>}
          <button className="btn primary big auth-submit" type="submit" disabled={busy}>
            {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Enviar link'}
          </button>
          {mode === 'login' && (
            <button type="button" className="link-btn auth-forgot" onClick={() => switchTo('reset')}>
              Esqueci minha senha
            </button>
          )}
          {mode === 'reset' && (
            <button type="button" className="link-btn auth-forgot" onClick={() => switchTo('login')}>
              ← Voltar para entrar
            </button>
          )}
        </form>

        {mode === 'signup' && (
          <ul className="auth-perks">
            {PERKS.map(([icon, text]) => (
              <li key={text}>
                <Icon name={icon as 'nuvem'} size={20} />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        )}
        {mode === 'login' && (
          <p className="auth-switch muted">
            Ainda não tem conta?{' '}
            <button type="button" className="link-btn" onClick={() => switchTo('signup')}>
              Criar conta grátis
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
