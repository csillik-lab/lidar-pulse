import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { feature } from 'topojson-client';
import type * as GeoJSON from 'geojson';
import countriesAtlas from 'world-atlas/countries-110m.json';
import {
  Crosshair,
  Globe2,
  LocateFixed,
  Map as MapIcon,
  Maximize2,
  Mountain,
  MapPin,
  Satellite,
  X,
} from 'lucide-react';
import { DatasetId, IssOrbitState } from '../types/lidar';
import { DATASET_SPECS } from '../data/curriculum';
import { classifyOverpassBiome } from '../utils/orbitalAndBudget';

const TRANSPARENT_TILE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

// 100% open-source raster basemap options (ODbL / CC-BY-SA) paired with bundled Public Domain Natural Earth vectors
const OSM_STANDARD_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OPENTOPO_URL = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';

function clampGeoLat(lat: number): number {
  return Math.max(-84.5, Math.min(84.5, lat));
}

function shiftRing(ring: number[][], offsetLon: number): number[][] {
  return ring.map(([lon, lat]) => [lon + offsetLon, clampGeoLat(lat)]);
}

function buildWrappedWorldGeoJson(): GeoJSON.FeatureCollection {
  type AtlasShape = Parameters<typeof feature>[0] & {
    objects: { countries: Parameters<typeof feature>[1] };
  };
  const topology = countriesAtlas as unknown as AtlasShape;
  const base = feature(
    topology,
    topology.objects.countries,
  ) as unknown as GeoJSON.FeatureCollection;

  const features: GeoJSON.Feature[] = [];
  for (const offsetLon of [-360, 0, 360]) {
    for (const f of base.features) {
      if (!f.geometry) continue;
      if (f.geometry.type === 'Polygon') {
        features.push({
          type: 'Feature',
          properties: f.properties,
          geometry: {
            type: 'Polygon',
            coordinates: f.geometry.coordinates.map((ring) => shiftRing(ring, offsetLon)),
          },
        });
      } else if (f.geometry.type === 'MultiPolygon') {
        features.push({
          type: 'Feature',
          properties: f.properties,
          geometry: {
            type: 'MultiPolygon',
            coordinates: f.geometry.coordinates.map((poly) =>
              poly.map((ring) => shiftRing(ring, offsetLon)),
            ),
          },
        });
      }
    }
  }
  return { type: 'FeatureCollection', features };
}

const WORLD_GEOJSON = buildWrappedWorldGeoJson();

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
  const sz = large ? 36 : 26;
  const half = sz / 2;
  const svg = large
    ? `<svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="18" cy="18" r="15" stroke="#38BDF8" stroke-width="1.6" stroke-dasharray="3 2" fill="rgba(56,189,248,0.16)" />
        <rect x="6" y="14" width="7.5" height="8" rx="1" fill="#F59E0B" stroke="#0B1117" stroke-width="1"/>
        <rect x="22.5" y="14" width="7.5" height="8" rx="1" fill="#F59E0B" stroke="#0B1117" stroke-width="1"/>
        <line x1="13.5" y1="18" x2="22.5" y2="18" stroke="#E2E8F0" stroke-width="2.4"/>
        <circle cx="18" cy="18" r="3.8" fill="#38BDF8" stroke="#0B1117" stroke-width="1.2"/>
      </svg>`
    : `<svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="13" cy="13" r="11" stroke="#38BDF8" stroke-width="1.4" fill="rgba(56,189,248,0.18)" />
        <rect x="4.5" y="10" width="5" height="6" rx="0.8" fill="#F59E0B" />
        <rect x="16.5" y="10" width="5" height="6" rx="0.8" fill="#F59E0B" />
        <circle cx="13" cy="13" r="3" fill="#38BDF8" />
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
    <circle cx="12" cy="12" r="8" stroke="#10B981" stroke-width="1.8" fill="rgba(16,185,129,0.22)"/>
    <circle cx="12" cy="12" r="3.2" fill="#10B981"/>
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
    html: `<div style="width:10px;height:10px;border-radius:9999px;background:#34D399;border:2px solid #0B1117;box-shadow:0 0 0 2px rgba(16,185,129,0.45);cursor:pointer;"></div>`,
    iconSize: [10, 10],
    iconAnchor: [5, 5],
  });
}

function normalizeLon(lon: number): number {
  let l = ((lon + 180) % 360 + 360) % 360 - 180;
  if (l === -180) l = 180;
  return Number(l.toFixed(2));
}

const VECTOR_LAND_STYLE: L.PathOptions = {
  color: '#38bdf8',
  weight: 0.75,
  opacity: 0.5,
  fillColor: '#1d354d',
  fillOpacity: 0.92,
};

const OVERLAY_LAND_STYLE: L.PathOptions = {
  color: '#38bdf8',
  weight: 0.7,
  opacity: 0.32,
  fillColor: '#1d354d',
  fillOpacity: 0.04,
};

function addOpenSourceWorldBase(
  map: L.Map,
  options: { compact: boolean; withAttribution: boolean },
): L.GeoJSON {
  const graticuleGroup = L.layerGroup().addTo(map);
  const latStep = options.compact ? 45 : 30;
  const lonStep = options.compact ? 60 : 30;

  for (let lat = -latStep * 2; lat <= latStep * 2; lat += latStep) {
    if (lat === 0) continue;
    L.polyline(
      [
        [lat, -540],
        [lat, 540],
      ],
      { color: '#1e3a5f', weight: 0.7, opacity: 0.42, interactive: false },
    ).addTo(graticuleGroup);
  }

  for (let lon = -360; lon <= 360; lon += lonStep) {
    L.polyline(
      [
        [-84.5, lon],
        [84.5, lon],
      ],
      { color: '#1e3a5f', weight: 0.7, opacity: 0.38, interactive: false },
    ).addTo(graticuleGroup);
  }

  // Equator & NASA GEDI orbital latitude swath bounds (+/-51.64 deg)
  L.polyline(
    [
      [0, -540],
      [0, 540],
    ],
    { color: '#475569', weight: 1, opacity: 0.65, interactive: false },
  ).addTo(graticuleGroup);

  L.polyline(
    [
      [51.64, -540],
      [51.64, 540],
    ],
    { color: '#94a3b8', weight: 1.05, dashArray: '4 4', opacity: 0.65, interactive: false },
  ).addTo(graticuleGroup);

  L.polyline(
    [
      [-51.64, -540],
      [-51.64, 540],
    ],
    { color: '#94a3b8', weight: 1.05, dashArray: '4 4', opacity: 0.65, interactive: false },
  ).addTo(graticuleGroup);

  // Public Domain Natural Earth 110m countries layer (zero external tiles or license restrictions)
  const countriesLayer = L.geoJSON(WORLD_GEOJSON, {
    interactive: false,
    style: () => VECTOR_LAND_STYLE,
    attribution: options.withAttribution ? 'Natural Earth (Public Domain)' : undefined,
  }).addTo(map);

  return countriesLayer;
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
  const fittedOnceRef = useRef(false);
  const onSelectProbeRef = useRef(onSelectProbe);
  const onClickIssRef = useRef(onClickIssMarker);
  onSelectProbeRef.current = onSelectProbe;
  onClickIssRef.current = onClickIssMarker;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    fittedOnceRef.current = false;

    const map = L.map(el, {
      center: [10, 0],
      zoom: 0,
      minZoom: -1,
      maxZoom: 6,
      zoomSnap: 0.1,
      zoomControl: false,
      attributionControl: false,
      worldCopyJump: true,
      maxBounds: [
        [-84, -220],
        [84, 220],
      ],
      maxBoundsViscosity: 0.85,
    });

    addOpenSourceWorldBase(map, { compact: true, withAttribution: false });

    const trackGroup = L.layerGroup().addTo(map);
    trackLayerRef.current = trackGroup;

    const issMarker = L.marker([orbit.latitude, orbit.longitude], {
      icon: createIssIcon(false),
      title: 'Click ISS position for overpass details & full map',
      zIndexOffset: 500,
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

    const syncSizeAndFit = () => {
      map.invalidateSize({ animate: false });
      if (!fittedOnceRef.current && el.clientWidth > 0 && el.clientHeight > 0) {
        map.fitBounds(
          [
            [-58, -168],
            [72, 168],
          ],
          { animate: false },
        );
        fittedOnceRef.current = true;
      }
    };

    mapRef.current = map;
    syncSizeAndFit();

    const ro = new ResizeObserver(syncSizeAndFit);
    ro.observe(el);

    const raf = requestAnimationFrame(syncSizeAndFit);
    const resizeTimer = window.setTimeout(syncSizeAndFit, 160);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      ro.disconnect();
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
        weight: 2,
        opacity: 0.92,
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
        zIndexOffset: 400,
      }).addTo(map);
    } else {
      probeMarkerRef.current.setLatLng([probe.lat, probe.lon]);
    }
  }, [probe]);

  const handleCenterIss = (e: React.MouseEvent) => {
    e.stopPropagation();
    mapRef.current?.setView([orbit.latitude, orbit.longitude], 1.6, {
      animate: true,
    });
  };

  return (
    <div className="relative w-full sm:w-[208px] h-[102px] shrink-0 rounded border border-slate-700/80 overflow-hidden bg-[#0A1929]">
      <div
        ref={containerRef}
        className="absolute inset-0 canopy-leaflet"
        aria-label="Interactive open-source world map showing live ISS position. Click anywhere to inspect location."
      />
      <div className="pointer-events-none absolute top-1 right-1 z-[900] flex items-center gap-1">
        <button
          type="button"
          onClick={handleCenterIss}
          title="Zoom to ISS"
          aria-label="Zoom to ISS"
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

type BasemapStyle = 'vector' | 'osm' | 'topo';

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
  const vectorLayerRef = useRef<L.GeoJSON | null>(null);
  const osmLayerRef = useRef<L.TileLayer | null>(null);
  const topoLayerRef = useRef<L.TileLayer | null>(null);
  const issMarkerRef = useRef<L.Marker | null>(null);
  const probeMarkerRef = useRef<L.Marker | null>(null);
  const trackLayerRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<BasemapStyle>('vector');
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
      maxBounds: [
        [-84, -260],
        [84, 260],
      ],
      maxBoundsViscosity: 0.85,
    });

    const countriesLayer = addOpenSourceWorldBase(map, {
      compact: false,
      withAttribution: true,
    });
    vectorLayerRef.current = countriesLayer;

    const osmLayer = L.tileLayer(OSM_STANDARD_URL, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors (ODbL)',
      errorTileUrl: TRANSPARENT_TILE,
    });

    const topoLayer = L.tileLayer(OPENTOPO_URL, {
      subdomains: 'abc',
      maxZoom: 17,
      attribution: 'Map data: &copy; OpenStreetMap (ODbL), SRTM | Style: &copy; OpenTopoMap (CC-BY-SA)',
      errorTileUrl: TRANSPARENT_TILE,
    });

    const onTileLoaded = () => {
      countriesLayer.setStyle(OVERLAY_LAND_STYLE);
    };
    const onTileError = () => {
      countriesLayer.setStyle(VECTOR_LAND_STYLE);
    };

    osmLayer.on('tileload', onTileLoaded);
    topoLayer.on('tileload', onTileLoaded);
    osmLayer.on('tileerror', onTileError);
    topoLayer.on('tileerror', onTileError);

    osmLayerRef.current = osmLayer;
    topoLayerRef.current = topoLayer;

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

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(el);

    const raf = requestAnimationFrame(() => map.invalidateSize({ animate: false }));
    const timer = window.setTimeout(() => map.invalidateSize({ animate: false }), 150);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      vectorLayerRef.current = null;
      osmLayerRef.current = null;
      topoLayerRef.current = null;
      issMarkerRef.current = null;
      probeMarkerRef.current = null;
      trackLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch open-source basemap layer cleanly
  useEffect(() => {
    const map = mapRef.current;
    const vectorLayer = vectorLayerRef.current;
    const osmLayer = osmLayerRef.current;
    const topoLayer = topoLayerRef.current;
    if (!map || !vectorLayer || !osmLayer || !topoLayer) return;

    [osmLayer, topoLayer].forEach((layer) => {
      if (map.hasLayer(layer)) map.removeLayer(layer);
    });

    if (basemap === 'vector') {
      vectorLayer.setStyle(VECTOR_LAND_STYLE);
      vectorLayer.bringToBack();
    } else if (basemap === 'osm') {
      vectorLayer.setStyle(OVERLAY_LAND_STYLE);
      osmLayer.addTo(map);
      osmLayer.bringToBack();
    } else {
      vectorLayer.setStyle(OVERLAY_LAND_STYLE);
      topoLayer.addTo(map);
      topoLayer.bringToBack();
    }
  }, [basemap]);

  // Sync ISS live marker, popup, & orbital ground track
  useEffect(() => {
    const map = mapRef.current;
    const issMarker = issMarkerRef.current;
    const trackGroup = trackLayerRef.current;
    if (!map || !issMarker || !trackGroup) return;

    issMarker.setLatLng([orbit.latitude, orbit.longitude]);
    const issPopupHtml = `<div style="font-size:12px;line-height:1.45;min-width:190px">
      <div style="font-weight:700;color:#38BDF8">ISS / GEDI Live Sub-Satellite</div>
      <div style="font-family:monospace;font-size:11px;color:#E2E8F0;margin-top:2px">${formatCoord(orbit.latitude, orbit.longitude)}</div>
      <div style="color:#CBD5E1;margin-top:4px">${orbit.overpassRegionLabel}</div>
      <div style="color:#FBBF24;font-size:11px;margin-top:2px">Alt: ${orbit.altitudeKm} km · Vel: ${orbit.velocityKmS} km/s</div>
    </div>`;
    if (issMarker.getPopup()) {
      issMarker.setPopupContent(issPopupHtml);
    } else {
      issMarker.bindPopup(issPopupHtml);
    }

    trackGroup.clearLayers();
    for (const seg of splitTrackAcrossAntimeridian(orbit.trackPoints)) {
      L.polyline(seg, {
        color: '#f59e0b',
        weight: 2.5,
        opacity: 0.92,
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
    const probePopupHtml = `<div style="font-size:12px;line-height:1.45;min-width:190px">
      <div style="font-weight:700;color:#34D399">Target Probe</div>
      <div style="font-family:monospace;font-size:11px;color:#E2E8F0;margin-top:2px">${formatCoord(probe.lat, probe.lon)}</div>
      <div style="color:#CBD5E1;margin-top:4px">${probe.regionLabel}</div>
      <div style="color:${inGediSwath ? '#38BDF8' : '#F59E0B'};font-size:11px;margin-top:2px">
        ${inGediSwath ? 'Inside GEDI ±51.6° swath' : 'Outside GEDI ±51.6° (Polar: ICESat-2)'}
      </div>
    </div>`;
    if (probeMarkerRef.current.getPopup()) {
      probeMarkerRef.current.setPopupContent(probePopupHtml);
    } else {
      probeMarkerRef.current.bindPopup(probePopupHtml);
    }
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 md:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[92dvh] max-h-[820px] min-h-[260px] sm:min-h-[400px] bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Satellite className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-display font-semibold text-slate-100 leading-tight truncate">
                ISS / NASA GEDI Orbital Ground Track
              </h2>
              <p className="text-[11px] text-slate-400 line-clamp-1">
                Click the ISS marker or anywhere on Earth to inspect GEDI swath coverage (±51.64°) &amp; sample biomes in 3D
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 max-w-full">
            <div className="flex items-center gap-1 p-0.5 bg-[#0B1117] border border-slate-800 rounded-md text-xs overflow-x-auto subtle-scroll max-w-full">
              <button
                type="button"
                onClick={() => setBasemap('vector')}
                title="Natural Earth 110m Public Domain vector map"
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  basemap === 'vector'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span>Natural Earth</span>
              </button>
              <button
                type="button"
                onClick={() => setBasemap('osm')}
                title="OpenStreetMap (ODbL)"
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  basemap === 'osm'
                    ? 'bg-sky-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>OpenStreetMap</span>
              </button>
              <button
                type="button"
                onClick={() => setBasemap('topo')}
                title="OpenTopoMap elevation contours (CC-BY-SA)"
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  basemap === 'topo'
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Mountain className="w-3.5 h-3.5" />
                <span>OpenTopo</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close ISS World Map"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Actions & Waypoints Bar */}
        <div className="px-3 sm:px-4 py-2 bg-[#0B1117] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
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

          <div className="flex items-center gap-1.5 overflow-x-auto subtle-scroll max-w-full pb-0.5">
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
        <div className="relative flex-1 min-h-[150px] sm:min-h-[260px] w-full bg-[#0A1929] overflow-hidden">
          <div ref={containerRef} className="absolute inset-0 canopy-leaflet" />
        </div>

        {/* Footer Telemetry & Load Biome in 3D CTA */}
        <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-t border-slate-800 bg-[#0F1722] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 text-xs shrink-0">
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
