// Conta e sincronização entre aparelhos, com uma nuvem simulada (nuvem.ts).
import type { Page } from '@playwright/test'
import { normalize, type State } from '../../src/lib/store'
import { expect, go, readState, savedState, STORE_KEY, test } from './app'
import { FakeCloud } from './nuvem'

const EMAIL = 'teste@exemplo.com'
const PASS = 'segredo123'
const full = (extra: Partial<State> = {}) => normalize(savedState(extra))

async function login(page: Page, password: string) {
  await page.getByPlaceholder('voce@exemplo.com').fill(EMAIL)
  await page.locator('input[autocomplete=current-password]').fill(password)
  await page.locator('form.auth-form button[type=submit]').click()
}

test('começa sem conta, cria a conta e o progresso sobe sozinho', async ({ page, context }) => {
  const cloud = new FakeCloud()
  await cloud.connect(context)
  await page.goto('./')
  await page.getByPlaceholder('Seu nome').fill('Edu')
  await page.locator('input[type=number]').fill('900')
  await page.getByRole('button', { name: 'Começar o treino' }).click()
  await expect(page.getByText('Salve seu progresso na nuvem')).toBeVisible()
  await page.getByRole('link', { name: 'Criar conta / entrar' }).click()
  await page.getByRole('button', { name: 'Criar conta', exact: true }).first().click()
  await page.getByPlaceholder('voce@exemplo.com').fill(EMAIL)
  const pass = page.locator('input[autocomplete=new-password]')
  const submit = page.locator('form.auth-form button[type=submit]')
  await pass.fill('123')
  await submit.click()
  await expect(page.getByText('pelo menos 6 caracteres')).toBeVisible()
  expect(cloud.log).toEqual([]) // senha curta nem sai do aparelho
  await pass.fill(PASS)
  await submit.click()
  await expect(page.getByText('Conectado como')).toBeVisible()
  await expect(page.getByText(/Progresso salvo na nuvem/)).toBeVisible()
  const id = cloud.users[EMAIL].id
  expect(cloud.progress[id].profile?.name).toBe('Edu')

  // uma mudança no aparelho sobe sem apertar nada
  await go(page, '/config')
  await page.getByLabel(/Meta/).fill('1600')
  await expect.poll(() => cloud.progress[id].profile?.goal).toBe(1600)
})

test('entra em outro aparelho: senha errada avisa, a certa traz o progresso, e sair limpa só o aparelho', async ({ page, context }) => {
  const cloud = new FakeCloud()
  const { id } = cloud.addUser(EMAIL, PASS, full({ aulas: { garfo: { done: true, best: 5, total: 5, date: '2026-12-01' } } }))
  await cloud.connect(context)
  await page.goto('./')
  await page.getByRole('button', { name: 'Entrar na minha conta' }).click()
  await login(page, 'errada')
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible()
  await login(page, PASS)
  await expect(page.getByText('Olá, Teste!')).toBeVisible()
  expect((await readState(page)).aulas.garfo.done).toBe(true)

  await go(page, '/conta')
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('heading', { name: 'Seu treinador de xadrez' })).toBeVisible()
  expect((await readState(page)).profile).toBeNull()
  expect(cloud.progress[id].aulas.garfo.done).toBe(true)
})

test('dois aparelhos: ao voltar para o app, junta o treino feito no outro', async ({ page, context }) => {
  const cloud = new FakeCloud()
  const { id } = cloud.addUser(EMAIL, PASS, full())
  await cloud.connect(context)
  await page.goto('./')
  await page.getByRole('button', { name: 'Entrar na minha conta' }).click()
  await login(page, PASS)
  await expect(page.getByText('Olá, Teste!')).toBeVisible()
  // este aparelho termina um final; o outro, uma aula
  cloud.progress[id] = { ...cloud.progress[id], updatedAt: Date.now() + 5000, aulas: { garfo: { done: true, best: 5, total: 5, date: '2026-12-01' } } }
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(async () => (await readState(page)).aulas.garfo?.done).toBe(true)
  expect((await readState(page)).profile?.name).toBe('Teste')
})

test('link do e-mail para trocar a senha', async ({ page, context }) => {
  const cloud = new FakeCloud()
  const { id } = cloud.addUser(EMAIL, PASS, full())
  await cloud.connect(context)
  const exp = Math.floor(Date.now() / 1000) + 3600
  await page.goto(`./#access_token=${cloud.token(id)}&expires_at=${exp}&expires_in=3600&refresh_token=ref-${id}&token_type=bearer&type=recovery`)
  await expect(page.getByText('Crie uma nova senha')).toBeVisible()
  expect(page.url()).not.toContain('access_token') // o acesso não fica na barra de endereço
  await page.locator('.modal input[type=password]').fill('novasenha1')
  await page.locator('.modal').getByRole('button', { name: 'Salvar nova senha' }).click()
  await expect(page.getByText('Senha alterada!')).toBeVisible()
  expect(cloud.users[EMAIL].password).toBe('novasenha1')
})

test('link vencido avisa', async ({ page, context }) => {
  await new FakeCloud().connect(context)
  await page.goto('./#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')
  await expect(page.getByText('O link expirou ou já foi usado')).toBeVisible()
})

test('sem a função do servidor, o cadastro pede para confirmar o e-mail e reconhece conta existente', async ({ page, context }) => {
  const cloud = new FakeCloud()
  cloud.addUser(EMAIL, PASS)
  cloud.signupFunction = cloud.autoConfirm = false
  await cloud.connect(context)
  await page.goto('./')
  await page.getByRole('button', { name: 'Entrar na minha conta' }).click()
  await page.getByRole('button', { name: 'Criar conta', exact: true }).first().click()
  const submit = page.locator('form.auth-form button[type=submit]')
  await page.getByPlaceholder('voce@exemplo.com').fill('outra@exemplo.com')
  await page.locator('input[autocomplete=new-password]').fill(PASS)
  await submit.click()
  await expect(page.getByText(/Enviamos um link de confirmação/)).toBeVisible()
  await page.getByPlaceholder('voce@exemplo.com').fill(EMAIL)
  await submit.click()
  await expect(page.getByText(/Já existe uma conta com esse e-mail/)).toBeVisible()
})

test('"Apagar tudo" avisa e também zera a nuvem', async ({ page, context }) => {
  const cloud = new FakeCloud()
  const { id } = cloud.addUser(EMAIL, PASS, full())
  await cloud.connect(context)
  await page.goto('./')
  await page.getByRole('button', { name: 'Entrar na minha conta' }).click()
  await login(page, PASS)
  await expect(page.getByText('Olá, Teste!')).toBeVisible()
  await go(page, '/config')
  let asked = ''
  page.once('dialog', (d) => {
    asked = d.message()
    void d.accept()
  })
  await page.getByRole('button', { name: 'Apagar tudo' }).click()
  await expect.poll(() => cloud.progress[id].profile).toBeNull()
  expect(asked).toContain('da sua conta na nuvem')
  expect(cloud.progress[id].resetAt).toBeGreaterThan(0)
  expect(await page.evaluate((k) => !!localStorage.getItem(k), STORE_KEY)).toBe(true)
})
