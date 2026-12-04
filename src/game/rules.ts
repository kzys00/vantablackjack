import {
  Card,
  Difficulty,
  GameState,
  Inventory,
  ItemId,
  ItemMeta,
  OpponentConfig,
  Rank,
  RoundOutcome,
  Suit,
} from './types';

export const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
export const RANKS: Rank[] = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
];

export const DIFFICULTY_META: Record<
  Difficulty,
  { id: Difficulty; labelEn: string; labelJa: string; descJa: string }
> = {
  easy: {
    id: 'easy',
    labelEn: 'CALM',
    labelJa: '静夜 (易)',
    descJa: '相手のソウル少なめ・道具使用は控えめ',
  },
  normal: {
    id: 'normal',
    labelEn: 'DEEP',
    labelJa: '深夜 (普)',
    descJa: '道具と堅実な打ち筋で均衡した駆け引き',
  },
  hard: {
    id: 'hard',
    labelEn: 'ABYSS',
    labelJa: '深淵 (難)',
    descJa: '相手のソウル増・状況を見て道具を駆使する強敵',
  },
};

export const ITEM_CATALOG: Record<ItemId, ItemMeta> = {
  flashlight: {
    id: 'flashlight',
    nameJa: '懐中電灯',
    nameEn: 'Flashlight',
    shortDesc: '自分の伏せ札・相手の伏せ札・山札の一番上のいずれか1枚を照らし、正体を見る。',
    price: 15,
    side: 'left',
    usablePhases: ['playerTurn'],
  },
  labelA: {
    id: 'labelA',
    nameJa: 'レッテル「A」',
    nameEn: '"A" Label Sticker',
    shortDesc: '自分の手札1枚に「A」のシールを貼り、エース（1または11）に書き換える。',
    price: 25,
    side: 'left',
    usablePhases: ['playerTurn'],
  },
  whiteCard: {
    id: 'whiteCard',
    nameJa: '白いカード',
    nameEn: 'Pure White Card',
    shortDesc: '光を98.1%反射する純白の札。チップ15枚を代償に、このラウンドを強制スキップする。',
    price: 20,
    side: 'left',
    usablePhases: ['betting', 'playerTurn'],
  },
  substituteTicket: {
    id: 'substituteTicket',
    nameJa: '代替券',
    nameEn: 'Substitute Ticket',
    shortDesc: 'ベット時に併用する証書。この勝負に負けても、賭けたチップを奪われずに済む。',
    price: 20,
    side: 'right',
    usablePhases: ['betting'],
  },
  soulChip: {
    id: 'soulChip',
    nameJa: 'ソウルチップ',
    nameEn: 'Soul Chip',
    shortDesc: '通常のチップと共に賭ける黒い硬貨。勝てばソウル+1回復、負けるとソウル-2。',
    price: 25,
    side: 'right',
    usablePhases: ['betting'],
  },
};

export const OPPONENTS: OpponentConfig[] = [
  {
    stage: 1,
    id: 'pianist',
    nameJa: '眠らぬピアニスト',
    nameEn: 'The Sleepless Pianist',
    titleJa: '第一夜・静寂の客',
    startingChips: 100,
    startingSoul: 3,
    quoteOpening: '「鍵盤を離れても、夜の拍子だけは消えないのです」',
    quoteWin: '「いい引きでした。音色が澄んでいますね」',
    quoteLose: '「少し、闇が深くなったようです」',
  },
  {
    stage: 2,
    id: 'broker',
    nameJa: '懐中時計の仲買人',
    nameEn: 'The Clockwork Broker',
    titleJa: '第二夜・秒針の席',
    startingChips: 150,
    startingSoul: 4,
    quoteOpening: '「時は買い戻せませんが、今宵のチップなら取引できますよ」',
    quoteWin: '「見事な計算だ。時計の針が震えている」',
    quoteLose: '「代償は静かに支払われるものです」',
  },
  {
    stage: 3,
    id: 'archivist',
    nameJa: '蒼白の記録官',
    nameEn: 'The Pale Archivist',
    titleJa: '第三夜・墨の書庫',
    startingChips: 200,
    startingSoul: 4,
    quoteOpening: '「すべての札は記録されている。たとえ光を吸う黒であっても」',
    quoteWin: '「私の台帳にはない結末ですね……興味深い」',
    quoteLose: '「また一行、暗い記録が増えました」',
  },
  {
    stage: 4,
    id: 'croupier',
    nameJa: '漆黒のディーラー',
    nameEn: 'The Vantablack Croupier',
    titleJa: '最終夜・深淵の卓',
    startingChips: 260,
    startingSoul: 5,
    quoteOpening: '「ようこそ、99.965%の静寂へ。最後の一枚までお付き合いを」',
    quoteWin: '「闇の中でも、あなたの目は確かなようです」',
    quoteLose: '「光が遠のく音は、どこか落ち着くでしょう」',
  },
];

export const WHITE_CARD_CHIP_COST = 15;
export const DEFAULT_BET = 20;
export const MAX_SOUL = 5;
export const SOUL_EXCHANGE_CHIPS = 50;

export function getStageVictoryBonus(stage: number): number {
  return Math.max(1, stage) * 50;
}

function cryptoRandomFloat(): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] / 0x100000000;
}

export function createDeck(rng: () => number = Math.random): Card[] {
  const cards: Card[] = [];
  let seq = 0;
  // Use 2 standard decks shuffled together for rich draws
  for (let d = 0; d < 2; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        seq++;
        cards.push({
          id: `c-${d}-${suit}-${rank}-${seq}`,
          suit,
          rank,
          isBlind: false,
          peekedByFlashlight: false,
          hasLabelA: false,
        });
      }
    }
  }
  return shuffleCards(cards, rng);
}

export function shuffleCards(cards: Card[], rng: () => number = Math.random): Card[] {
  const rand =
    rng === Math.random &&
    typeof globalThis !== 'undefined' &&
    typeof globalThis.crypto?.getRandomValues === 'function'
      ? cryptoRandomFloat
      : rng;

  let copy = cards.map((c) => ({ ...c }));
  if (copy.length <= 1) return copy;

  // 1. Multi-pass Fisher-Yates shuffle
  for (let pass = 0; pass < 3; pass++) {
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
  }

  // 2. Cut & riffle interleave
  const mid = Math.floor(copy.length / 2) + Math.floor((rand() - 0.5) * Math.min(8, copy.length / 3));
  const split = Math.max(1, Math.min(copy.length - 1, mid));
  const left = copy.slice(0, split);
  const right = copy.slice(split);
  const riffled: Card[] = [];
  let li = 0;
  let ri = 0;
  while (li < left.length || ri < right.length) {
    if (li < left.length && ri < right.length) {
      if (rand() < 0.5) {
        riffled.push(left[li++]);
      } else {
        riffled.push(right[ri++]);
      }
    } else if (li < left.length) {
      riffled.push(left[li++]);
    } else {
      riffled.push(right[ri++]);
    }
  }
  copy = riffled;

  // 3. Final Fisher-Yates pass + random cut
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  const cutIdx = Math.floor(rand() * copy.length);
  return [...copy.slice(cutIdx), ...copy.slice(0, cutIdx)];
}

export function getCardEffectiveRank(card: Card): Rank {
  return card.hasLabelA ? 'A' : card.rank;
}

export function isWinOutcome(outcome: RoundOutcome): boolean {
  return outcome === 'win' || outcome === 'blackjack' || outcome === 'fiveCard';
}

export interface HandEvaluation {
  total: number;
  soft: boolean;
  isBust: boolean;
  isBlackjack: boolean;
  isFiveCard: boolean;
  isExact22: boolean;
}

function isFaceCardRank(rank: Rank): boolean {
  return rank === 'J' || rank === 'Q' || rank === 'K';
}

export function evaluateHand(cards: Card[]): HandEvaluation {
  let total = 0;
  let aces = 0;

  for (const card of cards) {
    const rank = getCardEffectiveRank(card);
    if (rank === 'A') {
      aces += 1;
      total += 11;
    } else if (rank === 'K' || rank === 'Q' || rank === 'J' || rank === '10') {
      total += 10;
    } else {
      total += Number(rank);
    }
  }

  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }

  let isBlackjack = false;
  if (cards.length === 2) {
    const r0 = getCardEffectiveRank(cards[0]);
    const r1 = getCardEffectiveRank(cards[1]);
    isBlackjack =
      (r0 === 'A' && isFaceCardRank(r1)) || (r1 === 'A' && isFaceCardRank(r0));
  }

  return {
    total,
    soft: aces > 0,
    isBust: total > 21,
    isBlackjack,
    isFiveCard: cards.length >= 5 && total <= 21,
    isExact22: total === 22,
  };
}

/**
 * Evaluates only the cards currently known to the player (visible cards + Flashlight peeked + Label A cards).
 */
export function evaluateKnownPlayerHand(cards: Card[]): {
  knownTotal: number;
  hasHiddenUnknown: boolean;
} {
  const knownCards = cards.filter(
    (c) => !c.isBlind || c.peekedByFlashlight || c.hasLabelA,
  );
  const evalKnown = evaluateHand(knownCards);
  return {
    knownTotal: evalKnown.total,
    hasHiddenUnknown: knownCards.length < cards.length,
  };
}

export function formatCardName(card: Card): string {
  const suitLabels: Record<Suit, string> = {
    spades: '♠',
    hearts: '♥',
    diamonds: '♦',
    clubs: '♣',
  };
  const rank = getCardEffectiveRank(card);
  return `${suitLabels[card.suit]}${rank}`;
}

export function getOpponentMaxSoul(stage: number, difficulty: Difficulty): number {
  const opp = OPPONENTS[stage - 1] ?? OPPONENTS[0];
  if (difficulty === 'easy') return Math.max(2, opp.startingSoul - 1);
  if (difficulty === 'hard') return Math.min(6, opp.startingSoul + 1);
  return opp.startingSoul;
}

export function createOpponentInitialInventory(
  stage: number,
  difficulty: Difficulty,
): Inventory {
  if (difficulty === 'easy') {
    return {
      flashlight: 1,
      labelA: stage >= 3 ? 1 : 0,
      substituteTicket: 1,
      soulChip: 0,
      whiteCard: 0,
    };
  }
  if (difficulty === 'hard') {
    return {
      flashlight: 2,
      labelA: stage >= 2 ? 2 : 1,
      substituteTicket: 1,
      soulChip: stage >= 3 ? 2 : 1,
      whiteCard: 1,
    };
  }
  return {
    flashlight: 1,
    labelA: 1,
    substituteTicket: 1,
    soulChip: 1,
    whiteCard: stage >= 2 ? 1 : 0,
  };
}

export function createInitialInventory(): Inventory {
  return {
    flashlight: 1,
    labelA: 1,
    substituteTicket: 1,
    soulChip: 1,
    whiteCard: 1,
  };
}

export function createInitialGameState(
  rng: () => number = Math.random,
  difficulty: Difficulty = 'normal',
): GameState {
  const firstOpponent = OPPONENTS[0];
  const oppMaxSoul = getOpponentMaxSoul(1, difficulty);
  return {
    stage: 1,
    roundInStage: 1,
    totalRoundsPlayed: 0,
    difficulty,
    phase: 'betting',
    chips: 100,
    opponentChips: firstOpponent.startingChips,
    soul: MAX_SOUL,
    maxSoul: MAX_SOUL,
    opponentSoul: oppMaxSoul,
    opponentMaxSoul: oppMaxSoul,
    currentBet: DEFAULT_BET,
    abyssResetAvailable: true,
    abyssResetTriggeredThisRound: false,
    substituteTicketActive: false,
    soulChipActive: false,
    opponentSubstituteTicketActive: false,
    opponentSoulChipActive: false,
    deck: createDeck(rng),
    playerHand: [],
    dealerHand: [],
    inventory: createInitialInventory(),
    opponentInventory: createOpponentInitialInventory(1, difficulty),
    targetingMode: null,
    lastPeeked: null,
    roundOutcome: null,
    roundMessage: firstOpponent.quoteOpening,
    opponentLastAction: null,
    opponentUsedWhiteCard: false,
    shuffleCount: 1,
    soulRescuedThisRound: false,
    lastVictoryLoot: null,
    gameOverReason: null,
    winsCount: 0,
    itemsPurchasedCount: 0,
    usedItemsHistory: [],
    bestChips: 100,
  };
}

export function shuffleDeck(
  state: GameState,
  rng: () => number = Math.random,
): GameState {
  if (state.phase !== 'betting') return state;
  const nextDeck =
    state.deck.length < 26 ? createDeck(rng) : shuffleCards(state.deck, rng);
  return {
    ...state,
    deck: nextDeck,
    shuffleCount: state.shuffleCount + 1,
    roundMessage: '山札を丁寧にシャッフルしました。',
  };
}

export function setDifficulty(state: GameState, difficulty: Difficulty): GameState {
  if (state.difficulty === difficulty) return state;
  // If still at opening betting state of current stage with untouched opponent Soul, scale opponent stats immediately
  if (
    state.phase === 'betting' &&
    state.roundInStage === 1 &&
    state.opponentSoul === state.opponentMaxSoul
  ) {
    const newMax = getOpponentMaxSoul(state.stage, difficulty);
    return {
      ...state,
      difficulty,
      opponentMaxSoul: newMax,
      opponentSoul: newMax,
      opponentInventory: createOpponentInitialInventory(state.stage, difficulty),
    };
  }
  return {
    ...state,
    difficulty,
  };
}

export function clampBet(bet: number, chips: number): number {
  if (chips <= 0) return 0;
  const minBet = Math.min(10, chips);
  return Math.max(minBet, Math.min(chips, Math.round(bet / 5) * 5 || minBet));
}

function drawFromDeck(
  deck: Card[],
  rng: () => number,
): { card: Card; nextDeck: Card[] } {
  const working = deck.length > 10 ? [...deck] : [...deck, ...createDeck(rng)];
  const card = working.shift()!;
  return { card, nextDeck: working };
}

function decideOpponentBettingTools(
  state: GameState,
  bet: number,
  rng: () => number,
): {
  nextOpponentInventory: Inventory;
  useSubstituteTicket: boolean;
  useSoulChip: boolean;
  actionNotes: string[];
} {
  const inv = { ...state.opponentInventory };
  let useSubstituteTicket = false;
  let useSoulChip = false;
  const actionNotes: string[] = [];

  const diff = state.difficulty;
  const subChance =
    diff === 'easy'
      ? 0.2
      : state.opponentChips <= 65 || bet >= 40 || state.opponentSoul === 1
        ? diff === 'hard'
          ? 0.85
          : 0.6
        : diff === 'hard'
          ? 0.25
          : 0.12;

  if (inv.substituteTicket > 0 && state.opponentChips > 0 && rng() < subChance) {
    inv.substituteTicket -= 1;
    useSubstituteTicket = true;
    actionNotes.push('代替券');
  }

  const needsSoul = state.opponentSoul < state.opponentMaxSoul;
  const soulChance =
    diff === 'easy'
      ? needsSoul
        ? 0.25
        : 0
      : needsSoul
        ? diff === 'hard'
          ? 0.78
          : 0.55
        : diff === 'hard' && state.opponentSoul >= 2 && state.soul <= 3
          ? 0.45
          : 0.18;

  if (inv.soulChip > 0 && rng() < soulChance) {
    inv.soulChip -= 1;
    useSoulChip = true;
    actionNotes.push('ソウルチップ');
  }

  return {
    nextOpponentInventory: inv,
    useSubstituteTicket,
    useSoulChip,
    actionNotes,
  };
}

export function dealRound(
  state: GameState,
  rng: () => number = Math.random,
): GameState {
  if (state.phase !== 'betting') return state;
  const bet = clampBet(state.currentBet, state.chips);
  if (bet <= 0) return state;

  const needsReshuffle = state.deck.length < 26;
  let workingDeck = needsReshuffle ? createDeck(rng) : [...state.deck];
  const take = (isBlind: boolean): Card => {
    const res = drawFromDeck(workingDeck, rng);
    workingDeck = res.nextDeck;
    return { ...res.card, isBlind, peekedByFlashlight: false, hasLabelA: false };
  };

  // Blind Deal: 1st card of both player & dealer is a Vantablack card
  const playerCard1 = take(true);
  const dealerCard1 = take(true);
  const playerCard2 = take(false);
  const dealerCard2 = take(false);

  const oppBetDecision = decideOpponentBettingTools(state, bet, rng);
  const oppActionText =
    oppBetDecision.actionNotes.length > 0
      ? `相手が卓上に「${oppBetDecision.actionNotes.join('」「')}」を賭けました。`
      : null;

  return {
    ...state,
    phase: 'playerTurn',
    currentBet: bet,
    deck: workingDeck,
    playerHand: [playerCard1, playerCard2],
    dealerHand: [dealerCard1, dealerCard2],
    opponentInventory: oppBetDecision.nextOpponentInventory,
    opponentSubstituteTicketActive: oppBetDecision.useSubstituteTicket,
    opponentSoulChipActive: oppBetDecision.useSoulChip,
    opponentLastAction: oppActionText,
    opponentUsedWhiteCard: false,
    shuffleCount: needsReshuffle ? state.shuffleCount + 1 : state.shuffleCount,
    soulRescuedThisRound: false,
    lastVictoryLoot: null,
    targetingMode: null,
    lastPeeked: null,
    roundOutcome: null,
    abyssResetTriggeredThisRound: false,
    roundMessage: 'あなたの番です。カードを引くか、卓上の道具を使えます。',
  };
}

export interface HitResult {
  state: GameState;
  abyssTriggered: boolean;
  busted: boolean;
  fiveCardTriggered: boolean;
}

export function playerHit(
  state: GameState,
  rng: () => number = Math.random,
): HitResult {
  if (state.phase !== 'playerTurn' && state.phase !== 'targeting') {
    return { state, abyssTriggered: false, busted: false, fiveCardTriggered: false };
  }

  const { card, nextDeck } = drawFromDeck(state.deck, rng);
  const newCard: Card = { ...card, isBlind: false };
  const nextHand = [...state.playerHand, newCard];
  const evaluation = evaluateHand(nextHand);

  // Check Abyss Reset (exact 22, once per game)
  if (evaluation.isExact22 && state.abyssResetAvailable) {
    return {
      state: {
        ...state,
        deck: nextDeck,
        playerHand: [],
        abyssResetAvailable: false,
        abyssResetTriggeredThisRound: true,
        targetingMode: null,
        phase: 'playerTurn',
        roundMessage:
          '深淵の特例（アビス・リセット）発動。手札合計22により札をすべて捨て、合計0から引き直します。',
      },
      abyssTriggered: true,
      busted: false,
      fiveCardTriggered: false,
    };
  }

  if (evaluation.isBust) {
    // Reveal all cards and resolve loss immediately
    const revealedPlayer = nextHand.map((c) => ({ ...c, isBlind: false }));
    const revealedDealer = state.dealerHand.map((c) => ({ ...c, isBlind: false }));
    const resolved = resolveOutcome({
      ...state,
      deck: nextDeck,
      playerHand: revealedPlayer,
      dealerHand: revealedDealer,
      targetingMode: null,
    });
    return { state: resolved, abyssTriggered: false, busted: true, fiveCardTriggered: false };
  }

  if (evaluation.isFiveCard) {
    // Five Card (5 cards total including Vantablack card, <= 21) wins unconditionally
    const revealedPlayer = nextHand.map((c) => ({ ...c, isBlind: false }));
    const revealedDealer = state.dealerHand.map((c) => ({ ...c, isBlind: false }));
    const resolved = resolveOutcome({
      ...state,
      deck: nextDeck,
      playerHand: revealedPlayer,
      dealerHand: revealedDealer,
      targetingMode: null,
    });
    return { state: resolved, abyssTriggered: false, busted: false, fiveCardTriggered: true };
  }

  return {
    state: {
      ...state,
      deck: nextDeck,
      playerHand: nextHand,
      targetingMode: null,
      phase: 'playerTurn',
      roundMessage: `「${formatCardName(newCard)}」を引きました。`,
    },
    abyssTriggered: false,
    busted: false,
    fiveCardTriggered: false,
  };
}

export function playerStand(
  state: GameState,
  rng: () => number = Math.random,
): GameState {
  if (state.phase !== 'playerTurn' && state.phase !== 'targeting') return state;

  // Reveal blind cards as showdown & AI turn begin
  const revealedPlayer = state.playerHand.map((c) => ({ ...c, isBlind: false }));
  const playerEval = evaluateHand(revealedPlayer);
  let workingDealer = state.dealerHand.map((c) => ({ ...c, isBlind: false }));
  let workingDeck = [...state.deck];
  const oppInv = { ...state.opponentInventory };
  let nextOppChips = state.opponentChips;
  const oppActions: string[] = [];

  if (state.opponentSubstituteTicketActive) oppActions.push('代替券');
  if (state.opponentSoulChipActive) oppActions.push('ソウルチップ');

  const diff = state.difficulty;
  let knownDeckTop: Card | null = null;

  // 1. Opponent AI Tactical Flashlight (peek deckTop before deciding draw/labelA)
  if (oppInv.flashlight > 0) {
    const dEval = evaluateHand(workingDealer);
    const useFlashChance = diff === 'easy' ? 0.2 : diff === 'normal' ? 0.55 : 0.9;
    const wantsPeek =
      diff === 'easy' ||
      (dEval.total >= 11 && dEval.total <= 16) ||
      (!playerEval.isBust && dEval.total < playerEval.total);
    if (wantsPeek && workingDeck.length > 0 && rng() < useFlashChance) {
      oppInv.flashlight -= 1;
      knownDeckTop = workingDeck[0];
      oppActions.push('懐中電灯');
    }
  }

  // 2. Opponent AI Label "A" (rewrite a weak or mismatching card into Ace for 18-21)
  if (oppInv.labelA > 0) {
    const currentEval = evaluateHand(workingDealer);
    let bestIdx = -1;
    let bestScore = currentEval.total;

    workingDealer.forEach((c, idx) => {
      if (c.hasLabelA || getCardEffectiveRank(c) === 'A') return;
      const trial = workingDealer.map((item, j) =>
        j === idx ? { ...item, hasLabelA: true } : item,
      );
      const trialEval = evaluateHand(trial);
      if (trialEval.isBust) return;
      const beatsPlayer =
        !playerEval.isBust &&
        trialEval.total >= playerEval.total &&
        (currentEval.total < playerEval.total || currentEval.isBust);
      const bigUpgrade = trialEval.total >= 18 && trialEval.total > bestScore;
      if (beatsPlayer || bigUpgrade) {
        bestScore = trialEval.total;
        bestIdx = idx;
      }
    });

    const labelChance = diff === 'easy' ? 0.25 : diff === 'normal' ? 0.72 : 1.0;
    if (bestIdx !== -1 && rng() < labelChance) {
      workingDealer = workingDealer.map((c, idx) =>
        idx === bestIdx ? { ...c, hasLabelA: true } : c,
      );
      oppInv.labelA -= 1;
      oppActions.push('レッテル「A」');
    }
  }

  // 3. Opponent AI Pure White Card (emergency round skip when facing likely Soul loss)
  if (oppInv.whiteCard > 0 && nextOppChips >= WHITE_CARD_CHIP_COST && !playerEval.isBust) {
    const curEval = evaluateHand(workingDealer);
    const inDanger =
      playerEval.total >= 19 &&
      curEval.total < playerEval.total &&
      curEval.total >= 13 &&
      curEval.total <= 16;
    const whiteChance =
      diff === 'easy'
        ? 0
        : diff === 'normal'
          ? state.opponentSoul === 1
            ? 0.55
            : 0.22
          : state.opponentSoul <= 2 || state.opponentSoulChipActive
            ? 0.8
            : 0.35;

    if (inDanger && rng() < whiteChance) {
      oppInv.whiteCard -= 1;
      nextOppChips = Math.max(0, nextOppChips - WHITE_CARD_CHIP_COST);
      // Refund unused betting tools since round was skipped
      if (state.opponentSubstituteTicketActive) oppInv.substituteTicket += 1;
      if (state.opponentSoulChipActive) oppInv.soulChip += 1;

      const refundedPlayerInv: Inventory = {
        ...state.inventory,
        substituteTicket: state.substituteTicketActive
          ? state.inventory.substituteTicket + 1
          : state.inventory.substituteTicket,
        soulChip: state.soulChipActive
          ? state.inventory.soulChip + 1
          : state.inventory.soulChip,
      };

      return {
        ...state,
        phase: 'roundEnd',
        deck: workingDeck,
        playerHand: revealedPlayer,
        dealerHand: workingDealer,
        inventory: refundedPlayerInv,
        opponentInventory: oppInv,
        opponentChips: nextOppChips,
        substituteTicketActive: false,
        soulChipActive: false,
        opponentSubstituteTicketActive: false,
        opponentSoulChipActive: false,
        targetingMode: null,
        roundOutcome: 'skipped',
        totalRoundsPlayed: state.totalRoundsPlayed + 1,
        opponentLastAction: '相手が「白いカード」を使用し、この局を強制スキップしました。',
        opponentUsedWhiteCard: true,
        roundMessage:
          '相手が純白の札を掲げました。98.1%の白光によりこの局は引き分け扱いとなります。',
      };
    }
  }

  // 4. Opponent AI Blackjack Hit/Stand Loop (scaled by difficulty & knownDeckTop)
  for (let safety = 0; safety < 8; safety++) {
    const evalNow = evaluateHand(workingDealer);
    if (evalNow.isBust || evalNow.isFiveCard) break;

    let shouldHit = false;
    if (diff === 'easy') {
      shouldHit = evalNow.total < 17;
    } else if (diff === 'normal') {
      if (evalNow.total < 17) {
        shouldHit = true;
      } else if (!playerEval.isBust && evalNow.total < playerEval.total && evalNow.total <= 17) {
        shouldHit = rng() < 0.6;
      }
    } else {
      // Hard AI: reads player's standing hand and avoids suicidal hits if deckTop was peeked
      if (playerEval.isBust) {
        shouldHit = evalNow.total < 17;
      } else if (evalNow.total > playerEval.total) {
        shouldHit = false;
      } else if (evalNow.total < playerEval.total) {
        shouldHit = evalNow.total < 21;
      } else {
        // Tied with player: hit on weak tie <= 16, stand on >= 17
        shouldHit = evalNow.total <= 16;
      }

      if (shouldHit && knownDeckTop) {
        const projected = evaluateHand([...workingDealer, { ...knownDeckTop, isBlind: false }]);
        if (projected.isBust && evalNow.total >= 12) {
          shouldHit = false;
        }
      }
    }

    if (!shouldHit) break;
    const res = drawFromDeck(workingDeck, rng);
    workingDeck = res.nextDeck;
    workingDealer = [...workingDealer, { ...res.card, isBlind: false }];
    knownDeckTop = null;
  }

  const actionSummary =
    oppActions.length > 0
      ? `相手はこの局で「${oppActions.join('」「')}」を使用しました。`
      : null;

  return resolveOutcome({
    ...state,
    deck: workingDeck,
    playerHand: revealedPlayer,
    dealerHand: workingDealer,
    opponentInventory: oppInv,
    opponentChips: nextOppChips,
    opponentLastAction: actionSummary,
    opponentUsedWhiteCard: false,
    targetingMode: null,
  });
}

export interface OutcomeResolutionMeta {
  soulRecovered: boolean;
  ticketProtectedLoss: boolean;
  isNaturalBlackjack: boolean;
  playerTotal: number;
}

export function resolveOutcome(state: GameState): GameState {
  const playerEval = evaluateHand(state.playerHand);
  const dealerEval = evaluateHand(state.dealerHand);
  const opponent = OPPONENTS[state.stage - 1] ?? OPPONENTS[0];

  let outcome: 'win' | 'blackjack' | 'fiveCard' | 'lose' | 'push';
  if (playerEval.isBust) {
    outcome = 'lose';
  } else if (playerEval.isFiveCard && !dealerEval.isFiveCard) {
    outcome = 'fiveCard';
  } else if (!playerEval.isFiveCard && dealerEval.isFiveCard) {
    outcome = 'lose';
  } else if (playerEval.isFiveCard && dealerEval.isFiveCard) {
    if (playerEval.total > dealerEval.total) outcome = 'fiveCard';
    else if (playerEval.total < dealerEval.total) outcome = 'lose';
    else outcome = 'push';
  } else if (dealerEval.isBust) {
    outcome = playerEval.isBlackjack ? 'blackjack' : 'win';
  } else if (playerEval.isBlackjack && !dealerEval.isBlackjack) {
    outcome = 'blackjack';
  } else if (!playerEval.isBlackjack && dealerEval.isBlackjack) {
    outcome = 'lose';
  } else if (playerEval.total > dealerEval.total) {
    outcome = 'win';
  } else if (playerEval.total < dealerEval.total) {
    outcome = 'lose';
  } else {
    outcome = 'push';
  }

  let nextChips = state.chips;
  let nextOpponentChips = state.opponentChips;
  let nextSoul = state.soul;
  let nextOpponentSoul = state.opponentSoul;
  let message = '';

  if (isWinOutcome(outcome)) {
    const payout = state.currentBet;
    nextChips += payout;
    if (!state.opponentSubstituteTicketActive) {
      nextOpponentChips = Math.max(0, nextOpponentChips - payout);
    }

    const oppSoulLoss = state.opponentSoulChipActive ? 2 : 1;
    nextOpponentSoul = Math.max(0, nextOpponentSoul - oppSoulLoss);

    const winLabel =
      outcome === 'fiveCard'
        ? `ファイブカード達成（5枚・合計${playerEval.total}）で無条件勝利。チップ+${payout}`
        : outcome === 'blackjack'
          ? `ブラックジャック（絵札＋A）勝利。チップ+${payout}`
          : `勝利。チップ+${payout}`;

    const parts: string[] = [winLabel, `相手のソウル-${oppSoulLoss}`];
    if (state.soulChipActive) {
      nextSoul = Math.min(state.maxSoul, nextSoul + 1);
      parts.push('あなたのソウル+1回復');
    }
    if (state.opponentSubstituteTicketActive) {
      parts.push('相手は代替券でチップを防衛');
    }
    message = `${parts.join('、')}。`;
  } else if (outcome === 'lose') {
    const soulDamage = state.soulChipActive ? 2 : 1;
    nextSoul = Math.max(0, nextSoul - soulDamage);
    if (state.opponentSoulChipActive) {
      nextOpponentSoul = Math.min(state.opponentMaxSoul, nextOpponentSoul + 1);
    }

    const losePrefix =
      !playerEval.isBust && dealerEval.isFiveCard
        ? `相手のファイブカード（5枚・合計${dealerEval.total}）により敗北`
        : !playerEval.isBust && dealerEval.isBlackjack && playerEval.total === 21
          ? '相手のブラックジャック（絵札＋A）により敗北'
          : '敗北';

    if (state.substituteTicketActive) {
      message = `${losePrefix}（ソウル-${soulDamage}）。代替券によりチップは失われませんでした。`;
    } else {
      nextChips = Math.max(0, nextChips - state.currentBet);
      nextOpponentChips += state.currentBet;
      message = state.soulChipActive
        ? `${losePrefix}。チップ-${state.currentBet}、ソウルチップの反動でソウル-${soulDamage}。`
        : `${losePrefix}。チップ-${state.currentBet}、ソウル-${soulDamage}。`;
    }
    if (state.opponentSoulChipActive) {
      message += ' 相手はソウルチップで魂を1回復。';
    }
  } else {
    message = '引き分け（プッシュ）。チップとソウルに変動はありません。';
  }

  // If out of chips while having spare Soul (> 1), automatically trade 1 Soul for 50 Chips
  let soulRescued = false;
  if (nextChips <= 0 && nextSoul > 1) {
    nextSoul -= 1;
    nextChips = SOUL_EXCHANGE_CHIPS;
    soulRescued = true;
    message += ` チップが尽きたため、ソウルを1つ捧げてチップ${SOUL_EXCHANGE_CHIPS}枚を手に入れました。`;
  }

  let nextPhase: GameState['phase'] = 'roundEnd';
  let gameOverReason: GameState['gameOverReason'] = null;
  let lastVictoryLoot: GameState['lastVictoryLoot'] = null;

  if (nextSoul <= 0) {
    nextPhase = 'gameOver';
    gameOverReason = 'soul';
    message = 'ソウルが尽き、すべてが99.965%の闇に呑まれました。';
  } else if (nextChips <= 0) {
    nextPhase = 'gameOver';
    gameOverReason = 'chips';
    message = '手元のチップが尽き、引き換えに捧げる余分なソウルも残っていません。';
  } else if (nextOpponentSoul <= 0) {
    const confiscatedChips = nextOpponentChips;
    const bonusChips = getStageVictoryBonus(state.stage);
    nextChips += confiscatedChips + bonusChips;
    nextOpponentChips = 0;
    lastVictoryLoot = { confiscatedChips, bonusChips };

    const lootNote =
      confiscatedChips > 0
        ? `相手の残りチップ${confiscatedChips}枚をすべて徴収し、勝利報酬+${bonusChips}チップを獲得しました。`
        : `勝利報酬+${bonusChips}チップを獲得しました。`;

    if (state.stage >= OPPONENTS.length) {
      nextPhase = 'victory';
      message = `${opponent.nameJa}の魂をすべて奪い、漆黒の夜をすべて制しました。${lootNote}`;
    } else {
      nextPhase = 'stageClear';
      message = `${opponent.nameJa}のソウルをすべて奪いました。${lootNote}`;
    }
  }

  return {
    ...state,
    phase: nextPhase,
    chips: nextChips,
    opponentChips: nextOpponentChips,
    soul: nextSoul,
    opponentSoul: nextOpponentSoul,
    soulRescuedThisRound: soulRescued,
    lastVictoryLoot,
    roundOutcome: outcome,
    roundMessage: message,
    gameOverReason,
    totalRoundsPlayed: state.totalRoundsPlayed + 1,
    winsCount: isWinOutcome(outcome) ? state.winsCount + 1 : state.winsCount,
    bestChips: Math.max(state.bestChips, nextChips),
    currentBet: clampBet(state.currentBet, nextChips),
  };
}

function recordUsedItem(history: ItemId[], item: ItemId): ItemId[] {
  return history.includes(item) ? history : [...history, item];
}

export function toggleBettingItem(
  state: GameState,
  item: 'substituteTicket' | 'soulChip',
): GameState {
  if (state.phase !== 'betting') return state;
  if (item === 'substituteTicket') {
    if (state.substituteTicketActive) {
      return {
        ...state,
        substituteTicketActive: false,
        inventory: {
          ...state.inventory,
          substituteTicket: state.inventory.substituteTicket + 1,
        },
        roundMessage: '代替券をテーブルに戻しました。',
      };
    }
    if (state.inventory.substituteTicket <= 0) return state;
    return {
      ...state,
      substituteTicketActive: true,
      inventory: {
        ...state.inventory,
        substituteTicket: state.inventory.substituteTicket - 1,
      },
      usedItemsHistory: recordUsedItem(state.usedItemsHistory, 'substituteTicket'),
      roundMessage: '代替券をベット枠に置きました。負けてもチップを失いません。',
    };
  }

  // Soul Chip
  if (state.soulChipActive) {
    return {
      ...state,
      soulChipActive: false,
      inventory: {
        ...state.inventory,
        soulChip: state.inventory.soulChip + 1,
      },
      roundMessage: 'ソウルチップをテーブルに戻しました。',
    };
  }
  if (state.inventory.soulChip <= 0) return state;
  return {
    ...state,
    soulChipActive: true,
    inventory: {
      ...state.inventory,
      soulChip: state.inventory.soulChip - 1,
    },
    usedItemsHistory: recordUsedItem(state.usedItemsHistory, 'soulChip'),
    roundMessage: 'ソウルチップを賭けました。勝てばソウル+1、負ければ-2。',
  };
}

export function startItemTargeting(state: GameState, item: 'flashlight' | 'labelA'): GameState {
  if (state.phase !== 'playerTurn' && state.phase !== 'targeting') return state;
  if (state.inventory[item] <= 0) return state;

  if (state.phase === 'targeting' && state.targetingMode === item) {
    return {
      ...state,
      phase: 'playerTurn',
      targetingMode: null,
      roundMessage: '道具の使用をキャンセルしました。',
    };
  }

  return {
    ...state,
    phase: 'targeting',
    targetingMode: item,
    roundMessage:
      item === 'flashlight'
        ? '懐中電灯：自分の伏せ札・相手の伏せ札・中央の山札のいずれかをクリックしてください。'
        : 'レッテル「A」：自分の手札から「A」に書き換える札を1枚クリックしてください。',
  };
}

export function cancelTargeting(state: GameState): GameState {
  if (state.phase !== 'targeting') return state;
  return {
    ...state,
    phase: 'playerTurn',
    targetingMode: null,
    roundMessage: '操作に戻りました。',
  };
}

export function applyFlashlight(
  state: GameState,
  target: 'playerBlind' | 'dealerBlind' | 'deckTop',
): GameState {
  if (state.phase !== 'targeting' || state.targetingMode !== 'flashlight') return state;
  if (state.inventory.flashlight <= 0) return state;

  let peekedCard: Card | null = null;
  let nextPlayerHand = state.playerHand;
  let nextDealerHand = state.dealerHand;

  if (target === 'playerBlind') {
    const idx = state.playerHand.findIndex((c) => c.isBlind);
    if (idx === -1) return state;
    peekedCard = { ...state.playerHand[idx], peekedByFlashlight: true };
    nextPlayerHand = state.playerHand.map((c, i) => (i === idx ? peekedCard! : c));
  } else if (target === 'dealerBlind') {
    const idx = state.dealerHand.findIndex((c) => c.isBlind);
    if (idx === -1) return state;
    peekedCard = { ...state.dealerHand[idx], peekedByFlashlight: true };
    nextDealerHand = state.dealerHand.map((c, i) => (i === idx ? peekedCard! : c));
  } else if (target === 'deckTop') {
    if (state.deck.length === 0) return state;
    peekedCard = { ...state.deck[0], peekedByFlashlight: true };
  }

  if (!peekedCard) return state;

  const targetLabel =
    target === 'playerBlind'
      ? '自分の伏せ札'
      : target === 'dealerBlind'
        ? '相手の伏せ札'
        : '山札の一番上';

  return {
    ...state,
    phase: 'playerTurn',
    targetingMode: null,
    playerHand: nextPlayerHand,
    dealerHand: nextDealerHand,
    inventory: {
      ...state.inventory,
      flashlight: state.inventory.flashlight - 1,
    },
    lastPeeked: { target, card: peekedCard },
    usedItemsHistory: recordUsedItem(state.usedItemsHistory, 'flashlight'),
    roundMessage: `懐中電灯が${targetLabel}を照らした：正体は「${formatCardName(peekedCard)}」。`,
  };
}

export function applyLabelA(state: GameState, cardId: string): GameState {
  if (state.phase !== 'targeting' || state.targetingMode !== 'labelA') return state;
  if (state.inventory.labelA <= 0) return state;

  const idx = state.playerHand.findIndex((c) => c.id === cardId);
  if (idx === -1) return state;

  const nextHand = state.playerHand.map((c, i) =>
    i === idx ? { ...c, hasLabelA: true, isBlind: false } : c,
  );
  const evalAfter = evaluateHand(nextHand);

  return {
    ...state,
    phase: 'playerTurn',
    targetingMode: null,
    playerHand: nextHand,
    inventory: {
      ...state.inventory,
      labelA: state.inventory.labelA - 1,
    },
    usedItemsHistory: recordUsedItem(state.usedItemsHistory, 'labelA'),
    roundMessage: `手札の札に「A」のレッテルを貼りました（現在の合計：${evalAfter.total}）。`,
  };
}

export function usePureWhiteCard(state: GameState): GameState {
  if (state.phase !== 'betting' && state.phase !== 'playerTurn' && state.phase !== 'targeting') {
    return state;
  }
  if (state.inventory.whiteCard <= 0) return state;

  const chipPenalty = Math.min(state.chips, WHITE_CARD_CHIP_COST);
  let nextChips = Math.max(0, state.chips - chipPenalty);
  let nextSoul = state.soul;
  let soulRescued = false;
  const nextInventory: Inventory = {
    ...state.inventory,
    whiteCard: state.inventory.whiteCard - 1,
    // Refund unused betting tools if round hadn't resolved yet
    substituteTicket: state.substituteTicketActive
      ? state.inventory.substituteTicket + 1
      : state.inventory.substituteTicket,
    soulChip: state.soulChipActive
      ? state.inventory.soulChip + 1
      : state.inventory.soulChip,
  };

  if (nextChips <= 0 && nextSoul > 1) {
    nextSoul -= 1;
    nextChips = SOUL_EXCHANGE_CHIPS;
    soulRescued = true;
  }

  if (nextChips <= 0) {
    return {
      ...state,
      phase: 'gameOver',
      chips: 0,
      inventory: nextInventory,
      substituteTicketActive: false,
      soulChipActive: false,
      soulRescuedThisRound: false,
      targetingMode: null,
      roundOutcome: 'skipped',
      gameOverReason: 'chips',
      usedItemsHistory: recordUsedItem(state.usedItemsHistory, 'whiteCard'),
      roundMessage: '白いカードの代償を支払い、チップも引き換えのソウルも尽きました。',
    };
  }

  return {
    ...state,
    phase: 'roundEnd',
    chips: nextChips,
    soul: nextSoul,
    inventory: nextInventory,
    substituteTicketActive: false,
    soulChipActive: false,
    soulRescuedThisRound: soulRescued,
    targetingMode: null,
    roundOutcome: 'skipped',
    totalRoundsPlayed: state.totalRoundsPlayed + 1,
    currentBet: clampBet(state.currentBet, nextChips),
    usedItemsHistory: recordUsedItem(state.usedItemsHistory, 'whiteCard'),
    roundMessage: soulRescued
      ? `98.1%の白光で局を見送り、尽きたチップの代わりにソウル1つと引き換えに${SOUL_EXCHANGE_CHIPS}チップを得ました。`
      : `98.1%の白光が卓を覆い、このラウンドをスキップしました（チップ-${chipPenalty}）。`,
  };
}

export function openShop(state: GameState): GameState {
  if (state.phase !== 'roundEnd') return state;
  return {
    ...state,
    phase: 'shop',
    roundMessage: '次の夜に備えて、卓上の道具を補充できます。',
  };
}

export function buyShopItem(state: GameState, item: ItemId): GameState {
  if (state.phase !== 'shop') return state;
  const meta = ITEM_CATALOG[item];
  if (state.chips <= meta.price) {
    // Keep at least 10 chips if possible, or allow spending down to 10 so player isn't soft-locked at 0 chips in shop!
    if (state.chips - meta.price < 10) {
      return {
        ...state,
        roundMessage: '次の勝負に賭ける最低限のチップ（10枚）を残す必要があります。',
      };
    }
  }
  if (state.chips - meta.price < 10) {
    return {
      ...state,
      roundMessage: '次の勝負に賭ける最低限のチップ（10枚）を残す必要があります。',
    };
  }

  return {
    ...state,
    chips: state.chips - meta.price,
    inventory: {
      ...state.inventory,
      [item]: state.inventory[item] + 1,
    },
    itemsPurchasedCount: state.itemsPurchasedCount + 1,
    currentBet: clampBet(state.currentBet, state.chips - meta.price),
    roundMessage: `${meta.nameJa}を購入しました。`,
  };
}

function opponentRestockBetweenRounds(
  state: GameState,
  rng: () => number,
): { nextOpponentChips: number; nextOpponentInventory: Inventory } {
  const inv = { ...state.opponentInventory };
  let chips = state.opponentChips;
  if (state.difficulty === 'easy') {
    return { nextOpponentChips: chips, nextOpponentInventory: inv };
  }

  const buyChance = state.difficulty === 'hard' ? 0.72 : 0.38;
  if (chips >= 60 && rng() < buyChance) {
    const priority: ItemId[] =
      state.opponentSoul < state.opponentMaxSoul
        ? ['soulChip', 'labelA', 'flashlight', 'substituteTicket', 'whiteCard']
        : ['labelA', 'flashlight', 'substituteTicket', 'soulChip', 'whiteCard'];

    for (const item of priority) {
      const price = ITEM_CATALOG[item].price;
      if (inv[item] === 0 && chips - price >= 20) {
        inv[item] += 1;
        chips -= price;
        break;
      }
    }
  }

  return { nextOpponentChips: chips, nextOpponentInventory: inv };
}

export function proceedNextRound(
  state: GameState,
  rng: () => number = Math.random,
): GameState {
  if (state.phase !== 'shop' && state.phase !== 'roundEnd') return state;
  const opponent = OPPONENTS[state.stage - 1] ?? OPPONENTS[0];
  const restock = opponentRestockBetweenRounds(state, rng);
  const needsReshuffle = state.deck.length < 26;
  const nextDeck = needsReshuffle ? createDeck(rng) : state.deck;
  let nextChips = state.chips;
  let nextSoul = state.soul;
  let soulRescued = false;
  if (nextChips <= 0 && nextSoul > 1) {
    nextSoul -= 1;
    nextChips = SOUL_EXCHANGE_CHIPS;
    soulRescued = true;
  }

  return {
    ...state,
    phase: 'betting',
    roundInStage: state.roundInStage + 1,
    chips: nextChips,
    soul: nextSoul,
    opponentChips: restock.nextOpponentChips,
    opponentInventory: restock.nextOpponentInventory,
    playerHand: [],
    dealerHand: [],
    substituteTicketActive: false,
    soulChipActive: false,
    opponentSubstituteTicketActive: false,
    opponentSoulChipActive: false,
    targetingMode: null,
    lastPeeked: null,
    roundOutcome: null,
    opponentLastAction: null,
    opponentUsedWhiteCard: false,
    soulRescuedThisRound: soulRescued,
    lastVictoryLoot: null,
    shuffleCount: needsReshuffle ? state.shuffleCount + 1 : state.shuffleCount,
    abyssResetTriggeredThisRound: false,
    deck: nextDeck,
    currentBet: clampBet(state.currentBet, nextChips),
    roundMessage: needsReshuffle
      ? `${opponent.nameJa}との第${state.roundInStage + 1}局。山札をシャッフルしました。`
      : `${opponent.nameJa}との第${state.roundInStage + 1}局。賭け金を決めてください。`,
  };
}

export function advanceToNextStage(
  state: GameState,
  rng: () => number = Math.random,
): GameState {
  if (state.phase !== 'stageClear') return state;
  const nextStage = Math.min(OPPONENTS.length, state.stage + 1);
  const nextOpp = OPPONENTS[nextStage - 1];
  const oppMaxSoul = getOpponentMaxSoul(nextStage, state.difficulty);
  return {
    ...state,
    stage: nextStage,
    roundInStage: 1,
    phase: 'betting',
    opponentChips: nextOpp.startingChips,
    opponentSoul: oppMaxSoul,
    opponentMaxSoul: oppMaxSoul,
    opponentInventory: createOpponentInitialInventory(nextStage, state.difficulty),
    playerHand: [],
    dealerHand: [],
    substituteTicketActive: false,
    soulChipActive: false,
    opponentSubstituteTicketActive: false,
    opponentSoulChipActive: false,
    targetingMode: null,
    lastPeeked: null,
    roundOutcome: null,
    opponentLastAction: null,
    opponentUsedWhiteCard: false,
    soulRescuedThisRound: false,
    lastVictoryLoot: null,
    shuffleCount: state.shuffleCount + 1,
    abyssResetTriggeredThisRound: false,
    deck: createDeck(rng),
    currentBet: clampBet(state.currentBet, state.chips),
    roundMessage: nextOpp.quoteOpening,
  };
}
