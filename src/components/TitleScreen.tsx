import React from 'react';
import { DIFFICULTY_META } from '../game/rules';
import { Difficulty } from '../game/types';
import { BookLineIcon, SoundIcon, TrophyLineIcon } from './LineIcons';

interface TitleScreenProps {
  difficulty: Difficulty;
  unlockedCount: number;
  totalAchievements: number;
  muted: boolean;
  onChangeDifficulty: (difficulty: Difficulty) => void;
  onStart: () => void;
  onOpenOnline: () => void;
  onOpenAchievements: () => void;
  onOpenRules: () => void;
  onToggleMute: () => void;
}

const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  difficulty,
  unlockedCount,
  totalAchievements,
  muted,
  onChangeDifficulty,
  onStart,
  onOpenOnline,
  onOpenAchievements,
  onOpenRules,
  onToggleMute,
}) => {
  const activeMeta = DIFFICULTY_META[difficulty];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 pointer-events-none">
      {/* Soft left-weighted dark gradient scrim so the 3D table & opponent remain visible on the right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 66% 48%, rgba(3,3,4,0.0) 0%, rgba(3,3,4,0.28) 54%, rgba(3,3,4,0.82) 100%)',
        }}
      />

      {/* Top utility row */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="text-[11px] tracking-[0.28em] uppercase text-[#a8a296]">
          NOCTURNE TABLE · 99.965% ABSORPTION
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex items-center gap-2 border border-[#e6e2d8]/20 bg-[#08080b]/85 px-3 py-1.5 text-xs tracking-[0.18em] uppercase text-[#d8d3c8] transition-colors hover:border-[#e6e2d8]/55 hover:text-white cursor-pointer"
        >
          <SoundIcon muted={muted} className="w-3.5 h-3.5" />
          <span>{muted ? 'MUTED' : 'PIANO'}</span>
        </button>
      </div>

      {/* Main Title Lockup & Menu */}
      <div className="relative z-10 my-auto max-w-xl space-y-6">
        {/* Bespoke inline SVG Title Emblem */}
        <div className="space-y-3">
          <svg
            viewBox="0 0 560 96"
            className="w-full max-w-[490px] text-[#ebe6dc]"
            role="img"
            aria-label="VANTABLACKJACK"
          >
            {/* Minimalist geometric card & void eclipse crest */}
            <rect
              x="4"
              y="18"
              width="38"
              height="54"
              fill="#030304"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeOpacity="0.55"
            />
            <circle
              cx="23"
              cy="45"
              r="11"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeOpacity="0.65"
            />
            <line
              x1="56"
              y1="45"
              x2="82"
              y2="45"
              stroke="currentColor"
              strokeWidth="0.9"
              strokeOpacity="0.4"
            />
            <text
              x="96"
              y="55"
              fill="currentColor"
              fontFamily="Cinzel, Cormorant Garamond, serif"
              fontSize="37"
              fontWeight="500"
              letterSpacing="5.5"
            >
              VANTABLACKJACK
            </text>
            <line
              x1="96"
              y1="71"
              x2="546"
              y2="71"
              stroke="currentColor"
              strokeWidth="0.7"
              strokeOpacity="0.28"
            />
          </svg>

          <p className="text-sm sm:text-base text-[#b8b2a6] tracking-wide leading-relaxed max-w-md">
            光を99.965%吸い込む漆黒の卓。静かな夜の向こう側で、道具と記憶だけを頼りに相手のソウルを奪い合う。
          </p>
        </div>

        {/* Crisp Difficulty Selector */}
        <div className="pointer-events-auto max-w-md border border-[#e6e2d8]/18 bg-[#07070a]/85 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[10px] tracking-[0.24em] uppercase text-[#948e82]">
              DIFFICULTY
            </span>
            <span className="text-[11px] text-[#c7c1b5]">
              {activeMeta.labelJa} — {activeMeta.descJa}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Difficulty">
            {DIFFICULTY_ORDER.map((id) => {
              const meta = DIFFICULTY_META[id];
              const active = difficulty === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-difficulty={id}
                  aria-pressed={active}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onChangeDifficulty(id);
                  }}
                  className={`border px-3 py-2 text-center transition-colors cursor-pointer ${
                    active
                      ? 'border-[#e8e3d8] bg-[#e8e3d8] text-[#050507]'
                      : 'border-[#e6e2d8]/22 bg-[#0a0a0e] text-[#c8c2b6] hover:border-[#e6e2d8]/60 hover:text-white'
                  }`}
                >
                  <div className="font-display text-[11px] tracking-[0.2em] uppercase">
                    {meta.labelEn}
                  </div>
                  <div
                    className={`text-[10px] mt-0.5 ${
                      active ? 'text-[#282622]' : 'text-[#8b8579]'
                    }`}
                  >
                    {meta.labelJa}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary CTA + Secondary actions (<= 3 actions) */}
        <div className="flex flex-wrap items-center gap-3 pointer-events-auto">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="border border-[#e8e3d8] bg-[#e8e3d8] px-7 py-3 text-xs sm:text-sm font-display tracking-[0.24em] uppercase text-[#050507] transition-colors hover:bg-white cursor-pointer whitespace-nowrap shrink-0"
          >
            ENTER THE TABLE
          </button>

          <button
            type="button"
            data-online="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenOnline();
            }}
            className="border border-[#e6e2d8]/55 bg-[#121218]/92 px-6 py-3 text-xs sm:text-sm font-display tracking-[0.22em] uppercase text-[#ebe6dc] transition-colors hover:bg-[#e6e2d8] hover:text-[#050507] cursor-pointer whitespace-nowrap shrink-0"
          >
            ONLINE MATCH
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAchievements();
            }}
            className="flex items-center gap-2 border border-[#e6e2d8]/30 bg-[#08080b]/90 px-5 py-3 text-xs tracking-[0.18em] uppercase text-[#dcd7cc] transition-colors hover:border-[#e6e2d8]/70 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <TrophyLineIcon className="w-3.5 h-3.5" />
            <span>ACHIEVEMENTS</span>
            <span className="font-mono-num text-[11px] text-[#9b9588]">
              {unlockedCount}/{totalAchievements}
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenRules();
            }}
            className="flex items-center gap-2 border border-[#e6e2d8]/25 bg-[#08080b]/90 px-4 py-3 text-xs tracking-[0.18em] uppercase text-[#bdb7aa] transition-colors hover:border-[#e6e2d8]/60 hover:text-white cursor-pointer"
          >
            <BookLineIcon className="w-3.5 h-3.5" />
            <span>RULES</span>
          </button>
        </div>
      </div>

      {/* Single flat borderless control-hint line */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] tracking-[0.16em] uppercase text-[#8b857a]">
        <span>
          Enter / Click to Begin · Click 3D Items on Table · H Hit · S Stand · M Mute · Esc Pause
        </span>
      </div>
    </div>
  );
};
