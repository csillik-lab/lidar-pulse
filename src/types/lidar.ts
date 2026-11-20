export type AppMode =
  | 'overview'
  | 'physics'
  | 'platforms'
  | 'pipeline'
  | 'disturbances'
  | 'badges';

export type DatasetId = 'forest' | 'urban' | 'rainforest' | 'alpine';

export type ScanPlatform = 'tls' | 'als' | 'spaceborne';

export type TlsStationMode = 'a' | 'b' | 'c' | 'all' | 'grid-2x2' | 'grid-3x3' | 'custom';

export interface TlsGridStation {
  id: number;
  row: number;
  col: number;
  x: number;
  z: number;
  label: string;
}

export type DroneFlightPattern = 'ns' | 'ew' | 'crosshatch';

export interface DroneMissionConfig {
  pattern: DroneFlightPattern;
  spacingM: number; // 8, 14, 20
  altitudeM: number; // 40, 120, 400
  progress: number; // 0..1
  playing: boolean;
}

export type DisturbanceType = 'fire' | 'logging' | 'windthrow' | 'regrowth';

export type DisturbancePhase = 0 | 1 | 2 | 3;

export interface DisturbanceProfileBin {
  heightM: number;
  prePct: number;
  currentPct: number;
}

export interface DisturbanceSummary {
  type: DisturbanceType;
  phase: DisturbancePhase;
  severityPct: number;
  canopyCoverPct: number;
  preCanopyCoverPct: number;
  liveAgbMgHa: number;
  preLiveAgbMgHa: number;
  deadwoodAgbMgHa: number;
  groundExposurePct: number;
  verticalComplexityIndex: number;
  snagCount: number;
  downedLogCount: number;
  saplingCount: number;
  heightBins: DisturbanceProfileBin[];
  diagnosticNote: string;
}

export type ColorMode = 'elevation' | 'return' | 'classification' | 'rgb' | 'treeId';

export type PhysicsSubTab = 'waveform' | 'budget' | 'wavelength';

export type SpaceborneSensor = 'gedi' | 'icesat2';

export type PipelineStage =
  | 'raw'
  | 'ground'
  | 'chm'
  | 'segmentation'
  | 'dynamics'
  | 'calibration';

export type DynamicsYear = 2016 | 2021 | 2026;

export type CameraPreset = 'perspective' | 'top' | 'side' | 'station';

export type BadgeId =
  | 'lab-initiate'
  | 'photon-hunter'
  | 'roof-echo'
  | 'tls-surveyor'
  | 'multiscale-analyst'
  | 'terrain-calibrator'
  | 'canopy-architect'
  | 'carbon-tracker'
  | 'campaign-commander'
  | 'disturbance-ecologist'
  | 'photon-economist'
  | 'orbital-calibrator'
  | 'survey-diagnostician'
  | 'scholar';

export interface BadgeDef {
  id: BadgeId;
  title: string;
  category: string;
  xp: number;
  description: string;
  criteria: string;
  targetMode: AppMode;
  targetDataset?: DatasetId;
}

export interface DatasetSpec {
  id: DatasetId;
  name: string;
  shortName: string;
  subtitle: string;
  terrainNote: string;
  dynamicsNote: string;
  challenges: string;
}

export interface TutorialStep {
  id: string;
  stepNumber: number;
  title: string;
  targetMode: AppMode;
  instruction: string;
  conceptNote: string;
  actionHint: string;
  completionKey: string;
}

export interface PlatformSpec {
  id: ScanPlatform;
  name: string;
  shortName: string;
  altitudeLabel: string;
  footprintLabel: string;
  densityLabel: string;
  coverageLabel: string;
  wavelengthNm: number;
  summary: string;
  strengths: string;
  limitations: string;
}

export interface PulseReturnEvent {
  returnNumber: 1 | 2 | 3;
  label: 'Canopy Top' | 'Mid-Story Branch' | 'Building Roof' | 'Ground Surface';
  elevationM: number;
  distanceM: number;
  timeNs: number;
  intensity: number;
}

export interface PulseSimulationResult {
  beamX: number;
  beamZ: number;
  groundElevationM: number;
  scanAngleDeg: number;
  beamFootprintM: number;
  targetSurface: 'forest' | 'building' | 'bare-ground';
  returns: PulseReturnEvent[];
  waveform: { heightM: number; energy: number }[];
  hasGroundHit: boolean;
}

export interface SceneObjectRecord {
  id: number;
  kind: 'tree' | 'building';
  label: string; // e.g., 'Spruce', 'Oak', 'Research Hall', 'Apartment Tower'
  x: number;
  z: number;
  groundY: number;
  heightM: number;
  // Tree-specific
  dbhCm?: number;
  crownRadiusM?: number;
  agbKg?: number;
  // Building-specific
  widthM?: number;
  depthM?: number;
  roofAreaM2?: number;
  volumeM3?: number;
  status2021?: 'healthy' | 'windthrow' | 'gap' | 'constructed';
  status2026?: 'healthy' | 'regenerating' | 'green-roof';
  disturbanceRole?: 'healthy' | 'snag' | 'downed-log' | 'stump' | 'regrowth' | 'scorched';
}

export interface GediFootprintData {
  id: number;
  label: string;
  cx: number;
  cz: number;
  radiusM: number;
  groundY: number;
  rh25M: number;
  rh50M: number;
  rh98M: number;
  waveform: { heightM: number; energy: number }[];
  dominantCover: 'Dense Canopy' | 'Canopy Gap' | 'Urban Roof + Street' | 'Steep Slope';
}

export interface IcesatPhotonPoint {
  alongM: number; // 0..42 m along track
  x: number;
  z: number;
  elevM: number;
  heightAboveGroundM: number;
  category: 'canopy' | 'ground' | 'noise';
}

export interface IcesatTrackProfile {
  trackId: 'A' | 'B';
  label: string;
  beamType: 'Strong Beam (4:1)' | 'Weak Beam';
  xStart: number;
  xEnd: number;
  zStart: number;
  zEnd: number;
  photons: IcesatPhotonPoint[];
  signalCount: number;
  groundCount: number;
  noiseCount: number;
  p98CanopyM: number;
}

export interface TlsStemSlicePoint {
  x: number;
  z: number;
}

export interface TlsStemMeasurement {
  treeId: number;
  species: string;
  sliceHeightM: number;
  sliceThicknessM: number;
  slicePoints: TlsStemSlicePoint[];
  fittedCenterX: number;
  fittedCenterZ: number;
  estimatedDbhCm: number;
  trueDbhCm: number;
  errorCm: number;
  rmseMm: number;
  angularCoverageDeg: number;
  basalAreaM2: number;
  estimatedTreeAgbKg: number;
  pointCountInSlice: number;
}

export interface SceneMetrics {
  pointCount: number;
  pointDensityPtsM2: number;
  meanCanopyHeightM: number;
  maxCanopyHeightM: number;
  groundReturnPct: number;
  stemCompletenessPct: number;
  segmentedObjectsCount: number;
  agbMgHa: number;
  carbonMgHa: number;
  buildingCount: number;
  groundFilterScorePct: number;
  gediShotCount: number;
  occupiedVoxels?: number;
  canopyVolumeM3?: number;
}

export interface QuizQuestion {
  id: string;
  badgeId: BadgeId;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface FieldChallenge {
  id: string;
  title: string;
  badgeId: BadgeId;
  dataset?: DatasetId;
  mode: AppMode;
  objective: string;
}

export interface IssOrbitState {
  latitude: number;
  longitude: number;
  altitudeKm: number;
  velocityKmS: number;
  timestampMs: number;
  source: 'live-api' | 'keplerian';
  overpassBiome: DatasetId;
  overpassRegionLabel: string;
  trackPoints: { lat: number; lon: number }[];
}

export interface PhotonBudgetConfig {
  altitudeM: number; // 40..220
  prfKhz: number; // 50..400
  speedMs: number; // 4..16
  fovHalfDeg: number; // 10..30
}

export interface PhotonBudgetResult {
  swathWidthM: number;
  flightLines: number;
  flightTimeMin: number;
  batteryWh: number;
  batteryLimitWh: number;
  totalPulsesMillions: number;
  pulseDensityPtsM2: number;
  groundPenetrationPct: number;
  groundCoveragePct: number;
  snrDb: number;
  passed: boolean;
  efficiencyScore: number;
  verdict: string;
}
