import React from 'react';
import type { Sponsor } from '@owm/sim-core';

interface SponsorBadgeProps {
  sponsor: Sponsor;
}

const SponsorIcon: React.FC<{ type: Sponsor['iconType']; color: string }> = ({ type, color }) => {
  switch (type) {
    case 'bolt':
      return (
        <path
          d="M11 2 L4 11 H9 L8 18 L16 9 H11 Z"
          fill={color}
          stroke="#14161F"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      );
    case 'star':
      return (
        <path
          d="M10 2 L12.4 7.2 L18 7.8 L13.8 11.6 L15 17.2 L10 14.3 L5 17.2 L6.2 11.6 L2 7.8 L7.6 7.2 Z"
          fill={color}
          stroke="#14161F"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      );
    case 'flame':
      return (
        <path
          d="M10 2 C13 6 16 8.5 15.5 13 C15 16 12.8 18 10 18 C7.2 18 5 16 4.5 13 C4.2 10 6.5 8 7.5 6.5 C7.5 8.5 8.8 9.2 9.5 8 C10.3 6.5 9.5 4 10 2 Z"
          fill={color}
          stroke="#14161F"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      );
    case 'shield':
      return (
        <path
          d="M10 2 L17 5 V10 C17 14 14 16.8 10 18 C6 16.8 3 14 3 10 V5 Z"
          fill={color}
          stroke="#14161F"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      );
    case 'crown':
      return (
        <path
          d="M3 15 L4.5 6 L8.5 10 L10 4 L11.5 10 L15.5 6 L17 15 Z"
          fill={color}
          stroke="#14161F"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      );
    case 'diamond':
      return (
        <path
          d="M10 2 L17 10 L10 18 L3 10 Z"
          fill={color}
          stroke="#14161F"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      );
    case 'wave':
      return (
        <path
          d="M2 11 Q6 5 10 11 T18 11"
          fill="none"
          stroke={color}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      );
    default:
      return (
        <circle cx="10" cy="10" r="6" fill={color} stroke="#14161F" strokeWidth="1.6" />
      );
  }
};

export const SponsorBadge: React.FC<SponsorBadgeProps> = ({ sponsor }) => {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 9px 4px 6px',
        background: sponsor.bgColor,
        color: sponsor.textColor,
        border: '2px solid #14161F',
        borderRadius: '8px',
        boxShadow: '2px 2px 0 #14161F',
      }}
    >
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
        <SponsorIcon type={sponsor.iconType} color={sponsor.textColor} />
      </svg>
      <div style={{ lineHeight: 1.05 }}>
        <div style={{ fontSize: '0.74rem', fontWeight: 900, letterSpacing: '0.02em' }}>{sponsor.name}</div>
        <div style={{ fontSize: '0.56rem', fontWeight: 800, opacity: 0.82 }}>{sponsor.tagline}</div>
      </div>
    </div>
  );
};
