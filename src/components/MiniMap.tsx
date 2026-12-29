import { useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';
import { ROAD_COORDS } from '../game/city';
import { BlockedZone, MapMarker } from '../game/types';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  headingRad: number;
  markers: MapMarker[];
  checkpointX: number | null;
  checkpointZ: number | null;
  waypointX?: number | null;
  waypointZ?: number | null;
  blockedZones?: BlockedZone[];
  protestAlert?: { locationName: string; x: number; z: number } | null;
  onDropWaypoint?: (worldX: number, worldZ: number) => void;
  onClearWaypoint?: () => void;
  size?: number;
  zoomMode?: 'street' | 'district';
  onToggleZoom?: () => void;
}

export function MiniMap({
  playerX,
  playerZ,
  headingRad,
  markers,
  checkpointX,
  checkpointZ,
  waypointX = null,
  waypointZ = null,
  blockedZones = [],
  protestAlert = null,
  onDropWaypoint,
  onClearWaypoint,
  size = 132,
  zoomMode: controlledZoomMode,
  onToggleZoom,
}: MiniMapProps) {
  const [internalZoomMode, setInternalZoomMode] = useState<'street' | 'district'>('district');
  const zoomMode = controlledZoomMode ?? internalZoomMode;
  const toggleZoom = () => {
    if (onToggleZoom) onToggleZoom();
    else setInternalZoomMode((m) => (m === 'district' ? 'street' : 'district'));
  };
  const [pinFlash, setPinFlash] = useState<{ x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  const half = size / 2;
  const viewRadius = zoomMode === 'street' ? 190 : 560;
  const scale = (half - 8) / viewRadius;

  const clientToWorld = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const mx = ((clientX - rect.left) / rect.width) * size;
    const my = ((clientY - rect.top) / rect.height) * size;
    const dx = mx - half;
    const dy = my - half;
    if (Math.hypot(dx, dy) > half - 2) return null;
    return {
      worldX: playerX + dx / scale,
      worldZ: playerZ + dy / scale,
      mx,
      my,
    };
  };

  const triggerDrop = (clientX: number, clientY: number) => {
    if (!onDropWaypoint) return;
    const pt = clientToWorld(clientX, clientY);
    if (!pt) return;
    onDropWaypoint(pt.worldX, pt.worldZ);
    setPinFlash({ x: pt.mx, y: pt.my });
    window.setTimeout(() => setPinFlash(null), 600);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    longPressedRef.current = false;
    const { clientX, clientY } = e;
    if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      triggerDrop(clientX, clientY);
    }, 450);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (!longPressedRef.current) {
      triggerDrop(e.clientX, e.clientY);
    }
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const toMap = (wx: number, wz: number) => {
    const dx = wx - playerX;
    const dz = wz - playerZ;
    return {
      mx: half + dx * scale,
      my: half + dz * scale,
    };
  };

  let cpPoint: { x: number; y: number; clamped: boolean } | null = null;
  if (checkpointX !== null && checkpointZ !== null) {
    const dx = (checkpointX - playerX) * scale;
    const dz = (checkpointZ - playerZ) * scale;
    const dist = Math.hypot(dx, dz);
    const maxR = half - 10;
    if (dist > maxR) {
      cpPoint = {
        x: half + (dx / dist) * maxR,
        y: half + (dz / dist) * maxR,
        clamped: true,
      };
    } else {
      cpPoint = { x: half + dx, y: half + dz, clamped: false };
    }
  }

  let wpPoint: { x: number; y: number } | null = null;
  if (waypointX !== null && waypointZ !== null) {
    const dx = (waypointX - playerX) * scale;
    const dz = (waypointZ - playerZ) * scale;
    const dist = Math.hypot(dx, dz);
    const maxR = half - 10;
    if (dist > maxR) {
      wpPoint = { x: half + (dx / dist) * maxR, y: half + (dz / dist) * maxR };
    } else {
      wpPoint = { x: half + dx, y: half + dz };
    }
  }

  const headingDeg = (-headingRad * 180) / Math.PI;

  const bayTL = toMap(132, -108);
  const bayW = (228 - 132) * scale;
  const bayH = (108 - -108) * scale;

  const parkTL = toMap(-229, -109);
  const parkW = 98 * scale;
  const parkH = 218 * scale;

  const sabaTL = toMap(-720, -210);
  const beachTL = toMap(400, 200);
  const islandTL = toMap(585, -45);
  const northTL = toMap(-220, -610);
  const vayalurTL = toMap(-395, -345);

  return (
    <div
      className="pointer-events-auto relative shrink-0 select-none"
      style={{ width: size, height: size }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="relative rounded-full overflow-hidden border border-white/20 cursor-crosshair"
        style={{
          width: size,
          height: size,
          backgroundColor: 'rgba(8, 12, 20, 0.88)',
        }}
        title="Click or long-press anywhere to drop a GPS pin"
        aria-label="World mini-map — click or long-press to set GPS waypoint"
      >
        <svg
          ref={svgRef}
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={cancelLongPress}
          onPointerCancel={cancelLongPress}
          onContextMenu={(e) => e.preventDefault()}
          className="touch-none block"
        >
          <defs>
            <clipPath id="minimap-clip">
            <circle cx={half} cy={half} r={half - 2} />
          </clipPath>
        </defs>

        <g clipPath="url(#minimap-clip)">
          {/* Kerala Sabarimala Hills & Pilgrimage Footpath */}
          <rect x={sabaTL.mx} y={sabaTL.my} width={235 * scale} height={420 * scale} fill="rgba(22, 101, 52, 0.45)" rx={4} />
          <polyline
            points={[
              toMap(-398, 34),
              toMap(-404, 0),
              toMap(-436, -10),
              toMap(-462, -12),
              toMap(-492, -14),
              toMap(-516, -11),
              toMap(-538, 0),
              toMap(-570, 0),
            ]
              .map((pt) => `${pt.mx.toFixed(1)},${pt.my.toFixed(1)}`)
              .join(' ')}
            fill="none"
            stroke="#fbbf24"
            strokeWidth={1.35}
            strokeDasharray="2.5 2.5"
            opacity={0.85}
          />
          <text
            x={toMap(-406, 22).mx}
            y={toMap(-406, 22).my}
            textAnchor="middle"
            fontSize="4.8"
            fontWeight="700"
            fill="#fef08a"
          >
            PAMBA
          </text>
          <text
            x={toMap(-570, -18).mx}
            y={toMap(-570, -18).my}
            textAnchor="middle"
            fontSize="5.0"
            fontWeight="700"
            fill="#fde047"
          >
            SABARIMALA
          </text>
          {/* Vayalur District (Paddy Fields & Murugan Temple) */}
          <rect
            x={vayalurTL.mx}
            y={vayalurTL.my}
            width={118 * scale}
            height={118 * scale}
            fill="rgba(74, 180, 56, 0.34)"
            stroke="rgba(163, 230, 53, 0.72)"
            strokeWidth={0.9}
            strokeDasharray="2 2"
            rx={3}
          />
          <text
            x={vayalurTL.mx + 59 * scale}
            y={vayalurTL.my + 59 * scale}
            textAnchor="middle"
            fontSize="5.2"
            fontWeight="700"
            fill="#d9f99d"
          >
            VAYALUR
          </text>
          {/* North Temple Plaza (Srirangam / Thiruvanaikaval) */}
          <rect x={northTL.mx} y={northTL.my} width={440 * scale} height={210 * scale} fill="rgba(180, 110, 62, 0.35)" rx={3} />
          {/* Marina Beach */}
          <rect x={beachTL.mx} y={beachTL.my} width={170 * scale} height={210 * scale} fill="rgba(212, 184, 134, 0.42)" rx={4} />
          {/* Rameswaram Island */}
          <rect x={islandTL.mx} y={islandTL.my} width={150 * scale} height={220 * scale} fill="rgba(212, 184, 134, 0.48)" rx={4} />

          <rect x={parkTL.mx} y={parkTL.my} width={parkW} height={parkH} fill="rgba(34, 120, 74, 0.38)" rx={2} />
          <rect x={bayTL.mx} y={bayTL.my} width={bayW} height={bayH} fill="rgba(14, 116, 178, 0.45)" rx={2} />

          {ROAD_COORDS.map((rc) => {
            const pX = toMap(rc, 0).mx;
            const pZ = toMap(0, rc).my;
            return (
              <g key={rc}>
                <line x1={pX} y1={toMap(0, -360).my} x2={pX} y2={toMap(0, 360).my} stroke="rgba(148, 163, 184, 0.34)" strokeWidth={1.8} />
                <line x1={toMap(-360, 0).mx} y1={pZ} x2={toMap(360, 0).mx} y2={pZ} stroke="rgba(148, 163, 184, 0.34)" strokeWidth={1.8} />
              </g>
            );
          })}

          {markers.map((m, idx) => {
            const { mx, my } = toMap(m.x, m.z);
            if (mx < -8 || mx > size + 8 || my < -8 || my > size + 8) return null;
            if (m.kind === 'fuel') {
              return (
                <g key={`fuel-${idx}`} transform={`translate(${mx}, ${my})`}>
                  <polygon points="0,-4.5 4.3,0 0,4.5 -4.3,0" fill="#f59e0b" stroke="#08101c" strokeWidth={0.9} />
                  <text x={0} y={2.1} textAnchor="middle" fontSize="5" fontWeight="700" fill="#08101c">
                    F
                  </text>
                </g>
              );
            }
            if (m.kind === 'temple') {
              return (
                <g key={`tmp-${idx}`} transform={`translate(${mx}, ${my})`}>
                  <polygon points="0,-4.5 4.3,0 0,4.5 -4.3,0" fill="#ea580c" stroke="#08101c" strokeWidth={0.9} />
                  <text x={0} y={2.1} textAnchor="middle" fontSize="5" fontWeight="700" fill="#ffffff">
                    T
                  </text>
                </g>
              );
            }
            if (m.kind === 'hill') {
              return (
                <polygon
                  key={`hill-${idx}`}
                  points={`${mx},${my - 4.5} ${mx + 4.3},${my + 3.5} ${mx - 4.3},${my + 3.5}`}
                  fill="#22c55e"
                  stroke="#08101c"
                  strokeWidth={0.9}
                />
              );
            }
            if (m.kind === 'beach') {
              return <circle key={`bch-${idx}`} cx={mx} cy={my} r={3.2} fill="#06b6d4" stroke="#08101c" strokeWidth={0.8} />;
            }
            if (m.kind === 'police') {
              return (
                <g key={`pol-${idx}`} transform={`translate(${mx}, ${my})`}>
                  <rect x={-3.6} y={-3.6} width={7.2} height={7.2} rx={1.5} fill="#3b82f6" stroke="#08101c" strokeWidth={0.8} />
                  <text x={0} y={2.1} textAnchor="middle" fontSize="4.8" fontWeight="700" fill="#fff">
                    G
                  </text>
                </g>
              );
            }
            if (m.kind === 'market') {
              return (
                <g key={`mkt-${idx}`} transform={`translate(${mx}, ${my})`}>
                  <rect x={-3.8} y={-3.8} width={7.6} height={7.6} rx={1.5} fill="#10b981" stroke="#08101c" strokeWidth={0.8} />
                  <text x={0} y={2.1} textAnchor="middle" fontSize="4.8" fontWeight="700" fill="#08101c">
                    M
                  </text>
                </g>
              );
            }
            if (m.kind === 'business') {
              return <rect key={`biz-${idx}`} x={mx - 2.3} y={my - 2.3} width={4.6} height={4.6} fill="#a855f7" rx={1} opacity={0.85} />;
            }
            if (m.kind === 'pad') {
              return <rect key={`pad-${idx}`} x={mx - 2.8} y={my - 2.8} width={5.6} height={5.6} fill="#38bdf8" rx={1} />;
            }
            if (m.kind === 'marriage_hall') {
              return <rect key={`wed-${idx}`} x={mx - 3.1} y={my - 3.1} width={6.2} height={6.2} fill="#f43f5e" rx={1.5} />;
            }
            if (m.kind === 'bus' || m.kind === 'rail') {
              return <rect key={`tr-${idx}`} x={mx - 3} y={my - 3} width={6} height={6} fill="#14b8a6" rx={1} />;
            }
            if (m.kind === 'event') {
              return <circle key={`ev-${idx}`} cx={mx} cy={my} r={3.5} fill="#facc15" stroke="#08101c" strokeWidth={0.8} />;
            }
            if (m.kind === 'ambulance') {
              return <circle key={`amb-${idx}`} cx={mx} cy={my} r={3.2} fill="#ef4444" stroke="#ffffff" strokeWidth={0.9} />;
            }
            if (m.kind === 'house') {
              return <circle key={`hs-${idx}`} cx={mx} cy={my} r={2.8} fill={m.discovered ? '#4ade80' : '#fbbf24'} />;
            }
            if (m.kind === 'vayalur') {
              return <circle key={`vay-${idx}`} cx={mx} cy={my} r={3.4} fill="#84cc16" stroke="#08101c" strokeWidth={0.8} />;
            }
            if (m.kind === 'concert') {
              return <circle key={`con-${idx}`} cx={mx} cy={my} r={3.6} fill="#ec4899" stroke="#08101c" strokeWidth={0.8} />;
            }
            if (m.kind === 'stadium') {
              return <circle key={`std-${idx}`} cx={mx} cy={my} r={4.0} fill="#22c55e" stroke="#f8fafc" strokeWidth={0.9} />;
            }
            if (m.kind === 'church' || m.kind === 'mosque') {
              return <rect key={`rlg-${idx}`} x={mx - 2.6} y={my - 2.6} width={5.2} height={5.2} fill={m.kind === 'church' ? '#e2e8f0' : '#10b981'} stroke="#08101c" strokeWidth={0.7} rx={1} />;
            }
            if (m.kind === 'protest') {
              return (
                <g key={`prt-${idx}`} transform={`translate(${mx}, ${my})`}>
                  <circle cx={0} cy={0} r={4.5} fill="#f97316" stroke="#08101c" strokeWidth={0.9} />
                  <text x={0} y={2.0} textAnchor="middle" fontSize="5.2" fontWeight="800" fill="#08101c">
                    !
                  </text>
                </g>
              );
            }
            if (m.kind === 'accident') {
              return (
                <polygon
                  key={`acc-${idx}`}
                  points={`${mx},${my - 4.2} ${mx + 4.0},${my + 3.2} ${mx - 4.0},${my + 3.2}`}
                  fill="#ef4444"
                  stroke="#fef08a"
                  strokeWidth={0.8}
                />
              );
            }
            if (m.kind === 'showroom') {
              return (
                <g key={`shw-${idx}`} transform={`translate(${mx}, ${my})`}>
                  <polygon points="0,-4.4 4.2,0 0,4.4 -4.2,0" fill="#06b6d4" stroke="#08101c" strokeWidth={0.9} />
                  <text x={0} y={2.0} textAnchor="middle" fontSize="4.8" fontWeight="800" fill="#08101c">
                    S
                  </text>
                </g>
              );
            }
            if (m.kind === 'airport') {
              return (
                <g key={`air-${idx}`} transform={`translate(${mx}, ${my})`}>
                  <polygon points="0,-4.6 4.4,0 0,4.6 -4.4,0" fill="#f59e0b" stroke="#08101c" strokeWidth={0.9} />
                  <text x={0} y={2.0} textAnchor="middle" fontSize="4.8" fontWeight="800" fill="#08101c">
                    A
                  </text>
                </g>
              );
            }
            return (
              <circle
                key={`lm-${idx}`}
                cx={mx}
                cy={my}
                r={2.4}
                fill={m.discovered ? '#34d399' : '#e2e8f0'}
                opacity={m.discovered ? 0.65 : 0.9}
              />
            );
          })}

          {blockedZones.map((bz) => {
            const p = toMap(bz.x, bz.z);
            const r = Math.max(4, bz.radius * scale);
            const fill =
              bz.kind === 'flood'
                ? 'rgba(56, 189, 248, 0.24)'
                : bz.kind === 'protest'
                ? 'rgba(249, 115, 22, 0.28)'
                : bz.kind === 'accident'
                ? 'rgba(244, 63, 94, 0.28)'
                : 'rgba(239, 68, 68, 0.26)';
            const stroke =
              bz.kind === 'flood'
                ? '#38bdf8'
                : bz.kind === 'protest'
                ? '#f97316'
                : bz.kind === 'accident'
                ? '#f43f5e'
                : '#ef4444';
            return (
              <circle
                key={bz.id}
                cx={p.mx}
                cy={p.my}
                r={r}
                fill={fill}
                stroke={stroke}
                strokeWidth={1.1}
                strokeDasharray="2 2"
              />
            );
          })}

          {protestAlert && (() => {
            const dx = (protestAlert.x - playerX) * scale;
            const dz = (protestAlert.z - playerZ) * scale;
            const dist = Math.hypot(dx, dz);
            const maxR = half - 10;
            const px = dist > maxR ? half + (dx / dist) * maxR : half + dx;
            const py = dist > maxR ? half + (dz / dist) * maxR : half + dz;
            return (
              <g>
                <circle cx={px} cy={py} r={7} fill="none" stroke="#fb923c" strokeWidth={1.2} opacity={0.75} />
                <circle cx={px} cy={py} r={4.2} fill="#f97316" stroke="#08101c" strokeWidth={1.1} />
                <text x={px} y={py + 1.9} textAnchor="middle" fontSize="5" fontWeight="800" fill="#08101c">
                  !
                </text>
              </g>
            );
          })()}

          <g transform={`translate(${half}, ${half}) rotate(${headingDeg})`}>
            <polygon
              points="0,-7.5 5.2,6 0,3.2 -5.2,6"
              fill="#38bdf8"
              stroke="#08101c"
              strokeWidth={1.1}
            />
          </g>
        </g>

        {wpPoint && (
          <g>
            <line x1={half} y1={half} x2={wpPoint.x} y2={wpPoint.y} stroke="rgba(250, 204, 21, 0.55)" strokeWidth={1.2} strokeDasharray="3 2" />
            <circle cx={wpPoint.x} cy={wpPoint.y} r={4.2} fill="#facc15" stroke="#08101c" strokeWidth={1.2} />
          </g>
        )}

        {cpPoint && (
          <circle
            cx={cpPoint.x}
            cy={cpPoint.y}
            r={cpPoint.clamped ? 4.5 : 5}
            fill={cpPoint.clamped ? '#f59e0b' : '#34d399'}
            stroke="#08101c"
            strokeWidth={1.4}
          />
        )}

        {pinFlash && (
          <circle
            cx={pinFlash.x}
            cy={pinFlash.y}
            r={9}
            fill="none"
            stroke="#facc15"
            strokeWidth={1.8}
            opacity={0.9}
          />
        )}

        <text
          x={half}
          y={11}
          textAnchor="middle"
          fontSize="8"
          fontWeight="700"
          fill="rgba(226, 232, 240, 0.72)"
          className="font-display"
        >
          N
        </text>
      </svg>
      </div>

      {/* Direct Zoom Toggle Button (Close-up Street View <-> District-Wide Overview) */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          toggleZoom();
        }}
        title={zoomMode === 'district' ? 'Switch to Close-up Street View (190m)' : 'Switch to District-Wide Overview (560m)'}
        aria-label={zoomMode === 'district' ? 'Zoom in to close-up street view' : 'Zoom out to district-wide overview'}
        className="absolute -bottom-1 -right-2 z-10 flex items-center gap-1 px-2 py-1 rounded-lg border border-sky-400/70 text-[9px] font-bold tracking-wide text-sky-100 hover:bg-sky-500/30 active:scale-95 transition-all cursor-pointer shadow-lg"
        style={{ backgroundColor: 'rgba(8, 18, 32, 0.96)' }}
      >
        {zoomMode === 'district' ? (
          <ZoomIn className="w-3 h-3 text-sky-300 shrink-0" />
        ) : (
          <ZoomOut className="w-3 h-3 text-amber-300 shrink-0" />
        )}
        <span className="leading-none whitespace-nowrap">
          {zoomMode === 'street' ? 'STREET' : 'WIDE'}
        </span>
      </button>

      {/* Quick Clear Pin Button when a waypoint is active */}
      {waypointX !== null && waypointZ !== null && onClearWaypoint && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onClearWaypoint();
          }}
          title="Clear GPS Waypoint"
          aria-label="Clear GPS waypoint pin"
          className="absolute -top-1 -right-1 z-10 flex items-center justify-center w-5 h-5 rounded-full border border-amber-400/70 text-amber-200 hover:bg-amber-500/30 transition-colors cursor-pointer shadow-md"
          style={{ backgroundColor: 'rgba(38, 24, 6, 0.95)' }}
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}
