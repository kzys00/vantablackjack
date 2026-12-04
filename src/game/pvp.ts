import {
  clampBet,
  createDeck,
  createInitialInventory,
  evaluateHand,
  formatCardName,
  isWinOutcome,
  ITEM_CATALOG,
  MAX_SOUL,
  DEFAULT_BET,
  shuffleCards,
  SOUL_EXCHANGE_CHIPS,
  WHITE_CARD_CHIP_COST,
} from './rules';
import {
  Card,
  GameState,
  Inventory,
  ItemId,
  PeekedInfo,
  RoundOutcome,
  TargetingMode,
} from './types';

export type PvpRole = 'host' | 'guest';
export type PvpMatchMode = 'quickplay' | 'room';
export type PvpPhase = 'betting' | 'playing' | 'roundEnd' | 'matchEnd';

export interface PvpSeatState {
  name: string;
  chips: number;
  soul: number;
  maxSoul: number;
  currentBet: number;
  betLocked: boolean;
  stood: boolean;
  abyssResetAvailable: boolean;
  abyssResetTriggeredThisRound: boolean;
  substituteTicketActive: boolean;
  soulChipActive: boolean;
  inventory: Inventory;
  hand: Card[];
  peekedCardIds: string[];
  lastPeeked: PeekedInfo | null;
  soulRescuedThisRound: boolean;
  readyForNextRound: boolean;
  rematchRequested: boolean;
  winsCount: number;
  itemsPurchasedCount: number;
  usedItemsHistory: ItemId[];
  bestChips: number;
}

export interface PvpMatchState {
  mode: PvpMatchMode;
  roomCode: string | null;
  roundInMatch: number;
  totalRoundsPlayed: number;
  startingTurn: PvpRole;
  activeTurn: PvpRole | null;
  phase: PvpPhase;
  deck: Card[];
  shuffleCount: number;
  host: PvpSeatState;
  guest: PvpSeatState;
  hostMessage: string;
  guestMessage: string;
  hostActionNote: string | null;
  guestActionNote: string | null;
  roundOutcomeForHost: RoundOutcome;
  roundOutcomeForGuest: RoundOutcome;
  whiteCardUsedBy: PvpRole | null;
  matchWinner: PvpRole | null;
  matchEndReason: 'soul' | 'chips' | 'disconnect' | null;
}

export interface PvpWireSnapshot {
  mode: PvpMatchMode;
  roomCode: string | null;
  roundInMatch: number;
  totalRoundsPlayed: number;
  startingTurn: PvpRole;
  activeTurn: PvpRole | null;
  phase: PvpPhase;
  deckCount: number;
  shuffleCount: number;
  host: PvpSeatState;
  guest: PvpSeatState;
  hostMessage: string;
  guestMessage: string;
  hostActionNote: string | null;
  guestActionNote: string | null;
  roundOutcomeForHost: RoundOutcome;
  roundOutcomeForGuest: RoundOutcome;
  whiteCardUsedBy: PvpRole | null;
  matchWinner: PvpRole | null;
  matchEndReason: 'soul' | 'chips' | 'disconnect' | null;
}

export type PvpAction =
  | { type: 'setBet'; bet: number }
  | { type: 'toggleBettingItem'; item: 'substituteTicket' | 'soulChip' }
  | { type: 'shuffle' }
  | { type: 'lockBet' }
  | { type: 'hit' }
  | { type: 'stand' }
  | { type: 'useFlashlight'; target: 'playerBlind' | 'dealerBlind' | 'deckTop' }
  | { type: 'useLabelA'; cardId: string }
  | { type: 'useWhiteCard' }
  | { type: 'buyShopItem'; item: ItemId }
  | { type: 'readyNextRound' }
  | { type: 'requestRematch' };

function createSeat(name: string): PvpSeatState {
  return {
    name,
    chips: 100,
    soul: MAX_SOUL,
    maxSoul: MAX_SOUL,
    currentBet: DEFAULT_BET,
    betLocked: false,
    stood: false,
    abyssResetAvailable: true,
    abyssResetTriggeredThisRound: false,
    substituteTicketActive: false,
    soulChipActive: false,
    inventory: createInitialInventory(),
    hand: [],
    peekedCardIds: [],
    lastPeeked: null,
    soulRescuedThisRound: false,
    readyForNextRound: false,
    rematchRequested: false,
    winsCount: 0,
    itemsPurchasedCount: 0,
    usedItemsHistory: [],
    bestChips: 100,
  };
}

export function createInitialPvpMatch(
  mode: PvpMatchMode,
  roomCode: string | null,
  hostName = 'PLAYER 1',
  guestName = 'PLAYER 2',
  rng: () => number = Math.random,
): PvpMatchState {
  return {
    mode,
    roomCode,
    roundInMatch: 1,
    totalRoundsPlayed: 0,
    startingTurn: 'host',
    activeTurn: null,
    phase: 'betting',
    deck: createDeck(rng),
    shuffleCount: 1,
    host: createSeat(hostName.trim() || 'PLAYER 1'),
    guest: createSeat(guestName.trim() || 'PLAYER 2'),
    hostMessage: '賭け金と道具を決め、「LOCK BET」で開始準備を完了してください。',
    guestMessage: '賭け金と道具を決め、「LOCK BET」で開始準備を完了してください。',
    hostActionNote: null,
    guestActionNote: null,
    roundOutcomeForHost: null,
    roundOutcomeForGuest: null,
    whiteCardUsedBy: null,
    matchWinner: null,
    matchEndReason: null,
  };
}

function otherRole(role: PvpRole): PvpRole {
  return role === 'host' ? 'guest' : 'host';
}

function recordItem(history: ItemId[], item: ItemId): ItemId[] {
  return history.includes(item) ? history : [...history, item];
}

function drawCard(
  deck: Card[],
  rng: () => number,
): { card: Card; nextDeck: Card[] } {
  const working = deck.length > 10 ? [...deck] : [...deck, ...createDeck(rng)];
  const card = working.shift()!;
  return { card, nextDeck: working };
}

function dealPvpRound(
  state: PvpMatchState,
  rng: () => number,
): PvpMatchState {
  const needsReshuffle = state.deck.length < 26;
  let workingDeck = needsReshuffle ? createDeck(rng) : [...state.deck];
  const take = (isBlind: boolean): Card => {
    const res = drawCard(workingDeck, rng);
    workingDeck = res.nextDeck;
    return { ...res.card, isBlind, peekedByFlashlight: false, hasLabelA: false };
  };

  const hostHand = [take(true), take(false)];
  const guestHand = [take(true), take(false)];
  const starter = state.startingTurn;

  return {
    ...state,
    phase: 'playing',
    activeTurn: starter,
    deck: workingDeck,
    shuffleCount: needsReshuffle ? state.shuffleCount + 1 : state.shuffleCount,
    host: {
      ...state.host,
      hand: hostHand,
      stood: false,
      peekedCardIds: [],
      lastPeeked: null,
      abyssResetTriggeredThisRound: false,
      soulRescuedThisRound: false,
      readyForNextRound: false,
    },
    guest: {
      ...state.guest,
      hand: guestHand,
      stood: false,
      peekedCardIds: [],
      lastPeeked: null,
      abyssResetTriggeredThisRound: false,
      soulRescuedThisRound: false,
      readyForNextRound: false,
    },
    hostActionNote: null,
    guestActionNote: null,
    roundOutcomeForHost: null,
    roundOutcomeForGuest: null,
    whiteCardUsedBy: null,
    hostMessage:
      starter === 'host'
        ? 'あなたの先攻です。カードを引くか、卓上の道具を使えます。'
        : `先攻は ${state.guest.name} です。相手の選択を待っています。`,
    guestMessage:
      starter === 'guest'
        ? 'あなたの先攻です。カードを引くか、卓上の道具を使えます。'
        : `先攻は ${state.host.name} です。相手の選択を待っています。`,
  };
}

function applySeatRoundResolution(
  winnerRole: PvpRole | 'push',
  host: PvpSeatState,
  guest: PvpSeatState,
  hostOutcome: RoundOutcome,
  guestOutcome: RoundOutcome,
): {
  nextHost: PvpSeatState;
  nextGuest: PvpSeatState;
  hostMsg: string;
  guestMsg: string;
} {
  let nextHostChips = host.chips;
  let nextGuestChips = guest.chips;
  let nextHostSoul = host.soul;
  let nextGuestSoul = guest.soul;
  let hostRescued = false;
  let guestRescued = false;

  const hostEval = evaluateHand(host.hand);
  const guestEval = evaluateHand(guest.hand);

  const labelForWin = (
    outcome: RoundOutcome,
    total: number,
    bet: number,
  ): string => {
    if (outcome === 'fiveCard') {
      return `ファイブカード達成（5枚・合計${total}）で無条件勝利。チップ+${bet}`;
    }
    if (outcome === 'blackjack') {
      return `ブラックジャック（絵札＋A）勝利。チップ+${bet}`;
    }
    return `勝利。チップ+${bet}`;
  };

  let hostMsg = '';
  let guestMsg = '';

  if (winnerRole === 'host') {
    nextHostChips += host.currentBet;
    if (host.soulChipActive) {
      nextHostSoul = Math.min(host.maxSoul, nextHostSoul + 1);
    }
    const guestSoulLoss = guest.soulChipActive ? 2 : 1;
    nextGuestSoul = Math.max(0, nextGuestSoul - guestSoulLoss);
    if (!guest.substituteTicketActive) {
      nextGuestChips = Math.max(0, nextGuestChips - guest.currentBet);
    }

    const hostParts = [
      labelForWin(hostOutcome, hostEval.total, host.currentBet),
      `相手のソウル-${guestSoulLoss}`,
    ];
    if (host.soulChipActive) hostParts.push('あなたのソウル+1回復');
    if (guest.substituteTicketActive) hostParts.push('相手は代替券でチップを防衛');
    hostMsg = `${hostParts.join('、')}。`;

    const guestLosePrefix =
      !guestEval.isBust && hostEval.isFiveCard
        ? `相手のファイブカード（5枚・合計${hostEval.total}）により敗北`
        : !guestEval.isBust && hostEval.isBlackjack && guestEval.total === 21
          ? '相手のブラックジャック（絵札＋A）により敗北'
          : '敗北';
    guestMsg = guest.substituteTicketActive
      ? `${guestLosePrefix}（ソウル-${guestSoulLoss}）。代替券によりチップは失われませんでした。`
      : `${guestLosePrefix}。チップ-${guest.currentBet}、ソウル-${guestSoulLoss}。`;
  } else if (winnerRole === 'guest') {
    nextGuestChips += guest.currentBet;
    if (guest.soulChipActive) {
      nextGuestSoul = Math.min(guest.maxSoul, nextGuestSoul + 1);
    }
    const hostSoulLoss = host.soulChipActive ? 2 : 1;
    nextHostSoul = Math.max(0, nextHostSoul - hostSoulLoss);
    if (!host.substituteTicketActive) {
      nextHostChips = Math.max(0, nextHostChips - host.currentBet);
    }

    const guestParts = [
      labelForWin(guestOutcome, guestEval.total, guest.currentBet),
      `相手のソウル-${hostSoulLoss}`,
    ];
    if (guest.soulChipActive) guestParts.push('あなたのソウル+1回復');
    if (host.substituteTicketActive) guestParts.push('相手は代替券でチップを防衛');
    guestMsg = `${guestParts.join('、')}。`;

    const hostLosePrefix =
      !hostEval.isBust && guestEval.isFiveCard
        ? `相手のファイブカード（5枚・合計${guestEval.total}）により敗北`
        : !hostEval.isBust && guestEval.isBlackjack && hostEval.total === 21
          ? '相手のブラックジャック（絵札＋A）により敗北'
          : '敗北';
    hostMsg = host.substituteTicketActive
      ? `${hostLosePrefix}（ソウル-${hostSoulLoss}）。代替券によりチップは失われませんでした。`
      : `${hostLosePrefix}。チップ-${host.currentBet}、ソウル-${hostSoulLoss}。`;
  } else {
    hostMsg = '引き分け（プッシュ）。チップとソウルに変動はありません。';
    guestMsg = '引き分け（プッシュ）。チップとソウルに変動はありません。';
  }

  if (nextHostChips <= 0 && nextHostSoul > 1) {
    nextHostSoul -= 1;
    nextHostChips = SOUL_EXCHANGE_CHIPS;
    hostRescued = true;
    hostMsg += ` チップが尽きたため、ソウルを1つ捧げてチップ${SOUL_EXCHANGE_CHIPS}枚を得ました。`;
  }
  if (nextGuestChips <= 0 && nextGuestSoul > 1) {
    nextGuestSoul -= 1;
    nextGuestChips = SOUL_EXCHANGE_CHIPS;
    guestRescued = true;
    guestMsg += ` チップが尽きたため、ソウルを1つ捧げてチップ${SOUL_EXCHANGE_CHIPS}枚を得ました。`;
  }

  return {
    nextHost: {
      ...host,
      chips: nextHostChips,
      soul: nextHostSoul,
      soulRescuedThisRound: hostRescued,
      winsCount: winnerRole === 'host' ? host.winsCount + 1 : host.winsCount,
      bestChips: Math.max(host.bestChips, nextHostChips),
      currentBet: clampBet(host.currentBet, nextHostChips),
      readyForNextRound: false,
      rematchRequested: false,
    },
    nextGuest: {
      ...guest,
      chips: nextGuestChips,
      soul: nextGuestSoul,
      soulRescuedThisRound: guestRescued,
      winsCount: winnerRole === 'guest' ? guest.winsCount + 1 : guest.winsCount,
      bestChips: Math.max(guest.bestChips, nextGuestChips),
      currentBet: clampBet(guest.currentBet, nextGuestChips),
      readyForNextRound: false,
      rematchRequested: false,
    },
    hostMsg,
    guestMsg,
  };
}

function resolvePvpShowdown(state: PvpMatchState): PvpMatchState {
  const revealedHost: PvpSeatState = {
    ...state.host,
    hand: state.host.hand.map((c) => ({ ...c, isBlind: false })),
  };
  const revealedGuest: PvpSeatState = {
    ...state.guest,
    hand: state.guest.hand.map((c) => ({ ...c, isBlind: false })),
  };

  const hEval = evaluateHand(revealedHost.hand);
  const gEval = evaluateHand(revealedGuest.hand);

  let winner: PvpRole | 'push' = 'push';
  let hostOutcome: RoundOutcome = 'push';
  let guestOutcome: RoundOutcome = 'push';

  if (hEval.isBust && !gEval.isBust) {
    winner = 'guest';
    hostOutcome = 'lose';
    guestOutcome = gEval.isFiveCard ? 'fiveCard' : gEval.isBlackjack ? 'blackjack' : 'win';
  } else if (gEval.isBust && !hEval.isBust) {
    winner = 'host';
    guestOutcome = 'lose';
    hostOutcome = hEval.isFiveCard ? 'fiveCard' : hEval.isBlackjack ? 'blackjack' : 'win';
  } else if (hEval.isFiveCard && !gEval.isFiveCard) {
    winner = 'host';
    hostOutcome = 'fiveCard';
    guestOutcome = 'lose';
  } else if (!hEval.isFiveCard && gEval.isFiveCard) {
    winner = 'guest';
    guestOutcome = 'fiveCard';
    hostOutcome = 'lose';
  } else if (hEval.isFiveCard && gEval.isFiveCard) {
    if (hEval.total > gEval.total) {
      winner = 'host';
      hostOutcome = 'fiveCard';
      guestOutcome = 'lose';
    } else if (gEval.total > hEval.total) {
      winner = 'guest';
      guestOutcome = 'fiveCard';
      hostOutcome = 'lose';
    }
  } else if (hEval.isBlackjack && !gEval.isBlackjack) {
    winner = 'host';
    hostOutcome = 'blackjack';
    guestOutcome = 'lose';
  } else if (!hEval.isBlackjack && gEval.isBlackjack) {
    winner = 'guest';
    guestOutcome = 'blackjack';
    hostOutcome = 'lose';
  } else if (hEval.total > gEval.total) {
    winner = 'host';
    hostOutcome = 'win';
    guestOutcome = 'lose';
  } else if (gEval.total > hEval.total) {
    winner = 'guest';
    guestOutcome = 'win';
    hostOutcome = 'lose';
  }

  const resolved = applySeatRoundResolution(
    winner,
    revealedHost,
    revealedGuest,
    hostOutcome,
    guestOutcome,
  );

  let nextPhase: PvpPhase = 'roundEnd';
  let matchWinner: PvpRole | null = null;
  let matchEndReason: PvpMatchState['matchEndReason'] = null;
  let hostMessage = resolved.hostMsg;
  let guestMessage = resolved.guestMsg;

  const hostDead = resolved.nextHost.soul <= 0 || resolved.nextHost.chips <= 0;
  const guestDead = resolved.nextGuest.soul <= 0 || resolved.nextGuest.chips <= 0;

  if (hostDead || guestDead) {
    nextPhase = 'matchEnd';
    if (guestDead && !hostDead) {
      matchWinner = 'host';
      matchEndReason = resolved.nextGuest.soul <= 0 ? 'soul' : 'chips';
      hostMessage = `${resolved.nextGuest.name}の魂をすべて奪い、勝利しました。`;
      guestMessage =
        matchEndReason === 'soul'
          ? 'ソウルが尽き、すべてが99.965%の闇に呑まれました。'
          : 'チップも引き換えのソウルも尽き、敗北しました。';
    } else {
      matchWinner = 'guest';
      matchEndReason = resolved.nextHost.soul <= 0 ? 'soul' : 'chips';
      guestMessage = `${resolved.nextHost.name}の魂をすべて奪い、勝利しました。`;
      hostMessage =
        matchEndReason === 'soul'
          ? 'ソウルが尽き、すべてが99.965%の闇に呑まれました。'
          : 'チップも引き換えのソウルも尽き、敗北しました。';
    }
  }

  return {
    ...state,
    phase: nextPhase,
    activeTurn: null,
    host: resolved.nextHost,
    guest: resolved.nextGuest,
    hostMessage,
    guestMessage,
    roundOutcomeForHost: hostOutcome,
    roundOutcomeForGuest: guestOutcome,
    matchWinner,
    matchEndReason,
    totalRoundsPlayed: state.totalRoundsPlayed + 1,
  };
}

export function applyPvpAction(
  state: PvpMatchState,
  actor: PvpRole,
  action: PvpAction,
  rng: () => number = Math.random,
): PvpMatchState {
  const mySeat = actor === 'host' ? state.host : state.guest;
  const oppSeat = actor === 'host' ? state.guest : state.host;
  const updateSeats = (
    nextMy: PvpSeatState,
    nextOpp: PvpSeatState = oppSeat,
  ): Pick<PvpMatchState, 'host' | 'guest'> =>
    actor === 'host'
      ? { host: nextMy, guest: nextOpp }
      : { host: nextOpp, guest: nextMy };
  const setMsgs = (myMsg: string, oppMsg: string) =>
    actor === 'host'
      ? { hostMessage: myMsg, guestMessage: oppMsg }
      : { hostMessage: oppMsg, guestMessage: myMsg };
  const setActionNotes = (myNote: string | null, oppNote: string | null) =>
    actor === 'host'
      ? { hostActionNote: myNote, guestActionNote: oppNote }
      : { hostActionNote: oppNote, guestActionNote: myNote };

  if (action.type === 'setBet') {
    if (state.phase !== 'betting' || mySeat.betLocked) return state;
    const nextBet = clampBet(action.bet, mySeat.chips);
    return {
      ...state,
      ...updateSeats({ ...mySeat, currentBet: nextBet }),
    };
  }

  if (action.type === 'toggleBettingItem') {
    if (state.phase !== 'betting' || mySeat.betLocked) return state;
    if (action.item === 'substituteTicket') {
      if (mySeat.substituteTicketActive) {
        return {
          ...state,
          ...updateSeats({
            ...mySeat,
            substituteTicketActive: false,
            inventory: {
              ...mySeat.inventory,
              substituteTicket: mySeat.inventory.substituteTicket + 1,
            },
          }),
          ...setMsgs('代替券をテーブルに戻しました。', oppSeat === state.host ? state.hostMessage : state.guestMessage),
        };
      }
      if (mySeat.inventory.substituteTicket <= 0) return state;
      return {
        ...state,
        ...updateSeats({
          ...mySeat,
          substituteTicketActive: true,
          inventory: {
            ...mySeat.inventory,
            substituteTicket: mySeat.inventory.substituteTicket - 1,
          },
          usedItemsHistory: recordItem(mySeat.usedItemsHistory, 'substituteTicket'),
        }),
        ...setMsgs(
          '代替券をベット枠に置きました。負けてもチップを失いません。',
          actor === 'host' ? state.guestMessage : state.hostMessage,
        ),
      };
    } else {
      if (mySeat.soulChipActive) {
        return {
          ...state,
          ...updateSeats({
            ...mySeat,
            soulChipActive: false,
            inventory: {
              ...mySeat.inventory,
              soulChip: mySeat.inventory.soulChip + 1,
            },
          }),
          ...setMsgs(
            'ソウルチップをテーブルに戻しました。',
            actor === 'host' ? state.guestMessage : state.hostMessage,
          ),
        };
      }
      if (mySeat.inventory.soulChip <= 0) return state;
      return {
        ...state,
        ...updateSeats({
          ...mySeat,
          soulChipActive: true,
          inventory: {
            ...mySeat.inventory,
            soulChip: mySeat.inventory.soulChip - 1,
          },
          usedItemsHistory: recordItem(mySeat.usedItemsHistory, 'soulChip'),
        }),
        ...setMsgs(
          'ソウルチップを賭けました。勝てばソウル+1、負ければ-2。',
          actor === 'host' ? state.guestMessage : state.hostMessage,
        ),
      };
    }
  }

  if (action.type === 'shuffle') {
    if (state.phase !== 'betting' || mySeat.betLocked) return state;
    const nextDeck =
      state.deck.length < 26 ? createDeck(rng) : shuffleCards(state.deck, rng);
    return {
      ...state,
      deck: nextDeck,
      shuffleCount: state.shuffleCount + 1,
      hostMessage: `${mySeat.name} が山札をシャッフルしました。`,
      guestMessage: `${mySeat.name} が山札をシャッフルしました。`,
    };
  }

  if (action.type === 'lockBet') {
    if (state.phase !== 'betting') return state;
    const toggled = !mySeat.betLocked;
    const nextMy = {
      ...mySeat,
      currentBet: clampBet(mySeat.currentBet, mySeat.chips),
      betLocked: toggled,
    };
    const nextState: PvpMatchState = {
      ...state,
      ...updateSeats(nextMy),
      ...setMsgs(
        toggled
          ? oppSeat.betLocked
            ? '両者のベットが確定しました。カードを配ります。'
            : 'ベットを確定しました。相手の準備を待っています。'
          : 'ベットの確定を解除しました。',
        toggled
          ? `${mySeat.name} の準備が完了しました。`
          : `${mySeat.name} がベットを調整中です。`,
      ),
    };
    if (nextState.host.betLocked && nextState.guest.betLocked) {
      return dealPvpRound(nextState, rng);
    }
    return nextState;
  }

  if (action.type === 'useWhiteCard') {
    if (state.phase !== 'betting' && !(state.phase === 'playing' && state.activeTurn === actor)) {
      return state;
    }
    if (mySeat.inventory.whiteCard <= 0) return state;

    const penalty = Math.min(mySeat.chips, WHITE_CARD_CHIP_COST);
    let nextChips = Math.max(0, mySeat.chips - penalty);
    let nextSoul = mySeat.soul;
    let rescued = false;

    const nextMyInv: Inventory = {
      ...mySeat.inventory,
      whiteCard: mySeat.inventory.whiteCard - 1,
      substituteTicket: mySeat.substituteTicketActive
        ? mySeat.inventory.substituteTicket + 1
        : mySeat.inventory.substituteTicket,
      soulChip: mySeat.soulChipActive
        ? mySeat.inventory.soulChip + 1
        : mySeat.inventory.soulChip,
    };
    const nextOppInv: Inventory = {
      ...oppSeat.inventory,
      substituteTicket: oppSeat.substituteTicketActive
        ? oppSeat.inventory.substituteTicket + 1
        : oppSeat.inventory.substituteTicket,
      soulChip: oppSeat.soulChipActive
        ? oppSeat.inventory.soulChip + 1
        : oppSeat.inventory.soulChip,
    };

    if (nextChips <= 0 && nextSoul > 1) {
      nextSoul -= 1;
      nextChips = SOUL_EXCHANGE_CHIPS;
      rescued = true;
    }

    const nextMy: PvpSeatState = {
      ...mySeat,
      chips: nextChips,
      soul: nextSoul,
      betLocked: false,
      stood: false,
      hand: mySeat.hand.map((c) => ({ ...c, isBlind: false })),
      inventory: nextMyInv,
      substituteTicketActive: false,
      soulChipActive: false,
      soulRescuedThisRound: rescued,
      readyForNextRound: false,
      currentBet: clampBet(mySeat.currentBet, nextChips),
      usedItemsHistory: recordItem(mySeat.usedItemsHistory, 'whiteCard'),
    };
    const nextOpp: PvpSeatState = {
      ...oppSeat,
      betLocked: false,
      stood: false,
      hand: oppSeat.hand.map((c) => ({ ...c, isBlind: false })),
      inventory: nextOppInv,
      substituteTicketActive: false,
      soulChipActive: false,
      readyForNextRound: false,
    };

    if (nextChips <= 0) {
      return {
        ...state,
        phase: 'matchEnd',
        activeTurn: null,
        ...updateSeats(nextMy, nextOpp),
        roundOutcomeForHost: 'skipped',
        roundOutcomeForGuest: 'skipped',
        whiteCardUsedBy: actor,
        matchWinner: otherRole(actor),
        matchEndReason: 'chips',
        ...setMsgs(
          '白いカードの代償を支払い、チップも引き換えのソウルも尽きました。',
          `${mySeat.name} のチップが尽き、あなたの勝利となりました。`,
        ),
      };
    }

    return {
      ...state,
      phase: 'roundEnd',
      activeTurn: null,
      ...updateSeats(nextMy, nextOpp),
      roundOutcomeForHost: 'skipped',
      roundOutcomeForGuest: 'skipped',
      whiteCardUsedBy: actor,
      totalRoundsPlayed: state.totalRoundsPlayed + 1,
      ...setActionNotes(
        null,
        `${mySeat.name} が「白いカード」を使用し、この局を強制スキップしました。`,
      ),
      ...setMsgs(
        rescued
          ? `98.1%の白光で局を見送り、ソウル1つと引き換えに${SOUL_EXCHANGE_CHIPS}チップを得ました。`
          : `98.1%の白光が卓を覆い、このラウンドをスキップしました（チップ-${penalty}）。`,
        `${mySeat.name} が純白の札を掲げました。この局は引き分け扱いとなります。`,
      ),
    };
  }

  if (state.phase === 'playing' && state.activeTurn === actor) {
    if (action.type === 'hit') {
      const { card, nextDeck } = drawCard(state.deck, rng);
      const newCard: Card = { ...card, isBlind: false };
      const nextHand = [...mySeat.hand, newCard];
      const evalRes = evaluateHand(nextHand);

      if (evalRes.isExact22 && mySeat.abyssResetAvailable) {
        return {
          ...state,
          deck: nextDeck,
          ...updateSeats({
            ...mySeat,
            hand: [],
            abyssResetAvailable: false,
            abyssResetTriggeredThisRound: true,
          }),
          ...setActionNotes(
            null,
            `${mySeat.name} の手札が22に達し、アビス・リセットが発動しました。`,
          ),
          ...setMsgs(
            '深淵の特例（アビス・リセット）発動。札をすべて捨て、合計0から引き直します。',
            `${mySeat.name} がアビス・リセットを発動し、手札を引き直しています。`,
          ),
        };
      }

      if (evalRes.isBust) {
        const bustedState: PvpMatchState = {
          ...state,
          deck: nextDeck,
          ...updateSeats({
            ...mySeat,
            hand: nextHand.map((c) => ({ ...c, isBlind: false })),
            stood: true,
          }),
        };
        return resolvePvpShowdown(bustedState);
      }

      if (evalRes.isFiveCard) {
        const fiveState: PvpMatchState = {
          ...state,
          deck: nextDeck,
          ...updateSeats({
            ...mySeat,
            hand: nextHand.map((c) => ({ ...c, isBlind: false })),
            stood: true,
          }),
        };
        return resolvePvpShowdown(fiveState);
      }

      return {
        ...state,
        deck: nextDeck,
        ...updateSeats({ ...mySeat, hand: nextHand }),
        ...setMsgs(
          `「${formatCardName(newCard)}」を引きました。`,
          `${mySeat.name} がカードを1枚引きました。`,
        ),
      };
    }

    if (action.type === 'stand') {
      const nextMy: PvpSeatState = { ...mySeat, stood: true };
      const nextState: PvpMatchState = {
        ...state,
        ...updateSeats(nextMy),
      };
      if (oppSeat.stood) {
        return resolvePvpShowdown(nextState);
      }
      const nextTurn = otherRole(actor);
      return {
        ...nextState,
        activeTurn: nextTurn,
        ...setMsgs(
          `スタンドしました。${oppSeat.name} のターンです。`,
          'あなたのターンです。カードを引くか、卓上の道具を使えます。',
        ),
      };
    }

    if (action.type === 'useFlashlight') {
      if (mySeat.inventory.flashlight <= 0) return state;
      let peeked: Card | null = null;
      if (action.target === 'playerBlind') {
        peeked = mySeat.hand.find((c) => c.isBlind) ?? null;
      } else if (action.target === 'dealerBlind') {
        peeked = oppSeat.hand.find((c) => c.isBlind) ?? null;
      } else if (action.target === 'deckTop') {
        peeked = state.deck[0] ?? null;
      }
      if (!peeked) return state;

      const peekedIds = mySeat.peekedCardIds.includes(peeked.id)
        ? mySeat.peekedCardIds
        : [...mySeat.peekedCardIds, peeked.id];
      const targetLabel =
        action.target === 'playerBlind'
          ? '自分の伏せ札'
          : action.target === 'dealerBlind'
            ? '相手の伏せ札'
            : '山札の一番上';

      return {
        ...state,
        ...updateSeats({
          ...mySeat,
          inventory: {
            ...mySeat.inventory,
            flashlight: mySeat.inventory.flashlight - 1,
          },
          peekedCardIds: peekedIds,
          lastPeeked: {
            target: action.target,
            card: { ...peeked, peekedByFlashlight: true },
          },
          usedItemsHistory: recordItem(mySeat.usedItemsHistory, 'flashlight'),
        }),
        ...setActionNotes(null, `${mySeat.name} が懐中電灯で札を照らしました。`),
        ...setMsgs(
          `懐中電灯が${targetLabel}を照らした：正体は「${formatCardName(peeked)}」。`,
          `${mySeat.name} が懐中電灯を使用しました。`,
        ),
      };
    }

    if (action.type === 'useLabelA') {
      if (mySeat.inventory.labelA <= 0) return state;
      const idx = mySeat.hand.findIndex((c) => c.id === action.cardId);
      if (idx === -1) return state;

      const nextHand = mySeat.hand.map((c, i) =>
        i === idx ? { ...c, hasLabelA: true, isBlind: false } : c,
      );
      const evalAfter = evaluateHand(nextHand);
      return {
        ...state,
        ...updateSeats({
          ...mySeat,
          hand: nextHand,
          inventory: {
            ...mySeat.inventory,
            labelA: mySeat.inventory.labelA - 1,
          },
          usedItemsHistory: recordItem(mySeat.usedItemsHistory, 'labelA'),
        }),
        ...setActionNotes(null, `${mySeat.name} が手札にレッテル「A」を貼りました。`),
        ...setMsgs(
          `手札の札に「A」のレッテルを貼りました（現在の合計：${evalAfter.total}）。`,
          `${mySeat.name} がレッテル「A」で手札を書き換えました。`,
        ),
      };
    }
  }

  if (state.phase === 'roundEnd') {
    if (action.type === 'buyShopItem') {
      const meta = ITEM_CATALOG[action.item];
      if (mySeat.chips - meta.price < 10) {
        return {
          ...state,
          ...setMsgs(
            '次の勝負に賭ける最低限のチップ（10枚）を残す必要があります。',
            actor === 'host' ? state.guestMessage : state.hostMessage,
          ),
        };
      }
      const nextChips = mySeat.chips - meta.price;
      return {
        ...state,
        ...updateSeats({
          ...mySeat,
          chips: nextChips,
          inventory: {
            ...mySeat.inventory,
            [action.item]: mySeat.inventory[action.item] + 1,
          },
          itemsPurchasedCount: mySeat.itemsPurchasedCount + 1,
          currentBet: clampBet(mySeat.currentBet, nextChips),
        }),
        ...setMsgs(
          `${meta.nameJa}を購入しました。`,
          actor === 'host' ? state.guestMessage : state.hostMessage,
        ),
      };
    }

    if (action.type === 'readyNextRound') {
      const toggled = !mySeat.readyForNextRound;
      const nextMy: PvpSeatState = { ...mySeat, readyForNextRound: toggled };
      const nextState: PvpMatchState = {
        ...state,
        ...updateSeats(nextMy),
        ...setMsgs(
          toggled
            ? oppSeat.readyForNextRound
              ? '両者の準備が整いました。次の局へ進みます。'
              : '次の局への準備を完了しました。相手を待っています。'
            : '準備完了を取り消しました。',
          toggled
            ? `${mySeat.name} が次の局の準備を完了しました。`
            : `${mySeat.name} がショップ等を確認中です。`,
        ),
      };

      if (nextState.host.readyForNextRound && nextState.guest.readyForNextRound) {
        const needsReshuffle = nextState.deck.length < 26;
        const nextDeck = needsReshuffle ? createDeck(rng) : nextState.deck;
        const nextRound = nextState.roundInMatch + 1;
        const nextStarter: PvpRole = nextRound % 2 === 1 ? 'host' : 'guest';
        return {
          ...nextState,
          phase: 'betting',
          roundInMatch: nextRound,
          startingTurn: nextStarter,
          activeTurn: null,
          deck: nextDeck,
          shuffleCount: needsReshuffle
            ? nextState.shuffleCount + 1
            : nextState.shuffleCount,
          host: {
            ...nextState.host,
            hand: [],
            betLocked: false,
            stood: false,
            substituteTicketActive: false,
            soulChipActive: false,
            peekedCardIds: [],
            lastPeeked: null,
            abyssResetTriggeredThisRound: false,
            soulRescuedThisRound: false,
            readyForNextRound: false,
          },
          guest: {
            ...nextState.guest,
            hand: [],
            betLocked: false,
            stood: false,
            substituteTicketActive: false,
            soulChipActive: false,
            peekedCardIds: [],
            lastPeeked: null,
            abyssResetTriggeredThisRound: false,
            soulRescuedThisRound: false,
            readyForNextRound: false,
          },
          hostActionNote: null,
          guestActionNote: null,
          roundOutcomeForHost: null,
          roundOutcomeForGuest: null,
          whiteCardUsedBy: null,
          hostMessage: `第${nextRound}局。賭け金を決めて「LOCK BET」を押してください。`,
          guestMessage: `第${nextRound}局。賭け金を決めて「LOCK BET」を押してください。`,
        };
      }
      return nextState;
    }
  }

  if (state.phase === 'matchEnd' && action.type === 'requestRematch') {
    const toggled = !mySeat.rematchRequested;
    const nextMy = { ...mySeat, rematchRequested: toggled };
    const nextState: PvpMatchState = {
      ...state,
      ...updateSeats(nextMy),
      ...setMsgs(
        toggled
          ? '再戦を希望しています。相手の応答を待っています。'
          : '再戦希望を取り消しました。',
        toggled
          ? `${mySeat.name} が再戦を希望しています。`
          : `${mySeat.name} が再戦希望を取り消しました。`,
      ),
    };
    if (nextState.host.rematchRequested && nextState.guest.rematchRequested) {
      return createInitialPvpMatch(
        nextState.mode,
        nextState.roomCode,
        nextState.host.name,
        nextState.guest.name,
        rng,
      );
    }
    return nextState;
  }

  return state;
}

function maskBlindCardsForViewer(
  cards: Card[],
  viewerPeekedIds: string[],
): Card[] {
  const peekSet = new Set(viewerPeekedIds);
  return cards.map((c) => {
    const peeked = peekSet.has(c.id);
    if (c.isBlind && !peeked) {
      return {
        id: c.id,
        suit: 'spades',
        rank: '2',
        isBlind: true,
        peekedByFlashlight: false,
        hasLabelA: c.hasLabelA,
      };
    }
    return {
      ...c,
      peekedByFlashlight: peeked,
    };
  });
}

function sanitizeSeatPrivateFields(seat: PvpSeatState): PvpSeatState {
  return {
    ...seat,
    peekedCardIds: [],
    lastPeeked: null,
  };
}

/**
 * Produces a wire-safe snapshot for the Guest where unpeeked blind cards and deck contents are hidden.
 */
export function buildGuestWireSnapshot(state: PvpMatchState): PvpWireSnapshot {
  const guestPeeks = state.guest.peekedCardIds;
  return {
    mode: state.mode,
    roomCode: state.roomCode,
    roundInMatch: state.roundInMatch,
    totalRoundsPlayed: state.totalRoundsPlayed,
    startingTurn: state.startingTurn,
    activeTurn: state.activeTurn,
    phase: state.phase,
    deckCount: state.deck.length,
    shuffleCount: state.shuffleCount,
    host: {
      ...sanitizeSeatPrivateFields(state.host),
      hand: maskBlindCardsForViewer(state.host.hand, guestPeeks),
    },
    guest: {
      ...state.guest,
      hand: maskBlindCardsForViewer(state.guest.hand, guestPeeks),
    },
    hostMessage: state.hostMessage,
    guestMessage: state.guestMessage,
    hostActionNote: state.hostActionNote,
    guestActionNote: state.guestActionNote,
    roundOutcomeForHost: state.roundOutcomeForHost,
    roundOutcomeForGuest: state.roundOutcomeForGuest,
    whiteCardUsedBy: state.whiteCardUsedBy,
    matchWinner: state.matchWinner,
    matchEndReason: state.matchEndReason,
  };
}

/**
 * Builds the Host's wire/view snapshot with zero-leak masking on unpeeked blind cards for rendering.
 */
export function buildHostSnapshot(state: PvpMatchState): PvpWireSnapshot {
  const hostPeeks = state.host.peekedCardIds;
  return {
    mode: state.mode,
    roomCode: state.roomCode,
    roundInMatch: state.roundInMatch,
    totalRoundsPlayed: state.totalRoundsPlayed,
    startingTurn: state.startingTurn,
    activeTurn: state.activeTurn,
    phase: state.phase,
    deckCount: state.deck.length,
    shuffleCount: state.shuffleCount,
    host: {
      ...state.host,
      hand: maskBlindCardsForViewer(state.host.hand, hostPeeks),
    },
    guest: {
      ...sanitizeSeatPrivateFields(state.guest),
      hand: maskBlindCardsForViewer(state.guest.hand, hostPeeks),
    },
    hostMessage: state.hostMessage,
    guestMessage: state.guestMessage,
    hostActionNote: state.hostActionNote,
    guestActionNote: state.guestActionNote,
    roundOutcomeForHost: state.roundOutcomeForHost,
    roundOutcomeForGuest: state.roundOutcomeForGuest,
    whiteCardUsedBy: state.whiteCardUsedBy,
    matchWinner: state.matchWinner,
    matchEndReason: state.matchEndReason,
  };
}

/**
 * Converts a PvpWireSnapshot into a standard GameState view centered on `viewerRole`,
 * allowing the 3D TableScene and HUD components to drive seamlessly in PvP!
 */
export function toViewerGameState(
  snapshot: PvpWireSnapshot,
  viewerRole: PvpRole,
  localTargetingMode: TargetingMode = null,
  localShopOpen = false,
): GameState {
  const mySeat = viewerRole === 'host' ? snapshot.host : snapshot.guest;
  const oppSeat = viewerRole === 'host' ? snapshot.guest : snapshot.host;
  const myMsg = viewerRole === 'host' ? snapshot.hostMessage : snapshot.guestMessage;
  const myActionNote =
    viewerRole === 'host' ? snapshot.hostActionNote : snapshot.guestActionNote;
  const myOutcome =
    viewerRole === 'host'
      ? snapshot.roundOutcomeForHost
      : snapshot.roundOutcomeForGuest;

  let phase: GameState['phase'] = 'betting';
  if (snapshot.phase === 'betting') {
    phase = 'betting';
  } else if (snapshot.phase === 'playing') {
    if (snapshot.activeTurn === viewerRole) {
      phase = localTargetingMode ? 'targeting' : 'playerTurn';
    } else {
      phase = 'dealerTurn';
    }
  } else if (snapshot.phase === 'roundEnd') {
    phase = localShopOpen ? 'shop' : 'roundEnd';
  } else if (snapshot.phase === 'matchEnd') {
    phase = snapshot.matchWinner === viewerRole ? 'victory' : 'gameOver';
  }

  // Lightweight placeholder deck array preserving exact count for TableScene deck height & HUD readout
  const placeholderDeck: Card[] = Array.from(
    { length: snapshot.deckCount },
    (_, i) => ({
      id: `pvp-deck-${i}`,
      suit: 'spades',
      rank: '2',
      isBlind: true,
      peekedByFlashlight: false,
      hasLabelA: false,
    }),
  );

  return {
    stage: 4,
    roundInStage: snapshot.roundInMatch,
    totalRoundsPlayed: snapshot.totalRoundsPlayed,
    difficulty: 'normal',
    phase,
    chips: mySeat.chips,
    opponentChips: oppSeat.chips,
    soul: mySeat.soul,
    maxSoul: mySeat.maxSoul,
    opponentSoul: oppSeat.soul,
    opponentMaxSoul: oppSeat.maxSoul,
    currentBet: mySeat.currentBet,
    abyssResetAvailable: mySeat.abyssResetAvailable,
    abyssResetTriggeredThisRound: mySeat.abyssResetTriggeredThisRound,
    substituteTicketActive: mySeat.substituteTicketActive,
    soulChipActive: mySeat.soulChipActive,
    opponentSubstituteTicketActive: oppSeat.substituteTicketActive,
    opponentSoulChipActive: oppSeat.soulChipActive,
    deck: placeholderDeck,
    playerHand: mySeat.hand,
    dealerHand: oppSeat.hand,
    inventory: mySeat.inventory,
    opponentInventory: oppSeat.inventory,
    targetingMode: phase === 'targeting' ? localTargetingMode : null,
    lastPeeked: mySeat.lastPeeked,
    roundOutcome: myOutcome,
    roundMessage: myMsg,
    opponentLastAction: myActionNote,
    opponentUsedWhiteCard:
      snapshot.whiteCardUsedBy !== null && snapshot.whiteCardUsedBy !== viewerRole,
    shuffleCount: snapshot.shuffleCount,
    soulRescuedThisRound: mySeat.soulRescuedThisRound,
    lastVictoryLoot: null,
    gameOverReason:
      snapshot.matchEndReason === 'soul' || snapshot.matchEndReason === 'chips'
        ? snapshot.matchEndReason
        : null,
    winsCount: mySeat.winsCount,
    itemsPurchasedCount: mySeat.itemsPurchasedCount,
    usedItemsHistory: mySeat.usedItemsHistory,
    bestChips: mySeat.bestChips,
  };
}

export function generateRoomCode(rng: () => number = Math.random): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(rng() * alphabet.length)];
  }
  return out;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export { isWinOutcome };
