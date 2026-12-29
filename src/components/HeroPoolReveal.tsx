// src/components/HeroPoolReveal.tsx
// Hero-pool grid for the Draft card's reveal, with local-only draft marks.
// See thoughts/requirements/refined/5-draft.md (REQ-5 R4-R6).
// Tap a portrait to ban the hero (it flips to the card back), use the Blue/Red
// buttons to pick it for a team, or swipe the card on touch screens. Marks are
// never saved or shared; the parent resets them by changing this component's key.
import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Hero } from '../types';
import { useSound } from '../context/SoundContext';
import { useSwipe } from '../hooks/useSwipe';

// Card-back logo, cropped out of the box art via .portrait-flip-back in index.css.
const LOGO_URL = `${import.meta.env.BASE_URL}icons/guards.webp`;

type Team = 'blue' | 'red';
type HeroMark = Team | 'banned' | 'none';

// Swipe steps: Blue <- unpicked -> Red, matching Blue's place on the left
// everywhere else. A banned hero goes straight to the swiped team.
const SWIPE_LEFT: Record<HeroMark, HeroMark> = { red: 'none', none: 'blue', blue: 'blue', banned: 'blue' };
const SWIPE_RIGHT: Record<HeroMark, HeroMark> = { blue: 'none', none: 'red', red: 'red', banned: 'red' };

const CARD_CLASS: Record<HeroMark, string> = {
  none: 'bg-gray-800',
  banned: 'bg-gray-800',
  blue: 'bg-blue-900/60',
  red: 'bg-red-900/60'
};

// Swipe preview tint, by the state the swipe would land on.
const PREVIEW_CLASS: Record<HeroMark, string> = {
  none: 'bg-gray-500',
  banned: 'bg-gray-500',
  blue: 'bg-blue-500',
  red: 'bg-red-500'
};

const RING_CLASS: Record<HeroMark, string> = {
  none: '',
  banned: '',
  blue: 'ring-4 ring-blue-500',
  red: 'ring-4 ring-red-500'
};

const TEAM_BUTTON: Record<Team, { label: string; active: string; idle: string }> = {
  blue: {
    label: 'Blue',
    active: 'bg-blue-600 text-white border-blue-400',
    idle: 'text-blue-300 border-blue-500/60 hover:bg-blue-900/50'
  },
  red: {
    label: 'Red',
    active: 'bg-red-600 text-white border-red-400',
    idle: 'text-red-300 border-red-500/60 hover:bg-red-900/50'
  }
};

interface HeroCardProps {
  hero: Hero;
  mark: HeroMark;
  isTeamFull: Record<Team, boolean>;
  onChange: (mark: HeroMark) => void;
}

const HeroCard: React.FC<HeroCardProps> = ({ hero, mark, isTeamFull, onChange }) => {
  const banned = mark === 'banned';

  // Where a swipe leads; stays put when that team has no free slot.
  const swipeTarget = (steps: Record<HeroMark, HeroMark>): HeroMark => {
    const target = steps[mark];
    return (target === 'blue' || target === 'red') && isTeamFull[target] ? mark : target;
  };
  const leftTarget = swipeTarget(SWIPE_LEFT);
  const rightTarget = swipeTarget(SWIPE_RIGHT);

  const swipe = useSwipe({
    onSwipeLeft: () => leftTarget !== mark && onChange(leftTarget),
    onSwipeRight: () => rightTarget !== mark && onChange(rightTarget)
  });
  const previewTarget = swipe.progress < 0 ? leftTarget : swipe.progress > 0 ? rightTarget : mark;

  return (
    <div
      {...swipe.handlers}
      className={`relative overflow-hidden flex flex-col p-2 sm:p-4 rounded-lg select-none touch-pan-y ${CARD_CLASS[mark]} ${
        swipe.dragging ? '' : 'transition-transform duration-150'
      }`}
      style={{ transform: `translateX(${swipe.dx}px)` }}
    >
      {previewTarget !== mark && (
        <div
          className={`absolute inset-0 pointer-events-none ${PREVIEW_CLASS[previewTarget]}`}
          style={{ opacity: Math.abs(swipe.progress) * 0.4 }}
        />
      )}

      <div className="relative text-center mb-3 pt-1">
        <button
          type="button"
          onClick={() => onChange(banned ? 'none' : 'banned')}
          aria-pressed={banned}
          aria-label={`Ban ${hero.name}`}
          title={banned ? 'Unban' : 'Ban'}
          className={`portrait-flip block w-16 h-16 sm:w-24 sm:h-24 mx-auto rounded-full ${RING_CLASS[mark]} ${
            banned ? 'is-flipped' : ''
          }`}
        >
          <span className="portrait-flip-inner">
            <span className="portrait-flip-face bg-gray-300">
              <img
                src={hero.icon}
                alt=""
                draggable={false}
                className="w-full h-full object-cover"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = 'https://via.placeholder.com/96?text=Hero';
                }}
              />
            </span>
            <span
              className="portrait-flip-face portrait-flip-back"
              style={{ backgroundImage: `url(${LOGO_URL})` }}
            />
          </span>
        </button>
        <div className={`mt-2 font-medium text-sm sm:text-lg ${banned ? 'line-through text-gray-500' : ''}`}>
          {hero.name}
        </div>
      </div>

      <div className={`relative ${banned ? 'opacity-40' : ''}`}>
        <div className="flex justify-center mb-2">
          {[...Array(hero.complexity)].map((_, i) => (
            <span key={i} className="text-yellow-400 text-base sm:text-lg">★</span>
          ))}
          {[...Array(4 - hero.complexity)].map((_, i) => (
            <span key={i + hero.complexity} className="text-gray-600 text-base sm:text-lg">★</span>
          ))}
        </div>

        <div className="text-xs sm:text-sm text-center text-gray-300 mb-3">
          {hero.roles.join(', ')}
        </div>
      </div>

      <div className="relative mt-auto grid grid-cols-2 gap-1 sm:gap-2">
        {(['blue', 'red'] as const).map(team => {
          const active = mark === team;
          const { label, active: activeClass, idle } = TEAM_BUTTON[team];
          return (
            <button
              key={team}
              type="button"
              onClick={() => onChange(active ? 'none' : team)}
              disabled={!active && isTeamFull[team]}
              aria-pressed={active}
              aria-label={`Pick ${hero.name} for ${label}`}
              // No pointer events while disabled, so swipes starting here still reach the card.
              className={`h-10 rounded-lg border text-xs sm:text-sm font-medium transition-colors disabled:opacity-30 disabled:pointer-events-none ${
                active ? activeClass : idle
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface HeroPoolRevealProps {
  heroes: Hero[];
  // Hero slots per team in the generated roster; also caps the picks.
  heroesPerTeam?: number;
}

const HeroPoolReveal: React.FC<HeroPoolRevealProps> = ({ heroes, heroesPerTeam }) => {
  const { playSound } = useSound();
  const [marks, setMarks] = useState<Record<number, HeroMark>>({});

  const count = (mark: HeroMark) => heroes.filter(h => marks[h.id] === mark).length;
  const blue = count('blue');
  const red = count('red');
  const banned = count('banned');
  const limit = heroesPerTeam ?? Infinity;
  const isTeamFull = { blue: blue >= limit, red: red >= limit };
  const total = heroesPerTeam ? `/${heroesPerTeam}` : '';

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm font-medium">
        <span className="text-blue-400">Blue {blue}{total}</span>
        <span className="text-red-400">Red {red}{total}</span>
        <span className="text-gray-400">Banned {banned}</span>
        <button
          type="button"
          onClick={() => {
            playSound('buttonClick');
            setMarks({});
          }}
          disabled={blue + red + banned === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RotateCcw size={14} />
          Reset
        </button>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-4">
        {heroes.map(hero => (
          <HeroCard
            key={hero.id}
            hero={hero}
            mark={marks[hero.id] ?? 'none'}
            isTeamFull={isTeamFull}
            onChange={mark => {
              playSound('buttonClick');
              setMarks(prev => ({ ...prev, [hero.id]: mark }));
            }}
          />
        ))}
      </div>
    </>
  );
};

export default HeroPoolReveal;
