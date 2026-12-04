import React from 'react';
import { AchievementDef } from '../game/types';
import { AchievementLineIcon } from './LineIcons';

interface AchievementToastProps {
  achievement: AchievementDef | null;
}

export const AchievementToast: React.FC<AchievementToastProps> = ({
  achievement,
}) => {
  if (!achievement) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 right-6 z-40 pointer-events-none flex items-center gap-3.5 border border-[#e6e2d8]/35 bg-[#09090c]/95 px-4 py-3 shadow-2xl"
    >
      <div className="flex h-9 w-9 items-center justify-center border border-[#e6e2d8]/30 text-[#e6e2d8]">
        <AchievementLineIcon iconKey={achievement.iconKey} className="w-4 h-4" />
      </div>
      <div>
        <div className="text-[10px] tracking-[0.22em] uppercase text-[#9d978b]">
          ACHIEVEMENT UNLOCKED
        </div>
        <div className="text-sm font-medium text-[#ede8de] tracking-wide">
          {achievement.titleJa}
        </div>
        <div className="text-[11px] text-[#9b9588]">{achievement.titleEn}</div>
      </div>
    </div>
  );
};
