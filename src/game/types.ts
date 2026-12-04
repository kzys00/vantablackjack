export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export type Rank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K';

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
  isBlind: boolean; // True for the 1st Vantablack card until revealed
  peekedByFlashlight: boolean; // Player saw this card via Flashlight
  hasLabelA: boolean; // Rewritten to Ace via "A" Label Sticker
}

export type ItemId =
  | 'flashlight'
  | 'labelA'
  | 'substituteTicket'
  | 'soulChip'
  | 'whiteCard';

export type Inventory = Record<ItemId, number>;

export interface ItemMeta {
  id: ItemId;
  nameJa: string;
  nameEn: string;
  shortDesc: string;
  price: number;
  side: 'left' | 'right';
  usablePhases: ('betting' | 'playerTurn')[];
}

export type GamePhase =
  | 'betting'
  | 'dealing'
  | 'playerTurn'
  | 'targeting'
  | 'dealerTurn'
  | 'roundEnd'
  | 'shop'
  | 'stageClear'
  | 'victory'
  | 'gameOver';

export type RoundOutcome =
  | 'win'
  | 'blackjack'
  | 'fiveCard'
  | 'lose'
  | 'push'
  | 'skipped'
  | null;

export type TargetingMode =
  | null
  | 'flashlight'
  | 'labelA';

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface OpponentConfig {
  stage: number;
  id: string;
  nameJa: string;
  nameEn: string;
  titleJa: string;
  startingChips: number;
  startingSoul: number;
  quoteOpening: string;
  quoteWin: string;
  quoteLose: string;
}

export interface PeekedInfo {
  target: 'playerBlind' | 'dealerBlind' | 'deckTop';
  card: Card;
}

export interface GameState {
  stage: number;
  roundInStage: number;
  totalRoundsPlayed: number;
  difficulty: Difficulty;
  phase: GamePhase;
  chips: number;
  opponentChips: number;
  soul: number;
  maxSoul: number;
  opponentSoul: number;
  opponentMaxSoul: number;
  currentBet: number;
  abyssResetAvailable: boolean;
  abyssResetTriggeredThisRound: boolean;
  substituteTicketActive: boolean;
  soulChipActive: boolean;
  opponentSubstituteTicketActive: boolean;
  opponentSoulChipActive: boolean;
  deck: Card[];
  playerHand: Card[];
  dealerHand: Card[];
  inventory: Inventory;
  opponentInventory: Inventory;
  targetingMode: TargetingMode;
  lastPeeked: PeekedInfo | null;
  roundOutcome: RoundOutcome;
  roundMessage: string;
  opponentLastAction: string | null;
  opponentUsedWhiteCard: boolean;
  shuffleCount: number;
  soulRescuedThisRound: boolean;
  lastVictoryLoot: { confiscatedChips: number; bonusChips: number } | null;
  gameOverReason: 'chips' | 'soul' | null;
  // Stats for achievements & run summary
  winsCount: number;
  itemsPurchasedCount: number;
  usedItemsHistory: ItemId[];
  bestChips: number;
}

export interface AchievementDef {
  id: string;
  titleJa: string;
  titleEn: string;
  descriptionJa: string;
  iconKey:
    | 'trophy'
    | 'twentyone'
    | 'blackjack'
    | 'abyss'
    | 'revival'
    | 'soul'
    | 'brink'
    | 'white'
    | 'flashlight'
    | 'label'
    | 'ticket'
    | 'collector'
    | 'highroller'
    | 'wealth'
    | 'shop'
    | 'night1'
    | 'night2'
    | 'crown';
}
