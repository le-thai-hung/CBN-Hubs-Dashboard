import React, { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeProvinceName, type HubData } from '../shared/hubTypes';
import { resolveHubProvince } from '../shared/provinceResolver';

interface GeoFeature {
  type: 'Feature';
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
  properties: {
    Ma: string;
    TinhThanh: string;
    SapNhap?: string;
    Loai?: string;
  };
}

interface GeoCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}

interface ProjectedProvince {
  id: string;
  name: string;
  pathD: string;
  centroid: [number, number];
  hubs: HubData[];
}

interface VietnamMapProps {
  hubs: HubData[];
  selectedHubId: string;
  onSelectHub: (hubId: string) => void;
}

// Focused on mainland Vietnam (~1.5x larger) while overflow-visible lets Hoàng Sa & Trường Sa extend rightwards behind the right panel
const SVG_WIDTH = 440;
const SVG_HEIGHT = 720;

const MIN_LON = 101.7;
const MAX_LON = 110.1;
const MIN_LAT = 8.2;
const MAX_LAT = 23.6;
const COS_LAT = Math.cos((16 * Math.PI) / 180);

function projectPoint(lon: number, lat: number): [number, number] {
  const lonSpan = (MAX_LON - MIN_LON) * COS_LAT;
  const latSpan = MAX_LAT - MIN_LAT;
  const paddingX = 14;
  const paddingY = 16;
  const drawW = SVG_WIDTH - paddingX * 2;
  const drawH = SVG_HEIGHT - paddingY * 2;

  const scale = Math.min(drawW / lonSpan, drawH / latSpan);
  const offsetX = paddingX + (drawW - lonSpan * scale) / 2;
  const offsetY = paddingY + (drawH - latSpan * scale) / 2;

  const x = offsetX + (lon - MIN_LON) * COS_LAT * scale;
  const y = offsetY + (MAX_LAT - lat) * scale;
  return [x, y];
}

function ringToSvgPath(ring: number[][]): string {
  if (ring.length === 0) return '';
  const parts: string[] = [];
  for (let i = 0; i < ring.length; i++) {
    const [x, y] = projectPoint(ring[i][0], ring[i][1]);
    parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  parts.push('Z');
  return parts.join('');
}

function geometryToSvgPathAndCentroid(
  geometry: GeoFeature['geometry'],
): { pathD: string; centroid: [number, number] } {
  const paths: string[] = [];
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  let mainRing: number[][] = [];

  if (geometry.type === 'Polygon') {
    const coords = geometry.coordinates as number[][][];
    coords.forEach((ring, idx) => {
      paths.push(ringToSvgPath(ring));
      if (idx === 0 && ring.length > mainRing.length) {
        mainRing = ring;
      }
    });
  } else if (geometry.type === 'MultiPolygon') {
    const polys = geometry.coordinates as number[][][][];
    polys.forEach((poly) => {
      poly.forEach((ring, idx) => {
        paths.push(ringToSvgPath(ring));
        if (idx === 0 && ring.length > mainRing.length) {
          mainRing = ring;
        }
      });
    });
  }

  for (const pt of mainRing) {
    const [x, y] = projectPoint(pt[0], pt[1]);
    sumX += x;
    sumY += y;
    count += 1;
  }

  const centroid: [number, number] =
    count > 0 ? [sumX / count, sumY / count] : [SVG_WIDTH / 2, SVG_HEIGHT / 2];

  return { pathD: paths.join(' '), centroid };
}

export const VietnamMap: React.FC<VietnamMapProps> = ({
  hubs,
  selectedHubId,
  onSelectHub,
}) => {
  const [geoData, setGeoData] = useState<GeoCollection | null>(null);
  const [hoveredProvinceId, setHoveredProvinceId] = useState<string | null>(null);
  const [activeProvinceId, setActiveProvinceId] = useState<string | null>(null);
  const [multiHubPopoverProvinceId, setMultiHubPopoverProvinceId] = useState<string | null>(
    null,
  );
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/assets/aistudio/Vietnam_Provinces_320d3e8d.json')
      .then((res) => res.json())
      .then((json: GeoCollection) => {
        if (active) setGeoData(json);
      })
      .catch((err) => {
        console.error('Failed to load Vietnam GeoJSON:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  // Dismiss active green highlight and multi-hub popover when clicking outside a hub province or pressing Escape
  useEffect(() => {
    if (!multiHubPopoverProvinceId && !activeProvinceId) return;

    const handleGlobalClick = (e: MouseEvent) => {
      if (popoverRef.current && popoverRef.current.contains(e.target as Node)) {
        return;
      }
      setMultiHubPopoverProvinceId(null);
      setActiveProvinceId(null);
      setHoveredProvinceId(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMultiHubPopoverProvinceId(null);
        setActiveProvinceId(null);
        setHoveredProvinceId(null);
      }
    };

    document.addEventListener('click', handleGlobalClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleGlobalClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [multiHubPopoverProvinceId, activeProvinceId]);

  const provinces = useMemo<ProjectedProvince[]>(() => {
    if (!geoData) return [];

    const hubsByProvince = new Map<string, HubData[]>();
    for (const hub of hubs) {
      const resolvedProv = resolveHubProvince(hub.address, hub.province).toLowerCase();
      if (!resolvedProv) continue;
      const list = hubsByProvince.get(resolvedProv) ?? [];
      list.push(hub);
      hubsByProvince.set(resolvedProv, list);
    }

    return geoData.features.map((feature) => {
      const normalizedName = normalizeProvinceName(
        feature.properties.TinhThanh,
        feature.properties.Ma,
      );
      const { pathD, centroid } = geometryToSvgPathAndCentroid(feature.geometry);
      const matchedHubs = hubsByProvince.get(normalizedName.toLowerCase()) ?? [];

      return {
        id: feature.properties.Ma,
        name: normalizedName,
        pathD,
        centroid,
        hubs: matchedHubs,
      };
    });
  }, [geoData, hubs]);

  const hoveredProvince = useMemo(
    () => provinces.find((p) => p.id === hoveredProvinceId) ?? null,
    [provinces, hoveredProvinceId],
  );

  const multiHubPopoverProvince = useMemo(
    () => provinces.find((p) => p.id === multiHubPopoverProvinceId) ?? null,
    [provinces, multiHubPopoverProvinceId],
  );

  const handleProvinceClick = (
    e: React.MouseEvent<SVGPathElement>,
    prov: ProjectedProvince,
  ) => {
    if (prov.hubs.length === 0) {
      setMultiHubPopoverProvinceId(null);
      setActiveProvinceId(null);
      setHoveredProvinceId(null);
      return;
    }

    e.stopPropagation();

    if (prov.hubs.length === 1) {
      setMultiHubPopoverProvinceId(null);
      setActiveProvinceId(prov.id);
      onSelectHub(prov.hubs[0].id);
      return;
    }

    // Immediately hide hover tooltip when opening the multi-hub selector popover
    setHoveredProvinceId(null);
    setActiveProvinceId(prov.id);
    const currentIndex = prov.hubs.findIndex((h) => h.id === selectedHubId);
    const nextHub = prov.hubs[(currentIndex + 1) % prov.hubs.length];
    onSelectHub(nextHub.id);
    setMultiHubPopoverProvinceId(prov.id);
  };

  return (
    <div
      className="relative w-full flex items-center justify-center select-none"
      onMouseLeave={() => setHoveredProvinceId(null)}
    >
      {/* SỐ LƯỢNG HUB Badge Card */}
      <div className="absolute left-0 sm:left-1 lg:-left-2 top-[56%] -translate-y-1/2 z-10 flex flex-col items-center pointer-events-none">
        <span className="text-[11px] sm:text-xs font-semibold tracking-wider text-white/95 uppercase mb-2 drop-shadow">
          SỐ LƯỢNG HUB
        </span>
        <div
          className="w-[74px] h-[74px] sm:w-[86px] sm:h-[86px] rounded-2xl flex items-center justify-center shadow-[0_12px_28px_rgba(38,175,45,0.32)] border border-white/15"
          style={{
            background: 'linear-gradient(155deg, #5DE03B 0%, #279B23 100%)',
          }}
        >
          <span className="text-3xl sm:text-[38px] font-extrabold text-white tabular-nums leading-none">
            {hubs.length}
          </span>
        </div>
      </div>

      {/* Enlarged Map SVG (~1.5x mainland scale, islands overflow cleanly) */}
      <div className="relative w-full max-w-[380px] sm:max-w-[450px] lg:max-w-[380px] aspect-[440/720]">
        {!geoData ? (
          <div className="w-full h-full flex items-center justify-center text-sm text-slate-400">
            Đang tải bản đồ Việt Nam...
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            className="w-full h-full overflow-visible"
            role="img"
            aria-label={`Bản đồ ${hubs.length} Hub tại Việt Nam`}
          >
            {provinces.map((prov) => {
              const hasHub = prov.hubs.length > 0;
              const isActiveProvince = hasHub && activeProvinceId === prov.id;
              const isHovered = hoveredProvinceId === prov.id;

              let fill = '#E5E7EB';
              let stroke = '#94A3B8';
              let strokeWidth = 0.7;

              if (hasHub) {
                if (isHovered || isActiveProvince) {
                  fill = '#18E86C';
                  stroke = '#DCFCE7';
                  strokeWidth = 1.05;
                } else {
                  fill = '#4C90E8';
                  stroke = '#CBD5E1';
                  strokeWidth = 0.8;
                }
              } else if (isHovered) {
                fill = '#F1F5F9';
                stroke = '#64748B';
              }

              return (
                <path
                  key={prov.id}
                  d={prov.pathD}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeLinejoin="round"
                  className={`transition-colors duration-150 ${
                    hasHub ? 'cursor-pointer' : 'cursor-default'
                  }`}
                  onMouseEnter={() => setHoveredProvinceId(hasHub ? prov.id : null)}
                  onMouseLeave={() =>
                    setHoveredProvinceId((prev) => (prev === prov.id ? null : prev))
                  }
                  onClick={(e) => handleProvinceClick(e, prov)}
                />
              );
            })}
          </svg>
        )}

        {/* Dynamic-width Hover Tooltip showing Hub Name(s) vertically */}
        {hoveredProvince &&
          hoveredProvince.hubs.length > 0 &&
          hoveredProvince.id !== multiHubPopoverProvinceId && (
            <div
              className="pointer-events-none absolute z-30 w-fit max-w-[320px] px-3.5 py-2 rounded-xl bg-[#0F172A]/95 border border-[#18E86C] shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
              style={{
                left: `${Math.min(
                  88,
                  Math.max(16, (hoveredProvince.centroid[0] / SVG_WIDTH) * 100),
                )}%`,
                top: `${Math.max(6, (hoveredProvince.centroid[1] / SVG_HEIGHT) * 100)}%`,
                transform: 'translate(-50%, -115%)',
              }}
            >
              <div className="flex flex-col gap-0.5 text-[13px] font-bold text-white leading-snug">
                {hoveredProvince.hubs.map((h) => (
                  <div key={h.id} className="whitespace-nowrap">
                    {h.name}
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* Multi-hub selector popover (closes on X, Escape, or clicking anywhere on dashboard) */}
        {multiHubPopoverProvince && multiHubPopoverProvince.hubs.length > 1 && (
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            className="absolute z-40 bg-[#1B1D22] border border-white/15 rounded-xl p-2 shadow-2xl min-w-[175px] animate-modal-enter"
            style={{
              left: `${Math.min(
                82,
                Math.max(18, (multiHubPopoverProvince.centroid[0] / SVG_WIDTH) * 100),
              )}%`,
              top: `${Math.min(
                84,
                Math.max(12, (multiHubPopoverProvince.centroid[1] / SVG_HEIGHT) * 100),
              )}%`,
              transform: 'translate(-50%, -110%)',
            }}
          >
            <div className="flex items-center justify-between gap-3 px-2 py-1 border-b border-white/10 mb-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {multiHubPopoverProvince.name}
              </span>
              <button
                type="button"
                onClick={() => {
                  setMultiHubPopoverProvinceId(null);
                  setActiveProvinceId(null);
                }}
                className="text-xs text-slate-400 hover:text-white px-1 cursor-pointer"
                aria-label="Đóng chọn hub"
              >
                ×
              </button>
            </div>
            <div className="flex flex-col gap-0.5">
              {multiHubPopoverProvince.hubs.map((h) => {
                const active = h.id === selectedHubId;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      onSelectHub(h.id);
                      setMultiHubPopoverProvinceId(null);
                    }}
                    className={`text-left text-xs px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2079E4] text-white font-semibold'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {h.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
