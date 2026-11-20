import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppMode,
  BadgeId,
  CameraPreset,
  ColorMode,
  DatasetId,
  DisturbancePhase,
  DisturbanceSummary,
  DisturbanceType,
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
} from './types/lidar';
import { BADGES, TUTORIAL_STEPS } from './data/curriculum';
import { DiagnosticCaseStudy, ReflectanceSurfaceId, WavelengthNm } from './data/diagnostics';
import {
  TLS_GRID_3X3_WALK_ORDER,
  getActiveTlsStations,
  simulateLaserPulse,
} from './three/forestGenerator';
import { LidarSceneManager } from './three/LidarSceneManager';
import {
  classifyOverpassBiome,
  computeKeplerianIssOrbit,
  computeTrackThroughLatLon,
  propagateIssFromPosition,
} from './utils/orbitalAndBudget';
import { TopBar } from './components/TopBar';
import { InspectorReadout } from './components/InspectorReadout';
import { ControlDock } from './components/ControlDock';
import { TutorialOverlay } from './components/TutorialOverlay';
import { BadgeVaultModal } from './components/BadgeVaultModal';
import { HowItWorksDrawer } from './components/HowItWorksDrawer';
import { GlossaryDrawer } from './components/GlossaryDrawer';
import { ConfettiCelebration } from './components/ConfettiCelebration';
import { FieldReportModal } from './components/FieldReportModal';
import { IssWorldMapModal, MapProbePoint } from './components/IssWorldMap';
import { GlossaryTerm } from './data/glossary';

const STORAGE_KEY = 'csillik_lidar_lab_progress_v2';

interface SavedProgress {
  badges: Record<BadgeId, boolean>;
  tutorialActions: Record<string, boolean>;
  reviewedTerms?: Record<string, boolean>;
  solvedDiagnostics?: Record<string, boolean>;
}

const DEFAULT_BADGES: Record<BadgeId, boolean> = {
  'lab-initiate': false,
  'photon-hunter': false,
  'roof-echo': false,
  'tls-surveyor': false,
  'multiscale-analyst': false,
  'terrain-calibrator': false,
  'canopy-architect': false,
  'carbon-tracker': false,
  'campaign-commander': false,
  'disturbance-ecologist': false,
  'photon-economist': false,
  'orbital-calibrator': false,
  'survey-diagnostician': false,
  scholar: false,
};

const DEFAULT_METRICS: SceneMetrics = {
  pointCount: 0,
  pointDensityPtsM2: 0,
  meanCanopyHeightM: 0,
  maxCanopyHeightM: 0,
  groundReturnPct: 0,
  stemCompletenessPct: 0,
  segmentedObjectsCount: 0,
  agbMgHa: 0,
  carbonMgHa: 0,
  buildingCount: 0,
  groundFilterScorePct: 100,
  gediShotCount: 0,
};

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { badges: { ...DEFAULT_BADGES }, tutorialActions: {}, reviewedTerms: {}, solvedDiagnostics: {} };
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      badges: { ...DEFAULT_BADGES, ...(parsed.badges ?? {}) },
      tutorialActions: { ...(parsed.tutorialActions ?? {}) },
      reviewedTerms: { ...(parsed.reviewedTerms ?? {}) },
      solvedDiagnostics: { ...(parsed.solvedDiagnostics ?? {}) },
    };
  } catch {
    return { badges: { ...DEFAULT_BADGES }, tutorialActions: {}, reviewedTerms: {}, solvedDiagnostics: {} };
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneManagerRef = useRef<LidarSceneManager | null>(null);

  const [initialProgress] = useState<SavedProgress>(() => loadProgress());

  // Primary workspace & dataset state
  const [dataset, setDataset] = useState<DatasetId>('forest');
  const [mode, setMode] = useState<AppMode>('overview');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialStepIndex, setTutorialStepIndex] = useState(0);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  // 3D visualization controls
  const [colorMode, setColorMode] = useState<ColorMode>('elevation');
  const [pointSize, setPointSize] = useState(0.21);
  const [showReferenceTrees, setShowReferenceTrees] = useState(true);
  const [showVoxels, setShowVoxels] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Module 1: Pulse Physics, Photon Budget & Wavelength Lab
  const [physicsSubTab, setPhysicsSubTab] = useState<PhysicsSubTab>('waveform');
  const [wavelengthNm, setWavelengthNm] = useState<WavelengthNm>(1064);
  const [reflectanceSurface, setReflectanceSurface] = useState<ReflectanceSurfaceId>('broadleaf');
  const [hazeLevel, setHazeLevel] = useState<'clear' | 'mist'>('clear');
  const [beamX, setBeamX] = useState(-2.5);
  const [beamZ, setBeamZ] = useState(-4.5);
  const [scanAngleDeg, setScanAngleDeg] = useState(4);
  const [beamFootprintM, setBeamFootprintM] = useState(0.8);
  const [pulseResult, setPulseResult] = useState<PulseSimulationResult>(() =>
    simulateLaserPulse('forest', -2.5, -4.5, 4, 0.8, 2016),
  );
  const [photonBudget, setPhotonBudget] = useState<PhotonBudgetConfig>({
    altitudeM: 90,
    prfKhz: 220,
    speedMs: 8,
    fovHalfDeg: 18,
  });

  // Module 2: Scan Platforms & Field Campaigns
  const [platform, setPlatform] = useState<ScanPlatform>('als');
  const [spaceborneSensor, setSpaceborneSensor] = useState<SpaceborneSensor>('gedi');
  const [icesatTracks, setIcesatTracks] = useState<IcesatTrackProfile[]>([]);
  const [selectedIcesatTrackId, setSelectedIcesatTrackId] = useState<'A' | 'B'>('A');
  const [tlsStationMode, setTlsStationMode] = useState<TlsStationMode>('a');
  const [tlsCustomIds, setTlsCustomIds] = useState<number[]>([1]);
  const [tlsWalkPlaying, setTlsWalkPlaying] = useState(false);
  const [tlsSliceTreeId, setTlsSliceTreeId] = useState<number | null>(null);
  const [tlsSliceHeightM, setTlsSliceHeightM] = useState(1.3);
  const [tlsSliceThicknessM, setTlsSliceThicknessM] = useState(0.2);
  const [tlsTrees, setTlsTrees] = useState<SceneObjectRecord[]>([]);
  const [tlsStemMeasurement, setTlsStemMeasurement] = useState<TlsStemMeasurement | null>(null);
  const [droneMission, setDroneMission] = useState<DroneMissionConfig>({
    pattern: 'ns',
    spacingM: 14,
    altitudeM: 120,
    progress: 1,
    playing: false,
  });
  const [gediFootprints, setGediFootprints] = useState<GediFootprintData[]>([]);
  const [selectedGedi, setSelectedGedi] = useState<GediFootprintData | null>(null);

  // Module 3: Processing Pipeline
  const [pipelineStage, setPipelineStage] = useState<PipelineStage>('raw');
  const [groundSlopeThreshold, setGroundSlopeThreshold] = useState(0.45);
  const [year, setYear] = useState<DynamicsYear>(2016);
  const [selectedObject, setSelectedObject] = useState<SceneObjectRecord | null>(null);

  // Module 4: Forest Disturbances & Recovery Lab
  const [disturbanceType, setDisturbanceType] = useState<DisturbanceType>('fire');
  const [disturbancePhase, setDisturbancePhase] = useState<DisturbancePhase>(1);
  const [disturbanceSeverity, setDisturbanceSeverity] = useState(70);
  const [disturbancePlaying, setDisturbancePlaying] = useState(false);
  const [disturbanceSummary, setDisturbanceSummary] = useState<DisturbanceSummary | null>(null);

  // Live metrics & Gamification tracking
  const [metrics, setMetrics] = useState<SceneMetrics>(DEFAULT_METRICS);
  const [unlockedBadges, setUnlockedBadges] = useState<Record<BadgeId, boolean>>(
    initialProgress.badges,
  );
  const [completedActions, setCompletedActions] = useState<Record<string, boolean>>(
    initialProgress.tutorialActions,
  );
  const [reviewedTerms, setReviewedTerms] = useState<Record<string, boolean>>(
    initialProgress.reviewedTerms ?? {},
  );
  const [solvedDiagnostics, setSolvedDiagnostics] = useState<Record<string, boolean>>(
    initialProgress.solvedDiagnostics ?? {},
  );
  const [recentBadgeUnlock, setRecentBadgeUnlock] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [fieldCardOpen, setFieldCardOpen] = useState(false);
  const [issMapModalOpen, setIssMapModalOpen] = useState(false);
  const [selectedMapProbe, setSelectedMapProbe] = useState<MapProbePoint | null>(null);
  const [issOrbit, setIssOrbit] = useState<IssOrbitState>(() =>
    computeKeplerianIssOrbit(Date.now()),
  );
  const issAscendingRef = useRef<boolean>(true);

  // Sub-milestones for multi-step badges
  const visitedPlatformsRef = useRef<Set<ScanPlatform>>(new Set(['als']));
  const visitedSpaceborneSensorsRef = useRef<Set<SpaceborneSensor>>(new Set());
  const visitedCalibrationRef = useRef<boolean>(false);
  const usedColorModesRef = useRef<Set<ColorMode>>(new Set(['elevation']));
  const visitedPipelineStagesRef = useRef<Set<PipelineStage>>(new Set(['raw']));
  const visitedYearsRef = useRef<Set<DynamicsYear>>(new Set([2016]));
  const visitedDisturbancesRef = useRef<Set<DisturbanceType>>(new Set(['fire']));
  const visitedDistPhasesRef = useRef<Set<DisturbancePhase>>(new Set([1]));
  const droneProgressRef = useRef(droneMission.progress);
  droneProgressRef.current = droneMission.progress;
  const badgeTimerRef = useRef<number | null>(null);
  const prevEarnedCountRef = useRef<number>(
    BADGES.filter((b) => initialProgress.badges[b.id]).length,
  );

  const totalXp = useMemo(
    () =>
      BADGES.reduce((sum, b) => (unlockedBadges[b.id] ? sum + b.xp : sum), 0),
    [unlockedBadges],
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          badges: unlockedBadges,
          tutorialActions: completedActions,
          reviewedTerms,
          solvedDiagnostics,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [unlockedBadges, completedActions, reviewedTerms, solvedDiagnostics]);

  const awardBadge = useCallback((badgeId: BadgeId) => {
    setUnlockedBadges((prev) => {
      if (prev[badgeId]) return prev;
      const badgeDef = BADGES.find((b) => b.id === badgeId);
      if (badgeDef) {
        setRecentBadgeUnlock(`${badgeDef.title} (+${badgeDef.xp} XP)`);
        if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
        badgeTimerRef.current = window.setTimeout(() => {
          setRecentBadgeUnlock(null);
        }, 4200);
      }
      return { ...prev, [badgeId]: true };
    });
  }, []);

  const markTutorialAction = useCallback((key: string) => {
    setCompletedActions((prev) => {
      if (prev[key]) return prev;
      return { ...prev, [key]: true };
    });
  }, []);

  useEffect(() => {
    const allDone = TUTORIAL_STEPS.every((st) => completedActions[st.completionKey]);
    if (allDone) {
      awardBadge('lab-initiate');
    }
  }, [completedActions, awardBadge]);

  // Mount Three.js scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const manager = new LidarSceneManager(mount, {
      onMetricsUpdate: (nextMetrics) => setMetrics(nextMetrics),
      onUserOrbit: () => markTutorialAction('orbited'),
      onObjectSelect: (obj) => {
        setSelectedObject(obj);
        if (obj) {
          markTutorialAction('clickedObject');
          if (obj.kind === 'tree' && obj.status2021 !== 'windthrow') {
            setTlsSliceTreeId(obj.id);
          }
        }
      },
      onGediSelect: (fp) => setSelectedGedi(fp),
      onIcesatTracksUpdate: (tracks) => {
        setIcesatTracks((prev) => {
          if (tracks.length === 0 && prev.length === 0) return prev;
          if (
            tracks.length === prev.length &&
            tracks.every(
              (t, i) =>
                t.trackId === prev[i]?.trackId &&
                t.signalCount === prev[i]?.signalCount &&
                t.p98CanopyM === prev[i]?.p98CanopyM,
            )
          ) {
            return prev;
          }
          return tracks;
        });
      },
      onIcesatTrackSelect: (trackId) => setSelectedIcesatTrackId(trackId),
      onGediFootprintsUpdate: (fps) => {
        setGediFootprints((prev) => {
          if (fps.length === 0 && prev.length === 0) return prev;
          if (
            fps.length === prev.length &&
            fps.every(
              (f, i) =>
                f.id === prev[i]?.id &&
                f.rh98M === prev[i]?.rh98M &&
                f.groundY === prev[i]?.groundY,
            )
          ) {
            return prev;
          }
          return fps;
        });
        setSelectedGedi((prev) => {
          if (fps.length === 0) return prev === null ? prev : null;
          const next =
            (prev ? fps.find((f) => f.id === prev.id) : null) ?? fps[1] ?? fps[0];
          if (
            prev &&
            prev.id === next.id &&
            prev.rh98M === next.rh98M &&
            prev.groundY === next.groundY
          ) {
            return prev;
          }
          return next;
        });
      },
      onTlsStemUpdate: (measurement, availableTrees) => {
        setTlsStemMeasurement((prev) => {
          if (measurement === null) return prev === null ? prev : null;
          if (
            prev &&
            prev.treeId === measurement.treeId &&
            prev.sliceHeightM === measurement.sliceHeightM &&
            prev.sliceThicknessM === measurement.sliceThicknessM &&
            prev.pointCountInSlice === measurement.pointCountInSlice &&
            prev.estimatedDbhCm === measurement.estimatedDbhCm
          ) {
            return prev;
          }
          return measurement;
        });
        setTlsTrees((prev) => {
          if (availableTrees.length === 0) return prev.length === 0 ? prev : [];
          if (
            prev.length === availableTrees.length &&
            prev.every(
              (t, i) =>
                t.id === availableTrees[i].id && t.heightM === availableTrees[i].heightM,
            )
          ) {
            return prev;
          }
          return availableTrees;
        });
      },
      onDisturbanceUpdate: (summary) => setDisturbanceSummary(summary),
      onWebGLContextError: (msg) => setWebglError(msg),
    });

    sceneManagerRef.current = manager;

    return () => {
      manager.dispose();
      sceneManagerRef.current = null;
      if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
    };
  }, [markTutorialAction]);

  const selectedObjectId = selectedObject?.id ?? null;
  const selectedGediId = selectedGedi?.id ?? null;

  // Sync structural React state to Three.js scene (excludes 60fps droneProgress so flight never rebuilds meshes)
  useEffect(() => {
    const manager = sceneManagerRef.current;
    if (!manager) return;

    manager.updateScene({
      dataset,
      mode,
      platform,
      spaceborneSensor,
      selectedIcesatTrackId,
      colorMode,
      pipelineStage,
      year,
      tlsStationMode,
      tlsCustomIds,
      tlsSliceTreeId,
      tlsSliceHeightM,
      tlsSliceThicknessM,
      droneMission: {
        ...droneMission,
        progress: droneProgressRef.current,
      },
      disturbanceType,
      disturbancePhase,
      disturbanceSeverity,
      pointSize,
      showReferenceTrees,
      showVoxels,
      groundSlopeThreshold,
      pulseResult,
      selectedObjectId,
      selectedGediId,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    dataset,
    mode,
    platform,
    spaceborneSensor,
    selectedIcesatTrackId,
    colorMode,
    pipelineStage,
    year,
    tlsStationMode,
    tlsCustomIds,
    tlsSliceTreeId,
    tlsSliceHeightM,
    tlsSliceThicknessM,
    droneMission.pattern,
    droneMission.spacingM,
    droneMission.altitudeM,
    disturbanceType,
    disturbancePhase,
    disturbanceSeverity,
    pointSize,
    showReferenceTrees,
    showVoxels,
    groundSlopeThreshold,
    pulseResult,
    selectedObjectId,
    selectedGediId,
  ]);

  // Ultra-fast O(1) progressive drone swath drawRange & UAV position sync
  useEffect(() => {
    if (mode === 'platforms' && platform === 'als') {
      sceneManagerRef.current?.setDroneVisualProgress(droneMission.progress);
    }
  }, [mode, platform, droneMission.progress]);

  // 60fps UAV / ALS Drone Flight Mission animation loop (pure state updater)
  useEffect(() => {
    if (!droneMission.playing || mode !== 'platforms' || platform !== 'als') return;
    let raf = 0;
    let lastTs = performance.now();
    const durationSec = droneMission.pattern === 'crosshatch' ? 11.5 : 7.5;

    const step = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      setDroneMission((prev) => {
        if (!prev.playing) return prev;
        const nextP = prev.progress + dt / durationSec;
        if (nextP >= 1) {
          return { ...prev, progress: 1, playing: false };
        }
        return { ...prev, progress: nextP };
      });
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [droneMission.playing, droneMission.pattern, mode, platform]);

  // Badge unlock side effect when Crosshatch drone mission finishes
  useEffect(() => {
    if (
      mode === 'platforms' &&
      platform === 'als' &&
      droneMission.pattern === 'crosshatch' &&
      droneMission.progress >= 0.99
    ) {
      awardBadge('campaign-commander');
    }
  }, [mode, platform, droneMission.pattern, droneMission.progress, awardBadge]);

  // Step-by-step TLS 3x3 Plot Grid Walk Campaign timer (pure state updater)
  useEffect(() => {
    if (!tlsWalkPlaying || mode !== 'platforms' || platform !== 'tls') return;
    const timer = window.setInterval(() => {
      setTlsCustomIds((prev) => {
        const nextLen = prev.length + 1;
        if (nextLen >= TLS_GRID_3X3_WALK_ORDER.length) {
          return [...TLS_GRID_3X3_WALK_ORDER];
        }
        return TLS_GRID_3X3_WALK_ORDER.slice(0, nextLen);
      });
    }, 1150);
    return () => window.clearInterval(timer);
  }, [tlsWalkPlaying, mode, platform]);

  // Complete walk & award TLS campaign badges cleanly in dedicated effect
  useEffect(() => {
    if (tlsWalkPlaying && tlsCustomIds.length >= TLS_GRID_3X3_WALK_ORDER.length) {
      setTlsWalkPlaying(false);
      setTlsStationMode('grid-3x3');
    }
    if (mode === 'platforms' && platform === 'tls') {
      const customCount = tlsStationMode === 'custom' ? tlsCustomIds.length : 0;
      const isGridCampaign =
        tlsStationMode === 'grid-2x2' ||
        tlsStationMode === 'grid-3x3' ||
        customCount >= 4;
      const isMultiStation =
        isGridCampaign || tlsStationMode === 'all' || customCount >= 3;

      if (isMultiStation) {
        awardBadge('tls-surveyor');
        markTutorialAction('tlsMultiStation');
      }
      if (isGridCampaign) {
        awardBadge('campaign-commander');
      }
    }
  }, [tlsWalkPlaying, tlsCustomIds.length, tlsStationMode, mode, platform, awardBadge, markTutorialAction]);

  // Forest Disturbances Timeline playback timer (pure state updater)
  useEffect(() => {
    if (!disturbancePlaying || mode !== 'disturbances') return;
    const timer = window.setInterval(() => {
      setDisturbancePhase((prev) => ((prev + 1) % 4) as DisturbancePhase);
    }, 1900);
    return () => window.clearInterval(timer);
  }, [disturbancePlaying, mode]);

  // Track disturbance exploration & award badge outside interval updater
  useEffect(() => {
    if (mode !== 'disturbances') return;
    visitedDisturbancesRef.current.add(disturbanceType);
    visitedDistPhasesRef.current.add(disturbancePhase);
    if (visitedDisturbancesRef.current.size >= 3 && visitedDistPhasesRef.current.size >= 2) {
      awardBadge('disturbance-ecologist');
    }
  }, [mode, disturbanceType, disturbancePhase, awardBadge]);

  // Keyboard shortcut 'H' to collapse/expand bottom control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Carbon & Urban Tracker badge check
  useEffect(() => {
    if (visitedYearsRef.current.size >= 3 && completedActions.clickedObject) {
      awardBadge('carbon-tracker');
    }
  }, [year, completedActions, awardBadge]);

  // Live ISS / GEDI Orbital Pass telemetry (deterministic Keplerian + live API sync)
  useEffect(() => {
    const isSpaceActive = (mode === 'platforms' && platform === 'spaceborne') || issMapModalOpen;
    if (!isSpaceActive) return;

    let cancelled = false;

    const fetchLiveIss = () => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 3200);
      fetch('https://api.wheretheiss.at/v1/satellites/25544', { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (
            cancelled ||
            !data ||
            typeof data.latitude !== 'number' ||
            typeof data.longitude !== 'number'
          ) {
            return;
          }
          const lat = Number(data.latitude.toFixed(2));
          const lon = Number(data.longitude.toFixed(2));
          const { biome, regionLabel } = classifyOverpassBiome(lat, lon);
          const kep = computeKeplerianIssOrbit(Date.now());
          setIssOrbit((prev) => {
            const ascending =
              prev.source === 'live-api' && Math.abs(lat - prev.latitude) > 0.005
                ? lat >= prev.latitude
                : issAscendingRef.current;
            issAscendingRef.current = ascending;
            return {
              ...kep,
              latitude: lat,
              longitude: lon,
              altitudeKm:
                typeof data.altitude === 'number'
                  ? Number(data.altitude.toFixed(1))
                  : kep.altitudeKm,
              velocityKmS:
                typeof data.velocity === 'number'
                  ? Number((data.velocity / 3600).toFixed(2))
                  : kep.velocityKmS,
              source: 'live-api',
              overpassBiome: biome,
              overpassRegionLabel: regionLabel,
              trackPoints: computeTrackThroughLatLon(lat, lon, ascending),
            };
          });
        })
        .catch(() => {
          // Silent Keplerian fallback when offline or blocked by CORS
        })
        .finally(() => window.clearTimeout(timeoutId));
      return () => controller.abort();
    };

    const abortFirst = fetchLiveIss();
    const resyncTimer = window.setInterval(fetchLiveIss, 20000);

    const timer = window.setInterval(() => {
      setIssOrbit((prev) => {
        if (prev.source === 'live-api') {
          const dtSec = Math.max(0.5, (Date.now() - prev.timestampMs) / 1000);
          const prop = propagateIssFromPosition(
            prev.latitude,
            prev.longitude,
            dtSec,
            issAscendingRef.current,
          );
          issAscendingRef.current = prop.ascending;
          const { biome, regionLabel } = classifyOverpassBiome(prop.lat, prop.lon);
          return {
            ...prev,
            latitude: prop.lat,
            longitude: prop.lon,
            timestampMs: Date.now(),
            overpassBiome: biome,
            overpassRegionLabel: regionLabel,
            trackPoints: prop.trackPoints,
          };
        }
        return computeKeplerianIssOrbit(Date.now());
      });
    }, 2500);

    return () => {
      cancelled = true;
      abortFirst();
      window.clearInterval(resyncTimer);
      window.clearInterval(timer);
    };
  }, [mode, platform, issMapModalOpen]);

  const handleSelectMode = (nextMode: AppMode) => {
    setMode(nextMode);
    setDockCollapsed(false);
    setTlsWalkPlaying(false);
    setDisturbancePlaying(false);
    if (nextMode !== 'platforms') {
      setDroneMission((prev) => ({ ...prev, playing: false }));
    }
    if (nextMode === 'disturbances') {
      if (dataset === 'urban') {
        setDataset('forest');
      }
      setShowReferenceTrees(false);
    } else if (nextMode === 'platforms') {
      setShowReferenceTrees(platform === 'spaceborne');
    } else if (nextMode === 'overview' || nextMode === 'physics') {
      setShowReferenceTrees(true);
    }
  };

  const handleChangeDataset = (nextDataset: DatasetId) => {
    setDataset(nextDataset);
    setSelectedObject(null);
    setSelectedGedi(null);
    setTlsSliceTreeId(null);
    // Keep pulse simulation synchronized to new dataset
    const defaultAim =
      nextDataset === 'urban'
        ? { x: -12.5, z: -8.5 }
        : nextDataset === 'rainforest'
          ? { x: -2.0, z: -4.0 }
          : nextDataset === 'alpine'
            ? { x: 1.5, z: -3.5 }
            : { x: -2.5, z: -4.5 };
    setBeamX(defaultAim.x);
    setBeamZ(defaultAim.z);
    setPulseResult(
      simulateLaserPulse(
        nextDataset,
        defaultAim.x,
        defaultAim.z,
        scanAngleDeg,
        beamFootprintM,
        year,
      ),
    );
  };

  const handleJumpToMission = (
    targetMode: AppMode,
    targetDataset?: DatasetId,
    badgeId?: BadgeId,
  ) => {
    if (targetDataset) {
      handleChangeDataset(targetDataset);
    }
    setMode(targetMode);
    setDockCollapsed(false);
    if (targetMode === 'platforms') {
      setPlatform('tls');
      setShowReferenceTrees(false);
    } else if (targetMode === 'pipeline') {
      if (targetDataset === 'alpine' || badgeId === 'terrain-calibrator') {
        setPipelineStage('ground');
      } else if (badgeId === 'canopy-architect') {
        setPipelineStage('ground');
      } else if (badgeId === 'orbital-calibrator') {
        setPipelineStage('calibration');
        visitedCalibrationRef.current = true;
      } else if (targetDataset === 'forest' || badgeId === 'carbon-tracker') {
        setPipelineStage('dynamics');
      }
      setShowReferenceTrees(false);
    } else if (targetMode === 'disturbances') {
      if (!targetDataset && dataset === 'urban') {
        handleChangeDataset('forest');
      }
      setShowReferenceTrees(false);
    } else if (targetMode === 'physics') {
      setPhysicsSubTab(badgeId === 'photon-economist' ? 'budget' : 'waveform');
      setShowReferenceTrees(true);
    } else if (targetMode === 'overview') {
      setShowReferenceTrees(true);
    }
  };

  const handleInspectDiagnosticIn3D = (jump: DiagnosticCaseStudy['jumpAction']) => {
    handleChangeDataset(jump.dataset);
    setMode(jump.mode);
    setDockCollapsed(false);
    if (jump.mode === 'pipeline' && jump.pipelineStage) {
      setPipelineStage(jump.pipelineStage);
      if (typeof jump.groundSlopeThreshold === 'number') {
        setGroundSlopeThreshold(jump.groundSlopeThreshold);
      }
      setShowReferenceTrees(false);
    } else if (jump.mode === 'physics') {
      setPhysicsSubTab(jump.physicsSubTab ?? 'waveform');
      if (jump.wavelengthNm) setWavelengthNm(jump.wavelengthNm);
      if (jump.surfaceId) setReflectanceSurface(jump.surfaceId);
      setShowReferenceTrees(true);
    }
  };

  const handleSelectMapPoint = useCallback((lat: number, lon: number) => {
    const { biome, regionLabel } = classifyOverpassBiome(lat, lon);
    setSelectedMapProbe({ lat, lon, biome, regionLabel });
  }, []);

  const handleJumpFromGlossary = (target: GlossaryTerm['jumpTarget']) => {
    setGlossaryOpen(false);
    setTlsWalkPlaying(false);
    setDisturbancePlaying(false);
    if (target.dataset) {
      handleChangeDataset(target.dataset);
    } else if (target.mode === 'disturbances' && dataset === 'urban') {
      handleChangeDataset('forest');
    }
    setMode(target.mode);
    setDockCollapsed(false);
    if (target.mode === 'platforms') {
      const nextPlat = target.platform ?? 'als';
      setPlatform(nextPlat);
      visitedPlatformsRef.current.add(nextPlat);
      setShowReferenceTrees(nextPlat === 'spaceborne');
      if (nextPlat === 'tls') {
        sceneManagerRef.current?.setCameraPreset('station');
      }
    } else if (target.mode === 'pipeline' && target.pipelineStage) {
      setPipelineStage(target.pipelineStage);
      setShowReferenceTrees(false);
    } else if (target.mode === 'disturbances') {
      if (target.disturbanceType) {
        setDisturbanceType(target.disturbanceType);
      }
      setDisturbancePhase(1);
      setShowReferenceTrees(false);
    } else if (target.mode === 'overview' || target.mode === 'physics') {
      if (target.mode === 'physics') {
        setPhysicsSubTab('waveform');
      }
      setShowReferenceTrees(true);
    }
  };

  const handleFirePulse = () => {
    const res = simulateLaserPulse(dataset, beamX, beamZ, scanAngleDeg, beamFootprintM, year);
    setPulseResult(res);
    sceneManagerRef.current?.triggerPulseAnimation();
    markTutorialAction('firedPulse');
    if (res.returns.length >= 3 && res.hasGroundHit) {
      awardBadge('photon-hunter');
    }
    if (res.targetSurface === 'building' && res.returns.length === 1) {
      awardBadge('roof-echo');
    }
  };

  const handleBeamParamChange = (
    nextX: number,
    nextZ: number,
    nextAngle: number,
    nextFootprint: number,
  ) => {
    const res = simulateLaserPulse(dataset, nextX, nextZ, nextAngle, nextFootprint, year);
    setPulseResult(res);
  };

  const handleChangePlatform = (p: ScanPlatform) => {
    setPlatform(p);
    visitedPlatformsRef.current.add(p);

    if (p === 'tls') {
      setShowReferenceTrees(false);
      sceneManagerRef.current?.setCameraPreset('station');
    } else if (p === 'als') {
      setShowReferenceTrees(false);
    } else if (p === 'spaceborne') {
      setShowReferenceTrees(true);
      visitedSpaceborneSensorsRef.current.add(spaceborneSensor);
      sceneManagerRef.current?.setCameraPreset('perspective');
    }

    if (visitedPlatformsRef.current.has('als') && visitedPlatformsRef.current.has('spaceborne')) {
      markTutorialAction('visitedAirAndSpace');
    }
    if (visitedPlatformsRef.current.size === 3 && usedColorModesRef.current.size >= 2) {
      awardBadge('multiscale-analyst');
    }
  };

  const handleChangeSpaceborneSensor = (nextSensor: SpaceborneSensor) => {
    setSpaceborneSensor(nextSensor);
    visitedSpaceborneSensorsRef.current.add(nextSensor);
    if (
      visitedCalibrationRef.current &&
      visitedSpaceborneSensorsRef.current.has('gedi') &&
      visitedSpaceborneSensorsRef.current.has('icesat2')
    ) {
      awardBadge('orbital-calibrator');
    }
  };

  const handleChangeTlsStationMode = (nextMode: TlsStationMode) => {
    setTlsWalkPlaying(false);
    setTlsStationMode(nextMode);
    if (nextMode === 'grid-2x2' || nextMode === 'grid-3x3') {
      awardBadge('campaign-commander');
      markTutorialAction('tlsMultiStation');
      awardBadge('tls-surveyor');
    } else if (nextMode === 'all') {
      markTutorialAction('tlsMultiStation');
      awardBadge('tls-surveyor');
    }
  };

  const handleToggleTlsGridCell = (cellId: number) => {
    setTlsWalkPlaying(false);
    setTlsStationMode('custom');
    const exists = tlsCustomIds.includes(cellId);
    const next = exists
      ? tlsCustomIds.length > 1
        ? tlsCustomIds.filter((id) => id !== cellId)
        : tlsCustomIds
      : [...tlsCustomIds, cellId];
    setTlsCustomIds(next);
  };

  const handleToggleTlsWalk = () => {
    if (tlsWalkPlaying) {
      setTlsWalkPlaying(false);
      return;
    }
    setTlsStationMode('custom');
    setTlsCustomIds([TLS_GRID_3X3_WALK_ORDER[0]]);
    setTlsWalkPlaying(true);
  };

  const handleStepTlsWalk = () => {
    setTlsWalkPlaying(false);
    setTlsStationMode('custom');
    const nextLen = tlsCustomIds.length >= TLS_GRID_3X3_WALK_ORDER.length ? 1 : tlsCustomIds.length + 1;
    setTlsCustomIds(TLS_GRID_3X3_WALK_ORDER.slice(0, nextLen));
  };

  const handleChangeDroneMission = (patch: Partial<DroneMissionConfig>) => {
    setDroneMission((prev) => ({ ...prev, ...patch }));
  };

  const handleChangeDisturbanceType = (t: DisturbanceType) => {
    setDisturbanceType(t);
  };

  const handleChangeDisturbancePhase = (p: DisturbancePhase) => {
    setDisturbancePlaying(false);
    setDisturbancePhase(p);
  };

  const handleChangeColorMode = (c: ColorMode) => {
    setColorMode(c);
    usedColorModesRef.current.add(c);
    if (visitedPlatformsRef.current.size === 3 && usedColorModesRef.current.size >= 2) {
      awardBadge('multiscale-analyst');
    }
  };

  const handleChangePipelineStage = (stage: PipelineStage) => {
    setPipelineStage(stage);
    visitedPipelineStagesRef.current.add(stage);

    if (stage === 'segmentation') {
      markTutorialAction('ranSegmentation');
    }
    if (stage === 'calibration') {
      visitedCalibrationRef.current = true;
      if (
        visitedSpaceborneSensorsRef.current.has('gedi') &&
        visitedSpaceborneSensorsRef.current.has('icesat2')
      ) {
        awardBadge('orbital-calibrator');
      }
    }
    if (
      visitedPipelineStagesRef.current.has('ground') &&
      visitedPipelineStagesRef.current.has('chm') &&
      visitedPipelineStagesRef.current.has('segmentation')
    ) {
      awardBadge('canopy-architect');
    }
  };

  const handleChangeGroundSlope = (val: number) => {
    setGroundSlopeThreshold(val);
    if (dataset === 'alpine' && pipelineStage === 'ground' && val >= 0.55) {
      awardBadge('terrain-calibrator');
    }
  };

  const handleChangeYear = (yr: DynamicsYear) => {
    setYear(yr);
    visitedYearsRef.current.add(yr);
    setPulseResult(simulateLaserPulse(dataset, beamX, beamZ, scanAngleDeg, beamFootprintM, yr));
    if (visitedYearsRef.current.has(2021) && visitedYearsRef.current.has(2026)) {
      markTutorialAction('scrubbedDynamics');
    }
    if (visitedYearsRef.current.size >= 3 && completedActions.clickedObject) {
      awardBadge('carbon-tracker');
    }
  };

  const handleResetProgress = () => {
    setUnlockedBadges({ ...DEFAULT_BADGES });
    setCompletedActions({});
    setSolvedDiagnostics({});
    visitedPlatformsRef.current = new Set([platform]);
    visitedSpaceborneSensorsRef.current = new Set();
    visitedCalibrationRef.current = false;
    usedColorModesRef.current = new Set([colorMode]);
    visitedPipelineStagesRef.current = new Set([pipelineStage]);
    visitedYearsRef.current = new Set([year]);
    visitedDisturbancesRef.current = new Set([disturbanceType]);
    visitedDistPhasesRef.current = new Set([disturbancePhase]);
    setRecentBadgeUnlock(null);
    setShowConfetti(false);
    localStorage.removeItem(STORAGE_KEY);
  };

  const earnedBadgeCount = BADGES.filter((b) => unlockedBadges[b.id]).length;
  const activeTlsCount = getActiveTlsStations(tlsStationMode, tlsCustomIds).length;

  // Trigger celebratory confetti when the user completes all badges
  useEffect(() => {
    if (earnedBadgeCount === BADGES.length && prevEarnedCountRef.current < BADGES.length) {
      setShowConfetti(true);
    }
    prevEarnedCountRef.current = earnedBadgeCount;
  }, [earnedBadgeCount]);

  return (
    <div className="relative flex flex-col w-screen h-[100dvh] overflow-hidden bg-[#0B1117] text-slate-100 select-none">
      {/* Top Bar (Strict 3-Zone Contract) */}
      <TopBar
        activeMode={mode}
        onSelectMode={handleSelectMode}
        earnedBadgeCount={earnedBadgeCount}
        totalBadges={BADGES.length}
        tutorialOpen={tutorialOpen}
        onToggleTutorial={() => setTutorialOpen((prev) => !prev)}
        glossaryOpen={glossaryOpen}
        onToggleGlossary={() => setGlossaryOpen((prev) => !prev)}
      />

      {/* Compact Mobile Navigation Strip */}
      <nav
        aria-label="Mobile modules"
        className="md:hidden relative z-30 flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-[#0F1722] border-b border-slate-800 overflow-x-auto subtle-scroll text-xs shrink-0"
      >
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'physics', label: 'Physics' },
            { id: 'platforms', label: 'Platforms' },
            { id: 'pipeline', label: 'Pipeline' },
            { id: 'disturbances', label: 'Disturbances' },
            { id: 'badges', label: `Badges ${earnedBadgeCount}/${BADGES.length}` },
          ] as { id: AppMode; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelectMode(item.id)}
            className={`px-2.5 py-1 rounded whitespace-nowrap shrink-0 ${
              mode === item.id ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Isolated Full-Viewport 3D WebGL Canvas Container */}
      <main className="relative flex-1 min-h-0 w-full">
        <div
          ref={canvasMountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D LiDAR point cloud viewport"
        />

        {webglError && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0B1117]/95 p-6">
            <div className="max-w-md bg-[#0F1722] border border-slate-800 rounded-xl p-6 text-center">
              <h2 className="text-lg font-display font-semibold text-slate-100">
                3D Viewport Recovering
              </h2>
              <p className="mt-2 text-sm text-slate-300">{webglError}</p>
            </div>
          </div>
        )}

        {mode !== 'badges' && (
          <InspectorReadout
            dataset={dataset}
            mode={mode}
            platform={platform}
            spaceborneSensor={spaceborneSensor}
            pipelineStage={pipelineStage}
            year={year}
            metrics={metrics}
            selectedObject={selectedObject}
            onClearObject={() => setSelectedObject(null)}
            selectedGedi={selectedGedi}
            onClearGedi={() => setSelectedGedi(null)}
            tlsStationMode={tlsStationMode}
            tlsActiveCount={activeTlsCount}
            droneMission={droneMission}
            disturbanceType={disturbanceType}
            disturbanceSummary={disturbanceSummary}
            recentBadgeUnlock={recentBadgeUnlock}
            xp={totalXp}
            tutorialOpen={tutorialOpen}
            showVoxels={showVoxels}
            onOpenHowItWorks={() => setHowItWorksOpen(true)}
            onOpenFieldCard={() => setFieldCardOpen(true)}
            onOpenIssMap={() => setIssMapModalOpen(true)}
          />
        )}

        {tutorialOpen && mode !== 'badges' && (
          <TutorialOverlay
            steps={TUTORIAL_STEPS}
            currentStepIndex={tutorialStepIndex}
            completedActions={completedActions}
            onSelectStep={setTutorialStepIndex}
            onJumpToMode={handleSelectMode}
            onClose={() => setTutorialOpen(false)}
          />
        )}

        <ControlDock
          dataset={dataset}
          onChangeDataset={handleChangeDataset}
          mode={mode}
          onSelectMode={handleSelectMode}
          collapsed={dockCollapsed}
          onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
          colorMode={colorMode}
          onChangeColorMode={handleChangeColorMode}
          pointSize={pointSize}
          onChangePointSize={setPointSize}
          showReferenceTrees={showReferenceTrees}
          onToggleReferenceTrees={() => setShowReferenceTrees((prev) => !prev)}
          showVoxels={showVoxels}
          onToggleVoxels={() => setShowVoxels((prev) => !prev)}
          onCameraPreset={(preset: CameraPreset) => sceneManagerRef.current?.setCameraPreset(preset)}
          physicsSubTab={physicsSubTab}
          onChangePhysicsSubTab={setPhysicsSubTab}
          wavelengthNm={wavelengthNm}
          onChangeWavelength={setWavelengthNm}
          reflectanceSurface={reflectanceSurface}
          onChangeReflectanceSurface={setReflectanceSurface}
          hazeLevel={hazeLevel}
          onChangeHazeLevel={setHazeLevel}
          beamX={beamX}
          onChangeBeamX={(v) => {
            setBeamX(v);
            handleBeamParamChange(v, beamZ, scanAngleDeg, beamFootprintM);
          }}
          beamZ={beamZ}
          onChangeBeamZ={(v) => {
            setBeamZ(v);
            handleBeamParamChange(beamX, v, scanAngleDeg, beamFootprintM);
          }}
          scanAngleDeg={scanAngleDeg}
          onChangeScanAngle={(v) => {
            setScanAngleDeg(v);
            handleBeamParamChange(beamX, beamZ, v, beamFootprintM);
          }}
          beamFootprintM={beamFootprintM}
          onChangeFootprint={(v) => {
            setBeamFootprintM(v);
            handleBeamParamChange(beamX, beamZ, scanAngleDeg, v);
          }}
          pulseResult={pulseResult}
          onFirePulse={handleFirePulse}
          onQuickAimPulse={(qx, qz) => {
            setBeamX(qx);
            setBeamZ(qz);
            handleBeamParamChange(qx, qz, scanAngleDeg, beamFootprintM);
          }}
          photonBudget={photonBudget}
          photonBudgetBadgeUnlocked={unlockedBadges['photon-economist']}
          onChangePhotonBudget={(patch) => setPhotonBudget((prev) => ({ ...prev, ...patch }))}
          onRunPhotonBudgetChallenge={(passed) => {
            if (passed) {
              awardBadge('photon-economist');
            }
          }}
          platform={platform}
          onChangePlatform={handleChangePlatform}
          spaceborneSensor={spaceborneSensor}
          onChangeSpaceborneSensor={handleChangeSpaceborneSensor}
          icesatTracks={icesatTracks}
          selectedIcesatTrackId={selectedIcesatTrackId}
          onSelectIcesatTrack={setSelectedIcesatTrackId}
          tlsStationMode={tlsStationMode}
          onChangeTlsStationMode={handleChangeTlsStationMode}
          tlsCustomIds={tlsCustomIds}
          onToggleTlsGridCell={handleToggleTlsGridCell}
          tlsWalkPlaying={tlsWalkPlaying}
          onToggleTlsWalk={handleToggleTlsWalk}
          onStepTlsWalk={handleStepTlsWalk}
          tlsTrees={tlsTrees}
          tlsStemMeasurement={tlsStemMeasurement}
          tlsSliceHeightM={tlsSliceHeightM}
          onChangeTlsSliceHeight={setTlsSliceHeightM}
          tlsSliceThicknessM={tlsSliceThicknessM}
          onChangeTlsSliceThickness={setTlsSliceThicknessM}
          onSelectTlsTree={setTlsSliceTreeId}
          droneMission={droneMission}
          onChangeDroneMission={handleChangeDroneMission}
          gediFootprints={gediFootprints}
          selectedGedi={selectedGedi}
          onSelectGedi={setSelectedGedi}
          issOrbit={issOrbit}
          selectedMapProbe={selectedMapProbe}
          onSelectMapPoint={handleSelectMapPoint}
          onClearMapProbe={() => setSelectedMapProbe(null)}
          onExpandIssMap={() => setIssMapModalOpen(true)}
          onSampleIssBiome={(biome) => handleChangeDataset(biome)}
          pipelineStage={pipelineStage}
          onChangePipelineStage={handleChangePipelineStage}
          groundSlopeThreshold={groundSlopeThreshold}
          onChangeGroundSlope={handleChangeGroundSlope}
          year={year}
          onChangeYear={handleChangeYear}
          metrics={metrics}
          selectedObject={selectedObject}
          onCalibrationInteracted={() => {
            visitedCalibrationRef.current = true;
            if (
              visitedSpaceborneSensorsRef.current.has('gedi') &&
              visitedSpaceborneSensorsRef.current.has('icesat2')
            ) {
              awardBadge('orbital-calibrator');
            }
          }}
          disturbanceType={disturbanceType}
          onChangeDisturbanceType={handleChangeDisturbanceType}
          disturbancePhase={disturbancePhase}
          onChangeDisturbancePhase={handleChangeDisturbancePhase}
          disturbanceSeverity={disturbanceSeverity}
          onChangeDisturbanceSeverity={setDisturbanceSeverity}
          disturbancePlaying={disturbancePlaying}
          onToggleDisturbancePlay={() => setDisturbancePlaying((prev) => !prev)}
          disturbanceSummary={disturbanceSummary}
        />

        {mode === 'badges' && (
          <BadgeVaultModal
            badges={BADGES}
            unlockedBadges={unlockedBadges}
            xp={totalXp}
            solvedDiagnostics={solvedDiagnostics}
            onSolveDiagnostic={(caseId, allSolved) => {
              setSolvedDiagnostics((prev) => ({ ...prev, [caseId]: true }));
              if (allSolved) {
                awardBadge('survey-diagnostician');
              }
            }}
            onInspectDiagnosticIn3D={handleInspectDiagnosticIn3D}
            onJumpToMission={handleJumpToMission}
            onUnlockFromQuiz={awardBadge}
            onResetProgress={handleResetProgress}
            onCelebrateMastery={() => setShowConfetti(true)}
            onExportFieldCard={() => setFieldCardOpen(true)}
          />
        )}

        {howItWorksOpen && (
          <HowItWorksDrawer onClose={() => setHowItWorksOpen(false)} />
        )}

        {glossaryOpen && (
          <GlossaryDrawer
            reviewedIds={reviewedTerms}
            onToggleReviewed={(termId) =>
              setReviewedTerms((prev) => ({ ...prev, [termId]: !prev[termId] }))
            }
            onJumpToSimulator={handleJumpFromGlossary}
            onClose={() => setGlossaryOpen(false)}
          />
        )}

        {showConfetti && (
          <ConfettiCelebration
            totalXp={totalXp}
            badgeCount={BADGES.length}
            onViewBadges={() => {
              setShowConfetti(false);
              handleSelectMode('badges');
            }}
            onExportFieldCard={() => {
              setShowConfetti(false);
              setFieldCardOpen(true);
            }}
            onDismiss={() => setShowConfetti(false)}
          />
        )}

        {fieldCardOpen && (
          <FieldReportModal
            dataset={dataset}
            mode={mode}
            platform={platform}
            xp={totalXp}
            earnedBadges={earnedBadgeCount}
            totalBadges={BADGES.length}
            metrics={metrics}
            onClose={() => setFieldCardOpen(false)}
          />
        )}

        {issMapModalOpen && (
          <IssWorldMapModal
            orbit={issOrbit}
            activeDataset={dataset}
            probe={selectedMapProbe}
            onSelectProbe={handleSelectMapPoint}
            onSampleBiome={(biome) => handleChangeDataset(biome)}
            onClose={() => setIssMapModalOpen(false)}
          />
        )}
      </main>
    </div>
  );
}
