import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Pause, Play } from 'lucide-react';
import { drawAmperePromoFrame, getSharedAmpereLogoImage } from '../game/promoReel';

export function PromoReelPlayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    getSharedAmpereLogoImage();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      if (playing) elapsed += dt;
      drawAmperePromoFrame(ctx, canvas.width, canvas.height, elapsed, !playing);
      rafId = requestAnimationFrame(tick);
    };

    drawAmperePromoFrame(ctx, canvas.width, canvas.height, elapsed, !playing);
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  return (
    <div
      className={`pointer-events-auto transition-all duration-200 ${
        expanded
          ? 'fixed inset-6 sm:inset-12 z-40 flex flex-col justify-center bg-[#060912]/95 p-4 rounded-2xl border border-cyan-400/35 shadow-2xl'
          : 'w-[240px] sm:w-[340px] md:w-[380px] rounded-xl border border-white/20 bg-[#070b14]/80 p-2 backdrop-blur-md shadow-xl'
      }`}
    >
      <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#060912]">
        <canvas
          ref={canvasRef}
          width={640}
          height={360}
          className="w-full h-full block object-cover"
        />
        <div className="absolute top-2 right-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause promo' : 'Play promo'}
            className="w-7 h-7 rounded-md bg-black/65 hover:bg-black/85 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-label={expanded ? 'Minimize promo' : 'Expand promo'}
            className="w-7 h-7 rounded-md bg-black/65 hover:bg-black/85 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
      <div className="flex items-center justify-between px-1 pt-1.5 text-[11px] text-slate-300">
        <span className="font-medium tracking-wide text-cyan-200 truncate">
          AMPERE Launch Promo
        </span>
        <span className="text-slate-400 whitespace-nowrap">Hover · Chase · Stadium</span>
      </div>
    </div>
  );
}
