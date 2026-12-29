import { VEHICLE_SPECS } from './lifeSimData';
import { GraphicsQuality, PhoneThemeId, SaveData, WeatherMode } from './types';

const STORAGE_KEY = 'ampere_indian_open_world_save_v2';
const LEGACY_STORAGE_KEY = 'skyline_flying_city_save_v1';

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
    credits: 12500,
    distanceKm: 0,
    fuelL: 60,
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
    timeOfDay: 10.5,
    weather: 'clear' as WeatherMode,
    muted: false,
    soundVolume: 0.85,
    showTouchControls: detectDefaultTouch(),
    cameraDistance: 1.0,
    friendships: {},
    finesOwed: 0,
    visitedBusinesses: [],
    bankLastClaimMs: 0,
    permitClaimed: false,
    socialNetworkCount: 0,
    investigationsSolved: 0,
    language: 'en',
    voiceEnabled: true,
    notificationsEnabled: true,
    phoneTheme: 'midnight',
    shoppingList: [
      { id: 'shop_1', label: 'Jasmine Garland (மல்லிகை பூ)', category: 'Flowers', done: false },
      { id: 'shop_2', label: 'Degree Filter Coffee Powder', category: 'Groceries', done: false },
      { id: 'shop_3', label: 'Fresh Vegetables (Palavara)', category: 'Groceries', done: false },
      { id: 'shop_4', label: 'Wedding Gift Sweet Box', category: 'Sweets', done: false },
    ],
    phoneMessages: [
      {
        id: 'msg_init_1',
        contactId: 'amma_family',
        sender: 'contact',
        textEn: 'Welcome to AMPERE! Drive safely and drop by the Kalyana Mandapam wedding reception later.',
        textTa: 'வணக்கம்! பாதுகாப்பாகப் பயணியுங்கள். மாலை திருமண மண்டப வரவேற்புக்கு வந்துவிடுங்கள்!',
        timestampMs: Date.now() - 360000,
        unread: true,
      },
      {
        id: 'msg_init_2',
        contactId: 'karthik_friend',
        sender: 'contact',
        textEn: 'Bro, meet me near Kaveri Tech Park or Central Mall whenever you are free!',
        textTa: 'மச்சி, நேரம் கிடைத்தால் காவேரி டெக் பார்க் அல்லது மால் பக்கம் வா!',
        timestampMs: Date.now() - 180000,
        unread: true,
      },
    ],
    savedContacts: [],
    recentDestinations: [],
    ownedHomes: ['home_midtown'],
    hotelBooking: null,
    restaurantOrders: [],
    activeWaypoint: null,
    eventTheme: 'tvk',
    hunger: 92,
    stamina: 95,
    inventory: [
      { id: 'inv_chai', name: 'Filter Coffee', category: 'food', qty: 2, valueInr: 35 },
      { id: 'inv_flowers', name: 'Jasmine Garland', category: 'gift', qty: 1, valueInr: 120 },
    ],
    jobsCompleted: 0,
    activeCompanionId: null,
    musicEnabled: true,
    musicVolume: 0.55,
    steeringStyle: detectDefaultTouch() ? 'wheel' : 'joystick',
    bankINR: 25000,
    malaiWorn: false,
    irumudiCollected: false,
    alagarVisited: false,
    sabarimalaiCompleted: false,
    dayCount: 1,
    yearCount: 1,
    electionYear: 4,
    rulingParty: 'tvk',
    reputation: 10,
    playerHealth: 100,
    flatTire: false,
    engineDead: false,
    petrolCanLiters: 0,
    activeNews: [
      {
        id: 'news_init_1',
        titleEn: 'Clear skies over Trichy & Vayalur paddy roads today',
        titleTa: 'இன்று திருச்சி மற்றும் வயலூர் பகுதிகளில் தெளிவான வானிலை',
        category: 'weather',
        timestampMs: Date.now() - 120000,
      },
      {
        id: 'news_init_2',
        titleEn: 'IPL Night Match & Concert preparations underway in East Zone',
        titleTa: 'கிழக்கு மண்டலத்தில் IPL போட்டி மற்றும் இசை நிகழ்ச்சி ஏற்பாடுகள் தீவிரம்',
        category: 'sports',
        timestampMs: Date.now() - 60000,
      },
    ],
    transactionLog: [
      {
        id: 'tx_init_1',
        label: 'Opening Bank Balance',
        amountInr: 12500,
        category: 'bank',
        timestampMs: Date.now() - 360000,
      },
    ],
    activeVehicleId: 'aether_s9',
    ownedVehicleIds: VEHICLE_SPECS.map((v) => v.id),
    vehicleFuels: Object.fromEntries(VEHICLE_SPECS.map((v) => [v.id, v.tankCapacityL])),
    vehicleConditions: Object.fromEntries(VEHICLE_SPECS.map((v) => [v.id, 100])),
    engineOn: true,
    savedActiveJob: null,
    completedJobHistory: [],
    jobCooldowns: {},
    claimedJobRunIds: [],
    savedCarPos: null,
    savedPlayerPos: null,
    savedIsWalking: false,
  };
}

export function loadSaveData(): SaveData {
  const defaults = createDefaultSave();
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const validActiveVehId =
      typeof parsed.activeVehicleId === 'string' &&
      VEHICLE_SPECS.some((v) => v.id === parsed.activeVehicleId)
        ? parsed.activeVehicleId
        : 'aether_s9';
    const activeSpec =
      VEHICLE_SPECS.find((v) => v.id === validActiveVehId) ?? VEHICLE_SPECS[0];
    const sanitizedFuels: Record<string, number> = {};
    const sanitizedConds: Record<string, number> = {};
    for (const v of VEHICLE_SPECS) {
      const rawFuel = parsed.vehicleFuels?.[v.id];
      if (typeof rawFuel === 'number' && Number.isFinite(rawFuel)) {
        sanitizedFuels[v.id] = Math.max(0, Math.min(v.tankCapacityL, rawFuel));
      } else if (v.id === validActiveVehId && typeof parsed.fuelL === 'number' && Number.isFinite(parsed.fuelL)) {
        sanitizedFuels[v.id] = Math.max(0, Math.min(v.tankCapacityL, parsed.fuelL));
      } else {
        sanitizedFuels[v.id] = v.tankCapacityL;
      }
      const rawCond = parsed.vehicleConditions?.[v.id];
      sanitizedConds[v.id] =
        typeof rawCond === 'number' && Number.isFinite(rawCond)
          ? Math.max(0, Math.min(100, rawCond))
          : 100;
    }
    const savedFuel = sanitizedFuels[activeSpec.id];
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
    const validTheme: PhoneThemeId =
      parsed.phoneTheme === 'obsidian' || parsed.phoneTheme === 'sunrise'
        ? parsed.phoneTheme
        : 'midnight';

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
      soundVolume:
        typeof parsed.soundVolume === 'number' && Number.isFinite(parsed.soundVolume)
          ? Math.max(0, Math.min(1, parsed.soundVolume))
          : defaults.soundVolume,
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
      language: parsed.language === 'ta' ? 'ta' : 'en',
      voiceEnabled:
        typeof parsed.voiceEnabled === 'boolean' ? parsed.voiceEnabled : true,
      notificationsEnabled:
        typeof parsed.notificationsEnabled === 'boolean' ? parsed.notificationsEnabled : true,
      phoneTheme: validTheme,
      shoppingList: Array.isArray(parsed.shoppingList)
        ? parsed.shoppingList
        : defaults.shoppingList,
      phoneMessages: Array.isArray(parsed.phoneMessages)
        ? parsed.phoneMessages
        : defaults.phoneMessages,
      savedContacts: Array.isArray(parsed.savedContacts) ? parsed.savedContacts : [],
      recentDestinations: Array.isArray(parsed.recentDestinations)
        ? parsed.recentDestinations
        : [],
      ownedHomes: Array.isArray(parsed.ownedHomes) && parsed.ownedHomes.length > 0
        ? parsed.ownedHomes
        : defaults.ownedHomes,
      hotelBooking: parsed.hotelBooking ?? null,
      restaurantOrders: Array.isArray(parsed.restaurantOrders)
        ? parsed.restaurantOrders
        : [],
      activeWaypoint: parsed.activeWaypoint ?? null,
      eventTheme:
        parsed.eventTheme === 'dmk' ||
        parsed.eventTheme === 'bjp' ||
        parsed.eventTheme === 'aiadmk'
          ? parsed.eventTheme
          : 'tvk',
      // Always lock natural day/night cycle ON
      autoCycleTime: true,
      hunger:
        typeof parsed.hunger === 'number' && Number.isFinite(parsed.hunger)
          ? Math.max(0, Math.min(100, parsed.hunger))
          : 92,
      stamina:
        typeof parsed.stamina === 'number' && Number.isFinite(parsed.stamina)
          ? Math.max(0, Math.min(100, parsed.stamina))
          : 95,
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : defaults.inventory,
      jobsCompleted:
        typeof parsed.jobsCompleted === 'number' && Number.isFinite(parsed.jobsCompleted)
          ? Math.max(0, parsed.jobsCompleted)
          : 0,
      activeCompanionId:
        typeof parsed.activeCompanionId === 'string' ? parsed.activeCompanionId : null,
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
      musicVolume:
        typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : 0.55,
      steeringStyle:
        parsed.steeringStyle === 'wheel' || parsed.steeringStyle === 'arrows'
          ? parsed.steeringStyle
          : defaults.steeringStyle,
      bankINR:
        typeof parsed.bankINR === 'number' && Number.isFinite(parsed.bankINR)
          ? Math.max(0, parsed.bankINR)
          : 25000,
      malaiWorn: Boolean(parsed.malaiWorn),
      irumudiCollected: Boolean(parsed.irumudiCollected),
      alagarVisited: Boolean(parsed.alagarVisited),
      sabarimalaiCompleted: Boolean(parsed.sabarimalaiCompleted),
      dayCount:
        typeof parsed.dayCount === 'number' && Number.isFinite(parsed.dayCount)
          ? Math.max(1, Math.floor(parsed.dayCount))
          : 1,
      yearCount:
        typeof parsed.yearCount === 'number' && Number.isFinite(parsed.yearCount)
          ? Math.max(1, Math.floor(parsed.yearCount))
          : 1,
      electionYear:
        typeof parsed.electionYear === 'number' && Number.isFinite(parsed.electionYear)
          ? Math.max(4, Math.floor(parsed.electionYear))
          : 4,
      rulingParty:
        parsed.rulingParty === 'dmk' ||
        parsed.rulingParty === 'bjp' ||
        parsed.rulingParty === 'aiadmk' ||
        parsed.rulingParty === 'ntk' ||
        parsed.rulingParty === 'tvk'
          ? parsed.rulingParty
          : 'tvk',
      reputation:
        typeof parsed.reputation === 'number' && Number.isFinite(parsed.reputation)
          ? Math.max(-100, Math.min(100, Math.round(parsed.reputation)))
          : 10,
      playerHealth:
        typeof parsed.playerHealth === 'number' && Number.isFinite(parsed.playerHealth)
          ? Math.max(20, Math.min(100, Math.round(parsed.playerHealth)))
          : 100,
      flatTire: Boolean(parsed.flatTire),
      engineDead: Boolean(parsed.engineDead),
      petrolCanLiters:
        typeof parsed.petrolCanLiters === 'number' && Number.isFinite(parsed.petrolCanLiters)
          ? Math.max(0, Math.min(5, parsed.petrolCanLiters))
          : 0,
      activeNews: Array.isArray(parsed.activeNews) ? parsed.activeNews.slice(0, 18) : defaults.activeNews,
      transactionLog: Array.isArray(parsed.transactionLog)
        ? parsed.transactionLog.slice(0, 30)
        : defaults.transactionLog,
      activeVehicleId: validActiveVehId,
      ownedVehicleIds:
        Array.isArray(parsed.ownedVehicleIds) && parsed.ownedVehicleIds.length > 0
          ? Array.from(new Set([...parsed.ownedVehicleIds, 'aether_s9']))
          : defaults.ownedVehicleIds,
      vehicleFuels: sanitizedFuels,
      vehicleConditions: sanitizedConds,
      engineOn:
        typeof parsed.engineOn === 'boolean' ? parsed.engineOn && savedFuel > 0.05 : savedFuel > 0.05,
      savedActiveJob:
        parsed.savedActiveJob &&
        typeof parsed.savedActiveJob === 'object' &&
        parsed.savedActiveJob.job?.id
          ? parsed.savedActiveJob
          : null,
      completedJobHistory: Array.isArray(parsed.completedJobHistory)
        ? parsed.completedJobHistory.slice(0, 40)
        : [],
      jobCooldowns:
        parsed.jobCooldowns && typeof parsed.jobCooldowns === 'object'
          ? parsed.jobCooldowns
          : {},
      claimedJobRunIds: Array.isArray(parsed.claimedJobRunIds)
        ? parsed.claimedJobRunIds.slice(-80)
        : [],
      savedCarPos:
        parsed.savedCarPos &&
        Number.isFinite(parsed.savedCarPos.x) &&
        Number.isFinite(parsed.savedCarPos.z)
          ? {
              x: parsed.savedCarPos.x,
              y: Number.isFinite(parsed.savedCarPos.y) ? parsed.savedCarPos.y : 0.06,
              z: parsed.savedCarPos.z,
              yaw: Number.isFinite(parsed.savedCarPos.yaw) ? parsed.savedCarPos.yaw : 0,
            }
          : null,
      savedPlayerPos:
        parsed.savedPlayerPos &&
        Number.isFinite(parsed.savedPlayerPos.x) &&
        Number.isFinite(parsed.savedPlayerPos.z)
          ? {
              x: parsed.savedPlayerPos.x,
              y: Number.isFinite(parsed.savedPlayerPos.y) ? parsed.savedPlayerPos.y : 0.06,
              z: parsed.savedPlayerPos.z,
              yaw: Number.isFinite(parsed.savedPlayerPos.yaw) ? parsed.savedPlayerPos.yaw : 0,
            }
          : null,
      savedIsWalking: Boolean(parsed.savedIsWalking),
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
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return createDefaultSave();
}
