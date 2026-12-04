import { isWinOutcome } from './rules';
import { AchievementDef, GameState } from './types';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_win',
    titleJa: '静かなる初勝',
    titleEn: 'First Light',
    descriptionJa: '初めてラウンドに勝利する。',
    iconKey: 'trophy',
  },
  {
    id: 'exact_21',
    titleJa: '均衡の二十一',
    titleEn: 'Equilibrium 21',
    descriptionJa: '手札の合計がちょうど21でラウンドに勝利する。',
    iconKey: 'twentyone',
  },
  {
    id: 'natural_blackjack',
    titleJa: '漆黒の二十一',
    titleEn: 'VantablackJack',
    descriptionJa: '絵札（J・Q・K）＋Aのブラックジャックで勝利する。',
    iconKey: 'blackjack',
  },
  {
    id: 'abyss_reset',
    titleJa: '深淵の特例',
    titleEn: 'Abyss Reset',
    descriptionJa: '手札合計22となり、アビス・リセットを発動する。',
    iconKey: 'abyss',
  },
  {
    id: 'abyss_victory',
    titleJa: '零からの生還',
    titleEn: 'From Zero',
    descriptionJa: 'アビス・リセットを発動したラウンドで勝利する。',
    iconKey: 'revival',
  },
  {
    id: 'soul_recovery',
    titleJa: '灯火の回復',
    titleEn: 'Kindled Soul',
    descriptionJa: 'ソウルチップを賭けて勝利し、ソウルを回復する。',
    iconKey: 'soul',
  },
  {
    id: 'soul_brink',
    titleJa: '消えゆく境界',
    titleEn: 'Edge of Dark',
    descriptionJa: '残りソウル1の状態でラウンドに勝利する。',
    iconKey: 'brink',
  },
  {
    id: 'white_escape',
    titleJa: '超高反射の白',
    titleEn: '98.1% Reflection',
    descriptionJa: '白いカードを使い、ラウンドを強制スキップする。',
    iconKey: 'white',
  },
  {
    id: 'flashlight_scholar',
    titleJa: '一筋の照射',
    titleEn: 'Piercing Beam',
    descriptionJa: '懐中電灯で伏せカードまたは山札を照らす。',
    iconKey: 'flashlight',
  },
  {
    id: 'label_alchemist',
    titleJa: '書き換えられた印',
    titleEn: 'Marked Ace',
    descriptionJa: 'レッテル「A」でカードの値を書き換える。',
    iconKey: 'label',
  },
  {
    id: 'ticket_shield',
    titleJa: '身代わりの証',
    titleEn: 'Paper Shield',
    descriptionJa: '代替券を使い、敗北時のチップ没収を回避する。',
    iconKey: 'ticket',
  },
  {
    id: 'all_items_used',
    titleJa: '卓上の蒐集家',
    titleEn: 'Curator of Tools',
    descriptionJa: '全5種類の卓上アイテムをすべて使用する。',
    iconKey: 'collector',
  },
  {
    id: 'high_roller',
    titleJa: '豪胆なる夜',
    titleEn: 'High Stakes',
    descriptionJa: '80チップ以上を賭けた勝負に勝利する。',
    iconKey: 'highroller',
  },
  {
    id: 'rich_patron',
    titleJa: '満ちたる卓',
    titleEn: 'Full Treasury',
    descriptionJa: '所持チップが300以上に達する。',
    iconKey: 'wealth',
  },
  {
    id: 'shop_regular',
    titleJa: '静寂の顧客',
    titleEn: 'Night Patron',
    descriptionJa: 'ショップでアイテムを累計5回購入する。',
    iconKey: 'shop',
  },
  {
    id: 'stage_1_clear',
    titleJa: '第一夜の終幕',
    titleEn: 'First Night',
    descriptionJa: '第1ステージ「眠らぬピアニスト」を攻略する。',
    iconKey: 'night1',
  },
  {
    id: 'stage_2_clear',
    titleJa: '第二夜の終幕',
    titleEn: 'Second Night',
    descriptionJa: '第2ステージ「懐中時計の仲買人」を攻略する。',
    iconKey: 'night2',
  },
  {
    id: 'all_stages_clear',
    titleJa: '黒より黒い夜明け',
    titleEn: 'Master of the Abyss',
    descriptionJa: '全4ステージを制覇し、夜を乗り越える。',
    iconKey: 'crown',
  },
];

const STORAGE_KEY = 'vantablackjack_achievements_v1';

export function loadUnlockedAchievements(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveUnlockedAchievements(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // Ignore storage quota issues
  }
}

export interface AchievementContext {
  playerTotal?: number;
  isNaturalBlackjack?: boolean;
  soulRecovered?: boolean;
  ticketProtectedLoss?: boolean;
  usedItem?: string;
}

export function evaluateAchievements(
  state: GameState,
  alreadyUnlocked: string[],
  ctx: AchievementContext = {},
): string[] {
  const unlocked = new Set(alreadyUnlocked);
  const newlyEarned: string[] = [];

  const grant = (id: string) => {
    if (!unlocked.has(id)) {
      unlocked.add(id);
      newlyEarned.push(id);
    }
  };

  if (state.winsCount >= 1) grant('first_win');
  if (isWinOutcome(state.roundOutcome) && ctx.playerTotal === 21) {
    grant('exact_21');
  }
  if (ctx.isNaturalBlackjack && state.roundOutcome === 'blackjack') {
    grant('natural_blackjack');
  }
  if (state.abyssResetTriggeredThisRound) {
    grant('abyss_reset');
  }
  if (state.abyssResetTriggeredThisRound && isWinOutcome(state.roundOutcome)) {
    grant('abyss_victory');
  }
  if (ctx.soulRecovered) grant('soul_recovery');
  if (state.soul === 1 && isWinOutcome(state.roundOutcome)) {
    grant('soul_brink');
  }
  if (state.roundOutcome === 'skipped') grant('white_escape');
  if (ctx.usedItem === 'flashlight') grant('flashlight_scholar');
  if (ctx.usedItem === 'labelA') grant('label_alchemist');
  if (ctx.ticketProtectedLoss) grant('ticket_shield');
  if (state.usedItemsHistory.length >= 5) grant('all_items_used');
  if (isWinOutcome(state.roundOutcome) && state.currentBet >= 80) {
    grant('high_roller');
  }
  if (state.chips >= 300) grant('rich_patron');
  if (state.itemsPurchasedCount >= 5) grant('shop_regular');
  if (state.phase === 'stageClear' || state.phase === 'victory') {
    if (state.stage >= 1 && state.opponentSoul <= 0) grant('stage_1_clear');
    if (state.stage >= 2 && state.opponentSoul <= 0) grant('stage_2_clear');
  }
  if (state.phase === 'victory') {
    grant('stage_1_clear');
    grant('stage_2_clear');
    grant('all_stages_clear');
  }

  return newlyEarned;
}
