import React from 'react';
import { DIFFICULTY_META, OPPONENTS } from '../game/rules';
import { Difficulty, GameState } from '../game/types';

export interface PvpStatusModalInfo {
  mode: 'quickplay' | 'room';
  remoteName: string;
  disconnected: boolean;
  myRematchRequested: boolean;
  oppRematchRequested: boolean;
  onRequestRematch: () => void;
}

interface StatusModalProps {
  mode: 'paused' | 'stageClear' | 'victory' | 'gameOver';
  state: GameState;
  pvpStatus?: PvpStatusModalInfo | null;
  onChangeDifficulty?: (difficulty: Difficulty) => void;
  onResume?: () => void;
  onAdvanceStage?: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard'];

export const StatusModal: React.FC<StatusModalProps> = ({
  mode,
  state,
  pvpStatus = null,
  onChangeDifficulty,
  onResume,
  onAdvanceStage,
  onRestart,
  onReturnTitle,
}) => {
  const opponent = OPPONENTS[state.stage - 1] ?? OPPONENTS[0];

  const kicker = pvpStatus
    ? pvpStatus.disconnected
      ? 'CONNECTION LOST'
      : mode === 'paused'
        ? `ONLINE MATCH · ${pvpStatus.mode === 'room' ? 'ROOM' : 'QUICK PLAY'}`
        : 'ONLINE MATCH RESULT'
    : mode === 'paused'
      ? 'TABLE SUSPENDED'
      : mode === 'stageClear'
        ? `STAGE ${state.stage} CLEARED`
        : mode === 'victory'
          ? 'ALL NIGHTS SURMOUNTED'
          : state.gameOverReason === 'soul'
            ? 'CONSUMED BY 99.965% DARKNESS'
            : 'TREASURY EXHAUSTED';

  const title = pvpStatus
    ? pvpStatus.disconnected
      ? 'DISCONNECTED'
      : mode === 'paused'
        ? 'PAUSED'
        : mode === 'victory'
          ? 'VICTORY'
          : 'DEFEAT'
    : mode === 'paused'
      ? 'PAUSED'
      : mode === 'stageClear'
        ? 'NEXT NIGHT'
        : mode === 'victory'
          ? 'DAWN OF VANTABLACK'
          : 'GAME OVER';

  const bodyCopy = pvpStatus
    ? pvpStatus.disconnected
      ? `${pvpStatus.remoteName} との通信が切断されました。`
      : mode === 'paused'
        ? `${pvpStatus.remoteName} とのオンライン対局中です。`
        : state.roundMessage
    : mode === 'paused'
      ? `${opponent.nameJa}との対局を一時停止しています。`
      : state.roundMessage;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md border border-[#e6e2d8]/30 bg-[#07070a] p-7 text-center shadow-2xl">
        <div className="text-[10px] tracking-[0.28em] uppercase text-[#948e82]">
          {kicker}
        </div>
        <h2 className="mt-2 font-display text-2xl sm:text-3xl tracking-[0.16em] text-[#ede8de]">
          {title}
        </h2>
        <p className="mt-3 text-xs sm:text-sm leading-relaxed text-[#b2aca0]">
          {bodyCopy}
        </p>

        {/* 4 crisp tabular-nums stat tiles */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-y border-[#e6e2d8]/15 py-4">
          <div>
            <div className="text-[10px] tracking-[0.2em] uppercase text-[#878176]">
              {pvpStatus ? 'ROUND' : 'STAGE'}
            </div>
            <div className="mt-1 font-mono-num text-lg text-[#ebe6dc]">
              {pvpStatus ? `R${state.roundInStage}` : `${state.stage}/${OPPONENTS.length}`}
            </div>
          </div>
          <div>
            <div className="text-[10px] tracking-[0.2em] uppercase text-[#878176]">
              CHIPS
            </div>
            <div className="mt-1 font-mono-num text-lg text-[#ebe6dc]">
              {state.chips}
            </div>
          </div>
          <div>
            <div className="text-[10px] tracking-[0.2em] uppercase text-[#878176]">
              YOU SOUL
            </div>
            <div className="mt-1 font-mono-num text-lg text-[#ebe6dc]">
              {state.soul}/{state.maxSoul}
            </div>
          </div>
          <div>
            <div className="text-[10px] tracking-[0.2em] uppercase text-[#878176]">
              FOE SOUL
            </div>
            <div className="mt-1 font-mono-num text-lg text-[#ebe6dc]">
              {state.opponentSoul}/{state.opponentMaxSoul}
            </div>
          </div>
        </div>

        {(mode === 'stageClear' || mode === 'victory') && state.lastVictoryLoot && (
          <div className="mt-4 grid grid-cols-2 gap-2.5 border border-[#e6e2d8]/20 bg-[#0d0d12] px-4 py-3">
            <div>
              <div className="text-[10px] tracking-[0.18em] uppercase text-[#8f897d]">
                CONFISCATED
              </div>
              <div className="mt-0.5 font-mono-num text-base text-[#ebe6dc]">
                +{state.lastVictoryLoot.confiscatedChips}
              </div>
            </div>
            <div className="border-l border-[#e6e2d8]/15 pl-2.5">
              <div className="text-[10px] tracking-[0.18em] uppercase text-[#8f897d]">
                STAGE BONUS
              </div>
              <div className="mt-0.5 font-mono-num text-base text-[#f5efe2]">
                +{state.lastVictoryLoot.bonusChips}
              </div>
            </div>
          </div>
        )}

        {mode === 'paused' && !pvpStatus && onChangeDifficulty && (
          <div className="mt-4 text-left">
            <div className="flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-[#878176] mb-2">
              <span>DIFFICULTY</span>
              <span className="normal-case tracking-normal text-[#b2aca0]">
                {DIFFICULTY_META[state.difficulty].labelJa}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTY_ORDER.map((id) => {
                const meta = DIFFICULTY_META[id];
                const active = state.difficulty === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeDifficulty(id)}
                    className={`border px-2 py-1.5 text-center transition-colors cursor-pointer ${
                      active
                        ? 'border-[#e8e3d8] bg-[#e8e3d8] text-[#050507]'
                        : 'border-[#e6e2d8]/25 text-[#c8c2b6] hover:border-[#e6e2d8]/65 hover:text-white'
                    }`}
                  >
                    <div className="font-display text-[10px] tracking-[0.18em] uppercase">
                      {meta.labelEn}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {pvpStatus && !pvpStatus.disconnected && pvpStatus.oppRematchRequested && (
          <p className="mt-4 text-xs text-[#dfd9cc]">
            {pvpStatus.remoteName} が再戦を希望しています。
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {mode === 'paused' && onResume && (
            <button
              type="button"
              onClick={onResume}
              className="w-full border border-[#e8e3d8] bg-[#e8e3d8] py-2.5 text-xs font-display tracking-[0.22em] uppercase text-[#050507] hover:bg-white cursor-pointer"
            >
              RESUME
            </button>
          )}

          {mode === 'stageClear' && onAdvanceStage && (
            <button
              type="button"
              onClick={onAdvanceStage}
              className="w-full border border-[#e8e3d8] bg-[#e8e3d8] py-2.5 text-xs font-display tracking-[0.22em] uppercase text-[#050507] hover:bg-white cursor-pointer"
            >
              PROCEED TO STAGE {state.stage + 1}
            </button>
          )}

          {(mode === 'victory' || mode === 'gameOver') && !pvpStatus && (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full border border-[#e8e3d8] bg-[#e8e3d8] py-2.5 text-xs font-display tracking-[0.22em] uppercase text-[#050507] hover:bg-white cursor-pointer"
            >
              PLAY AGAIN
            </button>
          )}

          {(mode === 'victory' || mode === 'gameOver') &&
            pvpStatus &&
            !pvpStatus.disconnected && (
              <button
                type="button"
                onClick={pvpStatus.onRequestRematch}
                className={`w-full border py-2.5 text-xs font-display tracking-[0.22em] uppercase cursor-pointer ${
                  pvpStatus.myRematchRequested
                    ? 'border-[#e6e2d8]/45 bg-[#15151c] text-[#ebe6dc]'
                    : 'border-[#e8e3d8] bg-[#e8e3d8] text-[#050507] hover:bg-white'
                }`}
              >
                {pvpStatus.myRematchRequested
                  ? 'WAITING FOR REMATCH...'
                  : 'REMATCH'}
              </button>
            )}

          {mode === 'paused' && !pvpStatus && (
            <button
              type="button"
              onClick={onRestart}
              className="w-full border border-[#e6e2d8]/30 bg-transparent py-2.5 text-xs tracking-[0.2em] uppercase text-[#dcd7cc] hover:border-[#e6e2d8] hover:text-white cursor-pointer"
            >
              RESTART RUN
            </button>
          )}

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full border border-[#e6e2d8]/20 bg-transparent py-2 text-xs tracking-[0.2em] uppercase text-[#9b9588] hover:border-[#e6e2d8]/50 hover:text-[#ebe6dc] cursor-pointer"
          >
            {pvpStatus ? 'LEAVE MATCH' : 'RETURN TO TITLE'}
          </button>
        </div>
      </div>
    </div>
  );
};
