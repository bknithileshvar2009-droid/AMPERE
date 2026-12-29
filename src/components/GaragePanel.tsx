import { useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  ACCENT_PRESETS,
  PAINT_PRESETS,
  PaintFinish,
  UPGRADE_COSTS,
  VehicleCustomization,
  VehicleSpec,
} from '../game/types';

interface GaragePanelProps {
  credits: number;
  vehicle: VehicleCustomization;
  ownedVehicles?: VehicleSpec[];
  activeVehicleId?: string;
  vehicleFuels?: Record<string, number>;
  onSwitchVehicle?: (vehicleId: string) => void;
  onUpdate: (patch: Partial<VehicleCustomization>) => void;
  onUpgrade: (stat: 'speedLevel' | 'batteryLevel' | 'armorLevel') => void;
  onClose: () => void;
}

export function GaragePanel({
  credits,
  vehicle,
  ownedVehicles = [],
  activeVehicleId,
  vehicleFuels = {},
  onSwitchVehicle,
  onUpdate,
  onUpgrade,
  onClose,
}: GaragePanelProps) {
  const [tab, setTab] = useState<'exterior' | 'upgrades' | 'fleet'>('exterior');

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
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6">
      {/* Top minimal bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-wide text-white">
            Aether S9 Garage
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Drag to orbit vehicle · Credits:{' '}
            <span className="font-display font-semibold text-amber-300 tabular-nums">
              {credits}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto flex items-center gap-1.5 px-4 py-2 rounded-xl border border-white/20 text-sm font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'rgba(10, 15, 24, 0.84)' }}
        >
          <X className="w-4 h-4" />
          <span>Done</span>
        </button>
      </div>

      {/* Unified bottom dock keeping car 100% unobstructed */}
      <div
        className="pointer-events-auto mx-auto w-full max-w-3xl rounded-2xl border border-white/15 p-4"
        style={{ backgroundColor: 'rgba(8, 12, 20, 0.88)' }}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3 mb-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5">
            <button
              type="button"
              onClick={() => setTab('exterior')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                tab === 'exterior'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Exterior
            </button>
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                tab === 'upgrades'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Performance
            </button>
            {ownedVehicles.length > 0 && onSwitchVehicle && (
              <button
                type="button"
                onClick={() => setTab('fleet')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  tab === 'fleet'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Fleet ({ownedVehicles.length})
              </button>
            )}
          </div>

          <span className="text-xs text-slate-400 whitespace-nowrap">
            {tab === 'exterior'
              ? 'Paint, finish, wheels & lighting'
              : tab === 'fleet'
              ? 'Switch Petrol / Diesel vehicles (separate fuel tanks)'
              : 'Spend credits earned in missions'}
          </span>
        </div>

        {tab === 'exterior' ? (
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
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform ${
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
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize border transition-colors ${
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
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize border transition-colors ${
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
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform ${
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
        ) : tab === 'fleet' && onSwitchVehicle ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto">
            {ownedVehicles.map((v) => {
              const active = v.id === activeVehicleId;
              const fuelL = vehicleFuels[v.id] ?? v.tankCapacityL * 0.75;
              const pct = Math.round((fuelL / v.tankCapacityL) * 100);
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSwitchVehicle(v.id)}
                  className={`flex flex-col justify-between p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-white/10 bg-white/[0.03] hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{v.name}</span>
                    <span
                      className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                        v.fuelType === 'diesel'
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {v.fuelType}
                    </span>
                  </div>
                  <div className="mt-2">
                    <div className="flex justify-between text-[10px] text-slate-300 mb-1 tabular-nums">
                      <span>{v.canFly ? 'Drive / Fly' : 'Ground'}</span>
                      <span>
                        {fuelL.toFixed(1)}/{v.tankCapacityL}L ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: pct < 20 ? '#ef4444' : '#f59e0b',
                        }}
                      />
                    </div>
                  </div>
                  {active && (
                    <span className="mt-2 text-[10px] font-bold text-amber-300 uppercase">
                      Active Vehicle
                    </span>
                  )}
                </button>
              );
            })}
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
                    className={`mt-3 w-full py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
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
