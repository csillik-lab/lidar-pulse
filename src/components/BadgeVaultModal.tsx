import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, RotateCcw, Share2 } from 'lucide-react';
import { AppMode, BadgeDef, BadgeId, DatasetId } from '../types/lidar';
import { FIELD_CHALLENGES, FIELD_QUIZZES, getResearcherRank } from '../data/curriculum';

interface BadgeVaultModalProps {
  badges: BadgeDef[];
  unlockedBadges: Record<BadgeId, boolean>;
  xp: number;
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
    </svg>
  );
};

export const BadgeVaultModal: React.FC<BadgeVaultModalProps> = ({
  badges,
  unlockedBadges,
  xp,
  onJumpToMission,
  onUnlockFromQuiz,
  onResetProgress,
  onCelebrateMastery,
  onExportFieldCard,
}) => {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const unlockedCount = badges.filter((b) => unlockedBadges[b.id]).length;
  const rank = getResearcherRank(xp);
  const maxXp = badges.reduce((sum, b) => sum + b.xp, 0);

  return (
    <section
      aria-label="Badges and Field Mastery"
      className="absolute inset-0 z-30 bg-[#0B1117]/95 overflow-y-auto subtle-scroll px-4 sm:px-6 py-5 sm:py-8"
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-8">
        {/* Header & Researcher Rank Bar */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-100">
              Remote Sensing Mastery &amp; Field Challenges
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Earn XP and unlock all {badges.length} research badges across Forest, Urban Campus, Tropical Rainforest, and Alpine Gorge datasets.
            </p>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-xs text-slate-400">{rank.current}</div>
              <div className="text-lg font-mono-data font-semibold text-emerald-400">
                {xp} / {maxXp} XP
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Badges</div>
              <div className="text-lg font-mono-data font-semibold text-sky-400">
                {unlockedCount} / {badges.length}
              </div>
            </div>
            {unlockedCount === badges.length && (
              <button
                type="button"
                onClick={onCelebrateMastery}
                className="px-3 py-2 text-xs font-semibold bg-emerald-500 text-slate-950 rounded-md hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                Celebrate
              </button>
            )}
            <button
              type="button"
              onClick={onExportFieldCard}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-sky-300 bg-sky-950/50 border border-sky-700/50 rounded-md hover:bg-sky-900/50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Export Field Card</span>
            </button>
            <button
              type="button"
              onClick={onResetProgress}
              className="flex items-center gap-1.5 px-3 py-2 text-xs text-slate-300 bg-slate-900 border border-slate-800 rounded-md hover:border-slate-700 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Active Field Missions Checklist */}
        <div>
          <h2 className="text-base font-display font-semibold text-slate-100 mb-3">
            Active Field Missions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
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
                      onClick={() => onJumpToMission(ch.mode, ch.dataset, ch.badgeId)}
                      className="self-start flex items-center gap-1 text-sky-400 hover:text-sky-300 font-medium cursor-pointer"
                    >
                      <span>Launch Mission</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* All Research Badges Grid */}
        <div>
          <h2 className="text-base font-display font-semibold text-slate-100 mb-3">
            Research Badges ({badges.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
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
                        onClick={() => onJumpToMission(badge.targetMode, badge.targetDataset, badge.id)}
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

        {/* Field Knowledge Checks */}
        <div className="pt-4 border-t border-slate-800">
          <div className="mb-4">
            <h2 className="text-lg font-display font-semibold text-slate-100">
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
                  className="bg-[#0F1722] border border-slate-800 rounded-xl p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between text-xs text-slate-400">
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
