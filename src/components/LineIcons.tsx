import React from 'react';
import { AchievementDef, ItemId } from '../game/types';

interface IconProps {
  className?: string;
}

export const SoulVesselIcon: React.FC<IconProps & { filled: boolean }> = ({
  className = 'w-5 h-5',
  filled,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 3C9.5 6.8 6.5 9.8 6.5 14a5.5 5.5 0 0 0 11 0c0-4.2-3-7.2-5.5-11Z"
      stroke="currentColor"
      strokeWidth={1.4}
      fill={filled ? 'currentColor' : 'none'}
      fillOpacity={filled ? 0.88 : 0}
    />
    {!filled && (
      <path
        d="M9 14.5 15 10"
        stroke="currentColor"
        strokeWidth={1.1}
        strokeOpacity={0.45}
      />
    )}
  </svg>
);

export const ChipIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth={1.4} />
    <circle cx="12" cy="12" r="4.8" stroke="currentColor" strokeWidth={1.1} />
    <path
      d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2"
      stroke="currentColor"
      strokeWidth={1.4}
    />
  </svg>
);

export const ItemLineIcon: React.FC<IconProps & { itemId: ItemId }> = ({
  itemId,
  className = 'w-5 h-5',
}) => {
  switch (itemId) {
    case 'flashlight':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 14.5 11.5 7l5.5 5.5L9.5 20 4 14.5Z"
            stroke="currentColor"
            strokeWidth={1.35}
          />
          <path
            d="M14.5 4.5 19.5 9.5M17 3l4 4M11.5 7l2-2 5.5 5.5-2 2"
            stroke="currentColor"
            strokeWidth={1.35}
          />
        </svg>
      );
    case 'labelA':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect
            x="4.5"
            y="4.5"
            width="15"
            height="15"
            stroke="currentColor"
            strokeWidth={1.35}
          />
          <path
            d="M12 8.2 8.8 16h1.5l.8-2h1.8l.8 2h1.5L12 8.2Zm-.5 4.6.5-1.5.5 1.5h-1Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'substituteTicket':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 7h16v3.2a1.8 1.8 0 0 0 0 3.6V17H4v-3.2a1.8 1.8 0 0 0 0-3.6V7Z"
            stroke="currentColor"
            strokeWidth={1.35}
          />
          <path
            d="M14.5 7v10"
            stroke="currentColor"
            strokeWidth={1.1}
            strokeDasharray="2 2"
          />
        </svg>
      );
    case 'soulChip':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth={1.4} />
          <path
            d="M13.8 8.2a4.3 4.3 0 1 0 0 7.6 3.5 3.5 0 1 1 0-7.6Z"
            stroke="currentColor"
            strokeWidth={1.25}
          />
        </svg>
      );
    case 'whiteCard':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect
            x="6"
            y="3.5"
            width="12"
            height="17"
            stroke="currentColor"
            strokeWidth={1.4}
          />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth={1.2} />
        </svg>
      );
  }
};

export const AchievementLineIcon: React.FC<
  IconProps & { iconKey: AchievementDef['iconKey'] }
> = ({ iconKey, className = 'w-5 h-5' }) => {
  switch (iconKey) {
    case 'flashlight':
      return <ItemLineIcon itemId="flashlight" className={className} />;
    case 'label':
      return <ItemLineIcon itemId="labelA" className={className} />;
    case 'ticket':
      return <ItemLineIcon itemId="substituteTicket" className={className} />;
    case 'soul':
    case 'brink':
      return <SoulVesselIcon filled={iconKey === 'soul'} className={className} />;
    case 'white':
      return <ItemLineIcon itemId="whiteCard" className={className} />;
    case 'abyss':
    case 'revival':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth={1.35} />
          <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth={1.1} />
          <path d="M12 3.5v3M12 17.5v3" stroke="currentColor" strokeWidth={1.2} />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 17.5h16M5 14.5 4 7.5l5 3.5 3-5 3 5 5-3.5-1 7H5Z"
            stroke="currentColor"
            strokeWidth={1.35}
          />
        </svg>
      );
    case 'highroller':
    case 'wealth':
    case 'shop':
      return <ChipIcon className={className} />;
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M7 5h10v5a5 5 0 0 1-10 0V5ZM7 7H4.5a2 2 0 0 0 0 4H7M17 7h2.5a2 2 0 0 1 0 4H17M12 15v4M8.5 19h7"
            stroke="currentColor"
            strokeWidth={1.35}
          />
        </svg>
      );
  }
};

export const SoundIcon: React.FC<IconProps & { muted: boolean }> = ({
  muted,
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M5 9.5h4l5-4v13l-5-4H5v-5Z"
      stroke="currentColor"
      strokeWidth={1.4}
    />
    {muted ? (
      <path
        d="M17.5 9.5 21 13m0-3.5L17.5 13"
        stroke="currentColor"
        strokeWidth={1.4}
      />
    ) : (
      <path
        d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12"
        stroke="currentColor"
        strokeWidth={1.3}
      />
    )}
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M8.5 5.5v13M15.5 5.5v13" stroke="currentColor" strokeWidth={1.5} />
  </svg>
);

export const TrophyLineIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M7 5h10v5a5 5 0 0 1-10 0V5ZM7 7H4.5a2 2 0 0 0 0 4H7M17 7h2.5a2 2 0 0 1 0 4H17M12 15v4M8.5 19h7"
      stroke="currentColor"
      strokeWidth={1.35}
    />
  </svg>
);

export const BookLineIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4.5 5.5h6.5a2 2 0 0 1 2 2v11a2 2 0 0 0-2-2H4.5v-11Zm15 0H13a2 2 0 0 0-2 2v11a2 2 0 0 1 2-2h6.5v-11Z"
      stroke="currentColor"
      strokeWidth={1.35}
    />
  </svg>
);
