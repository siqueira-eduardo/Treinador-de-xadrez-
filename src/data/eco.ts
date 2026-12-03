// Nomes das aberturas mais comuns (lances em SAN separados por espaço).
// Usado na revisão da partida para mostrar o nome da abertura e marcar lances "de livro".
// Vale o prefixo mais longo que bater com a partida.

export const ECO: [string, string][] = [
  ['Abertura do Peão do Rei', 'e4'],
  ['Abertura do Peão da Dama', 'd4'],
  ['Abertura Inglesa', 'c4'],
  ['Abertura Réti', 'Nf3'],
  ['Abertura Bird', 'f4'],

  ['Jogo Aberto (1.e4 e5)', 'e4 e5'],
  ['Abertura do Cavalo do Rei', 'e4 e5 Nf3'],
  ['Abertura do Cavalo do Rei', 'e4 e5 Nf3 Nc6'],
  ['Abertura Italiana', 'e4 e5 Nf3 Nc6 Bc4'],
  ['Italiana: Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5'],
  ['Italiana: Giuoco Piano (4.c3)', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3'],
  ['Italiana: Giuoco Pianissimo (4.d3)', 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3'],
  ['Italiana: Gambito Evans', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4'],
  ['Defesa dos Dois Cavalos', 'e4 e5 Nf3 Nc6 Bc4 Nf6'],
  ['Dois Cavalos: 4.Ng5', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5'],
  ['Dois Cavalos: 4.d3', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3'],
  ['Italiana: Defesa Húngara', 'e4 e5 Nf3 Nc6 Bc4 Be7'],
  ['Italiana: Blackburne-Shilling', 'e4 e5 Nf3 Nc6 Bc4 Nd4'],
  ['Ruy Lopez (Espanhola)', 'e4 e5 Nf3 Nc6 Bb5'],
  ['Ruy Lopez: Defesa Morphy', 'e4 e5 Nf3 Nc6 Bb5 a6'],
  ['Ruy Lopez: Variante das Trocas', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6'],
  ['Ruy Lopez: Defesa Morphy (4.Ba4)', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4'],
  ['Ruy Lopez: Fechada', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7'],
  ['Ruy Lopez: Defesa Berlinense', 'e4 e5 Nf3 Nc6 Bb5 Nf6'],
  ['Abertura Escocesa', 'e4 e5 Nf3 Nc6 d4'],
  ['Escocesa', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4'],
  ['Gambito Escocês', 'e4 e5 Nf3 Nc6 d4 exd4 Bc4'],
  ['Abertura dos Três Cavalos', 'e4 e5 Nf3 Nc6 Nc3'],
  ['Abertura dos Quatro Cavalos', 'e4 e5 Nf3 Nc6 Nc3 Nf6'],
  ['Abertura Ponziani', 'e4 e5 Nf3 Nc6 c3'],
  ['Defesa Philidor', 'e4 e5 Nf3 d6'],
  ['Defesa Petrov', 'e4 e5 Nf3 Nf6'],
  ['Gambito Letão', 'e4 e5 Nf3 f5'],
  ['Gambito do Rei', 'e4 e5 f4'],
  ['Gambito do Rei Aceito', 'e4 e5 f4 exf4'],
  ['Abertura Vienense', 'e4 e5 Nc3'],
  ['Abertura do Bispo', 'e4 e5 Bc4'],
  ['Gambito do Centro', 'e4 e5 d4'],
  ['Ataque Parham (2.Qh5)', 'e4 e5 Qh5'],

  ['Defesa Siciliana', 'e4 c5'],
  ['Siciliana: 2.Nf3', 'e4 c5 Nf3'],
  ['Siciliana: 2...d6', 'e4 c5 Nf3 d6'],
  ['Siciliana Aberta', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4'],
  ['Siciliana: Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'],
  ['Siciliana: Dragão', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6'],
  ['Siciliana: Clássica', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6'],
  ['Siciliana: Scheveningen', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6'],
  ['Siciliana: Variante Moscou', 'e4 c5 Nf3 d6 Bb5+'],
  ['Siciliana: 2...Nc6', 'e4 c5 Nf3 Nc6'],
  ['Siciliana: Variante Rossolimo', 'e4 c5 Nf3 Nc6 Bb5'],
  ['Siciliana: 2...e6', 'e4 c5 Nf3 e6'],
  ['Siciliana: Variante Alapin', 'e4 c5 c3'],
  ['Siciliana Fechada', 'e4 c5 Nc3'],
  ['Siciliana: Gambito Smith-Morra', 'e4 c5 d4 cxd4 c3'],
  ['Siciliana: Ataque Grand Prix', 'e4 c5 Nc3 Nc6 f4'],

  ['Defesa Francesa', 'e4 e6'],
  ['Francesa', 'e4 e6 d4 d5'],
  ['Francesa: Variante do Avanço', 'e4 e6 d4 d5 e5'],
  ['Francesa: 3.Nc3', 'e4 e6 d4 d5 Nc3'],
  ['Francesa: Winawer', 'e4 e6 d4 d5 Nc3 Bb4'],
  ['Francesa: Tarrasch', 'e4 e6 d4 d5 Nd2'],
  ['Francesa: Variante das Trocas', 'e4 e6 d4 d5 exd5'],

  ['Defesa Caro-Kann', 'e4 c6'],
  ['Caro-Kann', 'e4 c6 d4 d5'],
  ['Caro-Kann: Variante do Avanço', 'e4 c6 d4 d5 e5'],
  ['Caro-Kann: Clássica', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5'],
  ['Caro-Kann: Variante das Trocas', 'e4 c6 d4 d5 exd5 cxd5'],

  ['Defesa Escandinava', 'e4 d5'],
  ['Escandinava: 2...Qxd5', 'e4 d5 exd5 Qxd5'],
  ['Escandinava: 2...Nf6', 'e4 d5 exd5 Nf6'],
  ['Defesa Pirc', 'e4 d6'],
  ['Defesa Pirc', 'e4 d6 d4 Nf6 Nc3 g6'],
  ['Pirc: Ataque Austríaco', 'e4 d6 d4 Nf6 Nc3 g6 f4'],
  ['Defesa Moderna', 'e4 g6'],
  ['Defesa Alekhine', 'e4 Nf6'],
  ['Defesa Nimzowitsch', 'e4 Nc6'],
  ['Defesa Owen', 'e4 b6'],

  ['Jogo Fechado (1.d4 d5)', 'd4 d5'],
  ['Gambito da Dama', 'd4 d5 c4'],
  ['Gambito da Dama Recusado', 'd4 d5 c4 e6'],
  ['Gambito da Dama Recusado', 'd4 d5 c4 e6 Nc3 Nf6'],
  ['Gambito da Dama Aceito', 'd4 d5 c4 dxc4'],
  ['Defesa Eslava', 'd4 d5 c4 c6'],
  ['Defesa Semi-Eslava', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6'],
  ['Contragambito Albin', 'd4 d5 c4 e5'],
  ['Defesa Chigorin', 'd4 d5 c4 Nc6'],
  ['Sistema Londres', 'd4 d5 Bf4'],
  ['Sistema Londres', 'd4 d5 Nf3 Nf6 Bf4'],
  ['Sistema Londres', 'd4 Nf6 Bf4'],
  ['Sistema Londres', 'd4 Nf6 Nf3 g6 Bf4'],
  ['Sistema Colle', 'd4 d5 Nf3 Nf6 e3'],
  ['Gambito Blackmar-Diemer', 'd4 d5 e4'],
  ['Ataque Trompowsky', 'd4 Nf6 Bg5'],

  ['Defesa Índia', 'd4 Nf6'],
  ['Defesa Índia', 'd4 Nf6 c4'],
  ['Índia do Rei / Grünfeld', 'd4 Nf6 c4 g6'],
  ['Defesa Grünfeld', 'd4 Nf6 c4 g6 Nc3 d5'],
  ['Defesa Índia do Rei', 'd4 Nf6 c4 g6 Nc3 Bg7'],
  ['Defesa Índia do Rei', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6'],
  ['Índia do Rei: Clássica', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5'],
  ['Defesa Nimzo-Índia', 'd4 Nf6 c4 e6 Nc3 Bb4'],
  ['Defesa Índia da Dama', 'd4 Nf6 c4 e6 Nf3 b6'],
  ['Abertura Catalã', 'd4 Nf6 c4 e6 g3'],
  ['Defesa Benoni', 'd4 Nf6 c4 c5'],
  ['Gambito Benko', 'd4 Nf6 c4 c5 d5 b5'],
  ['Gambito Budapeste', 'd4 Nf6 c4 e5'],
  ['Defesa Holandesa', 'd4 f5'],
  ['Defesa Moderna', 'd4 g6'],

  ['Inglesa: Simétrica', 'c4 c5'],
  ['Inglesa: Siciliana Invertida', 'c4 e5'],
  ['Inglesa', 'c4 Nf6'],
]

type Node = { name?: string; next: Map<string, Node> }

let root: Node | null = null

function build(): Node {
  const r: Node = { next: new Map() }
  for (const [name, line] of ECO) {
    let n = r
    for (const san of line.split(' ')) {
      let c = n.next.get(san)
      if (!c) {
        c = { next: new Map() }
        n.next.set(san, c)
      }
      n = c
    }
    n.name = name
  }
  return r
}

/**
 * Para cada lance da partida, diz se ainda está "no livro" (sequência conhecida)
 * e o nome da abertura (prefixo mais longo encontrado).
 */
export function openingInfo(sans: string[], extraLines: string[][] = []): { bookPlies: number; name: string | null } {
  if (!root) root = build()
  // linhas do repertório do app também contam como livro
  for (const line of extraLines) {
    let n = root
    for (const san of line) {
      let c = n.next.get(san)
      if (!c) {
        c = { next: new Map() }
        n.next.set(san, c)
      }
      n = c
    }
  }
  let n: Node | undefined = root
  let name: string | null = null
  let bookPlies = 0
  for (const san of sans) {
    n = n.next.get(san.replace(/[+#]$/, '')) ?? n.next.get(san)
    if (!n) break
    bookPlies++
    if (n.name) name = n.name
  }
  return { bookPlies, name }
}
