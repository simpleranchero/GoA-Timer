// src/components/CoinResultBanner.tsx
// Prominent tiebreaker coin result for the Draft card.
import React from 'react';
import { Flame, Waves } from 'lucide-react';
import type { CoinSide } from './CoinToss';

// Face colors match the coin in index.css (.coin-face.heads / .tails).
const SIDES = {
  blue: {
    label: 'Blue',
    Icon: Waves,
    face: 'from-[#143d6c] via-[#275d9c] to-[#143d6c]',
    banner: 'bg-blue-900/50 border-blue-500 shadow-blue-500/30',
    text: 'text-blue-300'
  },
  red: {
    label: 'Red',
    Icon: Flame,
    face: 'from-[#8c1c1c] via-[#b33030] to-[#8c1c1c]',
    banner: 'bg-red-900/50 border-red-500 shadow-red-500/30',
    text: 'text-red-300'
  }
} as const;

const CoinResultBanner: React.FC<{ result: CoinSide }> = ({ result }) => {
  const { label, Icon, face, banner, text } = SIDES[result];
  return (
    <div
      role="status"
      className={`self-center flex items-center gap-5 px-6 sm:px-10 py-4 rounded-xl border-2 shadow-lg ${banner}`}
    >
      {/* Coin: gold rim around the winning side's face */}
      <div
        aria-hidden="true"
        className="shrink-0 w-20 h-20 sm:w-24 sm:h-24 p-1.5 rounded-full bg-gradient-to-br from-yellow-200 via-yellow-500 to-yellow-800 shadow-lg"
      >
        <div
          className={`w-full h-full rounded-full flex items-center justify-center border-2 border-yellow-700 bg-gradient-to-br ${face}`}
        >
          <Icon className="w-10 h-10 sm:w-12 sm:h-12 text-yellow-200" />
        </div>
      </div>
      <div>
        <div className="text-sm sm:text-base text-gray-200">Landed on</div>
        <div className={`font-display font-bold text-4xl sm:text-5xl leading-tight ${text}`}>{label}</div>
      </div>
    </div>
  );
};

export default CoinResultBanner;
