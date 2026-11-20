import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { AppMode, DatasetId, ScanPlatform, SceneMetrics } from '../types/lidar';
import { DATASET_SPECS, getResearcherRank } from '../data/curriculum';
import { renderFieldReportCardDataUrl } from '../utils/orbitalAndBudget';

interface FieldReportModalProps {
  dataset: DatasetId;
  mode: AppMode;
  platform: ScanPlatform;
  xp: number;
  earnedBadges: number;
  totalBadges: number;
  metrics: SceneMetrics;
  onClose: () => void;
}

export const FieldReportModal: React.FC<FieldReportModalProps> = ({
  dataset,
  mode,
  platform,
  xp,
  earnedBadges,
  totalBadges,
  metrics,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const imageUrl = useMemo(
    () =>
      renderFieldReportCardDataUrl({
        dataset,
        mode,
        platform,
        xp,
        earnedBadges,
        totalBadges,
        metrics,
      }),
    [dataset, mode, platform, xp, earnedBadges, totalBadges, metrics],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const rank = getResearcherRank(xp);

  const handleDownloadPng = () => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `csillik-lidar-field-card-${dataset}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopySummary = async () => {
    const text = `LidarPulse · Csillik Remote Sensing Lab (lab.csillik.com)\nRank: ${rank.current} (${xp} XP) · Badges: ${earnedBadges}/${totalBadges}\nDataset: ${DATASET_SPECS[dataset].name} · Platform: ${platform.toUpperCase()}\nAboveground Carbon: ${metrics.carbonMgHa} Mg/ha · Max Structure Height: ${metrics.maxCanopyHeightM} m`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shareable LiDAR Field Mission Card"
      className="fixed inset-0 z-50 bg-[#0B1117]/85 flex items-center justify-center p-2 sm:p-4"
    >
      <div className="max-w-3xl w-full max-h-[92dvh] bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-display font-semibold text-slate-100">
              Shareable LiDAR Field Mission Card
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400">
              1200×630 telemetry card featuring your current site carbon stock, rank, and badge progress.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="Close field card modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-4 bg-[#070B10] flex items-center justify-center overflow-y-auto subtle-scroll min-h-0">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt="LidarPulse 1200x630 telemetry mission card"
              className="w-full max-h-[54dvh] object-contain rounded-lg border border-slate-800 shadow-lg"
            />
          ) : (
            <div className="py-12 text-xs text-slate-400">Rendering telemetry card...</div>
          )}
        </div>

        <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs text-slate-400 font-mono-data">
            {rank.current} · {earnedBadges}/{totalBadges} Badges · {xp} XP
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopySummary}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 rounded-md hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Summary Copied' : 'Copy Summary'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
