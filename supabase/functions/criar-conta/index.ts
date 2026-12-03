// Cadastro de conta sem precisar confirmar e-mail.
// Cria o usuário já confirmado (com a chave de serviço, que só existe aqui no servidor);
// depois o app entra normalmente com e-mail e senha.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)

  let body: { email?: unknown; password?: unknown }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Requisição inválida.' }, 400)
  }
  const email = String(body?.email ?? '').trim().toLowerCase()
  const password = String(body?.password ?? '')
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'E-mail inválido.' }, 400)
  if (password.length < 6 || password.length > 72) return json({ error: 'A senha precisa ter entre 6 e 72 caracteres.' }, 400)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) {
    const msg = error.message.toLowerCase()
    if (msg.includes('already') || (error as { code?: string }).code === 'email_exists') {
      return json({ error: 'Já existe uma conta com esse e-mail. Use "Entrar".', code: 'exists' }, 409)
    }
    if (msg.includes('password')) return json({ error: 'Senha fraca: use pelo menos 6 caracteres.' }, 400)
    console.error('createUser falhou:', error.message)
    return json({ error: 'Não foi possível criar a conta agora. Tente de novo.' }, 500)
  }
  return json({ ok: true })
})
