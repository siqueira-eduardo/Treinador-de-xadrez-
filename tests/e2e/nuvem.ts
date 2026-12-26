// Nuvem de mentira: responde como o Supabase (login, cadastro e a tabela progress com RLS), sem internet.
import type { BrowserContext, Request } from '@playwright/test'
import type { State } from '../../src/lib/store'

type User = { id: string; email: string; password: string; confirmed: boolean }

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
const inOneHour = () => Math.floor(Date.now() / 1000) + 3600

export class FakeCloud {
  users: Record<string, User> = {}
  progress: Record<string, State> = {}
  log: string[] = []
  /** a função do servidor que cria a conta sem precisar confirmar o e-mail */
  signupFunction = true
  autoConfirm = true

  addUser(email: string, password: string, data?: State): User {
    const u = { id: `u${Object.keys(this.users).length + 1}`, email, password, confirmed: true }
    this.users[email] = u
    if (data) this.progress[u.id] = data
    return u
  }

  token(id: string) {
    return [b64({ alg: 'HS256', typ: 'JWT' }), b64({ sub: id, role: 'authenticated', exp: inOneHour() }), 'sig'].join('.')
  }

  private userJson(u: User) {
    const at = '2026-12-03T00:00:00Z'
    return {
      id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.confirmed ? at : null,
      app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {},
      identities: [{ id: u.id, user_id: u.id, provider: 'email', identity_data: { sub: u.id, email: u.email } }],
      created_at: at, updated_at: at,
    }
  }

  private session(u: User) {
    return { access_token: this.token(u.id), refresh_token: 'ref-' + u.id, token_type: 'bearer', expires_in: 3600, expires_at: inOneHour(), user: this.userJson(u) }
  }

  private who(req: Request): User | undefined {
    const m = (req.headers()['authorization'] ?? '').match(/Bearer [^.]+\.([^.]+)\./)
    if (!m) return undefined
    try {
      const { sub } = JSON.parse(Buffer.from(m[1], 'base64url').toString()) as { sub: string }
      return Object.values(this.users).find((u) => u.id === sub)
    } catch {
      return undefined
    }
  }

  private answer(req: Request): [number, unknown?] {
    const url = new URL(req.url())
    const method = req.method()
    const body = req.postData() ? JSON.parse(req.postData()!) : null
    this.log.push(`${method} ${url.pathname}`)
    switch (url.pathname) {
      case '/functions/v1/criar-conta':
        if (!this.signupFunction) return [404, { message: 'Function not found' }]
        if (this.users[body.email]) return [409, { error: 'Já existe uma conta com esse e-mail. Use "Entrar".', code: 'exists' }]
        this.addUser(body.email, body.password)
        return [200, { ok: true }]
      case '/auth/v1/signup': {
        const old = this.users[body.email]
        if (old) return [200, { ...this.userJson(old), identities: [] }]
        const u = this.addUser(body.email, body.password)
        u.confirmed = this.autoConfirm
        return [200, u.confirmed ? this.session(u) : this.userJson(u)]
      }
      case '/auth/v1/token': {
        if (url.searchParams.get('grant_type') !== 'password') {
          const u = Object.values(this.users).find((x) => 'ref-' + x.id === body.refresh_token)
          return u ? [200, this.session(u)] : [400, { msg: 'Invalid Refresh Token' }]
        }
        const u = this.users[body.email]
        if (!u || u.password !== body.password) return [400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }]
        if (!u.confirmed) return [400, { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' }]
        return [200, this.session(u)]
      }
      case '/auth/v1/user': {
        const u = this.who(req)
        if (!u) return [401, { msg: 'invalid JWT' }]
        if (method === 'PUT') u.password = body.password
        return [200, this.userJson(u)]
      }
      case '/auth/v1/logout':
        return [204]
      case '/auth/v1/recover':
        return [200, {}]
      case '/rest/v1/progress': {
        const u = this.who(req)
        if (!u) return [401, { message: 'no auth' }]
        if (method === 'GET') {
          const want = (url.searchParams.get('user_id') ?? '').replace('eq.', '')
          return [200, want === u.id && this.progress[u.id] ? [{ data: this.progress[u.id] }] : []]
        }
        for (const r of Array.isArray(body) ? body : [body]) {
          if (r.user_id !== u.id) return [403, { message: 'new row violates row-level security policy' }]
          this.progress[u.id] = r.data
        }
        return [201]
      }
    }
    return [404, { message: 'não simulado: ' + url.pathname }]
  }

  async connect(context: BrowserContext) {
    await context.route(/supabase\.co/, async (route) => {
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors })
      const [status, json] = this.answer(route.request())
      return route.fulfill({ status, headers: cors, contentType: 'application/json', body: json === undefined ? '' : JSON.stringify(json) })
    })
  }
}
