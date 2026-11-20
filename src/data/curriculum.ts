import {
  BadgeDef,
  DatasetId,
  DatasetSpec,
  DisturbancePhase,
  DisturbanceType,
  FieldChallenge,
  PipelineStage,
  PlatformSpec,
  QuizQuestion,
  ScanPlatform,
  TutorialStep,
} from '../types/lidar';

export const RESEARCHER_RANKS: { minXp: number; title: string }[] = [
  { minXp: 0, title: 'Field Assistant' },
  { minXp: 150, title: 'LiDAR Technician' },
  { minXp: 400, title: 'Geospatial Analyst' },
  { minXp: 720, title: 'Canopy Specialist' },
  { minXp: 1080, title: 'Principal Investigator' },
];

export function getResearcherRank(xp: number): {
  current: string;
  nextTitle: string | null;
  nextXp: number | null;
} {
  let current = RESEARCHER_RANKS[0].title;
  let nextTitle: string | null = null;
  let nextXp: number | null = null;

  for (let i = 0; i < RESEARCHER_RANKS.length; i++) {
    if (xp >= RESEARCHER_RANKS[i].minXp) {
      current = RESEARCHER_RANKS[i].title;
      if (i + 1 < RESEARCHER_RANKS.length) {
        nextTitle = RESEARCHER_RANKS[i + 1].title;
        nextXp = RESEARCHER_RANKS[i + 1].minXp;
      } else {
        nextTitle = null;
        nextXp = null;
      }
    }
  }
  return { current, nextTitle, nextXp };
}

export const DATASET_SPECS: Record<DatasetId, DatasetSpec> = {
  forest: {
    id: 'forest',
    name: 'Mixed Temperate Forest',
    shortName: 'Temperate Forest',
    subtitle: 'Multi-species conifer & broadleaf research plot on rolling terrain',
    terrainNote: 'Gentle 8.5% hillside slope with deciduous & spruce canopy gaps.',
    dynamicsNote: '2016 mature canopy -> 2021 windthrow gap -> 2026 sapling recovery.',
    challenges: 'Ideal for individual tree segmentation and carbon flux tracking.',
  },
  urban: {
    id: 'urban',
    name: 'Urban Campus & Streetscape',
    shortName: 'Urban Campus',
    subtitle: 'Multi-story buildings, paved corridor, vehicles & boulevard trees',
    terrainNote: 'Graded urban terrace with sharp vertical facades and flat rooftops.',
    dynamicsNote: '2016 open lot -> 2021 new Research Annex built -> 2026 green roof & trees.',
    challenges: 'Demonstrates planar 1st-return roof echoes vs. porous tree crowns (ASPRS Class 6 vs 5).',
  },
  rainforest: {
    id: 'rainforest',
    name: 'Old-Growth Tropical Rainforest',
    shortName: 'Rainforest',
    subtitle: 'Dense multi-tiered emergent canopy up to 34 m with heavy understory',
    terrainNote: 'Humid river-basin depression with high Leaf Area Index (LAI).',
    dynamicsNote: '2016 closed emergent crowns -> 2021 treefall gap -> 2026 pioneer regrowth.',
    challenges: 'Severe optical attenuation: few laser photons reach the bare earth floor.',
  },
  alpine: {
    id: 'alpine',
    name: 'Alpine Timberline Gorge',
    shortName: 'Alpine Gorge',
    subtitle: 'Steep V-shaped valley walls, exposed boulders & subalpine conifers',
    terrainNote: 'Steep 30° canyon relief (±6.5 m) testing ground-filtering limits.',
    dynamicsNote: '2016 intact ridge -> 2021 avalanche chute clearing -> 2026 slow recovery.',
    challenges: 'Requires higher Ground Filter Slope Threshold to preserve steep ridge terrain.',
  },
};

export const BADGES: BadgeDef[] = [
  {
    id: 'lab-initiate',
    title: 'Lab Initiate',
    category: 'Onboarding',
    xp: 100,
    description:
      'Completed the interactive beginner walkthrough covering LiDAR physics, scan platforms, and processing.',
    criteria: 'Finish all 6 steps of the Guided Tutorial.',
    targetMode: 'overview',
  },
  {
    id: 'photon-hunter',
    title: 'Photon Hunter',
    category: 'Pulse Physics',
    xp: 120,
    description:
      'Mastered multi-return laser ranging by piercing dense forest foliage down to the ground surface.',
    criteria: 'Record a pulse with 3 distinct returns (Canopy, Mid-Story, Ground) in Pulse Physics.',
    targetMode: 'physics',
    targetDataset: 'forest',
  },
  {
    id: 'roof-echo',
    title: 'Roof Echo Specialist',
    category: 'Urban LiDAR',
    xp: 120,
    description:
      'Observed how opaque planar building roofs reflect a single crisp, high-intensity return.',
    criteria: 'In the Urban Campus dataset, fire a pulse hitting a Building Roof in Pulse Physics.',
    targetMode: 'physics',
    targetDataset: 'urban',
  },
  {
    id: 'tls-surveyor',
    title: 'TLS Field Surveyor',
    category: 'Terrestrial Scanning',
    xp: 150,
    description:
      'Eliminated trunk and facade occlusion shadow cones by co-registering 3 ground tripod stations.',
    criteria: 'Select All 3 Combined TLS tripod stations to reach >90% structural completeness.',
    targetMode: 'platforms',
  },
  {
    id: 'multiscale-analyst',
    title: 'Multi-Scale Analyst',
    category: 'Platform Trade-offs',
    xp: 150,
    description:
      'Contrasted point cloud geometry across Terrestrial, Airborne, and Spaceborne LiDAR.',
    criteria: 'Explore TLS, ALS, and Spaceborne platforms and test 2+ colorization modes.',
    targetMode: 'platforms',
  },
  {
    id: 'terrain-calibrator',
    title: 'Terrain Calibrator',
    category: 'Ground Filtering',
    xp: 150,
    description:
      'Tuned ground classification slope sensitivity on steep canyon topography without clipping ridges.',
    criteria: 'In Alpine Gorge, enter Stage 02 Ground Filtering and set Slope Threshold >= 0.55.',
    targetMode: 'pipeline',
    targetDataset: 'alpine',
  },
  {
    id: 'canopy-architect',
    title: 'Canopy Architect',
    category: 'Data Processing',
    xp: 150,
    description:
      'Transformed raw 3D coordinates into a normalized CHM/nDSM and segmented discrete objects.',
    criteria: 'Step through Ground -> CHM/nDSM -> Object Segmentation in the Pipeline.',
    targetMode: 'pipeline',
  },
  {
    id: 'carbon-tracker',
    title: 'Carbon & Urban Tracker',
    category: 'Time-Series Dynamics',
    xp: 160,
    description:
      'Quantified multi-temporal disturbance, urban construction, and carbon stock dynamics.',
    criteria: 'Inspect 2016, 2021, and 2026 in Dynamics and click a segmented tree or building.',
    targetMode: 'pipeline',
  },
  {
    id: 'campaign-commander',
    title: 'Field Campaign Commander',
    category: 'Mission Planning',
    xp: 150,
    description:
      'Executed systematic multi-station TLS grid walks and overlapping UAV/ALS lawnmower flight campaigns.',
    criteria: 'Run a 2×2 or 3×3 TLS Grid Campaign OR complete a Drone Crosshatch Mission.',
    targetMode: 'platforms',
  },
  {
    id: 'disturbance-ecologist',
    title: 'Disturbance Ecologist',
    category: 'Forest Disturbances',
    xp: 160,
    description:
      'Diagnosed structural LiDAR signatures across wildfire severity gradients, clearcut logging, windthrow, and post-disturbance succession.',
    criteria: 'Analyze 3+ disturbance agents and inspect post-event recovery timelines in Disturbances.',
    targetMode: 'disturbances',
  },
  {
    id: 'photon-economist',
    title: 'Photon Economist',
    category: 'First-Principles Engineering',
    xp: 160,
    description:
      'Balanced UAV flight altitude, laser PRF, speed, and swath FOV from first principles to achieve ≥95% ground coverage within battery limits.',
    criteria: 'Pass the Photon Budget UAV Mission challenge in Pulse Physics -> Photon Budget.',
    targetMode: 'physics',
    targetDataset: 'rainforest',
  },
  {
    id: 'orbital-calibrator',
    title: 'Orbital Carbon Calibrator',
    category: 'Allometry & Spaceborne',
    xp: 150,
    description:
      'Calibrated spaceborne RH98 canopy height against field biomass allometry and contrasted GEDI waveforms with ICESat-2 photon counting.',
    criteria: 'Inspect Stage 06 Carbon Calibration in Pipeline and compare GEDI vs. ICESat-2 in Spaceborne.',
    targetMode: 'pipeline',
    targetDataset: 'forest',
  },
  {
    id: 'survey-diagnostician',
    title: 'Survey Diagnostician',
    category: 'Quality Assurance',
    xp: 150,
    description:
      'Troubleshot corrupted point clouds, DTM ridge clipping, rainforest ground blackouts, and wet-surface spectral dropouts.',
    criteria: 'Solve all 4 Fix-the-Broken-Survey Diagnostic Case Studies in the Badges tab.',
    targetMode: 'badges',
  },
  {
    id: 'scholar',
    title: 'Scholar',
    category: 'Glossary Mastery',
    xp: 140,
    description:
      'Matched randomly drawn LiDAR physics, sensor geometry, and ecosystem terms with their scientific definitions.',
    criteria: 'Score 3/3 in the Glossary Pop Quiz inside the Badges menu.',
    targetMode: 'badges',
  },
];

export const FIELD_CHALLENGES: FieldChallenge[] = [
  {
    id: 'ch-rainforest',
    title: 'Pierce the Rainforest',
    badgeId: 'photon-hunter',
    dataset: 'rainforest',
    mode: 'physics',
    objective: 'Fire a 3-return pulse reaching the ground in Rainforest or Forest.',
  },
  {
    id: 'ch-urban-roof',
    title: 'Hard vs. Soft Target',
    badgeId: 'roof-echo',
    dataset: 'urban',
    mode: 'physics',
    objective: 'Switch to Urban Campus and hit a building roof to see a single specular return.',
  },
  {
    id: 'ch-tls-occlusion',
    title: 'Eliminate Shadow Cones',
    badgeId: 'tls-surveyor',
    dataset: 'forest',
    mode: 'platforms',
    objective: 'In TLS mode, select All 3 Combined stations to push completeness past 90%.',
  },
  {
    id: 'ch-campaign',
    title: 'Run Systematic Field Survey',
    badgeId: 'campaign-commander',
    dataset: 'forest',
    mode: 'platforms',
    objective: 'Run a 3×3 TLS Grid Walk or fly a Crosshatch UAV Drone Mission in Scan Platforms.',
  },
  {
    id: 'ch-alpine-csf',
    title: 'Calibrate Steep Gorge CSF',
    badgeId: 'terrain-calibrator',
    dataset: 'alpine',
    mode: 'pipeline',
    objective: 'In Alpine Gorge Stage 02, raise Ground Slope Threshold >= 0.55.',
  },
  {
    id: 'ch-dynamics',
    title: 'Track 10-Year Change',
    badgeId: 'carbon-tracker',
    dataset: 'forest',
    mode: 'pipeline',
    objective: 'Scrub 2016 -> 2021 -> 2026 in Stage 05 and click a segmented object.',
  },
  {
    id: 'ch-disturbance',
    title: 'Diagnose Forest Disturbance',
    badgeId: 'disturbance-ecologist',
    dataset: 'forest',
    mode: 'disturbances',
    objective: 'Inspect Fire, Logging, Windthrow, & Regrowth timelines in the Disturbances tab.',
  },
  {
    id: 'ch-photon-budget',
    title: 'Solve the Photon Budget',
    badgeId: 'photon-economist',
    dataset: 'rainforest',
    mode: 'physics',
    objective: 'Switch to Photon Budget in Pulse Physics and reach ≥95% coverage within 185 Wh.',
  },
  {
    id: 'ch-orbital-calibration',
    title: 'Calibrate Orbital Carbon',
    badgeId: 'orbital-calibrator',
    dataset: 'forest',
    mode: 'pipeline',
    objective: 'Open Stage 06 Carbon Calibration in Pipeline to model RH98 -> AGB allometry & slope bias.',
  },
  {
    id: 'ch-diagnostics',
    title: 'Fix 4 Broken Surveys',
    badgeId: 'survey-diagnostician',
    mode: 'badges',
    objective: 'Diagnose all 4 broken-survey field cases in the Badges Diagnostic Lab.',
  },
  {
    id: 'ch-scholar',
    title: 'Pass the Glossary Pop Quiz',
    badgeId: 'scholar',
    mode: 'badges',
    objective: 'Match 3 randomly drawn glossary terms with their definitions in the Pop Quiz.',
  },
];

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'step-orbit',
    stepNumber: 1,
    title: 'Navigate the 3D Point Cloud',
    targetMode: 'overview',
    instruction:
      'Drag anywhere in the 3D viewport to orbit around the scene, scroll to zoom, and try switching demo datasets (Forest, Urban, Rainforest, Alpine) at the bottom.',
    conceptNote:
      'Point clouds store millions of X, Y, Z coordinates. Rotating in 3D reveals vertical layering between ground, mid-story, roofs, and upper canopy.',
    actionHint: 'Drag in the 3D viewport to rotate the camera.',
    completionKey: 'orbited',
  },
  {
    id: 'step-physics',
    stepNumber: 2,
    title: 'Fire a Multi-Return Laser Pulse',
    targetMode: 'physics',
    instruction:
      'Open Pulse Physics, aim the beam across trees or urban buildings, and click Fire Laser Pulse to inspect the waveform.',
    conceptNote:
      'Porous tree crowns split one laser pulse into 2–4 echoes (Canopy, Branch, Ground), whereas solid building roofs return a single sharp peak.',
    actionHint: 'Open Pulse Physics and fire a laser pulse.',
    completionKey: 'firedPulse',
  },
  {
    id: 'step-tls',
    stepNumber: 3,
    title: 'Solve TLS Trunk Occlusion',
    targetMode: 'platforms',
    instruction:
      'In Scan Platforms, select TLS (Tripod). Inspect single stations (Stn A / B / C) to see shadow cones, then select All 3 Combined.',
    conceptNote:
      'Terrestrial scanners see under the canopy at millimeter detail, but foreground stems block the beam—requiring multiple registered tripod positions.',
    actionHint: 'Select TLS and activate All 3 Combined.',
    completionKey: 'tlsMultiStation',
  },
  {
    id: 'step-air-space',
    stepNumber: 4,
    title: 'Contrast ALS & Spaceborne Footprints',
    targetMode: 'platforms',
    instruction:
      'Switch between ALS (Aircraft) and Spaceborne (GEDI) to observe continuous wall-to-wall mapping versus 25 m orbital footprints.',
    conceptNote:
      'Airborne LiDAR captures every crown and roof continuously; spaceborne missions sample discrete global tracks to measure biome-scale carbon.',
    actionHint: 'Inspect both ALS and Spaceborne platforms.',
    completionKey: 'visitedAirAndSpace',
  },
  {
    id: 'step-pipeline',
    stepNumber: 5,
    title: 'Filter Ground & Normalize to CHM',
    targetMode: 'pipeline',
    instruction:
      'Open Forest & Geo Pipeline and step through Raw -> Ground & DTM -> Normalized CHM/nDSM -> Object Segmentation.',
    conceptNote:
      'Subtracting the Digital Terrain Model (DTM) from raw Z removes hillslope so heights represent true object stature above bare earth.',
    actionHint: 'Advance through to Object Segmentation.',
    completionKey: 'ranSegmentation',
  },
  {
    id: 'step-dynamics',
    stepNumber: 6,
    title: 'Track 10-Year Change & Biomass',
    targetMode: 'pipeline',
    instruction:
      'In Stage 05 Dynamics, scrub 2016 -> 2021 -> 2026 (try both Temperate Forest windthrow and Urban Campus construction!) and click an object.',
    conceptNote:
      'Multi-temporal LiDAR detects treefall gaps, urban development, regrowth height, and net carbon gain or loss.',
    actionHint: 'Inspect 2021 & 2026 dynamics and click a 3D object.',
    completionKey: 'scrubbedDynamics',
  },
];

export const PLATFORM_SPECS: Record<ScanPlatform, PlatformSpec> = {
  tls: {
    id: 'tls',
    name: 'Terrestrial Laser Scanning (TLS)',
    shortName: 'TLS (Tripod)',
    altitudeLabel: '1.6 m Tripod',
    footprintLabel: '3–8 mm beam',
    densityLabel: '5,000–50,000 pts/m²',
    coverageLabel: 'Plot scale (~0.1–1 ha)',
    wavelengthNm: 1550,
    summary:
      'Stationary tripod-mounted scanner firing rapid infrared pulses upward and outward from beneath the canopy or along city streets.',
    strengths:
      'Captures millimeter-accurate stem diameter (DBH), branch architecture, and vertical building facades.',
    limitations:
      'Slow field acquisition and heavy line-of-sight occlusion; requires co-registering multiple scan stations.',
  },
  als: {
    id: 'als',
    name: 'Airborne Laser Scanning (ALS)',
    shortName: 'ALS (Aircraft/UAV)',
    altitudeLabel: '120–1,200 m AGL',
    footprintLabel: '0.15–0.50 m',
    densityLabel: '10–150 pts/m²',
    coverageLabel: 'Watershed / City-wide',
    wavelengthNm: 1064,
    summary:
      'Aircraft or drone sweeping oscillating laser pulses downward across continuous overlapping flight swaths.',
    strengths:
      'Wall-to-wall 3D mapping of canopy tops, building roofs, vertical layering, and bare-earth DTM.',
    limitations:
      'Lower point density on vertical trunks and building walls due to top-down nadir viewing geometry.',
  },
  spaceborne: {
    id: 'spaceborne',
    name: 'Spaceborne LiDAR (GEDI / ICESat-2)',
    shortName: 'Spaceborne (Orbit)',
    altitudeLabel: '~400–500 km Orbit',
    footprintLabel: '13–25 m footprint',
    densityLabel: '~0.01 footprints/ha',
    coverageLabel: 'Global Sampling Tracks',
    wavelengthNm: 1064,
    summary:
      'Orbital laser altimeter sampling discrete footprints spaced ~60 m along-track to measure vertical structure globally.',
    strengths:
      'Unmatched global coverage of canopy height (RH98) and biomass waveforms across every terrestrial biome.',
    limitations:
      'Discrete transects rather than wall-to-wall imagery; wide 25 m footprints blend terrain slope with canopy/roof height.',
  },
};

export const PIPELINE_STAGES: {
  id: PipelineStage;
  step: string;
  title: string;
  subtitle: string;
  explanation: string;
  formula?: string;
}[] = [
  {
    id: 'raw',
    step: '01',
    title: 'Raw Point Cloud',
    subtitle: 'Unclassified X, Y, Z + Intensity',
    explanation:
      'Every laser echo arrives in absolute world elevation (m). Because sites sit on hills or sloped valleys, raw Z mixes terrain elevation with tree and building heights.',
  },
  {
    id: 'ground',
    step: '02',
    title: 'Ground Filtering & DTM',
    subtitle: 'ASPRS Class 2 Bare Earth Separation',
    explanation:
      'Cloth Simulation Filtering (CSF) inverts the cloud and drapes a virtual cloth across lowest points to isolate Ground returns and interpolate a Digital Terrain Model (DTM).',
  },
  {
    id: 'chm',
    step: '03',
    title: 'Normalize & CHM / nDSM',
    subtitle: 'True Height Above Ground',
    explanation:
      'Subtracting the DTM flattens terrain relief to 0.0 m. Gridding the highest normalized vegetation or roof points produces a Canopy Height Model (CHM) or Urban nDSM.',
    formula: 'H_norm = Z_point − DTM(x, y)',
  },
  {
    id: 'segmentation',
    step: '04',
    title: 'Object Segmentation',
    subtitle: 'Tree Crowns & Building Footprints',
    explanation:
      'Local maxima & watershed clustering isolate individual trees (Class 5) for DBH/biomass, while planar RANSAC segmentation extracts building roofs (Class 6) for 3D city models.',
  },
  {
    id: 'dynamics',
    step: '05',
    title: 'Multi-Temporal Dynamics',
    subtitle: 'Growth, Disturbance & Urban Change',
    explanation:
      'Co-registered LiDAR surveys across 2016, 2021, and 2026 quantify canopy mortality gaps, pioneer regeneration, new building construction, and net carbon flux.',
    formula: 'ΔAGB = Σ AGB(t₂) − Σ AGB(t₁)',
  },
  {
    id: 'calibration',
    step: '06',
    title: 'Carbon Calibration',
    subtitle: 'TLS DBH -> ALS CHM -> GEDI RH98 Allometry',
    explanation:
      'Field TLS diameter and wood density calibrate power-law models linking airborne CHM and orbital GEDI RH98 canopy height to Aboveground Biomass (Mg/ha), correcting slope bias and saturation.',
    formula: 'AGB = a · (ρ · RH98)^b · bias(slope)',
  },
];

export const FIELD_QUIZZES: QuizQuestion[] = [
  {
    id: 'q-tof',
    badgeId: 'photon-hunter',
    question:
      'If a laser pulse takes 200 nanoseconds (ns) to travel from an airborne sensor to a tree crown and back, roughly how far away is the target? (c ≈ 0.3 m/ns)',
    options: ['15 meters', '30 meters', '60 meters', '120 meters'],
    correctIndex: 1,
    explanation:
      'Distance d = (c · Δt) / 2 = (0.3 m/ns · 200 ns) / 2 = 30 meters. Dividing by 2 accounts for the round-trip travel time.',
  },
  {
    id: 'q-urban-return',
    badgeId: 'roof-echo',
    question:
      'When an airborne LiDAR pulse strikes a flat concrete building roof compared to a porous oak crown, what return pattern do you expect?',
    options: [
      '3–4 low-intensity returns spread across 10 meters vertically',
      'A single sharp, high-intensity 1st/only return at the roof surface',
      'Only a ground return because roofs are transparent to 1064 nm',
      'Zero returns due to Beer-Lambert attenuation',
    ],
    correctIndex: 1,
    explanation:
      'Solid opaque roofs reflect the entire laser footprint at one elevation, creating a single narrow peak, whereas porous leaves allow partial pulse transmission.',
  },
  {
    id: 'q-tls',
    badgeId: 'tls-surveyor',
    question:
      'Why do terrestrial laser scanning (TLS) surveys place tripods at multiple positions around a forest plot or plaza?',
    options: [
      'To increase laser wavelength from 1064 nm to 1550 nm',
      'To fill line-of-sight occlusion shadows cast behind trunks and facades',
      'To eliminate the need for ground point classification',
      'To expand footprint diameter to 25 meters',
    ],
    correctIndex: 1,
    explanation:
      'Foreground stems and walls block ground-based laser beams, leaving empty shadow cones behind them. Multi-station co-registration resolves 360° geometry.',
  },
  {
    id: 'q-spaceborne',
    badgeId: 'multiscale-analyst',
    question:
      'Which key limitation distinguishes Spaceborne LiDAR (like NASA GEDI) from Airborne LiDAR (ALS)?',
    options: [
      'Spaceborne LiDAR cannot penetrate any vegetation',
      'Spaceborne LiDAR samples discrete orbital footprints rather than wall-to-wall 3D coverage',
      'Spaceborne LiDAR only operates beneath the canopy',
      'Spaceborne LiDAR measures RGB color instead of elevation',
    ],
    correctIndex: 1,
    explanation:
      'GEDI fires 25 m footprints spaced ~60 m along orbital ground tracks, providing global statistical sampling rather than continuous local mapping.',
  },
  {
    id: 'q-slope',
    badgeId: 'terrain-calibrator',
    question:
      'On steep mountain ridges (like an Alpine Gorge), what happens if your Ground Filter Slope Threshold is set too low?',
    options: [
      'Steep bare-earth ridge points are mistakenly classified as vegetation/non-ground',
      'Building roofs turn into trees',
      'Point density increases by 10x',
      'Time-of-flight becomes negative',
    ],
    correctIndex: 0,
    explanation:
      'Overly strict flat-terrain thresholds reject steep hillside slopes as above-ground objects, creating holes in the Digital Terrain Model (DTM).',
  },
  {
    id: 'q-chm',
    badgeId: 'canopy-architect',
    question:
      'What mathematical operation creates a terrain-normalized point cloud before building a Canopy Height Model (CHM) or Urban nDSM?',
    options: [
      'Z_point + DSM(x, y)',
      'Z_point − DTM(x, y)',
      'Intensity × Return Number',
      'DSM(x, y) / Scan Angle',
    ],
    correctIndex: 1,
    explanation:
      'Subtracting the bare-earth Digital Terrain Model (DTM) from raw point elevation removes topographic slope so Z represents height above ground.',
  },
  {
    id: 'q-campaign',
    badgeId: 'campaign-commander',
    question:
      'Why do UAV/ALS LiDAR drone missions use a crosshatch (orthogonal N–S + E–W) flight grid with overlapping swaths?',
    options: [
      'To eliminate wind from the atmosphere',
      'To double point density, illuminate opposite sides of crowns/walls, and tie strips via boresight calibration',
      'To convert discrete returns into 25 m spaceborne footprints',
      'To turn conifer needles into broadleaf foliage',
    ],
    correctIndex: 1,
    explanation:
      'Orthogonal overlapping flight lines reduce scan-angle edge shadows, enable strip-to-strip geometric alignment, and multiply point density across vertical edges.',
  },
  {
    id: 'q-disturbance',
    badgeId: 'disturbance-ecologist',
    question:
      'In a LiDAR vertical height profile, how can you distinguish stand-replacing wildfire from clearcut logging immediately after the event?',
    options: [
      'Wildfire consumes foliage while leaving charred standing snags (10–22 m); clearcut logging removes boles down to low stumps/slash (<1.5 m)',
      'Clearcut logging creates higher ground return occlusion than old-growth forest',
      'Wildfire removes all bare-earth ground returns',
      'Both look identical at every height bin',
    ],
    correctIndex: 0,
    explanation:
      'High-severity wildfire incinerates needles and fine branches, leaving vertical charred trunks (snags), whereas mechanical harvesting removes boles leaving low cut stumps and harvest slash.',
  },
  {
    id: 'q-photon-budget',
    badgeId: 'photon-economist',
    question:
      'When flying a UAV LiDAR over a dense tropical rainforest under a strict battery limit, why does widening scan FOV above 28° hurt bare-earth DTM quality?',
    options: [
      'Wider scan angles increase oblique path length (1 / cos θ) through leaves, increasing Beer-Lambert attenuation and reducing SNR',
      'Wider FOV freezes the GNSS receiver',
      'Wider FOV turns 1064 nm photons into acoustic waves',
      'Wider FOV eliminates swath overlap',
    ],
    correctIndex: 0,
    explanation:
      'At high off-nadir angles, laser beams slice obliquely through more foliage (Beer-Lambert exp(-LAI / cos θ)) and travel farther to the ground (1/R² drop), slashing ground penetration.',
  },
  {
    id: 'q-calibration',
    badgeId: 'orbital-calibrator',
    question:
      'How does uncompensated steep terrain slope inside a 25 m spaceborne LiDAR footprint bias canopy height (RH98) and biomass estimates?',
    options: [
      'Terrain relief broadens the ground pulse and raises apparent RH98, overestimating canopy height and AGB unless corrected by a DTM',
      'Terrain slope always shrinks RH98 down to 0 m',
      'Slope converts 1064 nm photons into 532 nm green photons',
      'Slope has zero effect on wide footprints',
    ],
    correctIndex: 0,
    explanation:
      'Because a 25 m beam hits uphill ground higher than downhill ground, topographic relief stretches the waveform vertically—inflating RH98 and allometric biomass if slope is ignored.',
  },
];

export const DISTURBANCE_SPECS: Record<
  DisturbanceType,
  {
    id: DisturbanceType;
    label: string;
    shortLabel: string;
    accentHex: string;
    mechanism: string;
    lidarSignature: string;
  }
> = {
  fire: {
    id: 'fire',
    label: 'Wildfire & Snag Dynamics',
    shortLabel: 'Wildfire',
    accentHex: '#f97316',
    mechanism:
      'Surface-to-crown combustion consumes foliage & fine twigs while leaving fire-killed standing deadwood (snags) across high-severity patches.',
    lidarSignature:
      'Upper crown returns vanish while vertical snag columns (Class 6) persist; bare ground exposure spikes, followed by dense 2–6 m shrub/sapling cohort.',
  },
  logging: {
    id: 'logging',
    label: 'Harvest & Clearcut Block',
    shortLabel: 'Logging',
    accentHex: '#eab308',
    mechanism:
      'Selective thinning or patch clearcut physically extracts merchantable boles, creating razor-sharp canopy edges and compacted skid trails.',
    lidarSignature:
      'Near-total collapse of mid/upper canopy bins inside the cut block down to <1.2 m stumps & slash (Class 7), leaving unharvested buffer strips intact.',
  },
  windthrow: {
    id: 'windthrow',
    label: 'Storm Blowdown & Windthrow',
    shortLabel: 'Windthrow',
    accentHex: '#38bdf8',
    mechanism:
      'Extreme convective wind gusts snap or uproot tall exposed conifers along dominant wind vectors, toppling trunks horizontally with root-wads.',
    lidarSignature:
      'Abrupt height drop from 22 m crowns to 0.5–1.8 m horizontal Coarse Woody Debris (CWD) logs aligned along the storm vector plus snapped mid-height stubs.',
  },
  regrowth: {
    id: 'regrowth',
    label: 'Succession & Canopy Closure',
    shortLabel: 'Regrowth',
    accentHex: '#10b981',
    mechanism:
      'Following canopy opening, pioneer birch and pine cohorts race upward, transforming a bimodal gap profile back into a multi-layered closed canopy.',
    lidarSignature:
      'Vertical Complexity Index (VCI) climbs as dense 3–12 m regeneration fills the mid-story underneath residual legacy seed trees.',
  },
};

export const DISTURBANCE_PHASES: {
  phase: DisturbancePhase;
  label: string;
  shortLabel: string;
}[] = [
  { phase: 0, label: 'T0 · Pre-Event Intact', shortLabel: 'T0 Pre' },
  { phase: 1, label: 'T1 · Immediate Impact (Yr 0)', shortLabel: 'T1 Impact' },
  { phase: 2, label: 'T2 · Pioneer Colonization (+5 yr)', shortLabel: 'T2 +5 yr' },
  { phase: 3, label: 'T3 · Structural Recovery (+15 yr)', shortLabel: 'T3 +15 yr' },
];

