import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPvpAction,
  buildGuestWireSnapshot,
  buildHostSnapshot,
  createInitialPvpMatch,
  generateRoomCode,
  normalizeRoomCode,
  PvpMatchState,
  toViewerGameState,
} from './pvp';
import { createDeck, evaluateHand } from './rules';
import { Card } from './types';

function card(
  rank: Card['rank'],
  suit: Card['suit'] = 'spades',
  isBlind = false,
): Card {
  return {
    id: `pvp-${suit}-${rank}-${Math.random().toString(36).slice(2, 8)}`,
    suit,
    rank,
    isBlind,
    peekedByFlashlight: false,
    hasLabelA: false,
  };
}

test('createInitialPvpMatch initializes betting phase and symmetric seats', () => {
  const match = createInitialPvpMatch('room', 'AB12CD', 'Alice', 'Bob', () => 0.4);
  assert.equal(match.mode, 'room');
  assert.equal(match.roomCode, 'AB12CD');
  assert.equal(match.phase, 'betting');
  assert.equal(match.roundInMatch, 1);
  assert.equal(match.startingTurn, 'host');
  assert.equal(match.host.name, 'Alice');
  assert.equal(match.guest.name, 'Bob');
  assert.equal(match.host.chips, 100);
  assert.equal(match.guest.chips, 100);
  assert.equal(match.host.soul, 5);
  assert.equal(match.guest.soul, 5);
  assert.equal(match.deck.length, createDeck(() => 0.4).length);
});

test('both players locking bets auto-deals 2 cards each with blind 1st card and starts with host on round 1', () => {
  let state = createInitialPvpMatch('quickplay', null, 'H', 'G', () => 0.25);
  state = applyPvpAction(state, 'host', { type: 'setBet', bet: 30 });
  state = applyPvpAction(state, 'guest', { type: 'setBet', bet: 40 });
  assert.equal(state.host.currentBet, 30);
  assert.equal(state.guest.currentBet, 40);

  state = applyPvpAction(state, 'host', { type: 'lockBet' });
  assert.equal(state.phase, 'betting');
  assert.equal(state.host.betLocked, true);
  assert.equal(state.guest.betLocked, false);

  state = applyPvpAction(state, 'guest', { type: 'lockBet' }, () => 0.25);
  assert.equal(state.phase, 'playing');
  assert.equal(state.activeTurn, 'host');
  assert.equal(state.host.hand.length, 2);
  assert.equal(state.guest.hand.length, 2);
  assert.equal(state.host.hand[0].isBlind, true);
  assert.equal(state.host.hand[1].isBlind, false);
  assert.equal(state.guest.hand[0].isBlind, true);
  assert.equal(state.guest.hand[1].isBlind, false);
});

test('wire snapshots hide deck and mask unpeeked blind cards per viewer', () => {
  const base = createInitialPvpMatch('room', 'ROOM99', 'Host', 'Guest', () => 0.3);
  const hostBlind = card('K', 'hearts', true);
  const hostOpen = card('A', 'spades', false);
  const guestBlind = card('9', 'clubs', true);
  const guestOpen = card('7', 'diamonds', false);

  let playing: PvpMatchState = {
    ...base,
    phase: 'playing',
    activeTurn: 'guest',
    host: { ...base.host, hand: [hostBlind, hostOpen] },
    guest: { ...base.guest, hand: [guestBlind, guestOpen] },
    deck: [card('Q', 'diamonds'), card('5', 'clubs')],
  };

  // Before peeking: guest wire snapshot masks BOTH blind cards' rank/suit while keeping IDs
  const beforeGuestWire = buildGuestWireSnapshot(playing);
  assert.equal(beforeGuestWire.deckCount, 2);
  assert.equal((beforeGuestWire as unknown as { deck?: unknown }).deck, undefined);
  assert.equal(beforeGuestWire.host.hand[0].id, hostBlind.id);
  assert.equal(beforeGuestWire.host.hand[0].rank, '2');
  assert.equal(beforeGuestWire.host.hand[0].suit, 'spades');
  assert.equal(beforeGuestWire.host.hand[0].peekedByFlashlight, false);
  assert.equal(beforeGuestWire.guest.hand[0].rank, '2');
  assert.equal(beforeGuestWire.guest.hand[0].peekedByFlashlight, false);

  // Guest uses flashlight on host's blind card (dealerBlind from guest's perspective)
  playing = applyPvpAction(playing, 'guest', {
    type: 'useFlashlight',
    target: 'dealerBlind',
  });

  // Guest wire reveals ONLY the card Guest peeked, while Host view still does NOT see Guest's unpeeked card
  const afterGuestWire = buildGuestWireSnapshot(playing);
  const afterHostWire = buildHostSnapshot(playing);

  assert.equal(afterGuestWire.host.hand[0].rank, 'K');
  assert.equal(afterGuestWire.host.hand[0].suit, 'hearts');
  assert.equal(afterGuestWire.host.hand[0].peekedByFlashlight, true);
  assert.equal(afterGuestWire.guest.hand[0].rank, '2'); // guest didn't peek own blind card

  // Host does not learn guest's peeked list or guest's unpeeked card
  assert.equal(afterHostWire.guest.peekedCardIds.length, 0);
  assert.equal(afterHostWire.guest.hand[0].rank, '2');
  assert.equal(afterHostWire.host.hand[0].peekedByFlashlight, false);

  // Viewer projection puts guest's hand into playerHand and host's hand into dealerHand
  const guestView = toViewerGameState(afterGuestWire, 'guest');
  assert.equal(guestView.phase, 'playerTurn');
  assert.equal(guestView.playerHand[1].rank, '7');
  assert.equal(guestView.dealerHand[0].rank, 'K');
  assert.equal(guestView.dealerHand[0].peekedByFlashlight, true);

  const hostView = toViewerGameState(afterHostWire, 'host');
  assert.equal(hostView.phase, 'dealerTurn');
  assert.equal(hostView.playerHand[1].rank, 'A');
});

test('showdown enforces face-card Blackjack over 10+A, five-card instant win, and abyss reset', () => {
  const base = createInitialPvpMatch('room', 'TEST21', 'H', 'G', () => 0.4);

  // Abyss reset at exact 22 discards hand and stays on actor's turn
  const preAbyss = {
    ...base,
    phase: 'playing' as const,
    activeTurn: 'host' as const,
    host: { ...base.host, hand: [card('10', 'spades', true), card('7', 'hearts')] },
    guest: { ...base.guest, hand: [card('9', 'clubs', true), card('8', 'diamonds')] },
    deck: [card('5', 'clubs'), card('4', 'diamonds')],
  };
  const postAbyss = applyPvpAction(preAbyss, 'host', { type: 'hit' });
  assert.equal(postAbyss.phase, 'playing');
  assert.equal(postAbyss.host.hand.length, 0);
  assert.equal(postAbyss.host.abyssResetAvailable, false);
  assert.equal(postAbyss.host.abyssResetTriggeredThisRound, true);

  // Host J+A beats Guest 10+A
  const bjSetup = {
    ...base,
    phase: 'playing' as const,
    activeTurn: 'guest' as const,
    host: {
      ...base.host,
      currentBet: 25,
      stood: true,
      hand: [card('J', 'spades', true), card('A', 'hearts')],
    },
    guest: {
      ...base.guest,
      currentBet: 30,
      stood: false,
      hand: [card('10', 'clubs', true), card('A', 'diamonds')],
    },
  };
  const bjEnd = applyPvpAction(bjSetup, 'guest', { type: 'stand' });
  assert.equal(bjEnd.phase, 'roundEnd');
  assert.equal(bjEnd.roundOutcomeForHost, 'blackjack');
  assert.equal(bjEnd.roundOutcomeForGuest, 'lose');
  assert.equal(bjEnd.host.chips, 125);
  assert.equal(bjEnd.guest.chips, 70);
  assert.equal(bjEnd.guest.soul, 4);

  // Five card wins immediately when 5th card is drawn <= 21 even if opponent holds K+A
  const fiveSetup = {
    ...base,
    phase: 'playing' as const,
    activeTurn: 'guest' as const,
    host: {
      ...base.host,
      currentBet: 20,
      stood: true,
      hand: [card('K', 'spades', true), card('A', 'hearts')],
    },
    guest: {
      ...base.guest,
      currentBet: 20,
      stood: false,
      hand: [
        card('3', 'clubs', true),
        card('4', 'diamonds'),
        card('4', 'hearts'),
        card('5', 'spades'),
      ],
    },
    deck: [card('5', 'clubs')],
  };
  const fiveEnd = applyPvpAction(fiveSetup, 'guest', { type: 'hit' });
  assert.equal(fiveEnd.phase, 'roundEnd');
  assert.equal(fiveEnd.roundOutcomeForGuest, 'fiveCard');
  assert.equal(fiveEnd.roundOutcomeForHost, 'lose');
  assert.equal(fiveEnd.guest.chips, 120);
  assert.equal(fiveEnd.host.soul, 4);
  assert.equal(evaluateHand(fiveEnd.guest.hand).isFiveCard, true);
});

test('white card skips round, refunds betting items, and roundEnd shop + turn alternation work', () => {
  let state = createInitialPvpMatch('room', 'SHOP01', 'H', 'G', () => 0.4);
  state = applyPvpAction(state, 'host', {
    type: 'toggleBettingItem',
    item: 'substituteTicket',
  });
  assert.equal(state.host.substituteTicketActive, true);
  assert.equal(state.host.inventory.substituteTicket, 0);

  state = applyPvpAction(state, 'guest', { type: 'useWhiteCard' });
  assert.equal(state.phase, 'roundEnd');
  assert.equal(state.roundOutcomeForHost, 'skipped');
  assert.equal(state.roundOutcomeForGuest, 'skipped');
  assert.equal(state.whiteCardUsedBy, 'guest');
  assert.equal(state.guest.chips, 85);
  // Host's unused betting item is refunded when round is skipped
  assert.equal(state.host.inventory.substituteTicket, 1);
  assert.equal(state.host.substituteTicketActive, false);

  // Host buys a shop item and both confirm next round -> round 2 starts with guest's turn
  state = applyPvpAction(state, 'host', { type: 'buyShopItem', item: 'flashlight' });
  assert.equal(state.host.chips, 85);
  assert.equal(state.host.inventory.flashlight, 2);

  state = applyPvpAction(state, 'host', { type: 'readyNextRound' });
  assert.equal(state.phase, 'roundEnd');
  state = applyPvpAction(state, 'guest', { type: 'readyNextRound' }, () => 0.4);
  assert.equal(state.phase, 'betting');
  assert.equal(state.roundInMatch, 2);
  assert.equal(state.startingTurn, 'guest');
});

test('matchEnd triggers when a seat runs out of soul and rematch resets cleanly once both agree', () => {
  const base = createInitialPvpMatch('quickplay', null, 'Host', 'Guest', () => 0.5);
  const brink = {
    ...base,
    phase: 'playing' as const,
    activeTurn: 'guest' as const,
    host: {
      ...base.host,
      stood: true,
      hand: [card('10', 'spades', true), card('K', 'hearts')],
    },
    guest: {
      ...base.guest,
      soul: 1,
      stood: false,
      hand: [card('10', 'clubs', true), card('6', 'diamonds')],
    },
  };
  const ended = applyPvpAction(brink, 'guest', { type: 'stand' });
  assert.equal(ended.phase, 'matchEnd');
  assert.equal(ended.matchWinner, 'host');
  assert.equal(ended.matchEndReason, 'soul');

  const req1 = applyPvpAction(ended, 'host', { type: 'requestRematch' });
  assert.equal(req1.phase, 'matchEnd');
  assert.equal(req1.host.rematchRequested, true);

  const req2 = applyPvpAction(req1, 'guest', { type: 'requestRematch' }, () => 0.5);
  assert.equal(req2.phase, 'betting');
  assert.equal(req2.roundInMatch, 1);
  assert.equal(req2.host.soul, 5);
  assert.equal(req2.guest.soul, 5);
  assert.equal(req2.matchWinner, null);
});

test('room code normalization and generation helpers sanitize inputs', () => {
  assert.equal(normalizeRoomCode(' ab-12_cd '), 'AB12CD');
  const code = generateRoomCode(() => 0.5);
  assert.equal(code.length, 6);
  assert.match(code, /^[A-Z0-9]{6}$/);
});
