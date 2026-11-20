import React, { useMemo } from 'react';
import { AlertTriangle, Eye, ShieldCheck, Waves } from 'lucide-react';
import { ReflectanceSurfaceId, WavelengthNm } from '../data/diagnostics';

interface WavelengthLabPanelProps {
  wavelengthNm: WavelengthNm;
  surfaceId: ReflectanceSurfaceId;
  hazeLevel: 'clear' | 'mist';
  onChangeWavelength: (wl: WavelengthNm) => void;
  onChangeSurface: (s: ReflectanceSurfaceId) => void;
  onChangeHaze: (h: 'clear' | 'mist') => void;
}

interface WavelengthSpec {
  nm: WavelengthNm;
  band: string;
  useCase: string;
  eyeSafetyClass: string;
  maxPulseRel: string;
  retinalSafe: boolean;
  waterTransmissionM: number;
  hazeLossDb: number;
}

const WAVELENGTHS: WavelengthSpec[] = [
  {
    nm: 532,
    band: 'Green · Visible',
    useCase: 'Bathymetric & ICESat-2 ATLAS',
    eyeSafetyClass: 'Class 3B/4 Retinal Focus',
    maxPulseRel: '0.2 mJ (eye-limited)',
    retinalSafe: false,
    waterTransmissionM: 18.5,
    hazeLossDb: 5.5,
  },
  {
    nm: 905,
    band: 'NIR · Silicon APD',
    useCase: 'Compact UAV & Automotive',
    eyeSafetyClass: 'Class 1 (strictly power-capped)',
    maxPulseRel: '0.5 µJ (retinal hazard)',
    retinalSafe: false,
    waterTransmissionM: 0.05,
    hazeLossDb: 2.8,
  },
  {
    nm: 1064,
    band: 'NIR · Nd:YAG',
    useCase: 'Airborne ALS & NASA GEDI',
    eyeSafetyClass: 'Class 3R/4 (high altitude)',
    maxPulseRel: '10 mJ (airborne/orbital)',
    retinalSafe: false,
    waterTransmissionM: 0.02,
    hazeLossDb: 2.1,
  },
  {
    nm: 1550,
    band: 'SWIR · InGaAs',
    useCase: 'Terrestrial TLS & Long-Range UAV',
    eyeSafetyClass: 'Class 1 Eye-Safe (corneal absorb)',
    maxPulseRel: '100× higher safe pulse',
    retinalSafe: true,
    waterTransmissionM: 0.002,
    hazeLossDb: 1.4,
  },
];

interface SurfaceSpec {
  id: ReflectanceSurfaceId;
  label: string;
  shortLabel: string;
  reflectanceByWl: Record<WavelengthNm, number>; // % diffuse backscatter
  specularWarningByWl?: Partial<Record<WavelengthNm, string>>;
  note: string;
}

const SURFACES: SurfaceSpec[] = [
  {
    id: 'broadleaf',
    label: 'Green Broadleaf Canopy',
    shortLabel: 'Green Leaf',
    reflectanceByWl: { 532: 12, 905: 47, 1064: 51, 1550: 24 },
    note: 'Chlorophyll absorbs 532 nm green strongly, while spongy mesophyll cell walls spike reflectance in the 905–1064 nm NIR plateau.',
  },
  {
    id: 'dry-soil',
    label: 'Dry Soil & Bark',
    shortLabel: 'Dry Soil',
    reflectanceByWl: { 532: 18, 905: 31, 1064: 35, 1550: 38 },
    note: 'Dry mineral soil and bark increase steadily from visible to SWIR without liquid-water absorption bands.',
  },
  {
    id: 'wet-asphalt',
    label: 'Wet Asphalt Road',
    shortLabel: 'Wet Road',
    reflectanceByWl: { 532: 9, 905: 7, 1064: 6, 1550: 2.8 },
    specularWarningByWl: {
      1550: 'Water film absorbs 1550 nm and reflects obliquely—causing black roadway voids.',
    },
    note: 'A thin rainwater film creates mirror-like specular reflection away from off-nadir sensors while strongly absorbing 1550 nm SWIR energy.',
  },
  {
    id: 'clear-water',
    label: 'Clear Shallow Water',
    shortLabel: 'Clear Water',
    reflectanceByWl: { 532: 38, 905: 3.2, 1064: 2.1, 1550: 0.8 },
    note: '532 nm green light penetrates the water column to bounce off the submerged riverbed; 905–1550 nm wavelengths are absorbed within millimeters.',
  },
  {
    id: 'fresh-snow',
    label: 'Fresh Snowpack',
    shortLabel: 'Fresh Snow',
    reflectanceByWl: { 532: 91, 905: 76, 1064: 62, 1550: 7.5 },
    specularWarningByWl: {
      1550: 'Classic 1550 nm snow dropout! Ice crystals absorb SWIR photons sharply.',
    },
    note: 'Fresh snow reflects >90% at 532 nm (bright white) but drops below 8% at 1550 nm due to ice grain absorption—a common winter survey pitfall.',
  },
  {
    id: 'wildfire-char',
    label: 'Fresh Wildfire Char',
    shortLabel: 'Burned Char',
    reflectanceByWl: { 532: 4.5, 905: 5.8, 1064: 6.4, 1550: 7.2 },
    note: 'Carbonized charcoal scatters very little energy across all bands, forcing lower flight altitudes or higher pulse energy.',
  },
];

export const WavelengthLabPanel: React.FC<WavelengthLabPanelProps> = ({
  wavelengthNm,
  surfaceId,
  hazeLevel,
  onChangeWavelength,
  onChangeSurface,
  onChangeHaze,
}) => {
  const wlSpec = WAVELENGTHS.find((w) => w.nm === wavelengthNm) ?? WAVELENGTHS[2];
  const surface = SURFACES.find((s) => s.id === surfaceId) ?? SURFACES[0];

  const metrics = useMemo(() => {
    const reflPct = surface.reflectanceByWl[wavelengthNm];
    const powerBonusDb = wavelengthNm === 1550 ? 6.5 : wavelengthNm === 1064 ? 4.5 : wavelengthNm === 532 ? 1.5 : 0;
    const hazePenaltyDb = hazeLevel === 'mist' ? wlSpec.hazeLossDb : 0;
    const baseSnr = 10 * Math.log10(Math.max(0.5, reflPct)) + powerBonusDb - hazePenaltyDb + 4.2;
    const snrDb = Number(Math.max(1.2, baseSnr).toFixed(1));
    const dropoutRisk = snrDb < 10.5 || reflPct < 5;
    const waterPenetrationM =
      surfaceId === 'clear-water' ? wlSpec.waterTransmissionM : 0;

    return { reflPct, snrDb, dropoutRisk, waterPenetrationM };
  }, [wavelengthNm, surface, surfaceId, hazeLevel, wlSpec]);

  // SVG Spectral Response Curve
  const w = 270;
  const h = 98;
  const padL = 26;
  const padR = 10;
  const padT = 10;
  const padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const wlOrder: WavelengthNm[] = [532, 905, 1064, 1550];
  const toX = (nm: WavelengthNm) => padL + ((nm - 480) / (1620 - 480)) * plotW;
  const toY = (pct: number) => padT + plotH - (Math.min(100, pct) / 100) * plotH;

  const curvePts = wlOrder
    .map((nm) => `${toX(nm).toFixed(1)},${toY(surface.reflectanceByWl[nm]).toFixed(1)}`)
    .join(' ');
  const activeColor =
    wavelengthNm === 532
      ? '#10b981'
      : wavelengthNm === 905
        ? '#38bdf8'
        : wavelengthNm === 1064
          ? '#f59e0b'
          : '#f472b6';

  const warningText = surface.specularWarningByWl?.[wavelengthNm];

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch text-xs">
      {/* Left: Wavelength + Target Surface Selectors */}
      <div className="md:col-span-5 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-100">Laser Wavelength</span>
            <div className="flex items-center gap-1">
              {(['clear', 'mist'] as const).map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => onChangeHaze(hz)}
                  className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer transition-colors ${
                    hazeLevel === hz
                      ? 'bg-sky-500/20 border-sky-500/60 text-sky-300 font-medium'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {hz === 'clear' ? 'Clear Air' : 'Mist / Haze'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {WAVELENGTHS.map((wl) => {
              const active = wl.nm === wavelengthNm;
              return (
                <button
                  key={wl.nm}
                  type="button"
                  onClick={() => onChangeWavelength(wl.nm)}
                  className={`px-2 py-1 rounded border text-center font-mono-data transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {wl.nm} nm
                </button>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-400">
            <strong className="text-slate-200">{wlSpec.band}</strong> · {wlSpec.useCase}
          </div>
        </div>

        <div className="flex flex-col gap-1 pt-1.5 border-t border-slate-800/80">
          <span className="font-semibold text-slate-200">Target Surface Material</span>
          <div className="grid grid-cols-3 gap-1">
            {SURFACES.map((s) => {
              const active = s.id === surfaceId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChangeSurface(s.id)}
                  className={`px-2 py-1 text-[11px] rounded border transition-colors cursor-pointer truncate ${
                    active
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-semibold'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {s.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Center: Spectral Reflectance Curve SVG */}
      <div className="md:col-span-4 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between">
        <div className="flex items-center justify-between text-[11px] mb-1">
          <span className="font-medium text-slate-200">{surface.label} Reflectance</span>
          <span className="font-mono-data font-semibold" style={{ color: activeColor }}>
            {metrics.reflPct}% @ {wavelengthNm} nm
          </span>
        </div>

        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[86px] overflow-visible">
          <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="#334155" strokeWidth="1" />
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#334155" strokeWidth="1" />
          <line
            x1={padL}
            y1={toY(50)}
            x2={w - padR}
            y2={toY(50)}
            stroke="#1e293b"
            strokeDasharray="2 2"
            strokeWidth="1"
          />

          <polyline points={curvePts} fill="none" stroke="#94a3b8" strokeWidth="1.6" />

          {wlOrder.map((nm) => {
            const cx = toX(nm);
            const cy = toY(surface.reflectanceByWl[nm]);
            const isActive = nm === wavelengthNm;
            return (
              <g key={nm} onClick={() => onChangeWavelength(nm)} className="cursor-pointer">
                {isActive && (
                  <line
                    x1={cx}
                    y1={padT}
                    x2={cx}
                    y2={padT + plotH}
                    stroke={activeColor}
                    strokeDasharray="2 2"
                    strokeWidth="1.2"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isActive ? 4.5 : 3}
                  fill={isActive ? activeColor : '#475569'}
                  stroke="#0B1117"
                  strokeWidth="1"
                />
                <text
                  x={cx}
                  y={h - 4}
                  textAnchor="middle"
                  fill={isActive ? activeColor : '#64748b'}
                  fontSize="8"
                  fontFamily="IBM Plex Mono"
                >
                  {nm}
                </text>
              </g>
            );
          })}

          <text x={4} y={toY(90) + 3} fill="#64748b" fontSize="8" fontFamily="IBM Plex Mono">
            90%
          </text>
          <text x={4} y={toY(10) + 3} fill="#64748b" fontSize="8" fontFamily="IBM Plex Mono">
            10%
          </text>
        </svg>
      </div>

      {/* Right: Link SNR, Eye Safety, Water Penetration & Verdict */}
      <div className="md:col-span-3 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-1.5">
        <div className="grid grid-cols-2 gap-1.5 font-mono-data">
          <div>
            <div className="text-[11px] text-slate-400 font-sans">Return SNR</div>
            <div className={`text-sm font-bold ${metrics.dropoutRisk ? 'text-rose-400' : 'text-emerald-400'}`}>
              {metrics.snrDb} dB
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-sans">
              {surfaceId === 'clear-water' ? 'Water Depth' : 'Eye-Safe Pulse'}
            </div>
            <div className="text-xs font-semibold text-sky-400 flex items-center gap-1 mt-0.5">
              {surfaceId === 'clear-water' ? (
                <>
                  <Waves className="w-3.5 h-3.5 shrink-0" />
                  <span>{metrics.waterPenetrationM} m</span>
                </>
              ) : wlSpec.retinalSafe ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-emerald-300">100× Safe</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="text-amber-300">Retinal Limit</span>
                </>
              )}
            </div>
          </div>
        </div>

        <p className={`text-[11px] leading-snug ${warningText ? 'text-amber-300' : 'text-slate-300'}`}>
          {warningText ? (
            <span className="inline-flex items-start gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{warningText}</span>
            </span>
          ) : (
            surface.note
          )}
        </p>

        <div className="text-[10px] font-mono-data text-slate-400 pt-1 border-t border-slate-800/80">
          {wlSpec.eyeSafetyClass} · {wlSpec.maxPulseRel}
        </div>
      </div>
    </div>
  );
};
