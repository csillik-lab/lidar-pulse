import {
  AppMode,
  DatasetId,
  DisturbanceType,
  PipelineStage,
  ScanPlatform,
} from '../types/lidar';

export type GlossaryCategory =
  | 'all'
  | 'physics'
  | 'platforms'
  | 'processing'
  | 'disturbances';

export interface GlossaryTerm {
  id: string;
  term: string;
  acronym?: string;
  category: Exclude<GlossaryCategory, 'all'>;
  summary: string;
  definition: string;
  whyItMatters: string;
  formulaOrUnit?: string;
  relatedIds: string[];
  jumpTarget: {
    label: string;
    mode: AppMode;
    dataset?: DatasetId;
    platform?: ScanPlatform;
    pipelineStage?: PipelineStage;
    disturbanceType?: DisturbanceType;
  };
}

export const GLOSSARY_CATEGORIES: { id: GlossaryCategory; label: string }[] = [
  { id: 'all', label: 'All Terms' },
  { id: 'physics', label: 'Physics & Pulses' },
  { id: 'platforms', label: 'Sensors & Campaigns' },
  { id: 'processing', label: 'Processing & Metrics' },
  { id: 'disturbances', label: 'Disturbances & Ecology' },
];

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    id: 'lidar',
    term: 'Light Detection and Ranging',
    acronym: 'LiDAR',
    category: 'physics',
    summary: 'Active optical remote sensing using rapid near-infrared laser pulses.',
    definition:
      'An active sensing technology that illuminates targets with laser light (typically 905 nm, 1064 nm, or 1550 nm) and measures the travel time and intensity of backscattered photons to reconstruct precise 3D geometry.',
    whyItMatters:
      'Unlike passive optical cameras that only capture 2D top-of-canopy reflectance in sunlight, LiDAR penetrates gaps in leaves to map 3D forest architecture, bare-earth terrain, and urban structures directly.',
    formulaOrUnit: 'λ = 1064 nm (ALS/GEDI) · 1550 nm (TLS)',
    relatedIds: ['tof', 'multi-return', 'point-cloud'],
    jumpTarget: {
      label: 'Explore 3D Overview',
      mode: 'overview',
      dataset: 'forest',
    },
  },
  {
    id: 'tof',
    term: 'Time-of-Flight Ranging',
    acronym: 'ToF',
    category: 'physics',
    summary: 'Converting nanosecond photon round-trip delay into target range.',
    definition:
      'Because light travels through air at c ≈ 0.29979 m/ns, a LiDAR receiver timestamps the exact nanosecond delay Δt between emitting a pulse and detecting each reflected echo, dividing by two for the round trip.',
    whyItMatters:
      'Sub-nanosecond timing precision translates directly into centimeter-level range accuracy, allowing researchers to resolve individual tree branches and building parapets from hundreds of meters away.',
    formulaOrUnit: 'd = (c · Δt) / 2  |  c ≈ 0.29979 m/ns',
    relatedIds: ['lidar', 'multi-return', 'beam-footprint'],
    jumpTarget: {
      label: 'Test in Pulse Physics',
      mode: 'physics',
      dataset: 'forest',
    },
  },
  {
    id: 'multi-return',
    term: 'Multi-Return Discrete Echoes',
    acronym: 'R1 / R2 / R3',
    category: 'physics',
    summary: 'Splitting one laser pulse into sequential echoes as it passes through foliage.',
    definition:
      'When a finite-width laser beam strikes a porous tree crown, part of its energy reflects off upper leaves (1st Return), while remaining photons pass through canopy gaps to hit mid-story branches (2nd Return) and bare earth (Last Return). Solid building roofs stop the beam at a single sharp 1st-and-only return.',
    whyItMatters:
      'Return number is a primary cue for separating vegetation from impervious urban surfaces and diagnosing canopy vertical layering.',
    formulaOrUnit: '1–5 discrete returns per laser shot',
    relatedIds: ['tof', 'beer-lambert', 'full-waveform'],
    jumpTarget: {
      label: 'Fire Multi-Return Pulse',
      mode: 'physics',
      dataset: 'urban',
    },
  },
  {
    id: 'full-waveform',
    term: 'Full-Waveform LiDAR',
    acronym: 'WF',
    category: 'physics',
    summary: 'Digitizing the entire continuous energy envelope returned over time.',
    definition:
      'Instead of thresholding a few discrete peaks, full-waveform receivers digitize returned laser intensity continuously (every ~1 ns / 15 cm vertically). NASA GEDI records 25 m wide footprints as continuous waveforms.',
    whyItMatters:
      'Full waveforms capture subtle vertical foliage distributions inside dense rainforests and preserve complete vertical energy profiles without discrete peak-detection bias.',
    formulaOrUnit: 'Waveform amplitude vs. height above ground (0–34 m)',
    relatedIds: ['gedi', 'multi-return', 'beam-footprint'],
    jumpTarget: {
      label: 'Inspect GEDI Waveforms',
      mode: 'platforms',
      platform: 'spaceborne',
    },
  },
  {
    id: 'beer-lambert',
    term: 'Beer-Lambert Canopy Attenuation',
    acronym: 'Gap Prob.',
    category: 'physics',
    summary: 'Exponential decay of ground-reaching laser energy as leaf area increases.',
    definition:
      'As laser pulses travel downward through foliage of Leaf Area Index (LAI), the probability of reaching bare soil without interception drops exponentially with canopy density and path length.',
    whyItMatters:
      'In old-growth tropical rainforests (high LAI), very few photons reach the forest floor—making high pulse density or wide scan coverage essential for building accurate terrain models.',
    formulaOrUnit: 'P(ground) = exp(−k · LAI)',
    relatedIds: ['multi-return', 'dtm-dsm'],
    jumpTarget: {
      label: 'Test in Rainforest',
      mode: 'physics',
      dataset: 'rainforest',
    },
  },
  {
    id: 'beam-footprint',
    term: 'Beam Divergence & Footprint',
    acronym: 'Footprint Ø',
    category: 'physics',
    summary: 'Laser spot diameter at target range controlled by beam divergence and altitude.',
    definition:
      'Laser beams spread slightly with distance. Terrestrial scanners produce millimeter spots (3–8 mm), airborne sensors illuminate 0.15–0.50 m spots, and orbital missions like GEDI produce ~25 m diameter footprints from 400 km altitude.',
    whyItMatters:
      'Larger footprints integrate multiple tree crowns and terrain slope into one echo, smoothing out fine gaps while accelerating global sampling.',
    formulaOrUnit: 'Ø ≈ Range × Divergence (mrad)',
    relatedIds: ['tof', 'gedi', 'tls'],
    jumpTarget: {
      label: 'Adjust Footprint Ø',
      mode: 'physics',
      dataset: 'forest',
    },
  },
  {
    id: 'point-cloud',
    term: '3D Point Cloud',
    acronym: 'LAS / LAZ',
    category: 'platforms',
    summary: 'Unordered 3D spatial dataset storing X, Y, Z coordinates and return attributes.',
    definition:
      'The fundamental LiDAR data product: millions of georeferenced 3D points each carrying coordinates (X, Y, Z), backscattered Intensity, Return Number, Scan Angle, and Classification code.',
    whyItMatters:
      'Point clouds provide true volumetric measurements of forests, canyons, and cities without perspective distortion.',
    formulaOrUnit: 'Attributes: X, Y, Z, Intensity, Return#, Class',
    relatedIds: ['asprs-class', 'lidar', 'chm-ndsm'],
    jumpTarget: {
      label: 'Inspect Raw Point Cloud',
      mode: 'pipeline',
      pipelineStage: 'raw',
    },
  },
  {
    id: 'asprs-class',
    term: 'ASPRS Point Classification',
    acronym: 'Class ID',
    category: 'processing',
    summary: 'Standard numeric labels assigning each 3D point to ground, canopy, building, or deadwood.',
    definition:
      'The American Society for Photogrammetry and Remote Sensing (ASPRS) standard classifies LiDAR points into discrete physical categories—such as Bare Earth Ground, Low/High Vegetation, Stem Wood, Buildings, Standing Snags, and Coarse Woody Debris.',
    whyItMatters:
      'Separating classes ensures buildings are not counted as tall trees in biomass inventories and bare earth is cleanly isolated for flood and terrain modeling.',
    formulaOrUnit: 'Ground · Stem · Canopy · Building · Snag · CWD',
    relatedIds: ['csf', 'point-cloud', 'snag-cwd'],
    jumpTarget: {
      label: 'View Ground Classification',
      mode: 'pipeline',
      pipelineStage: 'ground',
    },
  },
  {
    id: 'tls',
    term: 'Terrestrial Laser Scanning',
    acronym: 'TLS',
    category: 'platforms',
    summary: 'Tripod-mounted ground LiDAR capturing millimeter stem & facade geometry.',
    definition:
      'A stationary tripod scanner positioned ~1.6 m above the forest floor or sidewalk that sweeps 360° horizontally and upward, achieving 5,000–50,000 pts/m² on lower trunks, branches, and walls.',
    whyItMatters:
      'TLS enables non-destructive stem diameter (DBH) measurement, quantitative structure modeling (QSM), and calibration of airborne and satellite allometry.',
    formulaOrUnit: '1.6 m tripod · 1550 nm · mm precision',
    relatedIds: ['occlusion', 'dbh-fit', 'als'],
    jumpTarget: {
      label: 'Run TLS Grid Campaign',
      mode: 'platforms',
      platform: 'tls',
    },
  },
  {
    id: 'occlusion',
    term: 'Line-of-Sight Occlusion',
    acronym: 'Shadow Cone',
    category: 'platforms',
    summary: 'Missing data wedges cast behind opaque tree trunks or buildings.',
    definition:
      'In single-station TLS surveys, foreground stems and walls intercept all laser beams along that azimuth, leaving empty radial shadow wedges behind them.',
    whyItMatters:
      'Co-registering a 2×2 or 3×3 multi-station plot grid eliminates occlusion shadows and raises trunk completeness from ~49% to >94%.',
    formulaOrUnit: 'Single Stn ~49% -> 3×3 Grid ~98% completeness',
    relatedIds: ['tls', 'dbh-fit'],
    jumpTarget: {
      label: 'Compare Single vs 3×3 Grid',
      mode: 'platforms',
      platform: 'tls',
    },
  },
  {
    id: 'dbh-fit',
    term: 'Stem DBH & Algebraic Circle Fit',
    acronym: 'DBH (1.3 m)',
    category: 'platforms',
    summary: 'Extracting Diameter at Breast Height from a horizontal stem slice.',
    definition:
      'Standard forestry measures trunk diameter at 1.3 m above ground (DBH). Extracting a thin ΔZ slice (0.15–0.25 m) of stem points and fitting a least-squares circle recovers DBH, basal area, and stem wood biomass.',
    whyItMatters:
      'Accurate DBH fitting requires multi-angle arc coverage (>240°); single-sided scans yield larger diameter errors and fit RMSE.',
    formulaOrUnit: 'DBH measured at H = 1.30 m AGL · BA = π r²',
    relatedIds: ['tls', 'occlusion', 'agb-carbon'],
    jumpTarget: {
      label: 'Open Stem DBH Tool',
      mode: 'platforms',
      platform: 'tls',
    },
  },
  {
    id: 'als',
    term: 'Airborne & UAV Laser Scanning',
    acronym: 'ALS / UAV',
    category: 'platforms',
    summary: 'Top-down aircraft or drone swath mapping across watersheds and cities.',
    definition:
      'A downward-looking LiDAR payload flown on fixed-wing aircraft (400+ m) or multirotor UAV drones (40–120 m) along parallel serpentine or orthogonal crosshatch flight lines with overlapping swaths.',
    whyItMatters:
      'ALS delivers continuous wall-to-wall CHM, DTM, and 3D building models at 10–150+ pts/m² across hectares to entire regions.',
    formulaOrUnit: 'Crosshatch pass = 2× azimuths & strip calibration',
    relatedIds: ['tls', 'gedi', 'chm-ndsm'],
    jumpTarget: {
      label: 'Plan UAV Drone Mission',
      mode: 'platforms',
      platform: 'als',
    },
  },
  {
    id: 'gedi',
    term: 'NASA GEDI & Relative Height Metrics',
    acronym: 'RH98 / RH50',
    category: 'platforms',
    summary: 'Orbital 25 m waveform footprints and cumulative vertical energy quantiles.',
    definition:
      'The Global Ecosystem Dynamics Investigation (GEDI) aboard the International Space Station fires 25 m footprints along orbital ground tracks. Relative Height metrics (RH25, RH50, RH98) mark the heights above ground containing 25%, 50%, and 98% of cumulative returned waveform energy.',
    whyItMatters:
      'RH98 approximates top canopy height globally, while steep terrain broadens the ground return and can bias canopy metrics without slope correction.',
    formulaOrUnit: '25 m footprint · ~60 m along-track · ~400 km orbit',
    relatedIds: ['full-waveform', 'beam-footprint', 'agb-carbon'],
    jumpTarget: {
      label: 'Inspect GEDI Footprints',
      mode: 'platforms',
      platform: 'spaceborne',
    },
  },
  {
    id: 'csf',
    term: 'Cloth Simulation Filtering',
    acronym: 'CSF',
    category: 'processing',
    summary: 'Inverting the point cloud and draping a virtual cloth to isolate bare ground.',
    definition:
      'A widely used ground-filtering algorithm that flips the point cloud upside down and drops a rigid simulated cloth onto the lowest surfaces. Points within a slope/height threshold of the cloth become bare earth.',
    whyItMatters:
      'In steep topography like the Alpine Gorge, too low a slope threshold misclassifies steep ridges as trees and punches holes in the terrain model.',
    formulaOrUnit: 'Tunable Ground Slope Threshold (0.15–0.75)',
    relatedIds: ['dtm-dsm', 'asprs-class'],
    jumpTarget: {
      label: 'Calibrate Alpine CSF',
      mode: 'pipeline',
      dataset: 'alpine',
      pipelineStage: 'ground',
    },
  },
  {
    id: 'dtm-dsm',
    term: 'DTM vs. DSM',
    acronym: 'DTM / DSM',
    category: 'processing',
    summary: 'Bare-earth terrain elevation surface (DTM) vs. top-of-canopy/roof surface (DSM).',
    definition:
      'The Digital Terrain Model (DTM) interpolates only bare-earth ground returns, whereas the Digital Surface Model (DSM) tracks the highest laser echoes (tree crowns, rooftops, and exposed ground).',
    whyItMatters:
      'Both surfaces are needed together: subtracting DTM from DSM isolates pure vertical structure above the ground.',
    formulaOrUnit: 'DTM (Ground Class) · DSM (1st Returns)',
    relatedIds: ['csf', 'chm-ndsm'],
    jumpTarget: {
      label: 'Visualize DTM Wireframe',
      mode: 'pipeline',
      pipelineStage: 'ground',
    },
  },
  {
    id: 'chm-ndsm',
    term: 'CHM & Urban nDSM Normalization',
    acronym: 'CHM / nDSM',
    category: 'processing',
    summary: 'Subtracting terrain elevation so every point shows true height above ground.',
    definition:
      'Terrain normalization subtracts DTM(x, y) from each point’s Z elevation, flattening hills to a 0.0 m datum. The upper envelope becomes a Canopy Height Model (CHM) in forests or normalized Digital Surface Model (nDSM) in cities.',
    whyItMatters:
      'Without normalization, a short sapling on a hilltop appears higher than a 30 m giant in a valley.',
    formulaOrUnit: 'H_norm = Z_point − DTM(x, y)',
    relatedIds: ['dtm-dsm', 'segmentation', 'agb-carbon'],
    jumpTarget: {
      label: 'Run CHM Normalization',
      mode: 'pipeline',
      pipelineStage: 'chm',
    },
  },
  {
    id: 'segmentation',
    term: 'Crown & Building Segmentation',
    acronym: 'Watershed / RANSAC',
    category: 'processing',
    summary: 'Delineating discrete trees and planar rooftops from normalized point clouds.',
    definition:
      'Watershed and local-maxima algorithms detect tree peaks on a CHM and partition crowns into individual tree objects, while RANSAC planar fitting extracts flat building roofs and vertical walls.',
    whyItMatters:
      'Object-level segmentation converts billions of raw points into actionable ecological and urban inventories (height, crown radius, roof area, and biomass per object).',
    formulaOrUnit: 'Individual Tree Detection (ITD) & 3D Rooftops',
    relatedIds: ['chm-ndsm', 'agb-carbon', 'dbh-fit'],
    jumpTarget: {
      label: 'Inspect Segmented Objects',
      mode: 'pipeline',
      pipelineStage: 'segmentation',
    },
  },
  {
    id: 'agb-carbon',
    term: 'Aboveground Biomass & Carbon Stock',
    acronym: 'AGB / ΔC',
    category: 'processing',
    summary: 'Estimating forest wood mass and carbon sequestration from LiDAR structure.',
    definition:
      'Allometric equations link tree height, DBH, and wood density to dry Aboveground Biomass (AGB in Mg/ha). Roughly 47% of dry woody biomass is stored elemental carbon; multi-temporal LiDAR tracks net ΔAGB.',
    whyItMatters:
      'Quantifying forest carbon flux across disturbance and regrowth cycles is essential for climate modeling and conservation MRV.',
    formulaOrUnit: 'Carbon ≈ 0.47 × AGB (Mg C/ha)',
    relatedIds: ['segmentation', 'dbh-fit', 'vci'],
    jumpTarget: {
      label: 'Track 10-Yr Carbon Dynamics',
      mode: 'pipeline',
      dataset: 'forest',
      pipelineStage: 'dynamics',
    },
  },
  {
    id: 'vci',
    term: 'Vertical Complexity Index',
    acronym: 'VCI',
    category: 'disturbances',
    summary: 'Shannon evenness metric measuring multi-layered vertical canopy diversity.',
    definition:
      'Computed from the normalized vertical height histogram (0–30 m bins), VCI ranges from 0 (single flat height layer) to 1 (foliage evenly distributed across understory, mid-story, and upper canopy strata).',
    whyItMatters:
      'VCI sensitively captures post-fire or post-windthrow structural recovery years before peak canopy height reaches old-growth levels.',
    formulaOrUnit: 'VCI = −Σ pᵢ ln(pᵢ) / ln(N_bins) ∈ [0, 1]',
    relatedIds: ['snag-cwd', 'agb-carbon', 'chm-ndsm'],
    jumpTarget: {
      label: 'Analyze Recovery Profile',
      mode: 'disturbances',
      disturbanceType: 'regrowth',
    },
  },
  {
    id: 'snag-cwd',
    term: 'Snags & Coarse Woody Debris',
    acronym: 'Class 6 / 7 CWD',
    category: 'disturbances',
    summary: 'Standing deadwood columns and toppled logs left by fire, windthrow, or logging.',
    definition:
      'Disturbances leave distinct 3D legacies: high-severity wildfire strips foliage while leaving standing charred trunks (snags), storm windthrow aligns horizontal downed logs (CWD) along wind corridors, and clearcuts leave low stumps and slash.',
    whyItMatters:
      'Distinguishing deadwood pools from live canopy prevents overestimating live carbon and lets remote sensing classify disturbance agents automatically.',
    formulaOrUnit: 'Live AGB -> Deadwood CWD Transfer',
    relatedIds: ['vci', 'asprs-class', 'agb-carbon'],
    jumpTarget: {
      label: 'Inspect Wildfire Snags',
      mode: 'disturbances',
      disturbanceType: 'fire',
    },
  },
];
