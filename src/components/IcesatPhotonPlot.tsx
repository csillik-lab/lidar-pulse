import React, { useState } from 'react';
import { IcesatTrackProfile } from '../types/lidar';

interface IcesatPhotonPlotProps {
  track: IcesatTrackProfile;
}

export const IcesatPhotonPlot: React.FC<IcesatPhotonPlotProps> = ({ track }) => {
  const [filterNoise, setFilterNoise] = useState(false);

  const w = 260;
  const h = 92;
  const padL = 26;
  const padR = 10;
  const padT = 8;
  const padB = 18;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const minH = -3;
  const maxH = 36;
  const toX = (alongM: number) => padL + (alongM / 42) * plotW;
  const toY = (hm: number) =>
    padT + plotH - ((Math.max(minH, Math.min(maxH, hm)) - minH) / (maxH - minH)) * plotH;

  const visiblePhotons = filterNoise
    ? track.photons.filter((p) => p.category !== 'noise')
    : track.photons;

  return (
    <div className="bg-[#0B1117] border border-slate-800 rounded-md p-2">
      <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
        <span className="font-medium text-slate-200 truncate">
          {track.label} · 532 nm Photons
        </span>
        <button
          type="button"
          onClick={() => setFilterNoise((prev) => !prev)}
          className={`px-1.5 py-0.5 text-[10px] rounded border cursor-pointer transition-colors shrink-0 ${
            filterNoise
              ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
              : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
          }`}
        >
          {filterNoise ? 'ATL08 Denoised' : 'Raw + Solar Noise'}
        </button>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[78px] overflow-visible">
        <line x1={padL} y1={toY(0)} x2={w - padR} y2={toY(0)} stroke="#334155" strokeWidth="1" />
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#334155" strokeWidth="1" />

        {visiblePhotons.map((ph, idx) => {
          const col =
            ph.category === 'canopy'
              ? '#34d399'
              : ph.category === 'ground'
                ? '#f59e0b'
                : '#f472b6';
          return (
            <circle
              key={idx}
              cx={toX(ph.alongM)}
              cy={toY(ph.heightAboveGroundM)}
              r={ph.category === 'noise' ? 1.15 : 1.55}
              fill={col}
              fillOpacity={ph.category === 'noise' ? 0.55 : 0.9}
            />
          );
        })}

        <text x={padL} y={h - 4} fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
          0m Along-Track
        </text>
        <text x={w - padR - 22} y={h - 4} fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
          42m
        </text>
      </svg>
    </div>
  );
};
