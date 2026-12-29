import { useState } from 'react';
import { Shuffle, Car } from 'lucide-react';
import { AMPERE_LOGO_URL } from '../game/promoReel';

export interface PlayerIdentityProfile {
  playerId: string;
  name: string;
  numberPlate: string;
  carModel: string;
}

const STORAGE_ID_KEY = 'ampere_player_id';
const STORAGE_PROFILE_KEY = 'ampere_player_profile';

const TN_DISTRICTS = ['TN 45', 'TN 01', 'TN 07', 'TN 09', 'TN 37', 'TN 58', 'TN 38', 'TN 72', 'KL 01'];
const PLATE_LETTERS = ['BK', 'EV', 'AM', 'AK', 'TN', 'CS', 'GT', 'SS', 'VR'];

export function generateRandomPlate(): string {
  const dist = TN_DISTRICTS[Math.floor(Math.random() * TN_DISTRICTS.length)];
  const letPair = PLATE_LETTERS[Math.floor(Math.random() * PLATE_LETTERS.length)];
  const num = String(1000 + Math.floor(Math.random() * 9000));
  return `${dist} ${letPair} ${num}`;
}

export function loadSavedPlayerProfile(): PlayerIdentityProfile | null {
  try {
    const id = localStorage.getItem(STORAGE_ID_KEY);
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (!id || !raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerIdentityProfile>;
    if (!parsed.name || !parsed.numberPlate) return null;
    return {
      playerId: id,
      name: String(parsed.name).slice(0, 24),
      numberPlate: String(parsed.numberPlate).toUpperCase().slice(0, 13),
      carModel: parsed.carModel || 'koenigsegg_jesko',
    };
  } catch {
    return null;
  }
}

export function savePlayerProfile(
  profile: Omit<PlayerIdentityProfile, 'playerId'> & { playerId?: string }
): PlayerIdentityProfile {
  const existingId = (() => {
    try {
      return localStorage.getItem(STORAGE_ID_KEY);
    } catch {
      return null;
    }
  })();
  const playerId =
    profile.playerId ||
    existingId ||
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `amp_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
      : `amp_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`);

  const clean: PlayerIdentityProfile = {
    playerId,
    name: profile.name.trim().slice(0, 24) || 'Driver',
    numberPlate:
      profile.numberPlate
        .toUpperCase()
        .replace(/[^A-Z0-9 ]/g, '')
        .trim()
        .slice(0, 13) || 'TN 45 BK 2026',
    carModel: profile.carModel || 'koenigsegg_jesko',
  };

  try {
    localStorage.setItem(STORAGE_ID_KEY, clean.playerId);
    localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage quota errors
  }
  return clean;
}

interface PlayerIdentityModalProps {
  initialProfile?: PlayerIdentityProfile | null;
  activeVehicleId: string;
  onConfirm: (profile: PlayerIdentityProfile) => void;
}

export function PlayerIdentityModal({
  initialProfile,
  activeVehicleId,
  onConfirm,
}: PlayerIdentityModalProps) {
  const [name, setName] = useState(initialProfile?.name ?? 'Nithi');
  const [plate, setPlate] = useState(initialProfile?.numberPlate ?? 'TN 45 BK 2026');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = savePlayerProfile({
      playerId: initialProfile?.playerId,
      name: name.trim() || 'Driver',
      numberPlate: plate,
      carModel: activeVehicleId || 'koenigsegg_jesko',
    });
    onConfirm(saved);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060912]/80 backdrop-blur-md p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-cyan-400/30 bg-[#0a101d]/95 p-6 shadow-2xl text-slate-100"
      >
        <div className="flex items-center gap-3 mb-4">
          <img
            src={AMPERE_LOGO_URL}
            alt="AMPERE"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-xl object-contain bg-[#070a10] border border-cyan-400/25 p-1"
          />
          <div>
            <h2 className="font-display text-lg font-bold tracking-wider text-white">
              Driver Identity &amp; Plate
            </h2>
            <p className="text-xs text-slate-400">
              No login needed · Syncs your car live with nearby drivers
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="ampere-driver-name"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Driver Name
            </label>
            <input
              id="ampere-driver-name"
              type="text"
              maxLength={24}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nithi"
              className="w-full rounded-xl border border-white/15 bg-[#060a14] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="ampere-plate-input"
                className="block text-xs font-medium text-slate-300"
              >
                Tamil Nadu Number Plate (3D Bumper)
              </label>
              <button
                type="button"
                onClick={() => setPlate(generateRandomPlate())}
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Random Plate</span>
              </button>
            </div>
            <input
              id="ampere-plate-input"
              type="text"
              maxLength={13}
              required
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase().slice(0, 13))}
              placeholder="TN 45 BK 2026"
              className="w-full rounded-xl border border-white/15 bg-[#060a14] px-3.5 py-2.5 font-mono text-sm tracking-widest uppercase text-amber-300 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />

            {/* Live miniature IND license plate preview */}
            <div className="mt-2.5 inline-flex items-stretch rounded border-2 border-slate-800 bg-white text-slate-950 overflow-hidden shadow">
              <div className="bg-blue-700 text-white px-1.5 flex flex-col items-center justify-center text-[8px] font-bold leading-none">
                <span>IND</span>
              </div>
              <div className="px-3 py-1 font-mono text-xs font-extrabold tracking-widest">
                {(plate || 'TN 45 BK 2026').toUpperCase()}
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="mt-6 w-full flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-sm font-bold tracking-wider py-3 transition-colors cursor-pointer"
        >
          <Car className="w-4 h-4" />
          <span>ENTER AMPERE CITY</span>
        </button>
      </form>
    </div>
  );
}
