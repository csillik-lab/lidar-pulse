import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Lock,
  RotateCcw,
  Share2,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { AppMode, BadgeDef, BadgeId, DatasetId } from '../types/lidar';
import { FIELD_CHALLENGES, FIELD_QUIZZES, getResearcherRank } from '../data/curriculum';
import { DiagnosticCaseStudy } from '../data/diagnostics';
import { GLOSSARY_TERMS, GlossaryTerm } from '../data/glossary';
import { DiagnosticCasesPanel } from './DiagnosticCasesPanel';

interface BadgeVaultModalProps {
  badges: BadgeDef[];
  unlockedBadges: Record<BadgeId, boolean>;
  xp: number;
  solvedDiagnostics: Record<string, boolean>;
  onSolveDiagnostic: (caseId: string, allSolved: boolean) => void;
  onInspectDiagnosticIn3D: (jumpAction: DiagnosticCaseStudy['jumpAction']) => void;
  onJumpToMission: (mode: AppMode, dataset?: DatasetId, badgeId?: BadgeId) => void;
  onUnlockFromQuiz: (badgeId: BadgeId) => void;
  onResetProgress: () => void;
  onCelebrateMastery: () => void;
  onExportFieldCard: () => void;
}

const BadgeEmblem: React.FC<{ id: BadgeId; unlocked: boolean }> = ({ id, unlocked }) => {
  const stroke = unlocked ? '#38BDF8' : '#475569';
  const accent = unlocked ? '#10B981' : '#334155';

  return (
    <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <polygon
        points="22,3 38,12 38,32 22,41 6,32 6,12"
        fill={unlocked ? 'rgba(14, 165, 233, 0.12)' : 'rgba(15, 23, 42, 0.7)'}
        stroke={stroke}
        strokeWidth="1.75"
      />
      {id === 'lab-initiate' && (
        <path d="M22 12L29 24H15L22 12ZM22 24V32" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'photon-hunter' && (
        <path d="M22 10V33M15 17L22 24L29 17M16 28H28" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'roof-echo' && (
        <path d="M13 28V19L22 13L31 19V28H13Z" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'tls-surveyor' && (
        <path d="M22 13V23M22 23L15 33M22 23L29 33M17 16H27" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'multiscale-analyst' && (
        <circle cx="22" cy="22" r="8" stroke={accent} strokeWidth="2" />
      )}
      {id === 'terrain-calibrator' && (
        <path d="M11 30L18 17L24 24L33 14" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'canopy-architect' && (
        <path d="M13 30H31M15 24L22 14L29 24" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'carbon-tracker' && (
        <path d="M13 28L19 21L24 25L31 15" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'campaign-commander' && (
        <path d="M14 15H30M14 22H30M14 29H30M17 15V29M27 15V29" stroke={accent} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'disturbance-ecologist' && (
        <path d="M13 24L18 15L23 28L28 19L32 14" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'photon-economist' && (
        <path d="M24 10L16 23H23L20 34L28 21H21L24 10Z" stroke={accent} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'orbital-calibrator' && (
        <path d="M13 30L18 24M23 19L29 13M14 14L30 30M26 26C26 27.6 24.7 29 23 29C21.3 29 20 27.6 20 26C20 24.3 21.3 23 23 23" stroke={accent} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'survey-diagnostician' && (
        <path d="M27 14L30 17L19 28L14 29L15 24L26 13M23 17L27 21" stroke={accent} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {id === 'scholar' && (
        <path d="M12 19L22 14L32 19L22 24L12 19ZM16 21.5V27.5C16 29.2 18.7 31 22 31C25.3 31 28 29.2 28 27.5V21.5" stroke={accent} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
};

interface PopQuizRound {
  terms: GlossaryTerm[];
  definitions: { defId: string; letter: 'A' | 'B' | 'C'; text: string }[];
}

function drawPopQuizRound(): PopQuizRound {
  const pool = [...GLOSSARY_TERMS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, 3);

  const defOrder = [0, 1, 2];
  for (let i = defOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [defOrder[i], defOrder[j]] = [defOrder[j], defOrder[i]];
  }
  if (defOrder[0] === 0 && defOrder[1] === 1 && defOrder[2] === 2) {
    [defOrder[0], defOrder[1]] = [defOrder[1], defOrder[0]];
  }

  const letters: ('A' | 'B' | 'C')[] = ['A', 'B', 'C'];
  const definitions = defOrder.map((origIdx, pos) => ({
    defId: picked[origIdx].id,
    letter: letters[pos],
    text: picked[origIdx].definition,
  }));

  return { terms: picked, definitions };
}

export const BadgeVaultModal: React.FC<BadgeVaultModalProps> = ({
  badges,
  unlockedBadges,
  xp,
  solvedDiagnostics,
  onSolveDiagnostic,
  onInspectDiagnosticIn3D,
  onJumpToMission,
  onUnlockFromQuiz,
  onResetProgress,
  onCelebrateMastery,
  onExportFieldCard,
}) => {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [popQuiz, setPopQuiz] = useState<PopQuizRound>(() => drawPopQuizRound());
  const [activeTermId, setActiveTermId] = useState<string | null>(() => popQuiz.terms[0]?.id ?? null);
  const [matches, setMatches] = useState<Record<string, string>>({});
  const [quizChecked, setQuizChecked] = useState(false);

  const unlockedCount = badges.filter((b) => unlockedBadges[b.id]).length;
  const rank = getResearcherRank(xp);
  const maxXp = badges.reduce((sum, b) => sum + b.xp, 0);
  const scholarUnlocked = Boolean(unlockedBadges.scholar);
  const allMatched = Object.keys(matches).length === popQuiz.terms.length;
  const correctMatchCount = popQuiz.terms.filter((t) => matches[t.id] === t.id).length;

  const handleAssignDefinition = (defId: string) => {
    const targetTermId =
      activeTermId ??
      popQuiz.terms.find((t) => !matches[t.id])?.id ??
      popQuiz.terms[0]?.id;
    if (!targetTermId) return;

    const nextMatches: Record<string, string> = {};
    for (const [tId, assignedDef] of Object.entries(matches)) {
      if (tId !== targetTermId && assignedDef !== defId) {
        nextMatches[tId] = assignedDef;
      }
    }
    nextMatches[targetTermId] = defId;

    setMatches(nextMatches);
    setQuizChecked(false);

    const nextUnmatched = popQuiz.terms.find((t) => !nextMatches[t.id]);
    setActiveTermId(nextUnmatched ? nextUnmatched.id : targetTermId);
  };

  const handleNewPopQuizRound = () => {
    const next = drawPopQuizRound();
    setPopQuiz(next);
    setMatches({});
    setQuizChecked(false);
    setActiveTermId(next.terms[0]?.id ?? null);
  };

  const handleCheckPopQuiz = () => {
    setQuizChecked(true);
    const score = popQuiz.terms.filter((t) => matches[t.id] === t.id).length;
    if (score === popQuiz.terms.length) {
      onUnlockFromQuiz('scholar');
    }
  };

  return (
    <section
      aria-label="Badges and Field Mastery"
      className="absolute inset-0 z-30 bg-[#0B1117]/95 overflow-y-auto subtle-scroll px-3.5 sm:px-6 py-4 sm:py-8 pb-10"
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-6 sm:gap-8">
        {/* Header & Researcher Rank Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-100">
              Remote Sensing Mastery &amp; Field Challenges
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Earn XP and unlock all {badges.length} research badges across Forest, Urban Campus, Tropical Rainforest, and Alpine Gorge datasets.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <div className="sm:text-right">
              <div className="text-[11px] sm:text-xs text-slate-400">{rank.current}</div>
              <div className="text-base sm:text-lg font-mono-data font-semibold text-emerald-400">
                {xp} / {maxXp} XP
              </div>
            </div>
            <div className="sm:text-right">
              <div className="text-[11px] sm:text-xs text-slate-400">Badges</div>
              <div className="text-base sm:text-lg font-mono-data font-semibold text-sky-400">
                {unlockedCount} / {badges.length}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {unlockedCount === badges.length && (
                <button
                  type="button"
                  onClick={onCelebrateMastery}
                  className="px-3 py-1.5 sm:py-2 text-xs font-semibold bg-emerald-500 text-slate-950 rounded-md hover:bg-emerald-400 transition-colors cursor-pointer"
                >
                  Celebrate
                </button>
              )}
              <button
                type="button"
                onClick={onExportFieldCard}
                className="flex items-center gap-1.5 px-3 py-1.5 sm:py-2 text-xs font-medium text-sky-300 bg-sky-950/50 border border-sky-700/50 rounded-md hover:bg-sky-900/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Export Field Card</span>
              </button>
              <button
                type="button"
                onClick={onResetProgress}
                className="flex items-center gap-1.5 px-3 py-1.5 sm:py-2 text-xs text-slate-300 bg-slate-900 border border-slate-800 rounded-md hover:border-slate-700 hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* 1. Active Field Missions Checklist */}
        <div>
          <h2 className="text-base font-display font-semibold text-slate-100 mb-3">
            Active Field Missions
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {FIELD_CHALLENGES.map((ch) => {
              const done = Boolean(unlockedBadges[ch.badgeId]);
              return (
                <div
                  key={ch.id}
                  className={`rounded-lg border p-3.5 flex flex-col justify-between gap-2.5 text-xs ${
                    done
                      ? 'bg-emerald-950/35 border-emerald-700/50'
                      : 'bg-[#0F1722] border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">{ch.title}</span>
                      <span className={done ? 'text-emerald-400 font-medium' : 'text-slate-500'}>
                        {done ? 'Complete' : 'Active'}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-300 leading-relaxed">{ch.objective}</p>
                  </div>
                  {!done && (
                    <button
                      type="button"
                      onClick={() => {
                        if (ch.badgeId === 'scholar') {
                          document
                            .getElementById('glossary-pop-quiz')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        } else if (ch.badgeId === 'survey-diagnostician') {
                          document
                            .getElementById('diagnostic-cases')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        } else {
                          onJumpToMission(ch.mode, ch.dataset, ch.badgeId);
                        }
                      }}
                      className="self-start flex items-center gap-1 text-sky-400 hover:text-sky-300 font-medium cursor-pointer"
                    >
                      <span>
                        {ch.badgeId === 'scholar'
                          ? 'Take Pop Quiz'
                          : ch.badgeId === 'survey-diagnostician'
                            ? 'Open Diagnostic Lab'
                            : 'Launch Mission'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. All Research Badges Grid */}
        <div>
          <h2 className="text-base font-display font-semibold text-slate-100 mb-3">
            Research Badges ({badges.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {badges.map((badge) => {
              const unlocked = Boolean(unlockedBadges[badge.id]);
              return (
                <div
                  key={badge.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                    unlocked
                      ? 'bg-[#111B27] border-sky-500/40'
                      : 'bg-[#0F1722] border-slate-800/90'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <BadgeEmblem id={badge.id} unlocked={unlocked} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono-data">
                        <span>+{badge.xp} XP</span>
                        <span aria-hidden="true">·</span>
                        <span className={unlocked ? 'text-emerald-400' : 'text-slate-500'}>
                          {unlocked ? 'Earned' : 'Locked'}
                        </span>
                      </div>
                      <h3 className="mt-0.5 text-sm font-display font-semibold text-slate-100 leading-tight">
                        {badge.title}
                      </h3>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {badge.description}
                  </p>

                  <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-400 leading-snug">{badge.criteria}</span>
                    {unlocked ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (badge.id === 'scholar') {
                            document
                              .getElementById('glossary-pop-quiz')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          } else if (badge.id === 'survey-diagnostician') {
                            document
                              .getElementById('diagnostic-cases')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          } else {
                            onJumpToMission(badge.targetMode, badge.targetDataset, badge.id);
                          }
                        }}
                        className="text-sky-400 hover:text-sky-300 font-medium shrink-0 cursor-pointer"
                      >
                        Go
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Glossary Pop Quiz -> Scholar Badge */}
        <div
          id="glossary-pop-quiz"
          className="rounded-xl border border-sky-500/35 bg-[#0F1722] p-4 sm:p-5 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                <h2 className="text-base sm:text-lg font-display font-semibold text-slate-100">
                  Glossary Pop Quiz
                </h2>
                <span className="text-xs font-mono-data text-sky-400">· Scholar Badge (+140 XP)</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Match the 3 randomly selected glossary terms on the left with their definitions on the right. Select a term, then click its matching definition.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {scholarUnlocked ? (
                <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-400 bg-emerald-950/50 border border-emerald-700/50 px-2.5 py-1 rounded-md">
                  <Award className="w-3.5 h-3.5" />
                  <span>Scholar Earned</span>
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-slate-400 bg-[#0B1117] border border-slate-800 px-2.5 py-1 rounded-md">
                  <Lock className="w-3 h-3" />
                  <span>Score 3/3 to Unlock</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleNewPopQuizRound}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 rounded-md hover:border-sky-500 hover:text-white transition-colors cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-sky-400" />
                <span>New 3-Term Draw</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left Column: 3 Random Glossary Terms */}
            <div className="flex flex-col gap-2.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                1. Pick a Term
              </div>
              {popQuiz.terms.map((term, idx) => {
                const assignedDefId = matches[term.id];
                const assignedDef = popQuiz.definitions.find((d) => d.defId === assignedDefId);
                const isActive = activeTermId === term.id;
                const isCorrect = quizChecked && assignedDefId === term.id;
                const isWrong = quizChecked && assignedDefId !== undefined && assignedDefId !== term.id;

                return (
                  <button
                    key={term.id}
                    type="button"
                    onClick={() => setActiveTermId(term.id)}
                    className={`text-left rounded-lg border p-3 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isCorrect
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-100'
                        : isWrong
                          ? 'bg-rose-950/60 border-rose-500 text-rose-100'
                          : isActive
                            ? 'bg-sky-950/45 border-sky-400 text-slate-100'
                            : 'bg-[#0B1117] border-slate-800 text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="font-mono-data text-xs font-semibold text-sky-400">
                          {idx + 1}.
                        </span>
                        <span className="text-sm font-semibold leading-snug">
                          {term.term}
                        </span>
                        {term.acronym && (
                          <span className="font-mono-data text-[11px] text-slate-400">
                            ({term.acronym})
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400 capitalize pl-5">
                        {term.category}
                      </div>
                    </div>

                    <div className="shrink-0 font-mono-data text-xs">
                      {assignedDef ? (
                        <span
                          className={`px-2 py-0.5 rounded border ${
                            isCorrect
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : isWrong
                                ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                                : 'bg-sky-500/15 border-sky-500/50 text-sky-300'
                          }`}
                        >
                          Def {assignedDef.letter}
                        </span>
                      ) : (
                        <span className="text-slate-500">Unmatched</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Column: 3 Shuffled Definitions */}
            <div className="flex flex-col gap-2.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                2. Match to Definition
              </div>
              {popQuiz.definitions.map((def) => {
                const ownerIndex = popQuiz.terms.findIndex((t) => matches[t.id] === def.defId);
                const ownerTerm = ownerIndex >= 0 ? popQuiz.terms[ownerIndex] : null;
                const isCorrect = quizChecked && ownerTerm?.id === def.defId;
                const isWrong = quizChecked && ownerTerm !== null && ownerTerm.id !== def.defId;

                return (
                  <button
                    key={def.defId}
                    type="button"
                    onClick={() => handleAssignDefinition(def.defId)}
                    className={`text-left rounded-lg border p-3 transition-colors cursor-pointer flex flex-col gap-1.5 ${
                      isCorrect
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-100'
                        : isWrong
                          ? 'bg-rose-950/60 border-rose-500 text-rose-100'
                          : ownerTerm
                            ? 'bg-sky-950/25 border-sky-500/60 text-slate-100 hover:border-sky-400'
                            : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono-data font-semibold text-emerald-400">
                        Definition {def.letter}
                      </span>
                      {ownerTerm && (
                        <span className="font-mono-data text-[11px] text-sky-300">
                          Paired with #{ownerIndex + 1} ({ownerTerm.acronym ?? ownerTerm.term})
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-slate-300">{def.text}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
            <div className="text-xs">
              {quizChecked ? (
                correctMatchCount === popQuiz.terms.length ? (
                  <span className="text-emerald-400 font-medium">
                    3/3 Matched! You earned the Scholar badge and unlocked +140 XP.
                  </span>
                ) : (
                  <span className="text-amber-300">
                    {correctMatchCount}/3 correct. Reassign the highlighted pairs or draw 3 new terms.
                  </span>
                )
              ) : (
                <span className="text-slate-400">
                  Paired {Object.keys(matches).length} of {popQuiz.terms.length} terms.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {Object.keys(matches).length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMatches({});
                    setQuizChecked(false);
                    setActiveTermId(popQuiz.terms[0]?.id ?? null);
                  }}
                  className="px-3 py-1.5 text-xs text-slate-300 bg-slate-900 border border-slate-700 rounded-md hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                disabled={!allMatched}
                onClick={handleCheckPopQuiz}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  allMatched
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                Check Matches
              </button>
            </div>
          </div>
        </div>

        {/* 4. Diagnostic "Fix the Broken Survey" Case Studies */}
        <DiagnosticCasesPanel
          solvedCaseIds={solvedDiagnostics}
          onSolveCase={onSolveDiagnostic}
          onInspectIn3D={onInspectDiagnosticIn3D}
        />

        {/* 5. Field Knowledge Checks */}
        <div className="pt-4 border-t border-slate-800">
          <div className="mb-4">
            <h2 className="text-base sm:text-lg font-display font-semibold text-slate-100">
              Field Knowledge Checks
            </h2>
            <p className="text-xs text-slate-400">
              Pass conceptual geospatial checks on LiDAR ranging, photon budgets, urban roof echoes, steep-slope filtering, and GEDI footprints.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FIELD_QUIZZES.map((q) => {
              const picked = selectedAnswers[q.id];
              const hasAnswered = picked !== undefined;
              const isCorrect = picked === q.correctIndex;
              const linkedBadge = badges.find((b) => b.id === q.badgeId);

              return (
                <div
                  key={q.id}
                  className="bg-[#0F1722] border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>Linked Badge: {linkedBadge?.title}</span>
                    {unlockedBadges[q.badgeId] ? (
                      <span className="text-emerald-400 font-medium">Badge Unlocked</span>
                    ) : (
                      <span className="flex items-center gap-1 text-slate-500">
                        <Lock className="w-3 h-3" />
                        <span>Pending</span>
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-medium text-slate-100 leading-snug">
                    {q.question}
                  </p>

                  <div className="flex flex-col gap-2">
                    {q.options.map((opt, idx) => {
                      const isPicked = picked === idx;
                      const showRight = hasAnswered && idx === q.correctIndex;
                      const showWrong = isPicked && !isCorrect;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setSelectedAnswers((prev) => ({ ...prev, [q.id]: idx }));
                            if (idx === q.correctIndex) {
                              onUnlockFromQuiz(q.badgeId);
                            }
                          }}
                          className={`text-left px-3 py-2 text-xs rounded-md border transition-colors cursor-pointer ${
                            showRight
                              ? 'bg-emerald-950/70 border-emerald-500 text-emerald-100'
                              : showWrong
                                ? 'bg-rose-950/70 border-rose-500 text-rose-100'
                                : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {hasAnswered && (
                    <p
                      className={`text-xs leading-relaxed pt-1 ${
                        isCorrect ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {isCorrect ? 'Correct: ' : 'Note: '}
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
