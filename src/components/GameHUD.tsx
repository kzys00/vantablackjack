import React from 'react';
import {
  DIFFICULTY_META,
  evaluateHand,
  evaluateKnownPlayerHand,
  formatCardName,
  isWinOutcome,
  OPPONENTS,
} from '../game/rules';
import { GameState } from '../game/types';
import {
  BookLineIcon,
  ChipIcon,
  PauseIcon,
  SoulVesselIcon,
  SoundIcon,
  TrophyLineIcon,
} from './LineIcons';

export interface PvpHudInfo {
  mode: 'quickplay' | 'room';
  role: 'host' | 'guest';
  roomCode: string | null;
  localName: string;
  remoteName: string;
  isMyTurn: boolean;
  myBetLocked: boolean;
  oppBetLocked: boolean;
  oppBet: number;
  myReadyNext: boolean;
  oppReadyNext: boolean;
}

interface GameHUDProps {
  state: GameState;
  muted: boolean;
  pvpInfo?: PvpHudInfo | null;
  hoverTooltip: { label: string; subLabel: string; x: number; y: number } | null;
  onChangeBet: (bet: number) => void;
  onShuffle: () => void;
  onDeal: () => void;
  onHit: () => void;
  onStand: () => void;
  onCancelTargeting: () => void;
  onOpenShop: () => void;
  onNextRound: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenAchievements: () => void;
  onOpenRules: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  state,
  muted,
  pvpInfo = null,
  hoverTooltip,
  onChangeBet,
  onShuffle,
  onDeal,
  onHit,
  onStand,
  onCancelTargeting,
  onOpenShop,
  onNextRound,
  onToggleMute,
  onPause,
  onOpenAchievements,
  onOpenRules,
}) => {
  const opponent = OPPONENTS[state.stage - 1] ?? OPPONENTS[0];
  const minBet = Math.min(10, state.chips);

  // Hand score readouts (respecting Vantablack hidden 1st card)
  const playerKnown = evaluateKnownPlayerHand(state.playerHand);
  const playerAllRevealed =
    state.playerHand.length > 0 &&
    state.playerHand.every((c) => !c.isBlind);
  const playerFullEval = evaluateHand(state.playerHand);

  const dealerAllRevealed =
    state.dealerHand.length > 0 &&
    state.dealerHand.every((c) => !c.isBlind);
  const dealerKnown = evaluateKnownPlayerHand(state.dealerHand);
  const dealerFullEval = evaluateHand(state.dealerHand);

  // Soul darkness creep vignette (5 = light & open, 1 = deep edge darkness)
  const darknessOpacity = Math.max(0.18, 1 - state.soul / state.maxSoul);
  const clearZonePct = 48 - (state.maxSoul - state.soul) * 6;

  const diffMeta = DIFFICULTY_META[state.difficulty];
  const opponentToolCount =
    state.opponentInventory.flashlight +
    state.opponentInventory.labelA +
    state.opponentInventory.substituteTicket +
    state.opponentInventory.soulChip +
    state.opponentInventory.whiteCard;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none">
      {/* Peripheral darkness vignette driven by Soul level */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-700"
        style={{
          background: `radial-gradient(ellipse at 50% 48%, rgba(2,2,3,0) ${clearZonePct}%, rgba(2,2,3,${(0.55 + darknessOpacity * 0.42).toFixed(2)}) 100%)`,
        }}
      />

      {/* Top Perimeter Bar */}
      <div className="relative z-10 flex items-start justify-between p-4 sm:p-6">
        {/* Top-Left: Opponent & Soul / Chips */}
        <div className="space-y-2 bg-[#060608]/82 border border-[#e6e2d8]/15 px-4 py-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            {pvpInfo ? (
              <>
                <span className="text-[10px] tracking-[0.22em] uppercase text-[#8f897d]">
                  {pvpInfo.mode === 'room'
                    ? `ROOM ${pvpInfo.roomCode ?? ''}`
                    : 'QUICK PLAY'}{' '}
                  · R{state.roundInStage}
                </span>
                <span className="text-sm font-medium text-[#ebe6dc]">
                  vs {pvpInfo.remoteName}
                </span>
                <span className="border border-[#e6e2d8]/25 px-1.5 py-0.5 text-[9px] tracking-[0.2em] uppercase text-[#cfc9bc]">
                  ONLINE
                </span>
              </>
            ) : (
              <>
                <span className="text-[10px] tracking-[0.24em] uppercase text-[#8f897d]">
                  STAGE {state.stage} · R{state.roundInStage}
                </span>
                <span className="text-sm font-medium text-[#ebe6dc]">
                  {opponent.nameJa}
                </span>
                <span className="border border-[#e6e2d8]/25 px-1.5 py-0.5 text-[9px] tracking-[0.2em] uppercase text-[#cfc9bc]">
                  {diffMeta.labelEn}
                </span>
              </>
            )}
          </div>

          <div className="space-y-1.5">
            {/* Player Soul & Chips */}
            <div className="flex flex-wrap items-center gap-3">
              <div
                className="flex items-center gap-1"
                aria-label={`Your Soul ${state.soul} of ${state.maxSoul}`}
              >
                <span className="w-8 text-[10px] tracking-[0.18em] uppercase text-[#cfc9bc]">
                  YOU
                </span>
                {Array.from({ length: state.maxSoul }).map((_, i) => (
                  <SoulVesselIcon
                    key={i}
                    filled={i < state.soul}
                    className={`w-3.5 h-3.5 ${
                      i < state.soul ? 'text-[#e8e3d8]' : 'text-[#48453f]'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-[#ebe6dc] border-l border-[#e6e2d8]/15 pl-3">
                <ChipIcon className="w-3.5 h-3.5 text-[#cfc9bc]" />
                <span className="font-mono-num text-sm">{state.chips}</span>
              </div>
            </div>

            {/* Opponent Soul, Chips & Tools */}
            <div className="flex flex-wrap items-center gap-3">
              <div
                className="flex items-center gap-1"
                aria-label={`Opponent Soul ${state.opponentSoul} of ${state.opponentMaxSoul}`}
              >
                <span className="w-8 text-[10px] tracking-[0.18em] uppercase text-[#8c867a]">
                  FOE
                </span>
                {Array.from({ length: state.opponentMaxSoul }).map((_, i) => (
                  <SoulVesselIcon
                    key={i}
                    filled={i < state.opponentSoul}
                    className={`w-3.5 h-3.5 ${
                      i < state.opponentSoul ? 'text-[#beb7a8]' : 'text-[#393631]'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2.5 text-[#a9a396] border-l border-[#e6e2d8]/15 pl-3 text-xs">
                <span className="font-mono-num text-sm">{state.opponentChips}</span>
                <span className="text-[10px] tracking-[0.14em] uppercase text-[#7d776c]">
                  TOOLS {opponentToolCount}
                </span>
                {pvpInfo && state.phase === 'betting' && (
                  <span className="text-[10px] text-[#dcd7cc]">
                    · {pvpInfo.oppBetLocked ? '準備完了' : '調整中'}
                  </span>
                )}
                {pvpInfo && state.phase !== 'betting' && (
                  <span className="text-[10px] text-[#a9a396] font-mono-num">
                    · BET {pvpInfo.oppBet}
                  </span>
                )}
                {state.opponentSubstituteTicketActive && (
                  <span className="text-[10px] text-[#dcd7cc]">· 代替券</span>
                )}
                {state.opponentSoulChipActive && (
                  <span className="text-[10px] text-[#dcd7cc]">· ソウルチップ</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-0.5 text-[10px] tracking-[0.16em] uppercase text-[#8a8479]">
            <span>
              ABYSS RESET (22):{' '}
              <strong className="text-[#dcd7cc] font-normal">
                {state.abyssResetAvailable ? 'READY' : 'USED'}
              </strong>
            </span>
            <span className="border-l border-[#e6e2d8]/15 pl-3 font-mono-num">
              DECK {state.deck.length}
            </span>
          </div>
        </div>

        {/* Top-Right Utility Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAchievements();
            }}
            aria-label="Open achievements"
            title="Achievements"
            className="flex h-9 w-9 items-center justify-center border border-[#e6e2d8]/20 bg-[#08080b]/85 text-[#d8d3c8] hover:border-[#e6e2d8]/60 hover:text-white cursor-pointer"
          >
            <TrophyLineIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenRules();
            }}
            aria-label="Open rules"
            title="Rules"
            className="flex h-9 w-9 items-center justify-center border border-[#e6e2d8]/20 bg-[#08080b]/85 text-[#d8d3c8] hover:border-[#e6e2d8]/60 hover:text-white cursor-pointer"
          >
            <BookLineIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title="Mute (M)"
            className="flex h-9 w-9 items-center justify-center border border-[#e6e2d8]/20 bg-[#08080b]/85 text-[#d8d3c8] hover:border-[#e6e2d8]/60 hover:text-white cursor-pointer"
          >
            <SoundIcon muted={muted} className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game"
            title="Pause (Esc / P)"
            className="flex h-9 w-9 items-center justify-center border border-[#e6e2d8]/20 bg-[#08080b]/85 text-[#d8d3c8] hover:border-[#e6e2d8]/60 hover:text-white cursor-pointer"
          >
            <PauseIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Floating 3D Hover Tooltip above hovered 3D Tabletop Tool / Card */}
      {hoverTooltip && (
        <div
          className="fixed z-30 pointer-events-none -translate-x-1/2 -translate-y-full pb-3"
          style={{
            left: `${Math.min(Math.max(hoverTooltip.x, 140), window.innerWidth - 140)}px`,
            top: `${Math.max(hoverTooltip.y, 110)}px`,
          }}
        >
          <div className="w-60 border border-[#e6e2d8]/35 bg-[#07070a]/95 px-3.5 py-2.5 text-left shadow-xl">
            <div className="text-xs font-medium text-[#ede8de]">
              {hoverTooltip.label}
            </div>
            <div className="mt-0.5 text-[11px] leading-snug text-[#a59f93]">
              {hoverTooltip.subLabel}
            </div>
          </div>
        </div>
      )}

      {/* Hand Totals Readout, Narration & Bottom Action Dock */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[94vw] max-w-2xl pointer-events-none">
        {/* Contextual Narration / Flashlight Peek / Targeting Prompt */}
        <div className="mb-1.5 text-center pointer-events-none">
          <div className="inline-block border border-[#e6e2d8]/15 bg-[#060609]/88 px-4 py-1.5">
            <p className="text-xs text-[#dbd5c9] tracking-wide">
              {state.roundMessage}
            </p>
            {state.opponentLastAction && (
              <div className="mt-0.5 text-[11px] text-[#b4aea2]">
                {state.opponentLastAction}
              </div>
            )}
            {state.lastPeeked && state.phase === 'playerTurn' && (
              <div className="mt-0.5 text-[11px] font-mono-num tracking-[0.14em] text-[#f0ebe1]">
                照射結果：{formatCardName(state.lastPeeked.card)}
              </div>
            )}
            {state.phase === 'targeting' && (
              <button
                type="button"
                onClick={onCancelTargeting}
                className="pointer-events-auto mt-1.5 border border-[#e6e2d8]/35 px-3 py-1 text-[10px] tracking-[0.2em] uppercase text-[#e6e2d8] hover:bg-[#e6e2d8] hover:text-[#050507] cursor-pointer"
              >
                CANCEL TARGETING
              </button>
            )}
          </div>
        </div>
        {/* Live Hand Score Pill-free Strip during active hands */}
        {(state.playerHand.length > 0 || state.dealerHand.length > 0) && (
          <div className="mb-1.5 flex items-center justify-center gap-6 text-xs pointer-events-none">
            <div className="border border-[#e6e2d8]/15 bg-[#060609]/88 px-3.5 py-1">
              <span className="text-[10px] tracking-[0.18em] uppercase text-[#8c867a] mr-2">
                FOE HAND
              </span>
              <span className="font-mono-num text-sm text-[#dcd7cc]">
                {dealerAllRevealed
                  ? `${dealerFullEval.total}${dealerFullEval.isFiveCard ? ' · 5-CARD' : dealerFullEval.isBlackjack ? ' · BJ' : ''}`
                  : dealerKnown.hasHiddenUnknown
                    ? `? + ${dealerKnown.knownTotal}`
                    : dealerKnown.knownTotal}
              </span>
            </div>
            <div className="border border-[#e6e2d8]/25 bg-[#060609]/90 px-3.5 py-1">
              <span className="text-[10px] tracking-[0.18em] uppercase text-[#8c867a] mr-2">
                YOUR HAND
              </span>
              <span className="font-mono-num text-sm text-[#f0ebe1]">
                {state.playerHand.length === 0
                  ? '0'
                  : playerAllRevealed
                    ? `${playerFullEval.total}${playerFullEval.isFiveCard ? ' · 5-CARD' : playerFullEval.isBlackjack ? ' · BJ' : ''}`
                    : playerKnown.hasHiddenUnknown
                      ? `? + ${playerKnown.knownTotal}`
                      : playerKnown.knownTotal}
              </span>
            </div>
          </div>
        )}

        {/* Main Compact Bottom Dock */}
        <div className="pointer-events-auto border border-[#e6e2d8]/25 bg-[#07070a]/92 px-4 py-2.5 shadow-2xl">
          {state.phase === 'betting' && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 w-full sm:w-auto flex-1">
                <span className="text-[10px] tracking-[0.2em] uppercase text-[#8f897d] shrink-0">
                  BET
                </span>
                <input
                  type="range"
                  aria-label="Bet amount"
                  min={minBet}
                  max={Math.max(minBet, state.chips)}
                  step={5}
                  disabled={Boolean(pvpInfo?.myBetLocked)}
                  value={state.currentBet}
                  onChange={(e) => onChangeBet(Number(e.target.value))}
                  className="vb-slider w-full disabled:opacity-50"
                />
                <span className="font-mono-num text-base text-[#ebe6dc] w-12 text-right shrink-0">
                  {state.currentBet}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {[10, 25, 50].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={state.chips < amt || Boolean(pvpInfo?.myBetLocked)}
                    onClick={() => onChangeBet(amt)}
                    className={`border px-2.5 py-1.5 font-mono-num text-xs ${
                      state.chips >= amt && !pvpInfo?.myBetLocked
                        ? 'border-[#e6e2d8]/25 text-[#ccc6ba] hover:border-[#e6e2d8]/60 hover:text-white cursor-pointer'
                        : 'border-[#e6e2d8]/10 text-[#4c4842] cursor-not-allowed'
                    }`}
                  >
                    {amt}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={Boolean(pvpInfo?.myBetLocked)}
                  onClick={onShuffle}
                  className={`ml-1 border px-3.5 py-1.5 text-xs font-display tracking-[0.18em] uppercase ${
                    pvpInfo?.myBetLocked
                      ? 'border-[#e6e2d8]/15 bg-[#0c0c10] text-[#5e5950] cursor-not-allowed'
                      : 'border-[#e6e2d8]/35 bg-[#121217] text-[#dcd7cc] hover:border-[#e6e2d8] hover:text-white cursor-pointer'
                  }`}
                >
                  SHUFFLE
                </button>
                <button
                  type="button"
                  onClick={onDeal}
                  className={`border px-6 py-1.5 text-xs font-display tracking-[0.22em] uppercase cursor-pointer whitespace-nowrap ${
                    pvpInfo?.myBetLocked
                      ? 'border-[#e6e2d8]/45 bg-[#16161d] text-[#ebe6dc] hover:border-[#e6e2d8]'
                      : 'border-[#e8e3d8] bg-[#e8e3d8] text-[#050507] hover:bg-white'
                  }`}
                >
                  {pvpInfo
                    ? pvpInfo.myBetLocked
                      ? 'WAITING FOE'
                      : 'LOCK BET'
                    : 'DEAL'}
                </button>
              </div>
            </div>
          )}

          {(state.phase === 'playerTurn' || state.phase === 'targeting') && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#9b9588]">
                賭け金 <span className="font-mono-num text-[#ebe6dc]">{state.currentBet}</span>
                {state.substituteTicketActive && ' · 代替券有効'}
                {state.soulChipActive && ' · ソウルチップ賭け'}
                <span className="hidden sm:inline ml-2 text-[#777166]">
                  （卓上左右の道具を直接クリックで使用可能）
                </span>
              </div>
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onHit}
                  className="border border-[#e8e3d8] bg-[#e8e3d8] px-6 py-2 text-xs font-display tracking-[0.2em] uppercase text-[#050507] hover:bg-white cursor-pointer"
                >
                  HIT [H]
                </button>
                <button
                  type="button"
                  onClick={onStand}
                  className="border border-[#e6e2d8]/45 bg-[#121217] px-6 py-2 text-xs font-display tracking-[0.2em] uppercase text-[#ebe6dc] hover:bg-[#e6e2d8] hover:text-[#050507] cursor-pointer"
                >
                  STAND [S]
                </button>
              </div>
            </div>
          )}

          {state.phase === 'dealerTurn' && pvpInfo && (
            <div className="flex flex-wrap items-center justify-between gap-3 py-1">
              <div className="text-xs text-[#9b9588]">
                賭け金 <span className="font-mono-num text-[#ebe6dc]">{state.currentBet}</span>
                {state.substituteTicketActive && ' · 代替券有効'}
                {state.soulChipActive && ' · ソウルチップ賭け'}
              </div>
              <div className="text-xs tracking-[0.14em] uppercase text-[#dbd5c9]">
                {pvpInfo.remoteName} IS ACTING...
              </div>
            </div>
          )}

          {state.phase === 'roundEnd' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-[#e6e2d8]">
                {state.roundOutcome === 'fiveCard'
                  ? 'FIVE CARD — '
                  : state.roundOutcome === 'blackjack'
                    ? 'BLACKJACK — '
                    : isWinOutcome(state.roundOutcome)
                      ? 'VICTORY — '
                      : state.roundOutcome === 'lose'
                        ? 'DEFEAT — '
                        : state.roundOutcome === 'skipped'
                          ? 'SKIPPED — '
                          : 'PUSH — '}
                <span className="text-[#aba599]">
                  {pvpInfo
                    ? pvpInfo.oppReadyNext
                      ? `${pvpInfo.remoteName} は次の局の準備完了`
                      : `${pvpInfo.remoteName} が準備中です`
                    : state.roundOutcome === 'skipped'
                      ? state.opponentUsedWhiteCard
                        ? '相手が白いカードで局をスキップしました。'
                        : '白いカードによりこの局を見送りました。'
                      : opponent[
                          isWinOutcome(state.roundOutcome) ? 'quoteWin' : 'quoteLose'
                        ]}
                </span>
              </div>
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="border border-[#e6e2d8]/40 bg-[#121217] px-4 py-2 text-xs font-display tracking-[0.18em] uppercase text-[#ebe6dc] hover:border-[#e6e2d8] cursor-pointer"
                >
                  SHOP
                </button>
                <button
                  type="button"
                  onClick={onNextRound}
                  className={`border px-5 py-2 text-xs font-display tracking-[0.2em] uppercase cursor-pointer whitespace-nowrap ${
                    pvpInfo?.myReadyNext
                      ? 'border-[#e6e2d8]/45 bg-[#16161d] text-[#ebe6dc] hover:border-[#e6e2d8]'
                      : 'border-[#e8e3d8] bg-[#e8e3d8] text-[#050507] hover:bg-white'
                  }`}
                >
                  {pvpInfo
                    ? pvpInfo.myReadyNext
                      ? 'WAITING FOE'
                      : 'NEXT ROUND'
                    : 'NEXT ROUND'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
