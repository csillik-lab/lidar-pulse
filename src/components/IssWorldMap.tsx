import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Crosshair,
  Globe2,
  Layers,
  LocateFixed,
  MapPin,
  Maximize2,
  Satellite,
  X,
} from 'lucide-react';
import { DatasetId, IssOrbitState } from '../types/lidar';
import { DATASET_SPECS } from '../data/curriculum';
import { classifyOverpassBiome } from '../utils/orbitalAndBudget';

const TRANSPARENT_TILE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const CARTO_DARK_URL = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{y}/{x}{r}.png';
const ESRI_SAT_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

export interface MapProbePoint {
  lat: number;
  lon: number;
  biome: DatasetId;
  regionLabel: string;
}

interface BiomeWaypoint {
  id: string;
  label: string;
  lat: number;
  lon: number;
  biome: DatasetId;
}

const BIOME_WAYPOINTS: BiomeWaypoint[] = [
  { id: 'amazon', label: 'Amazon Basin', lat: -3.12, lon: -60.02, biome: 'rainforest' },
  { id: 'congo', label: 'Congo Canopy', lat: 0.42, lon: 21.85, biome: 'rainforest' },
  { id: 'alps', label: 'Swiss Alps', lat: 46.55, lon: 7.98, biome: 'alpine' },
  { id: 'nyc', label: 'NYC Urban', lat: 40.73, lon: -73.99, biome: 'urban' },
  { id: 'bavaria', label: 'Bavarian Forest', lat: 48.92, lon: 13.45, biome: 'forest' },
];

function formatCoord(lat: number, lon: number): string {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lonStr}`;
}

function splitTrackAcrossAntimeridian(
  points: { lat: number; lon: number }[],
): L.LatLngExpression[][] {
  const segments: L.LatLngExpression[][] = [];
  let current: L.LatLngExpression[] = [];
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (i > 0 && Math.abs(pt.lon - points[i - 1].lon) > 160) {
      if (current.length >= 2) segments.push(current);
      current = [];
    }
    current.push([pt.lat, pt.lon]);
  }
  if (current.length >= 2) segments.push(current);
  return segments;
}

function createIssIcon(large: boolean): L.DivIcon {
  const sz = large ? 34 : 24;
  const half = sz / 2;
  const svg = large
    ? `<svg width="34" height="34" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="17" cy="17" r="14" stroke="#38BDF8" stroke-width="1.5" stroke-dasharray="3 2" fill="rgba(56,189,248,0.12)" />
        <rect x="6" y="13.5" width="7" height="7" rx="1" fill="#F59E0B" stroke="#0B1117" stroke-width="1"/>
        <rect x="21" y="13.5" width="7" height="7" rx="1" fill="#F59E0B" stroke="#0B1117" stroke-width="1"/>
        <line x1="13" y1="17" x2="21" y2="17" stroke="#E2E8F0" stroke-width="2.2"/>
        <circle cx="17" cy="17" r="3.4" fill="#38BDF8" stroke="#0B1117" stroke-width="1.2"/>
      </svg>`
    : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="10" stroke="#38BDF8" stroke-width="1.3" fill="rgba(56,189,248,0.14)" />
        <rect x="4.5" y="9.5" width="4.5" height="5" rx="0.8" fill="#F59E0B" />
        <rect x="15" y="9.5" width="4.5" height="5" rx="0.8" fill="#F59E0B" />
        <circle cx="12" cy="12" r="2.6" fill="#38BDF8" />
      </svg>`;

  return L.divIcon({
    className: '',
    html: `<div style="width:${sz}px;height:${sz}px;cursor:pointer;display:flex;align-items:center;justify-content:center;">${svg}</div>`,
    iconSize: [sz, sz],
    iconAnchor: [half, half],
  });
}

function createProbeIcon(): L.DivIcon {
  const svg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="8" stroke="#10B981" stroke-width="1.6" fill="rgba(16,185,129,0.18)"/>
    <circle cx="12" cy="12" r="3" fill="#10B981"/>
    <line x1="12" y1="1.5" x2="12" y2="6" stroke="#34D399" stroke-width="1.5"/>
    <line x1="12" y1="18" x2="12" y2="22.5" stroke="#34D399" stroke-width="1.5"/>
    <line x1="1.5" y1="12" x2="6" y2="12" stroke="#34D399" stroke-width="1.5"/>
    <line x1="18" y1="12" x2="22.5" y2="12" stroke="#34D399" stroke-width="1.5"/>
  </svg>`;
  return L.divIcon({
    className: '',
    html: `<div style="width:24px;height:24px;cursor:pointer;">${svg}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function createWaypointIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="width:10px;height:10px;border-radius:9999px;background:#34D399;border:2px solid #0B1117;box-shadow:0 0 0 2px rgba(16,185,129,0.35);cursor:pointer;"></div>`,
    iconSize: [10, 10],
    iconAnchor: [5, 5],
  });
}

function normalizeLon(lon: number): number {
  let l = ((lon + 180) % 360 + 360) % 360 - 180;
  if (l === -180) l = 180;
  return Number(l.toFixed(2));
}

function addOrbitalEnvelopeLines(map: L.Map) {
  L.polyline(
    [
      [0, -180],
      [0, 180],
    ],
    { color: '#334155', weight: 1, opacity: 0.45, interactive: false },
  ).addTo(map);
  L.polyline(
    [
      [51.64, -180],
      [51.64, 180],
    ],
    { color: '#475569', weight: 1, dashArray: '4 4', opacity: 0.6, interactive: false },
  ).addTo(map);
  L.polyline(
    [
      [-51.64, -180],
      [-51.64, 180],
    ],
    { color: '#475569', weight: 1, dashArray: '4 4', opacity: 0.6, interactive: false },
  ).addTo(map);
}

/* ------------------------------------------------------------------
 * 1. Compact Inline Clickable Leaflet Map for ControlDock
 * ------------------------------------------------------------------ */
interface IssMiniLeafletMapProps {
  orbit: IssOrbitState;
  probe: MapProbePoint | null;
  onSelectProbe: (lat: number, lon: number) => void;
  onClickIssMarker: () => void;
  onExpandMap: () => void;
}

export const IssMiniLeafletMap: React.FC<IssMiniLeafletMapProps> = ({
  orbit,
  probe,
  onSelectProbe,
  onClickIssMarker,
  onExpandMap,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const issMarkerRef = useRef<L.Marker | null>(null);
  const probeMarkerRef = useRef<L.Marker | null>(null);
  const trackLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectProbeRef = useRef(onSelectProbe);
  const onClickIssRef = useRef(onClickIssMarker);
  onSelectProbeRef.current = onSelectProbe;
  onClickIssRef.current = onClickIssMarker;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: [orbit.latitude, orbit.longitude],
      zoom: 1,
      minZoom: 1,
      maxZoom: 8,
      zoomControl: false,
      attributionControl: false,
      worldCopyJump: true,
    });

    L.tileLayer(CARTO_DARK_URL, {
      subdomains: 'abcd',
      maxZoom: 19,
      errorTileUrl: TRANSPARENT_TILE,
    }).addTo(map);

    addOrbitalEnvelopeLines(map);

    const trackGroup = L.layerGroup().addTo(map);
    trackLayerRef.current = trackGroup;

    const issMarker = L.marker([orbit.latitude, orbit.longitude], {
      icon: createIssIcon(false),
      title: 'Click ISS position for overpass details & full map',
    }).addTo(map);
    issMarker.on('click', (ev) => {
      L.DomEvent.stopPropagation(ev);
      onClickIssRef.current();
    });
    issMarkerRef.current = issMarker;

    map.on('click', (ev: L.LeafletMouseEvent) => {
      const lat = Number(Math.max(-85, Math.min(85, ev.latlng.lat)).toFixed(2));
      const lon = normalizeLon(ev.latlng.lng);
      onSelectProbeRef.current(lat, lon);
    });

    mapRef.current = map;

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      issMarkerRef.current = null;
      probeMarkerRef.current = null;
      trackLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const issMarker = issMarkerRef.current;
    const trackGroup = trackLayerRef.current;
    if (!issMarker || !trackGroup) return;

    issMarker.setLatLng([orbit.latitude, orbit.longitude]);
    trackGroup.clearLayers();
    for (const seg of splitTrackAcrossAntimeridian(orbit.trackPoints)) {
      L.polyline(seg, {
        color: '#f59e0b',
        weight: 1.8,
        opacity: 0.85,
        interactive: false,
      }).addTo(trackGroup);
    }
  }, [orbit]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!probe) {
      if (probeMarkerRef.current) {
        probeMarkerRef.current.remove();
        probeMarkerRef.current = null;
      }
      return;
    }

    if (!probeMarkerRef.current) {
      probeMarkerRef.current = L.marker([probe.lat, probe.lon], {
        icon: createProbeIcon(),
        title: `${probe.regionLabel} (${formatCoord(probe.lat, probe.lon)})`,
      }).addTo(map);
    } else {
      probeMarkerRef.current.setLatLng([probe.lat, probe.lon]);
    }
  }, [probe]);

  const handleCenterIss = (e: React.MouseEvent) => {
    e.stopPropagation();
    mapRef.current?.setView([orbit.latitude, orbit.longitude], Math.max(2, mapRef.current.getZoom()), {
      animate: true,
    });
  };

  return (
    <div className="relative w-full sm:w-[196px] h-[94px] shrink-0 rounded border border-slate-800 overflow-hidden bg-[#070B10]">
      <div
        ref={containerRef}
        className="w-full h-full canopy-leaflet"
        aria-label="Interactive world map showing live ISS position. Click anywhere to inspect location."
      />
      <div className="pointer-events-none absolute top-1 right-1 z-[900] flex items-center gap-1">
        <button
          type="button"
          onClick={handleCenterIss}
          title="Center map on ISS"
          aria-label="Center map on ISS"
          className="pointer-events-auto p-1 rounded bg-[#0F1722]/90 border border-slate-700 text-sky-400 hover:text-white hover:border-sky-500 cursor-pointer"
        >
          <LocateFixed className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpandMap();
          }}
          title="Open interactive ISS world map"
          aria-label="Open interactive ISS world map"
          className="pointer-events-auto p-1 rounded bg-[#0F1722]/90 border border-slate-700 text-amber-400 hover:text-white hover:border-amber-400 cursor-pointer"
        >
          <Maximize2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------
 * 2. Full Interactive ISS & Global GEDI Sampling World Map Modal
 * ------------------------------------------------------------------ */
interface IssWorldMapModalProps {
  orbit: IssOrbitState;
  activeDataset: DatasetId;
  probe: MapProbePoint | null;
  onSelectProbe: (lat: number, lon: number) => void;
  onSampleBiome: (biome: DatasetId) => void;
  onClose: () => void;
}

export const IssWorldMapModal: React.FC<IssWorldMapModalProps> = ({
  orbit,
  activeDataset,
  probe,
  onSelectProbe,
  onSampleBiome,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const darkLayerRef = useRef<L.TileLayer | null>(null);
  const satLayerRef = useRef<L.TileLayer | null>(null);
  const issMarkerRef = useRef<L.Marker | null>(null);
  const probeMarkerRef = useRef<L.Marker | null>(null);
  const trackLayerRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<'dark' | 'satellite'>('dark');
  const [followIss, setFollowIss] = useState(false);
  const [focusTarget, setFocusTarget] = useState<'iss' | 'probe'>('iss');

  const onSelectProbeRef = useRef(onSelectProbe);
  onSelectProbeRef.current = onSelectProbe;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: [orbit.latitude, orbit.longitude],
      zoom: 2,
      minZoom: 1,
      maxZoom: 12,
      worldCopyJump: true,
    });

    const darkLayer = L.tileLayer(CARTO_DARK_URL, {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      errorTileUrl: TRANSPARENT_TILE,
    });

    const satLayer = L.tileLayer(ESRI_SAT_URL, {
      maxZoom: 18,
      attribution: '&copy; Esri World Imagery',
      errorTileUrl: TRANSPARENT_TILE,
    });

    darkLayer.addTo(map);
    darkLayerRef.current = darkLayer;
    satLayerRef.current = satLayer;

    addOrbitalEnvelopeLines(map);

    const trackGroup = L.layerGroup().addTo(map);
    trackLayerRef.current = trackGroup;

    // Reference Biome Waypoints
    for (const wp of BIOME_WAYPOINTS) {
      const m = L.marker([wp.lat, wp.lon], {
        icon: createWaypointIcon(),
        title: `${wp.label} (${DATASET_SPECS[wp.biome].shortName})`,
      }).addTo(map);
      m.bindPopup(
        `<div style="font-size:12px;line-height:1.4">
          <div style="font-weight:600;color:#34D399">${wp.label}</div>
          <div style="color:#CBD5E1">${DATASET_SPECS[wp.biome].name}</div>
          <div style="color:#94A3B8;font-family:monospace;font-size:11px;margin-top:2px">${formatCoord(wp.lat, wp.lon)}</div>
        </div>`,
      );
      m.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        setFocusTarget('probe');
        setFollowIss(false);
        onSelectProbeRef.current(wp.lat, wp.lon);
      });
    }

    const issMarker = L.marker([orbit.latitude, orbit.longitude], {
      icon: createIssIcon(true),
      title: 'ISS / NASA GEDI (Click for live telemetry)',
      zIndexOffset: 500,
    }).addTo(map);

    issMarker.on('click', (ev) => {
      L.DomEvent.stopPropagation(ev);
      setFocusTarget('iss');
    });
    issMarkerRef.current = issMarker;

    map.on('click', (ev: L.LeafletMouseEvent) => {
      const lat = Number(Math.max(-85, Math.min(85, ev.latlng.lat)).toFixed(2));
      const lon = normalizeLon(ev.latlng.lng);
      setFollowIss(false);
      setFocusTarget('probe');
      onSelectProbeRef.current(lat, lon);
    });

    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 100);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      issMarkerRef.current = null;
      probeMarkerRef.current = null;
      trackLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch basemap dynamically
  useEffect(() => {
    const map = mapRef.current;
    const darkLayer = darkLayerRef.current;
    const satLayer = satLayerRef.current;
    if (!map || !darkLayer || !satLayer) return;

    if (basemap === 'dark') {
      if (map.hasLayer(satLayer)) map.removeLayer(satLayer);
      if (!map.hasLayer(darkLayer)) darkLayer.addTo(map);
    } else {
      if (map.hasLayer(darkLayer)) map.removeLayer(darkLayer);
      if (!map.hasLayer(satLayer)) satLayer.addTo(map);
    }
  }, [basemap]);

  // Sync ISS live marker, popup, & orbital ground track
  useEffect(() => {
    const map = mapRef.current;
    const issMarker = issMarkerRef.current;
    const trackGroup = trackLayerRef.current;
    if (!map || !issMarker || !trackGroup) return;

    issMarker.setLatLng([orbit.latitude, orbit.longitude]);
    issMarker.bindPopup(
      `<div style="font-size:12px;line-height:1.45;min-width:190px">
        <div style="font-weight:700;color:#38BDF8">ISS / GEDI Live Sub-Satellite</div>
        <div style="font-family:monospace;font-size:11px;color:#E2E8F0;margin-top:2px">${formatCoord(orbit.latitude, orbit.longitude)}</div>
        <div style="color:#CBD5E1;margin-top:4px">${orbit.overpassRegionLabel}</div>
        <div style="color:#FBBF24;font-size:11px;margin-top:2px">Alt: ${orbit.altitudeKm} km · Vel: ${orbit.velocityKmS} km/s</div>
      </div>`,
    );

    trackGroup.clearLayers();
    for (const seg of splitTrackAcrossAntimeridian(orbit.trackPoints)) {
      L.polyline(seg, {
        color: '#f59e0b',
        weight: 2.5,
        opacity: 0.9,
        interactive: false,
      }).addTo(trackGroup);
    }

    if (followIss) {
      map.panTo([orbit.latitude, orbit.longitude], { animate: true });
    }
  }, [orbit, followIss]);

  // Sync clicked Earth probe marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!probe) {
      if (probeMarkerRef.current) {
        probeMarkerRef.current.remove();
        probeMarkerRef.current = null;
      }
      return;
    }

    if (!probeMarkerRef.current) {
      probeMarkerRef.current = L.marker([probe.lat, probe.lon], {
        icon: createProbeIcon(),
        zIndexOffset: 400,
      }).addTo(map);
    } else {
      probeMarkerRef.current.setLatLng([probe.lat, probe.lon]);
    }

    const inGediSwath = Math.abs(probe.lat) <= 51.64;
    probeMarkerRef.current.bindPopup(
      `<div style="font-size:12px;line-height:1.45;min-width:190px">
        <div style="font-weight:700;color:#34D399">Target Probe</div>
        <div style="font-family:monospace;font-size:11px;color:#E2E8F0;margin-top:2px">${formatCoord(probe.lat, probe.lon)}</div>
        <div style="color:#CBD5E1;margin-top:4px">${probe.regionLabel}</div>
        <div style="color:${inGediSwath ? '#38BDF8' : '#F59E0B'};font-size:11px;margin-top:2px">
          ${inGediSwath ? 'Inside GEDI ±51.6° swath' : 'Outside GEDI ±51.6° (Polar: ICESat-2)'}
        </div>
      </div>`,
    );
  }, [probe]);

  const handleCenterOnIss = () => {
    setFocusTarget('iss');
    mapRef.current?.setView([orbit.latitude, orbit.longitude], 4, { animate: true });
    issMarkerRef.current?.openPopup();
  };

  const handleJumpWaypoint = (wp: BiomeWaypoint) => {
    setFollowIss(false);
    setFocusTarget('probe');
    onSelectProbe(wp.lat, wp.lon);
    mapRef.current?.setView([wp.lat, wp.lon], 5, { animate: true });
  };

  const activeInspection =
    focusTarget === 'probe' && probe
      ? {
          title: 'Clicked Earth Probe',
          coords: formatCoord(probe.lat, probe.lon),
          region: probe.regionLabel,
          biome: probe.biome,
          inGediSwath: Math.abs(probe.lat) <= 51.64,
        }
      : {
          title:
            orbit.source === 'live-api'
              ? 'ISS Live Telemetry'
              : 'ISS Orbital Propagator (51.64°)',
          coords: formatCoord(orbit.latitude, orbit.longitude),
          region: orbit.overpassRegionLabel,
          biome: orbit.overpassBiome,
          inGediSwath: true,
        };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interactive ISS Orbital Track and Global GEDI Map"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Satellite className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-display font-semibold text-slate-100 leading-tight">
                ISS / NASA GEDI Orbital Ground Track
              </h2>
              <p className="text-[11px] text-slate-400">
                Click the ISS marker or anywhere on Earth to inspect GEDI swath coverage (±51.64°) &amp; sample biomes in 3D
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 bg-[#0B1117] border border-slate-800 rounded-md text-xs">
              <button
                type="button"
                onClick={() => setBasemap('dark')}
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
                  basemap === 'dark'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span>Dark Map</span>
              </button>
              <button
                type="button"
                onClick={() => setBasemap('satellite')}
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
                  basemap === 'satellite'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Satellite</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close ISS World Map"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Actions & Waypoints Bar */}
        <div className="px-4 py-2 bg-[#0B1117] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCenterOnIss}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500 text-slate-950 font-semibold hover:bg-sky-400 cursor-pointer whitespace-nowrap"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Locate ISS</span>
            </button>

            <button
              type="button"
              onClick={() => setFollowIss((prev) => !prev)}
              className={`px-2.5 py-1 rounded border transition-colors cursor-pointer whitespace-nowrap ${
                followIss
                  ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-medium'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              {followIss ? 'Tracking ISS: On' : 'Auto-Follow ISS'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
            <span className="text-slate-400 shrink-0">Reference Sites:</span>
            {BIOME_WAYPOINTS.map((wp) => (
              <button
                key={wp.id}
                type="button"
                onClick={() => handleJumpWaypoint(wp)}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-emerald-500/60 hover:text-emerald-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                <MapPin className="w-3 h-3 text-emerald-400" />
                <span>{wp.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Leaflet Map Surface */}
        <div className="relative flex-1 min-h-[290px] h-[54vh] bg-[#070B10]">
          <div ref={containerRef} className="w-full h-full canopy-leaflet" />
        </div>

        {/* Footer Telemetry & Load Biome in 3D CTA */}
        <div className="px-4 py-3 border-t border-slate-800 bg-[#0F1722] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <div>
              <div className="text-[11px] text-slate-400">{activeInspection.title}</div>
              <div className="font-mono-data text-sky-400 font-semibold">
                {activeInspection.coords}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Region Classification</div>
              <div className="text-slate-100 font-medium">{activeInspection.region}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">GEDI Orbital Swath</div>
              <div
                className={
                  activeInspection.inGediSwath
                    ? 'text-emerald-400 font-medium'
                    : 'text-amber-400 font-medium'
                }
              >
                {activeInspection.inGediSwath
                  ? 'Covered (±51.64°)'
                  : 'Polar Gap (>51.64° — ICESat-2 territory)'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Orbit Altitude · Speed</div>
              <div className="font-mono-data text-slate-300">
                {orbit.altitudeKm} km · {orbit.velocityKmS} km/s
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onSampleBiome(activeInspection.biome);
                onClose();
              }}
              className="px-3.5 py-1.5 rounded-md bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              {activeDataset === activeInspection.biome
                ? `Active in 3D: ${DATASET_SPECS[activeInspection.biome].shortName}`
                : `Load ${DATASET_SPECS[activeInspection.biome].shortName} in 3D`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export { classifyOverpassBiome };
