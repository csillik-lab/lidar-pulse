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
    <header className="relative z-30 h-12 sm:h-14 px-3 sm:px-6 bg-[#0F1722] border-b border-slate-800/90 flex items-center justify-between gap-2 md:gap-4 lg:gap-8 shrink-0">
      {/* Zone 1: Single-element brand wordmark */}
      <button
        type="button"
        onClick={() => onSelectMode('overview')}
        className="text-base sm:text-lg font-display font-bold tracking-tight text-slate-100 hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400"
      >
        Csillik Lab
      </button>

      {/* Zone 2: Clean single-line text navigation (Tablet & Laptop/Desktop) */}
      <nav aria-label="Primary modules" className="hidden md:flex items-center gap-3 lg:gap-5">
        {NAV_ITEMS.map((item) => {
          const isActive = activeMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectMode(item.id)}
              className={`relative py-1.5 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 ${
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
                  className="absolute left-0 right-0 -bottom-[11px] h-[2px] bg-sky-400"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Glossary icon button + Primary Tutorial action */}
      <div className="flex items-center gap-2 shrink-0">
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
          className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
            tutorialOpen
              ? 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
              : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
          }`}
        >
          {tutorialOpen ? 'Close Guide' : 'Start Tutorial'}
        </button>
      </div>
    </header>
  );
};
