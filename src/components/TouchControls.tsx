import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Flame,
  PlaneLanding,
  Repeat,
  Volume2,
} from 'lucide-react';
import { SteeringStyle, VehicleMode } from '../game/types';

interface TouchControlsProps {
  mode: VehicleMode;
  isWalking?: boolean;
  steeringStyle?: SteeringStyle;
  onSteer: (val: number) => void;
  onThrottle: (val: number) => void;
  onReverse: (val: number) => void;
  onBrake: (val: number) => void;
  onHandbrake?: (active: boolean) => void;
  onAltitude: (val: number) => void;
  onBoost: (active: boolean) => void;
  onLand: () => void;
  onSwitchMode: () => void;
  onSwitchCamera: () => void;
  onHorn?: () => void;
}

export function TouchControls({
  mode,
  isWalking = false,
  steeringStyle = 'joystick',
  onSteer,
  onThrottle,
  onReverse,
  onBrake,
  onHandbrake,
  onAltitude,
  onBoost,
  onLand,
  onSwitchMode,
  onSwitchCamera,
  onHorn,
}: TouchControlsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyPointerId = useRef<number | null>(null);
  const wheelPointerId = useRef<number | null>(null);
  const wheelStartAngle = useRef(0);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [wheelDeg, setWheelDeg] = useState(0);
  const [leftDown, setLeftDown] = useState(false);
  const [rightDown, setRightDown] = useState(false);
  const [driveDown, setDriveDown] = useState(false);
  const [revDown, setRevDown] = useState(false);
  const [brakeDown, setBrakeDown] = useState(false);
  const [hbDown, setHbDown] = useState(false);
  const [liftDown, setLiftDown] = useState(false);
  const [descendDown, setDescendDown] = useState(false);
  const [boostDown, setBoostDown] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const stopTouch = (e: TouchEvent) => {
      if ((e.target as HTMLElement)?.closest('button, [aria-label="Steering joystick"], [aria-label="Steering wheel"]')) {
        e.preventDefault();
      }
    };
    el.addEventListener('touchstart', stopTouch, { passive: false });
    el.addEventListener('touchmove', stopTouch, { passive: false });
    return () => {
      el.removeEventListener('touchstart', stopTouch);
      el.removeEventListener('touchmove', stopTouch);
    };
  }, []);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onSteer(-dx / maxR);
  };

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onSteer(0);
  };

  const getPointerAngle = (el: HTMLDivElement, x: number, y: number) => {
    const r = el.getBoundingClientRect();
    return Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2));
  };

  const handleWheelStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    wheelPointerId.current = e.pointerId;
    wheelStartAngle.current = getPointerAngle(e.currentTarget, e.clientX, e.clientY);
  };

  const handleWheelMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerId.current !== e.pointerId) return;
    const angle = getPointerAngle(e.currentTarget, e.clientX, e.clientY);
    let diff = angle - wheelStartAngle.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const clamped = Math.max(-1.35, Math.min(1.35, diff));
    setWheelDeg((clamped * 180) / Math.PI);
    onSteer(-clamped / 1.35);
  };

  const handleWheelEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerId.current !== e.pointerId) return;
    wheelPointerId.current = null;
    setWheelDeg(0);
    onSteer(0);
  };

  return (
    <div ref={rootRef} className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-3 sm:px-6 sm:pb-4">
      {/* Left side: Joystick / Steering Wheel / Arrow Controls */}
      <div className="pointer-events-auto flex items-end gap-2.5">
        {steeringStyle === 'arrows' && !isWalking ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setLeftDown(true);
                onSteer(1);
              }}
              onPointerUp={() => {
                setLeftDown(false);
                onSteer(0);
              }}
              onPointerCancel={() => {
                setLeftDown(false);
                onSteer(0);
              }}
              className="flex items-center justify-center w-16 h-16 rounded-2xl border border-white/25 text-white"
              style={{
                backgroundColor: leftDown ? 'rgba(56, 189, 248, 0.72)' : 'rgba(8, 12, 20, 0.7)',
                touchAction: 'none',
              }}
              aria-label="Steer left"
            >
              <ArrowLeft className="w-7 h-7" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setRightDown(true);
                onSteer(-1);
              }}
              onPointerUp={() => {
                setRightDown(false);
                onSteer(0);
              }}
              onPointerCancel={() => {
                setRightDown(false);
                onSteer(0);
              }}
              className="flex items-center justify-center w-16 h-16 rounded-2xl border border-white/25 text-white"
              style={{
                backgroundColor: rightDown ? 'rgba(56, 189, 248, 0.72)' : 'rgba(8, 12, 20, 0.7)',
                touchAction: 'none',
              }}
              aria-label="Steer right"
            >
              <ArrowRight className="w-7 h-7" />
            </button>
          </div>
        ) : steeringStyle === 'wheel' && !isWalking ? (
          <div
            onPointerDown={handleWheelStart}
            onPointerMove={handleWheelMove}
            onPointerUp={handleWheelEnd}
            onPointerCancel={handleWheelEnd}
            className="relative flex items-center justify-center rounded-full border border-white/25"
            style={{
              width: 124,
              height: 124,
              backgroundColor: 'rgba(8, 12, 20, 0.56)',
              touchAction: 'none',
            }}
            aria-label="Steering wheel"
          >
            <svg
              viewBox="0 0 100 100"
              className="w-28 h-28 pointer-events-none"
              style={{ transform: `rotate(${wheelDeg}deg)` }}
            >
              <circle cx="50" cy="50" r="41" fill="none" stroke="#e2e8f0" strokeWidth="9" />
              <circle cx="50" cy="50" r="41" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="16 242" strokeDashoffset="-57" />
              <line x1="12" y1="50" x2="88" y2="50" stroke="#94a3b8" strokeWidth="7" />
              <line x1="50" y1="50" x2="50" y2="88" stroke="#94a3b8" strokeWidth="7" />
              <circle cx="50" cy="50" r="13" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
            </svg>
          </div>
        ) : (
          <div
            ref={joyBaseRef}
            onPointerDown={handleJoyStart}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
            className="relative flex items-center justify-center rounded-full border border-white/25"
            style={{
              width: 118,
              height: 118,
              backgroundColor: 'rgba(8, 12, 20, 0.62)',
              touchAction: 'none',
            }}
            aria-label="Steering joystick"
          >
            <div className="absolute inset-3 rounded-full border border-white/10 pointer-events-none" />
            <div
              className="rounded-full border border-sky-300/70 pointer-events-none"
              style={{
                width: 48,
                height: 48,
                backgroundColor: 'rgba(56, 189, 248, 0.3)',
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            />
          </div>
        )}
      </div>

      {/* Right side: Simulator Controls or streamlined Walking Controls */}
      {isWalking ? (
        <div className="pointer-events-auto flex items-end gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setRevDown(true);
              onReverse(1);
            }}
            onPointerUp={() => {
              setRevDown(false);
              onReverse(0);
            }}
            onPointerCancel={() => {
              setRevDown(false);
              onReverse(0);
            }}
            className="flex items-center justify-center w-16 h-16 rounded-2xl border border-slate-400/40 text-xs font-display font-semibold text-slate-100"
            style={{
              backgroundColor: revDown ? 'rgba(100, 116, 139, 0.85)' : 'rgba(18, 24, 36, 0.78)',
            }}
          >
            BACK
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDriveDown(true);
              onThrottle(1);
            }}
            onPointerUp={() => {
              setDriveDown(false);
              onThrottle(0);
            }}
            onPointerCancel={() => {
              setDriveDown(false);
              onThrottle(0);
            }}
            className="flex items-center justify-center w-20 h-20 rounded-2xl border border-emerald-400/60 text-xs font-display font-bold tracking-wide text-emerald-50"
            style={{
              backgroundColor: driveDown ? 'rgba(16, 185, 129, 0.88)' : 'rgba(6, 58, 42, 0.82)',
            }}
          >
            WALK
          </button>
        </div>
      ) : (
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {/* Upper utility row */}
        <div className="flex items-center gap-2">
          {onHandbrake && mode === 'drive' && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setHbDown(true);
                onHandbrake(true);
              }}
              onPointerUp={() => {
                setHbDown(false);
                onHandbrake(false);
              }}
              onPointerCancel={() => {
                setHbDown(false);
                onHandbrake(false);
              }}
              className="flex items-center gap-1 px-2.5 min-h-[42px] rounded-xl border border-rose-400/55 text-xs font-display font-bold text-rose-100 whitespace-nowrap"
              style={{
                backgroundColor: hbDown ? 'rgba(225, 29, 72, 0.9)' : 'rgba(54, 12, 24, 0.82)',
              }}
            >
              <span>HB</span>
            </button>
          )}
          {onHorn && (
            <button
              type="button"
              onClick={onHorn}
              className="flex items-center gap-1 px-2.5 min-h-[42px] rounded-xl border border-amber-400/50 text-xs font-display font-semibold text-amber-100 active:scale-95 transition-transform whitespace-nowrap"
              style={{ backgroundColor: 'rgba(62, 34, 6, 0.8)' }}
            >
              <Volume2 className="w-3.5 h-3.5 text-amber-300" />
              <span>HORN</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSwitchCamera}
            className="flex items-center gap-1.5 px-3 min-h-[42px] rounded-xl border border-white/20 text-xs font-display font-semibold text-slate-100 active:scale-95 transition-transform whitespace-nowrap"
            style={{ backgroundColor: 'rgba(10, 16, 26, 0.78)' }}
          >
            <Camera className="w-3.5 h-3.5 text-sky-300" />
            <span>CAM</span>
          </button>

          <button
            type="button"
            onClick={onSwitchMode}
            className="flex items-center gap-1.5 px-3 min-h-[42px] rounded-xl border border-white/20 text-xs font-display font-semibold text-slate-100 active:scale-95 transition-transform whitespace-nowrap"
            style={{ backgroundColor: 'rgba(10, 16, 26, 0.78)' }}
          >
            <Repeat className="w-3.5 h-3.5 text-sky-400" />
            <span>{mode === 'drive' ? 'DRIVE' : mode === 'hover' ? 'HOVER' : 'FLY'}</span>
          </button>

          {mode !== 'drive' && (
            <button
              type="button"
              onClick={onLand}
              className="flex items-center gap-1.5 px-3 min-h-[42px] rounded-xl border border-amber-400/50 text-xs font-display font-semibold text-amber-100 active:scale-95 transition-transform whitespace-nowrap"
              style={{ backgroundColor: 'rgba(146, 86, 6, 0.78)' }}
            >
              <PlaneLanding className="w-3.5 h-3.5" />
              <span>LAND</span>
            </button>
          )}

          {/* BOOST button */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setBoostDown(true);
              onBoost(true);
            }}
            onPointerUp={() => {
              setBoostDown(false);
              onBoost(false);
            }}
            onPointerCancel={() => {
              setBoostDown(false);
              onBoost(false);
            }}
            className="flex items-center gap-1 px-3.5 min-h-[42px] rounded-xl border border-amber-400/60 text-xs font-display font-bold tracking-wider text-amber-100"
            style={{
              backgroundColor: boostDown
                ? 'rgba(217, 119, 6, 0.9)'
                : 'rgba(92, 48, 8, 0.78)',
            }}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>BOOST</span>
          </button>
        </div>

        {/* Main primary pedals & altitude row */}
        <div className="flex items-end gap-2">
          {/* DESCEND button (shown when airborne) */}
          {mode !== 'drive' && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDescendDown(true);
                onAltitude(-1);
              }}
              onPointerUp={() => {
                setDescendDown(false);
                onAltitude(0);
              }}
              onPointerCancel={() => {
                setDescendDown(false);
                onAltitude(0);
              }}
              className="flex flex-col items-center justify-center w-14 h-16 rounded-2xl border border-white/20 text-[10px] font-display font-semibold text-slate-100"
              style={{
                backgroundColor: descendDown
                  ? 'rgba(245, 158, 11, 0.65)'
                  : 'rgba(10, 16, 26, 0.78)',
              }}
            >
              <ArrowDown className="w-4 h-4 mb-0.5" />
              <span>DOWN</span>
            </button>
          )}

          {/* LIFT button (ascends & initiates takeoff smoothly) */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setLiftDown(true);
              onAltitude(1);
            }}
            onPointerUp={() => {
              setLiftDown(false);
              onAltitude(0);
            }}
            onPointerCancel={() => {
              setLiftDown(false);
              onAltitude(0);
            }}
            className="flex flex-col items-center justify-center w-16 h-16 rounded-2xl border border-sky-400/60 text-xs font-display font-bold text-sky-100"
            style={{
              backgroundColor: liftDown
                ? 'rgba(14, 165, 233, 0.85)'
                : 'rgba(8, 52, 82, 0.78)',
            }}
          >
            <ArrowUp className="w-4 h-4 mb-0.5" />
            <span>LIFT</span>
          </button>

          {/* REV button */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setRevDown(true);
              onReverse(1);
            }}
            onPointerUp={() => {
              setRevDown(false);
              onReverse(0);
            }}
            onPointerCancel={() => {
              setRevDown(false);
              onReverse(0);
            }}
            className="flex items-center justify-center w-15 h-16 rounded-2xl border border-slate-400/40 text-xs font-display font-semibold text-slate-100"
            style={{
              backgroundColor: revDown
                ? 'rgba(100, 116, 139, 0.85)'
                : 'rgba(18, 24, 36, 0.78)',
            }}
          >
            REV
          </button>

          {/* BRAKE button */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setBrakeDown(true);
              onBrake(1);
            }}
            onPointerUp={() => {
              setBrakeDown(false);
              onBrake(0);
            }}
            onPointerCancel={() => {
              setBrakeDown(false);
              onBrake(0);
            }}
            className="flex items-center justify-center w-16 h-16 rounded-2xl border border-rose-400/50 text-xs font-display font-bold text-rose-100"
            style={{
              backgroundColor: brakeDown
                ? 'rgba(225, 29, 72, 0.88)'
                : 'rgba(54, 12, 24, 0.78)',
            }}
          >
            BRAKE
          </button>

          {/* DRIVE / THRUST button */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDriveDown(true);
              onThrottle(1);
            }}
            onPointerUp={() => {
              setDriveDown(false);
              onThrottle(0);
            }}
            onPointerCancel={() => {
              setDriveDown(false);
              onThrottle(0);
            }}
            className="flex items-center justify-center w-20 h-20 rounded-2xl border border-emerald-400/60 text-xs font-display font-bold tracking-wide text-emerald-50"
            style={{
              backgroundColor: driveDown
                ? 'rgba(16, 185, 129, 0.88)'
                : 'rgba(6, 58, 42, 0.8)',
            }}
          >
            {mode === 'drive' ? 'DRIVE' : 'FLY'}
          </button>
        </div>
      </div>
      )}
    </div>
  );
}
