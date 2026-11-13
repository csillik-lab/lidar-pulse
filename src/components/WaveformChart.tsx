import React from 'react';
import { PulseSimulationResult } from '../types/lidar';

interface WaveformChartProps {
  result: PulseSimulationResult;
}

export const WaveformChart: React.FC<WaveformChartProps> = ({ result }) => {
  const width = 280;
  const height = 104;
  const padL = 28;
  const padR = 10;
  const padT = 10;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxH = 34;
  const points = result.waveform
    .map((pt) => {
      const x = padL + (pt.heightM / maxH) * plotW;
      const y = padT + (1 - pt.energy) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const areaPoints = `${padL},${padT + plotH} ${points} ${padL + plotW},${padT + plotH}`;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="font-medium text-slate-200">
          {result.targetSurface === 'building'
            ? 'Hard-Surface Roof Echo'
            : 'Full-Waveform Echo Profile'}
        </span>
        <span className="font-mono-data text-slate-400">
          {result.returns.length} {result.returns.length === 1 ? 'return' : 'returns'}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[104px] bg-[#0B1117] border border-slate-800 rounded"
        role="img"
        aria-label="LiDAR return waveform intensity versus height above ground"
      >
        <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#1E293B" strokeWidth="1" />
        <line x1={padL} y1={padT + plotH * 0.5} x2={padL + plotW} y2={padT + plotH * 0.5} stroke="#1E293B" strokeDasharray="3 3" strokeWidth="1" />
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#1E293B" strokeWidth="1" />

        <polygon points={areaPoints} fill="rgba(56, 189, 248, 0.16)" />
        <polyline
          fill="none"
          stroke={result.targetSurface === 'building' ? '#F472B6' : '#38BDF8'}
          strokeWidth="2"
          strokeLinejoin="round"
          points={points}
        />

        {result.returns.map((ret) => {
          const relH =
            ret.label === 'Ground Surface'
              ? 0.4
              : Math.max(0.5, ret.elevationM - result.groundElevationM);
          const x = padL + Math.min(1, relH / maxH) * plotW;
          const y = padT + (1 - ret.intensity) * plotH;
          const fill =
            ret.label === 'Building Roof'
              ? '#F472B6'
              : ret.returnNumber === 1
                ? '#38BDF8'
                : ret.returnNumber === 2
                  ? '#10B981'
                  : '#F59E0B';
          return (
            <g key={ret.returnNumber}>
              <line x1={x} y1={padT + plotH} x2={x} y2={y} stroke={fill} strokeDasharray="2 2" strokeWidth="1" />
              <circle cx={x} cy={y} r="3.5" fill={fill} stroke="#0B1117" strokeWidth="1.2" />
              <text
                x={x}
                y={Math.max(padT + 8, y - 6)}
                textAnchor="middle"
                fill={fill}
                fontSize="8.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                R{ret.returnNumber}
              </text>
            </g>
          );
        })}

        <text x={padL} y={height - 6} fill="#94A3B8" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
          0m (Ground)
        </text>
        <text
          x={padL + plotW}
          y={height - 6}
          textAnchor="end"
          fill="#94A3B8"
          fontSize="8.5"
          fontFamily="IBM Plex Mono, monospace"
        >
          34m (Top)
        </text>
      </svg>
    </div>
  );
};
