import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Camera,
  DoorOpen,
  Flame,
  Hand,
  Map as MapIcon,
  PlaneLanding,
  Power,
  Repeat,
  Volume2,
} from 'lucide-react';
import { SteeringStyle, VehicleMode } from '../game/types';

interface TouchControlsProps {
  mode: VehicleMode;
  isWalking?: boolean;
  steeringStyle?: SteeringStyle;
  engineOn?: boolean;
  canExitEnter?: boolean;
  interactLabel?: string | null;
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
  onToggleEngine?: () => void;
  onExitEnter?: () => void;
  onInteract?: () => void;
  onOpenMap?: () => void;
  onOpenJobs?: () => void;
}

export function TouchControls({
  mode,
  isWalking = false,
  steeringStyle = 'joystick',
  engineOn = true,
  canExitEnter = true,
  interactLabel = null,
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
  onToggleEngine,
  onExitEnter,
  onInteract,
  onOpenMap,
  onOpenJobs,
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
  const [jumpDown, setJumpDown] = useState(false);
  const [sprintDown, setSprintDown] = useState(false);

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
    <div
      ref={rootRef}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-2.5 sm:px-6 sm:pb-4"
    >
      {/* Left side: Glassmorphic Joystick / Steering Wheel / Arrow Pills */}
      <div className="pointer-events-auto flex items-end gap-2 shrink-0">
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
              className="glass-pill flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-white/25 text-white"
              style={{
                backgroundColor: leftDown ? 'rgba(56, 189, 248, 0.58)' : 'rgba(10, 16, 28, 0.44)',
                touchAction: 'none',
              }}
              aria-label="Steer left"
            >
              <ArrowLeft className="w-6 h-6 sm:w-7 sm:h-7" />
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
              className="glass-pill flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-white/25 text-white"
              style={{
                backgroundColor: rightDown ? 'rgba(56, 189, 248, 0.58)' : 'rgba(10, 16, 28, 0.44)',
                touchAction: 'none',
              }}
              aria-label="Steer right"
            >
              <ArrowRight className="w-6 h-6 sm:w-7 sm:h-7" />
            </button>
          </div>
        ) : steeringStyle === 'wheel' && !isWalking ? (
          <div
            onPointerDown={handleWheelStart}
            onPointerMove={handleWheelMove}
            onPointerUp={handleWheelEnd}
            onPointerCancel={handleWheelEnd}
            className="glass-pill relative flex items-center justify-center rounded-full border border-white/25 w-[104px] h-[104px] sm:w-[120px] sm:h-[120px]"
            style={{
              backgroundColor: 'rgba(10, 16, 28, 0.42)',
              touchAction: 'none',
            }}
            aria-label="Steering wheel"
          >
            <svg
              viewBox="0 0 100 100"
              className="w-24 h-24 sm:w-28 sm:h-28 pointer-events-none"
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
            className="glass-pill relative flex items-center justify-center rounded-full border border-white/25 w-[102px] h-[102px] sm:w-[116px] sm:h-[116px]"
            style={{
              backgroundColor: 'rgba(10, 16, 28, 0.44)',
              touchAction: 'none',
            }}
            aria-label="Steering joystick"
          >
            <div className="absolute inset-3 rounded-full border border-white/15 pointer-events-none" />
            <div
              className="rounded-full border border-sky-300/75 pointer-events-none"
              style={{
                width: 44,
                height: 44,
                backgroundColor: 'rgba(56, 189, 248, 0.34)',
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            />
          </div>
        )}
      </div>

      {/* Right side: Semi-transparent glassmorphic pill action & pedal controls */}
      {isWalking ? (
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2">
          <div className="flex flex-wrap justify-end items-center gap-1.5">
            {onOpenMap && (
              <button
                type="button"
                onClick={onOpenMap}
                className="glass-pill flex items-center gap-1 px-3 min-h-[34px] rounded-full border border-white/25 text-[10px] font-display font-semibold text-slate-100 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(10, 18, 30, 0.48)' }}
              >
                <MapIcon className="w-3.5 h-3.5 text-sky-300" />
                <span>MAP</span>
              </button>
            )}
            {onOpenJobs && (
              <button
                type="button"
                onClick={onOpenJobs}
                className="glass-pill flex items-center gap-1 px-3 min-h-[34px] rounded-full border border-teal-300/45 text-[10px] font-display font-semibold text-teal-100 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(8, 42, 44, 0.52)' }}
              >
                <Briefcase className="w-3.5 h-3.5 text-teal-300" />
                <span>JOBS</span>
              </button>
            )}
            {onInteract && interactLabel && (
              <button
                type="button"
                onClick={onInteract}
                className="glass-pill flex items-center gap-1 px-3 min-h-[34px] rounded-full border border-amber-300/60 text-[10px] font-display font-bold text-amber-100 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(120, 62, 6, 0.58)' }}
              >
                <Hand className="w-3.5 h-3.5 text-amber-300" />
                <span>USE</span>
              </button>
            )}
            {onExitEnter && canExitEnter && (
              <button
                type="button"
                onClick={onExitEnter}
                className="glass-pill flex items-center gap-1 px-3 min-h-[34px] rounded-full border border-emerald-300/55 text-[10px] font-display font-bold text-emerald-100 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(6, 62, 44, 0.55)' }}
              >
                <DoorOpen className="w-3.5 h-3.5 text-emerald-300" />
                <span>ENTER</span>
              </button>
            )}
          </div>
          <div className="flex items-end gap-1.5 sm:gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setSprintDown(true);
                onBoost(true);
              }}
              onPointerUp={() => {
                setSprintDown(false);
                onBoost(false);
              }}
              onPointerCancel={() => {
                setSprintDown(false);
                onBoost(false);
              }}
              className="glass-pill flex flex-col items-center justify-center w-12 h-14 sm:w-14 sm:h-16 rounded-full border border-amber-300/55 text-[10px] font-display font-bold text-amber-100"
              style={{
                backgroundColor: sprintDown ? 'rgba(217, 119, 6, 0.78)' : 'rgba(92, 48, 8, 0.48)',
              }}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>RUN</span>
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setJumpDown(true);
                onAltitude(1);
              }}
              onPointerUp={() => {
                setJumpDown(false);
                onAltitude(0);
              }}
              onPointerCancel={() => {
                setJumpDown(false);
                onAltitude(0);
              }}
              className="glass-pill flex flex-col items-center justify-center w-12 h-14 sm:w-14 sm:h-16 rounded-full border border-sky-300/60 text-[10px] font-display font-bold text-sky-100"
              style={{
                backgroundColor: jumpDown ? 'rgba(14, 165, 233, 0.75)' : 'rgba(8, 52, 82, 0.48)',
              }}
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>JUMP</span>
            </button>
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
              className="glass-pill flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-slate-300/35 text-xs font-display font-semibold text-slate-100"
              style={{
                backgroundColor: revDown ? 'rgba(100, 116, 139, 0.72)' : 'rgba(16, 24, 38, 0.48)',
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
              className="glass-pill flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-emerald-300/55 text-xs font-display font-bold tracking-wide text-emerald-50"
              style={{
                backgroundColor: driveDown ? 'rgba(16, 185, 129, 0.74)' : 'rgba(6, 62, 44, 0.52)',
              }}
            >
              WALK
            </button>
          </div>
        </div>
      ) : (
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2">
          {/* Top quick-action glassmorphic pills */}
          <div className="flex flex-wrap justify-end items-center gap-1.5">
            {onOpenMap && (
              <button
                type="button"
                onClick={onOpenMap}
                className="glass-pill flex items-center gap-1 px-2.5 min-h-[32px] rounded-full border border-white/25 text-[10px] font-display font-semibold text-slate-100 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(10, 18, 30, 0.46)' }}
              >
                <MapIcon className="w-3 h-3 text-sky-300" />
                <span>MAP</span>
              </button>
            )}
            {onOpenJobs && (
              <button
                type="button"
                onClick={onOpenJobs}
                className="glass-pill flex items-center gap-1 px-2.5 min-h-[32px] rounded-full border border-teal-300/45 text-[10px] font-display font-semibold text-teal-100 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(8, 42, 44, 0.48)' }}
              >
                <Briefcase className="w-3 h-3 text-teal-300" />
                <span>JOBS</span>
              </button>
            )}
            {onToggleEngine && (
              <button
                type="button"
                onClick={onToggleEngine}
                className={`glass-pill flex items-center gap-1 px-2.5 min-h-[32px] rounded-full border text-[10px] font-display font-bold whitespace-nowrap ${
                  engineOn
                    ? 'border-emerald-300/55 text-emerald-100'
                    : 'border-rose-300/55 text-rose-100'
                }`}
                style={{
                  backgroundColor: engineOn
                    ? 'rgba(6, 62, 44, 0.5)'
                    : 'rgba(72, 16, 24, 0.54)',
                }}
              >
                <Power className="w-3 h-3" />
                <span>{engineOn ? 'ENG ON' : 'ENG OFF'}</span>
              </button>
            )}
            {onInteract && interactLabel && (
              <button
                type="button"
                onClick={onInteract}
                className="glass-pill flex items-center gap-1 px-2.5 min-h-[32px] rounded-full border border-amber-300/60 text-[10px] font-display font-bold text-amber-100 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(120, 62, 6, 0.58)' }}
              >
                <Hand className="w-3 h-3 text-amber-300" />
                <span>USE</span>
              </button>
            )}
            {onExitEnter && (
              <button
                type="button"
                onClick={onExitEnter}
                className="glass-pill flex items-center gap-1 px-2.5 min-h-[32px] rounded-full border border-sky-300/55 text-[10px] font-display font-bold text-sky-100 whitespace-nowrap"
                style={{ backgroundColor: 'rgba(10, 38, 68, 0.5)' }}
              >
                <DoorOpen className="w-3 h-3 text-sky-300" />
                <span>EXIT</span>
              </button>
            )}
          </div>

          {/* Upper utility pill row */}
          <div className="flex flex-wrap justify-end items-center gap-1.5">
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
                className="glass-pill flex items-center gap-1 px-3 min-h-[36px] rounded-full border border-rose-300/55 text-[11px] font-display font-bold text-rose-100 whitespace-nowrap"
                style={{
                  backgroundColor: hbDown ? 'rgba(225, 29, 72, 0.78)' : 'rgba(62, 14, 28, 0.48)',
                }}
              >
                <span>HB</span>
              </button>
            )}
            {onHorn && (
              <button
                type="button"
                onClick={onHorn}
                className="glass-pill flex items-center gap-1 px-3 min-h-[36px] rounded-full border border-amber-300/50 text-[11px] font-display font-semibold text-amber-100 active:scale-95 transition-transform whitespace-nowrap"
                style={{ backgroundColor: 'rgba(66, 38, 8, 0.48)' }}
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                <span>HORN</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSwitchCamera}
              className="glass-pill flex items-center gap-1 px-3 min-h-[36px] rounded-full border border-white/25 text-[11px] font-display font-semibold text-slate-100 active:scale-95 transition-transform whitespace-nowrap"
              style={{ backgroundColor: 'rgba(10, 18, 30, 0.46)' }}
            >
              <Camera className="w-3.5 h-3.5 text-sky-300" />
              <span>CAM</span>
            </button>

            <button
              type="button"
              onClick={onSwitchMode}
              className="glass-pill flex items-center gap-1 px-3 min-h-[36px] rounded-full border border-white/25 text-[11px] font-display font-semibold text-slate-100 active:scale-95 transition-transform whitespace-nowrap"
              style={{ backgroundColor: 'rgba(10, 18, 30, 0.46)' }}
            >
              <Repeat className="w-3.5 h-3.5 text-sky-400" />
              <span>{mode === 'drive' ? 'DRIVE' : mode === 'hover' ? 'HOVER' : 'FLY'}</span>
            </button>

            {mode !== 'drive' && (
              <button
                type="button"
                onClick={onLand}
                className="glass-pill flex items-center gap-1 px-3 min-h-[36px] rounded-full border border-amber-300/55 text-[11px] font-display font-semibold text-amber-100 active:scale-95 transition-transform whitespace-nowrap"
                style={{ backgroundColor: 'rgba(146, 86, 6, 0.48)' }}
              >
                <PlaneLanding className="w-3.5 h-3.5" />
                <span>LAND</span>
              </button>
            )}

            {/* BOOST pill */}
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
              className="glass-pill flex items-center gap-1 px-3.5 min-h-[36px] rounded-full border border-amber-300/60 text-[11px] font-display font-bold tracking-wider text-amber-100"
              style={{
                backgroundColor: boostDown
                  ? 'rgba(217, 119, 6, 0.78)'
                  : 'rgba(92, 48, 8, 0.48)',
              }}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>BOOST</span>
            </button>
          </div>

          {/* Main primary pedals & altitude glassmorphic pills */}
          <div className="flex items-end gap-1.5 sm:gap-2">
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
                className="glass-pill flex flex-col items-center justify-center w-12 h-13 sm:w-14 sm:h-15 rounded-full border border-white/25 text-[10px] font-display font-semibold text-slate-100"
                style={{
                  backgroundColor: descendDown
                    ? 'rgba(245, 158, 11, 0.58)'
                    : 'rgba(10, 18, 30, 0.46)',
                }}
              >
                <ArrowDown className="w-4 h-4" />
                <span>DOWN</span>
              </button>
            )}

            {/* LIFT pill */}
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
              className="glass-pill flex flex-col items-center justify-center w-13 h-13 sm:w-15 sm:h-15 rounded-full border border-sky-300/60 text-[10px] sm:text-xs font-display font-bold text-sky-100"
              style={{
                backgroundColor: liftDown
                  ? 'rgba(14, 165, 233, 0.72)'
                  : 'rgba(8, 52, 82, 0.48)',
              }}
            >
              <ArrowUp className="w-4 h-4" />
              <span>LIFT</span>
            </button>

            {/* REV pill */}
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
              className="glass-pill flex items-center justify-center w-12 h-13 sm:w-15 sm:h-15 rounded-full border border-slate-300/35 text-[11px] sm:text-xs font-display font-semibold text-slate-100"
              style={{
                backgroundColor: revDown
                  ? 'rgba(100, 116, 139, 0.72)'
                  : 'rgba(18, 24, 36, 0.46)',
              }}
            >
              REV
            </button>

            {/* BRAKE pill */}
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
              className="glass-pill flex items-center justify-center w-14 h-13 sm:w-16 sm:h-15 rounded-full border border-rose-300/50 text-[11px] sm:text-xs font-display font-bold text-rose-100"
              style={{
                backgroundColor: brakeDown
                  ? 'rgba(225, 29, 72, 0.74)'
                  : 'rgba(60, 14, 26, 0.48)',
              }}
            >
              BRAKE
            </button>

            {/* DRIVE / FLY primary pill */}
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
              className="glass-pill flex items-center justify-center w-16 h-16 sm:w-19 sm:h-19 rounded-full border border-emerald-300/60 text-xs font-display font-bold tracking-wide text-emerald-50"
              style={{
                backgroundColor: driveDown
                  ? 'rgba(16, 185, 129, 0.76)'
                  : 'rgba(6, 62, 44, 0.5)',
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
