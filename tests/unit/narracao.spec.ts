// Roteiro falado das aulas: nenhuma notação sobra no texto e cada trecho tem um arquivo próprio.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { LESSONS } from '../../src/data/lessons'
import { clipKey, lessonClips, spoken } from '../../src/lib/spoken'

const cases: [string, string][] = [
  ['...Bxf6+ ganha', 'Bispo captura efe seis, xeque ganha'],
  ['1.Nxe5 Nxe5 2.Nxe5: um peão', 'Cavalo captura E cinco, cavalo captura E cinco, cavalo captura E cinco: um peão'],
  ['Qxf7#. Fim', 'Dama captura efe sete, xeque-mate. Fim'],
  ['Se gxf6, vem e8=Q+', 'Se peão de gê captura efe seis, vem E oito e vira dama, xeque'],
  ['**O-O-O** ou O-O', 'Roque grande ou roque pequeno'],
  ['se axb6, c6!! O rei', 'Se peão de á captura bê seis, cê seis. O rei'],
  ['dama 9. O rei', 'Dama 9. O rei'],
  ['Mate em 1. O bispo', 'Mate em 1. O bispo'],
  ['f6/f3 e d2–f1', 'Efe seis ou efe três e dê dois, efe um'],
  ['a 8ª fileira, a coluna e, as colunas a e h', 'A oitava fileira, a coluna E, as colunas á e agá'],
  ['quem defende h7? O rei', 'Quem defende agá sete? O rei'],
  ['Rei + torre = mate', 'Rei mais torre: mate'],
  ['Rad1 e Nbd7', 'Torre de á dê um e cavalo de bê dê sete'],
]
for (const [from, to] of cases) test(`"${from}" em voz alta`, () => expect(spoken(from)).toBe(to))

test('nenhuma aula deixa notação, símbolo ou trecho vazio no roteiro', () => {
  const bad: string[] = []
  const keys = new Map<string, string>()
  for (const l of LESSONS)
    for (const c of lessonClips(l)) {
      if (c.length < 10 || /(?<![\wà-ú])[KQRBN]?[a-h]?x?[a-h][1-8](?!\w)|[+#=*/→–—ª]|O-O|\.\.\.|\?\?|!!|\s,|\.\s*\./.test(c)) bad.push(`${l.id}: ${c}`)
      if ((keys.get(clipKey(c)) ?? c) !== c) bad.push('chave repetida: ' + c)
      keys.set(clipKey(c), c)
    }
  expect(bad).toEqual([])
})

test('a lista de áudios publicada bate com os arquivos e com o texto atual', () => {
  const list = JSON.parse(readFileSync('public/narracao/lista.json', 'utf8')) as string[]
  const valid = new Set(LESSONS.flatMap(lessonClips).map(clipKey))
  expect(list.filter((k) => !valid.has(k) || !existsSync(`public/narracao/${k}.mp3`))).toEqual([])
  expect(readdirSync('public/narracao').filter((f) => f.endsWith('.mp3')).length).toBe(list.length)
})
