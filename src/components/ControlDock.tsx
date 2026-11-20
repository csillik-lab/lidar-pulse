import React, { useEffect, useRef, useState } from 'react';
import {
  Boxes,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Satellite,
  Sprout,
  Trees,
  Wind,
} from 'lucide-react';
import {
  AppMode,
  CameraPreset,
  ColorMode,
  DatasetId,
  DisturbancePhase,
  DisturbanceSummary,
  DisturbanceType,
  DroneFlightPattern,
  DroneMissionConfig,
  DynamicsYear,
  GediFootprintData,
  IcesatTrackProfile,
  IssOrbitState,
  PhotonBudgetConfig,
  PhysicsSubTab,
  PipelineStage,
  PulseSimulationResult,
  ScanPlatform,
  SceneMetrics,
  SceneObjectRecord,
  SpaceborneSensor,
  TlsStationMode,
  TlsStemMeasurement,
} from '../types/lidar';
import {
  DATASET_SPECS,
  DISTURBANCE_PHASES,
  DISTURBANCE_SPECS,
  PIPELINE_STAGES,
  PLATFORM_SPECS,
} from '../data/curriculum';
import { ReflectanceSurfaceId, WavelengthNm } from '../data/diagnostics';
import {
  TLS_GRID_STATIONS,
  getActiveTlsStations,
} from '../three/forestGenerator';
import { WaveformChart } from './WaveformChart';
import { PhotonBudgetPanel } from './PhotonBudgetPanel';
import { WavelengthLabPanel } from './WavelengthLabPanel';
import { IcesatPhotonPlot } from './IcesatPhotonPlot';
import { AllometryCalibrationPanel } from './AllometryCalibrationPanel';
import { IssMiniLeafletMap, MapProbePoint } from './IssWorldMap';

type DockDensity = 'compact' | 'standard' | 'tall';

interface ControlDockProps {
  dataset: DatasetId;
  onChangeDataset: (d: DatasetId) => void;
  mode: AppMode;
  onSelectMode: (mode: AppMode) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;

  colorMode: ColorMode;
  onChangeColorMode: (c: ColorMode) => void;
  pointSize: number;
  onChangePointSize: (s: number) => void;
  showReferenceTrees: boolean;
  onToggleReferenceTrees: () => void;
  showVoxels: boolean;
  onToggleVoxels: () => void;
  onCameraPreset: (preset: CameraPreset) => void;

  // Module 1: Pulse Physics, Photon Budget & Wavelength Lab
  physicsSubTab: PhysicsSubTab;
  onChangePhysicsSubTab: (tab: PhysicsSubTab) => void;
  wavelengthNm: WavelengthNm;
  onChangeWavelength: (wl: WavelengthNm) => void;
  reflectanceSurface: ReflectanceSurfaceId;
  onChangeReflectanceSurface: (s: ReflectanceSurfaceId) => void;
  hazeLevel: 'clear' | 'mist';
  onChangeHazeLevel: (h: 'clear' | 'mist') => void;
  beamX: number;
  onChangeBeamX: (v: number) => void;
  beamZ: number;
  onChangeBeamZ: (v: number) => void;
  scanAngleDeg: number;
  onChangeScanAngle: (v: number) => void;
  beamFootprintM: number;
  onChangeFootprint: (v: number) => void;
  pulseResult: PulseSimulationResult | null;
  onFirePulse: () => void;
  onQuickAimPulse: (x: number, z: number) => void;
  photonBudget: PhotonBudgetConfig;
  photonBudgetBadgeUnlocked: boolean;
  onChangePhotonBudget: (patch: Partial<PhotonBudgetConfig>) => void;
  onRunPhotonBudgetChallenge: (passed: boolean, batteryWh: number) => void;

  // Module 2: Scan Platforms & Field Campaigns
  platform: ScanPlatform;
  onChangePlatform: (p: ScanPlatform) => void;
  spaceborneSensor: SpaceborneSensor;
  onChangeSpaceborneSensor: (s: SpaceborneSensor) => void;
  icesatTracks: IcesatTrackProfile[];
  selectedIcesatTrackId: 'A' | 'B';
  onSelectIcesatTrack: (id: 'A' | 'B') => void;
  tlsStationMode: TlsStationMode;
  onChangeTlsStationMode: (m: TlsStationMode) => void;
  tlsCustomIds: number[];
  onToggleTlsGridCell: (cellId: number) => void;
  tlsWalkPlaying: boolean;
  onToggleTlsWalk: () => void;
  onStepTlsWalk: () => void;
  tlsTrees: SceneObjectRecord[];
  tlsStemMeasurement: TlsStemMeasurement | null;
  tlsSliceHeightM: number;
  onChangeTlsSliceHeight: (h: number) => void;
  tlsSliceThicknessM: number;
  onChangeTlsSliceThickness: (t: number) => void;
  onSelectTlsTree: (treeId: number) => void;
  droneMission: DroneMissionConfig;
  onChangeDroneMission: (patch: Partial<DroneMissionConfig>) => void;
  gediFootprints: GediFootprintData[];
  selectedGedi: GediFootprintData | null;
  onSelectGedi: (fp: GediFootprintData) => void;
  issOrbit: IssOrbitState;
  selectedMapProbe: MapProbePoint | null;
  onSelectMapPoint: (lat: number, lon: number) => void;
  onClearMapProbe: () => void;
  onExpandIssMap: () => void;
  onSampleIssBiome: (biome: DatasetId) => void;

  // Module 3: Forest Pipeline
  pipelineStage: PipelineStage;
  onChangePipelineStage: (s: PipelineStage) => void;
  groundSlopeThreshold: number;
  onChangeGroundSlope: (v: number) => void;
  year: DynamicsYear;
  onChangeYear: (y: DynamicsYear) => void;
  metrics: SceneMetrics;
  selectedObject: SceneObjectRecord | null;
  onCalibrationInteracted: () => void;

  // Module 4: Disturbances Lab
  disturbanceType: DisturbanceType;
  onChangeDisturbanceType: (t: DisturbanceType) => void;
  disturbancePhase: DisturbancePhase;
  onChangeDisturbancePhase: (p: DisturbancePhase) => void;
  disturbanceSeverity: number;
  onChangeDisturbanceSeverity: (s: number) => void;
  disturbancePlaying: boolean;
  onToggleDisturbancePlay: () => void;
  disturbanceSummary: DisturbanceSummary | null;
}

const COLOR_OPTIONS: { id: ColorMode; label: string }[] = [
  { id: 'elevation', label: 'Elevation (Z)' },
  { id: 'return', label: 'Return #' },
  { id: 'classification', label: 'ASPRS Class' },
  { id: 'rgb', label: 'Intensity' },
];

const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'perspective', label: '3D Orbit' },
  { id: 'top', label: 'Top Nadir' },
  { id: 'side', label: 'Profile' },
  { id: 'station', label: 'Ground Eye' },
];

const DATASET_IDS: DatasetId[] = ['forest', 'urban', 'rainforest', 'alpine'];

const GediWaveformMiniPlot: React.FC<{ footprint: GediFootprintData }> = ({ footprint }) => {
  const w = 260;
  const h = 92;
  const padL = 26;
  const padR = 10;
  const padT = 8;
  const padB = 18;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxH = 34;

  const toX = (hm: number) => padL + (hm / maxH) * plotW;
  const toY = (e: number) => padT + plotH - e * plotH;

  const pts = footprint.waveform.map((p) => `${toX(p.heightM).toFixed(1)},${toY(p.energy).toFixed(1)}`);
  const areaPath = `M ${toX(0).toFixed(1)},${toY(0).toFixed(1)} L ${pts.join(' L ')} L ${toX(maxH).toFixed(1)},${toY(0).toFixed(1)} Z`;

  return (
    <div className="bg-[#0B1117] border border-slate-800 rounded-md p-2">
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="font-medium text-slate-200">{footprint.label} · 25 m Waveform</span>
        <span className="font-mono-data text-amber-400">{footprint.dominantCover}</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[78px] overflow-visible">
        <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="#334155" strokeWidth="1" />
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#334155" strokeWidth="1" />
        <path d={areaPath} fill="rgba(245, 158, 11, 0.22)" stroke="#f59e0b" strokeWidth="1.6" />

        {/* RH50 marker */}
        <line
          x1={toX(footprint.rh50M)}
          y1={padT}
          x2={toX(footprint.rh50M)}
          y2={padT + plotH}
          stroke="#10b981"
          strokeDasharray="2 2"
          strokeWidth="1.2"
        />
        <text x={toX(footprint.rh50M) + 2} y={padT + 9} fill="#34d399" fontSize="8" fontFamily="IBM Plex Mono">
          RH50
        </text>

        {/* RH98 marker */}
        <line
          x1={toX(footprint.rh98M)}
          y1={padT}
          x2={toX(footprint.rh98M)}
          y2={padT + plotH}
          stroke="#38bdf8"
          strokeDasharray="2 2"
          strokeWidth="1.2"
        />
        <text
          x={Math.min(toX(footprint.rh98M) + 2, w - 30)}
          y={padT + 18}
          fill="#38bdf8"
          fontSize="8"
          fontFamily="IBM Plex Mono"
        >
          RH98
        </text>

        <text x={padL} y={h - 4} fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
          0m (Ground)
        </text>
        <text x={w - padR - 22} y={h - 4} fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
          34m
        </text>
      </svg>
    </div>
  );
};

const IssLiveTrackPanel: React.FC<{
  orbit: IssOrbitState;
  activeDataset: DatasetId;
  probe: MapProbePoint | null;
  onSelectMapPoint: (lat: number, lon: number) => void;
  onClearProbe: () => void;
  onExpandMap: () => void;
  onSampleBiome: (biome: DatasetId) => void;
}> = ({ orbit, activeDataset, probe, onSelectMapPoint, onClearProbe, onExpandMap, onSampleBiome }) => {
  const targetBiome = probe ? probe.biome : orbit.overpassBiome;
  const targetLabel = probe ? probe.regionLabel : orbit.overpassRegionLabel;
  const displayLat = probe ? probe.lat : orbit.latitude;
  const displayLon = probe ? probe.lon : orbit.longitude;

  return (
    <div className="bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-slate-100">
          <Satellite className="w-3.5 h-3.5 text-amber-400" />
          <span>ISS / GEDI Live World Map</span>
        </div>
        <span className="font-mono-data text-[11px] text-slate-400">
          {orbit.altitudeKm} km · {orbit.velocityKmS} km/s
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <IssMiniLeafletMap
          orbit={orbit}
          probe={probe}
          onSelectProbe={onSelectMapPoint}
          onClickIssMarker={onExpandMap}
          onExpandMap={onExpandMap}
        />

        <div className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-1.5 font-mono-data text-[11px]">
            <span className={probe ? 'text-emerald-400' : 'text-sky-400'}>
              {displayLat >= 0 ? `${displayLat}°N` : `${Math.abs(displayLat)}°S`} ·{' '}
              {displayLon >= 0 ? `${displayLon}°E` : `${Math.abs(displayLon)}°W`}
            </span>
            {probe ? (
              <button
                type="button"
                onClick={onClearProbe}
                className="text-[10px] text-slate-400 hover:text-sky-300 font-sans underline cursor-pointer"
              >
                Live ISS
              </button>
            ) : (
              <span className="text-[10px] text-slate-400 font-sans">ISS Track</span>
            )}
          </div>
          <div className="text-[11px] text-slate-300 leading-snug truncate" title={targetLabel}>
            {targetLabel}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSampleBiome(targetBiome)}
              className="px-2.5 py-1 text-[11px] font-semibold bg-amber-500 text-slate-950 rounded hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              {activeDataset === targetBiome
                ? `Active: ${DATASET_SPECS[targetBiome].shortName}`
                : `Sample ${DATASET_SPECS[targetBiome].shortName}`}
            </button>
            <button
              type="button"
              onClick={onExpandMap}
              className="px-2 py-1 text-[11px] font-medium bg-slate-900 border border-slate-700 text-sky-300 rounded hover:border-sky-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              Full Map
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const TlsStemCalculatorPanel: React.FC<{
  measurement: TlsStemMeasurement;
  trees: SceneObjectRecord[];
  sliceHeightM: number;
  sliceThicknessM: number;
  onChangeSliceHeight: (h: number) => void;
  onChangeSliceThickness: (t: number) => void;
  onSelectTree: (treeId: number) => void;
}> = ({
  measurement,
  trees,
  sliceHeightM,
  sliceThicknessM,
  onChangeSliceHeight,
  onChangeSliceThickness,
  onSelectTree,
}) => {
  const size = 128;
  const half = size / 2;
  const maxSpanM = Math.max(0.42, (measurement.trueDbhCm / 200) * 1.9);
  const scale = (half - 14) / maxSpanM;
  const toPxX = (mx: number) => half + mx * scale;
  const toPxY = (mz: number) => half + mz * scale;

  const hasFit = measurement.pointCountInSlice >= 4 && measurement.estimatedDbhCm > 0;
  const fitCx = toPxX(measurement.fittedCenterX);
  const fitCy = toPxY(measurement.fittedCenterZ);
  const fitRpx = (measurement.estimatedDbhCm / 200) * scale;

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
      {/* Left: 2D Stem Cross-Section Slice + Least-Squares Fitted Circle */}
      <div className="md:col-span-4 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col min-[380px]:flex-row items-start min-[380px]:items-center gap-3">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="shrink-0 bg-[#080D12] border border-slate-800/80 rounded-md"
          role="img"
          aria-label="TLS horizontal stem slice cross-section with fitted DBH circle"
        >
          {/* Crosshair axes */}
          <line x1={half} y1={6} x2={half} y2={size - 6} stroke="#1e293b" strokeWidth="1" />
          <line x1={6} y1={half} x2={size - 6} y2={half} stroke="#1e293b" strokeWidth="1" />

          {/* Least-squares fitted circle */}
          {hasFit && (
            <>
              <circle
                cx={fitCx}
                cy={fitCy}
                r={fitRpx}
                fill="rgba(16, 185, 129, 0.10)"
                stroke="#34d399"
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
              {/* Diameter Caliper Line */}
              <line
                x1={fitCx - fitRpx}
                y1={fitCy}
                x2={fitCx + fitRpx}
                y2={fitCy}
                stroke="#38bdf8"
                strokeWidth="1.2"
              />
              <circle cx={fitCx} cy={fitCy} r="2" fill="#34d399" />
            </>
          )}

          {/* Actual TLS stem points inside the slice */}
          {measurement.slicePoints.map((pt, idx) => (
            <circle
              key={idx}
              cx={toPxX(pt.x)}
              cy={toPxY(pt.z)}
              r="1.35"
              fill="#f8fafc"
              fillOpacity="0.88"
            />
          ))}
        </svg>

        <div className="min-w-0 flex flex-col gap-1 text-xs">
          <div className="font-semibold text-slate-100 leading-tight">
            Stem Diameter Calculator
          </div>
          <div className="font-mono-data text-xl font-bold text-emerald-400 leading-tight">
            {hasFit ? `${measurement.estimatedDbhCm} cm` : 'Occluded'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono-data">
            {hasFit
              ? `Ref: ${measurement.trueDbhCm} cm (${measurement.errorCm >= 0 ? '+' : ''}${measurement.errorCm} cm)`
              : 'Need ≥4 stem pts'}
          </div>
          <div className="text-[11px] text-slate-400">
            Slice @ <span className="font-mono-data text-sky-400">{sliceHeightM.toFixed(1)} m</span> · {measurement.pointCountInSlice} pts
          </div>
        </div>
      </div>

      {/* Right: Calculator Controls + Fit Diagnostics */}
      <div className="md:col-span-8 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2">
            <span className="text-slate-400 shrink-0">Target Tree:</span>
            <select
              value={measurement.treeId}
              onChange={(e) => onSelectTree(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100 font-mono-data focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              {trees.map((t) => (
                <option key={t.id} value={t.id}>
                  #{t.id} · {t.label} (DBH {t.dbhCm} cm)
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeSliceHeight(1.3)}
              className={`px-2 py-0.5 text-[11px] rounded border transition-colors cursor-pointer ${
                Math.abs(sliceHeightM - 1.3) < 0.05
                  ? 'bg-sky-500/20 border-sky-500/60 text-sky-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              1.3m DBH
            </button>
            <span className="hidden sm:inline text-[11px] text-slate-400">
              Tap any tree in 3D
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Slice Height Above Ground</span>
              <span className="font-mono-data text-sky-400">{sliceHeightM.toFixed(1)} m</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={3.0}
              step={0.1}
              value={sliceHeightM}
              onChange={(e) => onChangeSliceHeight(Number(e.target.value))}
              className="lidar-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Slice Thickness (ΔZ)</span>
              <span className="font-mono-data text-sky-400">{sliceThicknessM.toFixed(2)} m</span>
            </div>
            <input
              type="range"
              min={0.10}
              max={0.40}
              step={0.05}
              value={sliceThicknessM}
              onChange={(e) => onChangeSliceThickness(Number(e.target.value))}
              className="lidar-slider w-full"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 border-t border-slate-800/80 font-mono-data text-[11px]">
          <div>
            <div className="text-slate-400 font-sans">Arc Coverage</div>
            <div className={measurement.angularCoverageDeg >= 240 ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
              {measurement.angularCoverageDeg}°
            </div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Fit RMSE</div>
            <div className="text-slate-200">{measurement.rmseMm} mm</div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Basal Area</div>
            <div className="text-sky-400">{measurement.basalAreaM2} m²</div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Est. AGB</div>
            <div className="text-emerald-400">{measurement.estimatedTreeAgbKg} kg</div>
          </div>
        </div>
      </div>
    </div>
  );
};

const TlsGridCampaignPanel: React.FC<{
  tlsStationMode: TlsStationMode;
  tlsCustomIds: number[];
  completenessPct: number;
  pointCount: number;
  walkPlaying: boolean;
  onChangeTlsStationMode: (m: TlsStationMode) => void;
  onToggleGridCell: (id: number) => void;
  onToggleWalk: () => void;
  onStepWalk: () => void;
}> = ({
  tlsStationMode,
  tlsCustomIds,
  completenessPct,
  pointCount,
  walkPlaying,
  onChangeTlsStationMode,
  onToggleGridCell,
  onToggleWalk,
  onStepWalk,
}) => {
  const activeStations = getActiveTlsStations(tlsStationMode, tlsCustomIds);
  const activeCount = activeStations.length;
  const mapCoord = (v: number) => 16 + ((v + 20) / 40) * 88;
  const pathPoints = activeStations.map((s) => `${mapCoord(s.x).toFixed(1)},${mapCoord(s.z).toFixed(1)}`).join(' ');

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
      {/* Interactive 3x3 Plot Grid Map */}
      <div className="md:col-span-5 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col min-[380px]:flex-row items-start min-[380px]:items-center gap-3">
        <div className="relative w-[120px] h-[120px] shrink-0 bg-[#080D12] border border-slate-800 rounded-md p-1">
          <svg viewBox="0 0 120 120" className="w-full h-full">
            <rect x="6" y="6" width="108" height="108" fill="none" stroke="#1e293b" strokeDasharray="3 2" />
            {activeStations.length > 1 && (
              <polyline
                points={pathPoints}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.6"
                strokeOpacity="0.75"
              />
            )}
            {TLS_GRID_STATIONS.map((cell) => {
              const cx = mapCoord(cell.x);
              const cz = mapCoord(cell.z);
              const activeIdx =
                tlsStationMode === 'grid-2x2' || tlsStationMode === 'grid-3x3' || tlsStationMode === 'custom'
                  ? activeStations.findIndex((s) => s.id === cell.id)
                  : -1;
              const isVisited = activeIdx >= 0;
              return (
                <g
                  key={cell.id}
                  onClick={() => onToggleGridCell(cell.id)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={cx}
                    cy={cz}
                    r={isVisited ? 9.5 : 7.5}
                    fill={isVisited ? '#10b981' : '#0f172a'}
                    stroke={isVisited ? '#34d399' : '#334155'}
                    strokeWidth="1.4"
                  />
                  <text
                    x={cx}
                    y={cz + 3.2}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono"
                    fontWeight="bold"
                    fill={isVisited ? '#022c22' : '#94a3b8'}
                  >
                    {isVisited ? activeIdx + 1 : `G${cell.id}`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="min-w-0 flex flex-col gap-1 text-xs">
          <div className="font-semibold text-slate-100">3×3 Plot Grid Survey</div>
          <div className="text-[11px] text-slate-400">
            Click grid stops <span className="font-mono-data text-sky-400">G1–G9</span> to build custom tripod paths, or run presets.
          </div>
          <div className="mt-0.5 flex flex-wrap gap-1.5 font-mono-data text-[11px]">
            <span className="text-emerald-400">{activeCount} stations</span>
            <span className="text-slate-600">·</span>
            <span className={completenessPct >= 90 ? 'text-emerald-400' : 'text-amber-400'}>
              {completenessPct}% trunks
            </span>
          </div>
        </div>
      </div>

      {/* Right: Field Campaign Controls & Walk Runner */}
      <div className="md:col-span-7 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'grid-2x2', label: '2×2 Perimeter' },
                { id: 'grid-3x3', label: '3×3 Full Grid' },
                { id: 'all', label: 'Triangle (3)' },
              ] as { id: TlsStationMode; label: string }[]
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeTlsStationMode(preset.id)}
                className={`px-2.5 py-1 rounded border transition-colors cursor-pointer whitespace-nowrap ${
                  tlsStationMode === preset.id
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-semibold'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleWalk}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500 text-slate-950 font-semibold hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              {walkPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{walkPlaying ? 'Pause Walk' : 'Walk 3×3 Grid'}</span>
            </button>
            <button
              type="button"
              onClick={onStepWalk}
              className="px-2.5 py-1 rounded bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              +1 Station
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-slate-800/80 font-mono-data text-[11px]">
          <div>
            <div className="text-slate-400 font-sans">Cloud Points</div>
            <div className="text-slate-100">{pointCount.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Field Time Est.</div>
            <div className="text-sky-400">{activeCount * 8} min</div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Occlusion Left</div>
            <div className={100 - completenessPct <= 10 ? 'text-emerald-400' : 'text-amber-400'}>
              {100 - completenessPct}%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const DroneMissionPanel: React.FC<{
  droneMission: DroneMissionConfig;
  pointCount: number;
  densityPtsM2: number;
  onChange: (patch: Partial<DroneMissionConfig>) => void;
}> = ({ droneMission, pointCount, densityPtsM2, onChange }) => {
  const { pattern, spacingM, altitudeM, progress, playing } = droneMission;
  const bound = 22;
  const lineCount = Math.max(2, Math.round((bound * 2) / spacingM) + 1);
  const coords: number[] = [];
  for (let i = 0; i < lineCount; i++) {
    coords.push(14 + (i / (lineCount - 1)) * 92);
  }
  const nsPts: string[] = [];
  coords.forEach((c, idx) => {
    const a = idx % 2 === 0 ? 14 : 106;
    const b = idx % 2 === 0 ? 106 : 14;
    nsPts.push(`${c.toFixed(1)},${a}`, `${c.toFixed(1)},${b}`);
  });
  const ewPts: string[] = [];
  coords.forEach((c, idx) => {
    const a = idx % 2 === 0 ? 14 : 106;
    const b = idx % 2 === 0 ? 106 : 14;
    ewPts.push(`${a},${c.toFixed(1)}`, `${b},${c.toFixed(1)}`);
  });
  const activePoly =
    pattern === 'ns' ? nsPts.join(' ') : pattern === 'ew' ? ewPts.join(' ') : [...nsPts, ...ewPts].join(' ');

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
      {/* Left: Mini 2D Flight Plan Map */}
      <div className="md:col-span-4 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col min-[380px]:flex-row items-start min-[380px]:items-center gap-3">
        <svg
          viewBox="0 0 120 120"
          className="w-[104px] h-[104px] shrink-0 bg-[#080D12] border border-slate-800 rounded-md"
          role="img"
          aria-label="Drone flight pattern preview"
        >
          <rect x="10" y="10" width="100" height="100" fill="none" stroke="#1e293b" strokeWidth="1" />
          <polyline points={activePoly} fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeOpacity="0.85" />
          <circle cx="14" cy="14" r="3" fill="#34d399" />
        </svg>
        <div className="min-w-0 flex flex-col gap-1 text-xs">
          <div className="font-semibold text-slate-100">UAV / ALS Mission</div>
          <div className="font-mono-data text-lg font-bold text-sky-400">
            {Math.round(progress * 100)}%
          </div>
          <div className="text-[11px] text-slate-400 font-mono-data">
            {densityPtsM2} pts/m² · {Math.round(pointCount * progress).toLocaleString()} pts
          </div>
        </div>
      </div>

      {/* Right: Pattern, Altitude, Spacing & Flight Execution */}
      <div className="md:col-span-8 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400">Pattern:</span>
            {(
              [
                { id: 'ns', label: 'N–S Lines' },
                { id: 'ew', label: 'E–W Lines' },
                { id: 'crosshatch', label: 'Crosshatch' },
              ] as { id: DroneFlightPattern; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ pattern: opt.id })}
                className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                  pattern === opt.id
                    ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChange({
                  playing: !playing,
                  progress: !playing && progress >= 0.99 ? 0.02 : progress,
                })
              }
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Pause' : progress >= 0.99 ? 'Replay Flight' : 'Fly Mission'}</span>
            </button>
            <button
              type="button"
              onClick={() => onChange({ playing: false, progress: 1 })}
              className="px-2 py-1 rounded bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              100% Cloud
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-400">Altitude:</span>
            {[
              { alt: 40, label: '40m UAV' },
              { alt: 120, label: '120m UAV' },
              { alt: 400, label: '400m Plane' },
            ].map((a) => (
              <button
                key={a.alt}
                type="button"
                onClick={() => onChange({ altitudeM: a.alt })}
                className={`px-2 py-0.5 rounded font-mono-data border cursor-pointer ${
                  altitudeM === a.alt
                    ? 'bg-slate-700 text-white border-sky-400/70'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-400">Spacing:</span>
            {[8, 14, 20].map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => onChange({ spacingM: sp })}
                className={`px-2 py-0.5 rounded font-mono-data border cursor-pointer ${
                  spacingM === sp
                    ? 'bg-slate-700 text-white border-sky-400/70'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                }`}
              >
                {sp}m
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2.5 pt-1 border-t border-slate-800/80">
          <span className="text-slate-400 whitespace-nowrap">Swath Progress</span>
          <input
            type="range"
            min={0.02}
            max={1}
            step={0.01}
            value={progress}
            onChange={(e) => onChange({ playing: false, progress: Number(e.target.value) })}
            className="lidar-slider flex-1"
          />
          <span className="font-mono-data text-sky-400 w-9 text-right">
            {Math.round(progress * 100)}%
          </span>
        </label>
      </div>
    </div>
  );
};

const DisturbanceProfileChart: React.FC<{ summary: DisturbanceSummary }> = ({ summary }) => {
  const w = 290;
  const h = 112;
  const padL = 24;
  const padR = 8;
  const padT = 10;
  const padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const accent = DISTURBANCE_SPECS[summary.type].accentHex;

  const toX = (hm: number) => padL + (hm / 30) * plotW;
  const toY = (pct: number) => padT + plotH - (pct / 100) * plotH;

  const preLine = summary.heightBins
    .map((b) => `${toX(b.heightM).toFixed(1)},${toY(b.prePct).toFixed(1)}`)
    .join(' ');

  const curPts = summary.heightBins.map(
    (b) => `${toX(b.heightM).toFixed(1)},${toY(b.currentPct).toFixed(1)}`,
  );
  const curArea = `M ${toX(0).toFixed(1)},${toY(0).toFixed(1)} L ${curPts.join(' L ')} L ${toX(30).toFixed(1)},${toY(0).toFixed(1)} Z`;

  return (
    <div className="bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-slate-200">Vertical Canopy Profile (0–30 m)</span>
        <div className="flex items-center gap-2 font-mono-data text-[10px]">
          <span className="text-slate-400">--- T0 Pre</span>
          <span style={{ color: accent }}>● Current</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[94px] overflow-visible">
        <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="#334155" strokeWidth="1" />
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#334155" strokeWidth="1" />
        <path d={curArea} fill={accent} fillOpacity="0.24" stroke={accent} strokeWidth="1.7" />
        <polyline
          points={preLine}
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1.3"
          strokeDasharray="3 2"
        />
        <text x={padL} y={h - 4} fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
          0m Soil
        </text>
        <text x={toX(15) - 10} y={h - 4} fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
          15m Mid
        </text>
        <text x={w - padR - 22} y={h - 4} fill="#94a3b8" fontSize="8" fontFamily="IBM Plex Mono">
          30m
        </text>
      </svg>
    </div>
  );
};

export const ControlDock: React.FC<ControlDockProps> = ({
  dataset,
  onChangeDataset,
  mode,
  onSelectMode,
  collapsed,
  onToggleCollapse,
  colorMode,
  onChangeColorMode,
  pointSize,
  onChangePointSize,
  showReferenceTrees,
  onToggleReferenceTrees,
  showVoxels,
  onToggleVoxels,
  onCameraPreset,
  physicsSubTab,
  onChangePhysicsSubTab,
  wavelengthNm,
  onChangeWavelength,
  reflectanceSurface,
  onChangeReflectanceSurface,
  hazeLevel,
  onChangeHazeLevel,
  beamX,
  onChangeBeamX,
  beamZ,
  onChangeBeamZ,
  scanAngleDeg,
  onChangeScanAngle,
  beamFootprintM,
  onChangeFootprint,
  pulseResult,
  onFirePulse,
  onQuickAimPulse,
  photonBudget,
  photonBudgetBadgeUnlocked,
  onChangePhotonBudget,
  onRunPhotonBudgetChallenge,
  platform,
  onChangePlatform,
  spaceborneSensor,
  onChangeSpaceborneSensor,
  icesatTracks,
  selectedIcesatTrackId,
  onSelectIcesatTrack,
  tlsStationMode,
  onChangeTlsStationMode,
  tlsCustomIds,
  onToggleTlsGridCell,
  tlsWalkPlaying,
  onToggleTlsWalk,
  onStepTlsWalk,
  tlsTrees,
  tlsStemMeasurement,
  tlsSliceHeightM,
  onChangeTlsSliceHeight,
  tlsSliceThicknessM,
  onChangeTlsSliceThickness,
  onSelectTlsTree,
  droneMission,
  onChangeDroneMission,
  gediFootprints,
  selectedGedi,
  onSelectGedi,
  issOrbit,
  selectedMapProbe,
  onSelectMapPoint,
  onClearMapProbe,
  onExpandIssMap,
  onSampleIssBiome,
  pipelineStage,
  onChangePipelineStage,
  groundSlopeThreshold,
  onChangeGroundSlope,
  year,
  onChangeYear,
  metrics,
  selectedObject,
  onCalibrationInteracted,
  disturbanceType,
  onChangeDisturbanceType,
  disturbancePhase,
  onChangeDisturbancePhase,
  disturbanceSeverity,
  onChangeDisturbanceSeverity,
  disturbancePlaying,
  onToggleDisturbancePlay,
  disturbanceSummary,
}) => {
  const [viewportTier, setViewportTier] = useState<'mobile' | 'tablet' | 'laptop'>(() => {
    if (typeof window === 'undefined') return 'laptop';
    if (window.innerWidth < 640) return 'mobile';
    if (window.innerWidth < 1024) return 'tablet';
    return 'laptop';
  });
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window === 'undefined' ? 840 : window.innerHeight,
  );
  const [tlsSubTab, setTlsSubTab] = useState<'campaign' | 'dbh'>('campaign');
  const [density, setDensity] = useState<DockDensity>(() => {
    if (typeof window === 'undefined') return 'standard';
    return window.innerWidth < 640 || window.innerHeight < 580 ? 'compact' : 'standard';
  });
  const [customMaxHeightPx, setCustomMaxHeightPx] = useState<number | null>(null);
  const dragStateRef = useRef<{ startY: number; startHeight: number } | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const updateViewport = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const nextTier = w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'laptop';
      const chromeReserve = w < 768 ? 168 : 132;
      const maxAllowed = Math.max(120, Math.min(Math.round(h * 0.68), h - chromeReserve));
      setViewportTier(nextTier);
      setViewportHeight(h);
      setCustomMaxHeightPx((prev) => {
        if (prev === null) return null;
        return Math.min(prev, maxAllowed);
      });
    };
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (collapsed) return;
    e.preventDefault();
    const currentH = bodyRef.current?.getBoundingClientRect().height ?? 220;
    dragStateRef.current = { startY: e.clientY, startHeight: currentH };

    const onMove = (ev: PointerEvent) => {
      if (!dragStateRef.current) return;
      const deltaY = dragStateRef.current.startY - ev.clientY;
      const minH = 96;
      const chromeReserve = window.innerWidth < 768 ? 168 : 132;
      const maxH = Math.max(
        120,
        Math.min(Math.round(window.innerHeight * 0.68), window.innerHeight - chromeReserve),
      );
      const nextH = Math.max(minH, Math.min(maxH, dragStateRef.current.startHeight + deltaY));
      setCustomMaxHeightPx(nextH);
    };

    const onUp = () => {
      dragStateRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  if (mode === 'badges') return null;

  const activePlatformSpec = PLATFORM_SPECS[platform];
  const activeDatasetSpec = DATASET_SPECS[dataset];
  const isSpaceborne = mode === 'platforms' && platform === 'spaceborne';
  const activeGedi = selectedGedi ?? gediFootprints[1] ?? gediFootprints[0] ?? null;
  const activeIcesatTrack =
    icesatTracks.find((t) => t.trackId === selectedIcesatTrackId) ?? icesatTracks[0] ?? null;

  const cycleDensity = () => {
    setCustomMaxHeightPx(null);
    setDensity((prev) =>
      prev === 'compact' ? 'standard' : prev === 'standard' ? 'tall' : 'compact',
    );
  };

  const isShortViewport = viewportHeight < 580;
  const safeMaxDockPx = Math.max(
    120,
    Math.min(
      Math.round(viewportHeight * 0.68),
      viewportHeight - (viewportTier === 'mobile' ? 168 : 132),
    ),
  );

  const presetMaxHeight =
    density === 'compact'
      ? viewportTier === 'mobile' || isShortViewport
        ? '26dvh'
        : '175px'
      : density === 'tall'
        ? '60dvh'
        : isShortViewport
          ? '34dvh'
          : viewportTier === 'mobile'
            ? '38dvh'
            : viewportTier === 'tablet'
              ? '44dvh'
              : '48dvh';

  const computedMaxHeight =
    customMaxHeightPx !== null
      ? `${Math.min(customMaxHeightPx, safeMaxDockPx)}px`
      : `min(${presetMaxHeight}, ${safeMaxDockPx}px)`;

  return (
    <div
      className="fixed sm:absolute bottom-0 inset-x-0 sm:inset-x-auto sm:bottom-3 sm:left-1/2 sm:-translate-x-1/2 z-20 sm:w-[min(820px,95vw)] lg:w-[min(1060px,94vw)] transition-transform duration-200 ease-out"
      style={{
        transform: collapsed ? 'translateY(calc(100% - 36px))' : 'translateY(0)',
      }}
    >
      {/* Top Adjuster & Collapse Handle */}
      <div className="flex items-center justify-center gap-2 mb-1 px-2">
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Drag to resize controls pane height"
          onPointerDown={handleResizePointerDown}
          title="Drag vertically to resize Controls pane"
          className={`flex items-center gap-2 px-3 py-1 text-xs font-medium text-slate-300 bg-[#0F1722] border border-slate-800 rounded-md shadow-md ${
            collapsed ? 'cursor-default' : 'cursor-ns-resize touch-none hover:border-slate-700'
          }`}
        >
          {!collapsed && <GripHorizontal className="w-3.5 h-3.5 text-slate-400" />}

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onToggleCollapse}
            className="flex items-center gap-1 hover:text-white cursor-pointer whitespace-nowrap"
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{collapsed ? 'Show Controls' : 'Hide'}</span>
          </button>

          {!collapsed && (
            <>
              <span className="text-slate-700">|</span>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={cycleDensity}
                className="flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer whitespace-nowrap"
                title="Cycle pane height (Compact / Standard / Tall)"
              >
                {density === 'tall' ? (
                  <Minimize2 className="w-3 h-3" />
                ) : (
                  <Maximize2 className="w-3 h-3" />
                )}
                <span className="capitalize">
                  {customMaxHeightPx !== null ? 'Custom' : density}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Scrollable, Device-Adaptive Dock Body */}
      <div
        ref={bodyRef}
        style={{ maxHeight: computedMaxHeight }}
        className="bg-[#0F1722]/96 border-t sm:border border-slate-800 rounded-t-xl sm:rounded-xl shadow-2xl p-2.5 sm:p-3.5 lg:p-4 overflow-y-auto subtle-scroll"
      >
        {/* Top Row inside Dock: Demo Dataset Selector */}
        <div className="pb-2 mb-2 sm:pb-2.5 sm:mb-2.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto subtle-scroll pb-0.5 max-w-full">
            <span className="text-slate-400 mr-0.5 shrink-0">Dataset:</span>
            {DATASET_IDS.filter((did) => mode !== 'disturbances' || did !== 'urban').map((did) => {
              const active = dataset === did;
              return (
                <button
                  key={did}
                  type="button"
                  onClick={() => onChangeDataset(did)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'bg-[#0B1117] text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  {DATASET_SPECS[did].shortName}
                </button>
              );
            })}
          </div>
          <span className="hidden lg:inline text-slate-400 truncate max-w-md">
            {activeDatasetSpec.challenges}
          </span>
        </div>

        {/* MODE: OVERVIEW */}
        {mode === 'overview' && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-4">
            <div className="max-w-xl">
              <h1 className="text-sm sm:text-base font-display font-semibold text-slate-100">
                {activeDatasetSpec.name} · lab.csillik.com
              </h1>
              <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                {activeDatasetSpec.subtitle}. {activeDatasetSpec.terrainNote}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelectMode('physics')}
                className="px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                1. Pulse Physics
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('platforms')}
                className="px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-medium bg-slate-800 text-slate-100 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                2. Campaigns &amp; Platforms
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('disturbances')}
                className="px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-medium bg-slate-800 text-slate-100 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                3. Disturbances Lab
              </button>
            </div>
          </div>
        )}

        {/* MODE: PULSE PHYSICS, PHOTON BUDGET & WAVELENGTH LAB */}
        {mode === 'physics' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-[#0B1117] border border-slate-800 rounded-md overflow-x-auto subtle-scroll max-w-full">
                <button
                  type="button"
                  onClick={() => onChangePhysicsSubTab('waveform')}
                  className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                    physicsSubTab === 'waveform'
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Waveform Lab
                </button>
                <button
                  type="button"
                  onClick={() => onChangePhysicsSubTab('budget')}
                  className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                    physicsSubTab === 'budget'
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Photon Budget Challenge
                </button>
                <button
                  type="button"
                  onClick={() => onChangePhysicsSubTab('wavelength')}
                  className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                    physicsSubTab === 'wavelength'
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Wavelength &amp; Reflectance
                </button>
              </div>
              <span className="text-[11px] text-slate-400">
                {physicsSubTab === 'waveform'
                  ? 'Explore Time-of-Flight echoes across canopy crowns and hard roofs'
                  : physicsSubTab === 'budget'
                    ? 'Optimize Altitude, PRF, Speed & FOV from first principles (≥95% coverage ≤ 185 Wh)'
                    : 'Compare 532, 905, 1064 & 1550 nm backscatter, eye safety, and water penetration'}
              </span>
            </div>

            {physicsSubTab === 'budget' ? (
              <PhotonBudgetPanel
                dataset={dataset}
                config={photonBudget}
                badgeUnlocked={photonBudgetBadgeUnlocked}
                onChangeConfig={onChangePhotonBudget}
                onRunChallenge={onRunPhotonBudgetChallenge}
              />
            ) : physicsSubTab === 'wavelength' ? (
              <WavelengthLabPanel
                wavelengthNm={wavelengthNm}
                surfaceId={reflectanceSurface}
                hazeLevel={hazeLevel}
                onChangeWavelength={onChangeWavelength}
                onChangeSurface={onChangeReflectanceSurface}
                onChangeHaze={onChangeHazeLevel}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          dataset === 'urban'
                            ? onQuickAimPulse(-12.5, -8.5)
                            : onQuickAimPulse(-2.5, -4.5)
                        }
                        className="px-2.5 py-1 text-[11px] text-slate-300 bg-[#0B1117] border border-slate-800 rounded hover:border-slate-600 cursor-pointer whitespace-nowrap"
                      >
                        {dataset === 'urban' ? 'Aim at Roof' : 'Aim at Crown'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAimPulse(0, 0)}
                        className="px-2.5 py-1 text-[11px] text-slate-300 bg-[#0B1117] border border-slate-800 rounded hover:border-slate-600 cursor-pointer whitespace-nowrap"
                      >
                        Aim at Gap
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={onFirePulse}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>Fire Pulse</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="flex flex-col gap-1">
                      <div className="flex justify-between text-slate-300">
                        <span>Aim X</span>
                        <span className="font-mono-data text-sky-400">{beamX.toFixed(1)} m</span>
                      </div>
                      <input
                        type="range"
                        min={-18}
                        max={18}
                        step={0.5}
                        value={beamX}
                        onChange={(e) => onChangeBeamX(Number(e.target.value))}
                        className="lidar-slider w-full"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <div className="flex justify-between text-slate-300">
                        <span>Aim Z</span>
                        <span className="font-mono-data text-sky-400">{beamZ.toFixed(1)} m</span>
                      </div>
                      <input
                        type="range"
                        min={-16}
                        max={16}
                        step={0.5}
                        value={beamZ}
                        onChange={(e) => onChangeBeamZ(Number(e.target.value))}
                        className="lidar-slider w-full"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <div className="flex justify-between text-slate-300">
                        <span>Scan Angle</span>
                        <span className="font-mono-data text-sky-400">{scanAngleDeg}°</span>
                      </div>
                      <input
                        type="range"
                        min={-18}
                        max={18}
                        step={1}
                        value={scanAngleDeg}
                        onChange={(e) => onChangeScanAngle(Number(e.target.value))}
                        className="lidar-slider w-full"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <div className="flex justify-between text-slate-300">
                        <span>Footprint Ø</span>
                        <span className="font-mono-data text-sky-400">{beamFootprintM.toFixed(1)} m</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={2.4}
                        step={0.2}
                        value={beamFootprintM}
                        onChange={(e) => onChangeFootprint(Number(e.target.value))}
                        className="lidar-slider w-full"
                      />
                    </label>
                  </div>
                </div>

                <div className="md:col-span-4">
                  {pulseResult && <WaveformChart result={pulseResult} />}
                </div>

                <div className="md:col-span-3 bg-[#0B1117] border border-slate-800 rounded-md p-2.5 text-xs flex flex-col gap-1">
                  <div className="font-medium text-slate-200">Time-of-Flight Echoes</div>
                  <div className="font-mono-data text-[11px] text-slate-400">
                    d = (c · Δt) / 2
                  </div>
                  <div className="flex flex-col gap-1 mt-0.5 max-h-[68px] overflow-y-auto subtle-scroll">
                    {pulseResult?.returns.map((ret) => (
                      <div key={ret.returnNumber} className="flex items-center justify-between font-mono-data text-[11px]">
                        <span
                          className={
                            ret.label === 'Building Roof'
                              ? 'text-pink-400'
                              : ret.returnNumber === 1
                                ? 'text-sky-400'
                                : ret.returnNumber === 2
                                  ? 'text-emerald-400'
                                  : 'text-amber-400'
                          }
                        >
                          R{ret.returnNumber} {ret.label.split(' ')[0]}
                        </span>
                        <span className="text-slate-300">
                          {ret.timeNs} ns · {ret.distanceM} m
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODE: SCAN PLATFORMS & FIELD CAMPAIGNS */}
        {mode === 'platforms' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#0B1117] border border-slate-800 rounded-lg overflow-x-auto subtle-scroll max-w-full">
                {(['tls', 'als', 'spaceborne'] as ScanPlatform[]).map((pid) => {
                  const active = platform === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onChangePlatform(pid)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {PLATFORM_SPECS[pid].shortName}
                    </button>
                  );
                })}
              </div>

              {platform === 'tls' && (
                <div className="flex flex-wrap items-center gap-2 overflow-x-auto subtle-scroll max-w-full">
                  <div className="flex items-center gap-1 p-0.5 bg-[#0B1117] border border-slate-800 rounded-md">
                    <button
                      type="button"
                      onClick={() => setTlsSubTab('campaign')}
                      className={`px-2 py-0.5 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                        tlsSubTab === 'campaign'
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Field Grid Campaign
                    </button>
                    <button
                      type="button"
                      onClick={() => setTlsSubTab('dbh')}
                      className={`px-2 py-0.5 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                        tlsSubTab === 'dbh'
                          ? 'bg-emerald-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Stem DBH Tool
                    </button>
                  </div>

                  <div className="flex items-center gap-1 p-0.5 bg-[#0B1117] border border-slate-800 rounded-md">
                    {(
                      [
                        { id: 'a', label: 'A' },
                        { id: 'b', label: 'B' },
                        { id: 'c', label: 'C' },
                        { id: 'all', label: 'All 3' },
                      ] as { id: TlsStationMode; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeTlsStationMode(opt.id)}
                        className={`px-2 py-0.5 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                          tlsStationMode === opt.id
                            ? opt.id === 'all'
                              ? 'bg-emerald-500 text-slate-950 font-semibold'
                              : 'bg-sky-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isSpaceborne && (
                <div className="flex flex-wrap items-center gap-2 overflow-x-auto max-w-full">
                  <div className="flex items-center gap-1 p-0.5 bg-[#0B1117] border border-slate-800 rounded-md">
                    <button
                      type="button"
                      onClick={() => onChangeSpaceborneSensor('gedi')}
                      className={`px-2.5 py-0.5 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                        spaceborneSensor === 'gedi'
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      GEDI (1064 nm)
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeSpaceborneSensor('icesat2')}
                      className={`px-2.5 py-0.5 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                        spaceborneSensor === 'icesat2'
                          ? 'bg-cyan-400 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      ICESat-2 (532 nm)
                    </button>
                  </div>

                  {spaceborneSensor === 'gedi' && gediFootprints.length > 0 && (
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-slate-400 shrink-0">Shots:</span>
                      {gediFootprints.map((fp) => {
                        const active = activeGedi?.id === fp.id;
                        return (
                          <button
                            key={fp.id}
                            type="button"
                            onClick={() => onSelectGedi(fp)}
                            className={`px-2 py-0.5 text-xs font-mono-data rounded border transition-colors cursor-pointer shrink-0 ${
                              active
                                ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                                : 'bg-[#0B1117] text-slate-300 border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            #{fp.id}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {spaceborneSensor === 'icesat2' && icesatTracks.length > 0 && (
                    <div className="flex items-center gap-1">
                      {icesatTracks.map((tr) => {
                        const active = activeIcesatTrack?.trackId === tr.trackId;
                        return (
                          <button
                            key={tr.trackId}
                            type="button"
                            onClick={() => onSelectIcesatTrack(tr.trackId)}
                            className={`px-2 py-0.5 text-xs font-mono-data rounded border transition-colors cursor-pointer shrink-0 ${
                              active
                                ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-semibold'
                                : 'bg-[#0B1117] text-slate-300 border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            {tr.trackId === 'A' ? 'Strong 1L' : 'Weak 1R'}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onExpandIssMap}
                    className="px-2.5 py-0.5 text-xs font-semibold rounded bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    ISS World Map
                  </button>
                </div>
              )}

              <div className="hidden xl:flex items-center gap-3 text-xs text-slate-300 font-mono-data">
                <span>
                  {isSpaceborne
                    ? spaceborneSensor === 'icesat2'
                      ? 'Orbit: 496 km (±88° Polar)'
                      : 'Orbit: 420 km (±51.6° ISS)'
                    : `Alt: ${activePlatformSpec.altitudeLabel}`}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>
                  {isSpaceborne
                    ? spaceborneSensor === 'icesat2'
                      ? 'Track: 13 m @ 0.7 m spacing'
                      : 'Beam: 25 m Full-Waveform'
                    : `Beam: ${activePlatformSpec.footprintLabel}`}
                </span>
              </div>
            </div>

            {isSpaceborne && spaceborneSensor === 'gedi' && activeGedi ? (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
                <div className="md:col-span-4 order-2 md:order-1">
                  <GediWaveformMiniPlot footprint={activeGedi} />
                </div>
                <div className="md:col-span-3 order-3 md:order-2 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-1.5 text-xs">
                  <div className="text-slate-200 font-medium leading-tight">
                    GEDI 25 m Waveform Metrics
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono-data">
                    <div>
                      <div className="text-[11px] text-slate-400 font-sans">RH98 Top</div>
                      <div className="text-sky-400 font-semibold">{activeGedi.rh98M} m</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 font-sans">RH50 Med</div>
                      <div className="text-emerald-400 font-semibold">{activeGedi.rh50M} m</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 font-sans">RH25 Low</div>
                      <div className="text-amber-400 font-semibold">{activeGedi.rh25M} m</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 font-sans">Wavelength</div>
                      <div className="text-slate-200">1064 nm</div>
                    </div>
                  </div>
                </div>
                <div className="md:col-span-5 order-1 md:order-3">
                  <IssLiveTrackPanel
                    orbit={issOrbit}
                    activeDataset={dataset}
                    probe={selectedMapProbe}
                    onSelectMapPoint={onSelectMapPoint}
                    onClearProbe={onClearMapProbe}
                    onExpandMap={onExpandIssMap}
                    onSampleBiome={onSampleIssBiome}
                  />
                </div>
              </div>
            ) : isSpaceborne && spaceborneSensor === 'icesat2' && activeIcesatTrack ? (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
                <div className="md:col-span-4 order-2 md:order-1">
                  <IcesatPhotonPlot track={activeIcesatTrack} />
                </div>
                <div className="md:col-span-3 order-3 md:order-2 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-1.5 text-xs">
                  <div className="text-slate-200 font-medium leading-tight">
                    ATLAS 532 nm Photon Cloud
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono-data">
                    <div>
                      <div className="text-[11px] text-slate-400 font-sans">Canopy Signal</div>
                      <div className="text-emerald-400 font-semibold">{activeIcesatTrack.signalCount} ph</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 font-sans">Ground Hits</div>
                      <div className="text-amber-400 font-semibold">{activeIcesatTrack.groundCount} ph</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 font-sans">Solar Noise</div>
                      <div className="text-pink-400 font-semibold">{activeIcesatTrack.noiseCount} ph</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 font-sans">P98 Height</div>
                      <div className="text-sky-400 font-semibold">{activeIcesatTrack.p98CanopyM} m</div>
                    </div>
                  </div>
                </div>
                <div className="md:col-span-5 order-1 md:order-3">
                  <IssLiveTrackPanel
                    orbit={issOrbit}
                    activeDataset={dataset}
                    probe={selectedMapProbe}
                    onSelectMapPoint={onSelectMapPoint}
                    onClearProbe={onClearMapProbe}
                    onExpandMap={onExpandIssMap}
                    onSampleBiome={onSampleIssBiome}
                  />
                </div>
              </div>
            ) : platform === 'tls' ? (
              tlsSubTab === 'campaign' ? (
                <TlsGridCampaignPanel
                  tlsStationMode={tlsStationMode}
                  tlsCustomIds={tlsCustomIds}
                  completenessPct={metrics.stemCompletenessPct}
                  pointCount={metrics.pointCount}
                  walkPlaying={tlsWalkPlaying}
                  onChangeTlsStationMode={onChangeTlsStationMode}
                  onToggleGridCell={onToggleTlsGridCell}
                  onToggleWalk={onToggleTlsWalk}
                  onStepWalk={onStepTlsWalk}
                />
              ) : tlsStemMeasurement ? (
                <TlsStemCalculatorPanel
                  measurement={tlsStemMeasurement}
                  trees={tlsTrees}
                  sliceHeightM={tlsSliceHeightM}
                  sliceThicknessM={tlsSliceThicknessM}
                  onChangeSliceHeight={onChangeTlsSliceHeight}
                  onChangeSliceThickness={onChangeTlsSliceThickness}
                  onSelectTree={onSelectTlsTree}
                />
              ) : null
            ) : (
              <DroneMissionPanel
                droneMission={droneMission}
                pointCount={metrics.pointCount}
                densityPtsM2={metrics.pointDensityPtsM2}
                onChange={onChangeDroneMission}
              />
            )}
          </div>
        )}

        {/* MODE: PIPELINE */}
        {mode === 'pipeline' && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto subtle-scroll pb-0.5">
              {PIPELINE_STAGES.map((st) => {
                const active = pipelineStage === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onChangePipelineStage(st.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                        : 'bg-[#0B1117] text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {st.step}. {st.title}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#0B1117] border border-slate-800 rounded-lg px-3 py-2 text-xs">
              {pipelineStage === 'raw' && (
                <span className="text-slate-300">
                  Raw Z elevation includes topography ({activeDatasetSpec.terrainNote}). Advance to <strong className="text-slate-100">02. Ground Filtering &amp; DTM</strong>.
                </span>
              )}

              {pipelineStage === 'ground' && (
                <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                  <label className="flex items-center gap-2.5 min-w-[220px]">
                    <span className="text-slate-200 whitespace-nowrap">Ground Slope</span>
                    <input
                      type="range"
                      min={0.15}
                      max={0.75}
                      step={0.05}
                      value={groundSlopeThreshold}
                      onChange={(e) => onChangeGroundSlope(Number(e.target.value))}
                      className="lidar-slider w-24 sm:w-32"
                    />
                    <span className="font-mono-data text-amber-400">{groundSlopeThreshold.toFixed(2)}</span>
                  </label>
                  <span className="text-slate-400">
                    Amber = Ground · Blue = Buildings · Green = Canopy · Accuracy:{' '}
                    <strong className="font-mono-data text-emerald-400">{metrics.groundFilterScorePct}%</strong>
                  </span>
                </div>
              )}

              {pipelineStage === 'chm' && (
                <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                  <span className="font-mono-data text-sky-400">
                    H_norm = Z_point − DTM(x, y)
                  </span>
                  <span className="text-slate-300">
                    Terrain slope flattened onto <span className="font-mono-data">0.0 m</span> datum · {dataset === 'urban' ? 'nDSM' : 'CHM'} relief active.
                  </span>
                </div>
              )}

              {pipelineStage === 'segmentation' && (
                <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                  <span className="text-slate-200">
                    Segmented <strong className="font-mono-data text-emerald-400">{metrics.segmentedObjectsCount}</strong> objects ({dataset === 'urban' ? `${metrics.buildingCount} buildings + trees` : 'trees'}) · Tap any 3D object.
                  </span>
                  <span className="font-mono-data text-slate-300">
                    Veg AGB: {metrics.agbMgHa} Mg/ha
                  </span>
                </div>
              )}

              {pipelineStage === 'dynamics' && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-300">Year:</span>
                    <div className="flex items-center gap-1 p-0.5 bg-slate-900 border border-slate-700 rounded-md">
                      {([2016, 2021, 2026] as DynamicsYear[]).map((yr) => (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => onChangeYear(yr)}
                          className={`px-2.5 py-0.5 text-xs font-mono-data rounded transition-colors cursor-pointer ${
                            year === yr
                              ? yr === 2021
                                ? 'bg-amber-500 text-slate-950 font-semibold'
                                : 'bg-emerald-500 text-slate-950 font-semibold'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {yr}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 font-mono-data">
                    <span className="text-slate-300">
                      Carbon: <strong className="text-emerald-400">{metrics.carbonMgHa} Mg C/ha</strong>
                    </span>
                    <span className="text-slate-400">{activeDatasetSpec.dynamicsNote}</span>
                  </div>
                </div>
              )}

              {pipelineStage === 'calibration' && (
                <div className="w-full">
                  <AllometryCalibrationPanel
                    dataset={dataset}
                    metrics={metrics}
                    selectedObject={selectedObject}
                    onCalibrationInteracted={onCalibrationInteracted}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODE: FOREST DISTURBANCES & RECOVERY */}
        {mode === 'disturbances' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#0B1117] border border-slate-800 rounded-lg overflow-x-auto subtle-scroll max-w-full">
                {(
                  [
                    { id: 'fire', Icon: Flame, label: 'Wildfire' },
                    { id: 'logging', Icon: Trees, label: 'Logging' },
                    { id: 'windthrow', Icon: Wind, label: 'Windthrow' },
                    { id: 'regrowth', Icon: Sprout, label: 'Regrowth' },
                  ] as { id: DisturbanceType; Icon: typeof Flame; label: string }[]
                ).map(({ id, Icon, label }) => {
                  const active = disturbanceType === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeDisturbanceType(id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-1 p-1 bg-[#0B1117] border border-slate-800 rounded-lg overflow-x-auto subtle-scroll max-w-full">
                  {DISTURBANCE_PHASES.map((p) => {
                    const active = disturbancePhase === p.phase;
                    return (
                      <button
                        key={p.phase}
                        type="button"
                        onClick={() => onChangeDisturbancePhase(p.phase)}
                        className={`px-2 py-0.5 text-xs font-mono-data rounded transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? p.phase === 1
                              ? 'bg-amber-500 text-slate-950 font-semibold'
                              : 'bg-emerald-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {p.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onToggleDisturbancePlay}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {disturbancePlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{disturbancePlaying ? 'Pause' : 'Play'}</span>
                </button>
              </div>
            </div>

            {disturbanceSummary && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
                <div className="md:col-span-5">
                  <DisturbanceProfileChart summary={disturbanceSummary} />
                </div>
                <div className="md:col-span-7 bg-[#0B1117] border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">
                      {DISTURBANCE_SPECS[disturbanceType].label}
                    </span>
                    <label className="flex items-center gap-2 text-[11px] text-slate-300">
                      <span>Severity</span>
                      <input
                        type="range"
                        min={35}
                        max={90}
                        step={5}
                        value={disturbanceSeverity}
                        onChange={(e) => onChangeDisturbanceSeverity(Number(e.target.value))}
                        className="lidar-slider w-24"
                      />
                      <span className="font-mono-data text-amber-400">{disturbanceSeverity}%</span>
                    </label>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    <strong className="text-slate-200">LiDAR Signature: </strong>
                    {DISTURBANCE_SPECS[disturbanceType].lidarSignature}
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 border-t border-slate-800/80 font-mono-data text-[11px]">
                    <div>
                      <div className="text-slate-400 font-sans">Live AGB</div>
                      <div className="text-emerald-400 font-semibold">
                        {disturbanceSummary.liveAgbMgHa} <span className="text-[10px] text-slate-500">/{disturbanceSummary.preLiveAgbMgHa}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 font-sans">Deadwood</div>
                      <div className="text-amber-400 font-semibold">
                        {disturbanceSummary.deadwoodAgbMgHa} Mg/ha
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 font-sans">Cover / VCI</div>
                      <div className="text-sky-400 font-semibold">
                        {disturbanceSummary.canopyCoverPct}% · {disturbanceSummary.verticalComplexityIndex}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 font-sans">Cohorts</div>
                      <div className="text-slate-200">
                        {disturbanceSummary.snagCount}S · {disturbanceSummary.downedLogCount}L · {disturbanceSummary.saplingCount}R
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Shared Utility Toolbar */}
        <div className="mt-2 pt-2 sm:mt-2.5 sm:pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1 overflow-x-auto subtle-scroll max-w-full pb-0.5">
            <span className="text-slate-400 mr-0.5 shrink-0">View:</span>
            {CAMERA_PRESETS.map((cp) => (
              <button
                key={cp.id}
                type="button"
                onClick={() => onCameraPreset(cp.id)}
                className="px-2 py-1 text-xs text-slate-300 bg-slate-900 border border-slate-800 rounded hover:border-slate-600 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {cp.label}
              </button>
            ))}
          </div>

          {mode !== 'pipeline' && mode !== 'disturbances' && !isSpaceborne && (
            <div className="flex items-center gap-1 overflow-x-auto subtle-scroll max-w-full pb-0.5">
              <span className="text-slate-400 mr-0.5 shrink-0">Color:</span>
              {COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeColorMode(opt.id)}
                  className={`px-2 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    colorMode === opt.id
                      ? 'bg-slate-700 text-white font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {isSpaceborne && (
            <span className={`text-[11px] ${spaceborneSensor === 'icesat2' ? 'text-cyan-300/90' : 'text-amber-300/90'}`}>
              {spaceborneSensor === 'icesat2'
                ? 'Tap Beam 1L or 1R curtain in 3D to compare Strong vs. Weak photon tracks'
                : 'Tap any 25 m waveform cylinder in 3D to inspect RH98 / RH50'}
            </span>
          )}

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {!isSpaceborne && (
              <label className="flex items-center gap-1.5 text-slate-400">
                <span>Point Ø</span>
                <input
                  type="range"
                  min={0.10}
                  max={0.42}
                  step={0.02}
                  value={pointSize}
                  onChange={(e) => onChangePointSize(Number(e.target.value))}
                  className="lidar-slider w-16"
                />
              </label>
            )}

            {!isSpaceborne && (
              <button
                type="button"
                onClick={onToggleVoxels}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded border transition-colors cursor-pointer whitespace-nowrap ${
                  showVoxels
                    ? 'bg-sky-950/80 border-sky-500/70 text-sky-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
                title="Toggle Tesla FSD-style 2m x 2m x 2m 3D Voxel Occupancy grid"
                aria-pressed={showVoxels}
              >
                <Boxes className="w-3.5 h-3.5" />
                <span>Voxels</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleReferenceTrees}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded border transition-colors cursor-pointer whitespace-nowrap ${
                showReferenceTrees
                  ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
              title="Toggle 3D reference geometry overlay"
              aria-pressed={showReferenceTrees}
            >
              {showReferenceTrees ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>3D Models</span>
            </button>

            <button
              type="button"
              onClick={() => onCameraPreset('perspective')}
              className="p-1.5 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded transition-colors cursor-pointer"
              title="Reset camera"
              aria-label="Reset camera"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
