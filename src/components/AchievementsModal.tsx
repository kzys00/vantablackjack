import React from 'react';
import { ACHIEVEMENTS } from '../game/achievements';
import { AchievementLineIcon } from './LineIcons';

interface AchievementsModalProps {
  unlockedIds: string[];
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  unlockedIds,
  onClose,
}) => {
  const unlockedSet = new Set(unlockedIds);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Achievements"
    >
      <div className="w-full max-w-3xl border border-[#e6e2d8]/25 bg-[#08080b] p-6 sm:p-8 shadow-2xl flex flex-col max-h-[86vh]">
        <div className="flex items-start justify-between border-b border-[#e6e2d8]/15 pb-4">
          <div>
            <div className="text-[10px] tracking-[0.26em] uppercase text-[#969084]">
              RECORD OF SILENT NIGHTS
            </div>
            <h2 className="mt-1 font-display text-2xl tracking-[0.14em] text-[#ebe6dc]">
              ACHIEVEMENTS
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-mono-num text-sm text-[#c8c2b6]">
              {unlockedIds.length} / {ACHIEVEMENTS.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="border border-[#e6e2d8]/30 px-3.5 py-1.5 text-xs tracking-[0.18em] uppercase text-[#d8d3c8] hover:border-[#e6e2d8] hover:text-white cursor-pointer"
            >
              CLOSE
            </button>
          </div>
        </div>

        <div className="vb-scroll mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto pr-1">
          {ACHIEVEMENTS.map((ach) => {
            const isUnlocked = unlockedSet.has(ach.id);
            return (
              <div
                key={ach.id}
                className={`flex items-start gap-3.5 border p-3.5 transition-colors ${
                  isUnlocked
                    ? 'border-[#e6e2d8]/40 bg-[#111116]'
                    : 'border-[#e6e2d8]/10 bg-[#060608] opacity-55'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center border ${
                    isUnlocked
                      ? 'border-[#e6e2d8]/50 text-[#ede8de]'
                      : 'border-[#e6e2d8]/15 text-[#767168]'
                  }`}
                >
                  <AchievementLineIcon iconKey={ach.iconKey} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-medium text-[#ede8de]">
                      {ach.titleJa}
                    </span>
                    <span className="text-[10px] tracking-[0.14em] uppercase text-[#8b857a]">
                      {ach.titleEn}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#a8a296]">
                    {ach.descriptionJa}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
