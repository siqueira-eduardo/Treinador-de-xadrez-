// Roteiro falado das aulas: transforma o texto da tela em algo que uma voz consegue ler
// ("...Bxf6+" vira "bispo captura efe seis, xeque") e dá a cada trecho uma chave única.
import { Chess } from './chess'
import type { Lesson, LessonStep } from '../data/lessons'

const PIECE: Record<string, string> = { K: 'rei', Q: 'dama', R: 'torre', B: 'bispo', N: 'cavalo' }
// a letra E fica maiúscula para a voz não confundir com o verbo ("é um alvo")
const FILE: Record<string, string> = { a: 'á', b: 'bê', c: 'cê', d: 'dê', e: 'E', f: 'efe', g: 'gê', h: 'agá' }
const RANK = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito']
const say = (s: string) => (s.length === 2 ? `${FILE[s[0]]} ${RANK[Number(s[1])]}` : (FILE[s] ?? RANK[Number(s)]))
const END: Record<string, string> = { '+': ', xeque', '#': ', xeque-mate', '': '' }
const ORDINAL = ['', 'primeira', 'segunda', 'terceira', 'quarta', 'quinta', 'sexta', 'sétima', 'oitava']
// um lance: peça, captura de peão, casa ou roque
const MOVE = '(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|[a-h][1-8]|O-O(?:-O)?)'
const NUMBER = new RegExp(`(?<![\\w.])\\d+\\.(?:\\.\\.)?\\s?(?=${MOVE})`, 'g')
const DOTS = new RegExp(`(?:\\.\\.\\.|…)(?=${MOVE})`, 'g')
// "c6!! O rei" vira "c6. O rei"; "Nxe5 Nxe5" vira "Nxe5, Nxe5"
const MARK_END = new RegExp(`(${MOVE}[+#]?)(?:[!?]{2}|!)(?=\\s+[A-ZÀ-Ú])`, 'g')
const SEQUENCE = new RegExp(`(${MOVE}[+#]?[!?]*)\\s+(?=${MOVE}(?![\\wà-ú]))`, 'g')

/** O texto como deve ser lido em voz alta. */
export function spoken(text: string): string {
  return (
    text
      .replaceAll('**', '')
      // número do lance e reticências das pretas: "17.Qg3", "2...Nf6", "...Nxd5"
      .replace(NUMBER, '')
      .replace(DOTS, '')
      .replace(MARK_END, '$1.')
      .replace(SEQUENCE, '$1, ')
      .replace(/\bO-O-O([+#]?)[!?]*/g, (_, c: string) => 'roque grande' + END[c])
      .replace(/\bO-O([+#]?)[!?]*/g, (_, c: string) => 'roque pequeno' + END[c])
      .replace(
        /\b([KQRBN])([a-h]?[1-8]?)(x?)([a-h][1-8])([+#]?)[!?]*/g,
        (_, p: string, from: string, x: string, to: string, c: string) => `${PIECE[p]}${from ? ' de ' + say(from) : ''}${x ? ' captura' : ''} ${say(to)}${END[c]}`,
      )
      .replace(/\b([a-h])x([a-h][1-8])(?:=([QRBN]))?([+#]?)[!?]*/g, (_, f: string, to: string, up: string, c: string) => `peão de ${say(f)} captura ${say(to)}${up ? ' e vira ' + PIECE[up] : ''}${END[c]}`)
      .replace(/\b([a-h][1-8])=([QRBN])([+#]?)[!?]*/g, (_, to: string, up: string, c: string) => `${say(to)} e vira ${PIECE[up]}${END[c]}`)
      .replace(/\b([a-h][1-8])\/(?=[a-h][1-8])/g, '$1 ou ')
      .replace(/\b([a-h][1-8])[–-](?=[a-h][1-8])/g, '$1, ')
      .replace(/\b([a-h][1-8])([+#]?)(?:[!?]{2}|!)?/g, (_, s: string, c: string) => say(s) + END[c])
      // colunas soltas: "coluna f", "colunas a e h"
      .replace(/\b(colunas?) ([a-h]) (e|ou) ([a-h])(?![\wà-ú])/g, (_, w: string, a: string, or: string, b: string) => `${w} ${say(a)} ${or} ${say(b)}`)
      .replace(/\b(coluna) ([a-h])(?![\wà-ú])/g, (_, w: string, f: string) => `${w} ${say(f)}`)
      .replace(/([1-8])ª/g, (_, n: string) => ORDINAL[Number(n)])
      .replace(/ = /g, ': ')
      .replace(/ \+ /g, ' mais ')
      .replace(/(?<=[a-zà-ú])\/(?=[a-zà-ú])/g, ' ou ')
      .replace(/^…/, '')
      .replace(/([.!?]) …/g, '$1 ')
      .replace(/\s*[→–—]\s*/g, ', ')
      .replace(/\s+/g, ' ')
      .replace(/,\s*,/g, ',')
      .trim()
      .replace(/(^|[.!?] )([a-zà-ú])/g, (_, a: string, c: string) => a + c.toUpperCase())
  )
}

/** Trechos de uma etapa, na ordem da tela: no exemplo, a introdução e um por lance. */
export function stepClips(st: LessonStep): string[] {
  if (st.kind === 'text') return [spoken(st.body.join(' '))]
  if (st.kind === 'try') return [spoken(st.prompt), spoken(st.success)]
  if (st.kind === 'practice') return [spoken(st.intro)]
  const g = new Chess(st.fen || undefined)
  for (const m of st.setup ?? []) g.move(m)
  return [spoken(st.intro), ...st.moves.map((san, i) => spoken(`${g.move(san).san}. ${st.notes[i] ?? ''}`))]
}

export const summaryClip = (l: Lesson) => spoken(`Aula concluída. Lembre-se: ${l.summary.join(' ')}`)

/** Todos os trechos de uma aula. */
export const lessonClips = (l: Lesson) => [...l.steps.flatMap(stepClips), summaryClip(l)]

/** Nome do arquivo de áudio. Vem do próprio texto: se a aula mudar, o áudio antigo deixa de ser usado. */
export function clipKey(text: string): string {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0')
}
