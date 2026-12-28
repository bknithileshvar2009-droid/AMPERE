import { Fuel, Shield } from 'lucide-react';
import { VehicleMode } from '../game/types';

interface SpeedClusterProps {
  speedKmh: number;
  altitudeM: number;
  fuelL: number;
  fuelCapacityL: number;
  fuelPct: number;
  lowFuelWarning: boolean;
  isRefueling: boolean;
  integrity: number;
  mode: VehicleMode;
  boostActive: boolean;
  compact?: boolean;
}

export function SpeedCluster({
  speedKmh,
  altitudeM,
  fuelL,
  fuelCapacityL,
  fuelPct,
  lowFuelWarning,
  isRefueling,
  integrity,
  mode,
  boostActive,
  compact = false,
}: SpeedClusterProps) {
  const maxGauge = 280;
  const ratio = Math.min(1, speedKmh / maxGauge);
  const arcLen = 196;
  const dashOffset = arcLen * (1 - ratio);
  const modeLabel =
    mode === 'drive' ? 'DRIVING' : mode === 'hover' ? 'HOVERING' : 'FLYING';
  const accent = boostActive
    ? '#f59e0b'
    : mode === 'flight'
    ? '#38bdf8'
    : mode === 'hover'
    ? '#34d399'
    : '#e2e8f0';

  const fuelColor = isRefueling
    ? '#34d399'
    : lowFuelWarning
    ? '#ef4444'
    : '#f59e0b';

  if (compact) {
    return (
      <div
        className="flex flex-col gap-1.5 px-3 py-2 rounded-xl border border-white/15"
        style={{ backgroundColor: 'rgba(8, 12, 20, 0.84)' }}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-baseline gap-1">
            <span className="font-display text-lg font-bold text-white tabular-nums">
              {speedKmh}
            </span>
            <span className="text-[10px] text-slate-400">km/h</span>
          </div>
          <div className="h-4 w-px bg-white/15" />
          <div className="flex items-baseline gap-1">
            <span className="font-display text-sm font-semibold text-sky-300 tabular-nums">
              {altitudeM}
            </span>
            <span className="text-[10px] text-slate-400">m</span>
          </div>
          <div className="h-4 w-px bg-white/15" />
          <span
            className="font-display text-[10px] font-semibold tracking-wider"
            style={{ color: accent }}
          >
            {modeLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Fuel className="w-3 h-3 shrink-0" style={{ color: fuelColor }} />
          <div className="h-1.5 flex-1 min-w-[72px] rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${fuelPct}%`, backgroundColor: fuelColor }}
            />
          </div>
          <span
            className="font-display text-[10px] font-semibold tabular-nums whitespace-nowrap"
            style={{ color: fuelColor }}
          >
            {Math.round(fuelL)}L · {fuelPct}%
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-2.5 p-3.5 rounded-2xl border border-white/15 min-w-[238px]"
      style={{ backgroundColor: 'rgba(8, 12, 20, 0.84)' }}
    >
      <div className="flex items-center gap-3">
        <div className="relative w-[88px] h-[64px] shrink-0">
          <svg width="88" height="64" viewBox="0 0 88 64">
            <path
              d="M 10 56 A 38 38 0 1 1 78 56"
              fill="none"
              stroke="rgba(148, 163, 184, 0.2)"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M 10 56 A 38 38 0 1 1 78 56"
              fill="none"
              stroke={accent}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={arcLen}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-end pb-0.5">
            <span className="font-display text-2xl leading-none font-bold text-white tabular-nums">
              {speedKmh}
            </span>
            <span className="text-[9px] text-slate-400 tracking-wider uppercase mt-0.5">
              km/h
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between flex-1">
          <div>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">Mode</div>
            <div
              className="font-display text-sm font-semibold tracking-wide"
              style={{ color: accent }}
            >
              {modeLabel}
              {boostActive ? ' · BOOST' : ''}
            </div>
          </div>

          <div className="mt-1.5">
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">Height</div>
            <div className="font-display text-lg leading-tight font-semibold text-sky-300 tabular-nums">
              {altitudeM}
              <span className="text-xs text-slate-400 ml-0.5">m</span>
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated Fuel (L + %) & Hull Bars */}
      <div className="space-y-2 pt-2 border-t border-white/10">
        <div>
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="flex items-center gap-1 text-slate-200 font-medium">
              <Fuel className="w-3.5 h-3.5" style={{ color: fuelColor }} />
              Fuel
            </span>
            <span
              className="font-display font-semibold tabular-nums"
              style={{ color: fuelColor }}
            >
              {Math.round(fuelL)} / {fuelCapacityL} L · {fuelPct}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${fuelPct}%`,
                backgroundColor: fuelColor,
              }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-[10px] text-slate-300 mb-1">
            <span className="flex items-center gap-1">
              <Shield className="w-3 h-3 text-slate-300" />
              Hull Integrity
            </span>
            <span className="font-display tabular-nums">{integrity}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${integrity}%`,
                backgroundColor:
                  integrity < 35 ? '#ef4444' : integrity < 65 ? '#f59e0b' : '#e2e8f0',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
