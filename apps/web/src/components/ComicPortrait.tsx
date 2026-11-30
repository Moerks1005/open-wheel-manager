import React from 'react';
import type { Driver, Team } from '@owm/sim-core';

interface ComicPortraitProps {
  driver: Driver;
  team: Team;
  size?: number;
}

export const ComicPortrait: React.FC<ComicPortraitProps> = ({ driver, team, size = 54 }) => {
  const { portrait } = driver;
  const ink = '#14161F';

  const renderHair = () => {
    switch (portrait.hairStyle) {
      case 'curly':
        return (
          <g fill={portrait.hairColor} stroke={ink} strokeWidth="2.4" strokeLinejoin="round">
            <circle cx="24" cy="24" r="6" />
            <circle cx="32" cy="19" r="7" />
            <circle cx="42" cy="20" r="6.5" />
            <circle cx="48" cy="26" r="5.5" />
            <circle cx="22" cy="31" r="4.5" />
          </g>
        );
      case 'spiky':
        return (
          <path
            d="M20 32 L18 22 L26 24 L29 14 L36 21 L44 15 L45 24 L52 21 L49 32 C46 25 25 25 20 32 Z"
            fill={portrait.hairColor}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        );
      case 'wavy':
        return (
          <path
            d="M19 33 C17 20 26 14 36 15 C46 16 53 21 51 33 C47 26 41 25 35 26 C29 27 24 27 19 33 Z"
            fill={portrait.hairColor}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        );
      case 'swept':
        return (
          <path
            d="M20 32 C19 19 31 14 44 17 C51 19 52 25 50 32 C46 24 35 22 25 27 Z"
            fill={portrait.hairColor}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        );
      default:
        return (
          <path
            d="M20 32 C20 20 28 16 35 16 C43 16 50 20 50 32 C46 25 24 25 20 32 Z"
            fill={portrait.hairColor}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        );
    }
  };

  const renderMouth = () => {
    switch (portrait.expression) {
      case 'grin':
        return (
          <path
            d="M29 44 Q35 50 41 44 Z"
            fill="#FFFFFF"
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
        );
      case 'confident':
        return (
          <path
            d="M30 45 Q36 48 41 43"
            fill="none"
            stroke={ink}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        );
      case 'focused':
        return (
          <path
            d="M30 45 L40 44.5"
            fill="none"
            stroke={ink}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        );
      default:
        return (
          <path
            d="M31 45 Q35 47.5 39 45"
            fill="none"
            stroke={ink}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 70 70"
      aria-label={`${driver.firstName} ${driver.lastName}`}
      style={{ flexShrink: 0, display: 'block' }}
    >
      {/* Background comic badge */}
      <rect
        x="2"
        y="2"
        width="66"
        height="66"
        rx="14"
        fill={team.primaryColor}
        stroke={ink}
        strokeWidth="3"
      />
      {/* Diagonal comic speed stripe */}
      <path
        d="M4 50 L50 4 L62 4 L4 62 Z"
        fill={team.secondaryColor}
        opacity="0.22"
      />

      {/* Racing Suit Shoulders */}
      <path
        d="M11 66 C13 54 22 51 35 51 C48 51 57 54 59 66 Z"
        fill={team.secondaryColor}
        stroke={ink}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Suit Collar & Center Stripe */}
      <path
        d="M29 51 L35 66 L41 51 Z"
        fill={team.primaryColor}
        stroke={ink}
        strokeWidth="2"
      />

      {/* Neck */}
      <rect x="30" y="46" width="10" height="8" rx="3" fill={portrait.skinTone} stroke={ink} strokeWidth="2.2" />

      {/* Ears */}
      <circle cx="20" cy="37" r="3.5" fill={portrait.skinTone} stroke={ink} strokeWidth="2.2" />
      <circle cx="50" cy="37" r="3.5" fill={portrait.skinTone} stroke={ink} strokeWidth="2.2" />

      {/* Head */}
      <rect
        x="21"
        y="22"
        width="28"
        height="29"
        rx="13"
        fill={portrait.skinTone}
        stroke={ink}
        strokeWidth="2.6"
      />

      {/* Optional comic stubble/beard */}
      {portrait.hasBeard && (
        <path
          d="M23 41 C23 48 29 51 35 51 C41 51 47 48 47 41 C44 45 26 45 23 41 Z"
          fill={portrait.hairColor}
          opacity="0.4"
        />
      )}

      {/* Hair */}
      {renderHair()}

      {/* Eyebrows */}
      <path
        d={portrait.expression === 'focused' ? 'M26 32 L32 34' : 'M26 32 Q29 30 32 32'}
        fill="none"
        stroke={ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d={portrait.expression === 'focused' ? 'M44 32 L38 34' : 'M38 32 Q41 30 44 32'}
        fill="none"
        stroke={ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Eyes */}
      <circle cx="29.5" cy="36.5" r="2.2" fill={ink} />
      <circle cx="40.5" cy="36.5" r="2.2" fill={ink} />
      <circle cx="30.2" cy="35.8" r="0.7" fill="#FFFFFF" />
      <circle cx="41.2" cy="35.8" r="0.7" fill="#FFFFFF" />

      {/* Mouth */}
      {renderMouth()}

      {/* Mini Comic Helmet Corner Badge */}
      <g transform="translate(47, 47)">
        <circle cx="9" cy="9" r="9.5" fill={portrait.helmetPrimary} stroke={ink} strokeWidth="2.4" />
        <path d="M5 7 L17 7 L16 12 L7 12 Z" fill={portrait.visorColor} stroke={ink} strokeWidth="1.6" />
        <path d="M2 10 L7 4" stroke={portrait.helmetAccent} strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  );
};
