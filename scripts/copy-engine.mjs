// Copia o Stockfish (WASM, versão "lite single-threaded") para public/engine.
// Roda automaticamente antes de `npm run dev` e `npm run build`.
import { copyFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'node_modules', 'stockfish', 'bin')
const dest = join(root, 'public', 'engine')
mkdirSync(dest, { recursive: true })
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  const from = join(src, f)
  if (!existsSync(from)) {
    console.error(`Arquivo do motor não encontrado: ${from}. Rode "npm install".`)
    process.exit(1)
  }
  copyFileSync(from, join(dest, f))
}
copyFileSync(join(root, 'node_modules', 'stockfish', 'Copying.txt'), join(dest, 'COPYING-stockfish.txt'))
console.log('Stockfish copiado para public/engine')
