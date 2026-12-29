import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  Building2,
  Camera,
  Car,
  Cloud,
  CloudRain,
  DoorOpen,
  Footprints,
  Fuel,
  Hand,
  Heart,
  Maximize2,
  Megaphone,
  MessageCircle,
  Minimize2,
  Palette,
  Pause,
  PlaneLanding,
  PlaneTakeoff,
  Play,
  Power,
  Radio,
  Repeat,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sun,
  Tv,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { FuelBunkModal } from './components/FuelBunkModal';
import { GaragePanel } from './components/GaragePanel';
import { JobsModal } from './components/JobsModal';
import { MiniMap } from './components/MiniMap';
import { PauseModal } from './components/PauseModal';
import {
  loadSavedPlayerProfile,
  PlayerIdentityModal,
  PlayerIdentityProfile,
} from './components/PlayerIdentityModal';
import { PromoReelPlayer } from './components/PromoReelPlayer';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SmartphoneModal } from './components/SmartphoneModal';
import { SpeedCluster } from './components/SpeedCluster';
import { TouchControls } from './components/TouchControls';
import { SkylineEngine } from './game/engine';
import { formatInr } from './game/lifeSimData';
import { AMPERE_LOGO_URL } from './game/promoReel';
import { EventThemeId, HudSnapshot, MapMarker } from './game/types';

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<SkylineEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [markers, setMarkers] = useState<MapMarker[]>([]);
  const [showPhone, setShowPhone] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mapZoomMode, setMapZoomMode] = useState<'street' | 'district'>('district');
  const [playerProfile, setPlayerProfile] = useState<PlayerIdentityProfile | null>(() =>
    loadSavedPlayerProfile()
  );
  const [showIdentityModal, setShowIdentityModal] = useState<boolean>(
    () => !loadSavedPlayerProfile()
  );

  const toggleMapZoom = () => setMapZoomMode((m) => (m === 'district' ? 'street' : 'district'));

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        const ori = (screen as unknown as { orientation?: { lock?: (m: string) => Promise<void> } }).orientation;
        ori?.lock?.('landscape').catch(() => {});
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen optional on unsupported browsers
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyU' || e.code === 'Tab') {
        e.preventDefault();
        setShowPhone((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new SkylineEngine(
      host,
      (snap) => setHud(snap),
      (nextMarkers) => setMarkers(nextMarkers)
    );
    engine.setMapToggleHandler(() =>
      setMapZoomMode((m) => (m === 'district' ? 'street' : 'district'))
    );
    const savedProfile = loadSavedPlayerProfile();
    if (savedProfile) {
      engine.setPlayerIdentity(savedProfile);
    }
    engineRef.current = engine;

    return () => {
      engine.setMapToggleHandler(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartPlay = () => {
    try {
      const ori = (screen as unknown as { orientation?: { lock?: (m: string) => Promise<void> } }).orientation;
      ori?.lock?.('landscape').catch(() => {});
    } catch {
      // Orientation lock optional on desktop browsers
    }
    engineRef.current?.startPlay();
  };

  const phase = hud?.phase ?? 'loading';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070a10] text-slate-100">
      {/* Isolated WebGL canvas host */}
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {/* Strict Portrait Rotation Gate for mobile/narrow vertical screens */}
      <div
        className="portrait-lock-overlay fixed inset-0 z-[60] flex-col items-center justify-center p-6 text-center"
        style={{ backgroundColor: '#070a10' }}
      >
        <div className="w-16 h-16 rounded-2xl border border-amber-400/50 flex items-center justify-center mb-4 bg-amber-500/10">
          <RotateCw className="w-8 h-8 text-amber-300" />
        </div>
        <h2 className="font-display text-2xl font-bold text-white tracking-wider">
          Rotate to Landscape
        </h2>
        <p className="text-sm text-slate-300 max-w-xs mt-2 leading-relaxed">
          AMPERE Indian Open World is designed for horizontal 16:9 landscape gameplay with steering on the left and drive, lift &amp; boost on the right.
        </p>
      </div>

      {/* Subtle damage vignette flash */}
      {hud && hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            background: `radial-gradient(circle, rgba(220,38,38,0) 58%, rgba(220,38,38,${
              hud.damageFlash * 0.42
            }) 100%)`,
          }}
        />
      )}

      {/* 1. Cinematic Loading Screen */}
      {phase === 'loading' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070a10] px-6">
          <img
            src={AMPERE_LOGO_URL}
            alt="AMPERE"
            referrerPolicy="no-referrer"
            className="w-[180px] sm:w-[224px] aspect-square object-contain rounded-2xl mb-3 drop-shadow-[0_0_28px_rgba(6,182,212,0.3)]"
          />
          <p className="text-xs tracking-[0.28em] uppercase text-amber-300/85 mb-6">
            Indian Open World
          </p>

          <div className="w-64 h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-all duration-200"
              style={{ width: `${hud?.loadingProgress ?? 8}%` }}
            />
          </div>
          <p className="text-xs text-slate-400 mt-3 tabular-nums">
            {hud?.loadingLabel ?? 'Initializing engine'} · {hud?.loadingProgress ?? 8}%
          </p>
        </div>
      )}

      {/* 2. Title Screen */}
      {phase === 'title' && hud && (
        <div className="landscape-hud-root pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-9">
          <div
            className="pointer-events-none fixed inset-0 -z-10"
            style={{
              background:
                'linear-gradient(180deg, rgba(6,10,18,0.62) 0%, rgba(6,10,18,0.1) 42%, rgba(6,10,18,0.72) 100%)',
            }}
          />

          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src={AMPERE_LOGO_URL}
                alt="AMPERE Official Logo"
                referrerPolicy="no-referrer"
                className="w-[104px] sm:w-[152px] aspect-square object-contain rounded-2xl border border-cyan-400/25 bg-[#070a10]/85 p-1.5 shadow-[0_0_24px_rgba(6,182,212,0.22)] shrink-0"
              />
              <div>
                <div className="font-display text-2xl sm:text-3xl font-bold tracking-[0.16em] text-white">
                  AMPERE
                </div>
                <div className="text-xs sm:text-sm tracking-[0.22em] uppercase text-cyan-200/90 mt-1">
                  Indian Living Open World
                </div>
              </div>
            </div>

            <div className="text-right text-xs text-slate-200/85 flex flex-col items-end gap-1.5 tabular-nums shrink-0">
              <div className="hidden sm:block">{hud.activeVehicle.name} · 16:9 Landscape</div>
              <div className="text-slate-300 hidden sm:block">
                {Math.round(hud.fuelL)}L Fuel · {formatInr(hud.credits)}
              </div>
              <button
                type="button"
                onClick={() => setShowIdentityModal(true)}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-full border border-cyan-400/40 bg-[#081220]/80 hover:bg-cyan-500/20 text-[11px] text-cyan-100 cursor-pointer transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>{playerProfile?.name ?? 'Set Driver'}</span>
                <span className="font-mono text-amber-300 font-bold">
                  {playerProfile?.numberPlate ?? 'TN 45 BK 2026'}
                </span>
                {hud.onlinePlayersCount > 0 && (
                  <span className="text-emerald-300">· {hud.onlinePlayersCount} Online</span>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col items-start gap-3">
              <div className="pointer-events-auto flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleStartPlay}
                  className="flex items-center gap-2.5 px-8 py-3.5 rounded-xl bg-amber-400 text-slate-950 font-display text-base font-bold tracking-widest hover:bg-amber-300 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>PLAY</span>
                </button>

                <button
                  type="button"
                  onClick={() => engineRef.current?.openGarage()}
                  className="flex items-center gap-2 px-5 py-3.5 rounded-xl border border-white/25 text-white font-medium text-sm hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                  style={{ backgroundColor: 'rgba(10, 15, 25, 0.72)' }}
                >
                  <Wrench className="w-4 h-4 text-sky-300" />
                  <span>Garage</span>
                </button>

                <PWAInstallButton variant="title" />
              </div>

              <p className="text-xs text-slate-300/85 tracking-wide">
                WASD Drive/Walk · H Horn · V Enter/Exit · B Bell · Space Lift · Shift Boost · E Interact · C Cam · U Phone
              </p>
            </div>

            <PromoReelPlayer />
          </div>
        </div>
      )}

      {/* 3. Active In-Game HUD */}
      {phase === 'playing' && hud && (
        <div className="landscape-hud-root">
          <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-5">
            {/* Top perimeter strip */}
            <div className="hud-top-strip flex items-start justify-between gap-2 sm:gap-3">
              <div className="flex items-start gap-2 sm:gap-3 shrink-0">
                <div className="flex flex-col items-center gap-1">
                  <MiniMap
                    playerX={hud.playerX}
                    playerZ={hud.playerZ}
                    headingRad={hud.headingRad}
                    markers={markers}
                    checkpointX={hud.nextCheckpointX}
                    checkpointZ={hud.nextCheckpointZ}
                    waypointX={hud.activeWaypoint?.x ?? null}
                    waypointZ={hud.activeWaypoint?.z ?? null}
                    blockedZones={hud.blockedZones}
                    protestAlert={hud.protestAlert}
                    onDropWaypoint={(x, z) => engineRef.current?.dropCustomWaypoint(x, z)}
                    onClearWaypoint={() => engineRef.current?.clearGpsWaypoint()}
                    size={hud.showTouchControls ? 88 : 124}
                    zoomMode={mapZoomMode}
                    onToggleZoom={toggleMapZoom}
                  />
                  <div
                    className="px-2 py-0.5 rounded-full border border-white/15 text-[9px] sm:text-[10px] font-medium text-slate-200 whitespace-nowrap max-w-[140px] sm:max-w-none truncate"
                    style={{ backgroundColor: 'rgba(8, 12, 20, 0.72)' }}
                  >
                    {hud.districtName} · {hud.police.speedLimitKmh} km/h
                  </div>
                  <div
                    className="flex flex-col gap-1 w-full px-2 py-1 rounded-xl border border-white/15 text-[9px] sm:text-[10px] tabular-nums"
                    style={{ backgroundColor: 'rgba(8, 12, 20, 0.74)' }}
                  >
                    <div className="flex items-center justify-between gap-1 font-semibold text-amber-300">
                      <span>{formatInr(hud.credits)}</span>
                      <span className="text-slate-400">
                        Yr {hud.yearCount} · {Math.floor(hud.timeOfDay).toString().padStart(2, '0')}:
                        {Math.floor((hud.timeOfDay % 1) * 60).toString().padStart(2, '0')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[9px]">
                      <span className={hud.reputation >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                        Rep {hud.reputation >= 0 ? `+${hud.reputation}` : hud.reputation}
                      </span>
                      {hud.malaiWorn && (
                        <span className="text-amber-200 font-semibold">Mala Worn</span>
                      )}
                      {hud.flatTire && (
                        <span className="text-rose-300 font-semibold">Flat Tire!</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] text-orange-300 w-3.5">F</span>
                      <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-orange-400" style={{ width: `${hud.hunger}%` }} />
                      </div>
                      <span className="text-[9px] text-emerald-300 w-3.5">S</span>
                      <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-emerald-400" style={{ width: `${hud.stamina}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
                {hud.showTouchControls && (
                  <SpeedCluster
                    speedKmh={hud.speedKmh}
                    altitudeM={hud.altitudeM}
                    fuelL={hud.fuelL}
                    fuelCapacityL={hud.fuelCapacityL}
                    fuelPct={hud.fuelPct}
                    lowFuelWarning={hud.lowFuelWarning}
                    isRefueling={hud.isRefueling}
                    integrity={hud.integrity}
                    mode={hud.mode}
                    boostActive={hud.boostActive}
                    engineOn={hud.engineOn}
                    vehicleName={hud.activeVehicle.name}
                    fuelType={hud.activeVehicle.fuelType}
                    fuelEmpty={hud.fuelEmpty}
                    compact
                  />
                )}
              </div>

              {/* Top-center: Mission status, Low Fuel Warning, Banners (drops neatly to full row in portrait) */}
              <div className="hud-center-banners flex flex-col items-center gap-1.5 text-center max-w-sm">
                {hud.police.wanted && (
                  <div
                    className={`flex flex-col items-center gap-0.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold ${
                      hud.police.singamActive
                        ? 'border-red-400/80 text-red-100'
                        : 'border-blue-400/60 text-blue-100'
                    }`}
                    style={{
                      backgroundColor: hud.police.singamActive
                        ? 'rgba(82, 12, 18, 0.94)'
                        : 'rgba(15, 28, 72, 0.92)',
                    }}
                  >
                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                      <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                      {hud.police.singamActive && (
                        <span className="px-1.5 py-0.5 rounded bg-red-500/35 text-[9px] tracking-wider uppercase font-bold text-amber-200">
                          SINGAM
                        </span>
                      )}
                      <span className="text-amber-300 tracking-wider">
                        {'★'.repeat(Math.min(5, Math.max(1, hud.police.wantedLevel)))}
                        <span className="text-white/25">
                          {'★'.repeat(Math.max(0, 5 - Math.min(5, Math.max(1, hud.police.wantedLevel))))}
                        </span>
                      </span>
                      <span>
                        {hud.police.reason} · {formatInr(hud.police.fineAmount)}
                      </span>
                    </div>
                    {hud.police.radioMessage && (
                      <div className="text-[10px] font-normal text-blue-200/90 max-w-xs truncate">
                        {hud.police.radioMessage}
                      </div>
                    )}
                    {(hud.police.arrestProgress ?? 0) > 2 && (
                      <div className="w-full mt-1">
                        <div className="flex justify-between text-[9px] text-rose-200 mb-0.5">
                          <span>ARRESTING...</span>
                          <span>{Math.round(hud.police.arrestProgress ?? 0)}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                          <div
                            className="h-full bg-red-500"
                            style={{ width: `${Math.min(100, hud.police.arrestProgress ?? 0)}%` }}
                          />
                        </div>
                      </div>
                    )}
                    {hud.policeChopperActive && (
                      <div className="mt-0.5 px-2 py-0.5 rounded bg-red-600/45 border border-red-300/60 text-[10px] font-bold tracking-wider text-amber-200 animate-pulse">
                        5★ SINGAM HELICOPTER IN PURSUIT
                      </div>
                    )}
                  </div>
                )}

                {hud.protestAlert && (
                  <div
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-orange-400/75 text-[11px] font-semibold text-orange-100 whitespace-nowrap shadow-lg"
                    style={{ backgroundColor: 'rgba(66, 28, 6, 0.92)' }}
                  >
                    <Megaphone className="w-3.5 h-3.5 text-orange-300 shrink-0" />
                    <span>Public Protest · {hud.protestAlert.locationName} — Traffic Blocked</span>
                  </div>
                )}

                {hud.vipEventAlert && (
                  <div
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-amber-400/65 text-[11px] font-semibold text-amber-100 whitespace-nowrap shadow-lg"
                    style={{ backgroundColor: 'rgba(42, 22, 12, 0.9)' }}
                  >
                    <Radio className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>{hud.vipEventAlert.label}</span>
                  </div>
                )}

                {hud.activeJob && (
                  <div
                    className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-xl border border-teal-400/55 text-[11px] font-medium text-teal-100 whitespace-nowrap"
                    style={{ backgroundColor: 'rgba(8, 36, 36, 0.9)' }}
                  >
                    <Briefcase className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                    <span>
                      {hud.activeJob.stage === 'pickup' ? 'Pickup' : 'Drop'}:{' '}
                      {hud.activeJob.stage === 'pickup'
                        ? hud.activeJob.job.pickupName
                        : hud.activeJob.job.dropoffName}{' '}
                      · {hud.activeJob.distanceM}m · {Math.ceil(hud.activeJob.timeLeftSec)}s
                    </span>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.cancelJob()}
                      className="text-slate-300 hover:text-white cursor-pointer"
                      aria-label="Cancel job"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {hud.activeCompanionName && (
                  <div
                    className="flex items-center gap-1.5 px-3 py-0.5 rounded-xl border border-rose-400/45 text-[10px] font-medium text-rose-100 whitespace-nowrap"
                    style={{ backgroundColor: 'rgba(42, 12, 24, 0.86)' }}
                  >
                    <Heart className="w-3 h-3 text-rose-300" />
                    <span>
                      {hud.activeCompanionName} · {hud.activeCompanionTier ?? 'Friend'}
                    </span>
                  </div>
                )}

                {hud.reactionToast && (
                  <div
                    className="px-3.5 py-1.5 rounded-xl border border-amber-400/50 text-[11px] text-amber-50 max-w-sm"
                    style={{ backgroundColor: 'rgba(20, 14, 6, 0.92)' }}
                  >
                    <span className="font-semibold text-amber-300">{hud.reactionToast.speaker}: </span>
                    <span>
                      {hud.language === 'ta' ? hud.reactionToast.textTa : hud.reactionToast.textEn}
                    </span>
                  </div>
                )}

                {hud.activeWaypoint && (
                  <div
                    className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-xl border border-amber-400/50 text-[11px] font-medium text-amber-100 whitespace-nowrap"
                    style={{ backgroundColor: 'rgba(38, 24, 6, 0.88)' }}
                  >
                    <span>
                      GPS · {hud.activeWaypoint.label}
                      {hud.waypointDistM !== null ? ` (${hud.waypointDistM}m)` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.clearGpsWaypoint()}
                      className="text-slate-300 hover:text-white cursor-pointer"
                      aria-label="Clear GPS route"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {hud.activeMeetup && hud.activeMeetup.phase !== 'done' && (
                  <div
                    className="px-3 py-1 rounded-xl border border-emerald-400/50 text-[11px] font-medium text-emerald-100 whitespace-nowrap"
                    style={{ backgroundColor: 'rgba(8, 38, 28, 0.88)' }}
                  >
                    Outing · {hud.activeMeetup.message}
                  </div>
                )}

                {hud.lowFuelWarning && !hud.isRefueling && (
                  <div
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-rose-500/60 text-xs font-semibold text-rose-100 whitespace-nowrap"
                    style={{ backgroundColor: 'rgba(69, 10, 18, 0.88)' }}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                    <span>
                      {hud.fuelEmpty ? 'FUEL EMPTY' : `LOW FUEL · ${hud.fuelPct}%`}
                    </span>
                    {hud.nearestFuelDist !== null && (
                      <span className="font-display tabular-nums text-amber-300 ml-1">
                        · Station {hud.nearestFuelDist}m
                      </span>
                    )}
                  </div>
                )}

                {hud.fullTankNotice && (
                  <div
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-emerald-400/60 text-xs font-semibold text-emerald-100 whitespace-nowrap"
                    style={{ backgroundColor: 'rgba(6, 52, 36, 0.9)' }}
                  >
                    <Fuel className="w-3.5 h-3.5 text-emerald-300" />
                    <span>TANK FULL · 600 / 600 L</span>
                  </div>
                )}

                {hud.checkpointTotal > 0 && (
                  <div
                    className="px-3.5 py-1.5 rounded-xl border border-white/15 text-xs text-slate-100 whitespace-nowrap"
                    style={{ backgroundColor: 'rgba(8, 12, 20, 0.78)' }}
                  >
                    <span className="font-semibold text-sky-300">{hud.missionName}</span>
                    <span className="mx-1.5 text-slate-500">·</span>
                    <span className="tabular-nums">
                      {hud.checkpointIndex + 1}/{hud.checkpointTotal}
                    </span>
                    {hud.nextCheckpointDist !== null && (
                      <>
                        <span className="mx-1.5 text-slate-500">·</span>
                        <span className="font-display tabular-nums text-amber-300">
                          {hud.nextCheckpointDist}m
                        </span>
                      </>
                    )}
                  </div>
                )}

                {hud.isOnPad && (
                  <div
                    className="px-3 py-1 rounded-lg border border-emerald-400/40 text-[11px] font-medium text-emerald-200 whitespace-nowrap"
                    style={{ backgroundColor: 'rgba(6, 46, 34, 0.78)' }}
                  >
                    {hud.padName} · Hull Repair Active
                  </div>
                )}

                {hud.missionBanner && (
                  <div
                    className="px-3.5 py-1.5 rounded-xl border border-sky-400/35 text-xs font-medium text-white whitespace-nowrap"
                    style={{ backgroundColor: 'rgba(8, 18, 32, 0.86)' }}
                  >
                    {hud.missionBanner}
                  </div>
                )}
              </div>

              {/* Top-right: Utility icon actions */}
              <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1 sm:gap-1.5 max-w-[44vw] sm:max-w-none shrink-0">
                <button
                  type="button"
                  title="Driver Plate & Live Players"
                  onClick={() => setShowIdentityModal(true)}
                  className="glass-pill hidden sm:flex items-center gap-1.5 h-8 sm:h-9 px-2.5 rounded-full border border-emerald-400/45 text-[10px] font-semibold text-emerald-100 hover:bg-emerald-500/20 transition-colors whitespace-nowrap cursor-pointer"
                  style={{ backgroundColor: 'rgba(8, 22, 20, 0.66)' }}
                  aria-label="Edit Driver Plate and View Online Count"
                >
                  <Users className="w-3.5 h-3.5 text-emerald-300" />
                  <span>{hud.onlinePlayersCount} Online</span>
                  <span className="font-mono text-amber-300 font-bold">
                    {playerProfile?.numberPlate ?? hud.playerProfile?.numberPlate ?? 'TN 45 BK 2026'}
                  </span>
                </button>
                <button
                  type="button"
                  title="AMPERE Smartphone (U / Tab)"
                  onClick={() => setShowPhone((v) => !v)}
                  className="glass-pill relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-amber-400/55 text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer"
                  style={{ backgroundColor: 'rgba(18, 16, 10, 0.56)' }}
                  aria-label="Open Smartphone"
                >
                  <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  {hud.unreadMessages > 0 && (
                    <span className="absolute -top-1 -right-1 px-1 rounded-full bg-rose-500 text-[9px] font-bold text-white tabular-nums">
                      {hud.unreadMessages}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  title="Switch Camera (C)"
                  onClick={() => engineRef.current?.toggleCamera()}
                  className="glass-pill flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-white/20 text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
                  style={{ backgroundColor: 'rgba(8, 12, 20, 0.54)' }}
                  aria-label="Switch Camera"
                >
                  <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <button
                  type="button"
                  title="Cycle Weather"
                  onClick={() => engineRef.current?.cycleWeather()}
                  className="glass-pill flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-white/20 text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
                  style={{ backgroundColor: 'rgba(8, 12, 20, 0.54)' }}
                  aria-label="Cycle Weather"
                >
                  {hud.weather === 'clear' ? (
                    <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
                  ) : hud.weather === 'cloudy' ? (
                    <Cloud className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-300" />
                  ) : (
                    <CloudRain className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300" />
                  )}
                </button>
                <button
                  type="button"
                  title="Mute Audio (M)"
                  onClick={() => engineRef.current?.toggleMute()}
                  className="glass-pill flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-white/20 text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
                  style={{ backgroundColor: 'rgba(8, 12, 20, 0.54)' }}
                  aria-label="Toggle Mute"
                >
                  {hud.muted ? (
                    <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  )}
                </button>
                <button
                  type="button"
                  title="Garage / Switch Cars (G)"
                  onClick={() => engineRef.current?.openGarage()}
                  className="glass-pill flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full border border-cyan-400/55 text-cyan-100 hover:bg-cyan-500/20 text-[10px] sm:text-xs font-semibold tracking-wider transition-colors whitespace-nowrap cursor-pointer"
                  style={{ backgroundColor: 'rgba(8, 18, 28, 0.68)' }}
                  aria-label="Garage / Cars"
                >
                  <Wrench className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-300" />
                  <span>GARAGE / CARS</span>
                </button>
                <button
                  type="button"
                  title="Toggle Fullscreen"
                  onClick={toggleFullscreen}
                  className="glass-pill flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-white/20 text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
                  style={{ backgroundColor: 'rgba(8, 12, 20, 0.54)' }}
                  aria-label="Toggle Fullscreen"
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                </button>
                <PWAInstallButton variant="hud" />
                <button
                  type="button"
                  title="Pause (Esc)"
                  onClick={() => engineRef.current?.setPhase('paused')}
                  className="glass-pill flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-white/20 text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
                  style={{ backgroundColor: 'rgba(8, 12, 20, 0.54)' }}
                  aria-label="Pause"
                >
                  <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            </div>

            {/* Sabarimala Pilgrimage Route Progress, Devotional Visit Mode & Contextual Facilities */}
            {hud.pilgrimageStage && (
              <div
                className="pointer-events-auto mx-auto mt-1 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-amber-400/50 px-3 py-1.5 text-xs text-amber-100 shadow-lg"
                style={{ backgroundColor: 'rgba(15, 36, 22, 0.92)' }}
              >
                <span className="font-semibold text-amber-300">Sabarimala Yatra:</span>
                <span>{hud.pilgrimageStage}</span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleDevotionalMode()}
                  className={`ml-1 rounded-lg px-2 py-0.5 text-[10px] font-bold border cursor-pointer transition-colors ${
                    hud.devotionalMode
                      ? 'border-amber-300 bg-amber-400 text-slate-950'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  }`}
                >
                  {hud.devotionalMode ? 'Devotional Mode: ON' : 'Devotional Visit Mode'}
                </button>
                {hud.nearPilgrimFacility &&
                  (hud.nearPilgrimFacility.kind === 'water' ||
                    hud.nearPilgrimFacility.kind === 'annadanam' ||
                    hud.nearPilgrimFacility.kind === 'prasadam') && (
                    <button
                      type="button"
                      onClick={() =>
                        engineRef.current?.usePilgrimageFacility(
                          hud.nearPilgrimFacility!.kind as 'water' | 'annadanam' | 'prasadam'
                        )
                      }
                      className="rounded-lg px-2.5 py-0.5 text-[10px] font-bold border border-emerald-400/60 bg-emerald-500/25 text-emerald-100 hover:bg-emerald-500/40 cursor-pointer transition-colors"
                    >
                      {hud.nearPilgrimFacility.label}
                    </button>
                  )}
                {hud.nearPilgrimFacility?.kind === 'bus_city' && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.rideKsrtcBus('city')}
                    className="rounded-lg px-2.5 py-0.5 text-[10px] font-bold border border-rose-400/60 bg-rose-500/25 text-rose-100 hover:bg-rose-500/40 cursor-pointer transition-colors"
                  >
                    {hud.nearPilgrimFacility.label}
                  </button>
                )}
              </div>
            )}

            {/* Center-Bottom interactive Business Interior Drawer */}
            {hud.openBusiness && (
              <div
                className="pointer-events-auto mx-auto mb-24 w-[min(420px,92vw)] rounded-2xl border border-sky-400/45 p-4 text-left"
                style={{ backgroundColor: 'rgba(10, 16, 28, 0.95)' }}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                      <Building2 className="w-4 h-4 text-sky-400" />
                      <span>{hud.openBusiness.name}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {hud.openBusiness.subtitle} · {hud.openBusiness.district}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.closeBusinessPanel()}
                    className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                    aria-label="Close building"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-300 border-b border-white/10 pb-2 mb-2.5">
                  {hud.openBusiness.interiorTheme}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {hud.openBusiness.actions.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => engineRef.current?.performBusinessAction(act.id)}
                      className="flex flex-col items-start p-2.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-sky-500/20 hover:border-sky-400/50 transition-colors cursor-pointer text-left"
                    >
                      <span className="text-xs font-semibold text-white">{act.label}</span>
                      <span className="text-[10px] text-amber-300 mt-0.5 tabular-nums">
                        {act.cost > 0 ? `${formatInr(act.cost)} · ` : 'Free · '}
                        {act.effectLabel}
                      </span>
                    </button>
                  ))}
                </div>
                {hud.businessFeedback && (
                  <p className="mt-2.5 text-xs font-medium text-emerald-300">{hud.businessFeedback}</p>
                )}
              </div>
            )}

            {/* Center-Bottom interactive Bilingual Tamil & English NPC Dialogue Panel */}
            {hud.activeNpc && !hud.openBusiness && (
              <div
                className="pointer-events-auto mx-auto mb-16 sm:mb-20 w-[min(440px,92vw)] max-h-[42vh] overflow-y-auto rounded-2xl border border-amber-400/45 p-3.5 text-left"
                style={{ backgroundColor: 'rgba(12, 16, 26, 0.96)' }}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-white">
                      <MessageCircle className="w-4 h-4 text-amber-400" />
                      <span>{hud.activeNpc.profile.name}</span>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-amber-500/20 text-amber-200">
                        {hud.activeNpc.relationLabel}
                      </span>
                      {hud.activeNpc.contactSaved && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-sky-500/20 text-sky-200">
                          Saved
                        </span>
                      )}
                      {hud.activeNpc.memoryNote && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
                          {hud.activeNpc.memoryNote}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {hud.activeNpc.profile.roleLabel} · {hud.activeNpc.scheduleLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.replayNpcSpeech()}
                      className="p-1 rounded-lg hover:bg-white/10 text-amber-300 cursor-pointer"
                      title="Replay Voice"
                      aria-label="Replay Voice"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.setVoiceEnabled(!hud.voiceEnabled)}
                      className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                      title={hud.voiceEnabled ? 'Mute Voice' : 'Enable Voice'}
                      aria-label="Toggle Voice"
                    >
                      {hud.voiceEnabled ? (
                        <Volume2 className="w-3.5 h-3.5 opacity-70" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.closeNpcDialog()}
                      className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                      aria-label="Close dialogue"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {hud.activeNpc.malayalamLine && (
                  <p className="text-xs font-medium text-emerald-200/95 mb-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-400/20">
                    ML: {hud.activeNpc.malayalamLine}
                  </p>
                )}
                {hud.activeNpc.tamilLine && (
                  <p className="text-xs font-medium text-amber-200/95 mb-1 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-400/20">
                    TA: {hud.activeNpc.tamilLine}
                  </p>
                )}
                {(hud.activeNpc.speechStatus || (!hud.tamilVoiceAvailable && hud.language === 'ta')) && (
                  <p className="text-[10px] text-sky-200/85 mb-1.5">
                    {!hud.tamilVoiceAvailable && hud.language === 'ta'
                      ? 'Audio unavailable — Tamil text mode'
                      : hud.activeNpc.speechStatus}
                  </p>
                )}
                <p className="text-xs text-slate-200 leading-relaxed mb-2">
                  {hud.activeNpc.lastReply ?? `"${hud.activeNpc.profile.greeting}"`}
                </p>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] text-slate-400">Friendship</span>
                  <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 rounded-full"
                      style={{ width: `${hud.activeNpc.friendship}%` }}
                    />
                  </div>
                  <span className="text-[10px] tabular-nums text-emerald-300">{hud.activeNpc.friendship}%</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {hud.activeNpc.choices.map((ch) => {
                    const toneCls =
                      ch.tone === 'bargain'
                        ? 'border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-100'
                        : ch.tone === 'buy'
                        ? 'border-emerald-400/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-100'
                        : ch.tone === 'temple'
                        ? 'border-orange-400/50 bg-orange-500/15 hover:bg-orange-500/25 text-orange-100'
                        : ch.tone === 'support'
                        ? 'border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-100'
                        : ch.tone === 'info'
                        ? 'border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-100'
                        : 'border-white/15 bg-white/5 hover:bg-white/10 text-white';
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => engineRef.current?.performNpcChoice(ch.id)}
                        className={`flex flex-col items-start px-2.5 py-1.5 rounded-lg border text-left cursor-pointer transition-colors ${toneCls}`}
                      >
                        <span className="text-xs font-semibold leading-tight">{ch.label}</span>
                        {ch.sublabel && (
                          <span className="text-[10px] opacity-80 leading-tight mt-0.5">{ch.sublabel}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Center-Bottom Petrol Bunk Station Dispenser Prompt */}
            {hud.nearStationId && (hud.isWalking || hud.speedKmh <= 12) && !hud.openBusiness && !hud.activeNpc && !hud.fuelPanelOpen && (
              <div className={`pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-2xl border border-amber-400/60 ${hud.showTouchControls ? 'hud-touch-safe-margin mb-36 sm:mb-28' : 'mb-4'}`}
                style={{ backgroundColor: 'rgba(12, 18, 28, 0.94)' }}
              >
                <Fuel className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="text-left">
                  <div className="text-xs font-semibold text-white whitespace-nowrap flex items-center gap-1.5">
                    <span>
                      {hud.nearStationName} · {hud.activeVehicle.fuelType.toUpperCase()} ₹
                      {(hud.activeVehicle.fuelType === 'diesel' ? hud.dieselPricePerL : hud.petrolPricePerL).toFixed(2)}/L
                    </span>
                    <span
                      className={`text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded ${
                        hud.petrolModelStatus === 'loaded'
                          ? 'bg-emerald-500/25 text-emerald-200'
                          : 'bg-sky-500/20 text-sky-200'
                      }`}
                    >
                      {hud.petrolModelStatus === 'loaded' ? '3D GLB' : hud.petrolModelStatus === 'error' ? 'STD' : '...'}
                    </span>
                  </div>
                  {hud.nearAttendant && (
                    <div className="text-[10px] text-amber-200/85 max-w-[280px] truncate mt-0.5">
                      {hud.nearAttendant.name}: &ldquo;{hud.nearAttendant.lineTa}&rdquo;
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-1">
                    <div className="w-28 h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${hud.fuelPct}%`,
                          backgroundColor: hud.fuelPct < 20 ? '#ef4444' : '#f59e0b',
                        }}
                      />
                    </div>
                    <span className="font-display text-[11px] font-semibold text-amber-300 tabular-nums whitespace-nowrap">
                      {hud.fuelL.toFixed(1)}/{hud.fuelCapacityL}L ({hud.fuelPct}%)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {hud.engineOn ? (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleEngine()}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500 text-white font-display text-xs font-bold tracking-wider hover:bg-rose-400 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>STOP ENGINE (F)</span>
                    </button>
                  ) : (
                    <>
                      {!hud.isWalking && (
                        <button
                          type="button"
                          onClick={() => engineRef.current?.exitVehicle()}
                          className="flex items-center gap-1 px-3 py-2 rounded-xl border border-sky-400/50 bg-sky-500/20 text-[11px] font-semibold text-sky-100 whitespace-nowrap cursor-pointer"
                        >
                          <DoorOpen className="w-3.5 h-3.5" />
                          <span>Exit Car (E)</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => engineRef.current?.openFuelPanel()}
                        className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-display text-xs font-bold tracking-wider hover:bg-amber-300 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        OPEN PUMP (E)
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Interactive Vehicle Showroom Floor Card */}
            {hud.showroomPrompt && !hud.openBusiness && !hud.activeNpc && !hud.fuelPanelOpen && (
              <div
                className={`pointer-events-auto mx-auto w-[min(460px,92vw)] rounded-2xl border border-cyan-400/60 p-3.5 text-left shadow-2xl ${
                  hud.showTouchControls ? 'hud-touch-safe-margin mb-36 sm:mb-28' : 'mb-4'
                }`}
                style={{ backgroundColor: 'rgba(8, 16, 30, 0.94)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{hud.showroomPrompt.showroomName}</span>
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {hud.showroomPrompt.vehicle.name}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
                      {hud.showroomPrompt.vehicle.brand} · Top {hud.showroomPrompt.vehicle.topSpeedKmh} km/h ·{' '}
                      <span className="text-amber-300 font-semibold">
                        {hud.showroomPrompt.owned
                          ? 'Owned'
                          : hud.showroomPrompt.vehicle.priceInr > 0
                          ? formatInr(hud.showroomPrompt.vehicle.priceInr)
                          : 'Free Unlock'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.performShowroomAction('test_drive')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-400/55 bg-sky-500/20 hover:bg-sky-500/35 text-xs font-semibold text-sky-100 cursor-pointer"
                  >
                    <Car className="w-3.5 h-3.5" />
                    <span>Test Drive (Free)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.performShowroomAction('buy')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-xs font-bold text-slate-950 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>
                      {hud.showroomPrompt.owned
                        ? 'Drive Owned'
                        : hud.showroomPrompt.vehicle.priceInr > 0
                        ? `Buy ${formatInr(hud.showroomPrompt.vehicle.priceInr)}`
                        : 'Unlock Free'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.performShowroomAction('respray')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-400/55 bg-emerald-500/20 hover:bg-emerald-500/35 text-xs font-semibold text-emerald-100 cursor-pointer"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>Respray &amp; Clear Wanted</span>
                  </button>
                </div>
              </div>
            )}

            {/* Compact Explore Temple/Market, Vehicle Enter, Ring Bell, Enter Business, Job & Talk NPC prompts */}
            {!hud.openBusiness &&
              !hud.activeNpc &&
              !hud.fuelPanelOpen &&
              !hud.showroomPrompt &&
              !(hud.nearStationId && (hud.isWalking || hud.speedKmh <= 12)) &&
              (hud.interactPrompt || hud.isWalking || hud.nearExploreSite || hud.nearBusiness || hud.nearNpc || hud.nearBell || hud.nearPilgrimFacility?.kind === 'bus_pamba' || (hud.nearJobMarker && !hud.activeJob)) && (
                <div className={`pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-2 ${hud.showTouchControls ? 'hud-touch-safe-margin mb-36 sm:mb-28' : 'mb-4'}`}>
                  {hud.nearPilgrimFacility?.kind === 'bus_pamba' && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.rideKsrtcBus('pamba')}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-400/70 text-xs font-bold text-rose-100 hover:bg-rose-500/30 transition-colors whitespace-nowrap cursor-pointer shadow-lg"
                      style={{ backgroundColor: 'rgba(62, 14, 18, 0.94)' }}
                    >
                      <span>{hud.nearPilgrimFacility.label}</span>
                    </button>
                  )}
                  {hud.interactPrompt && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.performContextInteract()}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-400/75 text-xs font-bold text-amber-100 hover:bg-amber-500/30 transition-colors whitespace-nowrap cursor-pointer shadow-lg"
                      style={{ backgroundColor: 'rgba(62, 34, 6, 0.94)' }}
                    >
                      <Hand className="w-4 h-4 text-amber-300" />
                      <span>
                        {hud.interactPrompt.label} ({hud.interactPrompt.keyHint})
                      </span>
                    </button>
                  )}
                  {hud.isWalking && hud.activeExploreSite && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleExploreSite()}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-400/60 text-xs font-semibold text-white hover:bg-rose-500/30 transition-colors whitespace-nowrap cursor-pointer"
                      style={{ backgroundColor: 'rgba(42, 12, 18, 0.92)' }}
                    >
                      <Footprints className="w-4 h-4 text-rose-300" />
                      <span>Exit to Car (V)</span>
                    </button>
                  )}
                  {!hud.isWalking && hud.nearExploreSite && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleExploreSite()}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-400/60 text-xs font-semibold text-white hover:bg-emerald-500/30 transition-colors whitespace-nowrap cursor-pointer"
                      style={{ backgroundColor: 'rgba(10, 34, 24, 0.92)' }}
                    >
                      <Footprints className="w-4 h-4 text-emerald-300" />
                      <span>
                        {hud.nearExploreSite.kind === 'marriage_hall'
                          ? 'Enter Wedding Hall (E)'
                          : `Explore ${hud.nearExploreSite.name.split(' ')[0]} (E)`}
                      </span>
                    </button>
                  )}
                  {hud.nearBell && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.ringTempleBell()}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl border border-orange-400/65 text-xs font-semibold text-orange-100 hover:bg-orange-500/30 transition-colors whitespace-nowrap cursor-pointer"
                      style={{ backgroundColor: 'rgba(46, 22, 6, 0.92)' }}
                    >
                      <Bell className="w-4 h-4 text-amber-300" />
                      <span>Ring Bell (B)</span>
                    </button>
                  )}
                  {hud.nearBusiness && !hud.isWalking && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.openBusinessPanel()}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl border border-sky-400/60 text-xs font-semibold text-white hover:bg-sky-500/30 transition-colors whitespace-nowrap cursor-pointer"
                      style={{ backgroundColor: 'rgba(10, 24, 42, 0.9)' }}
                    >
                      <Building2 className="w-4 h-4 text-sky-300" />
                      <span>Enter {hud.nearBusiness.name} (E)</span>
                    </button>
                  )}
                  {hud.nearNpc && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.interactWithNearestNpc()}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-400/60 text-xs font-semibold text-white hover:bg-amber-500/30 transition-colors whitespace-nowrap cursor-pointer"
                      style={{ backgroundColor: 'rgba(32, 24, 10, 0.9)' }}
                    >
                      <MessageCircle className="w-4 h-4 text-amber-300" />
                      <span>Talk · {hud.nearNpc.name} (E)</span>
                    </button>
                  )}
                  {hud.nearJobMarker && !hud.activeJob && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.offerJob(hud.nearJobMarker!.id)}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl border border-teal-400/60 text-xs font-semibold text-teal-100 hover:bg-teal-500/30 transition-colors whitespace-nowrap cursor-pointer"
                      style={{ backgroundColor: 'rgba(8, 38, 38, 0.92)' }}
                    >
                      <Briefcase className="w-4 h-4 text-teal-300" />
                      <span>
                        Job: {hud.nearJobMarker.title} ({formatInr(hud.nearJobMarker.payInr)})
                      </span>
                    </button>
                  )}
                  {hud.nearAlagarTemple && !hud.malaiWorn && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.performAlagarMalaRitual()}
                      className="px-4 py-2 rounded-xl border border-amber-400/70 bg-amber-500/25 text-xs font-semibold text-amber-100 whitespace-nowrap cursor-pointer"
                    >
                      Wear Black Mala &amp; Irumudi (₹150)
                    </button>
                  )}
                  {hud.petrolCanLiters > 0 && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.pourPetrolCan()}
                      className="px-4 py-2 rounded-xl border border-emerald-400/60 bg-emerald-500/25 text-xs font-semibold text-emerald-100 whitespace-nowrap cursor-pointer"
                    >
                      Pour {hud.petrolCanLiters}L Reserve Can
                    </button>
                  )}
                  {hud.flatTire && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.repairFlatTire()}
                      className="px-4 py-2 rounded-xl border border-rose-400/60 bg-rose-500/25 text-xs font-semibold text-rose-100 whitespace-nowrap cursor-pointer"
                    >
                      Repair Flat Tire (₹120)
                    </button>
                  )}
                </div>
              )}

            {/* Compact Nearby Video Screen, Fictional Event, Live Concert & IPL Stadium Controls (cleared above touch pedals) */}
            {!hud.openBusiness &&
              !hud.activeNpc &&
              (hud.nearVideoScreen || hud.nearEventGround || hud.nearConcertArena || hud.nearCricketStadium) && (
                <div
                  className={`pointer-events-auto mx-auto flex flex-col items-center gap-2 max-w-[calc(100vw-2rem)] sm:max-w-xl ${
                    hud.showTouchControls ? 'hud-touch-safe-margin mb-36 sm:mb-32' : 'mb-3'
                  }`}
                >
                  {(hud.nearVideoScreen || hud.nearEventGround) && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {hud.nearVideoScreen && (
                        <div
                          className="glass-pill flex items-center gap-2 px-3 py-1.5 rounded-full border border-sky-400/45 text-[11px] text-slate-100"
                          style={{ backgroundColor: 'rgba(8, 16, 28, 0.72)' }}
                        >
                          <Tv className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          <span className="max-w-[150px] truncate">{hud.nearVideoScreen.channelTitle}</span>
                          <button
                            type="button"
                            onClick={() => engineRef.current?.toggleNearestVideoPlayback()}
                            className="px-2 py-0.5 rounded-full bg-sky-500/25 border border-sky-400/40 text-[10px] font-semibold cursor-pointer"
                          >
                            {hud.nearVideoScreen.playing ? 'Pause' : 'Play'}
                          </button>
                          <button
                            type="button"
                            onClick={() => engineRef.current?.cycleNearestVideoChannel()}
                            className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold cursor-pointer"
                          >
                            Next Ch
                          </button>
                        </div>
                      )}
                      {hud.nearEventGround && (
                        <div
                          className="glass-pill flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-full border border-amber-400/50 text-[10px] text-amber-100"
                          style={{ backgroundColor: 'rgba(28, 18, 8, 0.76)' }}
                        >
                          <span className="font-semibold text-amber-300 mr-1">FICTIONAL EVENT:</span>
                          {(['tvk', 'ntk', 'dmk', 'bjp', 'aiadmk'] as EventThemeId[]).map((th) => (
                            <button
                              key={th}
                              type="button"
                              onClick={() => engineRef.current?.setEventTheme(th)}
                              className={`px-2 py-0.5 rounded-full font-bold uppercase cursor-pointer ${
                                hud.eventTheme === th
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-white/10 text-slate-200'
                              }`}
                            >
                              {th}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => engineRef.current?.triggerRallyPanicNow()}
                            className="ml-1 px-2 py-0.5 rounded-full bg-rose-500/35 border border-rose-400/60 font-bold text-rose-100 cursor-pointer"
                          >
                            {hud.rallyPanicActive ? 'Crowd Alert Active' : 'Trigger Crowd Panic'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {(hud.nearConcertArena || hud.nearCricketStadium) && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {hud.nearConcertArena && (
                        <div
                          className="glass-pill flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-pink-400/55 text-[11px] text-pink-100"
                          style={{ backgroundColor: 'rgba(28, 10, 26, 0.76)' }}
                        >
                          <span className="font-semibold text-pink-300">
                            {hud.stormPausedEvents ? 'CONCERT PAUSED (STORM):' : 'LIVE CONCERT:'}
                          </span>
                          <button
                            type="button"
                            onClick={() => engineRef.current?.triggerConcertMode('adhi')}
                            className="px-2.5 py-0.5 rounded-full bg-pink-500/35 border border-pink-300/50 font-semibold cursor-pointer"
                          >
                            Adhi Live
                          </button>
                          <button
                            type="button"
                            onClick={() => engineRef.current?.triggerConcertMode('anirudh')}
                            className="px-2.5 py-0.5 rounded-full bg-purple-500/35 border border-purple-300/50 font-semibold cursor-pointer"
                          >
                            Anirudh Live
                          </button>
                        </div>
                      )}
                      {hud.nearCricketStadium && (
                        <button
                          type="button"
                          onClick={() => engineRef.current?.triggerIplRoar()}
                          className="glass-pill px-4 py-1.5 rounded-full border border-emerald-400/60 bg-emerald-950/75 text-[11px] font-semibold text-emerald-100 cursor-pointer"
                        >
                          IPL Stadium · Trigger Crowd Roar (CSK vs RCB)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

            {/* Bottom strip (desktop mode actions + speedometer when touch controls are off) */}
            {!hud.showTouchControls && (
              <div className="flex items-end justify-between">
                <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleEngine()}
                    disabled={hud.isWalking}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      hud.engineOn
                        ? 'border-emerald-400/55 text-emerald-100 hover:bg-emerald-500/20'
                        : 'border-rose-400/55 text-rose-100 hover:bg-rose-500/20'
                    }`}
                    style={{ backgroundColor: hud.engineOn ? 'rgba(6, 48, 34, 0.84)' : 'rgba(54, 14, 22, 0.84)' }}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{hud.engineOn ? 'Engine ON (F)' : 'Engine OFF (F)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleVehicleExit()}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-sky-400/45 text-xs font-semibold text-sky-100 hover:bg-sky-500/20 transition-colors whitespace-nowrap cursor-pointer"
                    style={{ backgroundColor: 'rgba(8, 28, 48, 0.82)' }}
                  >
                    <DoorOpen className="w-3.5 h-3.5 text-sky-300" />
                    <span>{hud.isWalking ? 'Enter (E)' : 'Exit Car (E)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleJobMenu()}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-teal-400/45 text-xs font-semibold text-teal-100 hover:bg-teal-500/20 transition-colors whitespace-nowrap cursor-pointer"
                    style={{ backgroundColor: 'rgba(8, 34, 38, 0.82)' }}
                  >
                    <Briefcase className="w-3.5 h-3.5 text-teal-300" />
                    <span>Jobs (J)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => engineRef.current?.honkHorn()}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-400/45 text-xs font-medium text-amber-100 hover:bg-amber-500/20 transition-colors whitespace-nowrap cursor-pointer"
                    style={{ backgroundColor: 'rgba(42, 24, 6, 0.8)' }}
                  >
                    <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                    <span>Horn (H)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => engineRef.current?.cycleMode()}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 text-xs font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                    style={{ backgroundColor: 'rgba(8, 12, 20, 0.78)' }}
                  >
                    <Repeat className="w-3.5 h-3.5 text-sky-400" />
                    <span>Mode (V)</span>
                  </button>

                  {hud.mode === 'drive' ? (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.triggerTakeOff()}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-400/50 text-xs font-semibold text-sky-100 hover:bg-sky-500/25 transition-colors whitespace-nowrap cursor-pointer"
                      style={{ backgroundColor: 'rgba(10, 48, 72, 0.78)' }}
                    >
                      <PlaneTakeoff className="w-3.5 h-3.5" />
                      <span>Take Off (T)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.triggerLand()}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-400/50 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 transition-colors whitespace-nowrap cursor-pointer"
                      style={{ backgroundColor: 'rgba(92, 56, 8, 0.78)' }}
                    >
                      <PlaneLanding className="w-3.5 h-3.5" />
                      <span>Land (L)</span>
                    </button>
                  )}

                  {hud.fpsWarning && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.applyQuality('low')}
                      className="px-2.5 py-2 rounded-xl border border-amber-400/40 text-[11px] text-amber-200 whitespace-nowrap cursor-pointer"
                      style={{ backgroundColor: 'rgba(42, 28, 6, 0.85)' }}
                    >
                      Switch to Low Graphics
                    </button>
                  )}
                </div>

                <SpeedCluster
                  speedKmh={hud.speedKmh}
                  altitudeM={hud.altitudeM}
                  fuelL={hud.fuelL}
                  fuelCapacityL={hud.fuelCapacityL}
                  fuelPct={hud.fuelPct}
                  lowFuelWarning={hud.lowFuelWarning}
                  isRefueling={hud.isRefueling}
                  integrity={hud.integrity}
                  mode={hud.mode}
                  boostActive={hud.boostActive}
                  engineOn={hud.engineOn}
                  vehicleName={hud.activeVehicle.name}
                  fuelType={hud.activeVehicle.fuelType}
                  fuelEmpty={hud.fuelEmpty}
                />
              </div>
            )}
          </div>

          {/* Mobile Touchscreen Landscape Controls */}
          {hud.showTouchControls && (
            <TouchControls
              mode={hud.mode}
              isWalking={hud.isWalking}
              steeringStyle={hud.steeringStyle}
              engineOn={hud.engineOn}
              canExitEnter={hud.isWalking ? hud.nearVehicleToEnter || Boolean(hud.activeExploreSite) : true}
              interactLabel={hud.interactPrompt?.label ?? null}
              onSteer={(val) => engineRef.current?.setTouchInput({ touchSteer: val })}
              onThrottle={(val) => engineRef.current?.setTouchInput({ touchThrottle: val })}
              onReverse={(val) => engineRef.current?.setTouchInput({ touchReverse: val })}
              onBrake={(val) => engineRef.current?.setTouchInput({ touchBrake: val })}
              onAltitude={(val) => engineRef.current?.setTouchInput({ touchAltitude: val })}
              onBoost={(active) => engineRef.current?.setTouchInput({ touchBoost: active })}
              onHandbrake={(active) => engineRef.current?.setTouchInput({ touchHandbrake: active })}
              onLand={() => engineRef.current?.triggerLand()}
              onSwitchMode={() => engineRef.current?.cycleMode()}
              onSwitchCamera={() => engineRef.current?.toggleCamera()}
              onHorn={() => engineRef.current?.honkHorn()}
              onToggleEngine={() => engineRef.current?.toggleEngine()}
              onExitEnter={() => engineRef.current?.toggleVehicleExit()}
              onInteract={() => engineRef.current?.performContextInteract()}
              onOpenMap={toggleMapZoom}
              onOpenJobs={() => engineRef.current?.toggleJobMenu()}
            />
          )}

          {/* Non-graphic Singam Task Force Encounter Choice Modal */}
          {hud.police.encounterActive && (
            <div
              className="fixed inset-0 z-30 flex items-center justify-center p-4"
              style={{ backgroundColor: 'rgba(18, 8, 10, 0.74)' }}
            >
              <div
                className="rounded-2xl border border-red-400/60 p-6 text-center max-w-sm space-y-3"
                style={{ backgroundColor: 'rgba(18, 10, 14, 0.96)' }}
              >
                <div className="flex items-center justify-center gap-2 text-amber-300 text-xs font-bold tracking-widest uppercase">
                  <ShieldAlert className="w-4 h-4 text-red-400" />
                  <span>Singam Special Officer Intercept</span>
                </div>
                <h3 className="font-display text-lg font-bold text-white">
                  &ldquo;Vandiya niruthu! Fine settle pannu!&rdquo;
                </h3>
                <p className="text-xs text-slate-300">
                  Your vehicle has been boxed in during a high-alert chase ({hud.police.wantedLevel}★).
                  Choose to surrender and pay your fine or attempt to break away.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.surrenderAndPayFine()}
                    className="py-2.5 rounded-xl bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    Pay Bail {formatInr(Math.max(500, hud.police.totalFines || hud.police.fineAmount || 1500))}
                  </button>
                  {hud.lawyerAvailable ? (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.callLawyerForBail()}
                      className="py-2.5 rounded-xl bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer"
                    >
                      Call Lawyer (50% Off)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.serveBriefSentence()}
                      className="py-2.5 rounded-xl border border-slate-400/50 bg-white/10 text-slate-100 font-semibold text-xs cursor-pointer"
                    >
                      Serve Sentence (+8h)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => engineRef.current?.serveBriefSentence()}
                    className="py-2 rounded-xl border border-white/20 bg-white/5 text-slate-200 font-medium text-[11px] cursor-pointer"
                  >
                    Custody (+8h · ₹300)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.attemptEscape()}
                    className="py-2 rounded-xl border border-red-400/60 bg-red-500/20 text-red-100 font-semibold text-[11px] cursor-pointer"
                  >
                    Keep Escaping
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Smooth 108 Hospital Recovery Overlay (never a dead-end Game Over) */}
          {hud.hospitalRecoveryActive && (
            <div
              className="fixed inset-0 z-30 flex items-center justify-center p-4"
              style={{ backgroundColor: 'rgba(8, 16, 22, 0.78)' }}
            >
              <div
                className="rounded-2xl border border-emerald-400/50 p-6 text-center max-w-sm space-y-3"
                style={{ backgroundColor: 'rgba(10, 20, 26, 0.96)' }}
              >
                <div className="text-emerald-300 text-xs font-bold tracking-widest uppercase">
                  108 Ambulance Recovery
                </div>
                <h3 className="font-display text-lg font-bold text-white">
                  Discharged from Govt Hospital
                </h3>
                <p className="text-xs text-slate-300">
                  Health restored to 100%, time advanced +4h. Hospital bill paid:{' '}
                  <span className="text-amber-300 font-semibold">{formatInr(hud.hospitalRecoveryBill)}</span>.
                </p>
                <button
                  type="button"
                  onClick={() => engineRef.current?.dismissHospitalRecovery()}
                  className="w-full py-2.5 rounded-xl bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
                >
                  Continue Playing
                </button>
              </div>
            </div>
          )}

          {/* Wrecked Repair Overlay */}
          {hud.isWrecked && (
            <div
              className="fixed inset-0 z-30 flex items-center justify-center p-4"
              style={{ backgroundColor: 'rgba(10, 8, 12, 0.72)' }}
            >
              <div
                className="rounded-2xl border border-rose-500/40 p-6 text-center max-w-xs"
                style={{ backgroundColor: 'rgba(16, 12, 18, 0.96)' }}
              >
                <h3 className="font-display text-xl font-bold text-white">Vehicle Disabled</h3>
                <p className="text-xs text-slate-300 mt-2">
                  Hull integrity reached 0%. Repair to return to Midtown Boulevard.
                </p>
                <div className="space-y-2 mt-4">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.callTowTruck()}
                    className="w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-semibold text-sm hover:bg-amber-300 transition-colors cursor-pointer"
                  >
                    Call Tow Truck &amp; Repair (₹400–₹1,500)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.repairAndResetVehicle()}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-semibold text-sm hover:bg-sky-400 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset to Midtown Blvd</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Vehicle Garage */}
      {phase === 'garage' && hud && (
        <GaragePanel
          credits={hud.credits}
          vehicle={hud.vehicle}
          ownedVehicles={hud.ownedVehicles}
          activeVehicleId={hud.activeVehicle.id}
          teslaVariant={hud.teslaVariant}
          vehicleFuels={hud.vehicleFuels}
          onSwitchVehicle={(vid) => engineRef.current?.switchVehicle(vid)}
          onSetTeslaVariant={(variant) => engineRef.current?.setTeslaVariant(variant)}
          onUpdate={(patch) => engineRef.current?.updateVehicleCustomization(patch)}
          onUpgrade={(stat) => engineRef.current?.upgradeStat(stat)}
          onClose={() => engineRef.current?.setPhase('playing')}
        />
      )}

      {/* 4b. Indian Petrol Bunk Dispenser Modal */}
      {phase === 'playing' && hud && hud.fuelPanelOpen && (
        <FuelBunkModal
          stationName={hud.nearStationName ?? 'Indian Petrol Bunk'}
          activeVehicle={hud.activeVehicle}
          currentFuelL={hud.fuelL}
          creditsInr={hud.credits}
          petrolPricePerL={hud.petrolPricePerL}
          dieselPricePerL={hud.dieselPricePerL}
          txBusy={hud.fuelTxBusy}
          petrolModelStatus={hud.petrolModelStatus}
          refuelStage={hud.refuelStage}
          liveLitres={hud.liveRefuelLitres}
          liveCostInr={hud.liveRefuelCostInr}
          attendant={hud.nearAttendant}
          onPickUpNozzle={(fuelType, maxLitres) =>
            engineRef.current?.startNozzlePickup(fuelType, maxLitres)
          }
          onStartPumping={() => engineRef.current?.startPumpingFuel()}
          onStopPumping={() => engineRef.current?.stopPumpingFuel()}
          onPayBill={() => engineRef.current?.payRefuelBill()}
          onConfirmRefuel={(params) => engineRef.current?.purchaseFuel(params)}
          onBuyReserveCan={(liters) => engineRef.current?.buyPetrolCan(liters)}
          onClose={() => engineRef.current?.closeFuelPanel()}
        />
      )}

      {/* 4c. Complete 10-Job & Mission Menu */}
      {phase === 'playing' && hud && hud.jobMenuOpen && (
        <JobsModal
          activeJob={hud.activeJob}
          completedHistory={hud.completedJobHistory}
          jobCooldowns={hud.jobCooldowns}
          jobsCompletedCount={hud.jobsCompleted}
          onAcceptJob={(jid) => engineRef.current?.startJob(jid)}
          onCancelJob={() => engineRef.current?.cancelJob()}
          onCompleteJob={() => engineRef.current?.completeActiveJob()}
          onRouteToJob={(job) => engineRef.current?.routeToJob(job)}
          onClose={() => engineRef.current?.closeJobMenu()}
        />
      )}

      {/* 4d. NPC Job Offer Accept/Decline Card */}
      {phase === 'playing' && hud && hud.jobOffer && !hud.jobMenuOpen && (
        <div
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 w-[92vw] max-w-md rounded-2xl border border-teal-400/60 p-4 text-slate-100 shadow-2xl"
          style={{ backgroundColor: 'rgba(10, 20, 26, 0.96)' }}
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
            Job Offer · {hud.jobOffer.providerName}
          </div>
          <div className="text-base font-bold text-white mt-0.5">{hud.jobOffer.job.title}</div>
          <p className="text-xs text-slate-300 mt-1">{hud.jobOffer.job.description}</p>
          <div className="flex items-center justify-between text-xs mt-2 text-amber-300 font-semibold">
            <span>
              Pay: {formatInr(hud.jobOffer.job.payInr)} + {formatInr(hud.jobOffer.job.tipBonusInr)} tip
            </span>
            <span className="text-slate-400 font-normal">
              {hud.jobOffer.job.pickupName} → {hud.jobOffer.job.dropoffName}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-3">
            <button
              type="button"
              onClick={() => engineRef.current?.declineJob()}
              className="flex-1 rounded-xl border border-white/20 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              Decline
            </button>
            <button
              type="button"
              disabled={hud.jobOffer.onCooldownSec > 0}
              onClick={() => engineRef.current?.startJob(hud.jobOffer!.job.id)}
              className={`flex-1 rounded-xl py-2 text-xs font-bold cursor-pointer ${
                hud.jobOffer.onCooldownSec > 0
                  ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                  : 'bg-teal-400 text-slate-950 hover:bg-teal-300'
              }`}
            >
              {hud.jobOffer.onCooldownSec > 0
                ? `Cooldown ${hud.jobOffer.onCooldownSec}s`
                : 'Accept Job'}
            </button>
          </div>
        </div>
      )}

      {/* 5. Pause Menu & Settings */}
      {phase === 'paused' && hud && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.setPhase('playing')}
          onStartMission={(id) => engineRef.current?.startMission(id)}
          onOpenGarage={() => engineRef.current?.openGarage()}
          onSetQuality={(q) => engineRef.current?.applyQuality(q)}
          onSetResolutionScale={(s) => engineRef.current?.setResolutionScale(s)}
          onSetDrawDistance={(d) => engineRef.current?.setDrawDistance(d)}
          onSetShadowsEnabled={(e) => engineRef.current?.setShadowsEnabled(e)}
          onSetEffectsEnabled={(e) => engineRef.current?.setEffectsEnabled(e)}
          onSetWeather={(w) => engineRef.current?.setWeather(w)}
          onSetTime={(h) => engineRef.current?.setTimeOfDay(h)}
          onSetAutoCycle={(e) => engineRef.current?.setAutoCycleTime(e)}
          onSetTouchControls={(e) => engineRef.current?.setShowTouchControls(e)}
          onSetCameraDistance={(d) => engineRef.current?.setCameraDistance(d)}
          onSetMusicEnabled={(e) => engineRef.current?.setMusicEnabled(e)}
          onSetMusicVolume={(v) => engineRef.current?.setMusicVolume(v)}
          onSetSteeringStyle={(s) => engineRef.current?.setSteeringStyle(s)}
          onRepairReset={() => engineRef.current?.repairAndResetVehicle()}
          onResetProgress={() => engineRef.current?.resetProgress()}
        />
      )}
      {/* 6. AMPERE Smartphone OS */}
      {phase === 'playing' && hud && (showPhone || hud.activeCall?.status === 'ringing') && (
        <SmartphoneModal
          hud={hud}
          onClose={() => setShowPhone(false)}
          onSetLanguage={(l) => engineRef.current?.setLanguage(l)}
          onSetVoiceEnabled={(v) => engineRef.current?.setVoiceEnabled(v)}
          onSetNotificationsEnabled={(n) => engineRef.current?.setNotificationsEnabled(n)}
          onSetSoundVolume={(vol) => engineRef.current?.setSoundVolume(vol)}
          onSetPhoneTheme={(th) => engineRef.current?.setPhoneTheme(th)}
          onAddShoppingItem={(label, cat) => engineRef.current?.addShoppingItem(label, cat)}
          onToggleShoppingItem={(id) => engineRef.current?.toggleShoppingItem(id)}
          onRemoveShoppingItem={(id) => engineRef.current?.removeShoppingItem(id)}
          onSendMessage={(cid, text) => engineRef.current?.sendPhoneMessage(cid, text)}
          onMarkMessagesRead={(cid) => engineRef.current?.markMessagesRead(cid)}
          onStartCall={(cid) => engineRef.current?.startPhoneCall(cid)}
          onAnswerCall={() => engineRef.current?.answerPhoneCall()}
          onRejectCall={() => engineRef.current?.rejectPhoneCall()}
          onEndCall={() => engineRef.current?.endPhoneCall()}
          onSetWaypoint={(wp) => engineRef.current?.setGpsWaypoint(wp)}
          onClearWaypoint={() => engineRef.current?.clearGpsWaypoint()}
          onBuyOrNavigateHouse={(id) => engineRef.current?.buyOrNavigateHouse(id)}
          onBookHotelRoom={(hid, rid) => engineRef.current?.bookHotelRoom(hid, rid)}
          onOrderRoomService={(hid, did) => engineRef.current?.orderRoomService(hid, did)}
          onCheckoutHotel={() => engineRef.current?.checkoutHotel()}
          onOrderRestaurantFood={(rid, did) => engineRef.current?.orderRestaurantFood(rid, did)}
          onInviteFriend={(cid) => engineRef.current?.inviteFriendFromPhone(cid)}
          onPayFines={() => engineRef.current?.payFinesNow()}
          onStartJob={(jid) => engineRef.current?.startJob(jid)}
          onCancelJob={() => engineRef.current?.cancelJob()}
          onSetCompanion={(cid) => engineRef.current?.setActiveCompanion(cid)}
          onGiveCompanionGift={(iid) => engineRef.current?.giveCompanionGift(iid)}
          onInviteCompanionDate={(v) => engineRef.current?.inviteCompanionDate(v)}
          onBuyCatalogItem={(iid) => engineRef.current?.buyShopCatalogItem(iid)}
          onCallTowTruck={() => engineRef.current?.callTowTruck()}
          onRepairFlatTire={() => engineRef.current?.repairFlatTire()}
          onDeliverEmergencyFuel={() => engineRef.current?.deliverEmergencyFuel()}
          onSwitchVehicle={(vid) => engineRef.current?.switchVehicle(vid)}
          onSetTeslaVariant={(variant) => engineRef.current?.setTeslaVariant(variant)}
          onOpenGarage={() => engineRef.current?.openGarage()}
        />
      )}

      {/* 7. Zero-Auth Driver Identity & Tamil Nadu Number Plate Modal */}
      {showIdentityModal && (
        <PlayerIdentityModal
          initialProfile={playerProfile}
          activeVehicleId={hud?.activeVehicle.id ?? 'koenigsegg_jesko'}
          onConfirm={(profile) => {
            setPlayerProfile(profile);
            setShowIdentityModal(false);
            engineRef.current?.setPlayerIdentity(profile);
          }}
        />
      )}
    </div>
  );
}
