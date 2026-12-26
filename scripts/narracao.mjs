// Roteiro da narração. Uso:
//   node --experimental-strip-types scripts/narracao.mjs            mostra o que falta gravar
//   node --experimental-strip-types scripts/narracao.mjs roteiro.json   salva [{ key, aula, texto }] só do que falta
//   node --experimental-strip-types scripts/narracao.mjs --lista    atualiza public/narracao/lista.json
// Cada trecho vira public/narracao/<key>.mp3 (mono, 48 kbps basta).
import { readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx)
    } catch (e) {
      if (spec.startsWith('.')) return next(spec + '.ts', ctx)
      throw e
    }
  },
})
const { LESSONS } = await import('../src/data/lessons.ts')
const { clipKey, lessonClips } = await import('../src/lib/spoken.ts')
const dir = new URL('../public/narracao/', import.meta.url)
const all = new Map(LESSONS.flatMap((l) => lessonClips(l).map((texto) => [clipKey(texto), { key: clipKey(texto), aula: l.title, texto }])))
const have = new Set(readdirSync(dir).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)))
const arg = process.argv[2]
if (arg === '--lista') {
  for (const k of have) if (!all.has(k)) unlinkSync(new URL(k + '.mp3', dir)) // texto mudou: áudio sem uso
  const keys = [...all.keys()].filter((k) => have.has(k))
  writeFileSync(new URL('lista.json', dir), JSON.stringify(keys) + '\n')
  console.log(`${keys.length} de ${all.size} trechos com áudio`)
} else {
  const missing = [...all.values()].filter((c) => !have.has(c.key))
  const chars = missing.reduce((a, c) => a + c.texto.length, 0)
  console.log(`faltam ${missing.length} de ${all.size} trechos, ${chars} caracteres, cerca de ${Math.round(chars / 15 / 60)} minutos de áudio`)
  if (arg) writeFileSync(arg, JSON.stringify(missing, null, 1))
}
