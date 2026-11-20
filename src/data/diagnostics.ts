import { AppMode, DatasetId, PhysicsSubTab, PipelineStage } from '../types/lidar';

export type WavelengthNm = 532 | 905 | 1064 | 1550;

export type ReflectanceSurfaceId =
  | 'broadleaf'
  | 'dry-soil'
  | 'wet-asphalt'
  | 'clear-water'
  | 'fresh-snow'
  | 'wildfire-char';

export interface DiagnosticCaseStudy {
  id: string;
  number: string;
  title: string;
  symptomTag: string;
  datasetLabel: string;
  symptomSummary: string;
  telemetryReadout: string;
  diagramType: 'spike' | 'ridge' | 'blackout' | 'water';
  options: {
    id: string;
    label: string;
    isCorrect: boolean;
    feedback: string;
  }[];
  jumpAction: {
    label: string;
    dataset: DatasetId;
    mode: AppMode;
    pipelineStage?: PipelineStage;
    groundSlopeThreshold?: number;
    physicsSubTab?: PhysicsSubTab;
    wavelengthNm?: WavelengthNm;
    surfaceId?: ReflectanceSurfaceId;
  };
}

export const DIAGNOSTIC_CASES: DiagnosticCaseStudy[] = [
  {
    id: 'diag-spike',
    number: 'CASE 01',
    title: 'Phantom 48 m Tree Spike',
    symptomTag: 'CHM Outlier',
    datasetLabel: 'Temperate Forest · 0.27 ha',
    symptomSummary:
      'Your CHM reports Max Canopy Height = 48.2 m across a mature 21 m spruce-oak plot, inflating estimated stand biomass by +68%. Inspecting the raw cloud reveals 4 isolated echoes hovering 27 m above surrounding crowns.',
    telemetryReadout: 'Max Z: 48.2 m · Mean Z: 16.4 m · Isolated Pts: 4 @ Class 1',
    diagramType: 'spike',
    options: [
      {
        id: 'opt-sor',
        label: 'Apply Statistical Outlier Removal (SOR) / ASPRS Class 18 High-Noise filter before CHM gridding',
        isCorrect: true,
        feedback:
          'Correct! Birds, dust, or multi-path echoes create isolated vertical outliers. Filtering points >3σ from k-nearest neighbors (Class 18) restores true 21.8 m canopy max.',
      },
      {
        id: 'opt-lower-slope',
        label: 'Lower Ground Filter Slope Threshold to 0.15',
        isCorrect: false,
        feedback:
          'Lowering CSF ground slope only alters bare-earth vs low-vegetation classification near terrain, leaving high atmospheric spikes untouched.',
      },
      {
        id: 'opt-swap-tls',
        label: 'Re-run with 25 m GEDI footprints instead of ALS',
        isCorrect: false,
        feedback:
          'Switching sensors avoids the local point file rather than cleaning the corrupted ALS cloud before CHM derivation.',
      },
    ],
    jumpAction: {
      label: 'Inspect CHM in 3D',
      dataset: 'forest',
      mode: 'pipeline',
      pipelineStage: 'chm',
    },
  },
  {
    id: 'diag-ridge',
    number: 'CASE 02',
    title: 'Shaved Alpine Ridge in DTM',
    symptomTag: 'Ground Filter Error',
    datasetLabel: 'Alpine Gorge · 30° Slope',
    symptomSummary:
      'After running Cloth Simulation Filtering (CSF), the steep 30° canyon crests appear "shaved off" in the DTM—while bare-earth granite ridges show up as emerald Class 3 vegetation in your classification view.',
    telemetryReadout: 'Slope Threshold: 0.20 · Ground Score: 64% · Ridge Error: -4.1 m',
    diagramType: 'ridge',
    options: [
      {
        id: 'opt-raise-slope',
        label: 'Raise CSF Ground Slope Threshold ≥ 0.55 and allow steeper cloth step iterations',
        isCorrect: true,
        feedback:
          'Correct! Strict flat-terrain thresholds (0.15–0.25) reject steep bare-earth ridges as above-ground canopy. Raising the threshold to ≥0.55 preserves canyon topography.',
      },
      {
        id: 'opt-increase-pt',
        label: 'Increase 3D point display diameter from 0.21 to 0.40',
        isCorrect: false,
        feedback:
          'Point size only changes screen rendering—it does not modify ASPRS Class 2 ground classification.',
      },
      {
        id: 'opt-switch-wavelength',
        label: 'Switch laser wavelength from 1064 nm to 532 nm',
        isCorrect: false,
        feedback:
          'Bare granite reflects 1064 nm well; the geometry error comes from the ground classification algorithm, not optical reflectance.',
      },
    ],
    jumpAction: {
      label: 'Test Slope in 3D',
      dataset: 'alpine',
      mode: 'pipeline',
      pipelineStage: 'ground',
      groundSlopeThreshold: 0.2,
    },
  },
  {
    id: 'diag-blackout',
    number: 'CASE 03',
    title: 'Rainforest Ground Blackout',
    symptomTag: 'Beer-Lambert Attenuation',
    datasetLabel: 'Tropical Rainforest · LAI 6.2',
    symptomSummary:
      'A high-altitude UAV survey (190 m AGL, ±28° FOV, 100 kHz) returned dense upper-crown hits at 32 m, but only 1.8% ground returns—creating coarse, spiky interpolation artifacts across the bare-earth DTM.',
    telemetryReadout: 'Alt: 190 m · FOV: ±28° · Ground Hits: 1.8% · Link SNR: 7.4 dB',
    diagramType: 'blackout',
    options: [
      {
        id: 'opt-photon-budget',
        label: 'Drop altitude ≤ 100 m, narrow FOV ≤ ±18° to reduce 1/cos(θ) oblique leaf path, and raise PRF ≥ 260 kHz',
        isCorrect: true,
        feedback:
          'Correct! Wide off-nadir angles lengthen oblique Beer-Lambert travel (exp(-LAI / cos θ)), while 190 m altitude cuts return power by 1/R². Lowering altitude and narrowing FOV unlocks sub-canopy ground hits.',
      },
      {
        id: 'opt-fly-faster',
        label: 'Double UAV cruise speed to 16 m/s and cut PRF to 60 kHz',
        isCorrect: false,
        feedback:
          'Flying faster at lower PRF reduces pulse density per square meter even further, starving the ground surface of photons.',
      },
      {
        id: 'opt-single-tls',
        label: 'Replace the UAV survey with 1 single corner TLS tripod',
        isCorrect: false,
        feedback:
          'One tripod sees under nearby stems but gets occluded beyond 15 m and cannot map a watershed-scale rainforest.',
      },
    ],
    jumpAction: {
      label: 'Tune Photon Budget',
      dataset: 'rainforest',
      mode: 'physics',
      physicsSubTab: 'budget',
    },
  },
  {
    id: 'diag-water',
    number: 'CASE 04',
    title: 'Roadway & Pond Black Void',
    symptomTag: 'Spectral Absorption / Specular',
    datasetLabel: 'Urban Campus · Wet Storm Drain',
    symptomSummary:
      'Following a rainstorm, a 1550 nm mobile/UAV scan captures crisp concrete walls and boulevard oaks, but the wet asphalt street and retention pond show almost zero returns (black dropout voids).',
    telemetryReadout: 'Sensor: 1550 nm SWIR · Water Refl: 1.8% · Wet Asphalt SNR: 3.1 dB',
    diagramType: 'water',
    options: [
      {
        id: 'opt-bathymetric',
        label: 'Use 532 nm green laser for water column penetration and tighten scan angles near nadir on wet pavement',
        isCorrect: true,
        feedback:
          'Correct! Liquid water strongly absorbs 1550 nm SWIR energy and smooth wet asphalt reflects oblique pulses specularly away from the sensor. 532 nm penetrates clear shallow water while nadir geometry recovers wet road echoes.',
      },
      {
        id: 'opt-increase-fov',
        label: 'Increase scan angle to ±40° so beams skim the water surface',
        isCorrect: false,
        feedback:
          'Oblique grazing angles worsen mirror-like specular reflection away from the receiver, causing complete signal dropout.',
      },
      {
        id: 'opt-chm-norm',
        label: 'Subtract DTM twice during CHM normalization',
        isCorrect: false,
        feedback:
          'If zero laser photons return from the water/wet surface in hardware acquisition, post-processing normalization cannot invent missing echoes.',
      },
    ],
    jumpAction: {
      label: 'Open Wavelength Lab',
      dataset: 'urban',
      mode: 'physics',
      physicsSubTab: 'wavelength',
      wavelengthNm: 1550,
      surfaceId: 'wet-asphalt',
    },
  },
];
