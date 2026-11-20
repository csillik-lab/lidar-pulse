import React from 'react';
import { BookText } from 'lucide-react';
import { AppMode } from '../types/lidar';

interface TopBarProps {
  activeMode: AppMode;
  onSelectMode: (mode: AppMode) => void;
  earnedBadgeCount: number;
  totalBadges: number;
  tutorialOpen: boolean;
  onToggleTutorial: () => void;
  glossaryOpen: boolean;
  onToggleGlossary: () => void;
}

const NAV_ITEMS: { id: AppMode; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'physics', label: 'Pulse Physics' },
  { id: 'platforms', label: 'Scan Platforms' },
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'disturbances', label: 'Disturbances' },
  { id: 'badges', label: 'Badges' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeMode,
  onSelectMode,
  earnedBadgeCount,
  totalBadges,
  tutorialOpen,
  onToggleTutorial,
  glossaryOpen,
  onToggleGlossary,
}) => {
  return (
    <header className="relative z-30 h-12 sm:h-14 px-3 sm:px-5 lg:px-6 bg-[#0F1722] border-b border-slate-800/90 flex items-center justify-between gap-2 md:gap-3 lg:gap-4 xl:gap-6 shrink-0">
      {/* Zone 1: Transparent white logo + Csillik Lab external link + LidarPulse overview button */}
      <div className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0">
        <button
          type="button"
          onClick={() => onSelectMode('overview')}
          title="LidarPulse Overview"
          className="w-9 h-9 sm:w-11 sm:h-11 rounded-md shrink-0 flex items-center justify-center cursor-pointer hover:opacity-85 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
        >
          <img
            src="/assets/aistudio/White_Satellite_Leaf_Logo___Csillik_Lab_68d0d774.png"
            alt="Csillik Lab logo"
            className="w-full h-full object-contain"
          />
        </button>

        <div className="flex items-baseline gap-1.5 sm:gap-2">
          <a
            href="https://lab.csillik.com"
            target="_blank"
            rel="noopener noreferrer"
            title="Visit Csillik Lab (lab.csillik.com)"
            className="text-sm sm:text-base lg:text-lg font-display font-bold tracking-tight text-slate-100 hover:text-sky-400 hover:underline underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400"
          >
            Csillik Lab
          </a>
          <span
            aria-hidden="true"
            className="hidden min-[460px]:inline md:hidden lg:inline text-slate-600 font-normal"
          >
            ·
          </span>
          <button
            type="button"
            onClick={() => onSelectMode('overview')}
            title="LidarPulse Overview"
            className="hidden min-[460px]:inline md:hidden lg:inline text-xs sm:text-sm font-display font-semibold tracking-tight text-sky-400 hover:text-sky-300 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400"
          >
            LidarPulse
          </button>
        </div>
      </div>

      {/* Zone 2: Clean single-line text navigation (Tablet & Laptop/Desktop) */}
      <nav
        aria-label="Primary modules"
        className="hidden md:flex min-w-0 items-center gap-3 lg:gap-4 xl:gap-5 overflow-x-auto subtle-scroll px-1"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectMode(item.id)}
              className={`relative py-2 text-xs xl:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 ${
                isActive
                  ? 'text-sky-400'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              <span>{item.label}</span>
              {item.id === 'badges' && (
                <span className="ml-1.5 font-mono-data text-xs text-slate-400">
                  {earnedBadgeCount}/{totalBadges}
                </span>
              )}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 right-0 bottom-0 h-[2px] bg-sky-400 rounded-full"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Glossary icon button + Primary Tutorial action */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleGlossary}
          aria-label="Open Remote Sensing Glossary"
          aria-pressed={glossaryOpen}
          title="Remote Sensing Glossary"
          className={`p-1.5 sm:p-2 rounded-md border transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
            glossaryOpen
              ? 'bg-sky-500/20 border-sky-500/60 text-sky-300'
              : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          <BookText className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleTutorial}
          className={`px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
            tutorialOpen
              ? 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
              : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
          }`}
        >
          <span className="min-[420px]:hidden">{tutorialOpen ? 'Close' : 'Guide'}</span>
          <span className="hidden min-[420px]:inline">
            {tutorialOpen ? 'Close Guide' : 'Start Tutorial'}
          </span>
        </button>
      </div>
    </header>
  );
};
