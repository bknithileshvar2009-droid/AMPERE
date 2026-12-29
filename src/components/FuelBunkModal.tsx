import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Fuel,
  Gauge,
  Play,
  Square,
  UserRound,
  X,
} from 'lucide-react';
import { formatInr } from '../game/lifeSimData';
import { FuelType, VehicleSpec } from '../game/types';

type RefuelStage =
  | 'idle'
  | 'nozzle_pickup'
  | 'nozzle_inserted'
  | 'pumping'
  | 'returning_nozzle'
  | 'payment'
  | 'done';

interface AttendantPreview {
  name: string;
  role: string;
  stationName: string;
  lineEn: string;
  lineTa: string;
}

interface FuelBunkModalProps {
  stationName: string;
  activeVehicle: VehicleSpec;
  currentFuelL: number;
  creditsInr: number;
  petrolPricePerL: number;
  dieselPricePerL: number;
  txBusy: boolean;
  petrolModelStatus?: 'loading' | 'loaded' | 'error';
  refuelStage?: RefuelStage;
  liveLitres?: number;
  liveCostInr?: number;
  attendant?: AttendantPreview | null;
  onPickUpNozzle?: (fuelType: FuelType, maxLitres?: number) => void;
  onStartPumping?: () => void;
  onStopPumping?: () => void;
  onPayBill?: () => void;
  onConfirmRefuel: (params: { fuelType: FuelType; litres: number; fullTank: boolean }) => void;
  onBuyReserveCan: (liters: 2 | 5) => void;
  onClose: () => void;
}

const STEP_LABELS: { id: string; label: string }[] = [
  { id: 'pickup', label: '1. Nozzle' },
  { id: 'pump', label: '2. Pump' },
  { id: 'return', label: '3. Return' },
  { id: 'pay', label: '4. Pay' },
];

export function FuelBunkModal({
  stationName,
  activeVehicle,
  currentFuelL,
  creditsInr,
  petrolPricePerL,
  dieselPricePerL,
  txBusy,
  petrolModelStatus = 'loaded',
  refuelStage = 'idle',
  liveLitres = 0,
  liveCostInr = 0,
  attendant = null,
  onPickUpNozzle,
  onStartPumping,
  onStopPumping,
  onPayBill,
  onConfirmRefuel,
  onBuyReserveCan,
  onClose,
}: FuelBunkModalProps) {
  const [fuelType, setFuelType] = useState<FuelType>(activeVehicle.fuelType);
  const spaceLeftL = Math.max(0, activeVehicle.tankCapacityL - currentFuelL);
  const [litres, setLitres] = useState<number>(Math.min(10, Math.max(1, Math.round(spaceLeftL))));
  const [fullTank, setFullTank] = useState<boolean>(spaceLeftL > 0 && spaceLeftL <= 15);

  const unitPrice = fuelType === 'petrol' ? petrolPricePerL : dieselPricePerL;
  const effectiveLitres = useMemo(
    () => (fullTank ? spaceLeftL : Math.min(spaceLeftL, Math.max(0, litres))),
    [fullTank, spaceLeftL, litres]
  );
  const totalCost = Math.round(effectiveLitres * unitPrice);
  const isCompatible = fuelType === activeVehicle.fuelType;
  const canAfford = creditsInr >= totalCost;
  const isFull = spaceLeftL < 0.2;

  const isSequencing = refuelStage !== 'idle' && refuelStage !== 'done';
  const canStartSequence =
    !txBusy && !isFull && isCompatible && effectiveLitres >= 0.5 && creditsInr >= Math.round(unitPrice * 0.5);
  const canPayQuick = !txBusy && !isFull && isCompatible && effectiveLitres >= 0.5 && canAfford;

  const activeStepIdx =
    refuelStage === 'nozzle_pickup'
      ? 0
      : refuelStage === 'nozzle_inserted' || refuelStage === 'pumping'
      ? 1
      : refuelStage === 'returning_nozzle'
      ? 2
      : refuelStage === 'payment' || refuelStage === 'done'
      ? 3
      : -1;

  const projectedL = isSequencing
    ? Math.min(activeVehicle.tankCapacityL, currentFuelL + liveLitres)
    : Math.min(activeVehicle.tankCapacityL, currentFuelL + effectiveLitres);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 8, 16, 0.72)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !txBusy) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-amber-400/50 p-5 text-slate-100 shadow-2xl max-h-[92vh] overflow-y-auto"
        style={{ backgroundColor: 'rgba(10, 16, 26, 0.96)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-400/40">
              <Fuel className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white leading-tight">
                {stationName}
              </h2>
              <p className="text-[11px] text-amber-200/80 flex items-center gap-1.5 mt-0.5">
                <span>Indian Petrol Bunk</span>
                <span className="opacity-40">·</span>
                <span
                  className={
                    petrolModelStatus === 'loaded'
                      ? 'text-emerald-300'
                      : petrolModelStatus === 'error'
                      ? 'text-rose-300'
                      : 'text-sky-300'
                  }
                >
                  {petrolModelStatus === 'loaded'
                    ? '3D Station Active'
                    : petrolModelStatus === 'error'
                    ? 'Fallback Station'
                    : 'Loading 3D Station...'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={txBusy}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close refuelling"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Attendant Greeting Banner (Tamil + English) */}
        {attendant && (
          <div className="mt-3 rounded-xl bg-orange-500/10 border border-orange-400/35 px-3 py-2 flex items-start gap-2">
            <UserRound className="h-4 w-4 text-orange-300 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
                {attendant.name} · {attendant.role}
              </div>
              <div className="text-[11px] text-slate-100 leading-snug mt-0.5">
                {attendant.lineEn}
              </div>
              <div className="text-[10px] text-amber-200/85 leading-snug mt-0.5">
                {attendant.lineTa}
              </div>
            </div>
          </div>
        )}

        {/* Vehicle & Tank Status */}
        <div className="mt-3 rounded-xl bg-white/5 border border-white/10 p-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-white">{activeVehicle.name}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Required Fuel:{' '}
              <span className="font-semibold uppercase text-emerald-300">
                {activeVehicle.fuelType}
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="font-display text-sm font-bold text-amber-300 tabular-nums">
              {currentFuelL.toFixed(1)} / {activeVehicle.tankCapacityL} L
            </div>
            <div className="text-[10px] text-slate-400">
              Wallet: {formatInr(creditsInr)}
            </div>
          </div>
        </div>

        {/* Animated 4-Step Dispenser Sequence Bar */}
        {onPickUpNozzle && (
          <div className="mt-3">
            <div className="grid grid-cols-4 gap-1">
              {STEP_LABELS.map((step, i) => {
                const done = activeStepIdx > i;
                const active = activeStepIdx === i;
                return (
                  <div
                    key={step.id}
                    className={`rounded-lg border px-1.5 py-1 text-center text-[10px] font-semibold transition-colors ${
                      done
                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                        : active
                        ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                        : 'border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    {step.label}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Live Dispenser Digital Meter during Active Nozzle / Pumping Sequence */}
        {isSequencing ? (
          <div className="mt-3 rounded-xl border border-emerald-400/45 bg-slate-950/90 p-4 text-center">
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-300">
              <Gauge className="h-3.5 w-3.5" />
              <span>
                {refuelStage === 'nozzle_pickup'
                  ? 'Picking Up Nozzle...'
                  : refuelStage === 'nozzle_inserted'
                  ? 'Nozzle Inserted · Ready'
                  : refuelStage === 'pumping'
                  ? 'Dispensing Fuel Live'
                  : refuelStage === 'returning_nozzle'
                  ? 'Returning Nozzle to Pump...'
                  : 'Ready for Payment'}
              </span>
            </div>

            <div className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
              {formatInr(Math.round(liveCostInr))}
            </div>
            <div className="mt-1 flex items-center justify-center gap-3 text-sm font-semibold tabular-nums">
              <span className="text-emerald-300 flex items-center gap-1">
                <Droplets className="h-4 w-4" />
                {liveLitres.toFixed(2)} L
              </span>
              <span className="text-slate-500">|</span>
              <span className="text-amber-300">₹{unitPrice.toFixed(2)}/L</span>
            </div>
            <div className="mt-2.5 h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-150"
                style={{
                  width: `${Math.min(100, (projectedL / activeVehicle.tankCapacityL) * 100)}%`,
                }}
              />
            </div>
            <div className="mt-1 text-[10px] text-slate-400 tabular-nums">
              Tank: {projectedL.toFixed(1)} / {activeVehicle.tankCapacityL} L
            </div>

            {/* Step Action Controls */}
            <div className="mt-4 flex items-center gap-2">
              {refuelStage === 'nozzle_inserted' && onStartPumping && (
                <button
                  type="button"
                  onClick={onStartPumping}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 font-display text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>START PUMPING</span>
                </button>
              )}
              {refuelStage === 'pumping' && onStopPumping && (
                <button
                  type="button"
                  onClick={onStopPumping}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-rose-500 py-2.5 font-display text-xs font-bold text-white hover:bg-rose-400 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>STOP &amp; RETURN NOZZLE</span>
                </button>
              )}
              {refuelStage === 'payment' && onPayBill && (
                <button
                  type="button"
                  disabled={txBusy}
                  onClick={onPayBill}
                  className="flex-1 rounded-xl bg-amber-400 py-2.5 font-display text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  {txBusy ? 'PROCESSING...' : `PAY BILL · ${formatInr(Math.round(liveCostInr))}`}
                </button>
              )}
              {(refuelStage === 'nozzle_pickup' || refuelStage === 'returning_nozzle') && (
                <div className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-amber-200">
                  Please wait...
                </div>
              )}
              {!txBusy && refuelStage !== 'pumping' && (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-white/20 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Fuel Type Selection */}
            <div className="mt-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
                Select Fuel Type
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['petrol', 'diesel'] as FuelType[]).map((ft) => {
                  const price = ft === 'petrol' ? petrolPricePerL : dieselPricePerL;
                  const selected = fuelType === ft;
                  const matches = ft === activeVehicle.fuelType;
                  return (
                    <button
                      key={ft}
                      type="button"
                      onClick={() => setFuelType(ft)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? matches
                            ? 'border-emerald-400/80 bg-emerald-500/20 text-white'
                            : 'border-rose-400/80 bg-rose-500/20 text-rose-100'
                          : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-xs font-bold uppercase">{ft}</span>
                        <span className="text-[11px] font-semibold text-amber-300">
                          ₹{price.toFixed(2)}/L
                        </span>
                      </div>
                      <div className="text-[10px] mt-0.5 opacity-80">
                        {matches ? 'Compatible' : 'Not compatible'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {!isCompatible && (
              <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-rose-500/20 border border-rose-400/50 px-3 py-2 text-[11px] text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
                <span>
                  Wrong fuel type! This vehicle requires{' '}
                  <strong className="uppercase">{activeVehicle.fuelType}</strong>.
                </span>
              </div>
            )}

            {/* Quantity Selection */}
            <div className="mt-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                <span className="uppercase tracking-wider">Quantity</span>
                <span className="text-slate-200 font-semibold tabular-nums">
                  {fullTank ? `Full Tank (${spaceLeftL.toFixed(1)} L)` : `${effectiveLitres.toFixed(1)} L`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 mb-2.5">
                {[5, 10, 20].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={isFull}
                    onClick={() => {
                      setFullTank(false);
                      setLitres(Math.min(Math.max(1, Math.round(spaceLeftL)), amt));
                    }}
                    className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer ${
                      !fullTank && Math.round(effectiveLitres) === Math.min(Math.round(spaceLeftL), amt)
                        ? 'border-amber-400 bg-amber-400/25 text-amber-100'
                        : 'border-white/15 bg-white/5 text-slate-300'
                    }`}
                  >
                    {amt}L
                  </button>
                ))}
                <button
                  type="button"
                  disabled={isFull}
                  onClick={() => setFullTank(true)}
                  className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer ${
                    fullTank
                      ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                      : 'border-white/15 bg-white/5 text-slate-300'
                  }`}
                >
                  FULL
                </button>
              </div>

              {!isFull && (
                <input
                  type="range"
                  min={1}
                  max={Math.max(1, Math.ceil(spaceLeftL))}
                  step={1}
                  value={fullTank ? Math.max(1, Math.ceil(spaceLeftL)) : Math.max(1, Math.min(Math.ceil(spaceLeftL), litres))}
                  onChange={(e) => {
                    setFullTank(false);
                    setLitres(Number(e.target.value));
                  }}
                  className="w-full accent-amber-400"
                />
              )}
            </div>

            {/* Summary & Payment */}
            <div className="mt-4 rounded-xl bg-black/40 border border-white/10 p-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-slate-400">Estimated Total</div>
                <div className="font-display text-xl font-bold text-white tabular-nums">
                  {formatInr(totalCost)}
                </div>
              </div>
              {isFull ? (
                <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Tank Full
                </span>
              ) : !canAfford ? (
                <span className="text-xs font-semibold text-rose-300">Insufficient ₹</span>
              ) : (
                <span className="text-xs text-slate-300">
                  +{effectiveLitres.toFixed(1)} L → {projectedL.toFixed(1)} L
                </span>
              )}
            </div>

            {/* Action Buttons */}
            <div className="mt-4 flex flex-col gap-2">
              {onPickUpNozzle && (
                <button
                  type="button"
                  disabled={!canStartSequence}
                  onClick={() => onPickUpNozzle(fuelType, fullTank ? undefined : effectiveLitres)}
                  className={`w-full rounded-xl py-2.5 font-display text-xs font-bold tracking-wider transition-colors cursor-pointer ${
                    canStartSequence
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                      : 'bg-slate-700/60 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  PICK UP NOZZLE &amp; PUMP LIVE
                </button>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={txBusy}
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-white/20 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canPayQuick}
                  onClick={() => onConfirmRefuel({ fuelType, litres: effectiveLitres, fullTank })}
                  className={`flex-[2] rounded-xl py-2.5 font-display text-xs font-bold tracking-wider transition-colors cursor-pointer ${
                    canPayQuick
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      : 'bg-slate-700/60 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {txBusy ? 'REFUELLING...' : `QUICK PAY · ${formatInr(totalCost)}`}
                </button>
              </div>
            </div>
          </>
        )}

        {/* Emergency Reserve Cans */}
        <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
          <span className="text-[10px] text-slate-400">Buy Reserve Petrol Can:</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onBuyReserveCan(2)}
              className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
            >
              2L · ₹210
            </button>
            <button
              type="button"
              onClick={() => onBuyReserveCan(5)}
              className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
            >
              5L · ₹540
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
