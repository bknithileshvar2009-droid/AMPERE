export type GamePhase = 'loading' | 'title' | 'playing' | 'paused' | 'garage';

export type VehicleMode = 'drive' | 'hover' | 'flight';

export type CameraMode = 'third' | 'cockpit' | 'cinematic';

export type WeatherMode = 'clear' | 'cloudy' | 'rain' | 'storm';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type PaintFinish = 'gloss' | 'satin' | 'matte';

export type MissionId =
  | 'free'
  | 'downtown'
  | 'spire'
  | 'vertiport'
  | 'pilgrimage'
  | 'film_shoot'
  | 'investigation';

export const FUEL_CAPACITY_L = 600;
export const LOW_FUEL_PCT = 20;

export type BusinessType =
  | 'restaurant'
  | 'bakery'
  | 'hotel'
  | 'mall'
  | 'bank'
  | 'hospital'
  | 'office'
  | 'government'
  | 'garage'
  | 'fuel';

export interface BusinessAction {
  id: string;
  label: string;
  cost: number;
  effectLabel: string;
}

export interface BusinessDef {
  id: string;
  name: string;
  subtitle: string;
  type: BusinessType;
  x: number;
  y: number;
  z: number;
  radius: number;
  district: string;
  interiorTheme: string;
  actions: BusinessAction[];
}

export type NpcRole =
  | 'pedestrian'
  | 'businessman'
  | 'construction'
  | 'shopkeeper'
  | 'restaurant'
  | 'police'
  | 'traffic_police'
  | 'doctor'
  | 'teacher'
  | 'student'
  | 'delivery'
  | 'tourist'
  | 'pilgrim'
  | 'film_crew'
  | 'assistance'
  | 'priest'
  | 'musician'
  | 'volunteer'
  | 'fish_vendor'
  | 'veg_vendor'
  | 'fruit_vendor'
  | 'flower_vendor'
  | 'wholesale';

export interface NpcProfile {
  id: string;
  name: string;
  role: NpcRole;
  roleLabel: string;
  district: string;
  greeting: string;
  tip: string;
}

export interface NpcDialogueChoice {
  id: string;
  label: string;
  sublabel?: string;
  tone: 'neutral' | 'bargain' | 'buy' | 'temple' | 'info' | 'support';
}

export interface NpcInteractionState {
  profile: NpcProfile;
  friendship: number; // 0..100
  relationLabel: 'New' | 'Acquaintance' | 'Friend' | 'Partner';
  lastReply: string | null;
  tamilLine?: string | null;
  memoryNote?: string | null;
  choices: NpcDialogueChoice[];
  negotiatedPrice?: number | null;
}

export interface ExploreSiteDef {
  id: string;
  name: string;
  tamilName: string;
  kind: 'temple' | 'market';
  entranceX: number;
  entranceZ: number;
  entranceRadius: number;
  walkSpawnX: number;
  walkSpawnY: number;
  walkSpawnZ: number;
  walkSpawnYaw: number;
  bellX?: number;
  bellY?: number;
  bellZ?: number;
  sanctumX?: number;
  sanctumZ?: number;
  hoursLabel: string;
}

export interface PoliceState {
  wanted: boolean;
  reason: string | null;
  speedLimitKmh: number;
  fineAmount: number;
  alertTimer: number;
  totalFines: number;
}

export interface VehicleCustomization {
  paintHex: string;
  finish: PaintFinish;
  accentHex: string;
  rimStyle: 'turbine' | 'blade' | 'aero';
  speedLevel: number; // 0-3
  batteryLevel: number; // 0-3 (fuel efficiency!)
  armorLevel: number; // 0-3
}

export interface SaveData {
  credits: number;
  distanceKm: number;
  fuelL: number;
  checkpointsTotal: number;
  discoveredLandmarks: string[];
  bestTimes: Record<string, number>;
  vehicle: VehicleCustomization;
  quality: GraphicsQuality;
  resolutionScale: number; // 0.65..1.5
  drawDistance: number; // 550..1650
  shadowsEnabled: boolean;
  effectsEnabled: boolean;
  autoCycleTime: boolean;
  timeOfDay: number; // 0..24
  weather: WeatherMode;
  muted: boolean;
  showTouchControls: boolean;
  cameraDistance: number; // 0.75..1.65
  // Indian Open World progress
  friendships: Record<string, number>;
  finesOwed: number;
  visitedBusinesses: string[];
  bankLastClaimMs: number;
  permitClaimed: boolean;
  socialNetworkCount: number;
  investigationsSolved: number;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  kind: 'building' | 'pillar' | 'tunnelWall' | 'roof';
}

export interface LandingPad {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface FuelStationDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  pricePerL: number;
}

export interface LandmarkDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface TunnelVolume {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  ceilingY: number;
}

export interface CheckpointDef {
  x: number;
  y: number;
  z: number;
  radius: number;
  kind: 'drive' | 'flight' | 'land';
  label: string;
}

export interface MissionDef {
  id: MissionId;
  name: string;
  subtitle: string;
  rewardCredits: number;
  checkpoints: CheckpointDef[];
}

export interface MapMarker {
  x: number;
  z: number;
  kind: 'landmark' | 'pad' | 'fuel' | 'checkpoint' | 'business' | 'temple' | 'beach' | 'hill' | 'police' | 'market';
  discovered?: boolean;
  label?: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  loadingProgress: number;
  loadingLabel: string;
  speedKmh: number;
  altitudeM: number;
  fuelL: number;
  fuelCapacityL: number;
  fuelPct: number;
  lowFuelWarning: boolean;
  fuelEmpty: boolean;
  nearStationId: string | null;
  nearStationName: string | null;
  nearStationPrice: number;
  isRefueling: boolean;
  canRefuel: boolean;
  fullTankNotice: boolean;
  nearestFuelDist: number | null;
  battery: number; // kept for legacy / auxiliary power display
  integrity: number; // 0..100
  mode: VehicleMode;
  targetMode: VehicleMode;
  cameraMode: CameraMode;
  cameraDistance: number;
  headingRad: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  districtName: string;
  timeOfDay: number;
  weather: WeatherMode;
  isOnPad: boolean;
  padName: string | null;
  activeMission: MissionId;
  missionName: string;
  checkpointIndex: number;
  checkpointTotal: number;
  missionElapsed: number;
  nextCheckpointDist: number | null;
  nextCheckpointX: number | null;
  nextCheckpointZ: number | null;
  nextCheckpointLabel: string | null;
  missionBanner: string | null;
  credits: number;
  discoveredCount: number;
  totalLandmarks: number;
  isAutoLanding: boolean;
  isAutoTakingOff: boolean;
  throttleInput: number;
  boostActive: boolean;
  fpsWarning: boolean;
  vehicle: VehicleCustomization;
  quality: GraphicsQuality;
  resolutionScale: number;
  drawDistance: number;
  shadowsEnabled: boolean;
  effectsEnabled: boolean;
  autoCycleTime: boolean;
  muted: boolean;
  showTouchControls: boolean;
  discoveredLandmarks: string[];
  bestTimes: Record<string, number>;
  distanceKm: number;
  damageFlash: number;
  isWrecked: boolean;
  leftIndicator: boolean;
  rightIndicator: boolean;
  // Indian Open World live state
  nearBusiness: BusinessDef | null;
  openBusiness: BusinessDef | null;
  businessFeedback: string | null;
  nearNpc: NpcProfile | null;
  activeNpc: NpcInteractionState | null;
  police: PoliceState;
  friendsCount: number;
  socialNetworkCount: number;
  visitedBusinessCount: number;
  investigationsSolved: number;
  // Walking / Temple & Market exploration state
  isWalking: boolean;
  nearExploreSite: ExploreSiteDef | null;
  activeExploreSite: ExploreSiteDef | null;
  nearBell: boolean;
  nearSanctum: boolean;
}

export interface ControlState {
  steer: number; // -1 (right) .. 1 (left)
  throttle: number; // 0..1
  brake: number; // 0..1
  altitudeInput: number; // -1 descend .. +1 ascend
  boost: boolean;
  // Touch overrides
  touchSteer: number;
  touchThrottle: number;
  touchBrake: number;
  touchReverse: number;
  touchAltitude: number;
  touchBoost: boolean;
}

export interface PaintPreset {
  name: string;
  hex: string;
}

export const PAINT_PRESETS: PaintPreset[] = [
  { name: 'Glacier White', hex: '#d8dde3' },
  { name: 'Obsidian Black', hex: '#181c22' },
  { name: 'Titanium Silver', hex: '#8e97a4' },
  { name: 'Midnight Blue', hex: '#1d3658' },
  { name: 'Crimson Volt', hex: '#9b1c26' },
  { name: 'Graphite Slate', hex: '#3e4652' },
  { name: 'Emerald Dusk', hex: '#1f4d43' },
  { name: 'Champagne Gold', hex: '#b6a388' },
];

export const ACCENT_PRESETS: PaintPreset[] = [
  { name: 'Ion Cyan', hex: '#38bdf8' },
  { name: 'Solar Amber', hex: '#f59e0b' },
  { name: 'Ice White', hex: '#e2e8f0' },
  { name: 'Pulse Red', hex: '#ef4444' },
  { name: 'Emerald Arc', hex: '#34d399' },
];

export const UPGRADE_COSTS = [150, 350, 700];
