import React, { useState } from 'react';
import { CheckCircle2, Compass, Wrench } from 'lucide-react';
import { DIAGNOSTIC_CASES, DiagnosticCaseStudy } from '../data/diagnostics';

interface DiagnosticCasesPanelProps {
  solvedCaseIds: Record<string, boolean>;
  onSolveCase: (caseId: string, allSolved: boolean) => void;
  onInspectIn3D: (jumpAction: DiagnosticCaseStudy['jumpAction']) => void;
}

const SymptomDiagramSvg: React.FC<{ type: DiagnosticCaseStudy['diagramType'] }> = ({ type }) => {
  return (
    <svg
      viewBox="0 0 180 68"
      className="w-full h-[64px] bg-[#080D12] border border-slate-800/90 rounded-md"
      role="img"
      aria-label="Survey diagnostic telemetry symptom plot"
    >
      <line x1="12" y1="56" x2="168" y2="56" stroke="#334155" strokeWidth="1" />
      {type === 'spike' && (
        <>
          {/* Normal 21m forest crown */}
          <path d="M16,56 Q35,28 55,34 Q78,24 100,35 Q130,26 164,56" fill="rgba(16,185,129,0.2)" stroke="#10b981" strokeWidth="1.4" />
          {/* Phantom 48m spike */}
          <line x1="112" y1="32" x2="112" y2="10" stroke="#f43f5e" strokeDasharray="2 2" strokeWidth="1.2" />
          <circle cx="112" cy="10" r="3" fill="#f43f5e" />
          <text x="118" y="13" fill="#fda4af" fontSize="8" fontFamily="IBM Plex Mono">
            48.2m!
          </text>
        </>
      )}
      {type === 'ridge' && (
        <>
          {/* True steep mountain ridge */}
          <polyline points="14,52 54,32 90,14 128,32 166,52" fill="none" stroke="#94a3b8" strokeDasharray="3 2" strokeWidth="1.3" />
          {/* Shaved CSF output */}
          <polyline points="14,52 54,34 90,33 128,34 166,52" fill="none" stroke="#f59e0b" strokeWidth="1.8" />
          <circle cx="90" cy="18" r="2.2" fill="#a3e635" />
          <circle cx="82" cy="22" r="2.2" fill="#a3e635" />
          <circle cx="98" cy="22" r="2.2" fill="#a3e635" />
          <text x="96" y="14" fill="#bef264" fontSize="7.5" fontFamily="IBM Plex Mono">
            Ridge clipped
          </text>
        </>
      )}
      {type === 'blackout' && (
        <>
          {/* Dense upper canopy */}
          <path d="M16,22 Q52,14 90,20 Q128,12 164,22" fill="none" stroke="#10b981" strokeWidth="3.2" />
          {/* Oblique blocked rays */}
          <line x1="34" y1="8" x2="48" y2="21" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="82" y1="8" x2="102" y2="21" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="130" y1="8" x2="148" y2="21" stroke="#38bdf8" strokeWidth="1.2" />
          {/* Tiny sparse ground dots */}
          <circle cx="30" cy="54" r="1.5" fill="#f59e0b" />
          <circle cx="150" cy="54" r="1.5" fill="#f59e0b" />
          <text x="58" y="48" fill="#fbbf24" fontSize="8" fontFamily="IBM Plex Mono">
            1.8% Ground Hits
          </text>
        </>
      )}
      {type === 'water' && (
        <>
          {/* Concrete curb left & right */}
          <rect x="16" y="44" width="38" height="12" fill="#475569" />
          <rect x="126" y="44" width="38" height="12" fill="#475569" />
          {/* Specular bounce away */}
          <line x1="72" y1="10" x2="90" y2="48" stroke="#f472b6" strokeWidth="1.3" />
          <line x1="90" y1="48" x2="128" y2="18" stroke="#f472b6" strokeDasharray="2 2" strokeWidth="1.2" />
          <rect x="54" y="48" width="72" height="8" fill="rgba(14,165,233,0.18)" stroke="#38bdf8" strokeWidth="0.8" />
          <text x="64" y="41" fill="#fda4af" fontSize="7.5" fontFamily="IBM Plex Mono">
            Void / Specular
          </text>
        </>
      )}
    </svg>
  );
};

export const DiagnosticCasesPanel: React.FC<DiagnosticCasesPanelProps> = ({
  solvedCaseIds,
  onSolveCase,
  onInspectIn3D,
}) => {
  const [selectedOpts, setSelectedOpts] = useState<Record<string, string>>({});
  const solvedCount = DIAGNOSTIC_CASES.filter((c) => solvedCaseIds[c.id]).length;

  return (
    <div
      id="diagnostic-cases"
      className="rounded-xl border border-amber-500/35 bg-[#0F1722] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-base sm:text-lg font-display font-semibold text-slate-100">
              Diagnostic Lab: Fix the Broken Survey
            </h2>
            <span className="text-xs font-mono-data text-amber-400">
              · Survey Diagnostician (+150 XP)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Inspect corrupted telemetry symptoms, open the scenario in 3D to test the physics, and select the correct remote sensing fix for all 4 field cases.
          </p>
        </div>

        <div className="font-mono-data text-xs px-2.5 py-1 rounded-md bg-[#0B1117] border border-slate-800 text-slate-200 shrink-0">
          Solved{' '}
          <span className={solvedCount === DIAGNOSTIC_CASES.length ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
            {solvedCount} / {DIAGNOSTIC_CASES.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {DIAGNOSTIC_CASES.map((cs) => {
          const pickedId = selectedOpts[cs.id];
          const pickedOpt = cs.options.find((o) => o.id === pickedId);
          const isSolved = Boolean(solvedCaseIds[cs.id]);

          return (
            <div
              key={cs.id}
              className={`rounded-xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-colors ${
                isSolved
                  ? 'bg-emerald-950/25 border-emerald-600/50'
                  : 'bg-[#0B1117] border-slate-800'
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-data text-amber-400 font-semibold">{cs.number}</span>
                    <span className="text-slate-500">·</span>
                    <span className="font-mono-data text-slate-400">{cs.symptomTag}</span>
                  </div>
                  {isSolved && (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Fixed</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-display font-semibold text-slate-100">{cs.title}</h3>
                    <div className="text-[11px] text-slate-400">{cs.datasetLabel}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectIn3D(cs.jumpAction)}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-sky-300 bg-sky-950/50 border border-sky-700/50 rounded hover:bg-sky-900/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Compass className="w-3 h-3" />
                    <span>{cs.jumpAction.label}</span>
                  </button>
                </div>

                <SymptomDiagramSvg type={cs.diagramType} />

                <p className="text-xs text-slate-300 leading-relaxed">{cs.symptomSummary}</p>
                <div className="font-mono-data text-[11px] text-slate-400 bg-slate-900/70 px-2.5 py-1 rounded border border-slate-800/80">
                  {cs.telemetryReadout}
                </div>
              </div>

              <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-800/80">
                {cs.options.map((opt) => {
                  const isPicked = pickedId === opt.id;
                  const showRight = isPicked && opt.isCorrect;
                  const showWrong = isPicked && !opt.isCorrect;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSelectedOpts((prev) => ({ ...prev, [cs.id]: opt.id }));
                        if (opt.isCorrect) {
                          const nextSolvedMap = { ...solvedCaseIds, [cs.id]: true };
                          const allDone = DIAGNOSTIC_CASES.every((c) => nextSolvedMap[c.id]);
                          onSolveCase(cs.id, allDone);
                        }
                      }}
                      className={`text-left px-3 py-2 text-xs rounded-md border transition-colors cursor-pointer ${
                        showRight
                          ? 'bg-emerald-950/70 border-emerald-500 text-emerald-100'
                          : showWrong
                            ? 'bg-rose-950/70 border-rose-500 text-rose-100'
                            : 'bg-[#0F1722] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}

                {pickedOpt && (
                  <p
                    className={`text-xs leading-relaxed pt-1 ${
                      pickedOpt.isCorrect ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {pickedOpt.feedback}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
