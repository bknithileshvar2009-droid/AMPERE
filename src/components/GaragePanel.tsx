import { useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { formatInr } from '../game/lifeSimData';
import {
  ACCENT_PRESETS,
  PAINT_PRESETS,
  PaintFinish,
  TeslaVariant,
  UPGRADE_COSTS,
  VehicleCustomization,
  VehicleSpec,
} from '../game/types';

interface GaragePanelProps {
  credits: number;
  vehicle: VehicleCustomization;
  ownedVehicles?: VehicleSpec[];
  activeVehicleId?: string;
  teslaVariant?: TeslaVariant;
  vehicleFuels?: Record<string, number>;
  onSwitchVehicle?: (vehicleId: string) => void;
  onSetTeslaVariant?: (variant: TeslaVariant) => void;
  onUpdate: (patch: Partial<VehicleCustomization>) => void;
  onUpgrade: (stat: 'speedLevel' | 'batteryLevel' | 'armorLevel') => void;
  onClose: () => void;
}

export function GaragePanel({
  credits,
  vehicle,
  ownedVehicles = [],
  activeVehicleId,
  teslaVariant = 'cybertruck',
  vehicleFuels = {},
  onSwitchVehicle,
  onSetTeslaVariant,
  onUpdate,
  onUpgrade,
  onClose,
}: GaragePanelProps) {
  const [tab, setTab] = useState<'cars' | 'exterior' | 'upgrades'>('cars');

  const upgradeRows: {
    key: 'speedLevel' | 'batteryLevel' | 'armorLevel';
    label: string;
    detail: string;
  }[] = [
    { key: 'speedLevel', label: 'Powertrain Speed', detail: '+14% road & air top speed' },
    { key: 'batteryLevel', label: 'Fuel Efficiency', detail: '-18% fuel burn rate' },
    { key: 'armorLevel', label: 'Titanium Chassis', detail: '-20% collision damage' },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-6">
      {/* Top minimal bar */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-semibold tracking-wide text-white">
            AMPERE Garage &amp; Cars
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5">
            Drag to orbit craft · Wallet:{' '}
            <span className="font-display font-semibold text-amber-300 tabular-nums">
              {formatInr(credits)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/20 text-xs sm:text-sm font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={{ backgroundColor: 'rgba(10, 15, 24, 0.86)' }}
        >
          <X className="w-4 h-4" />
          <span>Drive Now</span>
        </button>
      </div>

      {/* Unified bottom dock keeping 3D car center view unobstructed */}
      <div
        className="pointer-events-auto mx-auto w-full max-w-4xl rounded-2xl border border-white/15 p-3 sm:p-4"
        style={{ backgroundColor: 'rgba(8, 12, 20, 0.9)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5 mb-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5">
            <button
              type="button"
              onClick={() => setTab('cars')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'cars'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Cars ({ownedVehicles.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('exterior')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'exterior'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Paint &amp; Glow
            </button>
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'upgrades'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Performance
            </button>
          </div>

          <span className="text-[11px] text-slate-400 hidden sm:inline">
            {tab === 'cars'
              ? 'Tap any car to swap instantly on the road'
              : tab === 'exterior'
              ? 'Paint, finish, wheels & neon thruster accent'
              : 'Upgrade powertrain, efficiency & titanium hull'}
          </span>
        </div>

        {tab === 'cars' && onSwitchVehicle ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-56 overflow-y-auto pr-0.5">
            {ownedVehicles.map((v) => {
              const active = v.id === activeVehicleId;
              const fuelL = vehicleFuels[v.id] ?? v.tankCapacityL * 0.75;
              const fuelPct = Math.round((fuelL / v.tankCapacityL) * 100);
              const isTesla = v.id === 'tesla_cyber';

              return (
                <div
                  key={v.id}
                  onClick={() => onSwitchVehicle(v.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSwitchVehicle(v.id);
                    }
                  }}
                  className={`flex flex-col justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/15'
                      : 'border-white/12 bg-white/[0.03] hover:bg-white/10'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                          {v.brand}
                        </div>
                        <div className="text-xs font-bold text-white leading-tight truncate">
                          {v.name}
                        </div>
                      </div>
                      <span
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 tabular-nums"
                        style={{
                          backgroundColor: `${v.hoverColorHex}22`,
                          color: v.hoverColorHex,
                        }}
                      >
                        {v.topSpeedKmh} km/h
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between text-[10px]">
                      <span className="text-amber-300 font-semibold tabular-nums">
                        {formatInr(v.priceInr)}
                      </span>
                      <span className="text-slate-400">{fuelPct}% fuel</span>
                    </div>

                    {/* Compact 3-stat bars: Speed, Accel, Handling */}
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center gap-1.5 text-[9px] text-slate-300">
                        <span className="w-8 shrink-0">SPD</span>
                        <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, Math.round((v.topSpeedKmh / 360) * 100))}%`,
                              backgroundColor: v.hoverColorHex,
                            }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[9px] text-slate-300">
                        <span className="w-8 shrink-0">ACC</span>
                        <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-400"
                            style={{ width: `${v.accelRating}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[9px] text-slate-300">
                        <span className="w-8 shrink-0">HDL</span>
                        <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-400"
                            style={{ width: `${v.handlingRating}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {isTesla && onSetTeslaVariant && (
                      <div
                        className="mt-2 grid grid-cols-2 gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSetTeslaVariant('cybertruck');
                            if (!active) onSwitchVehicle(v.id);
                          }}
                          className={`py-1 rounded text-[9px] font-bold border cursor-pointer ${
                            teslaVariant === 'cybertruck'
                              ? 'border-sky-400 bg-sky-500/25 text-white'
                              : 'border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          Cybertruck
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSetTeslaVariant('roadster');
                            if (!active) onSwitchVehicle(v.id);
                          }}
                          className={`py-1 rounded text-[9px] font-bold border cursor-pointer ${
                            teslaVariant === 'roadster'
                              ? 'border-sky-400 bg-sky-500/25 text-white'
                              : 'border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          Roadster
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[10px]">
                    <span className="text-slate-400 truncate">{v.hoverStyleLabel}</span>
                    {active ? (
                      <span className="inline-flex items-center gap-1 font-bold text-cyan-300 shrink-0">
                        <Sparkles className="w-3 h-3" />
                        Active
                      </span>
                    ) : (
                      <span className="font-semibold text-white/80 shrink-0">Select</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : tab === 'exterior' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Paint */}
            <div>
              <div className="text-xs font-medium text-slate-300 mb-2">Body Paint</div>
              <div className="flex flex-wrap gap-2">
                {PAINT_PRESETS.map((p) => {
                  const active = vehicle.paintHex.toLowerCase() === p.hex.toLowerCase();
                  return (
                    <button
                      key={p.hex}
                      type="button"
                      title={p.name}
                      onClick={() => onUpdate({ paintHex: p.hex })}
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                        active ? 'border-sky-400 scale-110' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: p.hex }}
                      aria-label={p.name}
                    >
                      {active && (
                        <Check
                          className={`w-3.5 h-3.5 ${
                            p.hex === '#d8dde3' || p.hex === '#b6a388'
                              ? 'text-slate-900'
                              : 'text-white'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Finish & Wheels */}
            <div className="space-y-3">
              <div>
                <div className="text-xs font-medium text-slate-300 mb-1.5">Finish</div>
                <div className="flex items-center gap-1.5">
                  {(['gloss', 'satin', 'matte'] as PaintFinish[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => onUpdate({ finish: f })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize border transition-colors cursor-pointer ${
                        vehicle.finish === f
                          ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                          : 'border-white/10 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-300 mb-1.5">Wheel Style</div>
                <div className="flex items-center gap-1.5">
                  {(['turbine', 'blade', 'aero'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onUpdate({ rimStyle: r })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize border transition-colors cursor-pointer ${
                        vehicle.rimStyle === r
                          ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                          : 'border-white/10 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Thruster accent */}
            <div>
              <div className="text-xs font-medium text-slate-300 mb-2">Thruster Accent</div>
              <div className="flex flex-wrap gap-2">
                {ACCENT_PRESETS.map((a) => {
                  const active = vehicle.accentHex.toLowerCase() === a.hex.toLowerCase();
                  return (
                    <button
                      key={a.hex}
                      type="button"
                      title={a.name}
                      onClick={() => onUpdate({ accentHex: a.hex })}
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                        active ? 'border-white scale-110' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: a.hex }}
                      aria-label={a.name}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-slate-950" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {upgradeRows.map((row) => {
              const lvl = vehicle[row.key];
              const max = lvl >= 3;
              const cost = max ? 0 : UPGRADE_COSTS[lvl];
              const canAfford = credits >= cost;
              return (
                <div
                  key={row.key}
                  className="flex flex-col justify-between p-3 rounded-xl border border-white/10 bg-white/[0.03]"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span>{row.label}</span>
                      <span className="font-display tabular-nums text-sky-300">{lvl}/3</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{row.detail}</p>
                    <div className="flex gap-1 mt-2">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className={`h-1.5 flex-1 rounded-full ${
                            i < lvl ? 'bg-sky-400' : 'bg-white/10'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={max || !canAfford}
                    onClick={() => onUpgrade(row.key)}
                    className={`mt-3 w-full py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      max
                        ? 'bg-white/5 text-slate-400 cursor-default'
                        : canAfford
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'bg-white/10 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {max ? 'Maxed' : `Upgrade · ${cost}`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
