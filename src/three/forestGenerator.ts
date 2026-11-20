import * as THREE from 'three';
import {
  DatasetId,
  DisturbancePhase,
  DisturbanceProfileBin,
  DisturbanceSummary,
  DisturbanceType,
  DroneFlightPattern,
  DynamicsYear,
  GediFootprintData,
  IcesatPhotonPoint,
  IcesatTrackProfile,
  PulseReturnEvent,
  PulseSimulationResult,
  ScanPlatform,
  SceneMetrics,
  SceneObjectRecord,
  TlsGridStation,
  TlsStationMode,
  TlsStemMeasurement,
  TlsStemSlicePoint,
} from '../types/lidar';

/**
 * Computes physical stem radius (m) at a height above ground so that at
 * standard Breast Height (1.30 m), diameter equals DBH (cm / 100).
 */
export function stemRadiusAtHeight(dbhCm: number, treeHeightM: number, hAboveGround: number): number {
  const breastRadius = Math.max(0.03, dbhCm / 200);
  if (hAboveGround < 0.65) {
    const flareFrac = (0.65 - hAboveGround) / 0.65;
    return breastRadius * (1.03 + 0.28 * flareFrac * flareFrac);
  }
  if (hAboveGround <= 1.55) {
    const t = (hAboveGround - 0.65) / (1.55 - 0.65);
    return breastRadius * (1.03 - 0.045 * t);
  }
  const usableH = Math.max(4.0, treeHeightM * 0.72);
  const aboveFrac = Math.min(1.0, (hAboveGround - 1.3) / usableH);
  return Math.max(0.025, breastRadius * (1.0 - 0.62 * aboveFrac));
}

export const PLOT_HALF_SIZE = 26; // 52m x 52m core research plot

function createRng(seed: number) {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Dataset-specific terrain elevation in meters.
 */
export function groundHeightAt(x: number, z: number, dataset: DatasetId = 'forest'): number {
  if (dataset === 'urban') {
    // Graded urban plaza with gentle 1.5% drainage crown and recessed central avenue
    const roadCut = Math.abs(x) < 4.5 ? -0.18 : 0.0;
    return 0.015 * z + 0.12 * Math.sin(x * 0.06) + roadCut;
  }
  if (dataset === 'rainforest') {
    // Humid alluvial river valley depression with soft stream channel
    const channel = -1.6 * Math.exp(-Math.pow((x + z * 0.35) / 8.5, 2));
    return channel + 0.45 * Math.sin(x * 0.11) * Math.cos(z * 0.09);
  }
  if (dataset === 'alpine') {
    // Steep V-shaped canyon gorge (±6.5 m relief) testing ground slope filtering
    const valley = 0.24 * Math.abs(x + 2.0) - 3.6;
    const ridgeUndulation = 1.1 * Math.sin(z * 0.11) + 0.45 * Math.cos(x * 0.18 + z * 0.12);
    return valley + ridgeUndulation;
  }
  // Mixed Temperate Forest
  const slope = 0.085 * x - 0.035 * z;
  const ridge = 1.15 * Math.sin(x * 0.095 + 0.4) * Math.cos(z * 0.085);
  const micro = 0.32 * Math.cos(x * 0.22 - z * 0.17);
  return slope + ridge + micro;
}

export function terrainSlopeAt(x: number, z: number, dataset: DatasetId): number {
  const eps = 0.5;
  const dzdx = (groundHeightAt(x + eps, z, dataset) - groundHeightAt(x - eps, z, dataset)) / (2 * eps);
  const dzdz = (groundHeightAt(x, z + eps, dataset) - groundHeightAt(x, z - eps, dataset)) / (2 * eps);
  return Math.hypot(dzdx, dzdz);
}

export const TLS_STATIONS: { id: number; key: 'a' | 'b' | 'c'; x: number; z: number; label: string }[] = [
  { id: 1, key: 'a', x: -7.5, z: 8.0, label: 'Station A (SW)' },
  { id: 2, key: 'b', x: 10.5, z: -8.5, label: 'Station B (NE)' },
  { id: 3, key: 'c', x: -9.5, z: -11.5, label: 'Station C (NW)' },
];

export const TLS_GRID_STATIONS: TlsGridStation[] = [
  { id: 1, row: 0, col: 0, x: -15.5, z: -15.5, label: 'G1 (NW)' },
  { id: 2, row: 0, col: 1, x: 0.0, z: -15.5, label: 'G2 (N)' },
  { id: 3, row: 0, col: 2, x: 15.5, z: -15.5, label: 'G3 (NE)' },
  { id: 4, row: 1, col: 0, x: -15.5, z: 0.0, label: 'G4 (W)' },
  { id: 5, row: 1, col: 1, x: 0.0, z: 0.0, label: 'G5 (Center)' },
  { id: 6, row: 1, col: 2, x: 15.5, z: 0.0, label: 'G6 (E)' },
  { id: 7, row: 2, col: 0, x: -15.5, z: 15.5, label: 'G7 (SW)' },
  { id: 8, row: 2, col: 1, x: 0.0, z: 15.5, label: 'G8 (S)' },
  { id: 9, row: 2, col: 2, x: 15.5, z: 15.5, label: 'G9 (SE)' },
];

export const TLS_GRID_2X2_IDS = [1, 3, 9, 7];
export const TLS_GRID_3X3_WALK_ORDER = [1, 2, 3, 6, 5, 4, 7, 8, 9];

export function getActiveTlsStations(
  mode: TlsStationMode,
  customGridIds?: number[],
): { id: number; x: number; z: number; label: string }[] {
  if (mode === 'all') return TLS_STATIONS;
  if (mode === 'grid-2x2') {
    return TLS_GRID_2X2_IDS.map((id) => TLS_GRID_STATIONS.find((s) => s.id === id)!);
  }
  if (mode === 'grid-3x3') {
    return TLS_GRID_3X3_WALK_ORDER.map((id) => TLS_GRID_STATIONS.find((s) => s.id === id)!);
  }
  if (mode === 'custom') {
    const ids = customGridIds && customGridIds.length > 0 ? customGridIds : [5];
    const resolved = ids
      .map((id) => TLS_GRID_STATIONS.find((s) => s.id === id))
      .filter((s): s is TlsGridStation => Boolean(s));
    return resolved.length > 0 ? resolved : [TLS_GRID_STATIONS[4]];
  }
  return TLS_STATIONS.filter((st) => st.key === mode);
}

export function generateDroneWaypoints(
  pattern: DroneFlightPattern,
  spacingM: number,
  altitudeM: number,
): {
  waypoints: THREE.Vector3[];
  lineSegments: [THREE.Vector3, THREE.Vector3][];
  sceneFlightY: number;
  totalLengthM: number;
} {
  const sceneFlightY = altitudeM <= 60 ? 29.5 : altitudeM <= 160 ? 37.5 : 44.5;
  const bound = 22;
  const xs: number[] = [];
  const count = Math.max(2, Math.round((bound * 2) / spacingM) + 1);
  for (let i = 0; i < count; i++) {
    xs.push(-bound + (i / (count - 1)) * (bound * 2));
  }

  const waypoints: THREE.Vector3[] = [];

  const addSerpentine = (horizontal: boolean) => {
    xs.forEach((coord, idx) => {
      const a = idx % 2 === 0 ? -bound : bound;
      const b = idx % 2 === 0 ? bound : -bound;
      if (!horizontal) {
        waypoints.push(new THREE.Vector3(coord, sceneFlightY, a));
        waypoints.push(new THREE.Vector3(coord, sceneFlightY, b));
      } else {
        waypoints.push(new THREE.Vector3(a, sceneFlightY, coord));
        waypoints.push(new THREE.Vector3(b, sceneFlightY, coord));
      }
    });
  };

  if (pattern === 'ns') {
    addSerpentine(false);
  } else if (pattern === 'ew') {
    addSerpentine(true);
  } else {
    addSerpentine(false);
    addSerpentine(true);
  }

  const lineSegments: [THREE.Vector3, THREE.Vector3][] = [];
  let totalLengthM = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const p0 = waypoints[i];
    const p1 = waypoints[i + 1];
    lineSegments.push([p0, p1]);
    totalLengthM += p0.distanceTo(p1);
  }

  return { waypoints, lineSegments, sceneFlightY, totalLengthM };
}

interface BaseTreeSeed {
  id: number;
  species: 'Spruce' | 'Pine' | 'Oak' | 'Birch' | 'Sapling' | 'Emergent' | 'Subcanopy';
  x: number;
  z: number;
  baseHeight: number;
  baseDbh: number;
  baseCrownR: number;
  disturbed2021?: boolean;
  isRegen2026?: boolean;
}

interface BaseBuildingSeed {
  id: number;
  label: string;
  x: number;
  z: number;
  widthM: number;
  depthM: number;
  heightM: number;
  constructed2021?: boolean;
  greenRoof2026?: boolean;
}

const FOREST_SEEDS: BaseTreeSeed[] = [
  { id: 1, species: 'Spruce', x: -16.5, z: -14.0, baseHeight: 21.5, baseDbh: 44, baseCrownR: 3.4 },
  { id: 2, species: 'Oak', x: -11.0, z: -6.5, baseHeight: 18.2, baseDbh: 52, baseCrownR: 4.5 },
  { id: 3, species: 'Pine', x: -17.5, z: 3.5, baseHeight: 22.8, baseDbh: 41, baseCrownR: 3.2 },
  { id: 4, species: 'Birch', x: -13.0, z: 12.5, baseHeight: 15.6, baseDbh: 29, baseCrownR: 3.3 },
  { id: 5, species: 'Spruce', x: -5.5, z: -16.5, baseHeight: 20.1, baseDbh: 39, baseCrownR: 3.1 },
  { id: 6, species: 'Oak', x: -2.5, z: -4.5, baseHeight: 19.6, baseDbh: 56, baseCrownR: 4.8 },
  { id: 7, species: 'Pine', x: -4.0, z: 4.5, baseHeight: 23.4, baseDbh: 45, baseCrownR: 3.4 },
  { id: 8, species: 'Birch', x: -3.5, z: 15.0, baseHeight: 14.8, baseDbh: 27, baseCrownR: 3.0 },
  { id: 9, species: 'Spruce', x: 3.5, z: -14.0, baseHeight: 18.9, baseDbh: 36, baseCrownR: 3.0 },
  { id: 10, species: 'Spruce', x: 6.5, z: -3.5, baseHeight: 22.1, baseDbh: 46, baseCrownR: 3.5, disturbed2021: true },
  { id: 11, species: 'Pine', x: 11.5, z: 1.5, baseHeight: 23.8, baseDbh: 48, baseCrownR: 3.6, disturbed2021: true },
  { id: 12, species: 'Oak', x: 6.0, z: 6.5, baseHeight: 19.4, baseDbh: 50, baseCrownR: 4.3, disturbed2021: true },
  { id: 13, species: 'Spruce', x: 13.5, z: 8.5, baseHeight: 20.8, baseDbh: 42, baseCrownR: 3.3, disturbed2021: true },
  { id: 14, species: 'Oak', x: 15.5, z: -13.0, baseHeight: 17.5, baseDbh: 47, baseCrownR: 4.2 },
  { id: 15, species: 'Pine', x: 19.0, z: -4.0, baseHeight: 21.0, baseDbh: 38, baseCrownR: 3.1 },
  { id: 16, species: 'Birch', x: 18.0, z: 16.0, baseHeight: 15.2, baseDbh: 28, baseCrownR: 3.2 },
  { id: 17, species: 'Spruce', x: 5.5, z: 16.5, baseHeight: 19.3, baseDbh: 37, baseCrownR: 3.1 },
  { id: 18, species: 'Pine', x: -16.0, z: 18.0, baseHeight: 18.7, baseDbh: 35, baseCrownR: 2.9 },
  { id: 19, species: 'Oak', x: 2.0, z: -20.0, baseHeight: 16.9, baseDbh: 43, baseCrownR: 3.9 },
  { id: 20, species: 'Birch', x: -19.5, z: -6.0, baseHeight: 14.1, baseDbh: 25, baseCrownR: 2.8 },
  { id: 21, species: 'Sapling', x: 7.2, z: -2.0, baseHeight: 5.4, baseDbh: 9, baseCrownR: 1.6, isRegen2026: true },
  { id: 22, species: 'Sapling', x: 10.8, z: 2.8, baseHeight: 6.2, baseDbh: 11, baseCrownR: 1.8, isRegen2026: true },
  { id: 23, species: 'Sapling', x: 6.8, z: 5.8, baseHeight: 4.8, baseDbh: 8, baseCrownR: 1.5, isRegen2026: true },
  { id: 24, species: 'Sapling', x: 13.0, z: 7.2, baseHeight: 5.9, baseDbh: 10, baseCrownR: 1.7, isRegen2026: true },
];

const URBAN_BUILDINGS: BaseBuildingSeed[] = [
  { id: 101, label: 'Remote Sensing Hall', x: -12.5, z: -8.5, widthM: 11.0, depthM: 12.0, heightM: 15.5 },
  { id: 102, label: 'North Lab Tower', x: -12.0, z: 10.5, widthM: 10.0, depthM: 10.0, heightM: 21.0 },
  { id: 103, label: 'Glass Atrium', x: 12.5, z: -11.0, widthM: 11.5, depthM: 9.0, heightM: 9.5 },
  { id: 104, label: 'Research Annex', x: 12.5, z: 6.0, widthM: 10.5, depthM: 11.0, heightM: 13.5, constructed2021: true, greenRoof2026: true },
];

const URBAN_TREES: BaseTreeSeed[] = [
  { id: 201, species: 'Oak', x: -5.2, z: -15.0, baseHeight: 11.2, baseDbh: 34, baseCrownR: 3.1 },
  { id: 202, species: 'Oak', x: -5.2, z: -2.0, baseHeight: 12.4, baseDbh: 38, baseCrownR: 3.4 },
  { id: 203, species: 'Birch', x: -5.2, z: 12.0, baseHeight: 10.6, baseDbh: 28, baseCrownR: 2.9 },
  { id: 204, species: 'Oak', x: 5.2, z: -15.0, baseHeight: 11.8, baseDbh: 35, baseCrownR: 3.2 },
  { id: 205, species: 'Birch', x: 5.2, z: -1.5, baseHeight: 10.9, baseDbh: 30, baseCrownR: 3.0 },
  { id: 206, species: 'Oak', x: 5.2, z: 14.5, baseHeight: 12.1, baseDbh: 37, baseCrownR: 3.3 },
  { id: 207, species: 'Sapling', x: 12.5, z: 16.5, baseHeight: 5.5, baseDbh: 12, baseCrownR: 1.9, isRegen2026: true },
  { id: 208, species: 'Sapling', x: 17.5, z: -2.0, baseHeight: 5.8, baseDbh: 13, baseCrownR: 2.0, isRegen2026: true },
];

const RAINFOREST_SEEDS: BaseTreeSeed[] = [
  { id: 301, species: 'Emergent', x: -13.0, z: -11.0, baseHeight: 31.5, baseDbh: 88, baseCrownR: 6.4 },
  { id: 302, species: 'Emergent', x: -2.0, z: -4.0, baseHeight: 33.8, baseDbh: 95, baseCrownR: 6.8 },
  { id: 303, species: 'Emergent', x: 9.0, z: -12.0, baseHeight: 29.4, baseDbh: 79, baseCrownR: 5.8 },
  { id: 304, species: 'Emergent', x: 10.5, z: 5.0, baseHeight: 32.0, baseDbh: 86, baseCrownR: 6.2, disturbed2021: true },
  { id: 305, species: 'Emergent', x: -11.0, z: 10.0, baseHeight: 30.2, baseDbh: 82, baseCrownR: 5.9 },
  { id: 306, species: 'Subcanopy', x: -17.5, z: -2.0, baseHeight: 18.5, baseDbh: 42, baseCrownR: 4.5 },
  { id: 307, species: 'Subcanopy', x: -7.5, z: -16.0, baseHeight: 19.8, baseDbh: 45, baseCrownR: 4.6 },
  { id: 308, species: 'Subcanopy', x: -6.0, z: 3.5, baseHeight: 17.4, baseDbh: 39, baseCrownR: 4.3 },
  { id: 309, species: 'Subcanopy', x: 3.0, z: -14.5, baseHeight: 18.2, baseDbh: 41, baseCrownR: 4.4 },
  { id: 310, species: 'Subcanopy', x: 4.5, z: 1.5, baseHeight: 16.5, baseDbh: 37, baseCrownR: 4.2, disturbed2021: true },
  { id: 311, species: 'Subcanopy', x: 2.0, z: 13.5, baseHeight: 19.1, baseDbh: 44, baseCrownR: 4.7 },
  { id: 312, species: 'Subcanopy', x: 17.5, z: -3.5, baseHeight: 20.4, baseDbh: 46, baseCrownR: 4.8 },
  { id: 313, species: 'Subcanopy', x: 15.0, z: 14.0, baseHeight: 17.9, baseDbh: 40, baseCrownR: 4.4 },
  { id: 314, species: 'Subcanopy', x: -16.0, z: 16.5, baseHeight: 16.8, baseDbh: 36, baseCrownR: 4.1 },
  { id: 315, species: 'Sapling', x: 8.5, z: 3.0, baseHeight: 8.2, baseDbh: 16, baseCrownR: 2.5, isRegen2026: true },
  { id: 316, species: 'Sapling', x: 11.5, z: 7.5, baseHeight: 7.6, baseDbh: 15, baseCrownR: 2.3, isRegen2026: true },
];

const ALPINE_SEEDS: BaseTreeSeed[] = [
  { id: 401, species: 'Spruce', x: -16.5, z: -13.0, baseHeight: 15.2, baseDbh: 33, baseCrownR: 2.6 },
  { id: 402, species: 'Pine', x: -14.0, z: 2.5, baseHeight: 14.0, baseDbh: 31, baseCrownR: 2.5, disturbed2021: true },
  { id: 403, species: 'Spruce', x: -15.5, z: 14.5, baseHeight: 15.8, baseDbh: 35, baseCrownR: 2.7 },
  { id: 404, species: 'Pine', x: -9.5, z: -5.5, baseHeight: 16.5, baseDbh: 36, baseCrownR: 2.8, disturbed2021: true },
  { id: 405, species: 'Spruce', x: -7.0, z: 9.0, baseHeight: 17.4, baseDbh: 38, baseCrownR: 2.9 },
  { id: 406, species: 'Pine', x: -2.0, z: -15.5, baseHeight: 18.8, baseDbh: 40, baseCrownR: 3.0 },
  { id: 407, species: 'Spruce', x: 1.5, z: -3.5, baseHeight: 19.6, baseDbh: 42, baseCrownR: 3.1 },
  { id: 408, species: 'Spruce', x: 0.5, z: 12.0, baseHeight: 18.1, baseDbh: 39, baseCrownR: 2.9 },
  { id: 409, species: 'Pine', x: 9.5, z: -11.0, baseHeight: 15.4, baseDbh: 34, baseCrownR: 2.6 },
  { id: 410, species: 'Spruce', x: 11.5, z: 3.0, baseHeight: 14.6, baseDbh: 32, baseCrownR: 2.5 },
  { id: 411, species: 'Pine', x: 16.5, z: -4.0, baseHeight: 13.2, baseDbh: 29, baseCrownR: 2.3 },
  { id: 412, species: 'Spruce', x: 15.5, z: 14.0, baseHeight: 13.8, baseDbh: 30, baseCrownR: 2.4 },
  { id: 413, species: 'Sapling', x: -12.5, z: -2.0, baseHeight: 4.5, baseDbh: 8, baseCrownR: 1.3, isRegen2026: true },
  { id: 414, species: 'Sapling', x: -9.5, z: -4.5, baseHeight: 4.9, baseDbh: 9, baseCrownR: 1.4, isRegen2026: true },
];

export function generateSceneObjects(
  dataset: DatasetId,
  year: DynamicsYear,
): SceneObjectRecord[] {
  const yearOffset = year === 2016 ? 0 : year === 2021 ? 5 : 10;
  const objects: SceneObjectRecord[] = [];

  const treeSeeds =
    dataset === 'forest'
      ? FOREST_SEEDS
      : dataset === 'urban'
        ? URBAN_TREES
        : dataset === 'rainforest'
          ? RAINFOREST_SEEDS
          : ALPINE_SEEDS;

  for (const seed of treeSeeds) {
    if (seed.isRegen2026 && year !== 2026) continue;
    if (seed.disturbed2021 && year === 2026) continue;

    const groundY = groundHeightAt(seed.x, seed.z, dataset);
    let heightM = seed.baseHeight;
    let dbhCm = seed.baseDbh;
    let crownRadiusM = seed.baseCrownR;

    if (!seed.isRegen2026) {
      const growthFactor = 1 + yearOffset * 0.011;
      heightM = Number((seed.baseHeight * growthFactor).toFixed(2));
      dbhCm = Number((seed.baseDbh * (1 + yearOffset * 0.014)).toFixed(1));
      crownRadiusM = Number((seed.baseCrownR * (1 + yearOffset * 0.007)).toFixed(2));
    }

    let status2021: SceneObjectRecord['status2021'] = 'healthy';
    if (seed.disturbed2021 && year === 2021) {
      status2021 = 'windthrow';
      heightM = 1.4;
      crownRadiusM = 1.2;
    }

    const woodDensity =
      seed.species === 'Oak' || seed.species === 'Emergent'
        ? 0.65
        : seed.species === 'Birch' || seed.species === 'Subcanopy'
          ? 0.58
          : 0.46;

    const agbKg =
      status2021 === 'windthrow'
        ? 0
        : Number((0.0673 * Math.pow(woodDensity * dbhCm * dbhCm * heightM, 0.976)).toFixed(1));

    objects.push({
      id: seed.id,
      kind: 'tree',
      label: seed.species,
      x: seed.x,
      z: seed.z,
      groundY,
      heightM,
      dbhCm,
      crownRadiusM,
      agbKg,
      status2021,
      status2026: seed.isRegen2026 ? 'regenerating' : 'healthy',
    });
  }

  if (dataset === 'urban') {
    for (const b of URBAN_BUILDINGS) {
      if (b.constructed2021 && year === 2016) continue;
      const groundY = groundHeightAt(b.x, b.z, 'urban');
      const roofAreaM2 = Number((b.widthM * b.depthM).toFixed(1));
      const volumeM3 = Number((roofAreaM2 * b.heightM).toFixed(0));
      objects.push({
        id: b.id,
        kind: 'building',
        label: b.label,
        x: b.x,
        z: b.z,
        groundY,
        heightM: b.heightM,
        widthM: b.widthM,
        depthM: b.depthM,
        roofAreaM2,
        volumeM3,
        status2021: b.constructed2021 && year === 2021 ? 'constructed' : 'healthy',
        status2026: b.greenRoof2026 && year === 2026 ? 'green-roof' : 'healthy',
      });
    }
  }

  return objects;
}

/**
 * Builds composite 3-12 part 3D objects (trees & architectural buildings) grounded on terrain.
 */
export function buildCompositeObjectGroup(
  obj: SceneObjectRecord,
  materialSet: {
    bark: THREE.MeshStandardMaterial;
    coniferFoliage: THREE.MeshStandardMaterial;
    broadleafFoliage: THREE.MeshStandardMaterial;
    saplingFoliage: THREE.MeshStandardMaterial;
    buildingWall: THREE.MeshStandardMaterial;
    buildingRoof: THREE.MeshStandardMaterial;
    glassFacade: THREE.MeshStandardMaterial;
  },
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(obj.x, obj.groundY, obj.z);
  group.userData.objectId = obj.id;

  if (obj.kind === 'building') {
    const w = obj.widthM ?? 10;
    const d = obj.depthM ?? 10;
    const h = obj.heightM;

    // 1. Plinth base
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.4, 0.5, d + 0.4),
      materialSet.buildingWall,
    );
    plinth.position.y = 0.25;
    group.add(plinth);

    // 2. Main architectural mass
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h - 0.8, d),
      obj.label.includes('Atrium') ? materialSet.glassFacade : materialSet.buildingWall,
    );
    body.position.y = (h - 0.8) * 0.5 + 0.4;
    group.add(body);

    // 3. Rooftop parapet slab
    const roofMat =
      obj.status2026 === 'green-roof' ? materialSet.saplingFoliage : materialSet.buildingRoof;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.45, d + 0.2), roofMat);
    roof.position.y = h - 0.18;
    group.add(roof);

    // 4. Rooftop mechanical / HVAC unit for LiDAR rooftop complexity
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.28, 1.1, d * 0.26),
      materialSet.buildingWall,
    );
    hvac.position.set(w * 0.18, h + 0.5, -d * 0.15);
    group.add(hvac);

    return group;
  }

  // Tree object
  if (obj.status2021 === 'windthrow' || obj.disturbanceRole === 'downed-log') {
    const logLen = 9.0;
    const logGeo = new THREE.CylinderGeometry(0.14, 0.25, logLen, 8);
    logGeo.rotateZ(Math.PI / 2 - 0.08);
    const logMesh = new THREE.Mesh(logGeo, materialSet.bark);
    logMesh.position.set(logLen * 0.42, 0.35, 0);
    group.add(logMesh);

    const rootBall = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 1), materialSet.bark);
    rootBall.position.set(-0.2, 0.45, 0);
    group.add(rootBall);

    if (obj.disturbanceRole === 'downed-log') {
      const fallAzimuth =
        obj.status2021 === 'windthrow' ? Math.atan2(0.47, 0.88) : obj.id * 1.7;
      group.rotation.y = -fallAzimuth;
    }
    return group;
  }

  if (obj.disturbanceRole === 'snag') {
    const r = Math.max(0.06, (obj.dbhCm ?? 34) / 210);
    const snagTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.45, r * 1.1, obj.heightM, 8),
      materialSet.bark,
    );
    snagTrunk.position.y = obj.heightM * 0.5;
    group.add(snagTrunk);
    return group;
  }

  if (obj.disturbanceRole === 'stump') {
    const r = Math.max(0.08, (obj.dbhCm ?? 34) / 195);
    const stumpMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.95, r * 1.2, 0.72, 8),
      materialSet.bark,
    );
    stumpMesh.position.y = 0.36;
    group.add(stumpMesh);
    return group;
  }

  const h = obj.heightM;
  const r = obj.crownRadiusM ?? 3.2;
  const trunkRadius = Math.max(0.04, (obj.dbhCm ?? 30) / 200);
  const trunkH = h * (obj.label === 'Oak' || obj.label === 'Birch' || obj.label === 'Emergent' ? 0.58 : 0.68);

  const flare = new THREE.Mesh(
    new THREE.CylinderGeometry(trunkRadius * 1.02, trunkRadius * 1.35, h * 0.07, 8),
    materialSet.bark,
  );
  flare.position.y = h * 0.035;
  group.add(flare);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(trunkRadius * 0.42, trunkRadius * 1.02, trunkH, 9),
    materialSet.bark,
  );
  trunk.position.y = trunkH * 0.5;
  group.add(trunk);

  const foliageMat =
    obj.label === 'Sapling'
      ? materialSet.saplingFoliage
      : obj.label === 'Oak' || obj.label === 'Birch' || obj.label === 'Emergent' || obj.label === 'Subcanopy'
        ? materialSet.broadleafFoliage
        : materialSet.coniferFoliage;

  if (obj.label === 'Spruce' || obj.label === 'Pine') {
    const tiers = [
      { y: h * 0.45, rad: r * 0.98, th: h * 0.36 },
      { y: h * 0.64, rad: r * 0.78, th: h * 0.32 },
      { y: h * 0.82, rad: r * 0.52, th: h * 0.28 },
    ];
    for (const tier of tiers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.rad, tier.th, 10), foliageMat);
      cone.position.y = tier.y;
      group.add(cone);
    }
  } else {
    const limbOffsets = [
      { dx: -r * 0.32, dy: h * 0.62, dz: r * 0.22, s: r * 0.65 },
      { dx: r * 0.34, dy: h * 0.66, dz: -r * 0.18, s: r * 0.68 },
      { dx: 0, dy: h * 0.79, dz: 0, s: r * 0.82 },
    ];
    for (let i = 0; i < limbOffsets.length; i++) {
      const lobe = limbOffsets[i];
      const lobeGeo = new THREE.IcosahedronGeometry(lobe.s, 1);
      lobeGeo.scale(1.0, 0.82, 1.0);
      const lobeMesh = new THREE.Mesh(lobeGeo, foliageMat);
      lobeMesh.position.set(lobe.dx, lobe.dy, lobe.dz);
      group.add(lobeMesh);
    }
  }

  return group;
}

export function buildScannerRig(platform: ScanPlatform): THREE.Group {
  const rig = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.32 });
  const anodizedBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.6, roughness: 0.28 });
  const goldFoil = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.88, roughness: 0.24 });
  const lensGlass = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.65,
    roughness: 0.1,
    metalness: 0.2,
  });

  if (platform === 'tls') {
    const legGeo = new THREE.CylinderGeometry(0.032, 0.022, 1.48, 8);
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(legGeo, darkMetal);
      leg.position.set(Math.cos(angle) * 0.36, 0.68, Math.sin(angle) * 0.36);
      leg.rotation.z = Math.cos(angle) * 0.32;
      leg.rotation.x = -Math.sin(angle) * 0.32;
      rig.add(leg);
    }
    const tribrach = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.1, 12), anodizedBlue);
    tribrach.position.y = 1.38;
    rig.add(tribrach);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.22), darkMetal);
    body.position.y = 1.62;
    rig.add(body);

    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 12), lensGlass);
    turret.rotation.z = Math.PI / 2;
    turret.position.y = 1.72;
    rig.add(turret);
  } else if (platform === 'als') {
    // Taper fuselage cleanly from front (+X, r=0.38) toward tail (-X, r=0.22)
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.22, 4.6, 14), darkMetal);
    fuselage.rotation.z = -Math.PI / 2;
    rig.add(fuselage);

    // Pointed forward nose cone extending along +X
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.25, 14), anodizedBlue);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = 2.925;
    rig.add(nose);

    // Cockpit windshield / canopy near forward fuselage (+X)
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, 0.44), lensGlass);
    cockpit.position.set(1.25, 0.34, 0);
    rig.add(cockpit);

    // Main wings + twin forward-facing engine nacelles
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 6.4), darkMetal);
    wing.position.set(0.35, 0.08, 0);
    rig.add(wing);

    for (const side of [-1, 1]) {
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 10), darkMetal);
      nacelle.rotation.z = -Math.PI / 2;
      nacelle.position.set(0.45, -0.02, side * 1.45);
      rig.add(nacelle);

      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 10), anodizedBlue);
      spinner.rotation.z = -Math.PI / 2;
      spinner.position.set(1.07, -0.02, side * 1.45);
      rig.add(spinner);
    }

    // Rear horizontal stabilizer & vertical tail fin at -X
    const tailStabilizer = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 2.4), darkMetal);
    tailStabilizer.position.set(-1.98, 0.08, 0);
    rig.add(tailStabilizer);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.08), anodizedBlue);
    tailFin.position.set(-1.98, 0.54, 0);
    rig.add(tailFin);

    const sensorPod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.35, 12), lensGlass);
    sensorPod.position.set(0.35, -0.45, 0);
    rig.add(sensorPod);
  } else {
    const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.6, 8), goldFoil);
    rig.add(bus);

    const solarMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.7, roughness: 0.25 });
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 1.3), solarMat);
    leftWing.position.x = -2.85;
    rig.add(leftWing);

    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 1.3), solarMat);
    rightWing.position.x = 2.85;
    rig.add(rightWing);

    const telescope = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 0.85, 16), darkMetal);
    telescope.position.y = -1.1;
    rig.add(telescope);

    const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 16), lensGlass);
    optic.position.y = -1.52;
    rig.add(optic);
  }

  return rig;
}

export function buildDroneRig(altitudeM: number): THREE.Group {
  if (altitudeM > 200) {
    return buildScannerRig('als');
  }
  const rig = new THREE.Group();
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.72, roughness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.55, roughness: 0.25 });
  const rotorMat = new THREE.MeshBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const podGlass = new THREE.MeshPhysicalMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.7,
    roughness: 0.12,
    metalness: 0.2,
  });

  // Central UAV chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.9), carbonMat);
  rig.add(chassis);

  const battery = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 0.58), accentMat);
  battery.position.y = 0.25;
  rig.add(battery);

  // Under-slung spinning LiDAR laser puck
  const lidarPod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.36, 16), podGlass);
  lidarPod.position.y = -0.34;
  rig.add(lidarPod);

  // 4 quadcopter arms & rotor discs
  const armAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (const ang of armAngles) {
    const ax = Math.cos(ang) * 1.15;
    const az = Math.sin(ang) * 1.15;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8), carbonMat);
    arm.position.set(ax * 0.5, 0.06, az * 0.5);
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = -ang;
    rig.add(arm);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 10), accentMat);
    motor.position.set(ax, 0.14, az);
    rig.add(motor);

    const rotor = new THREE.Mesh(new THREE.CircleGeometry(0.62, 18), rotorMat);
    rotor.rotation.x = -Math.PI / 2;
    rotor.position.set(ax, 0.25, az);
    rig.add(rotor);
  }

  return rig;
}

export interface PointCloudBufferData {
  positions: Float32Array;
  normalizedHeights: Float32Array;
  classifications: Uint8Array; // 1=Ground, 2=LowVeg/Misclassified, 3=Canopy, 4=Stem, 5=Building
  returnNumbers: Uint8Array;
  objectIds: Uint16Array;
  intensities: Float32Array;
  count: number;
  metrics: SceneMetrics;
}

function isOccludedFromStation(
  px: number,
  py: number,
  pz: number,
  sx: number,
  sy: number,
  sz: number,
  objects: SceneObjectRecord[],
  skipId: number,
): boolean {
  const vx = px - sx;
  const vz = pz - sz;
  const distSq = vx * vx + vz * vz;
  if (distSq < 1.0) return false;
  const dist = Math.sqrt(distSq);
  const dirX = vx / dist;
  const dirZ = vz / dist;

  for (const obj of objects) {
    if (obj.id === skipId || obj.status2021 === 'windthrow') continue;
    const tx = obj.x - sx;
    const tz = obj.z - sz;
    const proj = tx * dirX + tz * dirZ;
    if (proj <= 0.4 || proj >= dist - 0.35) continue;

    const perpX = tx - dirX * proj;
    const perpZ = tz - dirZ * proj;
    const perpDistSq = perpX * perpX + perpZ * perpZ;
    const occRadius =
      obj.kind === 'building'
        ? Math.max(obj.widthM ?? 8, obj.depthM ?? 8) * 0.48
        : Math.max(0.24, ((obj.dbhCm ?? 32) / 200) * 1.45);
    const heightAtObj = sy + ((py - sy) * proj) / dist;
    const maxBlockH = obj.kind === 'building' ? obj.groundY + obj.heightM : obj.groundY + obj.heightM * 0.72;
    if (perpDistSq < occRadius * occRadius && heightAtObj <= maxBlockH) {
      return true;
    }
  }
  return false;
}

export function generatePointCloudData(options: {
  dataset: DatasetId;
  platform: ScanPlatform;
  tlsStationMode: TlsStationMode;
  tlsCustomIds?: number[];
  dronePattern?: DroneFlightPattern;
  droneSpacingM?: number;
  droneAltitudeM?: number;
  year: DynamicsYear;
  groundSlopeThreshold: number;
  normalizedMode: boolean;
}): PointCloudBufferData {
  const {
    dataset,
    platform,
    tlsStationMode,
    tlsCustomIds,
    dronePattern = 'ns',
    droneSpacingM = 14,
    droneAltitudeM = 120,
    year,
    groundSlopeThreshold,
    normalizedMode,
  } = options;
  const objects = generateSceneObjects(dataset, year);
  const seedBase =
    (dataset === 'forest' ? 1000 : dataset === 'urban' ? 2000 : dataset === 'rainforest' ? 3000 : 4000) +
    (platform === 'tls' ? 104729 : platform === 'als' ? 224737 : 350377);
  const rng = createRng(seedBase);

  const posList: number[] = [];
  const hNormList: number[] = [];
  const classList: number[] = [];
  const retList: number[] = [];
  const objIdList: number[] = [];
  const intList: number[] = [];

  const pushPoint = (
    x: number,
    worldY: number,
    z: number,
    cls: number,
    retNum: number,
    objectId: number,
    intensity: number,
  ) => {
    const gY = groundHeightAt(x, z, dataset);
    const hNorm = Math.max(0, worldY - gY);
    const displayY = normalizedMode ? hNorm : worldY;
    posList.push(x, displayY, z);
    hNormList.push(hNorm);
    classList.push(cls);
    retList.push(retNum);
    objIdList.push(objectId);
    intList.push(intensity);
  };

  let groundPts = 0;
  let totalTrueGroundCandidates = 0;
  let correctlyClassifiedGround = 0;

  // Helper to classify a ground candidate using the user's Ground Filter Slope Threshold
  const classifyGroundCandidate = (gx: number, gz: number, isUnderstoryNoise: boolean) => {
    const slope = terrainSlopeAt(gx, gz, dataset);
    totalTrueGroundCandidates++;
    if (isUnderstoryNoise) {
      return groundSlopeThreshold >= 0.62 ? 1 : 2;
    }
    const thresholdAdjusted = groundSlopeThreshold * 0.72;
    if (slope > thresholdAdjusted + 0.08) {
      return 2;
    }
    correctlyClassifiedGround++;
    return 1;
  };

  const trees = objects.filter((o) => o.kind === 'tree');
  const buildings = objects.filter((o) => o.kind === 'building');
  let activeTlsCount = 1;

  if (platform === 'tls') {
    const activeStations = getActiveTlsStations(tlsStationMode, tlsCustomIds);
    activeTlsCount = activeStations.length;
    const isVisibleFromAnyStation = (px: number, py: number, pz: number, objId: number) => {
      for (const st of activeStations) {
        const sy = groundHeightAt(st.x, st.z, dataset) + 1.65;
        if (!isOccludedFromStation(px, py, pz, st.x, sy, st.z, objects, objId)) {
          return true;
        }
      }
      return false;
    };

    // Ultra-dense radial scan ground rings around TLS tripod stations
    const groundTarget = 22000 + Math.min(activeStations.length, 5) * 6000;
    for (let i = 0; i < groundTarget; i++) {
      const st = activeStations[i % activeStations.length];
      const ang = rng() * Math.PI * 2;
      const rad = 0.8 + Math.pow(rng(), 0.82) * 34;
      const gx = st.x + Math.cos(ang) * rad;
      const gz = st.z + Math.sin(ang) * rad;
      if (Math.abs(gx) > PLOT_HALF_SIZE || Math.abs(gz) > PLOT_HALF_SIZE) continue;

      if (
        buildings.some(
          (b) =>
            Math.abs(gx - b.x) < (b.widthM ?? 10) * 0.5 &&
            Math.abs(gz - b.z) < (b.depthM ?? 10) * 0.5,
        )
      ) {
        continue;
      }

      const gy = groundHeightAt(gx, gz, dataset) + (rng() - 0.5) * 0.045;
      if (!isVisibleFromAnyStation(gx, gy + 0.1, gz, 0)) continue;
      const isUnderstory = dataset !== 'urban' && rng() < (dataset === 'rainforest' ? 0.18 : 0.07);
      const yFinal = isUnderstory ? gy + 0.25 + rng() * 0.65 : gy;
      const cls = classifyGroundCandidate(gx, gz, isUnderstory);
      if (cls === 1) groundPts++;
      pushPoint(gx, yFinal, gz, cls, 1, 0, cls === 1 ? 0.45 + rng() * 0.2 : 0.56);
    }

    // Urban Buildings in TLS: Ultra-dense vertical facades & architectural mullions
    for (const b of buildings) {
      const w = b.widthM ?? 10;
      const d = b.depthM ?? 10;
      const facadePts = 5400;
      for (let k = 0; k < facadePts; k++) {
        const face = Math.floor(rng() * 4);
        let px = b.x;
        let pz = b.z;
        if (face === 0) {
          px = b.x + w * 0.5;
          pz = b.z + (rng() - 0.5) * d;
        } else if (face === 1) {
          px = b.x - w * 0.5;
          pz = b.z + (rng() - 0.5) * d;
        } else if (face === 2) {
          pz = b.z + d * 0.5;
          px = b.x + (rng() - 0.5) * w;
        } else {
          pz = b.z - d * 0.5;
          px = b.x + (rng() - 0.5) * w;
        }
        const py = b.groundY + rng() * b.heightM;
        if (isVisibleFromAnyStation(px, py, pz, b.id)) {
          pushPoint(px, py, pz, 5, 1, b.id, 0.72 + rng() * 0.22);
        }
      }
    }

    // Trees in TLS: Ultra-dense stems, metrology breast-height ring, primary branches & foliage
    for (const tree of trees) {
      if (tree.status2021 === 'windthrow') {
        for (let k = 0; k < 1100; k++) {
          const t = rng() * 9.0;
          const a = rng() * Math.PI * 2;
          const px = tree.x + t;
          const pz = tree.z + Math.sin(a) * 0.22;
          const py = groundHeightAt(px, pz, dataset) + 0.28 + Math.cos(a) * 0.22;
          if (isVisibleFromAnyStation(px, py, pz, tree.id)) {
            pushPoint(px, py, pz, 4, 1, tree.id, 0.54);
          }
        }
        continue;
      }

      const dbhCm = tree.dbhCm ?? 32;
      const stemH = tree.heightM * 0.68;
      const fullStemPoints = tree.label === 'Sapling' ? 950 : 2800;

      // Full-height dense stem cylinder
      for (let k = 0; k < fullStemPoints; k++) {
        const hLocal = Math.pow(rng(), 0.92) * stemH;
        const py = tree.groundY + hLocal;
        const rLocal = stemRadiusAtHeight(dbhCm, tree.heightM, hLocal);
        const theta = rng() * Math.PI * 2;
        const radialNoise = (rng() - 0.5) * 0.016;
        const px = tree.x + Math.cos(theta) * (rLocal + radialNoise);
        const pz = tree.z + Math.sin(theta) * (rLocal + radialNoise);

        let visibleSide = false;
        for (const st of activeStations) {
          const dot = Math.cos(theta) * (st.x - tree.x) + Math.sin(theta) * (st.z - tree.z);
          if (dot > -0.18) {
            const sy = groundHeightAt(st.x, st.z, dataset) + 1.65;
            if (!isOccludedFromStation(px, py, pz, st.x, sy, st.z, objects, tree.id)) {
              visibleSide = true;
              break;
            }
          }
        }
        if (!visibleSide) continue;
        pushPoint(px, py, pz, 4, 1, tree.id, 0.54 + rng() * 0.18);
      }

      // Dedicated ultra-dense TLS lower-bole metrology band (0.35 m - 3.25 m above ground) for DBH fitting
      const dbhBandPoints = tree.label === 'Sapling' ? 320 : 950;
      for (let k = 0; k < dbhBandPoints; k++) {
        const hLocal = 0.35 + rng() * 2.9;
        const py = tree.groundY + hLocal;
        const rLocal = stemRadiusAtHeight(dbhCm, tree.heightM, hLocal);
        const theta = rng() * Math.PI * 2;
        const radialNoise = (rng() - 0.5) * 0.014;
        const px = tree.x + Math.cos(theta) * (rLocal + radialNoise);
        const pz = tree.z + Math.sin(theta) * (rLocal + radialNoise);

        let visibleSide = false;
        for (const st of activeStations) {
          const dot = Math.cos(theta) * (st.x - tree.x) + Math.sin(theta) * (st.z - tree.z);
          if (dot > -0.15) {
            const sy = groundHeightAt(st.x, st.z, dataset) + 1.65;
            if (!isOccludedFromStation(px, py, pz, st.x, sy, st.z, objects, tree.id)) {
              visibleSide = true;
              break;
            }
          }
        }
        if (!visibleSide) continue;
        pushPoint(px, py, pz, 4, 1, tree.id, 0.58 + rng() * 0.16);
      }

      // Primary branch limbs radiating from upper bole in TLS
      if (tree.label !== 'Sapling') {
        const limbCount = 4;
        for (let bIdx = 0; bIdx < limbCount; bIdx++) {
          const baseAz = (bIdx * Math.PI * 2) / limbCount + (tree.id % 5) * 0.4;
          const startH = tree.heightM * (0.44 + bIdx * 0.07);
          const limbLen = (tree.crownRadiusM ?? 3.2) * 0.85;
          for (let k = 0; k < 75; k++) {
            const u = rng();
            const px = tree.x + Math.cos(baseAz) * (u * limbLen) + (rng() - 0.5) * 0.06;
            const pz = tree.z + Math.sin(baseAz) * (u * limbLen) + (rng() - 0.5) * 0.06;
            const py = tree.groundY + startH + u * (tree.heightM * 0.18) + (rng() - 0.5) * 0.05;
            if (isVisibleFromAnyStation(px, py, pz, tree.id)) {
              pushPoint(px, py, pz, 4, 1, tree.id, 0.50);
            }
          }
        }
      }

      // Dense underside & interior foliage returns in TLS
      const crownPts = tree.label === 'Sapling' ? 750 : 2300;
      const crownBase = tree.heightM * 0.4;
      const crownR = tree.crownRadiusM ?? 3.2;
      for (let k = 0; k < crownPts; k++) {
        const hFrac = Math.pow(rng(), 1.28);
        const py = tree.groundY + crownBase + hFrac * (tree.heightM - crownBase);
        const taper =
          tree.label === 'Spruce' || tree.label === 'Pine'
            ? (1 - hFrac * 0.85) * crownR
            : Math.sin(Math.PI * (0.15 + hFrac * 0.8)) * crownR;
        const rLocal = Math.sqrt(rng()) * taper;
        const theta = rng() * Math.PI * 2;
        const px = tree.x + Math.cos(theta) * rLocal;
        const pz = tree.z + Math.sin(theta) * rLocal;

        if (!isVisibleFromAnyStation(px, py, pz, tree.id)) continue;
        pushPoint(px, py, pz, 3, hFrac > 0.65 ? 2 : 1, tree.id, 0.62 + rng() * 0.25);
      }
    }
  } else if (platform === 'als') {
    // Airborne / UAV Drone Laser Scanning with configurable Pattern, Altitude & Line Spacing
    const densityFactor = droneAltitudeM <= 60 ? 1.25 : droneAltitudeM <= 160 ? 1.0 : 0.68;
    const crosshatchBoost = dronePattern === 'crosshatch' ? 1.25 : 1.0;
    const gridSteps = Math.round(126 * Math.sqrt(densityFactor));
    const swathHalfW = droneAltitudeM <= 60 ? 7.2 : droneAltitudeM <= 160 ? 11.5 : 22.0;

    // Generate flight line centers for coverage gap modeling when low altitude + wide spacing
    const bound = 22;
    const lineCount = Math.max(2, Math.round((bound * 2) / droneSpacingM) + 1);
    const lineCoords: number[] = [];
    for (let li = 0; li < lineCount; li++) {
      lineCoords.push(-bound + (li / (lineCount - 1)) * (bound * 2));
    }

    const inDroneSwath = (px: number, pz: number) => {
      if (dronePattern === 'crosshatch' || droneAltitudeM > 200) return true;
      const coord = dronePattern === 'ns' ? px : pz;
      for (const lc of lineCoords) {
        if (Math.abs(coord - lc) <= swathHalfW) return true;
      }
      return false;
    };

    for (let gxIdx = 0; gxIdx < gridSteps; gxIdx++) {
      for (let gzIdx = 0; gzIdx < gridSteps; gzIdx++) {
        const gx = -PLOT_HALF_SIZE + ((gxIdx + rng()) / gridSteps) * (PLOT_HALF_SIZE * 2);
        const gz = -PLOT_HALF_SIZE + ((gzIdx + rng()) / gridSteps) * (PLOT_HALF_SIZE * 2);
        if (!inDroneSwath(gx, gz)) continue;

        const hitBldg = buildings.find(
          (b) =>
            Math.abs(gx - b.x) < (b.widthM ?? 10) * 0.5 &&
            Math.abs(gz - b.z) < (b.depthM ?? 10) * 0.5,
        );
        if (hitBldg) {
          const isHvac =
            Math.abs(gx - (hitBldg.x + (hitBldg.widthM ?? 10) * 0.18)) < (hitBldg.widthM ?? 10) * 0.14 &&
            Math.abs(gz - (hitBldg.z - (hitBldg.depthM ?? 10) * 0.15)) < (hitBldg.depthM ?? 10) * 0.13;
          const roofY = hitBldg.groundY + hitBldg.heightM + (isHvac ? 1.05 : 0);
          pushPoint(
            gx,
            roofY,
            gz,
            hitBldg.status2026 === 'green-roof' && !isHvac ? 3 : 5,
            1,
            hitBldg.id,
            0.86 + rng() * 0.12,
          );
          continue;
        }

        let canopyCover = 0;
        let coveringTree: SceneObjectRecord | null = null;
        for (const t of trees) {
          if (t.status2021 === 'windthrow') continue;
          const d = Math.hypot(gx - t.x, gz - t.z);
          const cr = t.crownRadiusM ?? 3.2;
          if (d < cr) {
            canopyCover = Math.max(canopyCover, 1 - d / cr);
            coveringTree = t;
          }
        }

        const laiK = dataset === 'rainforest' ? 2.65 : dataset === 'alpine' ? 0.9 : 1.45;
        const groundProb = Math.exp(-laiK * canopyCover);
        if (rng() < groundProb) {
          const isLowVeg =
            dataset !== 'urban' && rng() < (dataset === 'rainforest' ? 0.24 : 0.12);
          const gy =
            groundHeightAt(gx, gz, dataset) + (isLowVeg ? 0.25 + rng() * 0.75 : (rng() - 0.5) * 0.07);
          const retNum = coveringTree ? 3 : 1;
          const cls = classifyGroundCandidate(gx, gz, isLowVeg);
          if (cls === 1) groundPts++;
          pushPoint(gx, gy, gz, cls, retNum, 0, cls === 1 ? 0.4 + rng() * 0.2 : 0.55);
        }
      }
    }

    // Crisp building edge walls in ALS / Crosshatch UAV
    const facadeMult = dronePattern === 'crosshatch' ? 1.35 : 0.95;
    for (const b of buildings) {
      const w = b.widthM ?? 10;
      const d = b.depthM ?? 10;
      const wallPts = Math.round(580 * densityFactor * facadeMult);
      for (let k = 0; k < wallPts; k++) {
        const side = k % 4;
        const px = side < 2 ? b.x + (side === 0 ? 0.5 : -0.5) * w : b.x + (rng() - 0.5) * w;
        const pz = side >= 2 ? b.z + (side === 2 ? 0.5 : -0.5) * d : b.z + (rng() - 0.5) * d;
        if (!inDroneSwath(px, pz)) continue;
        const py = b.groundY + (0.25 + rng() * 0.75) * b.heightM;
        pushPoint(px, py, pz, 5, 1, b.id, 0.62);
      }
    }

    // Dense Upper & Mid Canopy + sparse stem echoes in ALS
    for (const tree of trees) {
      if (tree.status2021 === 'windthrow') {
        for (let k = 0; k < 200; k++) {
          const px = tree.x + rng() * 9.0;
          const pz = tree.z + (rng() - 0.5) * 0.45;
          if (!inDroneSwath(px, pz)) continue;
          const py = groundHeightAt(px, pz, dataset) + 0.35;
          pushPoint(px, py, pz, 2, 1, tree.id, 0.48);
        }
        continue;
      }

      const baseCrownCount = tree.label === 'Sapling' ? 400 : dataset === 'rainforest' ? 1650 : 1200;
      const crownCount = Math.round(baseCrownCount * densityFactor * crosshatchBoost);
      const crownBase = tree.heightM * 0.38;
      const crownR = tree.crownRadiusM ?? 3.2;
      for (let k = 0; k < crownCount; k++) {
        const hFrac = Math.pow(rng(), 0.52);
        const py = tree.groundY + crownBase + hFrac * (tree.heightM - crownBase);
        const maxR =
          tree.label === 'Spruce' || tree.label === 'Pine'
            ? (1 - hFrac * 0.88) * crownR
            : Math.sin(Math.PI * (0.18 + hFrac * 0.78)) * crownR;
        const rLocal = Math.pow(rng(), 0.65) * maxR;
        const theta = rng() * Math.PI * 2;
        const px = tree.x + Math.cos(theta) * rLocal;
        const pz = tree.z + Math.sin(theta) * rLocal;
        if (!inDroneSwath(px, pz)) continue;
        const retNum = hFrac > 0.72 ? 1 : hFrac > 0.35 ? 2 : 3;
        pushPoint(px, py, pz, 3, retNum, tree.id, 0.68 + rng() * 0.25);
      }

      const sparseStem = Math.round((tree.label === 'Sapling' ? 16 : 80) * densityFactor * crosshatchBoost);
      for (let k = 0; k < sparseStem; k++) {
        const py = tree.groundY + (0.08 + rng() * 0.58) * tree.heightM;
        const px = tree.x + (rng() - 0.5) * 0.35;
        const pz = tree.z + (rng() - 0.5) * 0.35;
        if (!inDroneSwath(px, pz)) continue;
        pushPoint(px, py, pz, 4, 2, tree.id, 0.44);
      }
    }

    // Sort ALS points along serpentine drone flight path for 60fps real-time progressive swath reveal!
    const totalPts = posList.length / 3;
    if (totalPts > 0) {
      const stripScore = new Float32Array(totalPts);
      const spacing = Math.max(4, droneSpacingM);
      for (let i = 0; i < totalPts; i++) {
        const px = posList[i * 3];
        const pz = posList[i * 3 + 2];
        if (dronePattern === 'crosshatch') {
          if (i % 2 === 0) {
            const lineIdx = Math.round((px + bound) / spacing);
            const along = lineIdx % 2 === 0 ? pz + bound : bound - pz;
            stripScore[i] = lineIdx * 100 + along;
          } else {
            const lineIdx = Math.round((pz + bound) / spacing);
            const along = lineIdx % 2 === 0 ? px + bound : bound - px;
            stripScore[i] = 100000 + lineIdx * 100 + along;
          }
        } else if (dronePattern === 'ew') {
          const lineIdx = Math.round((pz + bound) / spacing);
          const along = lineIdx % 2 === 0 ? px + bound : bound - px;
          stripScore[i] = lineIdx * 100 + along;
        } else {
          const lineIdx = Math.round((px + bound) / spacing);
          const along = lineIdx % 2 === 0 ? pz + bound : bound - pz;
          stripScore[i] = lineIdx * 100 + along;
        }
      }
      const order = new Uint32Array(totalPts);
      for (let i = 0; i < totalPts; i++) order[i] = i;
      order.sort((a, b) => stripScore[a] - stripScore[b]);

      const sPos = new Float32Array(totalPts * 3);
      const sH = new Float32Array(totalPts);
      const sCls = new Uint8Array(totalPts);
      const sRet = new Uint8Array(totalPts);
      const sOid = new Uint16Array(totalPts);
      const sInt = new Float32Array(totalPts);
      for (let k = 0; k < totalPts; k++) {
        const src = order[k];
        sPos[k * 3] = posList[src * 3];
        sPos[k * 3 + 1] = posList[src * 3 + 1];
        sPos[k * 3 + 2] = posList[src * 3 + 2];
        sH[k] = hNormList[src];
        sCls[k] = classList[src];
        sRet[k] = retList[src];
        sOid[k] = objIdList[src];
        sInt[k] = intList[src];
      }
      posList.length = 0;
      for (let i = 0; i < sPos.length; i++) posList.push(sPos[i]);
      hNormList.length = 0;
      for (let i = 0; i < sH.length; i++) hNormList.push(sH[i]);
      classList.length = 0;
      for (let i = 0; i < sCls.length; i++) classList.push(sCls[i]);
      retList.length = 0;
      for (let i = 0; i < sRet.length; i++) retList.push(sRet[i]);
      objIdList.length = 0;
      for (let i = 0; i < sOid.length; i++) objIdList.push(sOid[i]);
      intList.length = 0;
      for (let i = 0; i < sInt.length; i++) intList.push(sInt[i]);
    }
  } else {
    // Spaceborne LiDAR (GEDI): Full-waveform 25 m footprints — NO discrete 3D point cloud!
  }

  const count = posList.length / 3;
  const positions = new Float32Array(posList);
  const normalizedHeights = new Float32Array(hNormList);
  const classifications = new Uint8Array(classList);
  const returnNumbers = new Uint8Array(retList);
  const objectIds = new Uint16Array(objIdList);
  const intensities = new Float32Array(intList);

  const areaM2 = PLOT_HALF_SIZE * 2 * (PLOT_HALF_SIZE * 2);
  let sumH = 0;
  let maxH = 0;
  let aboveGroundCount = 0;
  for (let i = 0; i < count; i++) {
    const h = normalizedHeights[i];
    if (h > maxH) maxH = h;
    if (classifications[i] >= 3) {
      sumH += h;
      aboveGroundCount++;
    }
  }

  const gediFootprints = platform === 'spaceborne' ? generateGediFootprints(dataset, year) : [];
  if (platform === 'spaceborne' && gediFootprints.length > 0) {
    maxH = gediFootprints.reduce((m, fp) => Math.max(m, fp.rh98M), 0);
    sumH = gediFootprints.reduce((acc, fp) => acc + fp.rh50M, 0);
    aboveGroundCount = gediFootprints.length;
  }

  const totalAgbKg = trees.reduce((acc, t) => acc + (t.agbKg ?? 0), 0);
  const plotHa = areaM2 / 10000;
  const agbMgHa = totalAgbKg / 1000 / plotHa;
  const carbonMgHa = agbMgHa * 0.47;

  const stemCompletenessPct =
    platform === 'tls'
      ? activeTlsCount >= 8
        ? 98
        : activeTlsCount >= 4
          ? 96
          : tlsStationMode === 'all' || activeTlsCount === 3
            ? 94
            : activeTlsCount === 2
              ? 74
              : tlsStationMode === 'b'
                ? 51
                : tlsStationMode === 'c'
                  ? 47
                  : 49
      : platform === 'als'
        ? dronePattern === 'crosshatch'
          ? 24
          : 14
        : 0;

  const groundFilterScorePct =
    totalTrueGroundCandidates > 0
      ? Math.round((correctlyClassifiedGround / totalTrueGroundCandidates) * 100)
      : 100;

  const metrics: SceneMetrics = {
    pointCount: count,
    pointDensityPtsM2:
      platform === 'tls'
        ? Math.round(count / areaM2) * 140
        : platform === 'als'
          ? Math.round((count / areaM2) * (droneAltitudeM <= 60 ? 3.2 : droneAltitudeM <= 160 ? 1.8 : 1.0))
          : 0,
    meanCanopyHeightM: aboveGroundCount > 0 ? Number((sumH / aboveGroundCount).toFixed(1)) : 0,
    maxCanopyHeightM: Number(maxH.toFixed(1)),
    groundReturnPct:
      platform === 'spaceborne'
        ? 100
        : count > 0
          ? Number(((groundPts / count) * 100).toFixed(1))
          : 0,
    stemCompletenessPct,
    segmentedObjectsCount: objects.filter((o) => o.status2021 !== 'windthrow').length,
    agbMgHa: Number(agbMgHa.toFixed(1)),
    carbonMgHa: Number(carbonMgHa.toFixed(1)),
    buildingCount: buildings.length,
    groundFilterScorePct,
    gediShotCount: gediFootprints.length,
  };

  return {
    positions,
    normalizedHeights,
    classifications,
    returnNumbers,
    objectIds,
    intensities,
    count,
    metrics,
  };
}

/**
 * Extracts a horizontal stem cross-section slice from the actual TLS 3D point cloud
 * and fits a cylinder circle via mean-centered Kåsa algebraic least squares.
 */
export function measureTlsStemDiameter(
  pcData: PointCloudBufferData,
  tree: SceneObjectRecord,
  sliceHeightM: number,
  sliceThicknessM: number,
): TlsStemMeasurement {
  const halfThick = sliceThicknessM * 0.5;
  const slicePoints: TlsStemSlicePoint[] = [];

  for (let i = 0; i < pcData.count; i++) {
    if (pcData.objectIds[i] !== tree.id) continue;
    if (pcData.classifications[i] !== 4) continue; // Stem returns only
    const h = pcData.normalizedHeights[i];
    if (Math.abs(h - sliceHeightM) <= halfThick) {
      slicePoints.push({
        x: pcData.positions[i * 3] - tree.x,
        z: pcData.positions[i * 3 + 2] - tree.z,
      });
    }
  }

  const trueRadiusAtSlice = stemRadiusAtHeight(tree.dbhCm ?? 32, tree.heightM, sliceHeightM);
  const trueDbhCm = Number((trueRadiusAtSlice * 200).toFixed(1));

  if (slicePoints.length < 4) {
    return {
      treeId: tree.id,
      species: tree.label,
      sliceHeightM,
      sliceThicknessM,
      slicePoints,
      fittedCenterX: 0,
      fittedCenterZ: 0,
      estimatedDbhCm: 0,
      trueDbhCm,
      errorCm: 0,
      rmseMm: 0,
      angularCoverageDeg: 0,
      basalAreaM2: 0,
      estimatedTreeAgbKg: 0,
      pointCountInSlice: slicePoints.length,
    };
  }

  // Mean-centered Kåsa algebraic circle least-squares fit
  let meanX = 0;
  let meanZ = 0;
  for (const p of slicePoints) {
    meanX += p.x;
    meanZ += p.z;
  }
  meanX /= slicePoints.length;
  meanZ /= slicePoints.length;

  let suu = 0;
  let svv = 0;
  let suv = 0;
  let suuu = 0;
  let svvv = 0;
  let suvv = 0;
  let svuu = 0;

  for (const p of slicePoints) {
    const u = p.x - meanX;
    const v = p.z - meanZ;
    const uu = u * u;
    const vv = v * v;
    suu += uu;
    svv += vv;
    suv += u * v;
    suuu += u * uu;
    svvv += v * vv;
    suvv += u * vv;
    svuu += v * uu;
  }

  const det = suu * svv - suv * suv;
  const rhs1 = 0.5 * (suuu + suvv);
  const rhs2 = 0.5 * (svvv + svuu);

  let uc = 0;
  let vc = 0;
  let fittedRadiusM = trueRadiusAtSlice;
  let fittedCenterX = 0;
  let fittedCenterZ = 0;

  if (Math.abs(det) > 1e-10) {
    uc = (rhs1 * svv - rhs2 * suv) / det;
    vc = (suu * rhs2 - suv * rhs1) / det;
    const rSq = uc * uc + vc * vc + (suu + svv) / slicePoints.length;
    const rawR = Math.sqrt(Math.max(1e-6, rSq));
    // Guard extreme degenerate fits when tiny heavily-occluded arc is scanned
    if (rawR > 0.025 && rawR < 1.35) {
      fittedRadiusM = rawR;
      fittedCenterX = meanX + uc;
      fittedCenterZ = meanZ + vc;
    }
  }

  // Compute radial RMSE in mm and 10°-bin angular coverage around fitted center
  let sumSqErr = 0;
  const sectors = new Uint8Array(36);
  for (const p of slicePoints) {
    const dx = p.x - fittedCenterX;
    const dz = p.z - fittedCenterZ;
    const rDist = Math.hypot(dx, dz);
    const diff = rDist - fittedRadiusM;
    sumSqErr += diff * diff;

    let ang = Math.atan2(dz, dx);
    if (ang < 0) ang += Math.PI * 2;
    const bin = Math.min(35, Math.floor((ang / (Math.PI * 2)) * 36));
    sectors[bin] = 1;
  }

  let coveredBins = 0;
  for (let b = 0; b < 36; b++) coveredBins += sectors[b];
  const angularCoverageDeg = Math.round((coveredBins / 36) * 360);
  const rmseMm = Number((Math.sqrt(sumSqErr / slicePoints.length) * 1000).toFixed(1));
  const estimatedDbhCm = Number((fittedRadiusM * 200).toFixed(1));
  const errorCm = Number((estimatedDbhCm - trueDbhCm).toFixed(1));
  const basalAreaM2 = Number((Math.PI * fittedRadiusM * fittedRadiusM).toFixed(4));

  const woodDensity =
    tree.label === 'Oak' || tree.label === 'Emergent'
      ? 0.65
      : tree.label === 'Birch' || tree.label === 'Subcanopy'
        ? 0.58
        : 0.46;
  const estimatedTreeAgbKg = Number(
    (0.0673 * Math.pow(woodDensity * estimatedDbhCm * estimatedDbhCm * tree.heightM, 0.976)).toFixed(1),
  );

  return {
    treeId: tree.id,
    species: tree.label,
    sliceHeightM,
    sliceThicknessM,
    slicePoints,
    fittedCenterX: Number(fittedCenterX.toFixed(4)),
    fittedCenterZ: Number(fittedCenterZ.toFixed(4)),
    estimatedDbhCm,
    trueDbhCm,
    errorCm,
    rmseMm,
    angularCoverageDeg,
    basalAreaM2,
    estimatedTreeAgbKg,
    pointCountInSlice: slicePoints.length,
  };
}

const GEDI_SHOT_CENTERS: { id: number; cx: number; cz: number; label: string }[] = [
  { id: 1, cx: -13, cz: -15, label: 'Shot #1 · Track A' },
  { id: 2, cx: -11, cz: -2, label: 'Shot #2 · Track A' },
  { id: 3, cx: -9, cz: 11, label: 'Shot #3 · Track A' },
  { id: 4, cx: 9, cz: -14, label: 'Shot #4 · Track B' },
  { id: 5, cx: 11, cz: -1, label: 'Shot #5 · Track B' },
  { id: 6, cx: 13, cz: 12, label: 'Shot #6 · Track B' },
];

export function generateGediFootprints(
  dataset: DatasetId,
  year: DynamicsYear,
): GediFootprintData[] {
  const objects = generateSceneObjects(dataset, year);
  const trees = objects.filter((o) => o.kind === 'tree' && o.status2021 !== 'windthrow');
  const buildings = objects.filter((o) => o.kind === 'building');
  const radiusM = 5.5; // Scaled representation of 25 m GEDI footprint diameter on 52 m plot

  return GEDI_SHOT_CENTERS.map((shot) => {
    const centerGroundY = groundHeightAt(shot.cx, shot.cz, dataset);

    // Sample terrain relief across the 25 m footprint to capture slope pulse broadening
    let minG = centerGroundY;
    let maxG = centerGroundY;
    const sampleOffsets = [-radiusM * 0.75, 0, radiusM * 0.75];
    for (const ox of sampleOffsets) {
      for (const oz of sampleOffsets) {
        if (Math.hypot(ox, oz) <= radiusM) {
          const gy = groundHeightAt(shot.cx + ox, shot.cz + oz, dataset);
          if (gy < minG) minG = gy;
          if (gy > maxG) maxG = gy;
        }
      }
    }
    const terrainSpread = maxG - minG;
    const groundSigma = Math.max(0.75, 0.55 + terrainSpread * 0.42);

    const intersectingTrees = trees
      .map((t) => {
        const d = Math.hypot(t.x - shot.cx, t.z - shot.cz);
        const cr = t.crownRadiusM ?? 3.2;
        const reach = radiusM + cr * 0.65;
        if (d > reach) return null;
        const weight = THREE.MathUtils.clamp(1 - d / (reach + 0.5), 0.18, 1.0);
        return { tree: t, weight };
      })
      .filter((x): x is { tree: SceneObjectRecord; weight: number } => x !== null);

    const intersectingBuildings = buildings
      .map((b) => {
        const halfW = (b.widthM ?? 10) * 0.5;
        const halfD = (b.depthM ?? 10) * 0.5;
        const dx = Math.max(0, Math.abs(shot.cx - b.x) - halfW);
        const dz = Math.max(0, Math.abs(shot.cz - b.z) - halfD);
        const distToEdge = Math.hypot(dx, dz);
        if (distToEdge > radiusM) return null;
        const weight = THREE.MathUtils.clamp(1 - distToEdge / (radiusM + 1.0), 0.25, 1.0);
        return { building: b, weight };
      })
      .filter((x): x is { building: SceneObjectRecord; weight: number } => x !== null);

    const canopyDensity = intersectingTrees.reduce((sum, item) => sum + item.weight, 0);
    const buildingCoverage = intersectingBuildings.reduce((sum, item) => sum + item.weight, 0);

    // Build vertical full-waveform energy profile (0..34 m above footprint center ground)
    const rawBins: { heightM: number; energy: number }[] = [];
    const groundAmp =
      dataset === 'rainforest'
        ? Math.max(0.28, 0.92 - canopyDensity * 0.24)
        : Math.max(0.32, 1.0 - canopyDensity * 0.18 - buildingCoverage * 0.3);

    for (let h = 0; h <= 34; h += 0.5) {
      let e = groundAmp * Math.exp(-Math.pow(h, 2) / (2 * groundSigma * groundSigma));

      for (const { tree, weight } of intersectingTrees) {
        const topH = tree.heightM * 0.84;
        const midH = tree.heightM * 0.55;
        const topSigma = Math.max(1.4, tree.heightM * 0.13);
        const midSigma = Math.max(1.8, tree.heightM * 0.16);
        e +=
          0.62 *
          weight *
          Math.exp(-Math.pow(h - topH, 2) / (2 * topSigma * topSigma));
        e +=
          0.44 *
          weight *
          Math.exp(-Math.pow(h - midH, 2) / (2 * midSigma * midSigma));
      }

      for (const { building, weight } of intersectingBuildings) {
        e +=
          0.95 *
          weight *
          Math.exp(-Math.pow(h - building.heightM, 2) / (2 * 0.65 * 0.65));
      }

      rawBins.push({ heightM: h, energy: e });
    }

    const maxE = rawBins.reduce((m, b) => Math.max(m, b.energy), 0.001);
    const waveform = rawBins.map((b) => ({
      heightM: b.heightM,
      energy: Number(THREE.MathUtils.clamp(b.energy / maxE, 0.015, 1).toFixed(3)),
    }));

    // Derive Relative Height (RH25, RH50, RH98) metrics from cumulative waveform energy
    const totalEnergy = waveform.reduce((sum, b) => sum + b.energy, 0);
    let cumulative = 0;
    let rh25M = 0;
    let rh50M = 0;
    let rh98M = 0;
    let found25 = false;
    let found50 = false;
    let found98 = false;

    for (const bin of waveform) {
      cumulative += bin.energy;
      const frac = cumulative / totalEnergy;
      if (!found25 && frac >= 0.25) {
        rh25M = bin.heightM;
        found25 = true;
      }
      if (!found50 && frac >= 0.5) {
        rh50M = bin.heightM;
        found50 = true;
      }
      if (!found98 && frac >= 0.98) {
        rh98M = bin.heightM;
        found98 = true;
      }
    }

    let dominantCover: GediFootprintData['dominantCover'] = 'Dense Canopy';
    if (intersectingBuildings.length > 0) {
      dominantCover = 'Urban Roof + Street';
    } else if (terrainSpread > 2.4 && intersectingTrees.length <= 1) {
      dominantCover = 'Steep Slope';
    } else if (intersectingTrees.length === 0 || rh98M < 8) {
      dominantCover = 'Canopy Gap';
    }

    return {
      id: shot.id,
      label: shot.label,
      cx: shot.cx,
      cz: shot.cz,
      radiusM,
      groundY: Number(centerGroundY.toFixed(2)),
      rh25M: Number(rh25M.toFixed(1)),
      rh50M: Number(rh50M.toFixed(1)),
      rh98M: Number(rh98M.toFixed(1)),
      waveform,
      dominantCover,
    };
  });
}

export function generateIcesatTracks(
  dataset: DatasetId,
  year: DynamicsYear,
): IcesatTrackProfile[] {
  const objects = generateSceneObjects(dataset, year);
  const trees = objects.filter((o) => o.kind === 'tree' && o.status2021 !== 'windthrow');
  const buildings = objects.filter((o) => o.kind === 'building');

  const specs: {
    trackId: 'A' | 'B';
    label: string;
    beamType: IcesatTrackProfile['beamType'];
    xStart: number;
    xEnd: number;
    zStart: number;
    zEnd: number;
    strengthMul: number;
  }[] = [
    {
      trackId: 'A',
      label: 'Beam 1L · Strong (4:1)',
      beamType: 'Strong Beam (4:1)',
      xStart: -13.5,
      xEnd: -9.0,
      zStart: -21,
      zEnd: 21,
      strengthMul: 1.0,
    },
    {
      trackId: 'B',
      label: 'Beam 1R · Weak',
      beamType: 'Weak Beam',
      xStart: 9.0,
      xEnd: 13.5,
      zStart: -21,
      zEnd: 21,
      strengthMul: 0.42,
    },
  ];

  return specs.map((spec, sIdx) => {
    const rng = createRng(
      9401 + sIdx * 719 + dataset.charCodeAt(0) * 131 + year * 17,
    );
    const photons: IcesatPhotonPoint[] = [];
    const totalAlongM = 42;
    const stepM = 0.65; // ~0.7 m ATLAS pulse spacing
    const steps = Math.floor(totalAlongM / stepM);
    const canopyHeights: number[] = [];

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const alongM = Number((t * totalAlongM).toFixed(2));
      const baseX = THREE.MathUtils.lerp(spec.xStart, spec.xEnd, t);
      const baseZ = THREE.MathUtils.lerp(spec.zStart, spec.zEnd, t);
      // 13 m narrow footprint cross-track jitter (scaled ~2.2m on 52m plot)
      const jitterX = (rng() - 0.5) * 2.1;
      const px = baseX + jitterX;
      const pz = baseZ;
      const gy = groundHeightAt(px, pz, dataset);

      // Check building roof along track
      const hitBldg = buildings.find(
        (b) =>
          Math.abs(px - b.x) <= (b.widthM ?? 10) * 0.55 &&
          Math.abs(pz - b.z) <= (b.depthM ?? 10) * 0.55,
      );

      if (hitBldg) {
        const roofPhotons = Math.max(1, Math.round((2 + rng() * 3) * spec.strengthMul));
        for (let k = 0; k < roofPhotons; k++) {
          const h = hitBldg.heightM + (rng() - 0.5) * 0.35;
          photons.push({
            alongM,
            x: px + (rng() - 0.5) * 0.6,
            z: pz,
            elevM: gy + h,
            heightAboveGroundM: h,
            category: 'canopy',
          });
          canopyHeights.push(h);
        }
      } else {
        // Check intersecting trees
        const nearTrees = trees.filter((tr) => {
          const d = Math.hypot(px - tr.x, pz - tr.z);
          return d <= (tr.crownRadiusM ?? 3.2) * 1.05;
        });

        let canopyDensity = 0;
        for (const tr of nearTrees) {
          const cr = tr.crownRadiusM ?? 3.2;
          const d = Math.hypot(px - tr.x, pz - tr.z);
          const radialFrac = Math.max(0, 1 - d / (cr * 1.08));
          const maxLocalH =
            tr.label === 'Spruce' || tr.label === 'Pine'
              ? tr.heightM * (0.45 + 0.55 * radialFrac)
              : tr.heightM * Math.pow(Math.max(0.08, radialFrac), 0.32);

          canopyDensity += 0.6 + radialFrac * 0.5;
          const pCount = Math.max(1, Math.round((1.5 + rng() * 2.5) * spec.strengthMul));
          for (let k = 0; k < pCount; k++) {
            // ATLAS 532 nm photons cluster heavily near upper crown envelope
            const verticalFrac = 0.52 + Math.pow(rng(), 0.55) * 0.48;
            const h = Math.max(0.5, maxLocalH * verticalFrac + (rng() - 0.5) * 0.6);
            photons.push({
              alongM,
              x: px + (rng() - 0.5) * 0.85,
              z: pz + (rng() - 0.5) * 0.35,
              elevM: gy + h,
              heightAboveGroundM: h,
              category: 'canopy',
            });
            canopyHeights.push(h);
          }
        }

        // Ground photon probability attenuated by dense tropical canopy
        const groundProb =
          dataset === 'rainforest'
            ? Math.max(0.14, 0.72 - canopyDensity * 0.34)
            : Math.max(0.24, 0.92 - canopyDensity * 0.25);

        if (rng() < groundProb * (0.65 + 0.55 * spec.strengthMul)) {
          const gCount = spec.trackId === 'A' && canopyDensity < 0.4 ? 2 : 1;
          for (let k = 0; k < gCount; k++) {
            const jitterY = (rng() - 0.5) * 0.32;
            photons.push({
              alongM,
              x: px + (rng() - 0.5) * 0.7,
              z: pz,
              elevM: gy + jitterY,
              heightAboveGroundM: Math.max(0, jitterY),
              category: 'ground',
            });
          }
        }
      }

      // Solar background noise photons scattered from -4 m to +37 m
      const noiseChance = dataset === 'urban' ? 0.85 : 0.72;
      if (rng() < noiseChance) {
        const noiseCount = rng() < 0.35 ? 2 : 1;
        for (let k = 0; k < noiseCount; k++) {
          const hNoise = -3.5 + rng() * 40.5;
          photons.push({
            alongM,
            x: px + (rng() - 0.5) * 1.4,
            z: pz,
            elevM: gy + hNoise,
            heightAboveGroundM: hNoise,
            category: 'noise',
          });
        }
      }
    }

    canopyHeights.sort((a, b) => a - b);
    const p98CanopyM =
      canopyHeights.length > 0
        ? Number(canopyHeights[Math.floor(canopyHeights.length * 0.98)].toFixed(1))
        : 0;

    return {
      trackId: spec.trackId,
      label: spec.label,
      beamType: spec.beamType,
      xStart: spec.xStart,
      xEnd: spec.xEnd,
      zStart: spec.zStart,
      zEnd: spec.zEnd,
      photons,
      signalCount: photons.filter((p) => p.category === 'canopy').length,
      groundCount: photons.filter((p) => p.category === 'ground').length,
      noiseCount: photons.filter((p) => p.category === 'noise').length,
      p98CanopyM,
    };
  });
}

export function simulateLaserPulse(
  dataset: DatasetId,
  beamX: number,
  beamZ: number,
  scanAngleDeg: number,
  beamFootprintM: number,
  year: DynamicsYear,
): PulseSimulationResult {
  const objects = generateSceneObjects(dataset, year);
  const sensorY = 38.0;
  const angleRad = THREE.MathUtils.degToRad(scanAngleDeg);
  const hitGroundX = beamX + Math.tan(angleRad) * 14.0;
  const groundY = groundHeightAt(hitGroundX, beamZ, dataset);

  const cMetersPerNs = 0.29979;
  const returns: PulseReturnEvent[] = [];

  // 1. Check solid building roof hit first (Urban dataset)
  const hitBldg = objects.find(
    (o) =>
      o.kind === 'building' &&
      Math.abs(hitGroundX - o.x) <= (o.widthM ?? 10) * 0.5 + beamFootprintM * 0.3 &&
      Math.abs(beamZ - o.z) <= (o.depthM ?? 10) * 0.5 + beamFootprintM * 0.3,
  );

  let targetSurface: PulseSimulationResult['targetSurface'] = 'bare-ground';

  if (hitBldg) {
    targetSurface = 'building';
    const roofElev = hitBldg.groundY + hitBldg.heightM;
    const dist = Math.max(4, (sensorY - roofElev) / Math.cos(angleRad));
    returns.push({
      returnNumber: 1,
      label: 'Building Roof',
      elevationM: Number(roofElev.toFixed(2)),
      distanceM: Number(dist.toFixed(2)),
      timeNs: Number(((2 * dist) / cMetersPerNs).toFixed(1)),
      intensity: 0.95,
    });
  } else {
    // 2. Check intersecting vegetation crowns
    let canopyTopH = 0;
    let midStoryH = 0;
    let intersected = false;

    for (const t of objects) {
      if (t.kind !== 'tree' || t.status2021 === 'windthrow') continue;
      const radialDist = Math.hypot(hitGroundX - t.x, beamZ - t.z);
      const effectiveR = (t.crownRadiusM ?? 3.2) + beamFootprintM * 0.5;
      if (radialDist < effectiveR) {
        intersected = true;
        const frac = 1 - radialDist / effectiveR;
        const crownTop = t.heightM * (0.58 + 0.42 * frac);
        if (crownTop > canopyTopH) {
          canopyTopH = crownTop;
          midStoryH = crownTop * (0.48 + 0.16 * (1 - frac));
        }
      }
    }

    if (intersected && canopyTopH > 2.5) {
      targetSurface = 'forest';
      const dist1 = Math.max(4, (sensorY - (groundY + canopyTopH)) / Math.cos(angleRad));
      returns.push({
        returnNumber: 1,
        label: 'Canopy Top',
        elevationM: Number((groundY + canopyTopH).toFixed(2)),
        distanceM: Number(dist1.toFixed(2)),
        timeNs: Number(((2 * dist1) / cMetersPerNs).toFixed(1)),
        intensity: 0.88,
      });

      const dist2 = Math.max(4, (sensorY - (groundY + midStoryH)) / Math.cos(angleRad));
      returns.push({
        returnNumber: 2,
        label: 'Mid-Story Branch',
        elevationM: Number((groundY + midStoryH).toFixed(2)),
        distanceM: Number(dist2.toFixed(2)),
        timeNs: Number(((2 * dist2) / cMetersPerNs).toFixed(1)),
        intensity: 0.54,
      });
    }

    // Ground hit unless blocked by dense trunk or thick rainforest understory
    const directBlock = objects.some((t) => {
      if (t.kind !== 'tree' || t.status2021 === 'windthrow') return false;
      return Math.hypot(hitGroundX - t.x, beamZ - t.z) < 0.28 && beamFootprintM < 0.35;
    });

    if (!directBlock) {
      const dist3 = Math.max(4, (sensorY - groundY) / Math.cos(angleRad));
      returns.push({
        returnNumber: returns.length === 0 ? 1 : 3,
        label: 'Ground Surface',
        elevationM: Number(groundY.toFixed(2)),
        distanceM: Number(dist3.toFixed(2)),
        timeNs: Number(((2 * dist3) / cMetersPerNs).toFixed(1)),
        intensity: intersected ? (dataset === 'rainforest' ? 0.24 : 0.38) : 0.94,
      });
    }
  }

  const waveform: { heightM: number; energy: number }[] = [];
  for (let h = 0; h <= 34; h += 0.5) {
    let energy = 0.02;
    for (const r of returns) {
      const relH = r.elevationM - groundY;
      const sigma =
        r.label === 'Building Roof' ? 0.38 : r.label === 'Ground Surface' ? 0.6 : 1.35;
      energy += r.intensity * Math.exp(-Math.pow(h - relH, 2) / (2 * sigma * sigma));
    }
    waveform.push({ heightM: h, energy: Number(Math.min(1, energy).toFixed(3)) });
  }

  return {
    beamX: hitGroundX,
    beamZ,
    groundElevationM: Number(groundY.toFixed(2)),
    scanAngleDeg,
    beamFootprintM,
    targetSurface,
    returns,
    waveform,
    hasGroundHit: returns.some((r) => r.label === 'Ground Surface'),
  };
}

/**
 * Generates high-detail forest disturbance & recovery LiDAR scenarios:
 * Wildfire (snags + ash + fire cohort), Logging (clearcut edge + stumps + slash),
 * Windthrow (directional CWD logs + root-wads + snapped boles), and Regrowth (multi-cohort VCI).
 */
export function generateDisturbanceScenario(options: {
  dataset: DatasetId;
  type: DisturbanceType;
  phase: DisturbancePhase;
  severityPct: number;
  normalizedMode: boolean;
}): {
  pcData: PointCloudBufferData;
  objects: SceneObjectRecord[];
  summary: DisturbanceSummary;
} {
  const { dataset, type, phase, severityPct, normalizedMode } = options;
  const effectiveDataset: DatasetId = dataset === 'urban' ? 'forest' : dataset;
  const rng = createRng(
    88421 +
      (type === 'fire' ? 101 : type === 'logging' ? 202 : type === 'windthrow' ? 303 : 404) +
      phase * 97 +
      severityPct * 13,
  );

  const baseTrees = generateSceneObjects(effectiveDataset, 2016).filter(
    (o) => o.kind === 'tree' && o.status2026 !== 'regenerating',
  );

  const computePreBins = (): number[] => {
    const counts = new Array<number>(15).fill(0);
    for (const t of baseTrees) {
      for (let k = 0; k < 200; k++) {
        const hFrac = Math.pow(rng(), 0.55);
        const h = t.heightM * (0.35 + 0.65 * hFrac);
        const bin = Math.min(14, Math.floor(h / 2));
        counts[bin]++;
      }
    }
    const maxBin = Math.max(1, ...counts);
    return counts.map((c) => Math.round((c / maxBin) * 100));
  };
  const preBinsPct = computePreBins();

  const sev = THREE.MathUtils.clamp(severityPct / 100, 0.3, 0.95);
  const plotAreaM2 = PLOT_HALF_SIZE * 2 * (PLOT_HALF_SIZE * 2);
  const plotHa = plotAreaM2 / 10000;

  let preLiveAgbKg = 0;
  let preCrownArea = 0;
  for (const t of baseTrees) {
    preLiveAgbKg += t.agbKg ?? 0;
    const cr = t.crownRadiusM ?? 3.2;
    preCrownArea += Math.PI * cr * cr;
  }
  const preCanopyCoverPct = Math.min(96, Math.round((preCrownArea / plotAreaM2) * 100));
  const preLiveAgbMgHa = Number((preLiveAgbKg / 1000 / plotHa).toFixed(1));

  // Determine spatial impact severity factor [0..1] per tree
  const impactScoreForTree = (t: SceneObjectRecord): number => {
    if (type === 'fire') {
      const dist = Math.hypot(t.x - 4.0, t.z - 1.0);
      const radius = 10 + sev * 18;
      if (dist < radius) return THREE.MathUtils.clamp(1 - (dist / radius) * 0.45, 0.2, 1);
      return 0;
    }
    if (type === 'logging') {
      // Crisp harvest block boundary on eastern/central plot
      const cutXMin = 12 - sev * 26; // at sev=0.7 -> x > -6.2
      if (t.x >= cutXMin && Math.abs(t.z) <= 18.5) return 1.0;
      return 0;
    }
    if (type === 'windthrow') {
      // Storm corridor SW -> NE weighted toward tall exposed conifers
      const perpDist = Math.abs(-0.45 * t.x + 0.89 * t.z - 1.5);
      const corridorW = 7.5 + sev * 11.5;
      const heightBias = t.heightM >= 17 ? 1.0 : 0.45;
      return perpDist < corridorW && heightBias > 0.6 ? 1.0 : 0;
    }
    // Regrowth: started with historic disturbed gap across center-east
    const dist = Math.hypot(t.x - 3.5, t.z - 0.5);
    return dist < 11 + sev * 14 ? 1.0 : 0;
  };

  const posList: number[] = [];
  const hNormList: number[] = [];
  const classList: number[] = []; // 1=Ground, 3=Live Veg, 4=Stem, 6=Charred Snag, 7=CWD/Stump/Slash
  const retList: number[] = [];
  const objIdList: number[] = [];
  const intList: number[] = [];

  const pushPoint = (
    x: number,
    worldY: number,
    z: number,
    cls: number,
    retNum: number,
    objectId: number,
    intensity: number,
  ) => {
    const gY = groundHeightAt(x, z, effectiveDataset);
    const hNorm = Math.max(0, worldY - gY);
    const displayY = normalizedMode ? hNorm : worldY;
    posList.push(x, displayY, z);
    hNormList.push(hNorm);
    classList.push(cls);
    retList.push(retNum);
    objIdList.push(objectId);
    intList.push(intensity);
  };

  const objects: SceneObjectRecord[] = [];
  let snagCount = 0;
  let downedLogCount = 0;
  let saplingCount = 0;
  let liveAgbKg = 0;
  let deadwoodAgbKg = 0;
  let crownAreaSum = 0;
  let groundPts = 0;

  // Evaluate tree states
  for (const t of baseTrees) {
    const impact = impactScoreForTree(t);
    const gY = groundHeightAt(t.x, t.z, effectiveDataset);

    // Phase 0 is always intact pre-event baseline (except regrowth starts post-disturbance at Phase 0 if selected? Keep T0 intact baseline across all 4 so Pre vs Current compares fairly!)
    if (phase === 0 || impact < 0.25) {
      liveAgbKg += t.agbKg ?? 0;
      const cr = t.crownRadiusM ?? 3.2;
      crownAreaSum += Math.PI * cr * cr;
      objects.push({ ...t, groundY: gY, disturbanceRole: 'healthy' });
      continue;
    }

    if (type === 'fire') {
      if (phase === 1) {
        // Immediate fire: foliage consumed -> standing charred snag
        snagCount++;
        deadwoodAgbKg += (t.agbKg ?? 0) * 0.72;
        objects.push({
          ...t,
          groundY: gY,
          heightM: Number((t.heightM * 0.86).toFixed(1)),
          crownRadiusM: 0.7,
          agbKg: 0,
          disturbanceRole: 'snag',
        });
      } else if (phase === 2) {
        // +5 yr: some snags snap down, pioneer shrubs emerge
        if (t.id % 3 === 0) {
          downedLogCount++;
          deadwoodAgbKg += (t.agbKg ?? 0) * 0.55;
          objects.push({ ...t, groundY: gY, heightM: 1.1, agbKg: 0, disturbanceRole: 'downed-log' });
        } else {
          snagCount++;
          deadwoodAgbKg += (t.agbKg ?? 0) * 0.58;
          objects.push({
            ...t,
            groundY: gY,
            heightM: Number((t.heightM * 0.72).toFixed(1)),
            crownRadiusM: 0.6,
            agbKg: 0,
            disturbanceRole: 'snag',
          });
        }
      } else {
        // +15 yr: few residual snags remain while young fire-adapted forest dominates
        if (t.id % 4 === 0) {
          snagCount++;
          deadwoodAgbKg += (t.agbKg ?? 0) * 0.35;
          objects.push({
            ...t,
            groundY: gY,
            heightM: Number((t.heightM * 0.55).toFixed(1)),
            crownRadiusM: 0.5,
            agbKg: 0,
            disturbanceRole: 'snag',
          });
        }
      }
    } else if (type === 'logging') {
      downedLogCount++; // Count as stump / harvest residue
      const decay = phase === 1 ? 0.14 : phase === 2 ? 0.09 : 0.04;
      deadwoodAgbKg += (t.agbKg ?? 0) * decay;
      if (phase <= 2) {
        objects.push({
          ...t,
          groundY: gY,
          heightM: 0.7,
          crownRadiusM: 0.5,
          agbKg: 0,
          disturbanceRole: 'stump',
        });
      }
    } else if (type === 'windthrow') {
      downedLogCount++;
      const decay = phase === 1 ? 0.85 : phase === 2 ? 0.72 : 0.52;
      deadwoodAgbKg += (t.agbKg ?? 0) * decay;
      objects.push({
        ...t,
        groundY: gY,
        heightM: 1.2,
        crownRadiusM: 0.9,
        agbKg: 0,
        status2021: 'windthrow',
        disturbanceRole: 'downed-log',
      });
    } else {
      // Regrowth track: legacy gaps open at phase 1, fast multi-cohort recovery at phases 2 & 3
      if (phase === 1) {
        snagCount++;
        deadwoodAgbKg += (t.agbKg ?? 0) * 0.45;
        objects.push({
          ...t,
          groundY: gY,
          heightM: Number((t.heightM * 0.68).toFixed(1)),
          crownRadiusM: 0.8,
          agbKg: 0,
          disturbanceRole: 'snag',
        });
      }
    }
  }

  // Add post-disturbance regeneration cohorts in Phases 2 (+5 yr) & 3 (+15 yr)
  if (phase >= 2) {
    const cohortSpacing = type === 'logging' ? 5.2 : 5.8;
    let sapId = 700;
    for (let sx = -18; sx <= 18; sx += cohortSpacing) {
      for (let sz = -17; sz <= 17; sz += cohortSpacing) {
        const jx = sx + (type === 'logging' ? 0.4 : (rng() - 0.5) * 2.4);
        const jz = sz + (type === 'logging' ? 0.4 : (rng() - 0.5) * 2.4);
        const dummySeed: SceneObjectRecord = {
          id: sapId,
          kind: 'tree',
          label: 'Sapling',
          x: jx,
          z: jz,
          groundY: 0,
          heightM: 18,
        };
        if (impactScoreForTree(dummySeed) < 0.35) continue;

        const targetH =
          phase === 2
            ? (type === 'regrowth' ? 6.2 : 4.2) + rng() * 2.4
            : (type === 'regrowth' ? 14.5 : 10.2) + rng() * 3.8;
        const dbh = Number((targetH * 1.45).toFixed(1));
        const cr = Number((1.1 + targetH * 0.16).toFixed(2));
        const agb = Number((0.0673 * Math.pow(0.54 * dbh * dbh * targetH, 0.976)).toFixed(1));
        liveAgbKg += agb;
        crownAreaSum += Math.PI * cr * cr;
        saplingCount++;

        objects.push({
          id: sapId++,
          kind: 'tree',
          label: 'Sapling',
          x: jx,
          z: jz,
          groundY: groundHeightAt(jx, jz, effectiveDataset),
          heightM: Number(targetH.toFixed(2)),
          dbhCm: dbh,
          crownRadiusM: cr,
          agbKg: agb,
          disturbanceRole: 'regrowth',
        });
      }
    }
  }

  // Generate Dense Ground + Ash / Skid Trail Points
  const gridSteps = 118;
  for (let gxIdx = 0; gxIdx < gridSteps; gxIdx++) {
    for (let gzIdx = 0; gzIdx < gridSteps; gzIdx++) {
      const gx = -PLOT_HALF_SIZE + ((gxIdx + rng()) / gridSteps) * (PLOT_HALF_SIZE * 2);
      const gz = -PLOT_HALF_SIZE + ((gzIdx + rng()) / gridSteps) * (PLOT_HALF_SIZE * 2);

      let localCover = 0;
      for (const obj of objects) {
        if (obj.disturbanceRole === 'healthy' || obj.disturbanceRole === 'regrowth') {
          const d = Math.hypot(gx - obj.x, gz - obj.z);
          const cr = obj.crownRadiusM ?? 2.8;
          if (d < cr) localCover = Math.max(localCover, 1 - d / cr);
        }
      }
      if (rng() < Math.exp(-1.35 * localCover)) {
        const gy = groundHeightAt(gx, gz, effectiveDataset) + (rng() - 0.5) * 0.06;
        groundPts++;
        pushPoint(gx, gy, gz, 1, localCover > 0.15 ? 3 : 1, 0, 0.42 + rng() * 0.22);
      }
    }
  }

  // Generate Points for Every Object Role
  for (const obj of objects) {
    if (obj.disturbanceRole === 'snag') {
      // Standing charred bole without green foliage (Class 6)
      for (let k = 0; k < 560; k++) {
        const hLocal = rng() * obj.heightM;
        const r = Math.max(0.05, ((obj.dbhCm ?? 38) / 220) * (1 - (hLocal / obj.heightM) * 0.55));
        const th = rng() * Math.PI * 2;
        const px = obj.x + Math.cos(th) * r;
        const pz = obj.z + Math.sin(th) * r;
        pushPoint(px, obj.groundY + hLocal, pz, 6, 1, obj.id, 0.35 + rng() * 0.15);
      }
      // 3-4 scorched skeletal branch stubs
      for (let b = 0; b < 3; b++) {
        const az = b * 2.1 + (obj.id % 4);
        const startY = obj.heightM * (0.48 + b * 0.14);
        for (let k = 0; k < 55; k++) {
          const u = rng() * 1.4;
          pushPoint(
            obj.x + Math.cos(az) * u,
            obj.groundY + startY + u * 0.35,
            obj.z + Math.sin(az) * u,
            6,
            1,
            obj.id,
            0.32,
          );
        }
      }
    } else if (obj.disturbanceRole === 'downed-log') {
      // Directional horizontal downed trunk + root-wad along wind/fall azimuth (Class 7)
      const dirX = type === 'windthrow' ? 0.88 : Math.cos(obj.id * 1.7);
      const dirZ = type === 'windthrow' ? 0.47 : Math.sin(obj.id * 1.7);
      const logLen = 9.5;
      for (let k = 0; k < 520; k++) {
        const along = rng() * logLen;
        const th = rng() * Math.PI * 2;
        const rad = 0.24 * (1 - along / 14);
        const px = obj.x + dirX * along + Math.cos(th) * rad * 0.4;
        const pz = obj.z + dirZ * along + Math.sin(th) * rad * 0.4;
        const py = groundHeightAt(px, pz, effectiveDataset) + 0.36 + Math.sin(th) * rad;
        pushPoint(px, py, pz, 7, 1, obj.id, 0.56);
      }
      // Root-wad / snapped stump at base
      for (let k = 0; k < 140; k++) {
        const a = rng() * Math.PI * 2;
        const r = rng() * 0.65;
        const px = obj.x + Math.cos(a) * r;
        const pz = obj.z + Math.sin(a) * r;
        const py = groundHeightAt(px, pz, effectiveDataset) + rng() * 1.15;
        pushPoint(px, py, pz, 7, 1, obj.id, 0.52);
      }
    } else if (obj.disturbanceRole === 'stump') {
      // Short cut stump + logging slash pile (Class 7)
      for (let k = 0; k < 210; k++) {
        const hLocal = rng() * 0.72;
        const r = (obj.dbhCm ?? 36) / 200;
        const th = rng() * Math.PI * 2;
        pushPoint(obj.x + Math.cos(th) * r, obj.groundY + hLocal, obj.z + Math.sin(th) * r, 7, 1, obj.id, 0.58);
      }
      for (let k = 0; k < 160; k++) {
        const px = obj.x + (rng() - 0.5) * 3.0;
        const pz = obj.z + (rng() - 0.5) * 3.0;
        const py = groundHeightAt(px, pz, effectiveDataset) + 0.12 + rng() * 0.45;
        pushPoint(px, py, pz, 7, 1, obj.id, 0.48);
      }
    } else {
      // Live healthy or regenerating tree
      const isSapling = obj.disturbanceRole === 'regrowth';
      const crownPts = isSapling ? 340 : 1100;
      const cr = obj.crownRadiusM ?? 3.2;
      const crownBase = obj.heightM * (isSapling ? 0.25 : 0.38);
      for (let k = 0; k < crownPts; k++) {
        const hFrac = Math.pow(rng(), 0.58);
        const py = obj.groundY + crownBase + hFrac * (obj.heightM - crownBase);
        const taper =
          obj.label === 'Spruce' || obj.label === 'Pine'
            ? (1 - hFrac * 0.86) * cr
            : Math.sin(Math.PI * (0.16 + hFrac * 0.78)) * cr;
        const rLocal = Math.pow(rng(), 0.65) * taper;
        const th = rng() * Math.PI * 2;
        pushPoint(
          obj.x + Math.cos(th) * rLocal,
          py,
          obj.z + Math.sin(th) * rLocal,
          3,
          hFrac > 0.7 ? 1 : 2,
          obj.id,
          isSapling ? 0.85 : 0.7,
        );
      }
      const stemPts = isSapling ? 55 : 180;
      for (let k = 0; k < stemPts; k++) {
        const hLocal = rng() * (obj.heightM * 0.65);
        const rLocal = stemRadiusAtHeight(obj.dbhCm ?? 32, obj.heightM, hLocal);
        const th = rng() * Math.PI * 2;
        pushPoint(obj.x + Math.cos(th) * rLocal, obj.groundY + hLocal, obj.z + Math.sin(th) * rLocal, 4, 2, obj.id, 0.5);
      }
    }
  }

  const count = posList.length / 3;
  const positions = new Float32Array(posList);
  const normalizedHeights = new Float32Array(hNormList);
  const classifications = new Uint8Array(classList);
  const returnNumbers = new Uint8Array(retList);
  const objectIds = new Uint16Array(objIdList);
  const intensities = new Float32Array(intList);

  // Build 15-bin normalized height distribution (0..30 m, 2 m step) & Vertical Complexity Index (VCI)
  const rawBins = new Array<number>(15).fill(0);
  let sumH = 0;
  let maxH = 0;
  let aboveGround = 0;
  for (let i = 0; i < count; i++) {
    const h = normalizedHeights[i];
    if (h > maxH) maxH = h;
    if (classifications[i] >= 3) {
      sumH += h;
      aboveGround++;
      const binIdx = Math.min(14, Math.floor(h / 2));
      rawBins[binIdx]++;
    }
  }
  const maxCurBin = Math.max(1, ...rawBins);
  const heightBins: DisturbanceProfileBin[] = rawBins.map((val, idx) => ({
    heightM: idx * 2 + 1,
    prePct: preBinsPct[idx],
    currentPct: Math.round((val / maxCurBin) * 100),
  }));

  // Shannon-evenness Vertical Complexity Index (0..1)
  let entropy = 0;
  const totalVeg = rawBins.reduce((s, b) => s + b, 0);
  if (totalVeg > 0) {
    for (const b of rawBins) {
      if (b > 0) {
        const p = b / totalVeg;
        entropy -= p * Math.log(p);
      }
    }
  }
  const verticalComplexityIndex = Number((entropy / Math.log(15)).toFixed(2));

  const canopyCoverPct = Math.min(96, Math.round((crownAreaSum / plotAreaM2) * 100));
  const liveAgbMgHa = Number((liveAgbKg / 1000 / plotHa).toFixed(1));
  const deadwoodAgbMgHa = Number((deadwoodAgbKg / 1000 / plotHa).toFixed(1));
  const groundExposurePct = count > 0 ? Math.round((groundPts / count) * 100) : 0;

  let diagnosticNote = '';
  if (phase === 0) {
    diagnosticNote = 'Intact pre-disturbance canopy baseline establishing reference AGB and vertical profile.';
  } else if (type === 'fire') {
    diagnosticNote =
      phase === 1
        ? `Crown fire consumed foliage across ${severityPct}% severity zone, leaving ${snagCount} standing charred snags (Class 6).`
        : phase === 2
          ? 'Snag breakage adds surface CWD while dense 3–6 m pioneer cohort creates bimodal LiDAR histogram.'
          : '15-year post-fire cohort closes mid-canopy gap as residual snags decay.';
  } else if (type === 'logging') {
    diagnosticNote =
      phase === 1
        ? 'Clearcut boundary creates razor-sharp CHM cliff; ground exposure jumps and cut stumps replace tall canopy.'
        : phase === 2
          ? 'Replanted uniform sapling rows register at 3–5 m while harvest slash decomposes on soil.'
          : 'Even-aged second-growth plantation reaches 10–13 m height next to riparian buffer strip.';
  } else if (type === 'windthrow') {
    diagnosticNote =
      phase === 1
        ? `${downedLogCount} tall conifers toppled along SW–NE storm vector; live biomass transfers instantly to horizontal CWD (Class 7).`
        : phase === 2
          ? 'Root-mound pits and nurse logs host fast understory release between windthrown trunks.'
          : 'Dense multi-aged recovery surges past legacy nurse logs, raising Vertical Complexity Index.';
  } else {
    diagnosticNote =
      phase === 1
        ? 'Post-disturbance open stand with high light penetration to forest floor.'
        : phase === 2
          ? 'Rapid stem-exclusion birch/pine recruitment drives VCI upward across 4–9 m mid-story bins.'
          : `Closed multi-layered secondary forest reaches ${liveAgbMgHa} Mg/ha live AGB with high structural complexity.`;
  }

  const metrics: SceneMetrics = {
    pointCount: count,
    pointDensityPtsM2: Math.round(count / plotAreaM2),
    meanCanopyHeightM: aboveGround > 0 ? Number((sumH / aboveGround).toFixed(1)) : 0,
    maxCanopyHeightM: Number(maxH.toFixed(1)),
    groundReturnPct: groundExposurePct,
    stemCompletenessPct: 100,
    segmentedObjectsCount: objects.length,
    agbMgHa: liveAgbMgHa,
    carbonMgHa: Number((liveAgbMgHa * 0.47).toFixed(1)),
    buildingCount: 0,
    groundFilterScorePct: 100,
    gediShotCount: 0,
  };

  return {
    pcData: {
      positions,
      normalizedHeights,
      classifications,
      returnNumbers,
      objectIds,
      intensities,
      count,
      metrics,
    },
    objects,
    summary: {
      type,
      phase,
      severityPct,
      canopyCoverPct,
      preCanopyCoverPct,
      liveAgbMgHa,
      preLiveAgbMgHa,
      deadwoodAgbMgHa,
      groundExposurePct,
      verticalComplexityIndex,
      snagCount,
      downedLogCount,
      saplingCount,
      heightBins,
      diagnosticNote,
    },
  };
}

