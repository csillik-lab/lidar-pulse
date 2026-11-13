import {
  AppMode,
  DatasetId,
  IssOrbitState,
  PhotonBudgetConfig,
  PhotonBudgetResult,
  ScanPlatform,
  SceneMetrics,
} from '../types/lidar';
import { DATASET_SPECS, getResearcherRank } from '../data/curriculum';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const ISS_INCLINATION_DEG = 51.64;
const ISS_PERIOD_MIN = 92.9;

function wrapLon(lon: number): number {
  let l = ((lon + 180) % 360 + 360) % 360 - 180;
  if (l === -180) l = 180;
  return l;
}

export function classifyOverpassBiome(lat: number, lon: number): {
  biome: DatasetId;
  regionLabel: string;
} {
  const absLat = Math.abs(lat);
  if (absLat <= 16) {
    if (lon >= -80 && lon <= -45) return { biome: 'rainforest', regionLabel: 'Amazon Basin Tropical Corridor' };
    if (lon >= 10 && lon <= 32) return { biome: 'rainforest', regionLabel: 'Congo Basin Canopy Track' };
    if (lon >= 95 && lon <= 150) return { biome: 'rainforest', regionLabel: 'Maritime SE Asia Rainforest' };
    return { biome: 'rainforest', regionLabel: 'Equatorial GEDI Tropical Belt' };
  }
  if (absLat >= 43 && ((lon >= 5 && lon <= 17) || (lon >= -124 && lon <= -104) || (lon >= -76 && lon <= -64))) {
    return { biome: 'alpine', regionLabel: 'Alpine / Cordilleran Timberline' };
  }
  if (
    (lat >= 32 && lat <= 45 && lon >= -123 && lon <= -70) ||
    (lat >= 46 && lat <= 54 && lon >= -2 && lon <= 22) ||
    (lat >= 30 && lat <= 40 && lon >= 115 && lon <= 142)
  ) {
    return { biome: 'urban', regionLabel: 'Mid-Latitude Urban & Peri-Urban' };
  }
  return { biome: 'forest', regionLabel: 'Temperate Mixed Forest Belt' };
}

/**
 * Generates an orbital ground-track arc (+/- 35 min) through an arbitrary live (lat, lon)
 * constrained to the ISS 51.64-degree orbital inclination.
 */
export function computeTrackThroughLatLon(
  latDeg: number,
  lonDeg: number,
  ascending = true,
): { lat: number; lon: number }[] {
  const meanMotionRadPerMin = (Math.PI * 2) / ISS_PERIOD_MIN;
  const earthRotDegPerMin = 360 / 1436.07;
  const incRad = ISS_INCLINATION_DEG * DEG2RAD;

  const sinU = Math.max(-0.999, Math.min(0.999, Math.sin(latDeg * DEG2RAD) / Math.sin(incRad)));
  let u0 = Math.asin(sinU);
  if (!ascending) {
    u0 = Math.PI - u0;
  }

  const orbitalLonOffset0 =
    Math.atan2(Math.cos(incRad) * Math.sin(u0), Math.cos(u0)) * RAD2DEG;
  const ascNodeLon0 = lonDeg - orbitalLonOffset0;

  const trackPoints: { lat: number; lon: number }[] = [];
  for (let dtMin = -35; dtMin <= 35; dtMin += 2.0) {
    const u = u0 + dtMin * meanMotionRadPerMin;
    const pLat = Math.asin(Math.sin(incRad) * Math.sin(u)) * RAD2DEG;
    const pNode = ascNodeLon0 - dtMin * earthRotDegPerMin;
    const pOff = Math.atan2(Math.cos(incRad) * Math.sin(u), Math.cos(u)) * RAD2DEG;
    trackPoints.push({
      lat: Number(pLat.toFixed(2)),
      lon: Number(wrapLon(pNode + pOff).toFixed(2)),
    });
  }
  return trackPoints;
}

/**
 * Propagates a live ISS state forward by dtSec along its 51.64-degree inclined orbit.
 */
export function propagateIssFromPosition(
  latDeg: number,
  lonDeg: number,
  dtSec: number,
  ascending = true,
): { lat: number; lon: number; ascending: boolean; trackPoints: { lat: number; lon: number }[] } {
  const meanMotionRadPerMin = (Math.PI * 2) / ISS_PERIOD_MIN;
  const earthRotDegPerMin = 360 / 1436.07;
  const incRad = ISS_INCLINATION_DEG * DEG2RAD;
  const dtMin = dtSec / 60;

  const sinU = Math.max(-0.999, Math.min(0.999, Math.sin(latDeg * DEG2RAD) / Math.sin(incRad)));
  let u0 = Math.asin(sinU);
  if (!ascending) {
    u0 = Math.PI - u0;
  }
  const orbitalLonOffset0 =
    Math.atan2(Math.cos(incRad) * Math.sin(u0), Math.cos(u0)) * RAD2DEG;
  const ascNodeLon0 = lonDeg - orbitalLonOffset0;

  const u1 = u0 + dtMin * meanMotionRadPerMin;
  const nextLat = Math.asin(Math.sin(incRad) * Math.sin(u1)) * RAD2DEG;
  const nextNode = ascNodeLon0 - dtMin * earthRotDegPerMin;
  const nextOff = Math.atan2(Math.cos(incRad) * Math.sin(u1), Math.cos(u1)) * RAD2DEG;
  const nextLon = wrapLon(nextNode + nextOff);
  const nextAscending = Math.cos(u1) >= 0;

  return {
    lat: Number(nextLat.toFixed(2)),
    lon: Number(nextLon.toFixed(2)),
    ascending: nextAscending,
    trackPoints: computeTrackThroughLatLon(nextLat, nextLon, nextAscending),
  };
}

/**
 * Computes deterministic ISS / GEDI orbital sub-satellite track from epoch timestamp,
 * calibrated around real 51.64 deg inclination and 92.9 min orbital period.
 */
export function computeKeplerianIssOrbit(timestampMs: number): IssOrbitState {
  const epochRefMs = Date.UTC(2026, 0, 1, 0, 0, 0);
  const elapsedMin = (timestampMs - epochRefMs) / 60000;
  const meanMotionRadPerMin = (Math.PI * 2) / ISS_PERIOD_MIN;
  const earthRotDegPerMin = 360 / 1436.07;

  const argLat = elapsedMin * meanMotionRadPerMin + 0.84;
  const lat = Math.asin(Math.sin(ISS_INCLINATION_DEG * DEG2RAD) * Math.sin(argLat)) * RAD2DEG;

  const ascNodeLon = -42 - elapsedMin * earthRotDegPerMin;
  const orbitalLonOffset =
    Math.atan2(
      Math.cos(ISS_INCLINATION_DEG * DEG2RAD) * Math.sin(argLat),
      Math.cos(argLat),
    ) * RAD2DEG;
  const lon = wrapLon(ascNodeLon + orbitalLonOffset);

  const trackPoints: { lat: number; lon: number }[] = [];
  for (let dtMin = -35; dtMin <= 35; dtMin += 2.0) {
    const tMin = elapsedMin + dtMin;
    const u = tMin * meanMotionRadPerMin + 0.84;
    const pLat = Math.asin(Math.sin(ISS_INCLINATION_DEG * DEG2RAD) * Math.sin(u)) * RAD2DEG;
    const pNode = -42 - tMin * earthRotDegPerMin;
    const pOff =
      Math.atan2(Math.cos(ISS_INCLINATION_DEG * DEG2RAD) * Math.sin(u), Math.cos(u)) * RAD2DEG;
    trackPoints.push({
      lat: Number(pLat.toFixed(2)),
      lon: Number(wrapLon(pNode + pOff).toFixed(2)),
    });
  }

  const { biome, regionLabel } = classifyOverpassBiome(lat, lon);
  return {
    latitude: Number(lat.toFixed(2)),
    longitude: Number(lon.toFixed(2)),
    altitudeKm: 418.4,
    velocityKmS: 7.66,
    timestampMs,
    source: 'keplerian',
    overpassBiome: biome,
    overpassRegionLabel: regionLabel,
    trackPoints,
  };
}

/**
 * First-Principles Photon Budget & UAV Battery Solver for dense canopy ground mapping.
 */
export function evaluatePhotonBudget(
  dataset: DatasetId,
  cfg: PhotonBudgetConfig,
): PhotonBudgetResult {
  const surveyAreaHa = 25; // Standard 500 m x 500 m watershed / campus campaign block
  const sideM = 500;
  const fovRad = cfg.fovHalfDeg * DEG2RAD;
  const swathWidthM = Math.max(18, 2 * cfg.altitudeM * Math.tan(fovRad));
  const effectiveStepM = swathWidthM * 0.72; // 28% sidelap
  const flightLines = Math.max(3, Math.ceil(sideM / effectiveStepM));
  const totalDistM = flightLines * sideM + (flightLines - 1) * effectiveStepM;
  const flightTimeSec = totalDistM / cfg.speedMs;
  const flightTimeMin = Number((flightTimeSec / 60).toFixed(1));

  // First-principles UAV power model: hover/cruise propulsion (~560 W + drag) + laser payload (~65-160 W)
  const cruisePowerW = 540 + 0.9 * cfg.speedMs * cfg.speedMs + cfg.altitudeM * 0.45;
  const laserPowerW = 55 + cfg.prfKhz * 0.28;
  const batteryWh = Number((((cruisePowerW + laserPowerW) * flightTimeSec) / 3600).toFixed(1));
  const batteryLimitWh = 185;

  const pulsesPerSec = cfg.prfKhz * 1000;
  const totalPulsesMillions = Number(((pulsesPerSec * flightTimeSec) / 1e6).toFixed(2));
  const pulseDensityPtsM2 = Number(((pulsesPerSec * flightTimeSec) / (surveyAreaHa * 10000)).toFixed(1));

  // Oblique Beer-Lambert path attenuation: steeper scan angle increases optical path by 1/cos(theta_eff)
  const laiK =
    dataset === 'rainforest' ? 2.55 : dataset === 'forest' ? 1.48 : dataset === 'alpine' ? 0.95 : 0.75;
  const effectiveAngleRad = fovRad * 0.58;
  const groundPenetrationProb = Math.exp(-laiK / Math.cos(effectiveAngleRad));
  const groundPenetrationPct = Number((groundPenetrationProb * 100).toFixed(1));

  // 1/R^2 Optical Link SNR in dB
  const snrRatio = Math.pow(120 / cfg.altitudeM, 1.8) * (240 / Math.max(80, cfg.prfKhz * 0.65));
  const snrDb = Number((10 * Math.log10(Math.max(1.1, snrRatio)) + 14.5).toFixed(1));

  // Expected ground returns per m^2 determines probability >= 1 clean ground point maps each 1x1 m DTM cell
  const expectedGroundPtsPerM2 = pulseDensityPtsM2 * groundPenetrationProb * Math.min(1, snrDb / 14);
  const rawCoverage = 1 - Math.exp(-expectedGroundPtsPerM2 * 1.15);
  const groundCoveragePct = Number(Math.min(99.9, Math.max(5, rawCoverage * 100)).toFixed(1));

  const passed = groundCoveragePct >= 95 && batteryWh <= batteryLimitWh && snrDb >= 11;
  const marginWh = Math.max(0, batteryLimitWh - batteryWh);
  const efficiencyScore = passed
    ? Math.min(100, Math.round(62 + (marginWh / batteryLimitWh) * 32 + (groundCoveragePct - 95) * 1.2))
    : Math.max(10, Math.round((groundCoveragePct / 95) * 52));

  let verdict = '';
  if (snrDb < 11) {
    verdict = 'Low link SNR at high altitude + high PRF: lower altitude AGL or PRF.';
  } else if (batteryWh > batteryLimitWh) {
    verdict = `Battery exceeded (${batteryWh} > ${batteryLimitWh} Wh): raise speed, FOV, or altitude.`;
  } else if (groundCoveragePct < 95) {
    verdict = `Ground coverage ${groundCoveragePct}% < 95%: increase PRF, narrow FOV, or slow cruise speed.`;
  } else {
    verdict = `Mission Passed! ${groundCoveragePct}% ground coverage on ${batteryWh} Wh (${efficiencyScore}/100 efficiency).`;
  }

  return {
    swathWidthM: Number(swathWidthM.toFixed(1)),
    flightLines,
    flightTimeMin,
    batteryWh,
    batteryLimitWh,
    totalPulsesMillions,
    pulseDensityPtsM2,
    groundPenetrationPct,
    groundCoveragePct,
    snrDb,
    passed,
    efficiencyScore,
    verdict,
  };
}

/**
 * Generates a 1200x630 shareable PNG telemetry card on an offscreen HTML5 Canvas.
 */
export function renderFieldReportCardDataUrl(params: {
  dataset: DatasetId;
  mode: AppMode;
  platform: ScanPlatform;
  xp: number;
  earnedBadges: number;
  totalBadges: number;
  metrics: SceneMetrics;
}): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const rank = getResearcherRank(params.xp);
  const dsSpec = DATASET_SPECS[params.dataset];

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, '#070B10');
  bg.addColorStop(0.55, '#0B1117');
  bg.addColorStop(1, '#0F1A26');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle topographic contour grid curves
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    const yBase = 110 + i * 68;
    for (let x = 0; x <= 1200; x += 40) {
      const y = yBase + Math.sin(x * 0.006 + i * 0.8) * 28 + Math.cos(x * 0.003 - i) * 14;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Right-side stylized LiDAR point-cloud silhouette scatter
  const scatterColors = ['#38BDF8', '#10B981', '#FDE047', '#F59E0B'];
  for (let i = 0; i < 340; i++) {
    const t = i / 340;
    const cx = 780 + Math.sin(i * 19.7) * 185 + Math.cos(i * 3.1) * 90;
    const treeH = 230 * (0.35 + 0.65 * Math.abs(Math.sin(cx * 0.017)));
    const cy = 480 - t * treeH + Math.sin(i * 7.3) * 18;
    ctx.fillStyle = scatterColors[i % scatterColors.length];
    ctx.globalAlpha = 0.25 + (1 - t) * 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2 + (i % 3) * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Outer frame border
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 1144, 574);

  // Header brand
  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText('CANOPYPULSE · CSILLIK REMOTE SENSING LAB (lab.csillik.com)', 64, 84);

  // Headline
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(rank.current, 64, 150);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '400 22px "DM Sans", sans-serif';
  ctx.fillText(`${dsSpec.name} · ${params.platform.toUpperCase()} / Multi-Scale Telemetry`, 64, 192);

  // Divider
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)';
  ctx.beginPath();
  ctx.moveTo(64, 224);
  ctx.lineTo(1136, 224);
  ctx.stroke();

  // 4 Key Metrics Cards
  const drawStat = (x: number, y: number, label: string, value: string, accent: string) => {
    ctx.fillStyle = 'rgba(15, 23, 34, 0.92)';
    ctx.fillRect(x, y, 248, 118);
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.9)';
    ctx.strokeRect(x, y, 248, 118);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 15px "DM Sans", sans-serif';
    ctx.fillText(label, x + 20, y + 36);

    ctx.fillStyle = accent;
    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.fillText(value, x + 20, y + 84);
  };

  drawStat(64, 256, 'Research XP', `${params.xp} XP`, '#34D399');
  drawStat(332, 256, 'Mastery Badges', `${params.earnedBadges} / ${params.totalBadges}`, '#38BDF8');
  drawStat(600, 256, 'Aboveground Carbon', `${params.metrics.carbonMgHa} Mg/ha`, '#FBBF24');
  drawStat(868, 256, 'Max Structure Height', `${params.metrics.maxCanopyHeightM} m`, '#E2E8F0');

  // Badge progress track at bottom
  const pct = params.totalBadges > 0 ? params.earnedBadges / params.totalBadges : 0;
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 16px "DM Sans", sans-serif';
  ctx.fillText(`Active Mode: ${params.mode.toUpperCase()}   ·   Point Cloud Size: ${params.metrics.pointCount.toLocaleString()} pts`, 64, 434);

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(64, 460, 1072, 16);
  ctx.fillStyle = '#10B981';
  ctx.fillRect(64, 460, Math.max(12, 1072 * pct), 16);

  // Footer
  ctx.fillStyle = '#64748B';
  ctx.font = '400 15px "IBM Plex Mono", monospace';
  ctx.fillText('Interactive WebGL Point Cloud Simulator · TLS · ALS/UAV · NASA GEDI · Forest Disturbances', 64, 548);
  ctx.fillStyle = '#38BDF8';
  ctx.fillText('https://lab.csillik.com', 935, 548);

  return canvas.toDataURL('image/png');
}
