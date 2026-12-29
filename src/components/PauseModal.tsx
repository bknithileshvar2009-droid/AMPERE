import { useState } from 'react';
import { Music, Play, RotateCcw, Wrench } from 'lucide-react';
import { formatInr } from '../game/lifeSimData';
import { MISSION_ORDER, MISSIONS } from '../game/missions';
import { MUSIC_SLOTS } from '../game/music';
import {
  GraphicsQuality,
  HudSnapshot,
  MissionId,
  SteeringStyle,
  WeatherMode,
} from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onStartMission: (id: MissionId) => void;
  onOpenGarage: () => void;
  onSetQuality: (q: GraphicsQuality) => void;
  onSetResolutionScale: (scale: number) => void;
  onSetDrawDistance: (dist: number) => void;
  onSetShadowsEnabled: (enabled: boolean) => void;
  onSetEffectsEnabled: (enabled: boolean) => void;
  onSetWeather: (w: WeatherMode) => void;
  onSetTime: (h: number) => void;
  onSetAutoCycle: (enabled: boolean) => void;
  onSetTouchControls: (enabled: boolean) => void;
  onSetCameraDistance: (dist: number) => void;
  onSetMusicEnabled: (enabled: boolean) => void;
  onSetMusicVolume: (vol: number) => void;
  onSetSteeringStyle: (style: SteeringStyle) => void;
  onRepairReset: () => void;
  onResetProgress: () => void;
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function PauseModal({
  hud,
  onResume,
  onStartMission,
  onOpenGarage,
  onSetQuality,
  onSetResolutionScale,
  onSetDrawDistance,
  onSetShadowsEnabled,
  onSetEffectsEnabled,
  onSetWeather,
  onSetTouchControls,
  onSetCameraDistance,
  onSetMusicEnabled,
  onSetMusicVolume,
  onSetSteeringStyle,
  onRepairReset,
  onResetProgress,
}: PauseModalProps) {
  const [tab, setTab] = useState<'missions' | 'settings'>('missions');

  const timeHour = Math.floor(hud.timeOfDay).toString().padStart(2, '0');
  const timeMin = Math.floor((hud.timeOfDay % 1) * 60)
    .toString()
    .padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(5, 8, 14, 0.78)' }}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-white/15 p-5 sm:p-6 max-h-[90vh] overflow-y-auto"
        style={{ backgroundColor: 'rgba(11, 16, 26, 0.96)' }}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white tracking-wide">
              AMPERE · Paused
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {formatInr(hud.credits)} · Fuel {Math.round(hud.fuelL)}L · {hud.jobsCompleted} Jobs ·{' '}
              {hud.discoveredCount}/{hud.totalLandmarks} Landmarks ·{' '}
              {hud.activeCompanionName ? `${hud.activeCompanionName} · ` : ''}
              {hud.language === 'ta' ? 'தமிழ்' : 'EN'}
              {hud.police.totalFines > 0 ? ` · Fine ${formatInr(hud.police.totalFines)}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenGarage}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 text-xs font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5 text-sky-400" />
              <span>Garage</span>
            </button>
            <button
              type="button"
              onClick={onResume}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Resume</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5 mb-4 w-fit">
          <button
            type="button"
            onClick={() => setTab('missions')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'missions' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Missions
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'settings' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Settings & World
          </button>
        </div>

        {tab === 'missions' ? (
          <div className="space-y-2.5">
            {MISSION_ORDER.map((id) => {
              const m = MISSIONS[id];
              const active = hud.activeMission === id;
              const best = hud.bestTimes[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onStartMission(id)}
                  className={`w-full text-left flex items-center justify-between gap-4 p-3.5 rounded-xl border transition-colors ${
                    active
                      ? 'border-sky-400/60 bg-sky-500/12'
                      : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {m.name}
                      {active && (
                        <span className="ml-2 text-xs font-normal text-sky-300">Active</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{m.subtitle}</p>
                  </div>
                  <div className="text-right shrink-0">
                    {m.rewardCredits > 0 ? (
                      <div className="font-display text-xs font-semibold text-amber-300 tabular-nums">
                        +{formatInr(m.rewardCredits)}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400">Open</div>
                    )}
                    {best !== undefined && (
                      <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                        Best {formatTime(best)}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}

            <div className="pt-2 flex items-center justify-between border-t border-white/10 mt-3 text-xs text-slate-400">
              <span>Find amber F diamonds on the mini-map to refuel</span>
              <button
                type="button"
                onClick={onRepairReset}
                className="flex items-center gap-1.5 font-medium text-sky-300 hover:text-sky-200 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Rescue Vehicle</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Graphics Quality */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-200">Graphics Quality</span>
                <span className="text-slate-400">Presets tune shadows, LOD &amp; traffic</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onSetQuality(q)}
                    className={`py-2 rounded-xl border text-xs font-semibold capitalize transition-colors ${
                      hud.quality === q
                        ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                        : 'border-white/10 text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Granular Graphics Tuning (Mobile Performance Controls) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl border border-white/10 bg-white/[0.02]">
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className="font-medium text-slate-200">Resolution Scale</span>
                  <span className="font-display tabular-nums text-sky-300">
                    {Math.round(hud.resolutionScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.5}
                  step={0.05}
                  value={hud.resolutionScale}
                  onChange={(e) => onSetResolutionScale(parseFloat(e.target.value))}
                  className="sky-slider w-full"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className="font-medium text-slate-200">Draw Distance</span>
                  <span className="font-display tabular-nums text-sky-300">
                    {Math.round(hud.drawDistance)}m
                  </span>
                </div>
                <input
                  type="range"
                  min={550}
                  max={1650}
                  step={50}
                  value={hud.drawDistance}
                  onChange={(e) => onSetDrawDistance(parseFloat(e.target.value))}
                  className="sky-slider w-full"
                />
              </div>
              <button
                type="button"
                onClick={() => onSetShadowsEnabled(!hud.shadowsEnabled)}
                className={`flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  hud.shadowsEnabled
                    ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                    : 'border-white/10 text-slate-400 hover:bg-white/5'
                }`}
              >
                <span>Shadows</span>
                <span>{hud.shadowsEnabled ? 'On' : 'Off'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSetEffectsEnabled(!hud.effectsEnabled)}
                className={`flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  hud.effectsEnabled
                    ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                    : 'border-white/10 text-slate-400 hover:bg-white/5'
                }`}
              >
                <span>Atmosphere &amp; FX</span>
                <span>{hud.effectsEnabled ? 'On' : 'Off'}</span>
              </button>
            </div>

            {/* Weather (Clear / Cloudy / Rain / Storm) */}
            <div>
              <div className="text-xs font-medium text-slate-200 mb-1.5">Weather</div>
              <div className="grid grid-cols-4 gap-2">
                {(['clear', 'cloudy', 'rain', 'storm'] as WeatherMode[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onSetWeather(w)}
                    className={`py-2 rounded-xl border text-xs font-semibold capitalize transition-colors ${
                      hud.weather === w
                        ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                        : 'border-white/10 text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            {/* Camera Distance Slider */}
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-slate-200">Camera Distance</span>
                <span className="font-display tabular-nums text-sky-300">
                  {hud.cameraDistance.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.65}
                step={0.05}
                value={hud.cameraDistance}
                onChange={(e) => onSetCameraDistance(parseFloat(e.target.value))}
                className="sky-slider w-full"
              />
            </div>

            {/* Natural Locked Day/Night Cycle (read-only) */}
            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-xs">
              <div>
                <div className="font-medium text-slate-200">Natural Day/Night Cycle (Locked)</div>
                <div className="text-[11px] text-slate-400">
                  Progresses continuously: Dawn → Midday → Golden Hour → Night
                </div>
              </div>
              <span className="font-display text-sm font-semibold tabular-nums text-amber-300">
                {timeHour}:{timeMin}
              </span>
            </div>

            {/* Music & Custom /assets/audio/ Slots */}
            <div className="p-3 rounded-xl border border-white/10 bg-white/[0.02] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <Music className="w-3.5 h-3.5 text-sky-400" />
                  <span>Context-Aware BGM</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSetMusicEnabled(!hud.musicEnabled)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    hud.musicEnabled
                      ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                      : 'border-white/15 text-slate-400 hover:bg-white/5'
                  }`}
                >
                  {hud.musicEnabled ? 'On' : 'Off'}
                </button>
              </div>
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-300">Music Volume</span>
                  <span className="font-display tabular-nums text-sky-300">
                    {Math.round(hud.musicVolume * 100)}% ·{' '}
                    {hud.activeMusicSource === 'mp3' ? 'Custom MP3' : 'Procedural Synth'}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={hud.musicVolume}
                  onChange={(e) => onSetMusicVolume(parseFloat(e.target.value))}
                  className="sky-slider w-full"
                />
              </div>
              <div className="text-[10px] text-slate-400 leading-relaxed">
                Optional custom MP3 tracks in <code className="text-slate-200">/public/assets/audio/</code>:{' '}
                {MUSIC_SLOTS.map((s) => s.filename).join(', ')}. Procedural Web Audio BGM plays
                automatically when custom files are absent.
              </div>
            </div>

            {/* Steering Style Selector */}
            <div>
              <div className="text-xs font-medium text-slate-200 mb-1.5">Touch Steering Style</div>
              <div className="grid grid-cols-3 gap-2">
                {([
                  ['joystick', 'Joystick'],
                  ['wheel', 'Steering Wheel'],
                  ['arrows', 'L / R Arrows'],
                ] as Array<[SteeringStyle, string]>).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onSetSteeringStyle(val)}
                    className={`py-2 rounded-xl border text-xs font-semibold transition-colors ${
                      hud.steeringStyle === val
                        ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                        : 'border-white/10 text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Touch Controls Toggle */}
            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <div>
                <div className="text-xs font-medium text-slate-200">On-Screen Touch Controls</div>
                <div className="text-[11px] text-slate-400">
                  Steering, HORN, DRIVE, REV, BRAKE, LIFT &amp; BOOST buttons
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSetTouchControls(!hud.showTouchControls)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  hud.showTouchControls
                    ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                    : 'border-white/15 text-slate-300 hover:bg-white/5'
                }`}
              >
                {hud.showTouchControls ? 'Shown' : 'Hidden'}
              </button>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Progress saves automatically in your browser
              </span>
              <button
                type="button"
                onClick={onResetProgress}
                className="text-xs font-medium text-rose-400 hover:text-rose-300 transition-colors"
              >
                Reset Save Data
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
