// Conta (login) e sincronização do progresso com a nuvem (Supabase).
// Sem login o app funciona igual, salvando só neste aparelho.
import { useSyncExternalStore } from 'react'
import { SUPABASE_KEY, SUPABASE_URL, appUrl, authRedirect, supabase, translateAuthError } from './supabase'
import { mergeStates } from './merge'
import { getState, normalize, replaceState, resetAll, subscribe as subscribeStore, type State } from './store'

export type SyncInfo = {
  /** a sessão salva já foi verificada */
  ready: boolean
  userId: string | null
  email: string | null
  status: 'idle' | 'syncing' | 'ok' | 'error'
  lastSync: number | null
  error: string | null
  /** chegou por um link de "esqueci minha senha": pedir a nova senha */
  recovery: boolean
  /** aviso rápido para mostrar na tela */
  notice: string | null
}

let info: SyncInfo = {
  ready: false,
  userId: null,
  email: null,
  status: 'idle',
  lastSync: null,
  error: null,
  recovery: false,
  notice: null,
}
const listeners = new Set<() => void>()

function set(patch: Partial<SyncInfo>) {
  info = { ...info, ...patch }
  listeners.forEach((l) => l())
}

export function getSyncInfo() {
  return info
}

export function useSync(): SyncInfo {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => info,
  )
}

export function setNotice(notice: string | null) {
  set({ notice })
}

export function finishRecovery() {
  set({ recovery: false })
}

// ---------- sincronização ----------

let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> | null = null
let again = false
let applyingRemote = false

function schedule(ms: number) {
  if (!info.userId) return
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), ms)
}

/** Busca o progresso da nuvem, junta com o deste aparelho e envia o resultado. */
export async function syncNow(): Promise<boolean> {
  if (!info.userId) return false
  clearTimeout(timer)
  if (running) {
    again = true
    await running
    return info.status === 'ok'
  }
  running = (async () => {
    do {
      again = false
      await syncOnce()
    } while (again && info.userId)
  })()
  try {
    await running
  } finally {
    running = null
  }
  return info.status === 'ok'
}

async function syncOnce() {
  const uid = info.userId
  if (!uid) return
  set({ status: 'syncing', error: null })
  try {
    const { data, error } = await supabase.from('progress').select('data').eq('user_id', uid).maybeSingle()
    if (error) throw error
    if (info.userId !== uid) return
    const local = getState()
    const remote = data?.data ? normalize(data.data as State) : null
    const merged = remote ? mergeStates(local, remote) : local
    const mergedJson = JSON.stringify(merged)
    if (mergedJson !== JSON.stringify(local)) {
      applyingRemote = true
      try {
        replaceState(merged)
      } finally {
        applyingRemote = false
      }
    }
    const nothingToSave = !remote && merged.updatedAt === 0
    if (!nothingToSave && (!remote || mergedJson !== JSON.stringify(remote))) {
      const { error: upErr } = await supabase.from('progress').upsert({ user_id: uid, data: merged, updated_at: new Date().toISOString() })
      if (upErr) throw upErr
    }
    set({ status: 'ok', lastSync: Date.now() })
  } catch (e) {
    set({ status: 'error', error: translateAuthError(errMsg(e)) })
  }
}

function errMsg(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return String(e)
}

// ---------- conta ----------

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  return error ? translateAuthError(error.message) : null
}

export async function signUp(email: string, password: string): Promise<{ error?: string; needsConfirm?: boolean }> {
  // 1º caminho: função do servidor que cria a conta já confirmada (sem esperar e-mail)
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/criar-conta`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
      body: JSON.stringify({ email: email.trim(), password }),
    })
    if (res.status !== 404) {
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) return { error: body.error ?? 'Não foi possível criar a conta agora. Tente de novo.' }
      const err = await signIn(email, password)
      return err ? { error: err } : { needsConfirm: false }
    }
  } catch {
    // sem a função: segue para o cadastro padrão (com e-mail de confirmação)
  }
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: appUrl() } })
  if (error) return { error: translateAuthError(error.message) }
  // e-mail já cadastrado (o Supabase responde sem identidades para não revelar contas)
  if (data.user && data.user.identities && data.user.identities.length === 0) return { error: 'Já existe uma conta com esse e-mail. Use "Entrar".' }
  return { needsConfirm: !data.session }
}

export async function sendPasswordReset(email: string): Promise<string | null> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl() })
  return error ? translateAuthError(error.message) : null
}

export async function changePassword(password: string): Promise<string | null> {
  const { error } = await supabase.auth.updateUser({ password })
  return error ? translateAuthError(error.message) : null
}

/** Sai da conta e limpa o progresso deste aparelho (ele continua salvo na nuvem). */
export async function signOutAndClear() {
  clearTimeout(timer)
  await supabase.auth.signOut({ scope: 'local' })
  set({ userId: null, email: null, status: 'idle', lastSync: null, error: null, recovery: false })
  resetAll(false)
}

// ---------- inicialização ----------

let started = false

export function initSync() {
  if (started || typeof window === 'undefined') return
  started = true

  supabase.auth.onAuthStateChange((event, session) => {
    const user = session?.user ?? null
    const changed = (user?.id ?? null) !== info.userId
    set({ userId: user?.id ?? null, email: user?.email ?? null, ...(event === 'INITIAL_SESSION' ? { ready: true } : {}) })
    if (event === 'PASSWORD_RECOVERY') set({ recovery: true })
    if (!user) {
      clearTimeout(timer)
      set({ status: 'idle', lastSync: null, error: null })
    } else if (changed || event === 'SIGNED_IN') {
      // fora do callback, para não travar o cliente de autenticação
      schedule(0)
    }
  })

  if (authRedirect?.kind === 'session') {
    const { accessToken, refreshToken, type } = authRedirect
    void supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken }).then(({ error }) => {
      if (error) set({ notice: translateAuthError(error.message) })
      else if (type === 'recovery') set({ recovery: true })
      else set({ notice: type === 'signup' ? 'E-mail confirmado! Você já está conectado.' : 'Você está conectado.' })
    })
  } else if (authRedirect?.kind === 'error') {
    set({ notice: authRedirect.message })
  }

  // cada mudança local é enviada alguns segundos depois
  subscribeStore(() => {
    if (!applyingRemote) schedule(2500)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') schedule(0)
    else if (info.userId) void syncNow()
  })
  window.addEventListener('online', () => schedule(0))
}
