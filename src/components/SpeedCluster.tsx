import { Fuel, Power, Shield } from 'lucide-react';
import { FuelType, VehicleMode } from '../game/types';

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
  engineOn?: boolean;
  vehicleName?: string;
  fuelType?: FuelType;
  fuelEmpty?: boolean;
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
  engineOn = true,
  vehicleName,
  fuelType = 'petrol',
  fuelEmpty = false,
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
    : fuelEmpty || lowFuelWarning
    ? '#ef4444'
    : '#f59e0b';

  if (compact) {
    return (
      <div
        className="flex flex-col gap-1.5 px-3 py-2 rounded-xl border border-white/15"
        style={{ backgroundColor: 'rgba(8, 12, 20, 0.84)' }}
      >
        <div className="flex items-center gap-2.5">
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
            className={`flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded ${
              engineOn
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            <Power className="w-2.5 h-2.5" />
            {engineOn ? 'ON' : 'OFF'}
          </span>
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
            {fuelL.toFixed(1)}/{fuelCapacityL}L · {fuelPct}%
          </span>
        </div>

        {(fuelEmpty || lowFuelWarning) && (
          <div className="text-[9px] font-bold uppercase tracking-wider text-rose-300">
            {fuelEmpty ? 'EMPTY FUEL — ENGINE STOPPED' : `LOW FUEL (<20%) · ${fuelType.toUpperCase()}`}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-2.5 p-3.5 rounded-2xl border border-white/15 min-w-[248px]"
      style={{ backgroundColor: 'rgba(8, 12, 20, 0.84)' }}
    >
      {/* Vehicle Header + Engine Indicator */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
        <div className="min-w-0">
          <div className="text-[11px] font-bold text-white truncate">
            {vehicleName ?? 'Aether S9 Flying Car'}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
              {fuelType}
            </span>
          </div>
        </div>
        <span
          className={`flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border shrink-0 ${
            engineOn
              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
              : 'border-rose-400/50 bg-rose-500/20 text-rose-200'
          }`}
        >
          <Power className="w-3 h-3" />
          {engineOn ? 'ENG ON' : 'ENG OFF'}
        </span>
      </div>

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
              Fuel ({fuelType.toUpperCase()})
            </span>
            <span
              className="font-display font-semibold tabular-nums"
              style={{ color: fuelColor }}
            >
              {fuelL.toFixed(1)} / {fuelCapacityL} L · {fuelPct}%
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
          {(fuelEmpty || lowFuelWarning) && (
            <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-rose-300">
              {fuelEmpty ? 'EMPTY FUEL — ENGINE STOPPED' : 'LOW FUEL WARNING (<20%)'}
            </div>
          )}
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
