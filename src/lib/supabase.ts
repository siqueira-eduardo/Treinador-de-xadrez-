// Cliente do Supabase (login e banco de dados na nuvem).
// A chave "publishable" é pública por natureza: o acesso aos dados é protegido
// pelas regras de segurança (RLS) da tabela `progress` — cada usuário só vê o próprio progresso.
import type { SupabaseClient } from '@supabase/supabase-js'

export const SUPABASE_URL = 'https://ejgrwkvqonbexoubuknv.supabase.co'
export const SUPABASE_KEY = 'sb_publishable_QkPub3OR2fv1PjmX8Rz5TA_1F9FmZDq'

let client: Promise<SupabaseClient> | null = null

/** O cliente é carregado à parte (≈ 200 KB), para a primeira tela abrir sem esperar por ele. */
export function getSupabase(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        flowType: 'implicit',
        // O app usa HashRouter (#/rota); a resposta dos links de e-mail (#access_token=...)
        // é lida à mão em `readAuthRedirect` para não confundir as rotas.
        detectSessionInUrl: false,
        persistSession: true,
        autoRefreshToken: true,
      },
    }),
  )
  // se falhar (sem rede), a próxima chamada tenta carregar de novo
  client.catch(() => {
    client = null
  })
  return client
}

export type AuthRedirect =
  | { kind: 'session'; accessToken: string; refreshToken: string; type: string }
  | { kind: 'error'; message: string }

/** Lê (e limpa da barra de endereço) o retorno de um link de confirmação/recuperação. */
function readAuthRedirect(): AuthRedirect | null {
  if (typeof window === 'undefined') return null
  const hash = window.location.hash
  const search = window.location.search
  const raw = /(access_token|error_description|error_code)=/.test(hash) ? hash.replace(/^#\/?/, '') : /error_description=/.test(search) ? search.slice(1) : ''
  if (!raw) return null
  const params = new URLSearchParams(raw)
  window.history.replaceState(null, '', window.location.pathname)
  const access = params.get('access_token')
  const refresh = params.get('refresh_token')
  if (access && refresh) return { kind: 'session', accessToken: access, refreshToken: refresh, type: params.get('type') ?? '' }
  return { kind: 'error', message: translateAuthError(params.get('error_description') ?? params.get('error_code') ?? 'Link inválido') }
}

export const authRedirect = readAuthRedirect()

export function translateAuthError(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos.'
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar (veja a caixa de entrada e o spam).'
  if (m.includes('user already registered') || m.includes('already been registered')) return 'Já existe uma conta com esse e-mail. Use "Entrar".'
  if (m.includes('password should be at least') || m.includes('weak')) return 'Senha fraca: use pelo menos 6 caracteres.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.'
  if (m.includes('expired') || (m.includes('invalid') && m.includes('link'))) return 'O link expirou ou já foi usado. Peça um novo.'
  if (m.includes('unable to validate email') || m.includes('invalid format')) return 'E-mail inválido.'
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'Cadastro desativado no momento.'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Sem conexão com o servidor. Verifique sua internet.'
  if (m.includes('same password') || m.includes('different from the old')) return 'A nova senha precisa ser diferente da atual.'
  return msg
}

/** Endereço para onde os links de e-mail devem voltar (a própria página do app). */
export function appUrl(): string {
  return window.location.origin + window.location.pathname
}
