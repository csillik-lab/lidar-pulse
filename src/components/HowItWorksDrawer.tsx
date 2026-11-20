import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface HowItWorksDrawerProps {
  onClose: () => void;
}

type TopicTab = 'physics' | 'platforms' | 'processing' | 'disturbances';

export const HowItWorksDrawer: React.FC<HowItWorksDrawerProps> = ({ onClose }) => {
  const [tab, setTab] = useState<TopicTab>('physics');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How LiDAR Works Reference Guide"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-2 sm:p-4"
    >
      <div className="w-full max-w-3xl max-h-[92dvh] sm:max-h-[86dvh] bg-[#0F1722] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-display font-bold text-slate-100 leading-snug">
              How LiDAR &amp; Point Cloud Processing Work
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400">
              Csillik Lab Reference · Optical Ranging, Sensor Geometry &amp; Forest/Urban Modeling
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-md border border-slate-800 hover:border-slate-700 cursor-pointer shrink-0"
            aria-label="Close reference guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Topic Switcher */}
        <div className="px-4 sm:px-6 pt-3 pb-2 border-b border-slate-800 flex items-center gap-2 overflow-x-auto subtle-scroll shrink-0">
          {(
            [
              { id: 'physics', label: '01. Laser Time-of-Flight & Returns' },
              { id: 'platforms', label: '02. TLS vs. ALS vs. Spaceborne' },
              { id: 'processing', label: '03. DTM, CHM/nDSM & Classification' },
              { id: 'disturbances', label: '04. Field Campaigns & Disturbances' },
            ] as { id: TopicTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'bg-[#0B1117] text-slate-300 border border-slate-800 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto subtle-scroll flex flex-col gap-5 text-sm text-slate-300 leading-relaxed">
          {tab === 'physics' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
                <div className="flex flex-col gap-2.5">
                  <h3 className="text-base font-display font-semibold text-slate-100">
                    Active Optical Ranging (Time-of-Flight)
                  </h3>
                  <p className="text-xs text-slate-300">
                    Unlike passive cameras that rely on sunlight, LiDAR (Light Detection and Ranging) actively fires near-infrared laser pulses (typically <span className="font-mono-data text-sky-400">1064 nm</span> or <span className="font-mono-data text-sky-400">1550 nm</span>) up to 1,000,000 times per second.
                  </p>
                  <div className="bg-[#0B1117] border border-slate-800 rounded-lg p-3 font-mono-data text-xs text-sky-300">
                    Range d = (c · Δt) / 2
                    <div className="mt-1 text-[11px] text-slate-400">
                      c ≈ 0.29979 m/ns · Δt = round-trip photon travel time
                    </div>
                  </div>
                  <p className="text-xs text-slate-300">
                    Because vegetation leaves have gaps between them, part of a single laser footprint reflects off the upper crown (<strong className="text-sky-400">1st Return</strong>), part continues to mid-story branches (<strong className="text-emerald-400">2nd Return</strong>), and the remaining energy hits bare earth (<strong className="text-amber-400">Last Return</strong>). Solid urban roofs block the entire beam, producing 1 sharp echo.
                  </p>
                </div>

                {/* Schematic SVG */}
                <svg
                  viewBox="0 0 320 210"
                  className="w-full bg-[#0B1117] border border-slate-800 rounded-lg"
                  role="img"
                  aria-label="Diagram comparing multi-return forest echo versus single-return building roof echo"
                >
                  <rect x="0" y="175" width="320" height="35" fill="#1E293B" />
                  <text x="160" y="196" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="IBM Plex Mono">
                    Bare Earth Ground Surface
                  </text>

                  {/* Tree side */}
                  <polygon points="85,55 45,120 125,120" fill="rgba(16,185,129,0.28)" stroke="#10B981" strokeWidth="1.5" />
                  <polygon points="85,90 40,148 130,148" fill="rgba(16,185,129,0.22)" stroke="#10B981" strokeWidth="1.5" />
                  <rect x="79" y="148" width="12" height="27" fill="#78553A" />
                  <line x1="85" y1="15" x2="85" y2="175" stroke="#38BDF8" strokeWidth="2" strokeDasharray="4 3" />
                  <circle cx="85" cy="58" r="4.5" fill="#38BDF8" />
                  <circle cx="85" cy="115" r="4.5" fill="#10B981" />
                  <circle cx="85" cy="175" r="4.5" fill="#F59E0B" />
                  <text x="95" y="61" fill="#38BDF8" fontSize="9" fontFamily="IBM Plex Mono">R1 Crown</text>
                  <text x="95" y="118" fill="#10B981" fontSize="9" fontFamily="IBM Plex Mono">R2 Branch</text>
                  <text x="95" y="170" fill="#F59E0B" fontSize="9" fontFamily="IBM Plex Mono">R3 Ground</text>

                  {/* Building side */}
                  <rect x="195" y="88" width="80" height="87" fill="rgba(100,116,139,0.3)" stroke="#94A3B8" strokeWidth="1.5" />
                  <line x1="235" y1="15" x2="235" y2="88" stroke="#F472B6" strokeWidth="2.5" />
                  <circle cx="235" cy="88" r="5" fill="#F472B6" />
                  <text x="235" y="76" textAnchor="middle" fill="#F472B6" fontSize="9" fontFamily="IBM Plex Mono">
                    1st &amp; Only Return (Roof)
                  </text>
                </svg>
              </div>
            </>
          )}

          {tab === 'platforms' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="bg-[#0B1117] border border-slate-800 rounded-lg p-4 flex flex-col gap-2">
                  <div className="font-semibold text-sky-400">TLS · Terrestrial Tripod</div>
                  <p>
                    Scans outward and upward from 1.6 m height. Ultra-high point density (millimeter scale) captures bark, DBH, and building walls—but trunks create occlusion shadow wedges behind them.
                  </p>
                  <div className="font-mono-data text-slate-400 pt-1 border-t border-slate-800">
                    Scale: 0.1–1 ha · 5k–50k pts/m²
                  </div>
                </div>
                <div className="bg-[#0B1117] border border-slate-800 rounded-lg p-4 flex flex-col gap-2">
                  <div className="font-semibold text-emerald-400">ALS · Airborne / Drone</div>
                  <p>
                    Sweeps wide swaths from 120–1,200 m altitude. Follows Beer-Lambert canopy penetration to capture continuous top-down canopy models and bare-earth terrain across whole watersheds or cities.
                  </p>
                  <div className="font-mono-data text-slate-400 pt-1 border-t border-slate-800">
                    Scale: Regional · 10–150 pts/m²
                  </div>
                </div>
                <div className="bg-[#0B1117] border border-slate-800 rounded-lg p-4 flex flex-col gap-2">
                  <div className="font-semibold text-amber-400">Spaceborne · GEDI / ICESat-2</div>
                  <p>
                    Fires 13–25 m wide footprints from 400+ km orbit along global tracks. Rather than dense 3D trees, each footprint records a vertical energy waveform (RH25, RH50, RH98) for global biomass estimation.
                  </p>
                  <div className="font-mono-data text-slate-400 pt-1 border-t border-slate-800">
                    Scale: Global · 25 m Footprints
                  </div>
                </div>
              </div>

              {/* Combined Scale Comparison SVG */}
              <svg
                viewBox="0 0 600 130"
                className="w-full bg-[#0B1117] border border-slate-800 rounded-lg"
                role="img"
                aria-label="Scale comparison between TLS, ALS, and Spaceborne LiDAR viewing geometry"
              >
                {/* TLS */}
                <text x="100" y="20" textAnchor="middle" fill="#38BDF8" fontSize="11" fontFamily="Plus Jakarta Sans">TLS (Upward Fan)</text>
                <line x1="100" y1="105" x2="55" y2="42" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="1.5" />
                <line x1="100" y1="105" x2="145" y2="42" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="1.5" />
                <polygon points="100,105 55,42 145,42" fill="rgba(56,189,248,0.12)" />
                <circle cx="100" cy="105" r="4" fill="#38BDF8" />

                {/* ALS */}
                <text x="300" y="20" textAnchor="middle" fill="#10B981" fontSize="11" fontFamily="Plus Jakarta Sans">ALS (Nadir Swath)</text>
                <polygon points="300,34 240,108 360,108" fill="rgba(16,185,129,0.14)" stroke="#10B981" strokeOpacity="0.5" />
                <rect x="292" y="30" width="16" height="6" rx="2" fill="#10B981" />

                {/* Spaceborne */}
                <text x="500" y="20" textAnchor="middle" fill="#F59E0B" fontSize="11" fontFamily="Plus Jakarta Sans">Spaceborne (25m Footprint)</text>
                <polygon points="496,34 504,34 532,108 468,108" fill="rgba(245,158,11,0.16)" stroke="#F59E0B" strokeOpacity="0.5" />
                <ellipse cx="500" cy="108" rx="32" ry="6" fill="rgba(245,158,11,0.3)" stroke="#F59E0B" />
              </svg>
            </div>
          )}

          {tab === 'processing' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
              <div className="flex flex-col gap-2.5 text-xs">
                <h3 className="text-base font-display font-semibold text-slate-100">
                  From Raw Coordinates to Forest &amp; Urban Models
                </h3>
                <p>
                  <strong>1. Ground Filtering (CSF):</strong> Cloth Simulation Filtering flips the point cloud upside down and drops a simulated rigid cloth onto the inverted surface. Points touching the cloth become <span className="text-amber-400 font-medium">ASPRS Class 2 (Ground)</span>. On steep mountains (like our Alpine Gorge), the slope threshold must be raised so hillside terrain isn&apos;t mistaken for trees.
                </p>
                <p>
                  <strong>2. Terrain Normalization:</strong> Interpolating Class 2 points builds the bare-earth <strong>DTM</strong>. Subtracting DTM(x,y) from every point yields height above ground (<span className="font-mono-data text-sky-400">H_norm = Z − DTM</span>).
                </p>
                <p>
                  <strong>3. Segmentation &amp; Dynamics:</strong> Trees are delineated via crown local maxima and watershed clustering to compute allometric biomass (<span className="font-mono-data text-emerald-400">AGB</span>), while planar rooftop clusters extract 3D building footprints.
                </p>
              </div>

              <svg
                viewBox="0 0 320 200"
                className="w-full bg-[#0B1117] border border-slate-800 rounded-lg"
                role="img"
                aria-label="Diagram showing DSM, DTM, and Canopy Height Model subtraction"
              >
                {/* Sloped DTM */}
                <path d="M 20 170 Q 160 140 300 115" fill="none" stroke="#F59E0B" strokeWidth="2.5" />
                <text x="230" y="152" fill="#F59E0B" fontSize="10" fontFamily="IBM Plex Mono">DTM (Bare Earth)</text>

                {/* Trees on slope */}
                <circle cx="95" cy="98" r="24" fill="rgba(16,185,129,0.22)" stroke="#10B981" strokeWidth="1.5" />
                <line x1="95" y1="122" x2="95" y2="155" stroke="#78553A" strokeWidth="4" />

                <circle cx="205" cy="72" r="26" fill="rgba(16,185,129,0.22)" stroke="#10B981" strokeWidth="1.5" />
                <line x1="205" y1="98" x2="205" y2="132" stroke="#78553A" strokeWidth="4" />

                {/* DSM upper envelope */}
                <path d="M 20 165 L 70 100 Q 95 68 122 105 L 178 82 Q 205 40 232 82 L 300 110" fill="none" stroke="#38BDF8" strokeWidth="2" strokeDasharray="4 3" />
                <text x="45" y="46" fill="#38BDF8" fontSize="10" fontFamily="IBM Plex Mono">DSM (Top Surface)</text>

                {/* CHM Height arrow */}
                <line x1="205" y1="46" x2="205" y2="132" stroke="#FDE047" strokeWidth="1.5" />
                <text x="248" y="65" fill="#FDE047" fontSize="9.5" fontFamily="IBM Plex Mono">CHM = DSM - DTM</text>
              </svg>
            </div>
          )}

          {tab === 'disturbances' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start text-xs">
              <div className="flex flex-col gap-3">
                <h3 className="text-base font-display font-semibold text-slate-100">
                  Systematic Field Campaigns
                </h3>
                <p>
                  <strong className="text-sky-400">TLS Grid Surveys:</strong> A single tripod scan loses the back side of tree trunks to occlusion shadows. Moving the tripod in a systematic <span className="font-mono-data">2×2</span> or <span className="font-mono-data">3×3</span> grid (~15 m spacing) ensures every stem is illuminated from multiple azimuths before co-registration.
                </p>
                <p>
                  <strong className="text-emerald-400">UAV / ALS Lawnmower &amp; Crosshatch Missions:</strong> Drone LiDAR flies parallel flight lines with 30–50% sidelap. Tighter line spacing and lower altitude (40–120 m) boost pulse density, while orthogonal <span className="font-mono-data">Crosshatch</span> passes penetrate steep canopy gaps from two perpendicular look angles.
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <h3 className="text-base font-display font-semibold text-slate-100">
                  3D Signatures of Forest Disturbances
                </h3>
                <p>
                  <strong className="text-orange-400">Wildfire &amp; Crown Scorch:</strong> Consumes understory foliage and fine twigs first, leaving bare standing dead snags (<span className="font-mono-data text-orange-300">Class 6</span>) and raised ground reflectance from ash.
                </p>
                <p>
                  <strong className="text-amber-300">Selective Logging &amp; Windthrow:</strong> Logging leaves flat cut stumps and linear skid corridors; windthrow snaps dominant tall crowns aligned with storm gusts, transferring live biomass directly into horizontal coarse woody debris (<span className="font-mono-data text-rose-300">CWD Class 7</span>).
                </p>
                <p>
                  <strong className="text-emerald-400">Post-Disturbance Regrowth:</strong> Vertical height profiles shift from top-heavy mature canopies toward dense 2–12 m sapling cohorts (<span className="font-mono-data">VCI</span> recovers before peak height catches up).
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
