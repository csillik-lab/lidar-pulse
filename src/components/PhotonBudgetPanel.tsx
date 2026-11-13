import React, { useMemo, useState } from 'react';
import { BatteryCharging, CheckCircle2, Zap } from 'lucide-react';
import { DatasetId, PhotonBudgetConfig } from '../types/lidar';
import { DATASET_SPECS } from '../data/curriculum';
import { evaluatePhotonBudget } from '../utils/orbitalAndBudget';

interface PhotonBudgetPanelProps {
  dataset: DatasetId;
  config: PhotonBudgetConfig;
  badgeUnlocked: boolean;
  onChangeConfig: (patch: Partial<PhotonBudgetConfig>) => void;
  onRunChallenge: (passed: boolean, batteryWh: number) => void;
}

export const PhotonBudgetPanel: React.FC<PhotonBudgetPanelProps> = ({
  dataset,
  config,
  badgeUnlocked,
  onChangeConfig,
  onRunChallenge,
}) => {
  const [attemptFeedback, setAttemptFeedback] = useState<'none' | 'failed' | 'passed'>('none');
  const result = useMemo(() => evaluatePhotonBudget(dataset, config), [dataset, config]);
  const batteryPct = Math.min(100, Math.round((result.batteryWh / result.batteryLimitWh) * 100));

  const updateCfg = (patch: Partial<PhotonBudgetConfig>) => {
    setAttemptFeedback('none');
    onChangeConfig(patch);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
      {/* Left: 4 Engineering Parameter Sliders + Quick Presets */}
      <div className="md:col-span-6 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-slate-100">
            First-Principles Photon Budget · {DATASET_SPECS[dataset].shortName} (25 ha)
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                updateCfg({ altitudeM: 65, prfKhz: 360, speedMs: 6, fovHalfDeg: 14 })
              }
              className="px-2 py-0.5 text-[11px] rounded bg-slate-900 border border-slate-700 text-slate-300 hover:border-slate-500 cursor-pointer whitespace-nowrap"
            >
              High-Density
            </button>
            <button
              type="button"
              onClick={() =>
                updateCfg({
                  altitudeM: 95,
                  prfKhz: dataset === 'rainforest' ? 280 : 190,
                  speedMs: 9.5,
                  fovHalfDeg: 18,
                })
              }
              className="px-2 py-0.5 text-[11px] rounded bg-slate-900 border border-slate-700 text-emerald-300 hover:border-emerald-500 cursor-pointer whitespace-nowrap"
            >
              Eco-Optimal
            </button>
            <button
              type="button"
              onClick={() =>
                updateCfg({ altitudeM: 175, prfKhz: 120, speedMs: 14.5, fovHalfDeg: 28 })
              }
              className="px-2 py-0.5 text-[11px] rounded bg-slate-900 border border-slate-700 text-amber-300 hover:border-amber-500 cursor-pointer whitespace-nowrap"
            >
              Speed Sweep
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-slate-300">
              <span>Altitude AGL</span>
              <span className="font-mono-data text-sky-400">{config.altitudeM} m</span>
            </div>
            <input
              type="range"
              min={40}
              max={220}
              step={5}
              value={config.altitudeM}
              onChange={(e) => updateCfg({ altitudeM: Number(e.target.value) })}
              className="lidar-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-slate-300">
              <span>Laser PRF</span>
              <span className="font-mono-data text-sky-400">{config.prfKhz} kHz</span>
            </div>
            <input
              type="range"
              min={50}
              max={400}
              step={10}
              value={config.prfKhz}
              onChange={(e) => updateCfg({ prfKhz: Number(e.target.value) })}
              className="lidar-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-slate-300">
              <span>Cruise Speed</span>
              <span className="font-mono-data text-sky-400">{config.speedMs.toFixed(1)} m/s</span>
            </div>
            <input
              type="range"
              min={4}
              max={16}
              step={0.5}
              value={config.speedMs}
              onChange={(e) => updateCfg({ speedMs: Number(e.target.value) })}
              className="lidar-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-slate-300">
              <span>Half-FOV Angle</span>
              <span className="font-mono-data text-sky-400">±{config.fovHalfDeg}°</span>
            </div>
            <input
              type="range"
              min={10}
              max={30}
              step={1}
              value={config.fovHalfDeg}
              onChange={(e) => updateCfg({ fovHalfDeg: Number(e.target.value) })}
              className="lidar-slider w-full"
            />
          </label>
        </div>
      </div>

      {/* Right: Live Optical Link + Battery Budget Output & Challenge Launch */}
      <div className="md:col-span-6 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-2 text-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-data">
          <div>
            <div className="text-[11px] text-slate-400 font-sans">Ground Coverage</div>
            <div
              className={`text-sm font-bold ${
                result.groundCoveragePct >= 95 ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {result.groundCoveragePct}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-sans">UAV Battery</div>
            <div
              className={`text-sm font-bold ${
                result.batteryWh <= result.batteryLimitWh ? 'text-sky-400' : 'text-rose-400'
              }`}
            >
              {result.batteryWh} / {result.batteryLimitWh} Wh
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-sans">Beer Penetration</div>
            <div className="text-sm font-semibold text-slate-200">
              {result.groundPenetrationPct}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-sans">Link SNR · Swath</div>
            <div className={result.snrDb >= 11 ? 'text-sm font-semibold text-slate-200' : 'text-sm font-semibold text-rose-400'}>
              {result.snrDb} dB · {result.swathWidthM}m
            </div>
          </div>
        </div>

        {/* Battery Load Bar */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <BatteryCharging className="w-3.5 h-3.5 text-sky-400" />
              <span>
                {result.flightLines} lines · {result.flightTimeMin} min · {result.pulseDensityPtsM2} pts/m²
              </span>
            </span>
            <span className="font-mono-data">Eff {result.efficiencyScore}/100</span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${
                result.batteryWh <= result.batteryLimitWh ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
              style={{ width: `${batteryPct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
          <span
            className={`text-[11px] leading-snug ${
              attemptFeedback === 'failed'
                ? 'text-rose-300 font-medium'
                : result.passed
                  ? 'text-emerald-300'
                  : 'text-amber-300'
            }`}
          >
            {attemptFeedback === 'failed'
              ? `Flight Rejected — ${result.verdict}`
              : attemptFeedback === 'passed'
                ? `Validated! ${result.verdict}`
                : result.verdict}
          </span>
          <button
            type="button"
            onClick={() => {
              setAttemptFeedback(result.passed ? 'passed' : 'failed');
              onRunChallenge(result.passed, result.batteryWh);
            }}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              result.passed
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'bg-amber-500/90 text-slate-950 hover:bg-amber-400'
            }`}
          >
            {badgeUnlocked ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Zap className="w-3.5 h-3.5" />
            )}
            <span>
              {badgeUnlocked
                ? 'Re-Verify Budget'
                : result.passed
                  ? 'Launch & Claim Badge'
                  : 'Test Flight Budget'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
