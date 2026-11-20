import React, { useMemo, useState } from 'react';
import { DatasetId, SceneMetrics, SceneObjectRecord } from '../types/lidar';

interface AllometryCalibrationPanelProps {
  dataset: DatasetId;
  metrics: SceneMetrics;
  selectedObject: SceneObjectRecord | null;
  onCalibrationInteracted: () => void;
}

interface PlotSample {
  id: number;
  rh98True: number;
  fieldAgb: number;
}

const BIOME_CALIBRATION: Record<
  DatasetId,
  { label: string; a: number; b: number; defaultDensity: number; maxRh: number; maxAgb: number }
> = {
  forest: {
    label: 'Temperate Mixed Forest',
    a: 0.31,
    b: 2.02,
    defaultDensity: 0.54,
    maxRh: 30,
    maxAgb: 320,
  },
  rainforest: {
    label: 'Tropical Rainforest',
    a: 0.28,
    b: 2.08,
    defaultDensity: 0.62,
    maxRh: 38,
    maxAgb: 520,
  },
  alpine: {
    label: 'Subalpine Timberline',
    a: 0.24,
    b: 1.94,
    defaultDensity: 0.48,
    maxRh: 26,
    maxAgb: 210,
  },
  urban: {
    label: 'Urban Canopy Parkland',
    a: 0.26,
    b: 1.92,
    defaultDensity: 0.52,
    maxRh: 24,
    maxAgb: 180,
  },
};

const BASE_PLOTS: { rhFrac: number; noise: number }[] = [
  { rhFrac: 0.24, noise: -8 },
  { rhFrac: 0.31, noise: 11 },
  { rhFrac: 0.38, noise: -6 },
  { rhFrac: 0.44, noise: 14 },
  { rhFrac: 0.51, noise: -12 },
  { rhFrac: 0.57, noise: 9 },
  { rhFrac: 0.63, noise: 18 },
  { rhFrac: 0.68, noise: -15 },
  { rhFrac: 0.74, noise: 12 },
  { rhFrac: 0.79, noise: -10 },
  { rhFrac: 0.85, noise: 22 },
  { rhFrac: 0.91, noise: -14 },
];

export const AllometryCalibrationPanel: React.FC<AllometryCalibrationPanelProps> = ({
  dataset,
  metrics,
  selectedObject,
  onCalibrationInteracted,
}) => {
  const spec = BIOME_CALIBRATION[dataset];
  const [terrainSlopeDeg, setTerrainSlopeDeg] = useState<number>(dataset === 'alpine' ? 22 : 6);
  const [woodDensity, setWoodDensity] = useState<number>(spec.defaultDensity);

  const calibration = useMemo(() => {
    const densityRatio = woodDensity / spec.defaultDensity;
    // Wide 25 m orbital footprint stretches RH98 on uncompensated terrain slopes
    const slopeStretchM = 25 * Math.tan((terrainSlopeDeg * Math.PI) / 180) * 0.28;

    const samples: (PlotSample & { rh98Apparent: number; predictedAgb: number })[] = BASE_PLOTS.map(
      (bp, idx) => {
        const rh98True = Number((bp.rhFrac * (spec.maxRh * 0.92)).toFixed(1));
        const trueCurve = spec.a * Math.pow(rh98True, spec.b) * densityRatio;
        const fieldAgb = Number(Math.max(12, trueCurve + bp.noise).toFixed(1));
        const rh98Apparent = Number((rh98True + slopeStretchM).toFixed(1));
        // Uncorrected model applies true parameters to slope-stretched RH98
        const predictedAgb = Number((spec.a * Math.pow(rh98Apparent, spec.b) * densityRatio).toFixed(1));
        return { id: idx + 1, rh98True, rh98Apparent, fieldAgb, predictedAgb };
      },
    );

    const meanY = samples.reduce((s, p) => s + p.fieldAgb, 0) / samples.length;
    let ssRes = 0;
    let ssTot = 0;
    let biasSum = 0;
    for (const p of samples) {
      ssRes += Math.pow(p.fieldAgb - p.predictedAgb, 2);
      ssTot += Math.pow(p.fieldAgb - meanY, 2);
      biasSum += (p.predictedAgb - p.fieldAgb) / Math.max(1, p.fieldAgb);
    }

    const r2 = Math.max(0.15, Number((1 - ssRes / Math.max(1, ssTot)).toFixed(2)));
    const rmse = Number(Math.sqrt(ssRes / samples.length).toFixed(1));
    const biasPct = Number(((biasSum / samples.length) * 100).toFixed(1));

    const correctedAgb = Number((metrics.agbMgHa * densityRatio).toFixed(1));
    const apparentAgb = Number((correctedAgb * (1 + Math.max(0, biasPct) / 100)).toFixed(1));
    const co2eTonHa = Number((correctedAgb * 0.47 * (44 / 12)).toFixed(1));

    return {
      samples,
      slopeStretchM: Number(slopeStretchM.toFixed(1)),
      r2,
      rmse,
      biasPct,
      correctedAgb,
      apparentAgb,
      co2eTonHa,
    };
  }, [spec, terrainSlopeDeg, woodDensity, metrics.agbMgHa]);

  // SVG Scatter Plot
  const w = 290;
  const h = 114;
  const padL = 30;
  const padR = 10;
  const padT = 8;
  const padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const toX = (rh: number) => padL + Math.min(1, rh / spec.maxRh) * plotW;
  const toY = (agb: number) => padT + plotH - Math.min(1, agb / spec.maxAgb) * plotH;

  const densityRatio = woodDensity / spec.defaultDensity;
  const curvePts: string[] = [];
  for (let rh = 2; rh <= spec.maxRh; rh += 2) {
    const agb = spec.a * Math.pow(rh, spec.b) * densityRatio;
    curvePts.push(`${toX(rh).toFixed(1)},${toY(agb).toFixed(1)}`);
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch text-xs">
      {/* Left: RH98 vs Field AGB Scatter Regression SVG */}
      <div className="md:col-span-5 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between">
        <div className="flex items-center justify-between text-[11px] mb-1">
          <span className="font-medium text-slate-200">RH98 vs. Field AGB ({spec.label})</span>
          <div className="flex items-center gap-2 font-mono-data text-[10px]">
            <span className="text-emerald-400">● Calibrated</span>
            {terrainSlopeDeg > 4 && <span className="text-amber-400">○ Slope-Biased</span>}
          </div>
        </div>

        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[96px] overflow-visible">
          <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="#334155" strokeWidth="1" />
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#334155" strokeWidth="1" />

          <polyline points={curvePts.join(' ')} fill="none" stroke="#38bdf8" strokeWidth="1.6" />

          {calibration.samples.map((p) => (
            <g key={p.id}>
              {terrainSlopeDeg > 4 && (
                <>
                  <line
                    x1={toX(p.rh98True)}
                    y1={toY(p.fieldAgb)}
                    x2={toX(p.rh98Apparent)}
                    y2={toY(p.fieldAgb)}
                    stroke="#f59e0b"
                    strokeOpacity="0.45"
                    strokeDasharray="2 2"
                    strokeWidth="1"
                  />
                  <circle
                    cx={toX(p.rh98Apparent)}
                    cy={toY(p.fieldAgb)}
                    r="2.8"
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="1.2"
                  />
                </>
              )}
              <circle cx={toX(p.rh98True)} cy={toY(p.fieldAgb)} r="3" fill="#10b981" />
            </g>
          ))}

          {selectedObject && selectedObject.kind === 'tree' && (
            <circle
              cx={toX(selectedObject.heightM)}
              cy={toY(Math.min(spec.maxAgb * 0.94, ((selectedObject.agbKg ?? 400) / 1000) * 180))}
              r="5"
              fill="none"
              stroke="#f472b6"
              strokeWidth="1.8"
            />
          )}

          <text x={padL} y={h - 4} fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
            0 m
          </text>
          <text x={w / 2} y={h - 4} textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
            Canopy RH98 (m)
          </text>
          <text x={w - padR - 20} y={h - 4} fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
            {spec.maxRh}m
          </text>
          <text x={2} y={padT + 8} fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
            {spec.maxAgb}
          </text>
        </svg>
      </div>

      {/* Center: Sliders for Slope Bias & Wood Density */}
      <div className="md:col-span-4 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-2">
        <div className="font-semibold text-slate-100">Allometric Transfer Controls</div>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-[11px] text-slate-300">
            <span>Uncompensated Footprint Slope</span>
            <span className="font-mono-data text-amber-400">
              {terrainSlopeDeg}° (+{calibration.slopeStretchM} m RH98)
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={34}
            step={2}
            value={terrainSlopeDeg}
            onChange={(e) => {
              setTerrainSlopeDeg(Number(e.target.value));
              onCalibrationInteracted();
            }}
            className="lidar-slider w-full"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-[11px] text-slate-300">
            <span>Mean Wood Density (ρ)</span>
            <span className="font-mono-data text-sky-400">{woodDensity.toFixed(2)} g/cm³</span>
          </div>
          <input
            type="range"
            min={0.35}
            max={0.85}
            step={0.02}
            value={woodDensity}
            onChange={(e) => {
              setWoodDensity(Number(e.target.value));
              onCalibrationInteracted();
            }}
            className="lidar-slider w-full"
          />
        </label>

        <div className="text-[11px] text-slate-400 leading-snug pt-1 border-t border-slate-800/80">
          Chave Allometry: <span className="font-mono-data text-slate-200">0.0673 · (ρ · D² · H)^0.976</span>
        </div>
      </div>

      {/* Right: Regression Accuracy & Carbon Stock Output */}
      <div className="md:col-span-3 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-1.5">
        <div className="grid grid-cols-2 gap-1.5 font-mono-data">
          <div>
            <div className="text-[11px] text-slate-400 font-sans">Model R² · RMSE</div>
            <div className={calibration.r2 >= 0.78 ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
              {calibration.r2} · {calibration.rmse}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-sans">Slope Bias</div>
            <div className={Math.abs(calibration.biasPct) <= 10 ? 'text-sky-400 font-semibold' : 'text-rose-400 font-semibold'}>
              {calibration.biasPct >= 0 ? `+${calibration.biasPct}%` : `${calibration.biasPct}%`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-sans">Calibrated AGB</div>
            <div className="text-emerald-400 font-semibold">{calibration.correctedAgb} Mg/ha</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-sans">CO₂ Stored</div>
            <div className="text-sky-400 font-semibold">{calibration.co2eTonHa} t/ha</div>
          </div>
        </div>

        <div className="text-[11px] text-slate-300 pt-1 border-t border-slate-800/80 leading-snug">
          {selectedObject && selectedObject.kind === 'tree' ? (
            <span>
              Selected <strong className="text-pink-300">#{selectedObject.id} {selectedObject.label}</strong>: H={selectedObject.heightM}m, DBH={selectedObject.dbhCm}cm → <strong className="text-emerald-400">{selectedObject.agbKg} kg</strong>
            </span>
          ) : (
            <span>
              Tap any segmented 3D tree above to inspect its TLS/ALS allometric contribution.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
