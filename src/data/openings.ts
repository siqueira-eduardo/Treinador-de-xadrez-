// Repertório simples e sólido para quem quer chegar a 1500.
// Ideia: poucas aberturas, baseadas em princípios (desenvolver, controlar o centro, rocar),
// para você gastar o tempo de estudo em tática — que é o que mais dá pontos nessa faixa.

export type OpeningLine = {
  id: string
  group: 'brancas' | 'pretas-e4' | 'pretas-d4' | 'armadilhas'
  name: string
  /** Lado que você treina */
  side: 'w' | 'b'
  /** Lances em SAN a partir da posição inicial */
  moves: string[]
  /** Comentários indexados pelo número do meio-lance (0 = 1º lance das brancas) */
  notes: Record<number, string>
  summary: string
}

export const OPENING_GROUPS: { id: OpeningLine['group']; title: string; intro: string }[] = [
  {
    id: 'brancas',
    title: 'De brancas: 1.e4',
    intro:
      'Jogue 1.e4 e desenvolva rápido. Contra 1...e5, a Italiana (Giuoco Piano) dá jogo tranquilo e saudável. Contra as defesas comuns, usamos sistemas simples com c3 e d4.',
  },
  {
    id: 'pretas-e4',
    title: 'De pretas contra 1.e4: 1...e5',
    intro: 'Responder 1.e4 com 1...e5 ensina os fundamentos: centro, desenvolvimento e ataque em f2/f7.',
  },
  {
    id: 'pretas-d4',
    title: 'De pretas contra 1.d4: 1...d5 e ...e6',
    intro: 'Estrutura sólida do Gambito da Dama Recusado. Os mesmos planos funcionam contra o Sistema Londres.',
  },
  {
    id: 'armadilhas',
    title: 'Armadilhas que você precisa conhecer',
    intro: 'Armadilhas clássicas que aparecem MUITO abaixo de 1500. Aprenda para aplicar e para não cair.',
  },
]

export const OPENINGS: OpeningLine[] = [
  // ───────── Brancas ─────────
  {
    id: 'italiana-giuoco',
    group: 'brancas',
    name: 'Italiana — Giuoco Piano (4.c3)',
    side: 'w',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O', 'Re1', 'a6', 'Bb3', 'Ba7', 'h3'],
    notes: {
      0: 'Ocupa o centro e abre caminho para a dama e o bispo.',
      2: 'Desenvolve com ataque ao peão de e5.',
      4: 'O bispo mira f7, o ponto mais fraco das pretas.',
      6: 'Prepara d4 no futuro e tira a casa d4 do cavalo preto.',
      8: 'Jogo tranquilo: protege e4 e abre o bispo de c1.',
      10: 'Rei em segurança antes de abrir o jogo.',
      12: 'Torre na coluna e, apoiando e4 e preparando d4.',
      14: 'Recua o bispo antes que ...Na5 ou ...b5 o incomodem.',
      16: 'Impede ...Bg4 (cravada no cavalo) e ...Ng4. Plano: Nbd2–f1–g3 e depois d4.',
    },
    summary: 'Desenvolva, roque, Re1, h3 e prepare d4 com calma. Mire f7.',
  },
  {
    id: 'italiana-dois-cavalos',
    group: 'brancas',
    name: 'Italiana contra 3...Nf6 (Dois Cavalos) — 4.d3',
    side: 'w',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Be7', 'O-O', 'O-O', 'Re1', 'd6', 'c3', 'Na5', 'Bb5', 'a6', 'Ba4', 'b5', 'Bc2'],
    notes: {
      6: 'Protege e4 sem complicações. (4.Ng5 é afiado e exige muita teoria.)',
      10: 'Torre em e1 reforça e4.',
      12: 'Prepara d4 e cria uma casa de recuo (c2) para o bispo.',
      14: 'Desvia do ataque do cavalo sem perder o bispo.',
      18: 'O bispo fica seguro em c2, ainda mirando a ala do rei.',
    },
    summary: 'Mesmos planos da Giuoco: d3, roque, Re1, c3. Preserve o bispo de casas brancas.',
  },
  {
    id: 'alapin-d5',
    group: 'brancas',
    name: 'Siciliana Alapin (2.c3) — 2...d5',
    side: 'w',
    moves: ['e4', 'c5', 'c3', 'd5', 'exd5', 'Qxd5', 'd4', 'Nf6', 'Nf3', 'e6', 'Be2', 'Nc6', 'O-O', 'cxd4', 'cxd4'],
    notes: {
      2: 'Prepara d4 para montar o centro com peões. Evita a teoria enorme da Siciliana Aberta.',
      6: 'Centro forte. Depois da troca em d4, Nc3 virá com ganho de tempo na dama.',
      10: 'Desenvolvimento simples; o rei vai para g1.',
      14: 'Você fica com peão isolado em d4, mas com peças ativas e espaço.',
    },
    summary: 'c3 e d4. Desenvolva com ganho de tempo atacando a dama preta (Nc3).',
  },
  {
    id: 'alapin-nf6',
    group: 'brancas',
    name: 'Siciliana Alapin (2.c3) — 2...Nf6',
    side: 'w',
    moves: ['e4', 'c5', 'c3', 'Nf6', 'e5', 'Nd5', 'd4', 'cxd4', 'Nf3', 'Nc6', 'cxd4', 'd6', 'Bc4', 'Nb6', 'Bb5'],
    notes: {
      4: 'Expulsa o cavalo com ganho de tempo.',
      6: 'Centro clássico com peões.',
      12: 'Bispo ativo pressionando o cavalo em d5.',
      14: 'Crava o cavalo de c6 e mantém a pressão em e5/d4.',
    },
    summary: 'Ganhe espaço com e5 e d4; desenvolva rápido.',
  },
  {
    id: 'francesa-avanco',
    group: 'brancas',
    name: 'Francesa — Variante do Avanço',
    side: 'w',
    moves: ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3', 'Nc6', 'Nf3', 'Qb6', 'a3', 'c4', 'Nbd2'],
    notes: {
      4: 'Ganha espaço e trava o bispo de casas brancas das pretas.',
      6: 'Sustenta a cadeia de peões d4–e5.',
      8: 'Mais um defensor de d4.',
      10: 'Prepara b4 para ganhar espaço na ala da dama.',
      12: 'Desenvolve sem bloquear o peão de c3; o cavalo pode ir a f1–g3.',
    },
    summary: 'Cadeia de peões c3–d4–e5. Defenda d4 e ataque na ala do rei.',
  },
  {
    id: 'caro-avanco',
    group: 'brancas',
    name: 'Caro-Kann — Variante do Avanço',
    side: 'w',
    moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2', 'c5', 'Be3', 'Nd7', 'O-O'],
    notes: {
      4: 'Ganha espaço; o cavalo preto não pode ir a f6.',
      6: 'Desenvolvimento simples e flexível (a Variante Short).',
      8: 'Prepara o roque.',
      10: 'Protege d4 e desenvolve.',
      12: 'Rei seguro; planos: c4 ou Nbd2–b3.',
    },
    summary: 'Espaço com e5, desenvolvimento simples (Nf3, Be2, Be3, O-O).',
  },
  {
    id: 'escandinava',
    group: 'brancas',
    name: 'Escandinava — 2...Qxd5',
    side: 'w',
    moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3', 'c6', 'Bc4', 'Bf5', 'Bd2', 'e6', 'Qe2'],
    notes: {
      4: 'Desenvolve atacando a dama: ganho de tempo!',
      6: 'Ocupa o centro.',
      10: 'Bispo ativo mirando f7.',
      12: 'Prepara Nd5 ou Nb5 descobrindo ataque na dama em a5.',
      14: 'Prepara o roque grande ou d5 no momento certo.',
    },
    summary: 'Ataque a dama com tempo (Nc3), ocupe o centro e desenvolva.',
  },

  // ───────── Pretas contra 1.e4 ─────────
  {
    id: 'pretas-italiana',
    group: 'pretas-e4',
    name: 'Contra a Italiana: 3...Bc5',
    side: 'b',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O', 'Re1', 'a6', 'Bb3', 'Ba7'],
    notes: {
      1: 'Disputa o centro.',
      3: 'Defende e5 e desenvolve.',
      5: 'Espelha: o bispo mira f2. (3...Bc5 evita o perigoso 4.Ng5 da Dois Cavalos.)',
      7: 'Ataca e4.',
      9: 'Segura e5 e abre o bispo de c8.',
      13: 'Dá uma casa (a7) para o bispo fugir de d4/b4 e evita Bb5/Nb5.',
      15: 'O bispo continua mirando f2 da casa a7, longe de ataques.',
    },
    summary: 'Desenvolvimento simétrico e saudável: ...Bc5, ...Nf6, ...d6, roque e ...a6.',
  },
  {
    id: 'pretas-ruy',
    group: 'pretas-e4',
    name: 'Contra a Espanhola (Ruy López): Fechada',
    side: 'b',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O', 'h3', 'Na5', 'Bc2', 'c5'],
    notes: {
      5: 'Pergunta ao bispo o que ele quer. Bxc6 não ganha peão: depois de dxc6 e Nxe5, ...Qd4 recupera.',
      7: 'Desenvolve atacando e4.',
      9: 'Prepara o roque.',
      11: 'Agora e5 está ameaçado de verdade (Bxc6 e Nxe5), então expulsamos o bispo.',
      13: 'Defende e5 com solidez.',
      17: 'Ataca o bispo e prepara ...c5, ganhando espaço na ala da dama.',
      19: 'Estrutura clássica da Espanhola Fechada (Chigorin).',
    },
    summary: '...a6 e ...b5 no momento certo, ...d6 sólido, roque e jogo na ala da dama com ...Na5/...c5.',
  },
  {
    id: 'pretas-escocesa',
    group: 'pretas-e4',
    name: 'Contra a Escocesa: 4...Bc5',
    side: 'b',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Bc5', 'Be3', 'Qf6', 'c3', 'Nge7', 'Bc4', 'Ne5', 'Be2', 'Qg6'],
    notes: {
      5: 'Captura: não dá para manter e5.',
      7: 'Ataca o cavalo de d4.',
      9: 'Mais pressão em d4.',
      11: 'Desenvolve o cavalo para e7 (para não bloquear a dama em f6).',
      13: 'Ataca o bispo de c4 e centraliza.',
      15: 'Dama ativa, pressionando e4 e g2.',
    },
    summary: 'Pressão em d4 com ...Bc5 e ...Qf6. Desenvolva com ameaças.',
  },
  {
    id: 'pretas-pastor',
    group: 'pretas-e4',
    name: 'Defesa contra o "Mate do Pastor" (2.Qh5)',
    side: 'b',
    moves: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'g6', 'Qf3', 'Nf6', 'Ne2', 'Bg7', 'Nbc3', 'd6', 'd3', 'Bg4'],
    notes: {
      3: 'Defende e5, que a dama atacava. Cuidado: 2...Nf6?? ou 2...g6?? perdem o peão de e5 com xeque (Qxe5+).',
      5: 'Bloqueia a dama e defende f7 indiretamente. Agora Qxf7 não é mate.',
      7: 'Desenvolve com ataque: a dama branca precisa se mexer de novo.',
      9: 'Fianqueto: o bispo fica forte na grande diagonal.',
      13: 'Desenvolve com ataque à dama: você está à frente no desenvolvimento.',
    },
    summary: 'Defenda e5, bloqueie com ...g6, depois desenvolva atacando a dama.',
  },

  // ───────── Pretas contra 1.d4 ─────────
  {
    id: 'pretas-gdr',
    group: 'pretas-d4',
    name: 'Gambito da Dama Recusado',
    side: 'b',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7', 'Rc1', 'c6', 'Bd3', 'dxc4', 'Bxc4', 'Nd5'],
    notes: {
      1: 'Ocupa o centro igual às brancas.',
      3: 'Segura d5 com um peão. Estrutura muito sólida.',
      5: 'Desenvolve e protege d5.',
      7: 'Quebra a cravada no cavalo de f6. (4...Nbd7 também é bom e arma a Armadilha do Elefante.)',
      9: 'Rei seguro.',
      11: 'O cavalo vai para d7 para apoiar as rupturas ...c5 ou ...e5 depois.',
      13: 'Reforça d5 e prepara liberar o jogo.',
      15: 'Captura quando as brancas já gastaram um tempo com Bd3.',
      17: 'Manobra de Capablanca: troca peças para aliviar a posição.',
    },
    summary: '...d5, ...e6, ...Nf6, ...Be7, roque. Libere o jogo com trocas (...dxc4 e ...Nd5).',
  },
  {
    id: 'pretas-londres',
    group: 'pretas-d4',
    name: 'Contra o Sistema Londres',
    side: 'b',
    moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6', 'Nd2', 'e6', 'Ngf3', 'Bd6', 'Bg3', 'O-O', 'Bd3', 'b6'],
    notes: {
      5: 'Desafia o centro imediatamente: o melhor contra o Londres.',
      7: 'Pressiona d4.',
      9: 'Estrutura sólida.',
      11: 'Oferece a troca do bispo forte das brancas.',
      13: 'Rei seguro.',
      15: 'Fianqueto: o bispo de c8 vai para b7. Plano: ...Qc7, ...e5 ou ...c4.',
    },
    summary: '...c5 cedo, ...Nc6, ...Bd6 para trocar o bispo de f4, roque.',
  },

  // ───────── Armadilhas ─────────
  {
    id: 'trap-legal',
    group: 'armadilhas',
    name: 'Mate de Légal (brancas)',
    side: 'w',
    moves: ['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6', 'Nxe5', 'Bxd1', 'Bxf7+', 'Ke7', 'Nd5#'],
    notes: {
      7: '...g6 é um erro: a cravada do bispo de g4 é falsa.',
      8: 'Ignora a "cravada" e oferece a dama!',
      9: 'Se as pretas aceitam a dama, levam mate. (Melhor era ...dxe5, mas ficam com peão a menos.)',
      12: 'Xeque-mate com três peças menores. Lição: cravadas na dama NÃO são absolutas.',
    },
    summary: 'Cravada relativa (na dama) não impede a peça de se mover se houver algo melhor.',
  },
  {
    id: 'trap-elefante',
    group: 'armadilhas',
    name: 'Armadilha do Elefante (pretas, GDR)',
    side: 'b',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Nbd7', 'cxd5', 'exd5', 'Nxd5', 'Nxd5', 'Bxd8', 'Bb4+', 'Qd2', 'Bxd2+', 'Kxd2', 'Kxd8'],
    notes: {
      10: 'As brancas acham que ganham um peão porque o cavalo de f6 está "cravado".',
      11: 'Não está! Deixe a dama ir.',
      13: 'Xeque intermediário (lance intermediário).',
      17: 'No fim, as pretas ganham uma peça inteira.',
    },
    summary: 'O xeque intermediário ...Bb4+ recupera a dama com lucro.',
  },
  {
    id: 'trap-fried-liver',
    group: 'armadilhas',
    name: 'Fígado Frito (Fried Liver) — brancas',
    side: 'w',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7', 'Kxf7', 'Qf3+', 'Ke6', 'Nc3'],
    notes: {
      6: 'Ataque direto em f7. (Contra isso, as pretas devem jogar 5...Na5!, não 5...Nxd5.)',
      9: '5...Nxd5? é o erro comum.',
      10: 'Sacrifício do cavalo! O rei preto é puxado para o centro.',
      12: 'Xeque e ataque duplo no cavalo de d5.',
      14: 'Mais uma peça atacando d5: o ataque branco é fortíssimo.',
    },
    summary: 'Rei no centro + ataque em d5 = ataque decisivo para as brancas.',
  },
  {
    id: 'trap-blackburne',
    group: 'armadilhas',
    name: 'Armadilha de Blackburne-Shilling (pretas)',
    side: 'b',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxe5', 'Qg5', 'Nxf7', 'Qxg2', 'Rf1', 'Qxe4+', 'Be2', 'Nf3#'],
    notes: {
      5: 'Lance duvidoso, mas armadilha muito comum em partidas rápidas.',
      6: 'As brancas "ganham" um peão...',
      7: 'Ataca o cavalo e o peão de g2.',
      9: 'Agora a torre de h1 está atacada.',
      13: 'Mate sufocado! (Se as brancas jogarem 4.Nxd4 ou 4.c3, a armadilha não funciona — não abuse dela.)',
    },
    summary: 'Ganância é punida: o cavalo que come e5 deixa a ala do rei sem defesa.',
  },
]
