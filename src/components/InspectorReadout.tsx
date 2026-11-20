import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Globe2, Share2 } from 'lucide-react';
import {
  AppMode,
  DatasetId,
  DisturbanceSummary,
  DisturbanceType,
  DroneMissionConfig,
  DynamicsYear,
  GediFootprintData,
  PipelineStage,
  ScanPlatform,
  SceneMetrics,
  SceneObjectRecord,
  SpaceborneSensor,
  TlsStationMode,
} from '../types/lidar';
import {
  DATASET_SPECS,
  DISTURBANCE_SPECS,
  PIPELINE_STAGES,
  PLATFORM_SPECS,
  getResearcherRank,
} from '../data/curriculum';

interface InspectorReadoutProps {
  dataset: DatasetId;
  mode: AppMode;
  platform: ScanPlatform;
  spaceborneSensor: SpaceborneSensor;
  pipelineStage: PipelineStage;
  year: DynamicsYear;
  metrics: SceneMetrics;
  selectedObject: SceneObjectRecord | null;
  onClearObject: () => void;
  selectedGedi: GediFootprintData | null;
  onClearGedi: () => void;
  tlsStationMode: TlsStationMode;
  tlsActiveCount: number;
  droneMission: DroneMissionConfig;
  disturbanceType: DisturbanceType;
  disturbanceSummary: DisturbanceSummary | null;
  recentBadgeUnlock: string | null;
  xp: number;
  tutorialOpen: boolean;
  showVoxels: boolean;
  onOpenHowItWorks: () => void;
  onOpenFieldCard: () => void;
  onOpenIssMap: () => void;
}

export const InspectorReadout: React.FC<InspectorReadoutProps> = ({
  dataset,
  mode,
  platform,
  spaceborneSensor,
  pipelineStage,
  year,
  metrics,
  selectedObject,
  onClearObject,
  selectedGedi,
  onClearGedi,
  tlsStationMode,
  tlsActiveCount,
  droneMission,
  disturbanceType,
  disturbanceSummary,
  recentBadgeUnlock,
  xp,
  tutorialOpen,
  showVoxels,
  onOpenHowItWorks,
  onOpenFieldCard,
  onOpenIssMap,
}) => {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const stageMeta = PIPELINE_STAGES.find((s) => s.id === pipelineStage);
  const platSpec = PLATFORM_SPECS[platform];
  const datasetSpec = DATASET_SPECS[dataset];
  const distSpec = DISTURBANCE_SPECS[disturbanceType];
  const rank = getResearcherRank(xp);

  const headerSubtitle =
    mode === 'overview'
      ? `${datasetSpec.shortName} · 0.27 ha`
      : mode === 'physics'
        ? `${datasetSpec.shortName} · Pulse Physics`
        : mode === 'platforms'
          ? `${datasetSpec.shortName} · ${platSpec.shortName}`
          : mode === 'disturbances'
            ? `Disturbance Lab · ${distSpec.shortLabel}`
            : `${stageMeta?.step}. ${stageMeta?.title}`;

  // On small/medium screens, yield top space cleanly when TutorialOverlay is open
  if (tutorialOpen) {
    return (
      <div className="pointer-events-none hidden lg:flex absolute top-3 left-3 z-20 flex-col gap-2 w-[352px]">
        <div className="pointer-events-auto bg-[#0F1722]/95 border border-slate-800 rounded-lg px-4 py-3 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-sky-400 truncate">
              {headerSubtitle}
            </span>
            <button
              type="button"
              onClick={onOpenHowItWorks}
              className="flex items-center gap-1 text-xs text-slate-300 hover:text-sky-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>How It Works</span>
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
            <span>Rank: <strong className="text-slate-200 font-medium">{rank.current}</strong></span>
            <span className="font-mono-data text-emerald-400">{xp} XP</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-x-4 text-xs">
            <div>
              <div className="text-slate-400">
                {mode === 'platforms' && platform === 'spaceborne'
                  ? spaceborneSensor === 'icesat2'
                    ? 'ATLAS Beams'
                    : 'GEDI Shots'
                  : 'Points'}
              </div>
              <div className="font-mono-data font-medium text-slate-100">
                {mode === 'platforms' && platform === 'spaceborne'
                  ? spaceborneSensor === 'icesat2'
                    ? '2 Tracks · 13m'
                    : `${metrics.gediShotCount} · 25m`
                  : metrics.pointCount.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-slate-400">
                {mode === 'platforms' && platform === 'spaceborne' ? 'Max RH98' : 'Max Height'}
              </div>
              <div className="font-mono-data font-medium text-slate-100">
                {metrics.maxCanopyHeightM} m
              </div>
            </div>
            <div>
              <div className="text-slate-400">
                {mode === 'platforms' && platform === 'spaceborne' ? 'Sensor Mode' : 'Ground Hits'}
              </div>
              <div className="font-mono-data font-medium text-slate-100">
                {mode === 'platforms' && platform === 'spaceborne'
                  ? spaceborneSensor === 'icesat2'
                    ? '532nm Photon'
                    : 'Waveform'
                  : `${metrics.groundReturnPct}%`}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 sm:right-auto sm:top-3 sm:left-3 z-20 flex flex-col gap-2 sm:w-[348px] md:w-[364px] max-w-[calc(100vw-20px)] max-h-[calc(100dvh-165px)]">
      <div className="pointer-events-auto bg-[#0F1722]/95 border border-slate-800 rounded-lg px-3 sm:px-4 py-2.5 sm:py-3 shadow-lg max-h-[38dvh] sm:max-h-[44dvh] lg:max-h-none overflow-y-auto subtle-scroll">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-sky-400 truncate">
            {headerSubtitle}
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenIssMap}
              className="flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
              title="Open clickable ISS / GEDI World Map"
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ISS Map</span>
            </button>
            <span className="hidden sm:inline text-slate-700">|</span>
            <button
              type="button"
              onClick={onOpenFieldCard}
              className="flex items-center gap-1 text-xs text-emerald-300 hover:text-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
              title="Generate 1200×630 shareable PNG mission card"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Field Card</span>
            </button>
            <span className="hidden sm:inline text-slate-700">|</span>
            <button
              type="button"
              onClick={onOpenHowItWorks}
              className="flex items-center gap-1 text-xs text-slate-300 hover:text-sky-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden min-[390px]:inline">How It Works</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileExpanded((prev) => !prev)}
              className="sm:hidden p-1 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Toggle telemetry details"
            >
              {mobileExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Researcher XP & Rank row */}
        <div className="mt-1 flex items-center justify-between text-[11px] sm:text-xs text-slate-400">
          <span>Rank: <strong className="text-slate-200 font-medium">{rank.current}</strong></span>
          <span className="font-mono-data text-emerald-400">{xp} XP</span>
        </div>

        <div className={`mt-2 pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-x-3 sm:gap-x-4 gap-y-1 text-xs ${mobileExpanded ? 'grid' : 'hidden sm:grid'}`}>
          {mode === 'disturbances' && disturbanceSummary ? (
            <>
              <div>
                <div className="text-slate-400">Live AGB</div>
                <div className="font-mono-data font-medium text-emerald-400">
                  {disturbanceSummary.liveAgbMgHa} Mg/ha
                </div>
              </div>
              <div>
                <div className="text-slate-400">Deadwood CWD</div>
                <div className="font-mono-data font-medium text-amber-400">
                  {disturbanceSummary.deadwoodAgbMgHa} Mg/ha
                </div>
              </div>
              <div>
                <div className="text-slate-400">Canopy Cover</div>
                <div className="font-mono-data font-medium text-sky-400">
                  {disturbanceSummary.canopyCoverPct}% · VCI {disturbanceSummary.verticalComplexityIndex}
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="text-slate-400">
                  {mode === 'platforms' && platform === 'spaceborne'
                    ? spaceborneSensor === 'icesat2'
                      ? 'ATLAS Beams'
                      : 'GEDI Shots'
                    : 'Points'}
                </div>
                <div className="font-mono-data font-medium text-slate-100">
                  {mode === 'platforms' && platform === 'spaceborne'
                    ? spaceborneSensor === 'icesat2'
                      ? '2 Tracks · 13m'
                      : `${metrics.gediShotCount} · 25m`
                    : metrics.pointCount.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-slate-400">
                  {mode === 'platforms' && platform === 'spaceborne' ? 'Max RH98' : 'Max Height'}
                </div>
                <div className="font-mono-data font-medium text-slate-100">
                  {metrics.maxCanopyHeightM} m
                </div>
              </div>
              <div>
                {mode === 'platforms' && platform === 'spaceborne' ? (
                  <>
                    <div className="text-slate-400">Sensor Mode</div>
                    <div
                      className={`font-mono-data font-medium ${
                        spaceborneSensor === 'icesat2' ? 'text-cyan-400' : 'text-amber-400'
                      }`}
                    >
                      {spaceborneSensor === 'icesat2' ? '532nm Photon' : 'Waveform'}
                    </div>
                  </>
                ) : mode === 'platforms' && platform === 'tls' ? (
                  <>
                    <div className="text-slate-400">
                      {tlsActiveCount > 1 ? `Completeness (${tlsActiveCount} Stns)` : 'Completeness'}
                    </div>
                    <div
                      className={`font-mono-data font-medium ${
                        metrics.stemCompletenessPct >= 90 ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {metrics.stemCompletenessPct}%
                    </div>
                  </>
                ) : mode === 'platforms' && platform === 'als' ? (
                  <>
                    <div className="text-slate-400">Mission Scan</div>
                    <div className="font-mono-data font-medium text-sky-400">
                      {Math.round(droneMission.progress * 100)}% · {droneMission.altitudeM}m
                    </div>
                  </>
                ) : mode === 'pipeline' && pipelineStage === 'ground' ? (
                  <>
                    <div className="text-slate-400">Filter Score</div>
                    <div
                      className={`font-mono-data font-medium ${
                        metrics.groundFilterScorePct >= 88 ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {metrics.groundFilterScorePct}%
                    </div>
                  </>
                ) : mode === 'pipeline' && pipelineStage === 'dynamics' ? (
                  <>
                    <div className="text-slate-400">
                      {dataset === 'urban' ? 'Buildings' : `Carbon (${year})`}
                    </div>
                    <div className="font-mono-data font-medium text-emerald-400">
                      {dataset === 'urban'
                        ? `${metrics.buildingCount} structures`
                        : `${metrics.carbonMgHa} Mg/ha`}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-slate-400">Ground Hits</div>
                    <div className="font-mono-data font-medium text-slate-100">
                      {metrics.groundReturnPct}%
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {showVoxels && (metrics.occupiedVoxels ?? 0) > 0 && !(mode === 'platforms' && platform === 'spaceborne') && (
          <div className={`mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono-data ${mobileExpanded ? 'flex' : 'hidden sm:flex'}`}>
            <span className="text-sky-300">
              Voxel Grid (2×2×2 m): <strong className="text-slate-100">{metrics.occupiedVoxels?.toLocaleString()}</strong> cells
            </span>
            <span className="text-emerald-400 font-semibold">
              {metrics.canopyVolumeM3?.toLocaleString()} m³
            </span>
          </div>
        )}

        {mode === 'platforms' && platform === 'tls' && tlsActiveCount < 3 && tlsStationMode !== 'all' && (
          <p className={`mt-2 pt-2 border-t border-slate-800/80 text-xs text-slate-300 leading-relaxed ${mobileExpanded ? 'block' : 'hidden sm:block'}`}>
            {tlsActiveCount === 1
              ? 'Single-station scan leaves dark shadow wedges behind trunks & walls. Run a 2×2 / 3×3 Grid Campaign or select All 3 Combined.'
              : `${tlsActiveCount} stations active — add more grid stations to close remaining occlusion shadows.`}
          </p>
        )}

        {mode === 'platforms' && platform === 'spaceborne' && (
          <p className={`mt-2 pt-2 border-t border-slate-800/80 text-xs text-slate-300 leading-relaxed ${mobileExpanded ? 'block' : 'hidden sm:block'}`}>
            {spaceborneSensor === 'icesat2'
              ? 'ICESat-2 ATLAS fires 532 nm green micro-pulses (~13 m track) recording individual canopy, ground, and solar-noise photons across ±88° polar orbits.'
              : '25 m diameter GEDI footprints record continuous 1064 nm vertical energy waveforms across ±51.6° ISS orbits. Toggle 3D Models to see underlying crowns.'}
          </p>
        )}

        {mode === 'disturbances' && disturbanceSummary && (
          <p className={`mt-2 pt-2 border-t border-slate-800/80 text-xs text-slate-300 leading-relaxed ${mobileExpanded ? 'block' : 'hidden sm:block'}`}>
            {disturbanceSummary.diagnosticNote}
          </p>
        )}

        {mode === 'pipeline' && stageMeta && (
          <p className={`mt-2 pt-2 border-t border-slate-800/80 text-xs text-slate-300 leading-relaxed ${mobileExpanded ? 'block' : 'hidden sm:block'}`}>
            {stageMeta.explanation}
          </p>
        )}
      </div>

      {/* Selected GEDI Footprint Inspector */}
      {mode === 'platforms' && platform === 'spaceborne' && spaceborneSensor === 'gedi' && selectedGedi && (
        <div className="pointer-events-auto bg-[#0F1722]/95 border border-amber-500/40 rounded-lg px-3.5 py-2.5 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-100">
              {selectedGedi.label} · {selectedGedi.dominantCover}
            </span>
            <button
              type="button"
              onClick={onClearGedi}
              className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Clear
            </button>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-slate-400">RH98 Canopy</div>
              <div className="font-mono-data text-sky-400">{selectedGedi.rh98M} m</div>
            </div>
            <div>
              <div className="text-slate-400">RH50 Median</div>
              <div className="font-mono-data text-emerald-400">{selectedGedi.rh50M} m</div>
            </div>
            <div>
              <div className="text-slate-400">RH25 Lower</div>
              <div className="font-mono-data text-amber-400">{selectedGedi.rh25M} m</div>
            </div>
          </div>
        </div>
      )}

      {/* Selected Tree or Building Inspector */}
      {selectedObject && !(mode === 'platforms' && platform === 'spaceborne') && (
        <div className="pointer-events-auto bg-[#0F1722]/95 border border-sky-500/40 rounded-lg px-3.5 py-2.5 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-100">
              {selectedObject.kind === 'building' ? 'Building' : 'Tree'} #{selectedObject.id} ·{' '}
              {selectedObject.label}
            </span>
            <button
              type="button"
              onClick={onClearObject}
              className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Clear
            </button>
          </div>
          {selectedObject.kind === 'tree' ? (
            <div className="mt-2 grid grid-cols-3 gap-3 text-xs">
              <div>
                <div className="text-slate-400">Height</div>
                <div className="font-mono-data text-slate-100">{selectedObject.heightM} m</div>
              </div>
              <div>
                <div className="text-slate-400">DBH</div>
                <div className="font-mono-data text-slate-100">{selectedObject.dbhCm} cm</div>
              </div>
              <div>
                <div className="text-slate-400">Biomass</div>
                <div className="font-mono-data text-emerald-400">{selectedObject.agbKg} kg</div>
              </div>
            </div>
          ) : (
            <div className="mt-2 grid grid-cols-3 gap-3 text-xs">
              <div>
                <div className="text-slate-400">Roof Height</div>
                <div className="font-mono-data text-slate-100">{selectedObject.heightM} m</div>
              </div>
              <div>
                <div className="text-slate-400">Roof Area</div>
                <div className="font-mono-data text-slate-100">{selectedObject.roofAreaM2} m²</div>
              </div>
              <div>
                <div className="text-slate-400">Volume</div>
                <div className="font-mono-data text-sky-400">{selectedObject.volumeM3} m³</div>
              </div>
            </div>
          )}
        </div>
      )}

      {recentBadgeUnlock && (
        <div
          role="status"
          className="pointer-events-auto bg-emerald-950/95 border border-emerald-500/50 rounded-lg px-3.5 py-2 text-xs text-emerald-100 shadow-lg"
        >
          <span className="font-semibold text-emerald-300">Badge Unlocked:</span>{' '}
          {recentBadgeUnlock}
        </div>
      )}
    </div>
  );
};
