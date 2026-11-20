import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Search,
  X,
} from 'lucide-react';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_TERMS,
  GlossaryCategory,
  GlossaryTerm,
} from '../data/glossary';

interface GlossaryDrawerProps {
  reviewedIds: Record<string, boolean>;
  onToggleReviewed: (termId: string) => void;
  onJumpToSimulator: (target: GlossaryTerm['jumpTarget']) => void;
  onClose: () => void;
}

const CATEGORY_LABEL: Record<Exclude<GlossaryCategory, 'all'>, string> = {
  physics: 'Physics & Pulses',
  platforms: 'Sensors & Campaigns',
  processing: 'Processing & Metrics',
  disturbances: 'Disturbances & Ecology',
};

export const GlossaryDrawer: React.FC<GlossaryDrawerProps> = ({
  reviewedIds,
  onToggleReviewed,
  onJumpToSimulator,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GlossaryCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(GLOSSARY_TERMS[0].id);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filteredTerms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY_TERMS.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.term.toLowerCase().includes(q) ||
        (t.acronym?.toLowerCase().includes(q) ?? false) ||
        t.summary.toLowerCase().includes(q) ||
        t.definition.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const activeTerm =
    filteredTerms.find((t) => t.id === selectedId) ??
    filteredTerms[0] ??
    GLOSSARY_TERMS.find((t) => t.id === selectedId) ??
    GLOSSARY_TERMS[0];

  const reviewedCount = GLOSSARY_TERMS.filter((t) => reviewedIds[t.id]).length;

  const handlePickTerm = (termId: string) => {
    setSelectedId(termId);
    setMobileDetailOpen(true);
  };

  const handleRelatedClick = (relId: string) => {
    setCategory('all');
    setQuery('');
    setSelectedId(relId);
    setMobileDetailOpen(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Remote Sensing Glossary"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4"
    >
      <div className="w-full max-w-4xl h-[92dvh] sm:h-[84dvh] max-h-[840px] bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
              <h2 className="text-base sm:text-lg font-display font-bold text-slate-100 truncate">
                Remote Sensing &amp; LiDAR Glossary
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {GLOSSARY_TERMS.length} field concepts ·{' '}
              <span className="font-mono-data text-emerald-400">
                {reviewedCount}/{GLOSSARY_TERMS.length}
              </span>{' '}
              reviewed
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-md border border-slate-800 hover:border-slate-700 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
            aria-label="Close glossary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 border-b border-slate-800 bg-[#0B1117]/60 flex flex-col gap-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search terms, acronyms, formulas (e.g. GEDI, CSF, CHM, occlusion)..."
              aria-label="Search glossary terms"
              className="w-full bg-[#0B1117] border border-slate-800 rounded-lg pl-9 pr-8 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto subtle-scroll pb-0.5">
            {GLOSSARY_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'bg-[#0B1117] text-slate-300 border border-slate-800 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Master / Detail Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
          {/* Left Term Index */}
          <div
            className={`md:col-span-5 border-b md:border-b-0 md:border-r border-slate-800 overflow-y-auto subtle-scroll p-3 flex flex-col gap-1.5 ${
              mobileDetailOpen ? 'hidden md:flex' : 'flex'
            }`}
          >
            {filteredTerms.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No matching terms for &ldquo;{query}&rdquo;. Try clearing your filter.
              </div>
            ) : (
              filteredTerms.map((item) => {
                const isSelected = activeTerm.id === item.id;
                const isReviewed = Boolean(reviewedIds[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePickTerm(item.id)}
                    className={`w-full text-left rounded-lg px-3 py-2.5 border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#132030] border-sky-500/60 text-slate-100'
                        : 'bg-[#0B1117]/70 border-slate-800/80 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <span className="truncate">{item.term}</span>
                        {item.acronym && (
                          <span className="font-mono-data text-[11px] text-sky-400 shrink-0">
                            {item.acronym}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-1">
                        {item.summary}
                      </p>
                    </div>
                    {isReviewed && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Right Definition Detail */}
          <div
            className={`md:col-span-7 overflow-y-auto subtle-scroll p-4 sm:p-6 flex flex-col justify-between gap-5 ${
              mobileDetailOpen ? 'flex' : 'hidden md:flex'
            }`}
          >
            <div className="flex flex-col gap-4">
              <button
                type="button"
                onClick={() => setMobileDetailOpen(false)}
                className="md:hidden self-start flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>All Terms</span>
              </button>

              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="text-sky-400 font-medium">
                    {CATEGORY_LABEL[activeTerm.category]}
                  </span>
                  {activeTerm.acronym && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-data text-slate-300">
                        {activeTerm.acronym}
                      </span>
                    </>
                  )}
                </div>

                <h3 className="mt-1 text-lg sm:text-xl font-display font-bold text-slate-100 leading-snug">
                  {activeTerm.term}
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-300">
                  {activeTerm.summary}
                </p>
              </div>

              {activeTerm.formulaOrUnit && (
                <div className="bg-[#0B1117] border border-slate-800 rounded-lg px-3.5 py-2.5 font-mono-data text-xs text-sky-300">
                  {activeTerm.formulaOrUnit}
                </div>
              )}

              <div className="flex flex-col gap-3 text-xs sm:text-sm text-slate-200 leading-relaxed">
                <p>{activeTerm.definition}</p>
                <div className="pt-3 border-t border-slate-800/80">
                  <div className="text-xs font-semibold text-emerald-400 mb-1">
                    Field Research Significance
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {activeTerm.whyItMatters}
                  </p>
                </div>
              </div>

              {activeTerm.relatedIds.length > 0 && (
                <div className="pt-3 border-t border-slate-800/80">
                  <div className="text-xs text-slate-400 mb-2">Related Concepts</div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeTerm.relatedIds.map((rid) => {
                      const rel = GLOSSARY_TERMS.find((t) => t.id === rid);
                      if (!rel) return null;
                      return (
                        <button
                          key={rid}
                          type="button"
                          onClick={() => handleRelatedClick(rid)}
                          className="px-2.5 py-1 text-xs text-slate-300 bg-[#0B1117] border border-slate-800 rounded-md hover:border-sky-500/60 hover:text-sky-300 transition-colors cursor-pointer"
                        >
                          {rel.acronym ? `${rel.acronym} · ${rel.term}` : rel.term}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Action Row */}
            <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => onToggleReviewed(activeTerm.id)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  reviewedIds[activeTerm.id]
                    ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300'
                    : 'bg-[#0B1117] border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {reviewedIds[activeTerm.id] ? 'Marked Reviewed' : 'Mark Reviewed'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!reviewedIds[activeTerm.id]) {
                    onToggleReviewed(activeTerm.id);
                  }
                  onJumpToSimulator(activeTerm.jumpTarget);
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 transition-colors cursor-pointer"
              >
                <span>{activeTerm.jumpTarget.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
