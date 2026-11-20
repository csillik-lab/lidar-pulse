import React from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AppMode, TutorialStep } from '../types/lidar';

interface TutorialOverlayProps {
  steps: TutorialStep[];
  currentStepIndex: number;
  completedActions: Record<string, boolean>;
  onSelectStep: (index: number) => void;
  onJumpToMode: (mode: AppMode) => void;
  onClose: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  steps,
  currentStepIndex,
  completedActions,
  onSelectStep,
  onJumpToMode,
  onClose,
}) => {
  const step = steps[currentStepIndex];
  const isStepDone = Boolean(completedActions[step.completionKey]);
  const completedCount = steps.filter((s) => completedActions[s.completionKey]).length;

  return (
    <aside
      aria-label="Interactive LiDAR Tutorial"
      className="absolute top-2.5 left-2.5 right-2.5 sm:left-auto sm:top-3 sm:right-3 z-30 sm:w-[340px] md:w-[360px] max-h-[min(44dvh,calc(100dvh-185px))] sm:max-h-[min(68dvh,calc(100dvh-160px))] overflow-y-auto subtle-scroll bg-[#0F1722]/96 border border-slate-800 rounded-xl shadow-2xl p-3.5 sm:p-4 flex flex-col gap-2.5 sm:gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-sky-400">
            Guided Tutorial · Step {step.stepNumber}/{steps.length}
          </span>
          <span className="text-slate-400 font-mono-data">
            ({completedCount}/{steps.length} done)
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
          aria-label="Close tutorial"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Step progress bar */}
      <div className="grid grid-cols-6 gap-1">
        {steps.map((s, idx) => {
          const done = Boolean(completedActions[s.completionKey]);
          const active = idx === currentStepIndex;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onSelectStep(idx);
                onJumpToMode(s.targetMode);
              }}
              aria-label={`Jump to step ${s.stepNumber}: ${s.title}`}
              className={`h-2 sm:h-1.5 rounded-full transition-colors cursor-pointer ${
                done
                  ? 'bg-emerald-400'
                  : active
                    ? 'bg-sky-400'
                    : 'bg-slate-800 hover:bg-slate-700'
              }`}
            />
          );
        })}
      </div>

      <div>
        <h2 className="text-sm sm:text-base font-display font-semibold text-slate-100">
          {step.title}
        </h2>
        <p className="mt-1 text-xs text-slate-200 leading-relaxed">
          {step.instruction}
        </p>
      </div>

      <div className="hidden sm:block bg-[#0B1117] border border-slate-800 rounded-lg p-3 text-xs text-slate-300 leading-relaxed">
        <span className="font-semibold text-slate-100">Why it matters: </span>
        {step.conceptNote}
      </div>

      <div
        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border text-xs ${
          isStepDone
            ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
            : 'bg-slate-900/90 border-slate-800 text-slate-300'
        }`}
      >
        <div className="flex items-center gap-2">
          <Check
            className={`w-3.5 h-3.5 shrink-0 ${
              isStepDone ? 'text-emerald-400' : 'text-slate-600'
            }`}
          />
          <span>{isStepDone ? 'Completed' : step.actionHint}</span>
        </div>
        {!isStepDone && (
          <button
            type="button"
            onClick={() => onJumpToMode(step.targetMode)}
            className="text-sky-400 hover:text-sky-300 font-medium whitespace-nowrap cursor-pointer"
          >
            Go
          </button>
        )}
      </div>

      <div className="flex items-center justify-between pt-0.5">
        <button
          type="button"
          disabled={currentStepIndex === 0}
          onClick={() => {
            const prev = Math.max(0, currentStepIndex - 1);
            onSelectStep(prev);
            onJumpToMode(steps[prev].targetMode);
          }}
          className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Previous</span>
        </button>

        {currentStepIndex < steps.length - 1 ? (
          <button
            type="button"
            onClick={() => {
              const next = currentStepIndex + 1;
              onSelectStep(next);
              onJumpToMode(steps[next].targetMode);
            }}
            className="flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 transition-colors cursor-pointer"
          >
            <span>Next Step</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-500 text-slate-950 rounded-md hover:bg-emerald-400 transition-colors cursor-pointer"
          >
            Finish Guide
          </button>
        )}
      </div>
    </aside>
  );
};
