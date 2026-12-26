import { readFileSync } from 'node:fs'
import { LESSONS } from '../../src/data/lessons'
import { clipKey, lessonClips } from '../../src/lib/spoken'
import { expect, test } from './app'

const lesson = LESSONS.find((l) => l.id === 'garfo')!
const keys = lessonClips(lesson).map(clipKey)
// 0,1 s de silêncio (WAV): o navegador reconhece pelo conteúdo
const silence = Buffer.concat([Buffer.from('UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAAA=', 'base64'), Buffer.alloc(800, 128)])

test('narração: aparece só quando há áudio, lê o trecho da tela e para ao desligar', async ({ page, open }) => {
  const heard: string[] = []
  await page.route('**/narracao/lista.json', (r) => r.fulfill({ json: keys }))
  await page.route('**/narracao/*.mp3', (r) => {
    heard.push(r.request().url().split('/').pop()!.slice(0, -4))
    return r.fulfill({ body: silence, contentType: 'audio/mpeg' })
  })
  await open('/aulas/garfo')
  await page.getByRole('button', { name: 'Narração' }).click()
  await expect(page.getByRole('button', { name: 'Narração' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Começar a aula' }).click()
  await expect.poll(() => heard).toEqual([keys[0]])
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await expect.poll(() => heard).toEqual(keys.slice(0, 2))
  await page.getByRole('button', { name: 'Ver o primeiro lance' }).click()
  await expect.poll(() => heard).toEqual(keys.slice(0, 3))
  await page.getByRole('button', { name: 'Narração' }).click()
  await page.getByRole('button', { name: 'Próximo lance' }).click()
  await expect(page.locator('.move-note')).toBeVisible()
  await page.waitForTimeout(300)
  expect(heard).toEqual(keys.slice(0, 3))
})

test('sem áudio publicado, a aula não mostra o botão de narração', async ({ page, open }) => {
  test.skip((JSON.parse(readFileSync('public/narracao/lista.json', 'utf8')) as string[]).length > 0, 'já existe narração publicada')
  const list = page.waitForResponse('**/narracao/lista.json')
  await open('/aulas/garfo')
  await list
  await expect(page.getByRole('button', { name: 'Começar a aula' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Narração' })).toHaveCount(0)
})
