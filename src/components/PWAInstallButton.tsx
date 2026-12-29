import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'title' | 'hud';
}

export function PWAInstallButton({ variant = 'title' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'title' ? (
        <button
          type="button"
          onClick={handleClick}
          className="flex items-center gap-2 px-5 py-3.5 rounded-xl border border-emerald-400/50 text-emerald-100 font-medium text-sm hover:bg-emerald-500/20 transition-colors whitespace-nowrap cursor-pointer"
          style={{ backgroundColor: 'rgba(8, 28, 22, 0.8)' }}
          aria-label="Download mobile app"
        >
          <Download className="w-4 h-4 text-emerald-300" />
          <span>Get App</span>
        </button>
      ) : (
        <button
          type="button"
          title="Download Mobile App (Install)"
          onClick={handleClick}
          className="flex items-center justify-center w-9 h-9 rounded-xl border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/20 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(8, 26, 20, 0.84)' }}
          aria-label="Download Mobile App"
        >
          <Download className="w-4 h-4" />
        </button>
      )}

      {showGuide && (
        <div
          className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(4, 7, 13, 0.78)' }}
          onClick={() => setShowGuide(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-2xl border border-emerald-400/45 p-5 text-left space-y-3"
            style={{ backgroundColor: 'rgba(10, 18, 28, 0.98)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold uppercase tracking-wider">
                <Smartphone className="w-4 h-4" />
                <span>Install AMPERE App</span>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="text-xs text-slate-200 leading-relaxed space-y-2">
                <p>Install AMPERE on your iPhone or iPad for fullscreen mobile gameplay:</p>
                <ol className="list-decimal list-inside space-y-1 text-slate-300">
                  <li>
                    Tap the <strong className="text-white">Share</strong> icon in Safari&apos;s toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong className="text-white">Add</strong> to launch AMPERE like a native app.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="text-xs text-slate-200 leading-relaxed space-y-2">
                <p>Install AMPERE directly onto your Android phone or desktop:</p>
                <ol className="list-decimal list-inside space-y-1 text-slate-300">
                  <li>
                    Open your browser menu (<strong className="text-white">⋮</strong> on Chrome/Android or address bar install icon on desktop).
                  </li>
                  <li>
                    Tap <strong className="text-white">Install app</strong> or <strong className="text-white">Add to Home screen</strong>.
                  </li>
                  <li>
                    Launch AMPERE anytime in fullscreen landscape mode.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-400 text-slate-950 font-semibold text-xs hover:bg-emerald-300 transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
