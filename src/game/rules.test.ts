import {
  advanceToNextStage,
  applyFlashlight,
  applyLabelA,
  buyShopItem,
  createInitialGameState,
  dealRound,
  evaluateHand,
  openShop,
  playerHit,
  playerStand,
  proceedNextRound,
  resolveOutcome,
  setDifficulty,
  shuffleDeck,
  startItemTargeting,
  toggleBettingItem,
  usePureWhiteCard,
} from './rules';
import { evaluateAchievements } from './achievements';
import { Card } from './types';
import test from 'node:test';
import assert from 'node:assert/strict';

function makeCard(rank: Card['rank'], suit: Card['suit'] = 'spades', isBlind = false): Card {
  return {
    id: `test-${suit}-${rank}-${Math.random()}`,
    suit,
    rank,
    isBlind,
    peekedByFlashlight: false,
    hasLabelA: false,
  };
}

test('hand evaluation handles soft aces, face-card blackjack, and five-card flags properly', () => {
  assert.equal(evaluateHand([makeCard('A'), makeCard('K')]).isBlackjack, true);
  assert.equal(evaluateHand([makeCard('A'), makeCard('Q')]).isBlackjack, true);
  assert.equal(evaluateHand([makeCard('A'), makeCard('J')]).isBlackjack, true);
  assert.equal(evaluateHand([makeCard('A'), makeCard('10')]).isBlackjack, false);
  assert.equal(evaluateHand([makeCard('A'), makeCard('10')]).total, 21);
  assert.equal(evaluateHand([makeCard('A'), makeCard('9'), makeCard('5')]).total, 15);
  assert.equal(evaluateHand([makeCard('A'), makeCard('A'), makeCard('9')]).total, 21);
  assert.equal(evaluateHand([makeCard('10'), makeCard('7'), makeCard('5')]).isExact22, true);
  assert.equal(
    evaluateHand([makeCard('2', 'spades', true), makeCard('3'), makeCard('4'), makeCard('5'), makeCard('6')]).isFiveCard,
    true,
  );
  assert.equal(
    evaluateHand([makeCard('10', 'spades', true), makeCard('4'), makeCard('3'), makeCard('3'), makeCard('2')]).isFiveCard,
    false,
  );
});

test('blind deal gives 2 cards each with 1st card Vantablack blind', () => {
  const initial = createInitialGameState(() => 0.3);
  const dealt = dealRound(initial, () => 0.3);
  assert.equal(dealt.phase, 'playerTurn');
  assert.equal(dealt.playerHand.length, 2);
  assert.equal(dealt.dealerHand.length, 2);
  assert.equal(dealt.playerHand[0].isBlind, true);
  assert.equal(dealt.playerHand[1].isBlind, false);
  assert.equal(dealt.dealerHand[0].isBlind, true);
  assert.equal(dealt.dealerHand[1].isBlind, false);
});

test('abyss reset triggers once per game on exact 22 and discards hand to 0', () => {
  const base = createInitialGameState(() => 0.5);
  const state = {
    ...base,
    phase: 'playerTurn' as const,
    playerHand: [makeCard('10', 'spades', true), makeCard('7', 'hearts', false)],
    dealerHand: [makeCard('9', 'clubs', true), makeCard('8', 'diamonds', false)],
    deck: [makeCard('5', 'clubs'), makeCard('4', 'diamonds')],
    abyssResetAvailable: true,
  };

  const hit1 = playerHit(state);
  assert.equal(hit1.abyssTriggered, true);
  assert.equal(hit1.busted, false);
  assert.equal(hit1.state.playerHand.length, 0);
  assert.equal(hit1.state.abyssResetAvailable, false);
  assert.equal(hit1.state.abyssResetTriggeredThisRound, true);

  // Second time hitting 22 in same game should bust normally
  const state2 = {
    ...hit1.state,
    playerHand: [makeCard('10'), makeCard('7')],
    deck: [makeCard('5')],
  };
  const hit2 = playerHit(state2);
  assert.equal(hit2.abyssTriggered, false);
  assert.equal(hit2.busted, true);
  assert.equal(hit2.state.roundOutcome, 'lose');
});

test('flashlight reveals player blind card, dealer blind card, or deck top', () => {
  const base = dealRound(createInitialGameState(() => 0.2), () => 0.2);
  const targeting = startItemTargeting(base, 'flashlight');
  assert.equal(targeting.phase, 'targeting');
  assert.equal(targeting.targetingMode, 'flashlight');

  const peeked = applyFlashlight(targeting, 'dealerBlind');
  assert.equal(peeked.phase, 'playerTurn');
  assert.equal(peeked.inventory.flashlight, 0);
  assert.equal(peeked.dealerHand[0].peekedByFlashlight, true);
  assert.equal(peeked.lastPeeked?.target, 'dealerBlind');
});

test('label A rewrites a card in player hand to Ace', () => {
  const base = createInitialGameState(() => 0.4);
  const c1 = makeCard('10', 'spades', true);
  const c2 = makeCard('9', 'hearts', false);
  const state = {
    ...base,
    phase: 'playerTurn' as const,
    playerHand: [c1, c2],
    dealerHand: [makeCard('8', 'clubs', true), makeCard('9', 'diamonds', false)],
  };

  const targeting = startItemTargeting(state, 'labelA');
  const applied = applyLabelA(targeting, c2.id);
  assert.equal(applied.inventory.labelA, 0);
  assert.equal(applied.playerHand[1].hasLabelA, true);
  // 10 + A(11) = 21!
  assert.equal(evaluateHand(applied.playerHand).total, 21);
});

test('substitute ticket prevents chip loss on defeat while soul still drops', () => {
  const base = createInitialGameState(() => 0.5);
  const withTicket = toggleBettingItem({ ...base, currentBet: 40 }, 'substituteTicket');
  assert.equal(withTicket.substituteTicketActive, true);
  assert.equal(withTicket.inventory.substituteTicket, 0);

  const losingState = {
    ...withTicket,
    phase: 'playerTurn' as const,
    playerHand: [makeCard('10'), makeCard('6')],
    dealerHand: [makeCard('10'), makeCard('10')],
  };
  const resolved = resolveOutcome(losingState);
  assert.equal(resolved.roundOutcome, 'lose');
  assert.equal(resolved.chips, 100); // Chips preserved!
  assert.equal(resolved.soul, 4); // Soul reduced by 1
});

test('soul chip recovers +1 soul on win and deals -2 soul on loss', () => {
  const base = createInitialGameState(() => 0.5);
  const withSoulChip = toggleBettingItem(
    { ...base, soul: 3, currentBet: 20 },
    'soulChip',
  );
  assert.equal(withSoulChip.soulChipActive, true);

  const winResolved = resolveOutcome({
    ...withSoulChip,
    phase: 'playerTurn' as const,
    playerHand: [makeCard('10'), makeCard('10')],
    dealerHand: [makeCard('10'), makeCard('8')],
  });
  assert.equal(winResolved.roundOutcome, 'win');
  assert.equal(winResolved.soul, 4);

  const loseResolved = resolveOutcome({
    ...withSoulChip,
    phase: 'playerTurn' as const,
    playerHand: [makeCard('10'), makeCard('5')],
    dealerHand: [makeCard('10'), makeCard('10')],
  });
  assert.equal(loseResolved.roundOutcome, 'lose');
  assert.equal(loseResolved.soul, 1);
});

test('pure white card skips round for a small chip cost with no soul loss', () => {
  const dealt = dealRound(createInitialGameState(() => 0.5), () => 0.5);
  const skipped = usePureWhiteCard(dealt);
  assert.equal(skipped.phase, 'roundEnd');
  assert.equal(skipped.roundOutcome, 'skipped');
  assert.equal(skipped.chips, 85);
  assert.equal(skipped.soul, 5);
  assert.equal(skipped.inventory.whiteCard, 0);
});

test('stage clears only when opponentSoul reaches 0, even if opponentChips reach 0 first', () => {
  const base = createInitialGameState(() => 0.5);
  const roundEnd = { ...base, phase: 'roundEnd' as const, chips: 100 };
  const inShop = openShop(roundEnd);
  assert.equal(inShop.phase, 'shop');

  const bought = buyShopItem(inShop, 'flashlight');
  assert.equal(bought.chips, 85);
  assert.equal(bought.inventory.flashlight, 2);

  const next = proceedNextRound(bought);
  assert.equal(next.phase, 'betting');
  assert.equal(next.roundInStage, 2);

  // Depleting opponentChips alone while opponentSoul > 0 does NOT clear stage
  const chipsZeroOnly = resolveOutcome({
    ...base,
    currentBet: 100,
    opponentChips: 100,
    opponentSoul: 2,
    phase: 'playerTurn' as const,
    playerHand: [makeCard('10'), makeCard('10')],
    dealerHand: [makeCard('10'), makeCard('8')],
  });
  assert.equal(chipsZeroOnly.opponentChips, 0);
  assert.equal(chipsZeroOnly.opponentSoul, 1);
  assert.equal(chipsZeroOnly.phase, 'roundEnd');

  // Depleting opponentSoul to 0 triggers stageClear, confiscates all remaining opponentChips, and awards stage bonus chips
  const stageWin = resolveOutcome({
    ...chipsZeroOnly,
    chips: 120,
    currentBet: 20,
    opponentChips: 65,
    opponentSoul: 1,
    phase: 'playerTurn' as const,
    playerHand: [makeCard('10'), makeCard('10')],
    dealerHand: [makeCard('10'), makeCard('8')],
  });
  // +20 bet win, +45 confiscated opponent remaining chips (65-20), +50 stage 1 bonus = 235 total!
  assert.equal(stageWin.opponentSoul, 0);
  assert.equal(stageWin.opponentChips, 0);
  assert.equal(stageWin.chips, 235);
  assert.deepEqual(stageWin.lastVictoryLoot, { confiscatedChips: 45, bonusChips: 50 });
  assert.equal(stageWin.phase, 'stageClear');

  const stage2 = advanceToNextStage(stageWin);
  assert.equal(stage2.stage, 2);
  assert.equal(stage2.opponentChips, 150);
  assert.equal(stage2.opponentSoul, 4);
  assert.equal(stage2.lastVictoryLoot, null);
});

test('difficulty scales opponent Soul and inventory, and hard AI uses Label A & betting tools', () => {
  const easy = createInitialGameState(() => 0.5, 'easy');
  const normal = createInitialGameState(() => 0.5, 'normal');
  const hard = setDifficulty(normal, 'hard');
  assert.equal(easy.opponentMaxSoul, 2);
  assert.equal(normal.opponentMaxSoul, 3);
  assert.equal(hard.opponentMaxSoul, 4);
  assert.equal(hard.opponentInventory.flashlight, 2);

  // Hard AI should apply Label A to turn [10, 6] into [10, A] = 21 to beat player's 20
  const hardTurn = playerStand(
    {
      ...hard,
      phase: 'playerTurn',
      playerHand: [makeCard('10', 'spades'), makeCard('10', 'hearts')],
      dealerHand: [makeCard('10', 'clubs', true), makeCard('6', 'diamonds', false)],
      deck: [makeCard('5', 'spades'), makeCard('4', 'hearts')],
    },
    () => 0.1,
  );
  assert.equal(hardTurn.dealerHand.some((c) => c.hasLabelA), true);
  assert.equal(hardTurn.roundOutcome, 'lose');
  assert.equal(hardTurn.opponentInventory.labelA, 0);

  // Opponent Soul Chip doubles opponent Soul loss on defeat
  const oppSoulChipLoss = resolveOutcome({
    ...hard,
    phase: 'playerTurn',
    opponentSoul: 3,
    opponentSoulChipActive: true,
    playerHand: [makeCard('10'), makeCard('10')],
    dealerHand: [makeCard('10'), makeCard('8')],
  });
  assert.equal(oppSoulChipLoss.opponentSoul, 1);
});

test('achievements evaluate accurately for special rules and milestones', () => {
  const base = createInitialGameState(() => 0.5);
  const winState = {
    ...base,
    phase: 'roundEnd' as const,
    roundOutcome: 'blackjack' as const,
    winsCount: 1,
    currentBet: 80,
    chips: 320,
    soul: 1,
    abyssResetTriggeredThisRound: true,
    usedItemsHistory: ['flashlight', 'labelA', 'substituteTicket', 'soulChip', 'whiteCard'] as const,
    itemsPurchasedCount: 5,
  };
  const earned = evaluateAchievements(
    { ...winState, usedItemsHistory: [...winState.usedItemsHistory] },
    [],
    { playerTotal: 21, isNaturalBlackjack: true, soulRecovered: true, ticketProtectedLoss: true },
  );
  assert.ok(earned.includes('first_win'));
  assert.ok(earned.includes('exact_21'));
  assert.ok(earned.includes('natural_blackjack'));
  assert.ok(earned.includes('abyss_reset'));
  assert.ok(earned.includes('abyss_victory'));
  assert.ok(earned.includes('soul_brink'));
  assert.ok(earned.includes('high_roller'));
  assert.ok(earned.includes('rich_patron'));
  assert.ok(earned.includes('all_items_used'));
  assert.ok(earned.includes('shop_regular'));
});

test('shuffleDeck thoroughly reorders deck and increments shuffleCount', () => {
  const initial = createInitialGameState();
  const orderBefore = initial.deck.map((c) => c.id).join(',');
  const shuffled = shuffleDeck(initial);
  const orderAfter = shuffled.deck.map((c) => c.id).join(',');
  assert.equal(shuffled.deck.length, initial.deck.length);
  assert.equal(shuffled.shuffleCount, initial.shuffleCount + 1);
  assert.notEqual(orderBefore, orderAfter);
});

test('when chips drop to 0 with spare Soul, 1 Soul is exchanged for 50 chips instead of gameOver', () => {
  const base = createInitialGameState(() => 0.5);
  // Loss drops soul 5 -> 4 and chips 100 -> 0 -> exchanges 1 soul (4 -> 3) for 50 chips!
  const rescued = resolveOutcome({
    ...base,
    phase: 'playerTurn',
    chips: 100,
    currentBet: 100,
    soul: 5,
    playerHand: [makeCard('10'), makeCard('6')],
    dealerHand: [makeCard('10'), makeCard('10')],
  });
  assert.equal(rescued.phase, 'roundEnd');
  assert.equal(rescued.chips, 50);
  assert.equal(rescued.soul, 3);
  assert.equal(rescued.soulRescuedThisRound, true);

  // If only 1 Soul remains after round loss and chips reach 0, player cannot trade last soul -> gameOver
  const fatal = resolveOutcome({
    ...base,
    phase: 'playerTurn',
    chips: 100,
    currentBet: 100,
    soul: 2,
    playerHand: [makeCard('10'), makeCard('6')],
    dealerHand: [makeCard('10'), makeCard('10')],
  });
  assert.equal(fatal.phase, 'gameOver');
  assert.equal(fatal.chips, 0);
  assert.equal(fatal.soul, 1);
});

test('face-card Blackjack (J/Q/K + A) beats 10 + A and 3-card 21, while 10 + A beats 20', () => {
  const base = createInitialGameState(() => 0.5);

  // Player J+A beats Dealer 10+A
  const pBjVs10A = resolveOutcome({
    ...base,
    phase: 'playerTurn',
    playerHand: [makeCard('J', 'spades', true), makeCard('A', 'hearts')],
    dealerHand: [makeCard('10', 'clubs', true), makeCard('A', 'diamonds')],
  });
  assert.equal(pBjVs10A.roundOutcome, 'blackjack');
  assert.equal(pBjVs10A.chips, 120);
  assert.equal(pBjVs10A.opponentSoul, 2);

  // Player 10+A loses to Dealer K+A
  const p10AVsDealerBj = resolveOutcome({
    ...base,
    phase: 'playerTurn',
    playerHand: [makeCard('10', 'spades', true), makeCard('A', 'hearts')],
    dealerHand: [makeCard('K', 'clubs', true), makeCard('A', 'diamonds')],
  });
  assert.equal(p10AVsDealerBj.roundOutcome, 'lose');
  assert.equal(p10AVsDealerBj.chips, 80);
  assert.equal(p10AVsDealerBj.soul, 4);

  // Blackjack vs Blackjack pushes
  const bjPush = resolveOutcome({
    ...base,
    phase: 'playerTurn',
    playerHand: [makeCard('Q', 'spades', true), makeCard('A', 'hearts')],
    dealerHand: [makeCard('K', 'clubs', true), makeCard('A', 'diamonds')],
  });
  assert.equal(bjPush.roundOutcome, 'push');

  // 10+A vs 10+A pushes, and 10+A beats 20 as standard win
  const tenAPush = resolveOutcome({
    ...base,
    phase: 'playerTurn',
    playerHand: [makeCard('10', 'spades', true), makeCard('A', 'hearts')],
    dealerHand: [makeCard('10', 'clubs', true), makeCard('A', 'diamonds')],
  });
  assert.equal(tenAPush.roundOutcome, 'push');

  const tenABeats20 = resolveOutcome({
    ...base,
    phase: 'playerTurn',
    playerHand: [makeCard('10', 'spades', true), makeCard('A', 'hearts')],
    dealerHand: [makeCard('10', 'clubs', true), makeCard('K', 'diamonds')],
  });
  assert.equal(tenABeats20.roundOutcome, 'win');
});

test('Five Card (5 cards including Vantablack card <= 21) wins unconditionally on hit', () => {
  const base = createInitialGameState(() => 0.5);

  // Player holds Vantablack blind card + 3 drawn cards totaling 16, draws 5th card (5) -> total 21 -> instant Five Card win even vs Dealer K+A Blackjack!
  const hitState = {
    ...base,
    phase: 'playerTurn' as const,
    playerHand: [
      makeCard('4', 'spades', true),
      makeCard('5', 'hearts'),
      makeCard('4', 'clubs'),
      makeCard('3', 'diamonds'),
    ],
    dealerHand: [makeCard('K', 'spades', true), makeCard('A', 'hearts')],
    deck: [makeCard('5', 'spades'), makeCard('9', 'clubs')],
  };

  const hitRes = playerHit(hitState);
  assert.equal(hitRes.fiveCardTriggered, true);
  assert.equal(hitRes.busted, false);
  assert.equal(hitRes.abyssTriggered, false);
  assert.equal(hitRes.state.phase, 'roundEnd');
  assert.equal(hitRes.state.roundOutcome, 'fiveCard');
  assert.equal(hitRes.state.chips, 120);
  assert.equal(hitRes.state.opponentSoul, 2);

  // 5th card bringing total to exact 22 triggers Abyss Reset (not Five Card)
  const hit22State = {
    ...base,
    phase: 'playerTurn' as const,
    abyssResetAvailable: true,
    playerHand: [
      makeCard('4', 'spades', true),
      makeCard('5', 'hearts'),
      makeCard('4', 'clubs'),
      makeCard('4', 'diamonds'),
    ],
    dealerHand: [makeCard('10', 'spades', true), makeCard('8', 'hearts')],
    deck: [makeCard('5', 'spades')],
  };
  const abyssRes = playerHit(hit22State);
  assert.equal(abyssRes.abyssTriggered, true);
  assert.equal(abyssRes.fiveCardTriggered, false);
  assert.equal(abyssRes.state.phase, 'playerTurn');

  // Dealer AI reaching 5 cards <= 21 stops hitting and wins unconditionally vs player 20
  const dealerFiveCard = playerStand(
    {
      ...base,
      difficulty: 'easy',
      phase: 'playerTurn',
      opponentInventory: { flashlight: 0, labelA: 0, substituteTicket: 0, soulChip: 0, whiteCard: 0 },
      playerHand: [makeCard('10', 'spades'), makeCard('K', 'hearts')],
      dealerHand: [makeCard('2', 'clubs', true), makeCard('3', 'diamonds')],
      deck: [makeCard('3', 'spades'), makeCard('4', 'hearts'), makeCard('4', 'clubs'), makeCard('9', 'diamonds')],
    },
    () => 0.9,
  );
  assert.equal(dealerFiveCard.dealerHand.length, 5);
  assert.equal(evaluateHand(dealerFiveCard.dealerHand).isFiveCard, true);
  assert.equal(dealerFiveCard.roundOutcome, 'lose');
});



