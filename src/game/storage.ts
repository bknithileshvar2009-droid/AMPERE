import { FUEL_CAPACITY_L, GraphicsQuality, SaveData, WeatherMode } from './types';

const STORAGE_KEY = 'skyline_flying_city_save_v1';

export function detectDefaultTouch(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export function detectDefaultQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'medium';
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 4;
  if (isMobile && cores <= 6) return 'medium';
  if (isMobile) return 'medium';
  return 'high';
}

export function createDefaultSave(): SaveData {
  return {
    credits: 600,
    distanceKm: 0,
    fuelL: FUEL_CAPACITY_L,
    checkpointsTotal: 0,
    discoveredLandmarks: [],
    bestTimes: {},
    vehicle: {
      paintHex: '#d8dde3',
      finish: 'gloss',
      accentHex: '#38bdf8',
      rimStyle: 'turbine',
      speedLevel: 0,
      batteryLevel: 0,
      armorLevel: 0,
    },
    quality: detectDefaultQuality(),
    resolutionScale: detectDefaultQuality() === 'high' ? 1.0 : 0.9,
    drawDistance: detectDefaultQuality() === 'high' ? 1350 : 1050,
    shadowsEnabled: true,
    effectsEnabled: true,
    autoCycleTime: true,
    timeOfDay: 17.2,
    weather: 'clear' as WeatherMode,
    muted: false,
    showTouchControls: detectDefaultTouch(),
    cameraDistance: 1.0,
    friendships: {},
    finesOwed: 0,
    visitedBusinesses: [],
    bankLastClaimMs: 0,
    permitClaimed: false,
    socialNetworkCount: 0,
    investigationsSolved: 0,
  };
}

export function loadSaveData(): SaveData {
  const defaults = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const savedFuel =
      typeof parsed.fuelL === 'number' && Number.isFinite(parsed.fuelL)
        ? Math.max(0, Math.min(FUEL_CAPACITY_L, parsed.fuelL))
        : FUEL_CAPACITY_L;
    const camDist =
      typeof parsed.cameraDistance === 'number' && Number.isFinite(parsed.cameraDistance)
        ? Math.max(0.75, Math.min(1.65, parsed.cameraDistance))
        : 1.0;

    const validQuality: GraphicsQuality =
      parsed.quality === 'low' ||
      parsed.quality === 'medium' ||
      parsed.quality === 'high' ||
      parsed.quality === 'ultra'
        ? parsed.quality
        : defaults.quality;
    const resScale =
      typeof parsed.resolutionScale === 'number' && Number.isFinite(parsed.resolutionScale)
        ? Math.max(0.65, Math.min(1.5, parsed.resolutionScale))
        : defaults.resolutionScale;
    const drawDist =
      typeof parsed.drawDistance === 'number' && Number.isFinite(parsed.drawDistance)
        ? Math.max(550, Math.min(1650, parsed.drawDistance))
        : defaults.drawDistance;

    return {
      ...defaults,
      ...parsed,
      quality: validQuality,
      resolutionScale: resScale,
      drawDistance: drawDist,
      shadowsEnabled:
        typeof parsed.shadowsEnabled === 'boolean'
          ? parsed.shadowsEnabled
          : defaults.shadowsEnabled,
      effectsEnabled:
        typeof parsed.effectsEnabled === 'boolean'
          ? parsed.effectsEnabled
          : defaults.effectsEnabled,
      fuelL: savedFuel,
      cameraDistance: camDist,
      vehicle: {
        ...defaults.vehicle,
        ...(parsed.vehicle || {}),
      },
      discoveredLandmarks: Array.isArray(parsed.discoveredLandmarks)
        ? parsed.discoveredLandmarks
        : [],
      bestTimes:
        parsed.bestTimes && typeof parsed.bestTimes === 'object'
          ? parsed.bestTimes
          : {},
      friendships:
        parsed.friendships && typeof parsed.friendships === 'object'
          ? parsed.friendships
          : {},
      finesOwed:
        typeof parsed.finesOwed === 'number' && Number.isFinite(parsed.finesOwed)
          ? Math.max(0, parsed.finesOwed)
          : 0,
      visitedBusinesses: Array.isArray(parsed.visitedBusinesses)
        ? parsed.visitedBusinesses
        : [],
      bankLastClaimMs:
        typeof parsed.bankLastClaimMs === 'number' ? parsed.bankLastClaimMs : 0,
      permitClaimed: Boolean(parsed.permitClaimed),
      socialNetworkCount:
        typeof parsed.socialNetworkCount === 'number' ? parsed.socialNetworkCount : 0,
      investigationsSolved:
        typeof parsed.investigationsSolved === 'number' ? parsed.investigationsSolved : 0,
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function clearSaveData(): SaveData {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return createDefaultSave();
}
