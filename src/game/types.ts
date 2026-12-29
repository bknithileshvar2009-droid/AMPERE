export type GamePhase = 'loading' | 'title' | 'playing' | 'paused' | 'garage';

export type VehicleMode = 'drive' | 'hover' | 'flight';

export type CameraMode = 'third' | 'cockpit' | 'cinematic';

export type WeatherMode = 'clear' | 'cloudy' | 'rain' | 'storm';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type PaintFinish = 'gloss' | 'satin' | 'matte';

export type AppLanguage = 'en' | 'ta';

export type SmartphoneAppId =
  | 'home'
  | 'gps'
  | 'contacts'
  | 'calls'
  | 'messages'
  | 'house'
  | 'shopping'
  | 'hotels'
  | 'restaurants'
  | 'jobs'
  | 'companion'
  | 'news'
  | 'bank'
  | 'garage'
  | 'settings';

export interface NewsItem {
  id: string;
  titleEn: string;
  titleTa: string;
  category: 'traffic' | 'weather' | 'crime' | 'sports' | 'event' | 'power';
  timestampMs: number;
}

export interface TransactionEntry {
  id: string;
  label: string;
  amountInr: number; // positive = income, negative = expense
  category: 'fuel' | 'shop' | 'job' | 'fine' | 'hospital' | 'repair' | 'ritual' | 'bank';
  timestampMs: number;
}

export interface BlockedZone {
  id: string;
  label: string;
  x: number;
  z: number;
  radius: number;
  kind: 'rally' | 'flood' | 'shoot' | 'roadblock' | 'protest' | 'accident';
}

export type SteeringStyle = 'joystick' | 'wheel' | 'arrows';

export type MusicSlotId =
  | 'none'
  | 'singam_chase'
  | 'pokkiri_trouble'
  | 'katti_pudi_job'
  | 'taxi_ride'
  | 'construction_work'
  | 'underground_run'
  | 'romance_theme'
  | 'temple_ambience'
  | 'ayyappa_chant'
  | 'tvk_vijay'
  | 'ntk_seeman'
  | 'ntk_saattai'
  | 'dmk_stalin'
  | 'admk_meeting'
  | 'adhi_live'
  | 'anirudh_live'
  | 'ipl_crowd';

export type JobCategory = 'legal' | 'risky' | 'underground';

export type FuelType = 'petrol' | 'diesel';

export type VehicleArchetypeId =
  | 'koenigsegg_jesko'
  | 'f1_racer'
  | 'tesla_cyber'
  | 'rolls_royce_phantom';

export type TeslaVariant = 'cybertruck' | 'roadster';

export type EngineSoundMode = 'v8_twin' | 'f1_v10' | 'electric_arc' | 'v12_luxury';

export interface VehicleSpec {
  id: string;
  name: string;
  tamilName: string;
  brand: string;
  tagline: string;
  priceInr: number;
  fuelType: FuelType;
  tankCapacityL: number;
  idleBurnPerSec: number;
  driveBurnPerSec: number;
  topSpeedKmh: number;
  canFly: boolean;
  accelRating: number;
  handlingRating: number;
  durabilityRating: number;
  accelMultiplier: number;
  turnRateMultiplier: number;
  brakeMultiplier: number;
  durabilityMultiplier: number;
  massScale: number;
  hoverStyleLabel: string;
  flameHex: string;
  hoverColorHex: string;
  engineSoundMode: EngineSoundMode;
  soundPitchMul: number;
  zeroBounce?: boolean;
  glbFilename?: string;
  glbRepo?: 'glb-files' | 'amperetemples';
  vehicleCategory?: 'car' | 'bike' | 'aircraft';
  isTwoWheeler?: boolean;
}

export interface CompletedJobRecord {
  runId: string;
  jobId: string;
  title: string;
  payInr: number;
  tipInr: number;
  completedAtMs: number;
}

export interface JobDef {
  id: string;
  title: string;
  tamilTitle: string;
  category: JobCategory;
  payInr: number;
  tipBonusInr: number;
  pickupName: string;
  pickupX: number;
  pickupZ: number;
  dropoffName: string;
  dropoffX: number;
  dropoffZ: number;
  wantedRisk: number; // 0..3 stars added if caught / risky
  musicSlot: MusicSlotId;
  description: string;
  durationSec: number;
  providerName?: string;
  providerRole?: string;
  cooldownSec?: number;
  requiredVehicleType?: 'any' | 'car' | 'auto' | 'bus' | 'truck';
}

export interface JobOfferState {
  job: JobDef;
  providerName: string;
  onCooldownSec: number;
}

export interface ActiveJobState {
  runId: string;
  job: JobDef;
  stage: 'pickup' | 'dropoff';
  timeLeftSec: number;
  distanceM: number;
  atDestination?: boolean;
  providerName?: string;
}

export type RelationshipTier = 'Stranger' | 'Friend' | 'Close Friend' | 'Partner';

export interface InventoryItem {
  id: string;
  name: string;
  category: 'food' | 'gift' | 'grocery' | 'gadget' | 'clothes';
  qty: number;
  valueInr?: number;
  relBonus?: number;
}

export interface ReactionToast {
  speaker: string;
  textEn: string;
  textTa: string;
  timestampMs: number;
}

export type EventThemeId = 'tvk' | 'dmk' | 'bjp' | 'aiadmk' | 'ntk';

export type MissionId =
  | 'free'
  | 'downtown'
  | 'spire'
  | 'vertiport'
  | 'pilgrimage'
  | 'film_shoot'
  | 'investigation'
  | 'emergency_rescue'
  | 'event_evacuation';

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
  malayalamLine?: string;
  tamilLine?: string;
}

export interface NpcDialogueChoice {
  id: string;
  label: string;
  sublabel?: string;
  tone: 'neutral' | 'bargain' | 'buy' | 'temple' | 'info' | 'support';
}

export type PhoneThemeId = 'midnight' | 'obsidian' | 'sunrise';

export type ShoppingCategory = 'Groceries' | 'Flowers' | 'Fuel & Car' | 'Sweets' | 'Other';

export interface ShoppingItem {
  id: string;
  label: string;
  category: ShoppingCategory;
  done: boolean;
}

export interface PhoneMessage {
  id: string;
  contactId: string;
  sender: 'player' | 'contact';
  textEn: string;
  textTa: string;
  timestampMs: number;
  unread?: boolean;
}

export interface SavedContactEntry {
  id: string;
  name: string;
  tamilName?: string;
  roleLabel: string;
  phoneNumber: string;
  district: string;
  x: number;
  z: number;
  npcId?: string;
}

export interface HotelBooking {
  hotelId: string;
  hotelName: string;
  roomId: string;
  roomName: string;
  ratePerNight: number;
  checkedInAtMs: number;
}

export interface RestaurantOrder {
  id: string;
  restaurantName: string;
  itemsSummary: string;
  totalCr: number;
  status: 'Preparing' | 'Out for Delivery' | 'Delivered';
  createdAtMs: number;
}

export interface ActiveCallState {
  contactId: string;
  name: string;
  tamilName: string;
  roleLabel: string;
  direction: 'outgoing' | 'incoming';
  status: 'ringing' | 'connected' | 'ended';
  durationSec: number;
  lineEn: string;
  lineTa: string;
  role: NpcRole | 'hotel' | 'dispatcher' | 'wedding';
}

export interface GpsWaypoint {
  id: string;
  label: string;
  tamilLabel?: string;
  x: number;
  z: number;
  category?: string;
}

export interface MeetupTask {
  id: string;
  friendName: string;
  destinationName: string;
  x: number;
  z: number;
  phase: 'going_to_friend' | 'dropping_off' | 'done';
  message: string;
}

export interface VideoScreenHudState {
  id: string;
  locationName: string;
  channelTitle: string;
  tamilTitle: string;
  playing: boolean;
  distanceM: number;
}

export interface NpcInteractionState {
  profile: NpcProfile;
  friendship: number; // 0..100
  relationLabel: 'New' | 'Acquaintance' | 'Friend' | 'Partner';
  scheduleLabel: string;
  lastReply: string | null;
  tamilLine?: string | null;
  malayalamLine?: string | null;
  memoryNote?: string | null;
  choices: NpcDialogueChoice[];
  negotiatedPrice?: number | null;
  contactSaved?: boolean;
  speechStatus?: string | null;
}

export interface ExploreSiteDef {
  id: string;
  name: string;
  tamilName: string;
  kind: 'temple' | 'market' | 'marriage_hall';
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
  wantedLevel: number; // 0..5 (4-5 triggers Singam Special Officer!)
  reason: string | null;
  speedLimitKmh: number;
  fineAmount: number;
  alertTimer: number;
  totalFines: number;
  radioMessage: string | null;
  singamActive?: boolean;
  encounterActive?: boolean;
  violationCount?: number;
  arrestProgress?: number; // 0..100 when boxed in & stopped
  escapeCooldownSec?: number; // seconds left out of sight to clear wanted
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
  soundVolume: number; // 0..1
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
  // AMPERE Smartphone & Life Sim persistence
  language: AppLanguage;
  voiceEnabled: boolean;
  notificationsEnabled: boolean;
  phoneTheme: PhoneThemeId;
  shoppingList: ShoppingItem[];
  phoneMessages: PhoneMessage[];
  savedContacts: SavedContactEntry[];
  recentDestinations: GpsWaypoint[];
  ownedHomes: string[];
  hotelBooking: HotelBooking | null;
  restaurantOrders: RestaurantOrder[];
  activeWaypoint: GpsWaypoint | null;
  eventTheme: EventThemeId;
  // AMPERE INR Economy, Vitals, Jobs, Companions & Controls
  hunger: number; // 0..100
  stamina: number; // 0..100
  inventory: InventoryItem[];
  jobsCompleted: number;
  activeCompanionId: string | null;
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  steeringStyle: SteeringStyle;
  // Pilgrimage, Economy Bank & 4-Year Election Cycle
  bankINR: number;
  malaiWorn: boolean;
  irumudiCollected: boolean;
  alagarVisited: boolean;
  sabarimalaiCompleted: boolean;
  dayCount: number;
  yearCount: number;
  electionYear: number;
  rulingParty: EventThemeId;
  // Living Economy, Reputation, Breakdowns & Smartphone Feed
  reputation: number; // -100..+100
  playerHealth: number; // 0..100
  flatTire: boolean;
  engineDead: boolean;
  petrolCanLiters: number; // 0, 2, or 5
  activeNews: NewsItem[];
  transactionLog: TransactionEntry[];
  // Per-vehicle fuel, engine, door/player position & persistent job system
  activeVehicleId: string;
  teslaVariant: TeslaVariant;
  ownedVehicleIds: string[];
  vehicleFuels: Record<string, number>;
  vehicleConditions: Record<string, number>;
  engineOn: boolean;
  savedActiveJob: ActiveJobState | null;
  completedJobHistory: CompletedJobRecord[];
  jobCooldowns: Record<string, number>;
  claimedJobRunIds: string[];
  savedCarPos: { x: number; y: number; z: number; yaw: number } | null;
  savedPlayerPos: { x: number; y: number; z: number; yaw: number } | null;
  savedIsWalking: boolean;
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
  district?: string;
  description?: string;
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
  kind:
    | 'landmark'
    | 'pad'
    | 'fuel'
    | 'checkpoint'
    | 'business'
    | 'temple'
    | 'beach'
    | 'hill'
    | 'police'
    | 'market'
    | 'marriage_hall'
    | 'bus'
    | 'rail'
    | 'event'
    | 'ambulance'
    | 'house'
    | 'vayalur'
    | 'church'
    | 'mosque'
    | 'concert'
    | 'stadium'
    | 'protest'
    | 'showroom'
    | 'airport'
    | 'accident';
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
  soundVolume: number;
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
  // Walking / Temple, Market & Marriage Hall exploration state
  isWalking: boolean;
  nearExploreSite: ExploreSiteDef | null;
  activeExploreSite: ExploreSiteDef | null;
  nearBell: boolean;
  nearSanctum: boolean;
  // AMPERE Smartphone, Tamil Voice, Social, Video & Public Events
  language: AppLanguage;
  voiceEnabled: boolean;
  notificationsEnabled: boolean;
  phoneTheme: PhoneThemeId;
  shoppingList: ShoppingItem[];
  phoneMessages: PhoneMessage[];
  unreadMessages: number;
  savedContacts: SavedContactEntry[];
  recentDestinations: GpsWaypoint[];
  ownedHomes: string[];
  hotelBooking: HotelBooking | null;
  restaurantOrders: RestaurantOrder[];
  activeCall: ActiveCallState | null;
  activeWaypoint: GpsWaypoint | null;
  waypointDistM: number | null;
  activeMeetup: MeetupTask | null;
  nearVideoScreen: VideoScreenHudState | null;
  nearEventGround: boolean;
  eventTheme: EventThemeId;
  friendships: Record<string, number>;
  // AMPERE INR Economy, Jobs, Companions, Rally Panic & Audio
  hunger: number;
  stamina: number;
  inventory: InventoryItem[];
  jobsCompleted: number;
  activeJob: ActiveJobState | null;
  activeCompanionId: string | null;
  activeCompanionName: string | null;
  activeCompanionTier: RelationshipTier | null;
  musicEnabled: boolean;
  musicVolume: number;
  activeMusicSlot: MusicSlotId;
  activeMusicSource: 'mp3' | 'synth' | 'none';
  steeringStyle: SteeringStyle;
  reactionToast: ReactionToast | null;
  rallyPanicActive: boolean;
  nearJobMarker: JobDef | null;
  // Pilgrimage, Election Cycle & Special Events
  malaiWorn: boolean;
  irumudiCollected: boolean;
  sabarimalaiCompleted: boolean;
  dayCount: number;
  yearCount: number;
  electionYear: number;
  rulingParty: EventThemeId;
  activeEventLabel: string | null;
  nearConcertArena: boolean;
  nearCricketStadium: boolean;
  nearSabarimalaiGate: boolean;
  nearAlagarTemple: boolean;
  tamilVoiceAvailable: boolean;
  // Living Economy, Breakdowns, Weather & Recovery
  reputation: number;
  playerHealth: number;
  flatTire: boolean;
  engineDead: boolean;
  petrolCanLiters: number;
  wetFactor: number;
  floodedRoad: boolean;
  stormPausedEvents: boolean;
  lawyerAvailable: boolean;
  disguiseActive: boolean;
  hospitalRecoveryActive: boolean;
  hospitalRecoveryBill: number;
  activeNews: NewsItem[];
  transactionLog: TransactionEntry[];
  blockedZones: BlockedZone[];
  // Repaired Vehicle, Fuel Bunk, Door & Job System HUD state
  activeVehicle: VehicleSpec;
  teslaVariant: TeslaVariant;
  ownedVehicles: VehicleSpec[];
  vehicleFuels: Record<string, number>;
  engineOn: boolean;
  doorState: 'closed' | 'opening' | 'open' | 'closing';
  nearVehicleToEnter: boolean;
  nearFuelPump: boolean;
  fuelPanelOpen: boolean;
  fuelTxBusy: boolean;
  petrolPricePerL: number;
  dieselPricePerL: number;
  jobOffer: JobOfferState | null;
  jobMenuOpen: boolean;
  completedJobHistory: CompletedJobRecord[];
  jobCooldowns: Record<string, number>;
  nearAtm: boolean;
  nearHouseEntrance: boolean;
  interactPrompt: { label: string; keyHint: string; kind: string } | null;
  // 3D Warehouse Indian Petrol Pump & Animated Refuelling Sequence
  petrolModelStatus: 'loading' | 'loaded' | 'error';
  refuelStage: 'idle' | 'nozzle_pickup' | 'nozzle_inserted' | 'pumping' | 'returning_nozzle' | 'payment' | 'done';
  liveRefuelLitres: number;
  liveRefuelCostInr: number;
  liveRefuelFuelType: FuelType;
  nearAttendant: { name: string; role: string; stationName: string; lineEn: string; lineTa: string } | null;
  // Real Sabarimala Pilgrimage Progress & Devotional Visit Mode
  pilgrimageStage: string | null;
  devotionalMode: boolean;
  nearPilgrimFacility: {
    kind: 'bus_pamba' | 'bus_city' | 'water' | 'annadanam' | 'prasadam';
    label: string;
  } | null;
  // Multiplayer Identity, Showrooms, Live Events, Protests & Walk Enhancements
  onlinePlayersCount: number;
  playerProfile: { playerId: string; name: string; numberPlate: string } | null;
  showroomPrompt: { showroomId: string; showroomName: string; vehicle: VehicleSpec; owned: boolean } | null;
  protestAlert: { locationName: string; x: number; z: number } | null;
  vipEventAlert: { label: string; x: number; z: number } | null;
  policeChopperActive: boolean;
  walkSprinting: boolean;
}

export interface ControlState {
  steer: number; // -1 (right) .. 1 (left)
  throttle: number; // 0..1
  brake: number; // 0..1
  altitudeInput: number; // -1 descend .. +1 ascend
  boost: boolean;
  handbrake?: boolean;
  // Touch overrides
  touchSteer: number;
  touchThrottle: number;
  touchBrake: number;
  touchReverse: number;
  touchAltitude: number;
  touchBoost: boolean;
  touchHandbrake?: boolean;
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
