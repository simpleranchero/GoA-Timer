// src/components/HeroLockModal.tsx
// Dialog for locking heroes in or out of the Draft card's hero pool.
// Uses a native modal <dialog>, which provides the focus trap, Escape to close,
// an inert background, and focus restoration to the opening button.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, Lock, Search, X } from 'lucide-react';
import { Hero } from '../types';
import { HeroLock, HeroLocks, countHeroLocks, toggleHeroLock } from '../services/HeroLockService';
import { fuzzyFilter } from '../shared/utils/fuzzySearch';
import { useSound } from '../context/SoundContext';

interface HeroLockModalProps {
  heroes: Hero[];
  locks: HeroLocks;
  poolSize: number;
  onChange: (locks: HeroLocks) => void;
  onClose: () => void;
}

const ROW_CLASS: Record<HeroLock | 'none', string> = {
  none: 'bg-gray-700 border-transparent',
  in: 'bg-emerald-900/40 border-emerald-500',
  out: 'bg-red-900/30 border-red-700'
};

const HeroLockModal: React.FC<HeroLockModalProps> = ({ heroes, locks, poolSize, onChange, onClose }) => {
  const { playSound } = useSound();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    // Skip on touch devices, where focusing would pop up the keyboard.
    if (window.matchMedia?.('(pointer: fine)').matches) searchRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // Closing the dialog fires its close event, which calls onClose.
  const close = () => dialogRef.current?.close();

  const sorted = [...heroes].sort((a, b) => a.name.localeCompare(b.name));
  const visible = fuzzyFilter(sorted, query, h => h.name);
  const { lockedIn, lockedOut } = countHeroLocks(locks);
  const available = heroes.length - lockedOut;

  let notice: string | null = null;
  if (lockedIn > poolSize) {
    notice = `All ${lockedIn} locked-in heroes will be included, more than the usual ${poolSize}.`;
  } else if (available < poolSize) {
    notice = `Only ${available} heroes are left, so the pool will be smaller than the usual ${poolSize}.`;
  }

  const handleToggle = (heroId: number, lock: HeroLock) => {
    playSound('buttonClick');
    onChange(toggleHeroLock(locks, heroId, lock));
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="hero-lock-title"
      onClose={onClose}
      onMouseDown={e => {
        // Content fills the dialog, so only the backdrop targets it directly.
        if (e.target === e.currentTarget) close();
      }}
      className="m-auto p-0 w-[calc(100%-2rem)] max-w-3xl h-[85vh] max-h-[85vh] bg-gray-800 text-white rounded-lg shadow-xl overflow-hidden backdrop:bg-black/70"
    >
      <div className="flex flex-col h-full">
        <div className="p-4 sm:px-6 border-b border-gray-700">
          <div className="flex items-center justify-between mb-1">
            <h3 id="hero-lock-title" className="text-xl font-bold">Lock Heroes</h3>
            <button
              type="button"
              aria-label="Close"
              onClick={close}
              className="p-2 -mr-2 text-gray-400 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
          </div>
          <p className="text-sm text-gray-300 mb-3">
            <Lock size={14} className="inline -mt-0.5 mr-1 text-emerald-400" />
            always in the pool
            <Ban size={14} className="inline -mt-0.5 ml-4 mr-1 text-red-400" />
            never in the pool
          </p>
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search heroes..."
              aria-label="Search heroes"
              autoComplete="off"
              className="w-full pl-10 pr-10 py-2 bg-gray-700 border border-gray-600 rounded-lg placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                className="absolute right-1 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-white"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:px-6">
          {visible.length === 0 ? (
            <p className="py-8 text-center text-gray-400">No heroes found matching "{query}"</p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visible.map(hero => {
                const lock = locks[hero.id];
                return (
                  <li
                    key={hero.id}
                    className={`flex items-center gap-3 p-2 rounded-lg border transition-colors ${ROW_CLASS[lock ?? 'none']}`}
                  >
                    <img
                      src={hero.icon}
                      alt=""
                      className={`w-10 h-10 shrink-0 rounded-full object-cover bg-gray-300 ${
                        lock === 'out' ? 'grayscale opacity-50' : ''
                      }`}
                    />
                    <span
                      className={`flex-1 min-w-0 truncate font-medium ${
                        lock === 'out' ? 'line-through text-gray-400' : ''
                      }`}
                    >
                      {hero.name}
                    </span>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        aria-label={`Lock in ${hero.name}`}
                        aria-pressed={lock === 'in'}
                        title="Lock in"
                        onClick={() => handleToggle(hero.id, 'in')}
                        className={`p-3 rounded-lg transition-colors ${
                          lock === 'in'
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-gray-800 hover:bg-gray-600 text-gray-400 hover:text-emerald-400'
                        }`}
                      >
                        <Lock size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Lock out ${hero.name}`}
                        aria-pressed={lock === 'out'}
                        title="Lock out"
                        onClick={() => handleToggle(hero.id, 'out')}
                        className={`p-3 rounded-lg transition-colors ${
                          lock === 'out'
                            ? 'bg-red-600 hover:bg-red-500 text-white'
                            : 'bg-gray-800 hover:bg-gray-600 text-gray-400 hover:text-red-400'
                        }`}
                      >
                        <Ban size={16} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="p-4 sm:px-6 border-t border-gray-700">
          {notice && <p role="status" className="mb-3 text-sm text-yellow-300">{notice}</p>}
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm">
              <span className="text-emerald-400">{lockedIn} in</span>
              <span className="text-gray-500"> · </span>
              <span className="text-red-400">{lockedOut} out</span>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  playSound('buttonClick');
                  onChange({});
                }}
                disabled={lockedIn + lockedOut === 0}
                className="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={close}
                className="px-4 py-2 rounded-lg font-medium bg-blue-600 hover:bg-blue-500 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>,
    document.body
  );
};

export default HeroLockModal;
