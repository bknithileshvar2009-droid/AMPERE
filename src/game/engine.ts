import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createAnimalSystem, AnimalSystem } from './animals';
import { SoundEngine } from './audio';
import { buildCity, CITY_LIMIT, CityWorld, ROAD_COORDS } from './city';
import {
  formatMemoryNote,
  getChoicesForNpc,
  NpcMemory,
  resolveDialogueChoice,
} from './dialogue';
import { createEnvironment, EnvironmentSystem } from './environment';
import {
  detectGlbRole,
  disposeGlbCache,
  GLB_MANIFEST,
  loadGlbModel,
  normalizeGlbClone,
} from './glbLoader';
import { createGlbWorldProps, GlbWorldPropsSystem } from './glbWorldProps';
import {
  COMPANION_DEFS,
  formatInr,
  getRelationshipTier,
  getScheduleLabel,
  HOTEL_LISTINGS,
  HOUSE_PROPERTIES,
  JOBS_CATALOG,
  PHONE_CONTACTS,
  PUBLIC_EVENT_THEMES,
  REACTION_LIBRARY,
  RESTAURANT_LISTINGS,
  SHOP_CATALOG_INR,
  VEHICLE_SPECS,
  WORLD_TRANSIT_MARKERS,
} from './lifeSimData';
import { createCheckpointVisual, CheckpointVisual, MISSIONS } from './missions';
import { MusicManager } from './music';
import { createNpcSystem, NpcSystem } from './npcs';
import {
  AttendantInfo,
  createPetrolBunkSystem,
  PetrolBunkSystem,
} from './petrolBunkSystem';
import { getSpeechSupport, speakNpcLine, stopSpeech, tryPlayDialogueMp3 } from './speech';
import { clearSaveData, loadSaveData, persistSaveData } from './storage';
import { createTextureLibrary, TextureLibrary } from './textures';
import { createTrafficSystem, TrafficSystem } from './traffic';
import {
  ActiveCallState,
  ActiveJobState,
  AppLanguage,
  BusinessDef,
  CameraMode,
  CompletedJobRecord,
  ControlState,
  EventThemeId,
  ExploreSiteDef,
  FuelType,
  GamePhase,
  GpsWaypoint,
  GraphicsQuality,
  HudSnapshot,
  JobDef,
  JobOfferState,
  LOW_FUEL_PCT,
  MapMarker,
  MeetupTask,
  MissionId,
  MusicSlotId,
  NpcInteractionState,
  NpcProfile,
  PhoneThemeId,
  PoliceState,
  ReactionToast,
  SaveData,
  ShoppingCategory,
  SteeringStyle,
  UPGRADE_COSTS,
  VehicleCustomization,
  VehicleMode,
  VehicleSpec,
  WeatherMode,
} from './types';
import { createPlayerVehicle, PlayerVehicleRig } from './vehicle';

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _focusPos = new THREE.Vector3();
const _worldQuat = new THREE.Quaternion();
const _cockpitPos = new THREE.Vector3();
const _cockpitFwd = new THREE.Vector3();

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class SkylineEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onMapMarkersReady?: (markers: MapMarker[]) => void;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private bloomEnabled = false;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: TextureLibrary;
  private city!: CityWorld;
  private env!: EnvironmentSystem;
  private traffic!: TrafficSystem;
  private npcs!: NpcSystem;
  private animals!: AnimalSystem;
  private glbProps: GlbWorldPropsSystem | null = null;
  private petrolBunks: PetrolBunkSystem | null = null;
  private playerRig!: PlayerVehicleRig;
  private checkpointVisual!: CheckpointVisual;
  private sound = new SoundEngine();
  private music = new MusicManager();

  private save: SaveData;
  private phase: GamePhase = 'loading';
  private loadingProgress = 0;
  private loadingLabel = 'Initializing engine';

  // Simulation state
  private carPos = new THREE.Vector3(0, 0.06, 62);
  private carVel = new THREE.Vector3();
  private carYaw = 0;
  private mode: VehicleMode = 'drive';
  private targetMode: VehicleMode = 'drive';
  private flightMorph = 0;
  private cameraMode: CameraMode = 'third';
  private battery = 100;
  private integrity = 100;
  private isAutoTakingOff = false;
  private isAutoLanding = false;
  private isWrecked = false;
  private damageFlash = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private pitchLean = 0;
  private rollLean = 0;
  private lastGroundClearance = 0;
  private isOnPad = false;
  private padName: string | null = null;
  private steerSmooth = 0;

  // Fuel station & refueling state
  private nearStationId: string | null = null;
  private nearStationName: string | null = null;
  private nearStationPrice = 1.89;
  private isRefueling = false;
  private fullTankNotice = false;
  private fullTankTimer = 0;
  private nearestFuelDist: number | null = null;

  // Mission state
  private activeMission: MissionId = 'free';
  private checkpointIndex = 0;
  private missionElapsed = 0;
  private missionBanner: string | null = null;
  private missionBannerTimer = 0;

  // Indian Open World state (businesses, NPCs, social relations, police)
  private nearBusiness: BusinessDef | null = null;
  private openBusiness: BusinessDef | null = null;
  private businessFeedback: string | null = null;
  private nearNpc: NpcProfile | null = null;
  private activeNpc: NpcInteractionState | null = null;
  private npcMemories: Record<string, NpcMemory> = {};
  private police: PoliceState = {
    wanted: false,
    wantedLevel: 0,
    reason: null,
    speedLimitKmh: 70,
    fineAmount: 0,
    alertTimer: 0,
    totalFines: 0,
    radioMessage: null,
    singamActive: false,
    encounterActive: false,
    violationCount: 0,
    arrestProgress: 0,
    escapeCooldownSec: 0,
  };
  private policeCooldown = 0;
  private redLightCooldown = 0;
  private overspeedReactCooldown = 0;
  private hitPoliceCooldown = 0;
  private hornCooldown = 0;
  private impactCooldown = 0;
  private sabarimalaiGateToastCooldown = 0;
  private tamilVoiceAvailable = false;
  private activeEventLabel: string | null = null;
  private musicCheckAccum = 0;
  private lastBellDistrict = '';
  private wetFactorNow = 0;
  private weatherCycleTimer = 95;
  private lowFuelWarned = false;
  private steamEmitTimer = 0;
  private floodedRoadNow = false;
  private stormPausedEvents = false;
  private disguiseTimer = 0;
  private hospitalRecoveryActive = false;
  private hospitalRecoveryBill = 0;
  private adaptiveScale = 1.0;
  private activeJob: ActiveJobState | null = null;
  private nearJobMarker: JobDef | null = null;
  private reactionToast: ReactionToast | null = null;
  private reactionTimer = 0;
  private reactionCooldown = 0;
  private activeCall: ActiveCallState | null = null;
  private callTickAccum = 0;
  private orderTickAccum = 0;
  private activeMeetup: MeetupTask | null = null;
  private waypointBeacon!: THREE.Group;
  private weddingChimeCooldown = 0;

  // Walking / Temple, Market & Marriage Hall Exploration Mode
  private isWalking = false;
  private walkerPos = new THREE.Vector3();
  private walkerYaw = 0;
  private walkerMesh!: THREE.Group;
  private walkerLeftLeg!: THREE.Mesh;
  private walkerRightLeg!: THREE.Mesh;
  private nearExploreSite: ExploreSiteDef | null = null;
  private activeExploreSite: ExploreSiteDef | null = null;
  private nearBell = false;
  private nearSanctum = false;

  // Repaired Vehicle, Engine, Door, Fuel Bunk & Job System State
  private engineOn = true;
  private doorState: 'closed' | 'opening' | 'open' | 'closing' = 'closed';
  private doorSide: 'left' | 'right' = 'left';
  private doorAnimTimer = 0;
  private doorAngle = 0;
  private doorTransitionBusy = false;
  private pendingDoorAction: 'exit' | 'enter' | null = null;
  private pendingExitSpawn: THREE.Vector3 | null = null;
  private pendingExitYaw = 0;
  private fuelPanelOpen = false;
  private fuelTxBusy = false;
  private nearFuelPump = false;
  private nearVehicleToEnter = false;
  private jobOffer: JobOfferState | null = null;
  private jobMenuOpen = false;
  private nearAtm = false;
  private nearHouseEntrance = false;
  private refuelStage: 'idle' | 'nozzle_pickup' | 'nozzle_inserted' | 'pumping' | 'returning_nozzle' | 'payment' | 'done' = 'idle';
  private liveRefuelLitres = 0;
  private liveRefuelCostInr = 0;
  private liveRefuelFuelType: FuelType = 'petrol';
  private refuelTargetCapL = 0;
  private refuelStageTimer = 0;
  private nearAttendant: AttendantInfo | null = null;
  private devotionalMode = false;
  private forestAmbienceTimer = 6.0;
  private pambaVehicleStopCooldown = 0;
  private mapToggleCb: (() => void) | null = null;
  private autoSaveAccum = 0;
  private readonly petrolPricePerL = 102.63;
  private readonly dieselPricePerL = 94.24;

  // Input state
  private keys = new Set<string>();
  private control: ControlState = {
    steer: 0,
    throttle: 0,
    brake: 0,
    altitudeInput: 0,
    boost: false,
    touchSteer: 0,
    touchThrottle: 0,
    touchBrake: 0,
    touchReverse: 0,
    touchAltitude: 0,
    touchBoost: false,
  };

  // Particle spark burst pool
  private particles: Particle[] = [];
  private particlePoints!: THREE.Points;
  private particlePosArr!: Float32Array;
  private readonly maxParticles = 96;

  // Camera smoothing state
  private camPosCurrent = new THREE.Vector3(0, 12, 85);
  private camLookCurrent = new THREE.Vector3(0, 2, 50);
  private titleOrbitAngle = 0.65;
  private garageOrbitAngle = 0.72;
  private garageDragging = false;
  private playDragging = false;
  private camOrbitYaw = 0;
  private camOrbitTimer = 0;
  private lastPointerX = 0;

  // Loop & pacing
  private frameId = 0;
  private disposed = false;
  private lastFrameTime = 0;
  private elapsedTime = 0;
  private lastHudPush = 0;
  private lastSaveTime = 0;
  private fpsSamples = 0;
  private fpsTimer = 0;
  private fpsWarning = false;

  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerUpBound: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onMapMarkersReady?: (markers: MapMarker[]) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onMapMarkersReady = onMapMarkersReady;
    this.save = loadSaveData();
    this.isSoftwareGl = detectSoftwareGl();

    this.handleResizeBound = this.handleResize.bind(this);
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);
    this.handleBlurBound = () => this.keys.clear();
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
    };
    this.handleContextRestoredBound = () => {
      this.applyQuality(this.save.quality);
    };
    this.handlePointerDownBound = (e: PointerEvent) => {
      if (this.phase === 'garage') {
        this.garageDragging = true;
        this.lastPointerX = e.clientX;
      } else if (this.phase === 'playing' && e.button === 0) {
        this.playDragging = true;
        this.lastPointerX = e.clientX;
      }
    };
    this.handlePointerMoveBound = (e: PointerEvent) => {
      if (this.phase === 'garage' && this.garageDragging) {
        const dx = e.clientX - this.lastPointerX;
        this.lastPointerX = e.clientX;
        this.garageOrbitAngle -= dx * 0.008;
      } else if (this.phase === 'playing' && this.playDragging) {
        const dx = e.clientX - this.lastPointerX;
        this.lastPointerX = e.clientX;
        this.camOrbitYaw = THREE.MathUtils.clamp(this.camOrbitYaw - dx * 0.0055, -2.4, 2.4);
        this.camOrbitTimer = 2.0;
      }
    };
    this.handlePointerUpBound = () => {
      this.garageDragging = false;
      this.playDragging = false;
    };

    this.boot();
  }

  private pushLoading(progress: number, label: string): void {
    this.loadingProgress = progress;
    this.loadingLabel = label;
    this.emitHud();
  }

  private async boot(): Promise<void> {
    this.pushLoading(12, 'Preparing graphics engine');
    await new Promise((r) => setTimeout(r, 20));
    if (this.disposed) return;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      62,
      Math.max(1, this.container.clientWidth) / Math.max(1, this.container.clientHeight),
      0.35,
      1450
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    if (!this.isSoftwareGl) {
      const cw = Math.max(1, this.container.clientWidth);
      const ch = Math.max(1, this.container.clientHeight);
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      // Selective subtle bloom only for bright emissives (headlights, lamps, Tamil LED boards, lasers)
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(cw, ch), 0.28, 0.36, 0.92);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.pushLoading(30, 'Generating photorealistic PBR textures');
    await new Promise((r) => setTimeout(r, 15));
    if (this.disposed) return;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createTextureLibrary(maxAniso);

    this.pushLoading(54, 'Constructing city, flyovers & fuel stations');
    await new Promise((r) => setTimeout(r, 15));
    if (this.disposed) return;

    this.env = createEnvironment(this.scene, this.isSoftwareGl);
    this.city = buildCity(this.scene, this.textures, this.isSoftwareGl);
    this.notifyMapMarkers();

    this.pushLoading(76, 'Assembling Aether S9 electric craft');
    await new Promise((r) => setTimeout(r, 15));
    if (this.disposed) return;

    this.playerRig = createPlayerVehicle(this.textures, this.save.vehicle, this.isSoftwareGl);
    // Restore persisted car position, walking state, fuel, engine & active job
    if (this.save.savedCarPos) {
      this.carPos.set(
        this.save.savedCarPos.x,
        Math.max(0.06, this.save.savedCarPos.y),
        this.save.savedCarPos.z
      );
      this.carYaw = this.save.savedCarPos.yaw;
    }
    const spec = this.getActiveVehicleSpec();
    const savedFuel = this.save.vehicleFuels?.[spec.id];
    if (typeof savedFuel === 'number' && Number.isFinite(savedFuel)) {
      this.setActiveFuel(savedFuel);
    } else {
      this.setActiveFuel(Math.min(spec.tankCapacityL, Math.max(0, this.save.fuelL || spec.tankCapacityL * 0.75)));
    }
    this.integrity = Math.max(0, Math.min(100, this.save.vehicleConditions?.[spec.id] ?? 100));
    this.save.engineDead = this.integrity <= 0;
    this.engineOn = Boolean(this.save.engineOn) && this.save.fuelL > 0.05 && !this.save.engineDead;
    if (this.save.savedIsWalking && this.save.savedPlayerPos) {
      this.isWalking = true;
      this.walkerPos.set(
        this.save.savedPlayerPos.x,
        Math.max(0.06, this.save.savedPlayerPos.y),
        this.save.savedPlayerPos.z
      );
      this.walkerYaw = this.save.savedPlayerPos.yaw;
    }
    if (this.save.savedActiveJob) {
      this.activeJob = { ...this.save.savedActiveJob };
    }
    this.playerRig.root.position.copy(this.carPos);
    this.playerRig.root.rotation.y = this.carYaw;
    this.scene.add(this.playerRig.root);

    // Asynchronously load real .glb flying-car shell from GitHub CDN (graceful procedural fallback)
    void (async () => {
      let src = await loadGlbModel(GLB_MANIFEST.player);
      let usedFile: string = GLB_MANIFEST.player;
      if (!src) {
        src = await loadGlbModel(GLB_MANIFEST.playerFallback);
        usedFile = GLB_MANIFEST.playerFallback;
      }
      if (!src || this.disposed || !this.playerRig) return;
      const { targetLengthM } = detectGlbRole(usedFile);
      const { group: normalized } = normalizeGlbClone(src, {
        targetLengthM,
        yawOffsetRad: Math.PI,
        castShadow: !this.isSoftwareGl,
        receiveShadow: true,
      });
      this.playerRig.attachGlbShell(normalized);
    })();

    // Lightweight 3D player avatar for Walking Exploration Mode inside temples & markets
    this.walkerMesh = new THREE.Group();
    const wSkin = new THREE.MeshStandardMaterial({ color: 0x9c6638, roughness: 0.7 });
    const wShirt = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.7 });
    const wPants = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const wHair = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92 });
    const wTorso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.25), wShirt);
    wTorso.position.y = 1.0;
    const wHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), wSkin);
    wHead.position.y = 1.49;
    const wCap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56), wHair);
    wCap.position.set(0, 1.52, -0.015);
    const wLegGeo = new THREE.BoxGeometry(0.16, 0.62, 0.16);
    wLegGeo.translate(0, -0.31, 0);
    this.walkerLeftLeg = new THREE.Mesh(wLegGeo, wPants);
    this.walkerLeftLeg.position.set(-0.12, 0.68, 0);
    this.walkerRightLeg = new THREE.Mesh(wLegGeo, wPants);
    this.walkerRightLeg.position.set(0.12, 0.68, 0);
    this.walkerMesh.add(wTorso, wHead, wCap, this.walkerLeftLeg, this.walkerRightLeg);
    this.walkerMesh.visible = false;
    this.scene.add(this.walkerMesh);

    this.checkpointVisual = createCheckpointVisual(this.scene);

    // Subtle 3D GPS navigation beacon for Smartphone Map destinations
    this.waypointBeacon = new THREE.Group();
    const wpRingMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
    const wpBeamMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.16, depthWrite: false });
    const wpRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.4, 24), wpRingMat);
    wpRing.rotation.x = -Math.PI / 2;
    wpRing.position.y = 0.65;
    const wpBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3.0, 120, 12, 1, true), wpBeamMat);
    wpBeam.position.y = 60;
    this.waypointBeacon.add(wpRing, wpBeam);
    this.waypointBeacon.visible = Boolean(this.save.activeWaypoint);
    if (this.save.activeWaypoint) {
      this.waypointBeacon.position.set(this.save.activeWaypoint.x, 0.2, this.save.activeWaypoint.z);
    }
    this.scene.add(this.waypointBeacon);
    this.city.setEventTheme(this.save.eventTheme);
    this.sound.setVolume(this.save.soundVolume);
    this.music.setEnabled(this.save.musicEnabled);
    this.music.setVolume(this.save.musicVolume);
    this.music.setMuted(this.save.muted);

    this.particlePosArr = new Float32Array(this.maxParticles * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePosArr, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xffb347,
      size: 0.72,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particlePoints = new THREE.Points(pGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
    }

    this.pushLoading(90, 'Deploying traffic, citizens & wildlife');
    await new Promise((r) => setTimeout(r, 15));
    if (this.disposed) return;

    const trafficCount = this.qualityTrafficCount(this.save.quality);
    this.traffic = createTrafficSystem(this.scene, this.city, trafficCount);
    this.traffic.onBlockedHonk = () => {
      if (this.phase === 'playing' && this.hornCooldown <= 0) {
        this.hornCooldown = 2.8;
        this.sound.playHorn();
        this.triggerReaction('honk', false);
      }
    };
    this.npcs = createNpcSystem(this.scene, this.city);
    this.animals = createAnimalSystem(this.scene, this.city);
    this.glbProps = createGlbWorldProps(this.scene, this.isSoftwareGl);
    this.petrolBunks = createPetrolBunkSystem(
      this.scene,
      this.city.fuelStationMounts,
      this.isSoftwareGl
    );
    this.police.totalFines = this.save.finesOwed;
    this.applyRendererTuning();
    this.notifyMapMarkers();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDownBound);
    window.addEventListener('pointermove', this.handlePointerMoveBound);
    window.addEventListener('pointerup', this.handlePointerUpBound);

    this.tamilVoiceAvailable = getSpeechSupport().hasTamilVoice;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.tamilVoiceAvailable = getSpeechSupport().hasTamilVoice;
      });
    }
    this.pushLoading(100, 'Ready for departure');
    this.phase = 'title';
    this.emitHud();

    this.lastFrameTime = performance.now();
    this.tick();
  }

  private qualityTrafficCount(q: GraphicsQuality): number {
    return q === 'low' ? 14 : q === 'medium' ? 28 : q === 'high' ? 42 : 52;
  }

  private applyRendererTuning(): void {
    const q = this.save.quality;
    const capPr = q === 'ultra' ? 2.0 : q === 'high' ? 1.5 : q === 'medium' ? 1.25 : 1.0;
    const basePr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, capPr);
    const scaledPr = this.isSoftwareGl
      ? 1
      : Math.max(0.65, Math.min(2.0, basePr * this.save.resolutionScale * this.adaptiveScale));
    this.renderer.setPixelRatio(scaledPr);
    const cw = Math.max(1, this.container.clientWidth);
    const ch = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(cw, ch);
    if (this.composer) {
      this.composer.setPixelRatio(scaledPr);
      this.composer.setSize(cw, ch);
    }
    this.bloomEnabled =
      !this.isSoftwareGl && this.save.effectsEnabled && (q === 'high' || q === 'ultra');
    if (this.camera) {
      this.camera.far = this.save.drawDistance;
      this.camera.updateProjectionMatrix();
    }
    const maxTex = this.renderer.capabilities?.maxTextureSize ?? 2048;
    const ultraMap = maxTex >= 4096 ? 4096 : 2048;
    const mapSize = q === 'ultra' ? ultraMap : q === 'high' ? 2048 : q === 'medium' ? 1024 : 512;
    const shadowRange = q === 'ultra' ? 145 : q === 'high' ? 115 : q === 'medium' ? 88 : 58;
    this.renderer.shadowMap.enabled = this.save.shadowsEnabled && !this.isSoftwareGl;
    this.env?.setShadowRange(shadowRange, this.save.shadowsEnabled && q !== 'low', mapSize);
    this.env?.setFogScale(q === 'ultra' ? 0.85 : q === 'high' ? 0.95 : q === 'medium' ? 1.05 : 1.28);
    this.env?.setEffectsEnabled(this.save.effectsEnabled);
    this.city?.setDetailLevel(q !== 'low');
    this.traffic?.setActiveCount(this.qualityTrafficCount(q));
  }

  public applyQuality(q: GraphicsQuality): void {
    this.save.quality = q;
    if (q === 'low') {
      this.save.resolutionScale = 0.75;
      this.save.drawDistance = 850;
      this.save.shadowsEnabled = false;
      this.save.effectsEnabled = false;
    } else if (q === 'medium') {
      this.save.resolutionScale = 0.9;
      this.save.drawDistance = 1120;
      this.save.shadowsEnabled = true;
      this.save.effectsEnabled = true;
    } else if (q === 'high') {
      this.save.resolutionScale = 1.0;
      this.save.drawDistance = 1400;
      this.save.shadowsEnabled = true;
      this.save.effectsEnabled = true;
    } else {
      this.save.resolutionScale = 1.15;
      this.save.drawDistance = 1650;
      this.save.shadowsEnabled = true;
      this.save.effectsEnabled = true;
    }
    this.applyRendererTuning();
    persistSaveData(this.save);
    this.emitHud();
  }

  public setResolutionScale(scale: number): void {
    this.save.resolutionScale = Math.max(0.65, Math.min(1.5, scale));
    this.applyRendererTuning();
    persistSaveData(this.save);
    this.emitHud();
  }

  public setDrawDistance(dist: number): void {
    this.save.drawDistance = Math.max(550, Math.min(1650, dist));
    this.applyRendererTuning();
    persistSaveData(this.save);
    this.emitHud();
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.save.shadowsEnabled = enabled;
    this.applyRendererTuning();
    persistSaveData(this.save);
    this.emitHud();
  }

  public setEffectsEnabled(enabled: boolean): void {
    this.save.effectsEnabled = enabled;
    this.applyRendererTuning();
    persistSaveData(this.save);
    this.emitHud();
  }

  private handleResize(): void {
    if (this.disposed || !this.renderer) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);

    if (e.repeat) return;

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') this.startPlay();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.fuelPanelOpen) {
        this.closeFuelPanel();
        return;
      }
      if (this.jobMenuOpen) {
        this.closeJobMenu();
        return;
      }
      if (this.jobOffer) {
        this.declineJob();
        return;
      }
      if (this.openBusiness) {
        this.closeBusinessPanel();
        return;
      }
      if (this.activeNpc) {
        this.closeNpcDialog();
        return;
      }
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused' || this.phase === 'garage') this.setPhase('playing');
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'KeyF' && !this.isWalking) this.toggleEngine();
    if (code === 'KeyV') {
      if (!this.isWalking) this.cycleMode();
      else if (this.activeExploreSite) this.toggleExploreSite();
    }
    if (code === 'KeyT' && !this.isWalking) this.triggerTakeOff();
    if (code === 'KeyL' && !this.isWalking) this.triggerLand();
    if (code === 'KeyC' && !this.isWalking) this.toggleCamera();
    if (code === 'KeyG' && !this.isWalking) this.openGarage();
    if (code === 'KeyM') {
      if (this.mapToggleCb) this.mapToggleCb();
    }
    if (code === 'KeyJ') this.toggleJobMenu();
    if (code === 'KeyH' && !this.isWalking) this.honkHorn();
    if (code === 'KeyB' && this.nearBell) this.ringTempleBell();
    if (code === 'KeyE') {
      this.performContextInteract();
    }
    if (code === 'KeyR' && this.isWrecked) this.repairAndResetVehicle();
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.elapsedTime += dt;

    this.fpsSamples++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 2.0) {
      const fps = this.fpsSamples / this.fpsTimer;
      this.fpsWarning = !this.isSoftwareGl && fps < 26 && this.save.quality !== 'low';
      // Adaptive pixelRatio scaling for steady mobile frame rates
      if (!this.isSoftwareGl && this.phase === 'playing') {
        if (fps < 28 && this.adaptiveScale > 0.78) {
          this.adaptiveScale = Math.max(0.75, this.adaptiveScale - 0.1);
          this.applyRendererTuning();
        } else if (fps > 50 && this.adaptiveScale < 1.0) {
          this.adaptiveScale = Math.min(1.0, this.adaptiveScale + 0.08);
          this.applyRendererTuning();
        }
      }
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    // Automatic living weather cycle (Clear -> Cloudy -> Rain -> Storm)
    if (this.phase === 'playing') {
      this.weatherCycleTimer -= dt;
      if (this.weatherCycleTimer <= 0) {
        this.weatherCycleTimer = 90 + Math.random() * 45;
        const seq: WeatherMode[] = ['clear', 'cloudy', 'rain', 'storm'];
        const nextW = seq[(seq.indexOf(this.save.weather) + 1) % seq.length];
        this.save.weather = nextW;
        if (nextW === 'storm') {
          this.stormPausedEvents = true;
          this.pushNews('Heavy Monsoon Storm Alert! Open-air rallies & concerts paused.', 'கடுமையான புயல் எச்சரிக்கை! திறந்தவெளி நிகழ்ச்சிகள் ஒத்திவைப்பு.', 'weather');
          this.showBanner('Storm Alert: Rallies & concerts paused. Watch for flooded roads!');
        } else if (nextW === 'rain') {
          this.stormPausedEvents = false;
          this.pushNews('Monsoon rain moving across Trichy & Vayalur. Roads slippery.', 'திருச்சி, வயலூரில் மழை! சாலைகளில் கவனமாக ஓட்டுங்கள்.', 'weather');
          this.showBanner('Monsoon Rain Started · Grip reduced');
        } else {
          this.stormPausedEvents = false;
          if (nextW === 'clear') {
            this.pushNews('Skies cleared! Tea kadai crowds & rallies resuming.', 'வானம் தெளிந்தது! டீக்கடைகள் மற்றும் நிகழ்வுகள் மீண்டும் துவக்கம்.', 'weather');
          }
        }
        persistSaveData(this.save);
      }
      if (this.disguiseTimer > 0) this.disguiseTimer = Math.max(0, this.disguiseTimer - dt);
    }

    // Locked natural automatic day/night cycle (Dawn -> Midday -> Golden Hour -> Night)
    this.save.autoCycleTime = true;
    if (this.phase === 'playing') {
      const prevTime = this.save.timeOfDay;
      const nextTime = (prevTime + dt * 0.032) % 24;
      this.save.timeOfDay = nextTime;
      if (nextTime < prevTime) {
        this.save.dayCount = (this.save.dayCount ?? 1) + 1;
        // Advance in-game year every 30 days & hold Tamil Nadu election cycle every 4 years
        if (this.save.dayCount % 30 === 1) {
          this.save.yearCount = (this.save.yearCount ?? 2026) + 1;
          if (this.save.yearCount >= (this.save.electionYear ?? 2026) + 4) {
            this.save.electionYear = this.save.yearCount;
            const parties: EventThemeId[] = ['tvk', 'dmk', 'aiadmk', 'ntk', 'bjp'];
            const nextParty = parties[Math.floor(this.save.yearCount / 4) % parties.length];
            this.save.rulingParty = nextParty;
            this.save.eventTheme = nextParty;
            this.city?.setEventTheme?.(nextParty);
            this.activeEventLabel = `Election ${this.save.yearCount} · ${nextParty.toUpperCase()} Rally!`;
            this.showBanner(`TN Election ${this.save.yearCount}! New mandate: ${nextParty.toUpperCase()}`);
            this.sound.playRadioBeep();
          }
        }
        persistSaveData(this.save);
      }
    }

    if (this.missionBannerTimer > 0) {
      this.missionBannerTimer -= dt;
      if (this.missionBannerTimer <= 0) this.missionBanner = null;
    }

    if (this.fullTankTimer > 0) {
      this.fullTankTimer -= dt;
      if (this.fullTankTimer <= 0) this.fullTankNotice = false;
    }

    if (this.reactionTimer > 0) {
      this.reactionTimer -= dt;
      if (this.reactionTimer <= 0) this.reactionToast = null;
    }
    if (this.reactionCooldown > 0) this.reactionCooldown -= dt;
    if (this.hornCooldown > 0) this.hornCooldown -= dt;
    if (this.overspeedReactCooldown > 0) this.overspeedReactCooldown -= dt;
    if (this.redLightCooldown > 0) this.redLightCooldown -= dt;
    if (this.hitPoliceCooldown > 0) this.hitPoliceCooldown -= dt;
    if (this.impactCooldown > 0) this.impactCooldown -= dt;
    if (this.sabarimalaiGateToastCooldown > 0) this.sabarimalaiGateToastCooldown -= dt;
    if (this.pambaVehicleStopCooldown > 0) this.pambaVehicleStopCooldown -= dt;

    let simDt = dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      simDt = 0;
    }

    const activeFocus = this.isWalking ? this.walkerPos : this.carPos;
    if (this.phase === 'playing') {
      this.updateSimulation(simDt);
      this.traffic.update(simDt, activeFocus);
      this.npcs?.update(simDt, this.elapsedTime, activeFocus);
      this.animals?.update(simDt, this.elapsedTime, activeFocus);
    } else if (this.phase === 'title') {
      this.traffic.update(simDt * 0.85, this.carPos);
      this.npcs?.update(simDt * 0.8, this.elapsedTime, this.carPos);
      this.animals?.update(simDt * 0.8, this.elapsedTime, this.carPos);
      this.titleOrbitAngle += dt * 0.14;
      this.updateIdleVehicle(dt);
    } else if (this.phase === 'garage') {
      if (!this.garageDragging) this.garageOrbitAngle += dt * 0.22;
      this.updateIdleVehicle(dt);
    }

    _focusPos.copy(activeFocus);
    const { nightFactor, wetFactor, exposure } = this.env.update({
      dt,
      time: this.elapsedTime,
      timeOfDay: this.save.timeOfDay,
      weather: this.save.weather,
      focusPos: _focusPos,
      onThunder: () => {
        this.sound.playThunder();
        this.shakeIntensity = Math.min(0.45, this.shakeIntensity + 0.16);
      },
    });
    this.wetFactorNow = wetFactor;
    if (this.renderer) {
      this.renderer.toneMappingExposure = THREE.MathUtils.damp(
        this.renderer.toneMappingExposure,
        exposure,
        1.8,
        dt
      );
    }

    // Bonnet steam (<60%) and dark smoke / hazard spark (<30%) feedback
    if (this.phase === 'playing' && !this.isWalking && this.integrity < 60) {
      this.steamEmitTimer -= dt;
      if (this.steamEmitTimer <= 0) {
        this.steamEmitTimer = this.integrity < 30 ? 0.18 : 0.45;
        this.spawnSparks(this.carPos, this.integrity < 30 ? 3 : 1);
      }
    }

    // Check low-lying flooded road section during heavy storms
    this.floodedRoadNow =
      this.save.weather === 'storm' &&
      Math.hypot(this.carPos.x - -120, this.carPos.z - 0) < 42 &&
      this.carPos.y < 1.2;

    this.city.update(dt, this.elapsedTime, nightFactor, wetFactor, _focusPos);
    this.glbProps?.update(dt, this.elapsedTime);
    this.updateRefuelSequence(dt);
    this.petrolBunks?.update(dt, this.elapsedTime, nightFactor);
    this.checkpointVisual.update(this.elapsedTime);
    if (this.waypointBeacon) {
      this.waypointBeacon.visible = Boolean(this.save.activeWaypoint);
      if (this.save.activeWaypoint) {
        this.waypointBeacon.position.set(this.save.activeWaypoint.x, 0.2, this.save.activeWaypoint.z);
        this.waypointBeacon.rotation.y = this.elapsedTime * 0.9;
      }
    }
    this.traffic?.setPursuitMode(this.police.wanted, this.police.wantedLevel);

    // Context-aware MusicManager selection (procedural fallback + /assets/audio/*.mp3 slots)
    this.musicCheckAccum += dt;
    if (this.musicCheckAccum >= 0.45 && this.phase === 'playing') {
      this.musicCheckAccum = 0;
      const desiredSlot = this.pickContextMusicSlot();
      this.music.setSlot(desiredSlot);
    }

    // Soft Kerala forest & distant temple bell chimes while exploring Sabarimala hills
    if (this.phase === 'playing') {
      const pPos = this.isWalking ? this.walkerPos : this.carPos;
      if (pPos.x < -410 && Math.abs(pPos.z) < 185) {
        this.forestAmbienceTimer -= dt;
        if (this.forestAmbienceTimer <= 0) {
          this.forestAmbienceTimer = this.devotionalMode ? 12.5 : 17.5;
          this.sound.playForestBreezeBell();
        }
      }
    }

    // Tick simulated phone call duration
    if (this.activeCall && this.activeCall.status === 'connected') {
      this.callTickAccum += dt;
      if (this.callTickAccum >= 1) {
        this.callTickAccum -= 1;
        this.activeCall = {
          ...this.activeCall,
          durationSec: this.activeCall.durationSec + 1,
        };
      }
    }

    // Advance restaurant delivery order statuses
    this.orderTickAccum += dt;
    if (this.orderTickAccum >= 2.5 && this.save.restaurantOrders.length > 0) {
      this.orderTickAccum = 0;
      let changed = false;
      const nowMs = Date.now();
      this.save.restaurantOrders = this.save.restaurantOrders.map((o) => {
        const ageSec = (nowMs - o.createdAtMs) / 1000;
        if (o.status === 'Preparing' && ageSec > 10) {
          changed = true;
          return { ...o, status: 'Out for Delivery' };
        }
        if (o.status === 'Out for Delivery' && ageSec > 24) {
          changed = true;
          this.showBanner(`Order Delivered: ${o.restaurantName}`);
          if (this.save.notificationsEnabled) this.sound.playMessagePing();
          return { ...o, status: 'Delivered' };
        }
        return o;
      });
      if (changed) persistSaveData(this.save);
    }

    // Check active friend outing arrival
    if (this.activeMeetup && this.activeMeetup.phase !== 'done') {
      const mDist = Math.hypot(activeFocus.x - this.activeMeetup.x, activeFocus.z - this.activeMeetup.z);
      if (mDist < 24) {
        this.activeMeetup = {
          ...this.activeMeetup,
          phase: 'done',
          message: `Met ${this.activeMeetup.friendName} at ${this.activeMeetup.destinationName}! +15 Friendship`,
        };
        this.save.socialNetworkCount += 1;
        this.showBanner(this.activeMeetup.message);
        this.sound.playCheckpoint(true);
        persistSaveData(this.save);
      }
    }

    // Check active GPS waypoint arrival (custom MiniMap pins persist until explicitly cleared)
    if (this.save.activeWaypoint && this.phase === 'playing') {
      if (this.save.activeWaypoint.category !== 'Custom Pin') {
        const wDist = Math.hypot(activeFocus.x - this.save.activeWaypoint.x, activeFocus.z - this.save.activeWaypoint.z);
        if (wDist < 18) {
          this.showBanner(`Arrived at ${this.save.activeWaypoint.label}`);
          this.sound.playCheckpoint(false);
          this.save.activeWaypoint = null;
          persistSaveData(this.save);
        }
      }
    }

    // Gentle festive wedding chime when inside/near AMPERE Kalyana Mandapam
    if (this.weddingChimeCooldown > 0) this.weddingChimeCooldown -= dt;
    if (this.phase === 'playing' && this.city.isNearMarriageHall(activeFocus) && this.weddingChimeCooldown <= 0) {
      this.weddingChimeCooldown = 18;
      this.sound.playWeddingChime();
    }

    this.updateParticles(dt);

    const speedMs = this.carVel.length();
    const hazardOn = this.isRefueling || this.integrity < 30;
    const leftIndicator = hazardOn || this.steerSmooth > 0.28;
    const rightIndicator = hazardOn || this.steerSmooth < -0.28;

    this.playerRig.root.position.copy(this.carPos);
    this.playerRig.root.rotation.set(0, this.carYaw, 0);
    this.playerRig.updateVisuals({
      dt,
      time: this.elapsedTime,
      flightMorph: this.flightMorph,
      speedMs,
      steer: this.steerSmooth,
      throttle: this.control.throttle,
      brake: this.control.brake,
      boost: this.control.boost && this.save.fuelL > 0.2,
      integrity: this.integrity,
      fuelL: this.save.fuelL,
      altitudeM: Math.max(0, this.carPos.y - 0.06),
      mode: this.mode,
      nightFactor,
      groundClearance: this.lastGroundClearance,
      pitchLean: this.pitchLean,
      rollLean: this.rollLean,
      leftIndicator,
      rightIndicator,
    });

    this.sound.update(
      speedMs / 55,
      this.mode,
      this.control.throttle,
      this.save.weather,
      this.phase === 'playing' && !this.isWrecked,
      this.isRefueling
    );

    this.updateCamera(dt, speedMs);

    // Dynamic GTA-style exposure & selective bloom intensity across Day / Golden Hour / Night
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.06, 1.18, nightFactor);
    if (this.bloomPass) {
      this.bloomPass.strength = this.save.quality === 'ultra'
        ? THREE.MathUtils.lerp(0.18, 0.42, nightFactor)
        : THREE.MathUtils.lerp(0.12, 0.3, nightFactor);
    }
    if (this.composer && this.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (now - this.lastHudPush > 68) {
      this.lastHudPush = now;
      this.emitHud();
    }

    if (this.phase === 'playing') {
      this.updateDoorAnimation(dt);
      this.autoSaveAccum += dt;
      if (this.autoSaveAccum >= 8.0) {
        this.autoSaveAccum = 0;
        this.syncPersistentRuntimeState();
        persistSaveData(this.save);
      }
    }

    if (this.phase === 'playing' && now - this.lastSaveTime > 10000) {
      this.lastSaveTime = now;
      this.syncPersistentRuntimeState();
      persistSaveData(this.save);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private updateIdleVehicle(dt: number): void {
    const targetMorph = this.phase === 'garage' && this.mode !== 'drive' ? 1 : this.flightMorph;
    this.flightMorph = THREE.MathUtils.damp(this.flightMorph, targetMorph, 3.5, dt);
    this.steerSmooth = THREE.MathUtils.damp(this.steerSmooth, 0, 5, dt);
    this.pitchLean = THREE.MathUtils.damp(this.pitchLean, 0, 5, dt);
    this.rollLean = THREE.MathUtils.damp(this.rollLean, 0, 5, dt);
  }

  private sampleControls(): void {
    const kLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const kRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    const kFwd = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const kBack = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const kUp = this.keys.has('Space') ? 1 : 0;
    const kDown = this.keys.has('KeyQ') || this.keys.has('KeyZ') ? 1 : 0;
    const kBoost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    this.control.steer = THREE.MathUtils.clamp(kLeft - kRight + this.control.touchSteer, -1, 1);
    this.control.throttle = Math.max(kFwd, this.control.touchThrottle);
    this.control.brake = Math.max(kBack, this.control.touchBrake, this.control.touchReverse);
    this.control.altitudeInput = THREE.MathUtils.clamp(
      kUp - kDown + this.control.touchAltitude,
      -1,
      1
    );
    this.control.boost = kBoost || this.control.touchBoost;
    this.control.handbrake = Boolean(this.control.touchHandbrake || (this.mode === 'drive' && this.keys.has('KeyH')));
  }

  private updateSimulation(dt: number): void {
    if (dt <= 0) return;

    this.sampleControls();
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);

    // On-Foot Free-Roam Walking Mode (works anywhere in the city + temples/markets!)
    if (this.isWalking) {
      this.carVel.set(0, 0, 0);
      this.walkerMesh.visible = true;
      const turnRate = 2.4;
      this.walkerYaw += this.control.steer * turnRate * dt;
      const fwd = this.control.throttle - this.control.brake;
      const walkSpeed = this.devotionalMode ? 4.2 : 6.2;
      if (Math.abs(fwd) > 0.05 && !this.fuelPanelOpen && !this.jobMenuOpen) {
        const dx = -Math.sin(this.walkerYaw) * fwd * walkSpeed * dt;
        const dz = -Math.cos(this.walkerYaw) * fwd * walkSpeed * dt;
        let nx = this.walkerPos.x + dx;
        let nz = this.walkerPos.z + dz;
        if (this.activeExploreSite) {
          const ox = nx - this.activeExploreSite.walkSpawnX;
          const oz = nz - this.activeExploreSite.walkSpawnZ;
          const maxR =
            this.activeExploreSite.id === 'pamba_ghat' || this.activeExploreSite.id === 'sabarimala'
              ? 240
              : 44;
          const d = Math.hypot(ox, oz);
          if (d > maxR) {
            nx = this.activeExploreSite.walkSpawnX + (ox / d) * maxR;
            nz = this.activeExploreSite.walkSpawnZ + (oz / d) * maxR;
          }
        } else {
          nx = THREE.MathUtils.clamp(nx, -CITY_LIMIT + 10, CITY_LIMIT - 10);
          nz = THREE.MathUtils.clamp(nz, -CITY_LIMIT + 10, CITY_LIMIT - 10);
        }
        // Lightweight pillar/wall collision for walking avatar
        let blocked = false;
        for (const col of this.city.colliders) {
          if (this.walkerPos.y + 1.4 < col.minY || this.walkerPos.y > col.maxY - 0.5) continue;
          const cx = THREE.MathUtils.clamp(nx, col.minX, col.maxX);
          const cz = THREE.MathUtils.clamp(nz, col.minZ, col.maxZ);
          if (Math.hypot(nx - cx, nz - cz) < 0.55) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          this.walkerPos.x = nx;
          this.walkerPos.z = nz;
        }
        this.walkerPos.y = this.city.getGroundHeight(this.walkerPos.x, this.walkerPos.z, this.walkerPos.y + 1.0);
        const stride = Math.sin(this.elapsedTime * 9.5) * 0.52;
        this.walkerLeftLeg.rotation.x = stride;
        this.walkerRightLeg.rotation.x = -stride;
      } else {
        this.walkerLeftLeg.rotation.x = THREE.MathUtils.damp(this.walkerLeftLeg.rotation.x, 0, 10, dt);
        this.walkerRightLeg.rotation.x = THREE.MathUtils.damp(this.walkerRightLeg.rotation.x, 0, 10, dt);
      }

      this.walkerMesh.position.copy(this.walkerPos);
      this.walkerMesh.rotation.y = this.walkerYaw;

      // Update vehicle re-entry proximity
      const distToCar = Math.hypot(this.walkerPos.x - this.carPos.x, this.walkerPos.z - this.carPos.z);
      this.nearVehicleToEnter = distToCar < 5.8 && Math.abs(this.walkerPos.y - this.carPos.y) < 3.0;

      // Update fuel station & dispenser proximity while walking
      let walkStation: typeof this.city.fuelStations[number] | null = null;
      let closestWalkFuel = Infinity;
      for (const st of this.city.fuelStations) {
        const d = Math.hypot(this.walkerPos.x - st.x, this.walkerPos.z - st.z);
        if (d < closestWalkFuel) closestWalkFuel = d;
        if (d <= st.radius + 3.5 && Math.abs(this.walkerPos.y - st.y) <= 3.0) {
          walkStation = st;
        }
      }
      this.nearestFuelDist = Number.isFinite(closestWalkFuel) ? Math.round(closestWalkFuel) : null;
      if (walkStation) {
        this.nearStationId = walkStation.id;
        this.nearStationName = walkStation.name;
        this.nearStationPrice = this.getActiveVehicleSpec().fuelType === 'diesel' ? this.dieselPricePerL : this.petrolPricePerL;
        this.nearFuelPump = true;
      } else {
        this.nearStationId = null;
        this.nearStationName = null;
        this.nearFuelPump = false;
        if (this.fuelPanelOpen && !this.fuelTxBusy) this.fuelPanelOpen = false;
      }

      // Nearby business, ATM, house entrance, job marker, and NPC checks on foot
      let walkBiz: BusinessDef | null = null;
      for (const b of this.city.businesses) {
        const d = Math.hypot(this.walkerPos.x - b.x, this.walkerPos.z - b.z);
        if (d <= Math.max(12, b.radius * 0.85) && Math.abs(this.walkerPos.y - b.y) <= 4.0) {
          walkBiz = b;
          break;
        }
      }
      this.nearBusiness = walkBiz;
      this.nearAtm = Boolean(walkBiz && /bank|atm/i.test(`${walkBiz.type} ${walkBiz.name}`));
      this.nearHouseEntrance = HOUSE_PROPERTIES.some(
        (h) => Math.hypot(this.walkerPos.x - h.x, this.walkerPos.z - h.z) < 16
      );

      let walkJob: JobDef | null = null;
      if (!this.activeJob) {
        for (const jb of JOBS_CATALOG) {
          if (Math.hypot(this.walkerPos.x - jb.pickupX, this.walkerPos.z - jb.pickupZ) < 18) {
            walkJob = jb;
            break;
          }
        }
      }
      this.nearJobMarker = walkJob;
      this.updateActiveJob(dt);

      this.nearNpc = this.npcs ? this.npcs.getNearestInteractable(this.walkerPos, 9) : null;
      this.nearAttendant = this.petrolBunks
        ? this.petrolBunks.getNearestAttendant(this.walkerPos, 15)
        : null;
      if (this.activeNpc && (!this.nearNpc || this.nearNpc.id !== this.activeNpc.profile.id)) {
        if (Math.abs(fwd) > 0.2) this.activeNpc = null;
      }
      if (this.activeExploreSite?.bellX !== undefined && this.activeExploreSite?.bellZ !== undefined) {
        this.nearBell =
          Math.hypot(
            this.walkerPos.x - this.activeExploreSite.bellX,
            this.walkerPos.z - this.activeExploreSite.bellZ
          ) < 8.5;
      } else {
        this.nearBell = false;
      }
      if (this.activeExploreSite?.sanctumX !== undefined && this.activeExploreSite?.sanctumZ !== undefined) {
        this.nearSanctum =
          Math.hypot(
            this.walkerPos.x - this.activeExploreSite.sanctumX,
            this.walkerPos.z - this.activeExploreSite.sanctumZ
          ) < 12;
      } else {
        this.nearSanctum = false;
      }
      return;
    }
    if (this.walkerMesh) this.walkerMesh.visible = false;
    this.nearVehicleToEnter = false;
    this.nearFuelPump = false;
    this.nearBell = false;
    this.nearSanctum = false;

    // Cancel refuel immediately if player drives away
    if (this.isRefueling && (this.control.throttle > 0.15 || this.control.brake > 0.15)) {
      this.isRefueling = false;
    }

    if (this.isWrecked) {
      this.carVel.multiplyScalar(Math.max(0, 1 - dt * 4));
      return;
    }

    const speedBonus = 1 + this.save.vehicle.speedLevel * 0.14;
    const fuelEff = 1 - this.save.vehicle.batteryLevel * 0.18;
    const armorFactor = 1 - this.save.vehicle.armorLevel * 0.2;

    this.steerSmooth = THREE.MathUtils.damp(this.steerSmooth, this.control.steer, 8, dt);

    const desiredMorph = this.targetMode === 'drive' ? 0 : 1;
    this.flightMorph = THREE.MathUtils.damp(this.flightMorph, desiredMorph, 4.2, dt);

    // Auto takeoff blocked if fuel empty!
    if (this.isAutoTakingOff && this.save.fuelL <= 0.1) {
      this.isAutoTakingOff = false;
      this.mode = 'drive';
      this.targetMode = 'drive';
      this.showBanner('Out of Fuel · Refuel to Take Off');
    }

    // Pressing LIFT / Ascend while grounded smoothly initiates takeoff if fuel remains
    if (
      this.mode === 'drive' &&
      !this.isAutoTakingOff &&
      this.control.altitudeInput > 0.5 &&
      this.save.fuelL > 0.2
    ) {
      this.mode = 'hover';
      this.targetMode = 'hover';
      this.carVel.y = 6.5;
      this.sound.playModeSwitch('hover');
    }

    // Auto take-off sequence
    if (this.isAutoTakingOff) {
      this.targetMode = 'flight';
      this.mode = 'hover';
      const groundY = this.city.getGroundHeight(this.carPos.x, this.carPos.z, this.carPos.y);
      const targetAlt = groundY + 14;
      this.carVel.y = THREE.MathUtils.damp(
        this.carVel.y,
        Math.min(18, (targetAlt - this.carPos.y) * 2.2),
        4,
        dt
      );
      if (this.carPos.y >= targetAlt - 0.8) {
        this.isAutoTakingOff = false;
        this.mode = 'flight';
        this.showBanner('Airborne · Flight Mode Engaged');
      }
    }

    // Auto landing sequence
    if (this.isAutoLanding) {
      const groundY = this.city.getGroundHeight(this.carPos.x, this.carPos.z, this.carPos.y);
      const distDown = this.carPos.y - groundY;
      this.carVel.x = THREE.MathUtils.damp(this.carVel.x, 0, 3.2, dt);
      this.carVel.z = THREE.MathUtils.damp(this.carVel.z, 0, 3.2, dt);
      this.carVel.y = -Math.max(4.5, Math.min(20, distDown * 1.4));
      if (distDown <= 0.45) {
        this.carPos.y = groundY;
        this.carVel.y = 0;
        this.isAutoLanding = false;
        this.mode = 'drive';
        this.targetMode = 'drive';
        this.sound.playModeSwitch('drive');
        this.showBanner('Touchdown · Drive Mode');
      }
    }

    _forward.set(-Math.sin(this.carYaw), 0, -Math.cos(this.carYaw));
    _right.set(Math.cos(this.carYaw), 0, -Math.sin(this.carYaw));

    const fwdSpeed = this.carVel.dot(_forward);
    const latSpeed = this.carVel.dot(_right);

    const vehicleSpec = this.getActiveVehicleSpec();
    const hasFuel = this.save.fuelL > 0.05;
    const canPowerDrive = this.engineOn && hasFuel && !this.save.engineDead && this.integrity > 0;
    const boosting = this.control.boost && canPowerDrive;

    // Auto takeoff blocked if engine off or fuel empty!
    if (this.isAutoTakingOff && (!this.engineOn || !hasFuel)) {
      this.isAutoTakingOff = false;
      this.mode = 'drive';
      this.targetMode = 'drive';
      this.showBanner(!hasFuel ? 'EMPTY FUEL · Refuel to Take Off' : 'Start Engine (F) to Take Off');
    }

    // Pressing LIFT / Ascend while grounded smoothly initiates takeoff if engine ON & fuel remains
    if (
      this.mode === 'drive' &&
      !this.isAutoTakingOff &&
      this.control.altitudeInput > 0.5 &&
      canPowerDrive &&
      vehicleSpec.canFly
    ) {
      this.mode = 'hover';
      this.targetMode = 'hover';
      this.carVel.y = 6.5;
      this.sound.playModeSwitch('hover');
    }

    // Continuous Per-Vehicle Fuel Consumption (ONLY decreases when engine is ON!)
    if (!this.isRefueling && this.engineOn && hasFuel) {
      let burnRate = vehicleSpec.idleBurnPerSec;
      if (this.mode === 'drive') {
        const speedNorm = Math.min(1, Math.abs(fwdSpeed) / 38);
        burnRate =
          vehicleSpec.idleBurnPerSec +
          this.control.throttle * vehicleSpec.driveBurnPerSec +
          speedNorm * vehicleSpec.driveBurnPerSec * 0.45;
      } else if (this.mode === 'hover') {
        burnRate =
          vehicleSpec.driveBurnPerSec * 1.45 +
          this.control.throttle * 0.14 +
          Math.abs(this.control.altitudeInput) * 0.08;
      } else {
        burnRate =
          vehicleSpec.driveBurnPerSec * 1.9 +
          this.control.throttle * 0.22 +
          Math.abs(this.control.altitudeInput) * 0.06;
      }
      if (boosting) burnRate += vehicleSpec.driveBurnPerSec * 0.9;
      this.setActiveFuel(this.save.fuelL - burnRate * fuelEff * dt);
    }

    // Stop engine and auto-descend if fuel reaches zero
    if (this.save.fuelL <= 0.05) {
      if (this.engineOn) {
        this.engineOn = false;
        this.save.engineOn = false;
        this.showBanner('EMPTY FUEL · Engine Stopped! Exit (E) or Call Fuel Delivery.');
        persistSaveData(this.save);
      }
      if (this.mode !== 'drive') {
        const groundY = this.city.getGroundHeight(this.carPos.x, this.carPos.z, this.carPos.y);
        if (this.carPos.y - groundY > 0.6) {
          this.carVel.y = Math.min(this.carVel.y, -7.5);
          this.mode = 'hover';
          this.targetMode = 'hover';
        } else {
          this.mode = 'drive';
          this.targetMode = 'drive';
          this.carVel.y = 0;
        }
      }
    }

    // Single chime when crossing below 20% fuel reserve
    const fuelPctNow = (this.save.fuelL / vehicleSpec.tankCapacityL) * 100;
    if (fuelPctNow < 20 && !this.lowFuelWarned) {
      this.lowFuelWarned = true;
      this.sound.playRadioBeep();
      this.showBanner(`LOW FUEL (${Math.round(fuelPctNow)}%) · Visit a Petrol Bunk (${vehicleSpec.fuelType.toUpperCase()})`);
    } else if (fuelPctNow >= 25) {
      this.lowFuelWarned = false;
    }

    if (this.mode === 'drive' && !this.isAutoTakingOff && !this.isAutoLanding) {
      // Engine breakdown (0%) stalls completely; <30% cuts top speed by 25%; flat tire pulls steering slightly
      const engineDead = Boolean(this.save.engineDead || this.integrity <= 0);
      const dmgCap = this.integrity < 30 ? 0.75 : 1.0;
      const fuelCapScale = canPowerDrive ? 1.0 : 0.0;
      const floodCap = this.floodedRoadNow ? 0.62 : 1.0;
      const specSpeedCap = vehicleSpec.topSpeedKmh / 3.6;
      const maxSpeed = engineDead || !this.engineOn ? 0 : Math.min(specSpeedCap, 48 * speedBonus) * (boosting ? 1.28 : 1.0) * dmgCap * floodCap * (hasFuel ? 1.0 : 0.0);
      const accelForce = engineDead || !this.engineOn ? 0 : (boosting ? 34 : 24) * speedBonus * fuelCapScale * dmgCap;
      const netDrive = this.isRefueling || this.fuelPanelOpen || engineDead || !this.engineOn ? 0 : this.control.throttle;
      const netBrake = this.isRefueling || this.fuelPanelOpen || engineDead ? 1 : this.control.brake;

      const handbraking = Boolean(this.control.handbrake);
      let nextFwd = fwdSpeed;
      if (handbraking) {
        nextFwd = THREE.MathUtils.damp(nextFwd, 0, 5.2, dt);
      } else if (netDrive > 0.01 && canPowerDrive) {
        nextFwd += netDrive * accelForce * dt;
      } else if (netBrake > 0.01) {
        if (fwdSpeed > 1.5) nextFwd -= netBrake * 38 * dt;
        else nextFwd -= netBrake * (canPowerDrive ? 15 : 0) * dt;
      } else {
        // Engine OFF or empty tank coasts gently to a stop (no instant freeze)
        nextFwd = THREE.MathUtils.damp(nextFwd, 0, canPowerDrive ? 1.35 : 0.85, dt);
      }
      nextFwd = THREE.MathUtils.clamp(nextFwd, canPowerDrive ? -18 : 0, Math.max(Math.abs(nextFwd), maxSpeed));
      if (!canPowerDrive && nextFwd > 0) {
        nextFwd = Math.max(0, THREE.MathUtils.damp(nextFwd, 0, 0.9, dt));
      }

      const turnDir = nextFwd >= -0.2 ? 1 : -1;
      const turnFactor = Math.min(1, Math.abs(nextFwd) / 7.5);
      const steerRate = (handbraking ? 2.55 : 1.95) * (1 - Math.min(0.45, Math.abs(nextFwd) / 85));
      const flatPull = this.save.flatTire && Math.abs(nextFwd) > 3 ? 0.11 : 0;
      this.carYaw += (this.control.steer + flatPull) * steerRate * turnFactor * turnDir * dt;

      const baseGrip = THREE.MathUtils.lerp(8.5, 4.4, this.wetFactorNow);
      const grip = handbraking ? 2.1 : baseGrip;
      const nextLat = THREE.MathUtils.damp(latSpeed, 0, grip, dt);

      _forward.set(-Math.sin(this.carYaw), 0, -Math.cos(this.carYaw));
      _right.set(Math.cos(this.carYaw), 0, -Math.sin(this.carYaw));
      this.carVel.x = _forward.x * nextFwd + _right.x * nextLat;
      this.carVel.z = _forward.z * nextFwd + _right.z * nextLat;

      const targetPitch = (netDrive - netBrake) * -0.025;
      const targetRoll = -this.control.steer * Math.min(1, Math.abs(nextFwd) / 20) * 0.045;
      this.pitchLean = THREE.MathUtils.damp(this.pitchLean, targetPitch, 7, dt);
      this.rollLean = THREE.MathUtils.damp(this.rollLean, targetRoll, 7, dt);

      const groundY = this.city.getGroundHeight(this.carPos.x, this.carPos.z, this.carPos.y + 1.2);
      if (this.carPos.y > groundY + 0.05) {
        this.carVel.y -= 28 * dt;
      } else {
        this.carPos.y = groundY;
        this.carVel.y = 0;
      }

      // Emergency hover lift if entering Azure Bay water
      for (const wr of this.city.waterRects) {
        if (
          this.carPos.x > wr.minX + 1 &&
          this.carPos.x < wr.maxX - 1 &&
          this.carPos.z > wr.minZ + 1 &&
          this.carPos.z < wr.maxZ - 1 &&
          this.carPos.y < 1.0
        ) {
          this.mode = 'hover';
          this.targetMode = 'hover';
          this.carPos.y = 2.8;
          this.carVel.y = 4;
          this.sound.playModeSwitch('hover');
          this.showBanner('Water Detected · Auto Hover Engaged');
        }
      }
    } else if (!this.isAutoTakingOff && !this.isAutoLanding) {
      const isFlight = this.mode === 'flight';
      const maxAirSpeed = (isFlight ? 68 : 28) * speedBonus * (boosting ? 1.32 : 1.0);
      const thrustAccel = (isFlight ? (boosting ? 46 : 30) : 18) * speedBonus;

      const yawRate = isFlight ? 1.65 : 2.1;
      this.carYaw += this.control.steer * yawRate * dt;
      _forward.set(-Math.sin(this.carYaw), 0, -Math.cos(this.carYaw));
      _right.set(Math.cos(this.carYaw), 0, -Math.sin(this.carYaw));

      let nextFwd = fwdSpeed;
      if (this.control.throttle > 0.01 && hasFuel) {
        nextFwd += this.control.throttle * thrustAccel * dt;
      } else if (this.control.brake > 0.01) {
        nextFwd -= this.control.brake * (isFlight ? 28 : 18) * dt;
      } else {
        nextFwd = THREE.MathUtils.damp(nextFwd, 0, isFlight ? 0.55 : 2.2, dt);
      }
      nextFwd = THREE.MathUtils.clamp(nextFwd, -16, maxAirSpeed);

      const nextLat = THREE.MathUtils.damp(latSpeed, 0, isFlight ? 3.2 : 5.0, dt);
      this.carVel.x = _forward.x * nextFwd + _right.x * nextLat;
      this.carVel.z = _forward.z * nextFwd + _right.z * nextLat;

      if (hasFuel) {
        const vertTarget = this.control.altitudeInput * (isFlight ? 26 : 16);
        this.carVel.y = THREE.MathUtils.damp(this.carVel.y, vertTarget, 4.8, dt);
      }

      const bankRoll = this.control.steer * (isFlight ? 0.34 : 0.14);
      const divePitch =
        this.control.altitudeInput * 0.16 - this.control.throttle * (isFlight ? 0.05 : 0.02);
      this.rollLean = THREE.MathUtils.damp(this.rollLean, bankRoll, 6, dt);
      this.pitchLean = THREE.MathUtils.damp(this.pitchLean, divePitch, 6, dt);
    }

    const prevX = this.carPos.x;
    const prevZ = this.carPos.z;
    this.carPos.x += this.carVel.x * dt;
    this.carPos.y += this.carVel.y * dt;
    this.carPos.z += this.carVel.z * dt;

    this.save.distanceKm += Math.hypot(this.carPos.x - prevX, this.carPos.z - prevZ) / 1000;

    if (Math.abs(this.carPos.x) > CITY_LIMIT) {
      this.carPos.x = Math.sign(this.carPos.x) * CITY_LIMIT;
      this.carVel.x *= -0.25;
    }
    if (Math.abs(this.carPos.z) > CITY_LIMIT) {
      this.carPos.z = Math.sign(this.carPos.z) * CITY_LIMIT;
      this.carVel.z *= -0.25;
    }
    if (this.carPos.y > 240) {
      this.carPos.y = 240;
      this.carVel.y = Math.min(0, this.carVel.y);
    }

    const groundY = this.city.getGroundHeight(this.carPos.x, this.carPos.z, this.carPos.y);
    this.lastGroundClearance = Math.max(0, this.carPos.y - groundY);
    if (this.carPos.y < groundY) {
      if (this.carVel.y < -16) {
        this.applyDamage(Math.abs(this.carVel.y) * 0.45 * armorFactor, this.carPos);
      }
      this.carPos.y = groundY;
      this.carVel.y = 0;
    }

    // Tunnel ceiling clamp
    for (const tv of this.city.tunnelVolumes) {
      if (
        this.carPos.x >= tv.minX &&
        this.carPos.x <= tv.maxX &&
        this.carPos.z >= tv.minZ &&
        this.carPos.z <= tv.maxZ &&
        this.carPos.y < tv.ceilingY + 1.2 &&
        this.carPos.y > tv.ceilingY - 1.6
      ) {
        this.carPos.y = tv.ceilingY - 1.6;
        this.carVel.y = Math.min(0, this.carVel.y);
      }
    }

    // Building & pump pillar AABB collision
    const carRadius = 1.65;
    for (const col of this.city.colliders) {
      if (this.carPos.y + 1.3 < col.minY || this.carPos.y > col.maxY - 0.6) continue;
      const closestX = THREE.MathUtils.clamp(this.carPos.x, col.minX, col.maxX);
      const closestZ = THREE.MathUtils.clamp(this.carPos.z, col.minZ, col.maxZ);
      const dx = this.carPos.x - closestX;
      const dz = this.carPos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < carRadius * carRadius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = carRadius - dist;
        this.carPos.x += nx * overlap;
        this.carPos.z += nz * overlap;

        const vn = this.carVel.x * nx + this.carVel.z * nz;
        if (vn < 0) {
          const impactSpeed = -vn;
          this.carVel.x -= 1.45 * vn * nx;
          this.carVel.z -= 1.45 * vn * nz;
          this.carVel.multiplyScalar(0.72);
          if (impactSpeed > 6) {
            this.applyDamage(impactSpeed * 0.55 * armorFactor, this.carPos);
          }
        }
      }
    }

    const tHit = this.traffic.checkPlayerCollision(this.carPos, carRadius);
    if (tHit.hit) {
      this.carPos.x += tHit.nx * 0.85;
      this.carPos.z += tHit.nz * 0.85;
      const speedNow = this.carVel.length();
      this.carVel.x = this.carVel.x * 0.45 + tHit.nx * 7;
      this.carVel.z = this.carVel.z * 0.45 + tHit.nz * 7;
      if (speedNow > 4) {
        this.applyDamage((speedNow * 0.42 + tHit.relSpeed * 0.25) * armorFactor, this.carPos);
        if (speedNow > 8 && this.hitPoliceCooldown <= 0) {
          this.hitPoliceCooldown = 5.5;
          this.triggerReaction('nearMiss', false);
          if (this.city?.isNearEventGround(this.carPos)) {
            this.triggerRallyPanicNow();
          }
          const nearPol = this.traffic.getNearestPoliceDist(this.carPos);
          if (nearPol < 85) {
            this.escalatePolice(1, 'Vehicle Collision Hit', 600);
          }
        }
      }
    }

    // Speed-based NPC impact logic (<20 minor, 20-50 serious + 108 Ambulance, >50 critical + Wanted >=3)
    if (this.npcs && this.mode === 'drive' && this.impactCooldown <= 0) {
      const carSpeedKmh = Math.abs(this.carVel.length() * 3.6);
      if (carSpeedKmh >= 6) {
        const hit = this.npcs.checkVehicleImpact(this.carPos, carSpeedKmh, 2.2);
        if (hit && hit.hit) {
          this.impactCooldown = 1.1;
          this.shakeIntensity = Math.min(1.0, this.shakeIntensity + (hit.severity === 'critical' ? 0.55 : hit.severity === 'serious' ? 0.3 : 0.12));
          this.sound.playImpact(hit.severity === 'critical' ? 0.9 : hit.severity === 'serious' ? 0.55 : 0.25);
          if (hit.severity === 'minor') {
            this.showReactionToast(hit.npcName, 'Enna da idichitu pora?! Drive carefully!', 'என்னடா இடிச்சிட்டு போற?! பாத்து ஓட்டு!', true);
            this.showBanner(`Minor bump with ${hit.npcName} (${Math.round(hit.speedKmh)} km/h)`);
          } else if (hit.severity === 'serious') {
            this.traffic.dispatchAmbulanceTo(hit.x, hit.z);
            this.showReactionToast('Crowd Alert', 'Aiyo! Call 108 Ambulance right away!', 'ஐயோ! உடனே 108 ஆம்புலன்ஸ் கூப்பிடுங்க!', true);
            this.escalatePolice(1, `Hit & Injury (${Math.round(hit.speedKmh)} km/h)`, 1500);
            this.showBanner(`Serious injury! 108 Ambulance dispatched to ${hit.npcName}`);
          } else {
            this.traffic.dispatchAmbulanceTo(hit.x, hit.z);
            const targetStars = Math.max(3, (this.police.wantedLevel || 0) + 2);
            this.escalatePolice(targetStars - (this.police.wantedLevel || 0), `Critical Crash (${Math.round(hit.speedKmh)} km/h)`, 4000);
            this.music.playSlotPath('police/singam_chase.mp3', true);
            this.showReactionToast('Emergency 108', 'Critical crash! Police task force alerted!', 'அவசர நிலை! போலீஸ் மற்றும் 108 விரைகிறது!', true);
            this.showBanner(`CRITICAL CRASH! Crowd gathered · 108 & Police dispatched!`);
          }
        }
      }
    }

    // Sabarimalai Pilgrimage Travel Rule: Normal road vehicles stop at Pamba Base (x = -414) -> continue on foot!
    if (this.mode === 'drive' && this.carPos.x < -414 && this.carPos.y < 10 && Math.abs(this.carPos.z) < 58) {
      this.carPos.x = -414;
      this.carVel.x = Math.max(0.5, this.carVel.x);
      if (this.pambaVehicleStopCooldown <= 0) {
        this.pambaVehicleStopCooldown = 5.5;
        this.showReactionToast(
          'Pamba Checkpost',
          'Vehicles stop at Pamba Base! Exit (E) & walk via Neelimala to Sannidhanam.',
          'வாகனங்கள் பம்பா வரை மட்டுமே! இறங்கி (E) நடந்து செல்லுங்கள்.',
          true
        );
        this.showBanner('Vehicles end at Pamba Base · Press E to exit & walk the pilgrimage trail');
      }
    }

    // Sabarimalai 18-Step Base Gate Check (Requires Black Mala + Irumudi from Alagar Kovil)
    const distSabGate = Math.hypot(this.carPos.x - -525, this.carPos.z - 0);
    if (distSabGate < 18 && this.carPos.x < -515) {
      if (!this.save.malaiWorn || !this.save.irumudiCollected) {
        this.carPos.x = -514.5;
        this.carVel.x = Math.max(2, this.carVel.x);
        if (this.sabarimalaiGateToastCooldown <= 0) {
          this.sabarimalaiGateToastCooldown = 5.0;
          this.showReactionToast(
            'Ayyappa Priest',
            'Wear Black Mala & Irumudi at Alagar Kovil first!',
            'முதலில் அழகர் கோவிலில் கருப்பு மாலை மற்றும் இருமுடி எடுங்கள்!',
            true
          );
          this.showBanner('18 Steps Closed: Visit Alagar Kovil for Mala & Irumudi (GPS set)');
          this.setGpsWaypoint({
            id: 'alagar_kovil_ritual',
            label: 'Alagar Kovil (Wear Mala)',
            tamilLabel: 'அழகர் கோவில்',
            x: -425,
            z: -85,
            category: 'Temple',
          });
        }
      }
    }
    const distSabSanctum = Math.hypot(this.carPos.x - -576, this.carPos.z - 0);
    if (distSabSanctum < 18 && this.save.malaiWorn && !this.save.sabarimalaiCompleted) {
      this.save.sabarimalaiCompleted = true;
      this.save.stamina = 100;
      this.save.hunger = 100;
      this.integrity = 100;
      this.sound.playBell();
      this.showReactionToast(
        'Sabarimalai Sanctum',
        'Swamiye Saranam Ayyappa! Pilgrimage Blessed!',
        'சுவாமியே சரணம் ஐயப்பா! யாத்திரை நிறைவடைந்தது!',
        true
      );
      this.showBanner('Sabarimalai 18 Steps Completed! Full blessings & stamina restored.');
      persistSaveData(this.save);
    }

    // Check Vertiport Landing Pads (auto-repair & recharge)
    this.isOnPad = false;
    this.padName = null;
    for (const pad of this.city.landingPads) {
      const dist = Math.hypot(this.carPos.x - pad.x, this.carPos.z - pad.z);
      if (dist <= pad.radius && Math.abs(this.carPos.y - pad.y) <= 2.4) {
        this.isOnPad = true;
        this.padName = pad.name;
        this.battery = Math.min(100, this.battery + dt * 32);
        this.integrity = Math.min(100, this.integrity + dt * 18);
        break;
      }
    }

    // Check Fuel Stations proximity (manual pump interaction workflow enforced!)
    let foundStation: typeof this.city.fuelStations[number] | null = null;
    let closestDist = Infinity;
    for (const st of this.city.fuelStations) {
      const d = Math.hypot(this.carPos.x - st.x, this.carPos.z - st.z);
      if (d < closestDist) closestDist = d;
      if (d <= st.radius && Math.abs(this.carPos.y - st.y) <= 2.6) {
        foundStation = st;
      }
    }
    this.nearestFuelDist = Number.isFinite(closestDist) ? Math.round(closestDist) : null;

    if (foundStation) {
      this.nearStationId = foundStation.id;
      this.nearStationName = foundStation.name;
      this.nearStationPrice =
        vehicleSpec.fuelType === 'diesel' ? this.dieselPricePerL : this.petrolPricePerL;
      // Legacy continuous refuel stops cleanly if engine gets turned on
      if (this.isRefueling && this.engineOn) {
        this.isRefueling = false;
      }
      if (this.isRefueling) {
        const flowRate = 18;
        const deltaL = Math.min(flowRate * dt, vehicleSpec.tankCapacityL - this.save.fuelL);
        if (deltaL > 0) {
          const cost = deltaL * this.nearStationPrice;
          if (this.save.credits >= cost) {
            this.setActiveFuel(this.save.fuelL + deltaL);
            this.save.credits = Math.max(0, this.save.credits - cost);
          } else {
            this.isRefueling = false;
            this.showBanner(`Insufficient balance (${formatInr(this.save.credits)}) · Refuelling paused`);
            persistSaveData(this.save);
          }
        }
        if (this.save.fuelL >= vehicleSpec.tankCapacityL - 0.1) {
          this.setActiveFuel(vehicleSpec.tankCapacityL);
          this.isRefueling = false;
          this.fullTankNotice = true;
          this.fullTankTimer = 3.5;
          this.sound.playCheckpoint(true);
          this.showBanner(`Tank Full · ${vehicleSpec.tankCapacityL} / ${vehicleSpec.tankCapacityL} L`);
          persistSaveData(this.save);
        }
      }
    } else {
      this.nearStationId = null;
      this.nearStationName = null;
      this.isRefueling = false;
    }

    // Keep auxiliary battery percentage synced with active vehicle's tank ratio
    this.battery = Math.round((this.save.fuelL / vehicleSpec.tankCapacityL) * 100);
    this.nearAtm = Boolean(
      this.nearBusiness && /bank|atm/i.test(`${this.nearBusiness.type} ${this.nearBusiness.name}`)
    );
    this.nearHouseEntrance = HOUSE_PROPERTIES.some(
      (h) => Math.hypot(this.carPos.x - h.x, this.carPos.z - h.z) < 20
    );
    this.nearAttendant = this.petrolBunks
      ? this.petrolBunks.getNearestAttendant(this.carPos, 18)
      : null;

    // Discover landmarks (including Tamil Nadu & Kerala heritage sites!)
    for (const lm of this.city.landmarks) {
      if (this.save.discoveredLandmarks.includes(lm.id)) continue;
      const dist = Math.hypot(this.carPos.x - lm.x, this.carPos.z - lm.z);
      if (dist < lm.radius && this.carPos.y < lm.y + 45) {
        this.save.discoveredLandmarks.push(lm.id);
        this.save.credits += 1500;
        if (
          lm.id === 'srirangam_temple' ||
          lm.id === 'thiruvanaikaval' ||
          lm.id === 'rameswaram' ||
          lm.id === 'sabarimala'
        ) {
          this.sound.playBell();
        } else {
          this.sound.playCheckpoint(false);
        }
        this.showBanner(`Landmark Discovered: ${lm.name} (+₹1,500)`);
        persistSaveData(this.save);
        this.notifyMapMarkers();
      }
    }

    // Peaceful temple bell chime when entering sacred heritage districts
    const districtNow = this.city.getDistrictName(this.carPos.x, this.carPos.z);
    if (
      districtNow !== this.lastBellDistrict &&
      (districtNow.includes('Srirangam') ||
        districtNow.includes('Thiruvanaikaval') ||
        districtNow.includes('Sabarimala'))
    ) {
      this.lastBellDistrict = districtNow;
      this.sound.playBell();
    } else if (
      !districtNow.includes('Srirangam') &&
      !districtNow.includes('Thiruvanaikaval') &&
      !districtNow.includes('Sabarimala')
    ) {
      this.lastBellDistrict = '';
    }

    // Nearby enterable business detection
    let foundBiz: BusinessDef | null = null;
    for (const b of this.city.businesses) {
      const d = Math.hypot(this.carPos.x - b.x, this.carPos.z - b.z);
      if (d <= b.radius && Math.abs(this.carPos.y - b.y) <= 4.5) {
        foundBiz = b;
        break;
      }
    }
    this.nearBusiness = foundBiz;
    if (!foundBiz && this.openBusiness) {
      this.openBusiness = null;
      this.businessFeedback = null;
    }

    // Nearby explorable Temple / Market entrance detection
    let foundSite: ExploreSiteDef | null = null;
    if (this.city.exploreSites) {
      for (const s of this.city.exploreSites) {
        const d = Math.hypot(this.carPos.x - s.entranceX, this.carPos.z - s.entranceZ);
        if (d <= s.entranceRadius && this.lastGroundClearance < 5) {
          foundSite = s;
          break;
        }
      }
    }
    this.nearExploreSite = foundSite;

    // Nearby interactable NPC detection
    this.nearNpc = this.npcs ? this.npcs.getNearestInteractable(this.carPos, 15) : null;
    if (this.activeNpc && (!this.nearNpc || this.nearNpc.id !== this.activeNpc.profile.id)) {
      if (this.carVel.length() > 4) this.activeNpc = null;
    }

    // Gentle hunger & stamina progression (restored via Tea Kadai / Restaurants / Hotels)
    this.save.hunger = Math.max(10, this.save.hunger - dt * 0.09);
    const staminaDrain = this.control.boost ? 0.35 : this.isWalking ? 0.22 : 0.04;
    this.save.stamina = Math.max(12, this.save.stamina - dt * staminaDrain);

    // Nearby job pickup marker detection
    let foundJob: JobDef | null = null;
    if (!this.activeJob) {
      for (const jb of JOBS_CATALOG) {
        const d = Math.hypot(this.carPos.x - jb.pickupX, this.carPos.z - jb.pickupZ);
        if (d < 22 && this.lastGroundClearance < 5) {
          foundJob = jb;
          break;
        }
      }
    }
    this.nearJobMarker = foundJob;

    // Active job simulation (pickup -> dropoff -> payout)
    this.updateActiveJob(dt);

    // Indian Police & Traffic Rules Enforcement (1-5 Wanted Stars + Singam Officer)
    const speedKmhNow = this.carVel.length() * 3.6;
    const speedLimit = this.city.getSpeedLimitKmh(this.carPos.x, this.carPos.z);
    this.police.speedLimitKmh = speedLimit;
    if (this.policeCooldown > 0) this.policeCooldown -= dt;
    if (this.police.alertTimer > 0 && !this.police.encounterActive) {
      this.police.alertTimer -= dt;
      if (this.police.alertTimer <= 0) {
        this.police.wanted = false;
        this.police.wantedLevel = 0;
        this.police.reason = null;
        this.police.radioMessage = null;
        this.police.singamActive = false;
      }
    }

    // Companion / citizen Tamil overspeed reaction
    if (this.mode === 'drive' && speedKmhNow > speedLimit + 42 && this.overspeedReactCooldown <= 0) {
      this.overspeedReactCooldown = 14;
      const comp = this.save.activeCompanionId
        ? COMPANION_DEFS.find((c) => c.id === this.save.activeCompanionId)
        : null;
      if (comp) {
        this.showReactionToast(comp.name, comp.fastReactEn, comp.fastReactTa, true);
      } else {
        this.triggerReaction('overspeed', true);
      }
    }

    if (this.mode === 'drive' && this.policeCooldown <= 0) {
      const nearPolDist = this.traffic.getNearestPoliceDist(this.carPos);
      if (nearPolDist < 72 && speedKmhNow > speedLimit + 28) {
        const excess = speedKmhNow - speedLimit;
        const deltaStars = excess > 85 ? 2 : 1;
        const fine = excess > 85 ? 1800 : excess > 50 ? 1000 : 500;
        this.escalatePolice(
          deltaStars,
          `Overspeeding (${Math.round(speedKmhNow)} in ${speedLimit} zone)`,
          fine
        );
        this.policeCooldown = 10;
      }
    }

    // Red-light jump detection at main road intersections
    if (this.mode === 'drive' && speedKmhNow > 32 && this.redLightCooldown <= 0) {
      for (const ix of ROAD_COORDS) {
        if (Math.abs(this.carPos.x - ix) > 9.5) continue;
        for (const iz of ROAD_COORDS) {
          if (Math.abs(this.carPos.z - iz) > 9.5) continue;
          const phase = this.city.getTrafficLightPhase(ix, iz);
          const headingNS = Math.abs(Math.cos(this.carYaw)) > Math.abs(Math.sin(this.carYaw));
          const redNow = headingNS ? !phase.nsGreen && !phase.nsYellow : !phase.ewGreen && !phase.ewYellow;
          if (redNow) {
            this.redLightCooldown = 9;
            this.sound.playWhistle();
            this.triggerReaction('redLight', false);
            this.escalatePolice(1, 'Red Light Jump', 500);
          }
          break;
        }
      }
    }

    // Active Police Escape Cooldown & Arrest Progress Countdown
    const nearestPolForArrest = this.traffic.getNearestPoliceDist(this.carPos);
    if (this.police.wanted && !this.police.encounterActive) {
      if (nearestPolForArrest > 120) {
        const nextEsc = Math.max(0, (this.police.escapeCooldownSec ?? 20) - dt);
        this.police.escapeCooldownSec = nextEsc;
        this.police.arrestProgress = Math.max(0, (this.police.arrestProgress ?? 0) - dt * 35);
        if (nextEsc <= 0) {
          this.police.wanted = false;
          this.police.wantedLevel = 0;
          this.police.reason = null;
          this.police.radioMessage = null;
          this.police.singamActive = false;
          this.police.arrestProgress = 0;
          this.police.escapeCooldownSec = 0;
          this.showBanner('Evaded Police! Wanted level cleared.');
        }
      } else {
        this.police.escapeCooldownSec = 20;
        if (nearestPolForArrest < 12 && speedKmhNow < 5.5 && this.mode === 'drive') {
          this.police.arrestProgress = Math.min(100, (this.police.arrestProgress ?? 0) + dt * 28.5);
          if (this.police.arrestProgress >= 100) {
            this.police.encounterActive = true;
            this.sound.playWhistle();
            this.triggerReaction('singam', true);
            this.showBanner('BUSTED / Arrested! Pay fine, Surrender or Attempt Escape!');
          }
        } else {
          this.police.arrestProgress = Math.max(0, (this.police.arrestProgress ?? 0) - dt * 22);
        }
      }
    } else if (!this.police.wanted) {
      this.police.arrestProgress = 0;
      this.police.escapeCooldownSec = 0;
    }

    // Singam Special Officer encounter trigger at 4-5 stars when police close in
    if (this.police.wanted && this.police.wantedLevel >= 4 && !this.police.encounterActive) {
      if (nearestPolForArrest < 19 && speedKmhNow < 30 && this.mode === 'drive') {
        this.police.encounterActive = true;
        this.sound.playWhistle();
        this.triggerReaction('singam', true);
        this.showBanner('Singam Special Officer Blocked You! Surrender or Escape!');
      }
    }

    this.updateMission(dt);
  }

  private applyDamage(amount: number, pos: THREE.Vector3): void {
    const dmg = Math.max(0, Math.min(28, amount));
    if (dmg < 1.2) return;
    this.integrity = Math.max(0, this.integrity - dmg);
    this.save.playerHealth = Math.max(0, (this.save.playerHealth ?? 100) - Math.round(dmg * 0.65));
    this.damageFlash = 1.0;
    this.shakeIntensity = Math.min(1.1, this.shakeIntensity + dmg * 0.06);
    if (dmg > 8) {
      this.hitstopTimer = 0.04;
      this.adjustReputation(-2);
      // Small flat-tire puncture chance on hard impacts off-center/fast
      if (!this.save.flatTire && Math.random() < 0.16) {
        this.save.flatTire = true;
        this.showBanner('Tire Punctured! Pulls left — repair via Phone or Puncture Shop (₹120)');
      }
    }
    this.sound.playImpact(dmg / 14);
    this.spawnSparks(pos, Math.min(22, Math.round(dmg * 1.6)));

    if (this.integrity <= 0) {
      this.integrity = 0;
      this.save.engineDead = true;
      this.isWrecked = true;
      this.pushNews('Disabled vehicle reported on main road. Tow service en route.', 'சாலையில் வாகனம் பழுதடைந்தது. டோவ் சேவை விரைகிறது.', 'traffic');
      this.showBanner('ENGINE DEAD · Exit on foot or call Tow Truck via Phone');
      this.emitHud();
    }
    if ((this.save.playerHealth ?? 100) <= 0 && !this.hospitalRecoveryActive) {
      this.triggerHospitalRecovery();
    }
  }

  private spawnSparks(origin: THREE.Vector3, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        p.x = origin.x + (Math.random() - 0.5) * 1.8;
        p.y = origin.y + 0.7 + Math.random() * 0.6;
        p.z = origin.z + (Math.random() - 0.5) * 1.8;
        p.vx = (Math.random() - 0.5) * 18;
        p.vy = 4 + Math.random() * 10;
        p.vz = (Math.random() - 0.5) * 18;
        p.maxLife = 0.35 + Math.random() * 0.35;
        p.life = p.maxLife;
        spawned++;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const base = i * 3;
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 22 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        this.particlePosArr[base] = p.x;
        this.particlePosArr[base + 1] = p.y;
        this.particlePosArr[base + 2] = p.z;
      } else {
        this.particlePosArr[base + 1] = -999;
      }
    }
    this.particlePoints.geometry.attributes.position.needsUpdate = true;
  }

  private updateMission(dt: number): void {
    const mission = MISSIONS[this.activeMission];
    if (!mission || mission.checkpoints.length === 0) {
      this.checkpointVisual.group.visible = false;
      return;
    }

    this.missionElapsed += dt;
    const cp = mission.checkpoints[this.checkpointIndex];
    if (!cp) return;

    this.checkpointVisual.group.visible = true;
    this.checkpointVisual.group.position.set(cp.x, cp.y, cp.z);

    const dist3d = Math.hypot(
      this.carPos.x - cp.x,
      this.carPos.y - cp.y,
      this.carPos.z - cp.z
    );
    const hitRadius = cp.kind === 'land' ? cp.radius : cp.radius + 2.2;
    const heightOk =
      cp.kind === 'land'
        ? Math.abs(this.carPos.y - cp.y) < 3.6 && this.carVel.length() < 16
        : true;

    if (dist3d <= hitRadius && heightOk) {
      this.save.checkpointsTotal += 1;
      this.checkpointIndex += 1;
      const isFinal = this.checkpointIndex >= mission.checkpoints.length;
      this.sound.playCheckpoint(isFinal);

      if (isFinal) {
        const elapsed = this.missionElapsed;
        const prevBest = this.save.bestTimes[mission.id];
        const isRecord = !prevBest || elapsed < prevBest;
        if (isRecord) this.save.bestTimes[mission.id] = elapsed;
        this.save.credits += mission.rewardCredits;
        if (mission.id === 'investigation') {
          this.save.investigationsSolved += 1;
        }
        this.showBanner(
          `${mission.name} Complete! +${mission.rewardCredits} CR${isRecord ? ' · Best Time' : ''}`
        );
        this.activeMission = 'free';
        this.checkpointIndex = 0;
        this.checkpointVisual.group.visible = false;
        persistSaveData(this.save);
      } else {
        const nextCp = mission.checkpoints[this.checkpointIndex];
        this.checkpointVisual.setStyle(nextCp.kind, nextCp.radius);
        this.showBanner(
          `Checkpoint ${this.checkpointIndex}/${mission.checkpoints.length} · ${nextCp.label}`
        );
      }
      this.emitHud();
    }
  }

  private updateCamera(dt: number, speedMs: number): void {
    const targetFov =
      this.cameraMode === 'cockpit'
        ? 68
        : this.cameraMode === 'cinematic'
        ? 54
        : 62 + Math.min(12, (speedMs / 48) * 12) + (this.control.boost ? 3 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.phase === 'title') {
      const r = 15.5;
      _camTargetPos.set(
        this.carPos.x + Math.sin(this.titleOrbitAngle) * r,
        this.carPos.y + 4.4 + Math.sin(this.titleOrbitAngle * 0.5) * 0.8,
        this.carPos.z + Math.cos(this.titleOrbitAngle) * r
      );
      _camLookAt.set(this.carPos.x, this.carPos.y + 2.2, this.carPos.z - 8);
      this.camPosCurrent.lerp(_camTargetPos, 1 - Math.exp(-dt * 4));
      this.camLookCurrent.lerp(_camLookAt, 1 - Math.exp(-dt * 4));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
      return;
    }

    if (this.phase === 'garage') {
      const r = 8.4;
      _camTargetPos.set(
        this.carPos.x + Math.sin(this.garageOrbitAngle) * r,
        this.carPos.y + 2.6,
        this.carPos.z + Math.cos(this.garageOrbitAngle) * r
      );
      _camLookAt.set(this.carPos.x, this.carPos.y + 0.9, this.carPos.z);
      this.camPosCurrent.lerp(_camTargetPos, 1 - Math.exp(-dt * 6));
      this.camLookCurrent.lerp(_camLookAt, 1 - Math.exp(-dt * 6));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
      return;
    }

    if (this.isWalking) {
      const backX = Math.sin(this.walkerYaw);
      const backZ = Math.cos(this.walkerYaw);
      _camTargetPos.set(
        this.walkerPos.x + backX * 5.2,
        this.walkerPos.y + 2.55,
        this.walkerPos.z + backZ * 5.2
      );
      _camLookAt.set(
        this.walkerPos.x - backX * 6,
        this.walkerPos.y + 1.55,
        this.walkerPos.z - backZ * 6
      );
      const smooth = 1 - Math.exp(-dt * 9);
      this.camPosCurrent.lerp(_camTargetPos, smooth);
      this.camLookCurrent.lerp(_camLookAt, smooth);
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
      return;
    }

    if (this.cameraMode === 'cockpit') {
      this.playerRig.cockpitCameraAnchor.getWorldPosition(_cockpitPos);
      this.playerRig.cockpitCameraAnchor.getWorldQuaternion(_worldQuat);
      _cockpitFwd.set(0, 0, -1).applyQuaternion(_worldQuat);
      this.camera.position.copy(_cockpitPos);
      _camLookAt.copy(_cockpitPos).addScaledVector(_cockpitFwd, 30);
      this.camera.lookAt(_camLookAt);
      return;
    }

    const camScale = this.save.cameraDistance;

    if (this.cameraMode === 'cinematic') {
      // Sweeping side-rear cinematic flying view
      const angle = this.carYaw + Math.sin(this.elapsedTime * 0.4) * 0.55 + 0.55;
      const dist = 13.5 * camScale;
      _camTargetPos.set(
        this.carPos.x + Math.sin(angle) * dist,
        this.carPos.y + 5.2 * camScale,
        this.carPos.z + Math.cos(angle) * dist
      );
      _camLookAt.set(this.carPos.x, this.carPos.y + 1.4, this.carPos.z);
      this.camPosCurrent.lerp(_camTargetPos, 1 - Math.exp(-dt * 4.2));
      this.camLookCurrent.lerp(_camLookAt, 1 - Math.exp(-dt * 6));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
      return;
    }

    // Third-person dynamic chase camera with drag-to-orbit auto-recenter
    if (!this.playDragging) {
      if (this.camOrbitTimer > 0) this.camOrbitTimer -= dt;
      else this.camOrbitYaw = THREE.MathUtils.damp(this.camOrbitYaw, 0, 3.2, dt);
    }
    const isAir = this.mode !== 'drive';
    const baseDist = isAir ? 10.6 + Math.min(3.5, speedMs * 0.04) : 8.8 + Math.min(2.6, speedMs * 0.035);
    const dist = baseDist * camScale;
    const height = (isAir ? 3.8 : 3.2) * (0.85 + camScale * 0.15);
    const orbitYaw = this.carYaw + this.camOrbitYaw;
    const backX = Math.sin(orbitYaw);
    const backZ = Math.cos(orbitYaw);

    _camTargetPos.set(
      this.carPos.x + backX * dist,
      this.carPos.y + height,
      this.carPos.z + backZ * dist
    );
    const camGround = this.city.getGroundHeight(_camTargetPos.x, _camTargetPos.z, _camTargetPos.y);
    if (_camTargetPos.y < camGround + 1.2) _camTargetPos.y = camGround + 1.2;

    _camLookAt.set(
      this.carPos.x - backX * 8,
      this.carPos.y + (isAir ? 1.5 : 1.2),
      this.carPos.z - backZ * 8
    );

    const smooth = 1 - Math.exp(-dt * 8.5);
    this.camPosCurrent.lerp(_camTargetPos, smooth);
    this.camLookCurrent.lerp(_camLookAt, smooth);

    const sx = (Math.random() - 0.5) * this.shakeIntensity * 0.65;
    const sy = (Math.random() - 0.5) * this.shakeIntensity * 0.45;
    this.camera.position.set(
      this.camPosCurrent.x + sx,
      this.camPosCurrent.y + sy,
      this.camPosCurrent.z
    );
    this.camera.lookAt(this.camLookCurrent);
  }

  private showBanner(msg: string): void {
    this.missionBanner = msg;
    this.missionBannerTimer = 3.2;
  }

  private notifyMapMarkers(): void {
    if (!this.onMapMarkersReady || !this.city) return;
    this.onMapMarkersReady([
      ...this.city.landmarks.map((l) => ({
        x: l.x,
        z: l.z,
        kind: (l.id.includes('srirangam') || l.id.includes('thiruvanaikaval') || l.id.includes('rameswaram')
          ? 'temple'
          : l.id.includes('beach')
          ? 'beach'
          : l.id.includes('sabarimala')
          ? 'hill'
          : 'landmark') as MapMarker['kind'],
        discovered: this.save.discoveredLandmarks.includes(l.id),
        label: l.name,
      })),
      ...this.city.landingPads.map((p) => ({
        x: p.x,
        z: p.z,
        kind: 'pad' as const,
        label: p.name,
      })),
      ...this.city.fuelStations.map((f) => ({
        x: f.x,
        z: f.z,
        kind: 'fuel' as const,
        label: f.name,
      })),
      ...this.city.businesses.map((b) => ({
        x: b.x,
        z: b.z,
        kind: (b.type === 'government' ? 'police' : 'business') as MapMarker['kind'],
        label: b.name,
      })),
      ...this.city.exploreSites
        .filter((s) => s.kind === 'market')
        .map((s) => ({
          x: s.entranceX,
          z: s.entranceZ,
          kind: 'market' as const,
          label: s.name,
        })),
      ...WORLD_TRANSIT_MARKERS.map((m) => ({
        x: m.x,
        z: m.z,
        kind: m.kind,
        label: m.name,
      })),
      ...HOUSE_PROPERTIES.map((h) => ({
        x: h.x,
        z: h.z,
        kind: 'house' as const,
        discovered: this.save.ownedHomes.includes(h.id),
        label: h.name,
      })),
    ]);
  }

  private emitHud(): void {
    const mission = MISSIONS[this.activeMission];
    const cp = mission.checkpoints[this.checkpointIndex];
    const nextDist = cp
      ? Math.round(Math.hypot(this.carPos.x - cp.x, this.carPos.y - cp.y, this.carPos.z - cp.z))
      : null;

    const activeVehicle = this.getActiveVehicleSpec();
    const ownedVehicles = VEHICLE_SPECS.filter((v) => this.save.ownedVehicleIds.includes(v.id));
    const fuelL = Math.round(this.save.fuelL * 10) / 10;
    const fuelPct = Math.round((this.save.fuelL / activeVehicle.tankCapacityL) * 100);
    const speedKmh = Math.round(this.carVel.length() * 3.6);
    const canRefuel =
      this.nearStationId !== null &&
      speedKmh <= 12 &&
      !this.engineOn &&
      this.save.fuelL < activeVehicle.tankCapacityL - 0.2 &&
      this.mode === 'drive';

    const interactPrompt = this.computeInteractPrompt(speedKmh);

    const waypointDistM = this.save.activeWaypoint
      ? Math.round(
          Math.hypot(
            (this.isWalking ? this.walkerPos.x : this.carPos.x) - this.save.activeWaypoint.x,
            (this.isWalking ? this.walkerPos.z : this.carPos.z) - this.save.activeWaypoint.z
          )
        )
      : null;

    const unreadMessages = this.save.phoneMessages.filter((m) => m.unread).length;
    const nearVideoScreen = this.city?.getNearestVideoScreen
      ? this.city.getNearestVideoScreen(this.isWalking ? this.walkerPos : this.carPos)
      : null;
    const nearEventGround = this.city?.isNearEventGround
      ? this.city.isNearEventGround(this.isWalking ? this.walkerPos : this.carPos)
      : false;

    this.onHudUpdate({
      phase: this.phase,
      loadingProgress: this.loadingProgress,
      loadingLabel: this.loadingLabel,
      speedKmh,
      altitudeM: Math.max(0, Math.round(this.carPos.y - 0.06)),
      fuelL,
      fuelCapacityL: activeVehicle.tankCapacityL,
      fuelPct,
      lowFuelWarning: fuelPct < 20,
      fuelEmpty: this.save.fuelL <= 0.05,
      nearStationId: this.nearStationId,
      nearStationName: this.nearStationName,
      nearStationPrice: this.nearStationPrice,
      isRefueling: this.isRefueling,
      canRefuel,
      fullTankNotice: this.fullTankNotice,
      nearestFuelDist: this.nearestFuelDist,
      battery: Math.round(this.battery),
      integrity: Math.round(this.integrity),
      mode: this.mode,
      targetMode: this.targetMode,
      cameraMode: this.cameraMode,
      cameraDistance: this.save.cameraDistance,
      headingRad: this.isWalking ? this.walkerYaw : this.carYaw,
      playerX: this.isWalking ? this.walkerPos.x : this.carPos.x,
      playerY: this.isWalking ? this.walkerPos.y : this.carPos.y,
      playerZ: this.isWalking ? this.walkerPos.z : this.carPos.z,
      districtName: this.isWalking && this.activeExploreSite
        ? this.activeExploreSite.name
        : this.city
        ? this.city.getDistrictName(this.carPos.x, this.carPos.z)
        : 'AMPERE Metro',
      timeOfDay: this.save.timeOfDay,
      weather: this.save.weather,
      isOnPad: this.isOnPad,
      padName: this.padName,
      activeMission: this.activeMission,
      missionName: mission.name,
      checkpointIndex: this.checkpointIndex,
      checkpointTotal: mission.checkpoints.length,
      missionElapsed: this.missionElapsed,
      nextCheckpointDist: nextDist,
      nextCheckpointX: cp ? cp.x : null,
      nextCheckpointZ: cp ? cp.z : null,
      nextCheckpointLabel: cp ? cp.label : null,
      missionBanner: this.missionBanner,
      credits: Math.round(this.save.credits),
      discoveredCount: this.save.discoveredLandmarks.length,
      totalLandmarks: this.city ? this.city.landmarks.length : 13,
      isAutoLanding: this.isAutoLanding,
      isAutoTakingOff: this.isAutoTakingOff,
      throttleInput: this.control.throttle,
      boostActive: this.control.boost && this.save.fuelL > 0.2,
      fpsWarning: this.fpsWarning,
      vehicle: { ...this.save.vehicle },
      quality: this.save.quality,
      resolutionScale: this.save.resolutionScale,
      drawDistance: this.save.drawDistance,
      shadowsEnabled: this.save.shadowsEnabled,
      effectsEnabled: this.save.effectsEnabled,
      autoCycleTime: this.save.autoCycleTime,
      muted: this.save.muted,
      soundVolume: this.save.soundVolume,
      showTouchControls: this.save.showTouchControls,
      discoveredLandmarks: [...this.save.discoveredLandmarks],
      bestTimes: { ...this.save.bestTimes },
      distanceKm: this.save.distanceKm,
      damageFlash: this.damageFlash,
      isWrecked: this.isWrecked,
      leftIndicator: this.isRefueling || this.steerSmooth > 0.28,
      rightIndicator: this.isRefueling || this.steerSmooth < -0.28,
      nearBusiness: this.nearBusiness,
      openBusiness: this.openBusiness,
      businessFeedback: this.businessFeedback,
      nearNpc: this.nearNpc,
      activeNpc: this.activeNpc,
      police: { ...this.police },
      friendsCount: Object.values(this.save.friendships).filter((v) => v >= 30).length,
      socialNetworkCount: this.save.socialNetworkCount,
      visitedBusinessCount: this.save.visitedBusinesses.length,
      investigationsSolved: this.save.investigationsSolved,
      isWalking: this.isWalking,
      nearExploreSite: this.nearExploreSite,
      activeExploreSite: this.activeExploreSite,
      nearBell: this.nearBell,
      nearSanctum: this.nearSanctum,
      language: this.save.language,
      voiceEnabled: this.save.voiceEnabled,
      notificationsEnabled: this.save.notificationsEnabled,
      phoneTheme: this.save.phoneTheme,
      shoppingList: [...this.save.shoppingList],
      phoneMessages: [...this.save.phoneMessages],
      unreadMessages,
      savedContacts: [...this.save.savedContacts],
      recentDestinations: [...this.save.recentDestinations],
      ownedHomes: [...this.save.ownedHomes],
      hotelBooking: this.save.hotelBooking ? { ...this.save.hotelBooking } : null,
      restaurantOrders: [...this.save.restaurantOrders],
      activeCall: this.activeCall ? { ...this.activeCall } : null,
      activeWaypoint: this.save.activeWaypoint ? { ...this.save.activeWaypoint } : null,
      waypointDistM,
      activeMeetup: this.activeMeetup ? { ...this.activeMeetup } : null,
      nearVideoScreen,
      nearEventGround,
      eventTheme: this.save.eventTheme,
      friendships: { ...this.save.friendships },
      hunger: Math.round(this.save.hunger),
      stamina: Math.round(this.save.stamina),
      inventory: [...this.save.inventory],
      jobsCompleted: this.save.jobsCompleted,
      activeJob: this.activeJob ? { ...this.activeJob } : null,
      activeCompanionId: this.save.activeCompanionId,
      activeCompanionName: this.save.activeCompanionId
        ? COMPANION_DEFS.find((c) => c.id === this.save.activeCompanionId)?.name ?? null
        : null,
      activeCompanionTier: this.save.activeCompanionId
        ? getRelationshipTier(this.save.friendships[this.save.activeCompanionId] ?? 0)
        : null,
      musicEnabled: this.save.musicEnabled,
      musicVolume: this.save.musicVolume,
      activeMusicSlot: this.music.getStatus().slot,
      activeMusicSource: this.music.getStatus().source,
      steeringStyle: this.save.steeringStyle,
      reactionToast: this.reactionToast ? { ...this.reactionToast } : null,
      rallyPanicActive: this.city?.isRallyPanicActive?.() ?? false,
      nearJobMarker: this.nearJobMarker,
      malaiWorn: Boolean(this.save.malaiWorn),
      irumudiCollected: Boolean(this.save.irumudiCollected),
      sabarimalaiCompleted: Boolean(this.save.sabarimalaiCompleted),
      dayCount: this.save.dayCount ?? 1,
      yearCount: this.save.yearCount ?? 2026,
      electionYear: this.save.electionYear ?? 2026,
      rulingParty: this.save.rulingParty ?? 'tvk',
      activeEventLabel: this.activeEventLabel,
      nearConcertArena: Math.hypot((this.isWalking ? this.walkerPos.x : this.carPos.x) - 385, (this.isWalking ? this.walkerPos.z : this.carPos.z) - -290) < 65,
      nearCricketStadium: Math.hypot((this.isWalking ? this.walkerPos.x : this.carPos.x) - 420, (this.isWalking ? this.walkerPos.z : this.carPos.z) - 85) < 80,
      nearSabarimalaiGate: Math.hypot((this.isWalking ? this.walkerPos.x : this.carPos.x) - -525, (this.isWalking ? this.walkerPos.z : this.carPos.z) - 0) < 30,
      nearAlagarTemple: Math.hypot((this.isWalking ? this.walkerPos.x : this.carPos.x) - -425, (this.isWalking ? this.walkerPos.z : this.carPos.z) - -85) < 38,
      tamilVoiceAvailable: this.tamilVoiceAvailable,
      reputation: this.save.reputation ?? 10,
      playerHealth: this.save.playerHealth ?? 100,
      flatTire: Boolean(this.save.flatTire),
      engineDead: Boolean(this.save.engineDead || this.integrity <= 0),
      petrolCanLiters: this.save.petrolCanLiters ?? 0,
      wetFactor: this.wetFactorNow,
      floodedRoad: this.floodedRoadNow,
      stormPausedEvents: this.stormPausedEvents,
      lawyerAvailable: (this.save.reputation ?? 0) >= 35 || this.save.jobsCompleted >= 2,
      disguiseActive: this.disguiseTimer > 0,
      hospitalRecoveryActive: this.hospitalRecoveryActive,
      hospitalRecoveryBill: this.hospitalRecoveryBill,
      activeNews: [...(this.save.activeNews ?? [])],
      transactionLog: [...(this.save.transactionLog ?? [])],
      blockedZones: [
        ...(this.save.weather === 'storm'
          ? [{ id: 'flood_underpass', label: 'Flooded Underpass', x: -120, z: 0, radius: 42, kind: 'flood' as const }]
          : []),
        ...(this.city?.isRallyPanicActive?.()
          ? [{ id: 'rally_block', label: 'Rally Crowd Block', x: 0, z: 476, radius: 55, kind: 'rally' as const }]
          : []),
      ],
      activeVehicle,
      ownedVehicles,
      vehicleFuels: { ...(this.save.vehicleFuels ?? {}) },
      engineOn: this.engineOn,
      doorState: this.doorState,
      nearVehicleToEnter: this.nearVehicleToEnter,
      nearFuelPump: this.nearFuelPump,
      fuelPanelOpen: this.fuelPanelOpen,
      fuelTxBusy: this.fuelTxBusy,
      petrolPricePerL: this.petrolPricePerL,
      dieselPricePerL: this.dieselPricePerL,
      jobOffer: this.jobOffer ? { ...this.jobOffer } : null,
      jobMenuOpen: this.jobMenuOpen,
      completedJobHistory: [...(this.save.completedJobHistory ?? [])],
      jobCooldowns: { ...(this.save.jobCooldowns ?? {}) },
      nearAtm: this.nearAtm,
      nearHouseEntrance: this.nearHouseEntrance,
      petrolModelStatus: this.petrolBunks?.getLoadStatus() ?? 'loading',
      refuelStage: this.refuelStage,
      liveRefuelLitres: this.liveRefuelLitres,
      liveRefuelCostInr: this.liveRefuelCostInr,
      liveRefuelFuelType: this.liveRefuelFuelType,
      nearAttendant: this.nearAttendant
        ? {
            name: this.nearAttendant.name,
            role: this.nearAttendant.role,
            stationName: this.nearAttendant.stationName,
            lineEn: this.nearAttendant.lineEn,
            lineTa: this.nearAttendant.lineTa,
          }
        : null,
      pilgrimageStage: this.getPilgrimageStage(),
      devotionalMode: this.devotionalMode,
      nearPilgrimFacility: this.getNearPilgrimFacility(),
      interactPrompt,
    });
  }

  private getNearPilgrimFacility(): HudSnapshot['nearPilgrimFacility'] {
    const pos = this.isWalking ? this.walkerPos : this.carPos;
    if (Math.hypot(pos.x - -564, pos.z - -32) < 19 && pos.y > 18) {
      return { kind: 'annadanam', label: 'Have Free Annadanam Meal (+40 Hunger)' };
    }
    if (Math.hypot(pos.x - -546, pos.z - -24) < 16 && pos.y > 18) {
      return { kind: 'prasadam', label: 'Collect Aravana & Appam Prasadam (₹80)' };
    }
    if (
      (Math.hypot(pos.x - -462, pos.z - -12) < 16 || Math.hypot(pos.x - -536, pos.z - -22) < 16) &&
      pos.y > 8
    ) {
      return { kind: 'water', label: 'Drink Pure Water (Free · +25 Stamina)' };
    }
    if (Math.hypot(pos.x - -398, pos.z - 34) < 24 && pos.y < 6) {
      return { kind: 'bus_city', label: 'Board KSRTC Bus to AMPERE City (₹60)' };
    }
    if (Math.hypot(pos.x - -170, pos.z - 470) < 26 && pos.y < 5) {
      return { kind: 'bus_pamba', label: 'KSRTC Pilgrimage Bus → Pamba Base (₹60)' };
    }
    return null;
  }

  private getPilgrimageStage(): string | null {
    const pos = this.isWalking ? this.walkerPos : this.carPos;
    if (pos.x > -378 || Math.abs(pos.z) > 195) return null;
    if (pos.x > -420) return '1/6 · Pamba Base & Ganapathy Temple';
    if (pos.x > -455) return '2/6 · Pamba Footbridge Crossing';
    if (pos.x > -488) return '3/6 · Neelimala Forest Climb';
    if (pos.x > -510) return '4/6 · Appachimedu Medical Point';
    if (pos.x > -535) return '5/6 · Saramkuthi & Nadappanthal';
    return '6/6 · Sannidhanam · Pathinettam Padi';
  }

  public toggleDevotionalMode(): void {
    this.devotionalMode = !this.devotionalMode;
    if (this.devotionalMode) {
      this.sound.playBell();
      this.showBanner('Devotional Visit Mode Enabled · Swamiye Saranam Ayyappa');
    } else {
      this.showBanner('Standard Exploration Mode');
    }
    this.emitHud();
  }

  public usePilgrimageFacility(kind: 'water' | 'annadanam' | 'prasadam'): void {
    this.sound.unlock(this.save.muted);
    if (kind === 'water') {
      this.save.stamina = Math.min(100, (this.save.stamina ?? 60) + 25);
      this.sound.playMessagePing();
      this.showBanner('Refreshed at Pure Drinking Water Station (+25 Stamina)');
    } else if (kind === 'annadanam') {
      this.save.hunger = Math.min(100, (this.save.hunger ?? 50) + 40);
      this.save.stamina = Math.min(100, (this.save.stamina ?? 60) + 15);
      this.sound.playBell();
      this.showBanner('Annadanam Prasad Served · +40 Hunger · +15 Stamina');
    } else if (kind === 'prasadam') {
      if (this.save.credits < 80) {
        this.showBanner('Need ₹80 for Aravana & Appam Prasadam Counter');
        return;
      }
      this.save.credits -= 80;
      this.save.hunger = Math.min(100, (this.save.hunger ?? 50) + 25);
      this.addInventoryItem('aravana_prasadam', 'Aravana & Appam Prasadam', 'food');
      this.sound.playCash();
      this.showBanner('Collected Sabarimala Aravana & Appam Prasadam (₹80)');
    }
    this.syncPersistentRuntimeState();
    persistSaveData(this.save);
    this.emitHud();
  }

  public rideKsrtcBus(dest: 'pamba' | 'city'): void {
    this.sound.unlock(this.save.muted);
    if (this.save.credits < 60) {
      this.showBanner('Need ₹60 for KSRTC Pilgrimage Bus ticket');
      return;
    }
    this.save.credits -= 60;
    this.sound.playHorn();
    if (dest === 'pamba') {
      this.isWalking = true;
      this.activeExploreSite = this.city.exploreSites.find((s) => s.id === 'pamba_ghat') ?? null;
      this.walkerPos.set(-404, 0.55, 22);
      this.walkerYaw = Math.PI / 2;
      this.walkerMesh.position.copy(this.walkerPos);
      this.walkerMesh.rotation.y = this.walkerYaw;
      this.showBanner('KSRTC Bus arrived at Pamba Base · Continue pilgrimage on foot');
    } else {
      this.isWalking = false;
      this.activeExploreSite = null;
      this.walkerMesh.visible = false;
      this.carPos.set(-170, 0.65, 456);
      this.carVel.set(0, 0, 0);
      this.carYaw = 0;
      this.showBanner('KSRTC Bus returned to AMPERE Central Bus Station');
    }
    this.syncPersistentRuntimeState();
    persistSaveData(this.save);
    this.emitHud();
  }

  // ---- Public API ----

  public startPlay(): void {
    this.sound.unlock(this.save.muted);
    this.music.unlock();
    this.phase = 'playing';
    this.emitHud();
  }

  public setPhase(phase: GamePhase): void {
    if (phase === 'playing') {
      this.sound.unlock(this.save.muted);
      this.music.unlock();
    }
    this.phase = phase;
    if (phase !== 'playing') this.keys.clear();
    this.emitHud();
  }

  public openGarage(): void {
    this.sound.unlock(this.save.muted);
    this.phase = 'garage';
    this.keys.clear();
    this.emitHud();
  }

  public toggleRefuel(): void {
    this.openFuelPanel();
  }

  public openBusinessPanel(): void {
    this.sound.unlock(this.save.muted);
    if (!this.nearBusiness) return;
    this.activeNpc = null;
    this.openBusiness = this.nearBusiness;
    this.businessFeedback = null;
    if (!this.save.visitedBusinesses.includes(this.nearBusiness.id)) {
      this.save.visitedBusinesses.push(this.nearBusiness.id);
      persistSaveData(this.save);
    }
    this.emitHud();
  }

  public closeBusinessPanel(): void {
    this.openBusiness = null;
    this.businessFeedback = null;
    this.emitHud();
  }

  public performBusinessAction(actionId: string): void {
    const biz = this.openBusiness;
    if (!biz) return;
    const act = biz.actions.find((a) => a.id === actionId);
    if (!act) return;
    if (act.cost > 0 && this.save.credits < act.cost) {
      this.businessFeedback = `Need ${formatInr(act.cost)} for ${act.label}.`;
      this.emitHud();
      return;
    }

    if (actionId === 'pay_fines') {
      if (this.save.finesOwed <= 0) {
        this.businessFeedback = 'Clean driving record — no pending traffic fines!';
      } else {
        const pay = Math.min(this.save.credits, this.save.finesOwed);
        this.save.credits -= pay;
        this.save.finesOwed -= pay;
        this.police.totalFines = this.save.finesOwed;
        this.police.wanted = false;
        this.police.wantedLevel = 0;
        this.police.reason = null;
        this.police.radioMessage = null;
        this.police.singamActive = false;
        this.police.encounterActive = false;
        this.businessFeedback =
          this.save.finesOwed <= 0
            ? `Settled ${formatInr(pay)} fine. Record cleared!`
            : `Paid ${formatInr(pay)}. ${formatInr(this.save.finesOwed)} remaining.`;
      }
      persistSaveData(this.save);
      this.sound.playCash();
      this.emitHud();
      return;
    }

    if (actionId === 'interest') {
      const nowMs = Date.now();
      if (nowMs - this.save.bankLastClaimMs < 60_000) {
        this.businessFeedback = 'Dividend already claimed recently — check back in a minute.';
      } else {
        this.save.bankLastClaimMs = nowMs;
        this.save.credits += 2500;
        this.businessFeedback = 'Received +₹2,500 EV Green Savings dividend!';
        this.sound.playCash();
      }
      persistSaveData(this.save);
      this.emitHud();
      return;
    }

    if (actionId === 'permit') {
      if (this.save.permitClaimed) {
        this.businessFeedback = 'Heritage Air Permit already issued to your craft.';
      } else {
        this.save.permitClaimed = true;
        this.save.credits += 5000;
        this.businessFeedback = 'TN Heritage Air Permit approved (+₹5,000 grant)!';
        this.sound.playCheckpoint(true);
      }
      persistSaveData(this.save);
      this.emitHud();
      return;
    }

    if (actionId === 'pitch') {
      this.save.credits += 3200;
      this.save.socialNetworkCount += 1;
      this.businessFeedback = 'Founders loved the Aether S9 demo (+₹3,200 & +1 Network)!';
      this.sound.playCash();
      persistSaveData(this.save);
      this.emitHud();
      return;
    }

    this.save.credits -= act.cost;
    if (actionId === 'coffee' || actionId === 'tea_lounge') {
      this.integrity = Math.min(100, this.integrity + 15);
      this.save.hunger = Math.min(100, this.save.hunger + 16);
      this.save.stamina = Math.min(100, this.save.stamina + 30);
      this.businessFeedback = 'Refreshed with Degree Filter Coffee! +30% stamina.';
    } else if (actionId === 'thali') {
      this.integrity = Math.min(100, this.integrity + 45);
      this.save.hunger = Math.min(100, this.save.hunger + 60);
      this.save.stamina = Math.min(100, this.save.stamina + 25);
      this.businessFeedback = 'Delicious banana-leaf meal! +60% hunger & +45% hull.';
    } else if (actionId === 'cake') {
      this.integrity = Math.min(100, this.integrity + 20);
      this.save.hunger = Math.min(100, this.save.hunger + 28);
      this.save.stamina = Math.min(100, this.save.stamina + 18);
      this.businessFeedback = 'Warm plum cake & chai enjoyed! +28% hunger.';
    } else if (actionId === 'gift_box' || actionId === 'souvenir') {
      this.save.socialNetworkCount += 2;
      this.addInventoryItem('gift_sweets', 'Grand Sweet Box', 'gift', 20);
      this.businessFeedback = 'Added Grand Sweet Box to gifts bag!';
    } else if (actionId === 'rest') {
      this.integrity = 100;
      this.save.hunger = Math.min(100, this.save.hunger + 20);
      this.save.stamina = 100;
      this.setActiveFuel(this.save.fuelL + 20);
      this.businessFeedback = 'Rested well! Stamina & Hull 100%, +20L fuel added.';
    } else if (actionId === 'accessory' || actionId === 'first_aid') {
      this.integrity = Math.min(100, this.integrity + 35);
      this.save.stamina = Math.min(100, this.save.stamina + 20);
      this.businessFeedback = 'Service complete! +35% integrity.';
    } else if (actionId === 'checkup') {
      this.integrity = 100;
      this.save.stamina = 100;
      this.businessFeedback = 'Full safety & health inspection complete (100%).';
    } else if (actionId === 'network') {
      this.save.socialNetworkCount += 2;
      this.businessFeedback = 'Connected with Chennai tech entrepreneurs!';
    }
    this.sound.playCash();
    persistSaveData(this.save);
    this.emitHud();
  }

  private getRelationLabel(score: number): NpcInteractionState['relationLabel'] {
    if (score >= 70) return 'Partner';
    if (score >= 40) return 'Friend';
    if (score >= 15) return 'Acquaintance';
    return 'New';
  }

  public toggleExploreSite(): void {
    this.sound.unlock(this.save.muted);
    if (this.isWalking) {
      this.activeExploreSite = null;
      this.enterVehicle(true);
      return;
    }
    if (!this.nearExploreSite) {
      this.exitVehicle();
      return;
    }
    this.openBusiness = null;
    this.activeNpc = null;
    this.carVel.set(0, 0, 0);
    this.isRefueling = false;
    this.isWalking = true;
    this.activeExploreSite = this.nearExploreSite;
    this.walkerPos.set(
      this.nearExploreSite.walkSpawnX,
      this.nearExploreSite.walkSpawnY,
      this.nearExploreSite.walkSpawnZ
    );
    this.walkerYaw = this.nearExploreSite.walkSpawnYaw;
    if (this.nearExploreSite.kind === 'temple') {
      this.sound.playBell();
    } else {
      this.sound.playGreet();
    }
    this.syncPersistentRuntimeState();
    persistSaveData(this.save);
    this.showBanner(`Exploring ${this.nearExploreSite.name}`);
    this.emitHud();
  }

  public ringTempleBell(): void {
    this.sound.unlock(this.save.muted);
    this.sound.playBell();
    this.showBanner('Sacred Brass Bell Echoes Through the Mandapam');
    this.emitHud();
  }

  private describeSpeechResult(res: { spoke: boolean; reason?: string; voiceUsed?: string }): string {
    if (res.spoke) return `Speaking (${res.voiceUsed ?? 'Voice'})`;
    if (res.reason === 'no_tamil_voice') {
      return 'No Tamil (ta-IN) voice installed on this device — showing Tamil text';
    }
    if (res.reason === 'disabled') return 'Voice muted';
    if (res.reason === 'unsupported') return 'Voice synthesis unavailable in this browser';
    return 'Text only';
  }

  public interactWithNearestNpc(): void {
    this.sound.unlock(this.save.muted);
    if (!this.nearNpc) {
      if (this.nearAttendant) {
        this.showReactionToast(
          `${this.nearAttendant.name} (${this.nearAttendant.role})`,
          this.nearAttendant.lineEn,
          this.nearAttendant.lineTa,
          true
        );
        this.sound.playGreet();
        this.emitHud();
      }
      return;
    }
    this.openBusiness = null;
    const score = this.save.friendships[this.nearNpc.id] ?? 0;
    const mem = this.npcMemories[this.nearNpc.id] ?? {};
    const tamilGreeting =
      this.nearNpc.tamilLine ??
      (mem.greeted ? 'மீண்டும் சந்தித்ததில் மகிழ்ச்சி!' : 'வணக்கம்! நலமா இருக்கீங்களா?');
    const speakText = this.save.language === 'ta' ? tamilGreeting : this.nearNpc.greeting;
    // Try optional custom MP3 voice clip under /assets/audio/dialogue/<id>.mp3
    if (this.save.voiceEnabled && !this.save.muted) {
      tryPlayDialogueMp3(this.nearNpc.id, this.save.soundVolume);
    }
    const res = speakNpcLine(
      speakText,
      this.nearNpc.role,
      this.save.language,
      this.save.voiceEnabled && !this.save.muted,
      this.save.soundVolume
    );
    const contactSaved = this.save.savedContacts.some((c) => c.npcId === this.nearNpc?.id || c.id === `npc_${this.nearNpc?.id}`);
    this.activeNpc = {
      profile: this.nearNpc,
      friendship: score,
      relationLabel: this.getRelationLabel(score),
      scheduleLabel: getScheduleLabel(this.nearNpc.role, this.save.timeOfDay, this.save.language),
      lastReply: null,
      tamilLine: tamilGreeting,
      malayalamLine: this.nearNpc.malayalamLine ?? null,
      memoryNote: formatMemoryNote(mem),
      choices: getChoicesForNpc(this.nearNpc, mem),
      negotiatedPrice: mem.bargainedPrice ?? null,
      contactSaved,
      speechStatus:
        this.save.language === 'ta' && !res.spoke
          ? 'Audio unavailable — Tamil text mode'
          : this.describeSpeechResult(res),
    };
    this.sound.playGreet();
    this.emitHud();
  }

  public performNpcChoice(choiceId: string): void {
    if (!this.activeNpc) return;
    const p = this.activeNpc.profile;
    const prevMem = this.npcMemories[p.id] ?? {};
    const outcome = resolveDialogueChoice(p, choiceId, prevMem, this.save.credits);
    const nextMem: NpcMemory = { ...prevMem, ...outcome.memoryPatch };
    this.npcMemories[p.id] = nextMem;

    const score = Math.min(100, (this.save.friendships[p.id] ?? 0) + outcome.friendshipDelta);
    this.save.friendships[p.id] = score;
    this.save.credits = Math.max(0, this.save.credits + outcome.creditDelta);
    if (outcome.integrityDelta > 0) {
      this.integrity = Math.min(100, this.integrity + outcome.integrityDelta);
    }
    if (choiceId === 'network' || choiceId === 'support') {
      this.save.socialNetworkCount += 1;
    }

    let contactSaved = this.save.savedContacts.some((c) => c.npcId === p.id || c.id === `npc_${p.id}`);
    if (choiceId === 'save_contact' && !contactSaved) {
      this.save.savedContacts.push({
        id: `npc_${p.id}`,
        name: p.name,
        roleLabel: p.roleLabel,
        phoneNumber: `9840${String(Math.floor(10000 + Math.abs(p.id.length * 1379) % 89999))}`,
        district: p.district,
        x: Math.round(this.carPos.x),
        z: Math.round(this.carPos.z),
        npcId: p.id,
      });
      contactSaved = true;
      this.sound.playMessagePing();
      this.showBanner(`Saved ${p.name} to Contacts`);
    }

    if (choiceId === 'invite_outing') {
      const destX = 60;
      const destZ = 202;
      this.activeMeetup = {
        id: `meetup_${Date.now()}`,
        friendName: p.name,
        destinationName: 'Spice Darbar (Filter Coffee)',
        x: destX,
        z: destZ,
        phase: 'going_to_friend',
        message: `Meet ${p.name} at Spice Darbar!`,
      };
      this.setGpsWaypoint({
        id: 'meetup_spice_darbar',
        label: `Meetup · ${p.name}`,
        tamilLabel: `சந்திப்பு · ${p.name}`,
        x: destX,
        z: destZ,
        category: 'Meetup',
      });
      this.showBanner(`Outing set! Drive to Spice Darbar to meet ${p.name}`);
    }

    if (outcome.banner) {
      this.showBanner(outcome.banner);
    }

    if (outcome.sound === 'bell') this.sound.playBell();
    else if (outcome.sound === 'checkpoint') this.sound.playCheckpoint(false);
    else this.sound.playGreet();

    const speakText = this.save.language === 'ta' ? outcome.tamilLine : outcome.reply.replace(/^[^:]+:\s*"?|"?$/g, '');
    const res = speakNpcLine(
      speakText,
      p.role,
      this.save.language,
      this.save.voiceEnabled && !this.save.muted,
      this.save.soundVolume
    );

    this.activeNpc = {
      profile: p,
      friendship: score,
      relationLabel: this.getRelationLabel(score),
      scheduleLabel: getScheduleLabel(p.role, this.save.timeOfDay, this.save.language),
      lastReply: outcome.reply,
      tamilLine: outcome.tamilLine,
      memoryNote: formatMemoryNote(nextMem),
      choices: getChoicesForNpc(p, nextMem),
      negotiatedPrice: nextMem.bargainedPrice ?? null,
      contactSaved,
      speechStatus: this.describeSpeechResult(res),
    };
    persistSaveData(this.save);
    this.emitHud();
  }

  public replayNpcSpeech(): void {
    if (!this.activeNpc) return;
    const text =
      this.save.language === 'ta'
        ? this.activeNpc.tamilLine ?? 'வணக்கம்!'
        : this.activeNpc.lastReply?.replace(/^[^:]+:\s*"?|"?$/g, '') ?? this.activeNpc.profile.greeting;
    const res = speakNpcLine(
      text,
      this.activeNpc.profile.role,
      this.save.language,
      !this.save.muted,
      this.save.soundVolume
    );
    this.activeNpc = {
      ...this.activeNpc,
      speechStatus: this.describeSpeechResult(res),
    };
    this.emitHud();
  }

  public closeNpcDialog(): void {
    stopSpeech();
    this.activeNpc = null;
    this.emitHud();
  }

  public cycleMode(): void {
    if (this.isAutoTakingOff || this.isAutoLanding) return;
    const spec = this.getActiveVehicleSpec();
    if (this.mode === 'drive') {
      if (!spec.canFly) {
        this.showBanner(`${spec.name} is ground-only`);
        this.emitHud();
        return;
      }
      if (this.save.fuelL <= 0.05) {
        this.showBanner('EMPTY FUEL · Refuel to Fly');
        this.emitHud();
        return;
      }
      if (!this.engineOn) {
        this.showBanner('Switch ON Engine (F) before taking off');
        this.emitHud();
        return;
      }
      this.mode = 'hover';
      this.targetMode = 'hover';
      if (this.carPos.y < 1.2) this.carVel.y = 7.5;
      this.sound.playModeSwitch('hover');
      this.showBanner('Hover Mode');
    } else if (this.mode === 'hover') {
      this.mode = 'flight';
      this.targetMode = 'flight';
      this.sound.playModeSwitch('flight');
      this.showBanner('Flight Mode');
    } else {
      this.triggerLand();
    }
    this.emitHud();
  }

  public triggerTakeOff(): void {
    if (this.isWrecked) return;
    const spec = this.getActiveVehicleSpec();
    if (!spec.canFly) {
      this.showBanner(`${spec.name} is ground-only`);
      this.emitHud();
      return;
    }
    if (this.save.fuelL <= 0.05) {
      this.showBanner('EMPTY FUEL · Refuel at a Petrol Bunk');
      this.emitHud();
      return;
    }
    if (!this.engineOn) {
      this.showBanner('Start Engine (F) before taking off');
      this.emitHud();
      return;
    }
    this.isAutoLanding = false;
    this.isAutoTakingOff = true;
    this.targetMode = 'flight';
    this.mode = 'hover';
    this.sound.playModeSwitch('flight');
    this.showBanner('Taking Off');
    this.emitHud();
  }

  public triggerLand(): void {
    if (this.mode === 'drive' && this.lastGroundClearance < 0.8) return;
    this.isAutoTakingOff = false;
    this.isAutoLanding = true;
    this.mode = 'hover';
    this.showBanner('Auto Landing Engaged');
    this.emitHud();
  }

  public toggleCamera(): void {
    const order: CameraMode[] = ['third', 'cockpit', 'cinematic'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.showBanner(
      this.cameraMode === 'third'
        ? 'Camera: Third-Person'
        : this.cameraMode === 'cockpit'
        ? 'Camera: Cockpit'
        : 'Camera: Cinematic'
    );
    this.emitHud();
  }

  public setCameraDistance(dist: number): void {
    this.save.cameraDistance = Math.max(0.75, Math.min(1.65, dist));
    persistSaveData(this.save);
    this.emitHud();
  }

  public toggleMute(): void {
    this.sound.unlock(this.save.muted);
    this.music.unlock();
    this.save.muted = !this.save.muted;
    this.sound.setMuted(this.save.muted);
    this.music.setMuted(this.save.muted);
    persistSaveData(this.save);
    this.emitHud();
  }

  public setWeather(weather: WeatherMode): void {
    this.save.weather = weather;
    persistSaveData(this.save);
    this.emitHud();
  }

  public cycleWeather(): void {
    const order: WeatherMode[] = ['clear', 'cloudy', 'rain', 'storm'];
    const next = order[(order.indexOf(this.save.weather) + 1) % order.length];
    this.setWeather(next);
  }

  public setTimeOfDay(_hour: number): void {
    // Locked to natural automatic cycle — manual override disabled
    this.save.autoCycleTime = true;
    this.emitHud();
  }

  public setAutoCycleTime(_enabled: boolean): void {
    // Locked to natural automatic cycle
    this.save.autoCycleTime = true;
    this.emitHud();
  }

  public setShowTouchControls(show: boolean): void {
    this.save.showTouchControls = show;
    persistSaveData(this.save);
    this.emitHud();
  }

  public setTouchInput(
    partial: Partial<
      Pick<
        ControlState,
        | 'touchSteer'
        | 'touchThrottle'
        | 'touchBrake'
        | 'touchReverse'
        | 'touchAltitude'
        | 'touchBoost'
        | 'touchHandbrake'
      >
    >
  ): void {
    Object.assign(this.control, partial);
  }

  public startMission(id: MissionId): void {
    this.activeMission = id;
    this.checkpointIndex = 0;
    this.missionElapsed = 0;
    const mission = MISSIONS[id];
    if (mission.checkpoints.length > 0) {
      const cp = mission.checkpoints[0];
      this.checkpointVisual.setStyle(cp.kind, cp.radius);
      this.checkpointVisual.group.position.set(cp.x, cp.y, cp.z);
      this.checkpointVisual.group.visible = true;
      this.showBanner(`${mission.name} · Head to ${cp.label}`);
    } else {
      this.checkpointVisual.group.visible = false;
      this.showBanner('Free Roam Mode');
    }
    this.phase = 'playing';
    this.emitHud();
  }

  public repairAndResetVehicle(): void {
    this.integrity = 100;
    this.save.engineDead = false;
    this.save.flatTire = false;
    this.save.playerHealth = Math.max(this.save.playerHealth ?? 100, 100);
    this.save.fuelL = Math.max(this.save.fuelL, 200); // rescue tow gives min 200L
    this.isWrecked = false;
    this.isRefueling = false;
    this.carVel.set(0, 0, 0);
    this.carPos.set(0, 0.06, 62);
    this.carYaw = 0;
    this.mode = 'drive';
    this.targetMode = 'drive';
    this.isAutoTakingOff = false;
    this.isAutoLanding = false;
    this.flightMorph = 0;
    this.phase = 'playing';
    this.showBanner('Vehicle Restored to Midtown Blvd');
    persistSaveData(this.save);
    this.emitHud();
  }

  public updateVehicleCustomization(patch: Partial<VehicleCustomization>): void {
    this.save.vehicle = { ...this.save.vehicle, ...patch };
    this.playerRig.applyCustomization(this.save.vehicle);
    persistSaveData(this.save);
    this.emitHud();
  }

  public upgradeStat(stat: 'speedLevel' | 'batteryLevel' | 'armorLevel'): void {
    const cur = this.save.vehicle[stat];
    if (cur >= 3) return;
    const cost = UPGRADE_COSTS[cur];
    if (this.save.credits < cost) return;
    this.save.credits -= cost;
    this.save.vehicle[stat] = cur + 1;
    persistSaveData(this.save);
    this.sound.playCheckpoint(false);
    this.emitHud();
  }

  public resetProgress(): void {
    this.save = clearSaveData();
    this.playerRig.applyCustomization(this.save.vehicle);
    this.notifyMapMarkers();
    this.repairAndResetVehicle();
  }

  // ---- AMPERE Smartphone, Tamil Voice, Life Sim, Video & Public Event API ----

  public setLanguage(lang: AppLanguage): void {
    this.save.language = lang;
    persistSaveData(this.save);
    this.emitHud();
  }

  public setVoiceEnabled(enabled: boolean): void {
    this.save.voiceEnabled = enabled;
    if (!enabled) stopSpeech();
    persistSaveData(this.save);
    this.emitHud();
  }

  public setNotificationsEnabled(enabled: boolean): void {
    this.save.notificationsEnabled = enabled;
    persistSaveData(this.save);
    this.emitHud();
  }

  public setSoundVolume(volume: number): void {
    this.save.soundVolume = Math.max(0, Math.min(1, volume));
    this.sound.setVolume(this.save.soundVolume);
    persistSaveData(this.save);
    this.emitHud();
  }

  public setPhoneTheme(theme: PhoneThemeId): void {
    this.save.phoneTheme = theme;
    persistSaveData(this.save);
    this.emitHud();
  }

  public addShoppingItem(label: string, category: ShoppingCategory): void {
    const clean = label.trim();
    if (!clean) return;
    this.save.shoppingList.unshift({
      id: `item_${Date.now()}`,
      label: clean,
      category,
      done: false,
    });
    persistSaveData(this.save);
    this.emitHud();
  }

  public toggleShoppingItem(id: string): void {
    this.save.shoppingList = this.save.shoppingList.map((it) =>
      it.id === id ? { ...it, done: !it.done } : it
    );
    persistSaveData(this.save);
    this.emitHud();
  }

  public removeShoppingItem(id: string): void {
    this.save.shoppingList = this.save.shoppingList.filter((it) => it.id !== id);
    persistSaveData(this.save);
    this.emitHud();
  }

  public markMessagesRead(contactId?: string): void {
    this.save.phoneMessages = this.save.phoneMessages.map((m) =>
      !contactId || m.contactId === contactId ? { ...m, unread: false } : m
    );
    persistSaveData(this.save);
    this.emitHud();
  }

  public sendPhoneMessage(contactId: string, text: string): void {
    const clean = text.trim();
    if (!clean) return;
    const now = Date.now();
    this.save.phoneMessages.push({
      id: `msg_${now}_p`,
      contactId,
      sender: 'player',
      textEn: clean,
      textTa: clean,
      timestampMs: now,
      unread: false,
    });
    const base = PHONE_CONTACTS.find((c) => c.id === contactId);
    const saved = this.save.savedContacts.find((c) => c.id === contactId);
    const replyEn = base
      ? base.id === 'police_100'
        ? 'Received! Follow local lane markings or visit Horizon Bank to clear any pending notices.'
        : base.id === 'ambulance_108'
        ? 'Thank you for checking in. Stay alert near West Avenue emergency cones.'
        : `Got your message! ${base.greetingEn}`
      : saved
      ? `Vanakkam! Glad to hear from you. Catch up around ${saved.district} soon!`
      : 'Message received! Vanakkam.';
    const replyTa = base ? base.greetingTa : 'வணக்கம்! உங்கள் செய்தி கிடைத்தது. விரைவில் சந்திப்போம்!';

    this.save.phoneMessages.push({
      id: `msg_${now + 1}_c`,
      contactId,
      sender: 'contact',
      textEn: replyEn,
      textTa: replyTa,
      timestampMs: now + 600,
      unread: false,
    });
    this.sound.playMessagePing();
    persistSaveData(this.save);
    this.emitHud();
  }

  public startPhoneCall(contactId: string): void {
    this.sound.unlock(this.save.muted);
    const base = PHONE_CONTACTS.find((c) => c.id === contactId);
    const saved = this.save.savedContacts.find((c) => c.id === contactId);
    const name = base?.name ?? saved?.name ?? 'Contact';
    const tamilName = base?.tamilName ?? saved?.tamilName ?? name;
    const roleLabel = base?.roleLabel ?? saved?.roleLabel ?? 'Local Contact';
    const lineEn = base?.greetingEn ?? `Hello! Calling from ${saved?.district ?? 'AMPERE City'}.`;
    const lineTa = base?.greetingTa ?? 'வணக்கம்! ஆம்பியர் நகரத்திலிருந்து பேசுகிறேன்.';
    this.activeCall = {
      contactId,
      name,
      tamilName,
      roleLabel,
      direction: 'outgoing',
      status: 'connected',
      durationSec: 0,
      lineEn,
      lineTa,
      role: base?.role ?? 'pedestrian',
    };
    this.callTickAccum = 0;
    this.sound.playPhoneRing();
    speakNpcLine(
      this.save.language === 'ta' ? lineTa : lineEn,
      this.activeCall.role,
      this.save.language,
      this.save.voiceEnabled && !this.save.muted,
      this.save.soundVolume
    );
    this.emitHud();
  }

  public answerPhoneCall(): void {
    if (!this.activeCall) return;
    this.activeCall = { ...this.activeCall, status: 'connected', durationSec: 0 };
    speakNpcLine(
      this.save.language === 'ta' ? this.activeCall.lineTa : this.activeCall.lineEn,
      this.activeCall.role,
      this.save.language,
      this.save.voiceEnabled && !this.save.muted,
      this.save.soundVolume
    );
    this.emitHud();
  }

  public rejectPhoneCall(): void {
    stopSpeech();
    this.activeCall = null;
    this.emitHud();
  }

  public endPhoneCall(): void {
    stopSpeech();
    this.activeCall = null;
    this.emitHud();
  }

  public setGpsWaypoint(wp: GpsWaypoint): void {
    this.save.activeWaypoint = wp;
    this.save.recentDestinations = [
      wp,
      ...this.save.recentDestinations.filter((d) => d.id !== wp.id),
    ].slice(0, 6);
    if (this.waypointBeacon) {
      this.waypointBeacon.position.set(wp.x, 0, wp.z);
      this.waypointBeacon.visible = true;
    }
    this.showBanner(`GPS Route Set: ${wp.label}`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public dropCustomWaypoint(x: number, z: number): void {
    const cx = Math.round(Math.max(-CITY_LIMIT, Math.min(CITY_LIMIT, x)));
    const cz = Math.round(Math.max(-CITY_LIMIT, Math.min(CITY_LIMIT, z)));
    const wp: GpsWaypoint = {
      id: 'custom_minimap_pin',
      label: `Custom Pin (${cx}, ${cz})`,
      tamilLabel: 'தனிப்பயன் இடம்',
      x: cx,
      z: cz,
      category: 'Custom Pin',
    };
    this.setGpsWaypoint(wp);
    this.sound.playMessagePing();
  }

  public clearGpsWaypoint(): void {
    this.save.activeWaypoint = null;
    if (this.waypointBeacon) this.waypointBeacon.visible = false;
    persistSaveData(this.save);
    this.emitHud();
  }

  public buyOrNavigateHouse(houseId: string): void {
    const house = HOUSE_PROPERTIES.find((h) => h.id === houseId);
    if (!house) return;
    if (!this.save.ownedHomes.includes(house.id)) {
      if (this.save.credits < house.priceCr) {
        this.showBanner(`Need ${formatInr(house.priceCr)} to buy ${house.name}`);
        this.emitHud();
        return;
      }
      this.save.credits -= house.priceCr;
      this.save.ownedHomes.push(house.id);
      this.sound.playCash();
      this.showBanner(`Purchased ${house.name}!`);
      this.notifyMapMarkers();
    }
    this.setGpsWaypoint({
      id: house.id,
      label: house.name,
      tamilLabel: house.tamilName,
      x: house.x,
      z: house.z,
      category: 'House',
    });
  }

  public bookHotelRoom(hotelId: string, roomId: string): void {
    const hotel = HOTEL_LISTINGS.find((h) => h.id === hotelId);
    const room = hotel?.rooms.find((r) => r.id === roomId);
    if (!hotel || !room) return;
    if (this.save.credits < room.ratePerNight) {
      this.showBanner(`Need ${formatInr(room.ratePerNight)} for ${room.name}`);
      this.emitHud();
      return;
    }
    this.save.credits -= room.ratePerNight;
    this.integrity = 100;
    this.save.stamina = 100;
    this.save.hunger = Math.min(100, this.save.hunger + 30);
    if (this.save.activeCompanionId) {
      const id = this.save.activeCompanionId;
      this.save.friendships[id] = Math.min(100, (this.save.friendships[id] ?? 0) + 12);
      this.triggerReaction('romance', false);
    }
    if (room.id === 'mg_exec' || room.id === 'hi_family') {
      this.setActiveFuel(this.save.fuelL + 20);
    }
    this.save.hotelBooking = {
      hotelId: hotel.id,
      hotelName: hotel.name,
      roomId: room.id,
      roomName: room.name,
      ratePerNight: room.ratePerNight,
      checkedInAtMs: Date.now(),
    };
    this.sound.playCash();
    this.showBanner(`Checked in: ${room.name} at ${hotel.name} (${formatInr(room.ratePerNight)})`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public orderRoomService(hotelId: string, dishId: string): void {
    const hotel = HOTEL_LISTINGS.find((h) => h.id === hotelId);
    const dish = hotel?.roomServiceMenu.find((d) => d.id === dishId);
    if (!hotel || !dish) return;
    if (this.save.credits < dish.priceCr) {
      this.showBanner(`Need ${formatInr(dish.priceCr)} for ${dish.name}`);
      this.emitHud();
      return;
    }
    this.save.credits -= dish.priceCr;
    this.integrity = Math.min(100, this.integrity + dish.integrityBonus);
    this.save.hunger = Math.min(100, this.save.hunger + Math.max(20, dish.integrityBonus * 1.4));
    this.save.stamina = Math.min(100, this.save.stamina + 20);
    this.save.restaurantOrders.unshift({
      id: `ord_${Date.now()}`,
      restaurantName: `${hotel.name} Room Service`,
      itemsSummary: dish.name,
      totalCr: dish.priceCr,
      status: 'Preparing',
      createdAtMs: Date.now(),
    });
    this.save.restaurantOrders = this.save.restaurantOrders.slice(0, 8);
    this.sound.playCash();
    this.showBanner(`Ordered ${dish.name} (${formatInr(dish.priceCr)})`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public checkoutHotel(): void {
    if (!this.save.hotelBooking) return;
    this.showBanner(`Checked out of ${this.save.hotelBooking.hotelName}`);
    this.save.hotelBooking = null;
    persistSaveData(this.save);
    this.emitHud();
  }

  public orderRestaurantFood(restaurantId: string, dishId: string): void {
    const rest = RESTAURANT_LISTINGS.find((r) => r.id === restaurantId);
    const dish = rest?.dishes.find((d) => d.id === dishId);
    if (!rest || !dish) return;
    if (this.save.credits < dish.priceCr) {
      this.showBanner(`Need ${formatInr(dish.priceCr)} for ${dish.name}`);
      this.emitHud();
      return;
    }
    this.save.credits -= dish.priceCr;
    this.integrity = Math.min(100, this.integrity + dish.integrityBonus);
    this.save.hunger = Math.min(100, this.save.hunger + Math.max(18, dish.integrityBonus * 1.5));
    this.save.stamina = Math.min(100, this.save.stamina + 20);
    this.save.restaurantOrders.unshift({
      id: `ord_${Date.now()}`,
      restaurantName: rest.name,
      itemsSummary: dish.name,
      totalCr: dish.priceCr,
      status: 'Preparing',
      createdAtMs: Date.now(),
    });
    this.save.restaurantOrders = this.save.restaurantOrders.slice(0, 8);
    this.sound.playCash();
    this.showBanner(`Order Placed: ${dish.name} (${formatInr(dish.priceCr)})`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public inviteFriendFromPhone(contactId: string): void {
    const contact = PHONE_CONTACTS.find((c) => c.id === contactId);
    if (!contact) return;
    this.activeMeetup = {
      id: `meetup_${Date.now()}`,
      friendName: contact.name,
      destinationName: `${contact.district} Meetup`,
      x: contact.x,
      z: contact.z,
      phase: 'going_to_friend',
      message: `Head to ${contact.district} to meet ${contact.name}!`,
    };
    this.setGpsWaypoint({
      id: `meet_${contact.id}`,
      label: `Meet ${contact.name}`,
      tamilLabel: `சந்திப்பு · ${contact.tamilName}`,
      x: contact.x,
      z: contact.z,
      category: 'Meetup',
    });
    this.sound.playMessagePing();
    this.emitHud();
  }

  public setEventTheme(theme: EventThemeId): void {
    this.save.eventTheme = theme;
    this.city?.setEventTheme?.(theme);
    const meta = PUBLIC_EVENT_THEMES.find((t) => t.id === theme);
    const slotMap: Record<EventThemeId, string> = {
      tvk: 'rallies/tvk_vijay.mp3',
      ntk: 'rallies/ntk_seeman.mp3',
      dmk: 'rallies/dmk_stalin.mp3',
      aiadmk: 'rallies/admk_meeting.mp3',
      bjp: 'rallies/tvk_vijay.mp3',
    };
    this.music.playSlotPath(slotMap[theme], true);
    this.activeEventLabel = meta ? `${meta.partyTag} Maanaadu` : `${theme.toUpperCase()} Rally`;
    if (meta) {
      this.showBanner(`${meta.partyTag}: ${meta.titleEn}`);
      speakNpcLine(
        this.save.language === 'ta' ? meta.speechTa : meta.speechEn,
        'system',
        this.save.language,
        this.save.voiceEnabled && !this.save.muted,
        this.save.soundVolume
      );
    }
    persistSaveData(this.save);
    this.emitHud();
  }

  public performAlagarMalaRitual(): void {
    if (this.save.malaiWorn && this.save.irumudiCollected) {
      this.showBanner('Mala & Irumudi already collected! Proceed to Sabarimalai.');
      return;
    }
    const cost = 150;
    if (this.save.credits >= cost) {
      this.save.credits -= cost;
    } else if ((this.save.bankINR ?? 0) >= cost) {
      this.save.bankINR -= cost;
    } else {
      this.showBanner('Need ₹150 for Black Mala & Irumudi offering!');
      return;
    }
    this.save.malaiWorn = true;
    this.save.irumudiCollected = true;
    this.save.alagarVisited = true;
    this.sound.playBell();
    this.music.playSlotPath('temple/pooja.mp3', false);
    this.showReactionToast(
      'Guru Swami',
      'Black Mala worn & Irumudi ready! Head to Sabarimalai 18 Steps.',
      'கருப்பு மாலை மற்றும் இருமுடி தயார்! சபரிமலை செல்லலாம்!',
      true
    );
    this.showBanner('Alagar Kovil Ritual Complete (₹150)! Sabarimalai 18 Steps Unlocked.');
    this.setGpsWaypoint({
      id: 'sabarimalai_temple',
      label: 'Sabarimalai 18 Steps',
      tamilLabel: 'சபரிமலை 18 படிகள்',
      x: -525,
      z: 0,
      category: 'Temple',
    });
    persistSaveData(this.save);
    this.emitHud();
  }

  public triggerConcertMode(artist: 'adhi' | 'anirudh'): void {
    const path = artist === 'adhi' ? 'concerts/adhi_live.mp3' : 'concerts/anirudh_live.mp3';
    this.music.playSlotPath(path, true);
    const name = artist === 'adhi' ? 'Hiphop Tamizha (Adhi)' : 'Anirudh';
    this.activeEventLabel = `${name} Live Concert`;
    this.showBanner(`${name} Live Concert ON! Lasers & Crowd Jumping!`);
    this.sound.playGreet();
    this.emitHud();
  }

  public triggerIplRoar(): void {
    this.music.playSlotPath('concerts/ipl_crowd.mp3', true);
    this.activeEventLabel = 'IPL Stadium · CSK vs RCB';
    this.showBanner('IPL Match Roar! Dhoni & Virat on the pitch!');
    this.sound.playWhistle();
    this.emitHud();
  }

  public toggleNearestVideoPlayback(): void {
    const pos = this.isWalking ? this.walkerPos : this.carPos;
    const screen = this.city?.getNearestVideoScreen?.(pos);
    if (!screen) return;
    this.city?.toggleVideoScreenPlayback?.(screen.id);
    this.emitHud();
  }

  public cycleNearestVideoChannel(): void {
    const pos = this.isWalking ? this.walkerPos : this.carPos;
    const screen = this.city?.getNearestVideoScreen?.(pos);
    if (!screen) return;
    this.city?.cycleVideoScreenChannel?.(screen.id);
    this.emitHud();
  }

  public payFinesNow(): void {
    if (this.save.finesOwed <= 0) return;
    const pay = Math.min(this.save.credits, this.save.finesOwed);
    if (pay <= 0) {
      this.showBanner('Not enough rupees to settle fines');
      this.emitHud();
      return;
    }
    this.save.credits -= pay;
    this.save.finesOwed -= pay;
    this.police.totalFines = this.save.finesOwed;
    if (this.save.finesOwed <= 0) {
      this.police.wanted = false;
      this.police.wantedLevel = 0;
      this.police.reason = null;
      this.police.radioMessage = null;
      this.police.singamActive = false;
      this.police.encounterActive = false;
    }
    this.sound.playCash();
    this.showBanner(`Paid ${formatInr(pay)} fine${this.save.finesOwed <= 0 ? ' · Clear Record!' : ''}`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public honkHorn(): void {
    this.sound.unlock(this.save.muted);
    this.sound.playHorn();
    if (this.city?.isNearEventGround(this.isWalking ? this.walkerPos : this.carPos)) {
      this.triggerRallyPanicNow();
    } else if (this.hornCooldown <= 0) {
      this.hornCooldown = 2.4;
      this.triggerReaction('honk', false);
    }
  }

  public triggerRallyPanicNow(): void {
    this.city?.triggerRallyPanic?.();
    this.npcs?.triggerPanicAt?.(0, 476);
    this.sound.playSiren();
    this.triggerReaction('rallyPanic', false);
    this.showBanner('Crowd Alert! Ambulance 108 & Police clearing the rally ground!');
    this.emitHud();
  }

  private pushNews(titleEn: string, titleTa: string, category: 'traffic' | 'weather' | 'crime' | 'sports' | 'event' | 'power'): void {
    const list = this.save.activeNews ?? [];
    list.unshift({
      id: `news_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      titleEn,
      titleTa,
      category,
      timestampMs: Date.now(),
    });
    this.save.activeNews = list.slice(0, 18);
  }

  private recordTx(label: string, amountInr: number, category: 'fuel' | 'shop' | 'job' | 'fine' | 'hospital' | 'repair' | 'ritual' | 'bank'): void {
    const list = this.save.transactionLog ?? [];
    list.unshift({
      id: `tx_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      label,
      amountInr: Math.round(amountInr),
      category,
      timestampMs: Date.now(),
    });
    this.save.transactionLog = list.slice(0, 30);
  }

  private adjustReputation(delta: number): void {
    this.save.reputation = Math.max(-100, Math.min(100, Math.round((this.save.reputation ?? 10) + delta)));
  }

  private triggerHospitalRecovery(): void {
    const bill = 200 + Math.floor(Math.random() * 900);
    const paid = Math.min(this.save.credits, bill);
    this.save.credits = Math.max(0, this.save.credits - paid);
    this.save.playerHealth = 100;
    this.save.stamina = 100;
    this.save.hunger = Math.max(60, this.save.hunger);
    this.save.timeOfDay = (this.save.timeOfDay + 4) % 24;
    this.integrity = Math.max(this.integrity, 65);
    this.save.engineDead = false;
    this.isWrecked = false;
    this.hospitalRecoveryActive = true;
    this.hospitalRecoveryBill = paid;
    this.carVel.set(0, 0, 0);
    this.carPos.set(-140, 0.06, 120);
    this.recordTx('108 Hospital Treatment Bill', -paid, 'hospital');
    this.pushNews('108 Ambulance rushed injured driver to Govt Hospital.', '108 ஆம்புலன்ஸ் காயமடைந்த ஓட்டுநரை அரசு மருத்துவமனையில் சேர்த்தது.', 'traffic');
    this.sound.playSiren();
    persistSaveData(this.save);
    this.emitHud();
  }

  public dismissHospitalRecovery(): void {
    this.hospitalRecoveryActive = false;
    this.emitHud();
  }

  public callTowTruck(): void {
    const fee = Math.max(400, Math.min(1500, Math.round((100 - this.integrity) * 14)));
    const pay = Math.min(this.save.credits, fee);
    this.save.credits = Math.max(0, this.save.credits - pay);
    this.integrity = 100;
    this.save.engineDead = false;
    this.save.flatTire = false;
    this.isWrecked = false;
    this.save.fuelL = Math.max(this.save.fuelL, 60);
    this.carVel.set(0, 0, 0);
    this.recordTx('Roadside Tow & Mechanic Repair', -pay, 'repair');
    this.sound.playCash();
    this.showBanner(`Tow Mechanic repaired vehicle & topped 60L (${formatInr(pay)})`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public repairFlatTire(): void {
    if (!this.save.flatTire) {
      this.showBanner('All tires are healthy!');
      return;
    }
    const fee = 120;
    const pay = Math.min(this.save.credits, fee);
    this.save.credits = Math.max(0, this.save.credits - pay);
    this.save.flatTire = false;
    this.recordTx('Roadside Puncture Repair', -pay, 'repair');
    this.sound.playCash();
    this.showBanner(`Puncture Fixed (${formatInr(pay)})! Steering straight again.`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public buyPetrolCan(liters: 2 | 5): void {
    const cost = liters === 2 ? 210 : 540;
    if (this.save.credits < cost) {
      this.showBanner(`Need ${formatInr(cost)} for ${liters}L Emergency Petrol Can`);
      return;
    }
    this.save.credits -= cost;
    this.save.petrolCanLiters = liters;
    this.recordTx(`${liters}L Emergency Petrol Can`, -cost, 'fuel');
    this.sound.playCash();
    this.showBanner(`Bought ${liters}L Petrol Can (${formatInr(cost)}). Tap Pour to refill!`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public pourPetrolCan(): void {
    const l = this.save.petrolCanLiters ?? 0;
    if (l <= 0) return;
    const spec = this.getActiveVehicleSpec();
    const added = Math.min(l, spec.tankCapacityL - this.save.fuelL);
    if (added <= 0.05) {
      this.showBanner('Tank is already full!');
      this.emitHud();
      return;
    }
    this.setActiveFuel(this.save.fuelL + added);
    this.save.petrolCanLiters = 0;
    this.showBanner(`Poured ${added.toFixed(1)}L reserve fuel! Press Engine (F) to restart.`);
    this.sound.playCash();
    persistSaveData(this.save);
    this.emitHud();
  }

  public deliverEmergencyFuel(): void {
    const cost = 350;
    const pay = Math.min(this.save.credits, cost);
    const spec = this.getActiveVehicleSpec();
    const added = Math.min(15, Math.max(0, spec.tankCapacityL - this.save.fuelL));
    this.save.credits = Math.max(0, this.save.credits - pay);
    this.setActiveFuel(this.save.fuelL + added);
    this.recordTx(`Emergency Fuel Delivery (${added.toFixed(1)}L)`, -pay, 'fuel');
    this.sound.playCash();
    this.showBanner(`Emergency Fuel Delivered! +${added.toFixed(1)}L added (${formatInr(pay)})`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public surrenderAndPayFine(): void {
    const fine = Math.max(500, this.save.finesOwed || this.police.fineAmount || 1500);
    const pay = Math.min(this.save.credits, fine);
    this.save.credits = Math.max(0, this.save.credits - pay);
    this.save.finesOwed = Math.max(0, this.save.finesOwed - pay);
    this.police.wanted = false;
    this.police.wantedLevel = 0;
    this.police.alertTimer = 0;
    this.police.reason = null;
    this.police.radioMessage = null;
    this.police.singamActive = false;
    this.police.encounterActive = false;
    this.police.arrestProgress = 0;
    this.police.escapeCooldownSec = 0;
    this.police.totalFines = this.save.finesOwed;
    this.carVel.set(0, 0, 0);
    this.adjustReputation(5);
    this.recordTx('Police Fine / Bail Settled', -pay, 'fine');
    this.sound.playCash();
    this.showBanner(`Bail Paid (${formatInr(pay)}). Released outside Police Station.`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public callLawyerForBail(): void {
    const baseFine = Math.max(500, this.save.finesOwed || this.police.fineAmount || 1500);
    const halfFine = Math.round(baseFine * 0.5);
    const pay = Math.min(this.save.credits, halfFine);
    this.save.credits = Math.max(0, this.save.credits - pay);
    this.save.finesOwed = 0;
    this.police.wanted = false;
    this.police.wantedLevel = 0;
    this.police.encounterActive = false;
    this.police.arrestProgress = 0;
    this.police.escapeCooldownSec = 0;
    this.police.singamActive = false;
    this.police.totalFines = 0;
    this.recordTx('Lawyer Reduced Bail (50% off)', -pay, 'fine');
    this.sound.playCash();
    this.showBanner(`Lawyer cleared case! Reduced bail paid: ${formatInr(pay)}`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public serveBriefSentence(): void {
    const fee = Math.min(this.save.credits, 300);
    this.save.credits = Math.max(0, this.save.credits - fee);
    this.save.timeOfDay = (this.save.timeOfDay + 8) % 24;
    this.save.playerHealth = 100;
    this.save.stamina = 100;
    this.save.finesOwed = 0;
    this.police.wanted = false;
    this.police.wantedLevel = 0;
    this.police.encounterActive = false;
    this.police.arrestProgress = 0;
    this.police.escapeCooldownSec = 0;
    this.police.singamActive = false;
    this.police.totalFines = 0;
    this.recordTx('Station Custody Fee (+8h)', -fee, 'fine');
    this.pushNews('Suspect released from Police Station after serving brief sentence.', 'காவல் நிலையத்தில் இருந்து சிறிய தண்டனைக்குப் பிறகு விடுதலை.', 'crime');
    this.showBanner('Served 8h brief sentence. Health 100% & Wanted cleared.');
    persistSaveData(this.save);
    this.emitHud();
  }

  public attemptEscape(): void {
    this.police.encounterActive = false;
    this.police.arrestProgress = 0;
    this.police.alertTimer = Math.max(this.police.alertTimer, 18);
    this.adjustReputation(-4);
    this.showBanner('Escape attempt! Evade police sightlines!');
    this.emitHud();
  }

  // ---- Repaired Vehicle, Engine, Door, Fuel Bunk, Context Interact & Job APIs ----

  public setMapToggleHandler(cb: (() => void) | null): void {
    this.mapToggleCb = cb;
  }

  public getActiveVehicleSpec(): VehicleSpec {
    const found = VEHICLE_SPECS.find((v) => v.id === this.save.activeVehicleId);
    return found ?? VEHICLE_SPECS[0];
  }

  private setActiveFuel(liters: number): void {
    const spec = this.getActiveVehicleSpec();
    const clamped = Math.max(0, Math.min(spec.tankCapacityL, liters));
    if (!this.save.vehicleFuels) this.save.vehicleFuels = {};
    this.save.vehicleFuels[spec.id] = clamped;
    this.save.fuelL = clamped;
  }

  private syncPersistentRuntimeState(): void {
    const spec = this.getActiveVehicleSpec();
    if (!this.save.vehicleFuels) this.save.vehicleFuels = {};
    if (!this.save.vehicleConditions) this.save.vehicleConditions = {};
    this.save.vehicleFuels[spec.id] = this.save.fuelL;
    this.save.vehicleConditions[spec.id] = Math.round(this.integrity);
    this.save.engineOn = this.engineOn;
    this.save.savedActiveJob = this.activeJob ? { ...this.activeJob } : null;
    this.save.savedCarPos = {
      x: Math.round(this.carPos.x * 100) / 100,
      y: Math.round(this.carPos.y * 100) / 100,
      z: Math.round(this.carPos.z * 100) / 100,
      yaw: Math.round(this.carYaw * 1000) / 1000,
    };
    this.save.savedPlayerPos = {
      x: Math.round(this.walkerPos.x * 100) / 100,
      y: Math.round(this.walkerPos.y * 100) / 100,
      z: Math.round(this.walkerPos.z * 100) / 100,
      yaw: Math.round(this.walkerYaw * 1000) / 1000,
    };
    this.save.savedIsWalking = this.isWalking;
  }

  public toggleEngine(): void {
    this.sound.unlock(this.save.muted);
    if (this.isWalking) return;
    if (this.engineOn) {
      this.engineOn = false;
      this.save.engineOn = false;
      this.sound.playRadioBeep();
      this.showBanner('Engine OFF');
    } else {
      if (this.save.fuelL <= 0.05) {
        this.showBanner('EMPTY FUEL · Refuel before starting engine!');
        this.sound.playRadioBeep();
        this.emitHud();
        return;
      }
      if (this.save.engineDead || this.integrity <= 0) {
        this.showBanner('Engine Damaged · Call Mechanic via Smartphone');
        this.sound.playRadioBeep();
        this.emitHud();
        return;
      }
      this.engineOn = true;
      this.save.engineOn = true;
      this.sound.playModeSwitch('drive');
      this.showBanner(`Engine ON · ${this.getActiveVehicleSpec().name}`);
    }
    this.syncPersistentRuntimeState();
    persistSaveData(this.save);
    this.emitHud();
  }

  public switchVehicle(vehicleId: string): void {
    const target = VEHICLE_SPECS.find((v) => v.id === vehicleId);
    if (!target || !this.save.ownedVehicleIds.includes(vehicleId)) return;
    // Save current vehicle's fuel & condition
    const prev = this.getActiveVehicleSpec();
    if (!this.save.vehicleFuels) this.save.vehicleFuels = {};
    if (!this.save.vehicleConditions) this.save.vehicleConditions = {};
    this.save.vehicleFuels[prev.id] = this.save.fuelL;
    this.save.vehicleConditions[prev.id] = Math.round(this.integrity);

    this.save.activeVehicleId = target.id;
    const nextFuel = this.save.vehicleFuels[target.id] ?? target.tankCapacityL * 0.75;
    this.setActiveFuel(nextFuel);
    this.integrity = Math.max(0, Math.min(100, this.save.vehicleConditions[target.id] ?? 100));
    this.save.engineDead = this.integrity <= 0;
    this.engineOn = this.save.fuelL > 0.05 && !this.save.engineDead;
    if (!target.canFly && this.mode !== 'drive') {
      this.mode = 'drive';
      this.targetMode = 'drive';
    }
    this.lowFuelWarned = false;
    this.showBanner(`Switched to ${target.name} (${target.fuelType.toUpperCase()} · ${Math.round(this.save.fuelL)}/${target.tankCapacityL}L)`);
    this.syncPersistentRuntimeState();
    persistSaveData(this.save);
    this.emitHud();
  }

  private isSpotBlocked(x: number, z: number, radius = 0.7): boolean {
    if (Math.abs(x) > CITY_LIMIT - 8 || Math.abs(z) > CITY_LIMIT - 8) return true;
    for (const col of this.city.colliders) {
      if (this.carPos.y + 1.4 < col.minY || this.carPos.y > col.maxY - 0.5) continue;
      const cx = THREE.MathUtils.clamp(x, col.minX, col.maxX);
      const cz = THREE.MathUtils.clamp(z, col.minZ, col.maxZ);
      if (Math.hypot(x - cx, z - cz) < radius) return true;
    }
    for (const t of this.traffic?.cars ?? []) {
      if (Math.hypot(x - t.mesh.position.x, z - t.mesh.position.z) < radius + 1.6) return true;
    }
    return false;
  }

  private updateDoorAnimation(dt: number): void {
    const targetAngle = this.doorState === 'opening' || this.doorState === 'open' ? 1.05 : 0;
    this.doorAngle = THREE.MathUtils.damp(this.doorAngle, targetAngle, 9.5, dt);
    this.playerRig?.setDoorAngle(this.doorSide, this.doorAngle);

    if (!this.doorTransitionBusy) return;
    this.doorAnimTimer -= dt;
    if (this.doorAnimTimer > 0) return;

    if (this.doorState === 'opening') {
      this.doorState = 'open';
      if (this.pendingDoorAction === 'exit' && this.pendingExitSpawn) {
        this.isWalking = true;
        this.walkerPos.copy(this.pendingExitSpawn);
        this.walkerYaw = this.pendingExitYaw;
        this.walkerMesh.position.copy(this.walkerPos);
        this.walkerMesh.rotation.y = this.walkerYaw;
        this.walkerMesh.visible = true;
        this.nearVehicleToEnter = true;
        this.showBanner(`Exited ${this.getActiveVehicleSpec().name} · Press E near car to enter`);
      } else if (this.pendingDoorAction === 'enter') {
        this.isWalking = false;
        this.activeExploreSite = null;
        this.activeNpc = null;
        this.nearBell = false;
        this.nearSanctum = false;
        if (this.walkerMesh) this.walkerMesh.visible = false;
        this.showBanner(`Entered ${this.getActiveVehicleSpec().name}${this.engineOn ? '' : ' · Press F for Engine ON'}`);
      }
      this.doorState = 'closing';
      this.doorAnimTimer = 0.28;
      this.syncPersistentRuntimeState();
      persistSaveData(this.save);
      this.emitHud();
    } else if (this.doorState === 'closing') {
      this.doorState = 'closed';
      this.doorTransitionBusy = false;
      this.pendingDoorAction = null;
      this.pendingExitSpawn = null;
      this.playerRig?.setDoorAngle('left', 0);
      this.playerRig?.setDoorAngle('right', 0);
      this.emitHud();
    }
  }

  public exitVehicle(): void {
    this.sound.unlock(this.save.muted);
    if (this.doorTransitionBusy || this.isWalking) return;
    const speedKmh = this.carVel.length() * 3.6;
    if (this.mode !== 'drive' || this.lastGroundClearance > 2.2) {
      this.showBanner('Land the vehicle before exiting');
      this.emitHud();
      return;
    }
    if (speedKmh > 22) {
      this.showBanner('Slow down (<22 km/h) to exit safely');
      this.emitHud();
      return;
    }
    this.carVel.set(0, 0, 0);
    this.isRefueling = false;
    this.openBusiness = null;
    this.activeNpc = null;

    const rightX = Math.cos(this.carYaw);
    const rightZ = -Math.sin(this.carYaw);
    const fwdX = -Math.sin(this.carYaw);
    const fwdZ = -Math.cos(this.carYaw);

    // Check driver side (left), passenger side (right), rear, then fallback offsets so player is NEVER trapped
    const candidates: Array<{ x: number; z: number; side: 'left' | 'right' }> = [
      { x: this.carPos.x - rightX * 2.2, z: this.carPos.z - rightZ * 2.2, side: 'left' },
      { x: this.carPos.x + rightX * 2.2, z: this.carPos.z + rightZ * 2.2, side: 'right' },
      { x: this.carPos.x - fwdX * 3.4, z: this.carPos.z - fwdZ * 3.4, side: 'left' },
      { x: this.carPos.x + fwdX * 3.4, z: this.carPos.z + fwdZ * 3.4, side: 'right' },
    ];
    let chosen = candidates.find((c) => !this.isSpotBlocked(c.x, c.z, 0.72));
    if (!chosen) {
      chosen = { x: this.carPos.x + 2.6, z: this.carPos.z + 2.6, side: 'left' };
    }
    const gy = this.city.getGroundHeight(chosen.x, chosen.z, this.carPos.y + 1.0);
    this.doorSide = chosen.side;
    this.pendingExitSpawn = new THREE.Vector3(chosen.x, gy, chosen.z);
    this.pendingExitYaw = this.carYaw;
    this.pendingDoorAction = 'exit';
    this.doorState = 'opening';
    this.doorAnimTimer = 0.28;
    this.doorTransitionBusy = true;
    this.sound.playModeSwitch('drive');
    this.emitHud();
  }

  public enterVehicle(forceFromExploreSite = false): void {
    this.sound.unlock(this.save.muted);
    if (this.doorTransitionBusy || !this.isWalking) return;
    const dist = Math.hypot(this.walkerPos.x - this.carPos.x, this.walkerPos.z - this.carPos.z);
    if (!forceFromExploreSite && dist > 6.5) {
      this.showBanner('Walk closer to your vehicle to enter');
      this.emitHud();
      return;
    }
    if (this.fuelPanelOpen && !this.fuelTxBusy) this.fuelPanelOpen = false;
    this.pendingDoorAction = 'enter';
    this.doorState = 'opening';
    this.doorAnimTimer = 0.25;
    this.doorTransitionBusy = true;
    this.sound.playModeSwitch('drive');
    this.emitHud();
  }

  public toggleVehicleExit(): void {
    if (this.isWalking) this.enterVehicle(Boolean(this.activeExploreSite));
    else this.exitVehicle();
  }

  public openFuelPanel(): void {
    this.sound.unlock(this.save.muted);
    if (!this.nearStationId) {
      this.showBanner('Drive to a Petrol Bunk to refuel');
      this.emitHud();
      return;
    }
    if (!this.isWalking && this.carVel.length() * 3.6 > 8) {
      this.showBanner('Stop inside the fuel bay before refuelling');
      this.emitHud();
      return;
    }
    if (this.engineOn) {
      this.showBanner('Switch OFF Engine (F) before refuelling!');
      this.sound.playRadioBeep();
      this.emitHud();
      return;
    }
    this.openBusiness = null;
    this.activeNpc = null;
    this.jobMenuOpen = false;
    this.fuelPanelOpen = true;
    this.emitHud();
  }

  public closeFuelPanel(): void {
    if (this.fuelTxBusy) return;
    if (this.refuelStage !== 'idle' && this.refuelStage !== 'done') {
      this.resetRefuelSequence();
    }
    this.fuelPanelOpen = false;
    this.emitHud();
  }

  private getVehicleFuelInletPos(): THREE.Vector3 {
    const rightX = Math.cos(this.carYaw);
    const rightZ = -Math.sin(this.carYaw);
    const backX = -Math.sin(this.carYaw);
    const backZ = -Math.cos(this.carYaw);
    return new THREE.Vector3(
      this.carPos.x + rightX * 1.15 + backX * 1.05,
      this.carPos.y + 0.95,
      this.carPos.z + rightZ * 1.15 + backZ * 1.05
    );
  }

  private syncPetrolAnim(): void {
    const unitPrice =
      this.liveRefuelFuelType === 'diesel' ? this.dieselPricePerL : this.petrolPricePerL;
    this.petrolBunks?.setRefuelAnim({
      active: this.refuelStage !== 'idle' && Boolean(this.nearStationId),
      stage: this.refuelStage,
      stationId: this.nearStationId,
      targetPos: this.getVehicleFuelInletPos(),
      litres: this.liveRefuelLitres,
      costInr: this.liveRefuelCostInr,
      pricePerL: unitPrice,
      fuelType: this.liveRefuelFuelType,
    });
  }

  private updateRefuelSequence(dt: number): void {
    if (this.refuelStage === 'idle') return;
    if (!this.nearStationId) {
      this.resetRefuelSequence();
      return;
    }

    if (this.refuelStage === 'nozzle_pickup') {
      this.refuelStageTimer -= dt;
      if (this.refuelStageTimer <= 0) {
        this.refuelStage = 'nozzle_inserted';
        this.sound.playRadioBeep();
        this.syncPetrolAnim();
        this.emitHud();
      }
    } else if (this.refuelStage === 'pumping') {
      const spec = this.getActiveVehicleSpec();
      const unitPrice =
        this.liveRefuelFuelType === 'diesel' ? this.dieselPricePerL : this.petrolPricePerL;
      const spaceLeft = Math.max(0, spec.tankCapacityL - this.save.fuelL);
      const maxCap = Math.min(spaceLeft, this.refuelTargetCapL > 0 ? this.refuelTargetCapL : spaceLeft);
      const affordableL = this.save.credits / unitPrice;
      const hardCapL = Math.max(0, Math.min(maxCap, affordableL));
      const pumpRateLps = 5.5;
      this.liveRefuelLitres = Math.min(hardCapL, this.liveRefuelLitres + pumpRateLps * dt);
      this.liveRefuelCostInr = this.liveRefuelLitres * unitPrice;
      this.syncPetrolAnim();
      if (this.liveRefuelLitres >= hardCapL - 0.02) {
        this.liveRefuelLitres = hardCapL;
        this.liveRefuelCostInr = this.liveRefuelLitres * unitPrice;
        this.stopPumpingFuel();
      }
    } else if (this.refuelStage === 'returning_nozzle') {
      this.refuelStageTimer -= dt;
      if (this.refuelStageTimer <= 0) {
        this.refuelStage = this.liveRefuelLitres >= 0.1 ? 'payment' : 'idle';
        this.sound.playRadioBeep();
        this.syncPetrolAnim();
        this.emitHud();
      }
    } else if (this.refuelStage === 'done') {
      this.refuelStageTimer -= dt;
      if (this.refuelStageTimer <= 0) {
        this.refuelStage = 'idle';
        this.liveRefuelLitres = 0;
        this.liveRefuelCostInr = 0;
        this.syncPetrolAnim();
        this.emitHud();
      }
    }
  }

  public startNozzlePickup(fuelType: FuelType, maxLitres?: number): void {
    if (this.fuelTxBusy) return;
    if (!this.nearStationId) {
      this.showBanner('Move to a petrol pump dispenser first');
      return;
    }
    if (this.engineOn) {
      this.showBanner('Switch OFF Engine (F) before refuelling!');
      return;
    }
    const spec = this.getActiveVehicleSpec();
    if (fuelType !== spec.fuelType) {
      this.showBanner(`Incompatible fuel! ${spec.name} requires ${spec.fuelType.toUpperCase()}.`);
      this.sound.playRadioBeep();
      return;
    }
    const spaceLeft = Math.max(0, spec.tankCapacityL - this.save.fuelL);
    if (spaceLeft < 0.2) {
      this.showBanner('Tank is already full!');
      return;
    }
    const unitPrice = fuelType === 'diesel' ? this.dieselPricePerL : this.petrolPricePerL;
    if (this.save.credits < Math.round(unitPrice * 0.5)) {
      this.showBanner('Insufficient balance to start refuelling!');
      this.sound.playRadioBeep();
      return;
    }
    this.liveRefuelFuelType = fuelType;
    this.liveRefuelLitres = 0;
    this.liveRefuelCostInr = 0;
    this.refuelTargetCapL =
      maxLitres && maxLitres > 0 ? Math.min(spaceLeft, maxLitres) : spaceLeft;
    this.refuelStage = 'nozzle_pickup';
    this.refuelStageTimer = 0.85;
    this.sound.playRadioBeep();
    this.syncPetrolAnim();
    this.emitHud();
  }

  public startPumpingFuel(): void {
    if (this.fuelTxBusy || this.refuelStage !== 'nozzle_inserted') return;
    if (this.engineOn) {
      this.showBanner('Switch OFF Engine (F) before pumping!');
      return;
    }
    this.refuelStage = 'pumping';
    this.syncPetrolAnim();
    this.emitHud();
  }

  public stopPumpingFuel(): void {
    if (this.refuelStage !== 'pumping' && this.refuelStage !== 'nozzle_inserted') return;
    this.refuelStage = 'returning_nozzle';
    this.refuelStageTimer = 0.7;
    this.syncPetrolAnim();
    this.emitHud();
  }

  public payRefuelBill(): void {
    if (this.fuelTxBusy || this.refuelStage !== 'payment') return;
    if (this.liveRefuelLitres < 0.1) {
      this.resetRefuelSequence();
      return;
    }
    const spec = this.getActiveVehicleSpec();
    const totalCost = Math.round(this.liveRefuelCostInr);
    if (this.save.credits < totalCost) {
      this.showBanner(`Insufficient balance! Need ${formatInr(totalCost)}`);
      this.sound.playRadioBeep();
      return;
    }
    this.fuelTxBusy = true;
    this.emitHud();
    try {
      const added = Math.min(
        Math.max(0, spec.tankCapacityL - this.save.fuelL),
        this.liveRefuelLitres
      );
      this.save.credits = Math.max(0, this.save.credits - totalCost);
      this.setActiveFuel(this.save.fuelL + added);
      this.recordTx(
        `${this.liveRefuelFuelType.toUpperCase()} (${added.toFixed(1)}L)`,
        -totalCost,
        'fuel'
      );
      this.fullTankNotice = this.save.fuelL >= spec.tankCapacityL - 0.1;
      if (this.fullTankNotice) this.fullTankTimer = 3.5;
      this.lowFuelWarned = false;
      this.sound.playCash();
      this.sound.playCheckpoint(this.fullTankNotice);
      this.showBanner(
        `Paid ${formatInr(totalCost)} · +${added.toFixed(1)}L ${this.liveRefuelFuelType.toUpperCase()} · Tank ${Math.round(this.save.fuelL)}/${spec.tankCapacityL}L`
      );
      this.refuelStage = 'done';
      this.refuelStageTimer = 1.6;
      this.fuelPanelOpen = false;
      this.syncPetrolAnim();
      this.syncPersistentRuntimeState();
      persistSaveData(this.save);
    } finally {
      this.fuelTxBusy = false;
      this.emitHud();
    }
  }

  public resetRefuelSequence(): void {
    this.refuelStage = 'idle';
    this.liveRefuelLitres = 0;
    this.liveRefuelCostInr = 0;
    this.refuelTargetCapL = 0;
    this.refuelStageTimer = 0;
    this.petrolBunks?.setRefuelAnim({
      active: false,
      stage: 'idle',
      stationId: null,
      targetPos: this.carPos,
      litres: 0,
      costInr: 0,
      pricePerL: this.petrolPricePerL,
      fuelType: this.liveRefuelFuelType,
    });
    this.emitHud();
  }

  public purchaseFuel(params: { fuelType: FuelType; litres: number; fullTank: boolean }): void {
    if (this.fuelTxBusy) return;
    if (!this.nearStationId) {
      this.showBanner('Move to a petrol pump dispenser first');
      return;
    }
    if (this.engineOn) {
      this.showBanner('Switch OFF Engine (F) before refuelling!');
      return;
    }
    const spec = this.getActiveVehicleSpec();
    if (params.fuelType !== spec.fuelType) {
      this.showBanner(`Incompatible fuel! ${spec.name} requires ${spec.fuelType.toUpperCase()}.`);
      this.sound.playRadioBeep();
      return;
    }
    const spaceLeft = Math.max(0, spec.tankCapacityL - this.save.fuelL);
    if (spaceLeft < 0.2) {
      this.showBanner('Tank is already full!');
      return;
    }
    const actualLitres = Math.min(spaceLeft, params.fullTank ? spaceLeft : Math.max(0, params.litres));
    if (actualLitres < 0.2) return;
    const unitPrice = params.fuelType === 'diesel' ? this.dieselPricePerL : this.petrolPricePerL;
    const totalCost = Math.round(actualLitres * unitPrice);
    if (this.save.credits < totalCost) {
      this.showBanner(`Insufficient balance! Need ${formatInr(totalCost)}`);
      this.sound.playRadioBeep();
      return;
    }
    this.fuelTxBusy = true;
    this.emitHud();
    try {
      this.save.credits = Math.max(0, this.save.credits - totalCost);
      this.setActiveFuel(this.save.fuelL + actualLitres);
      this.recordTx(`${params.fuelType.toUpperCase()} (${actualLitres.toFixed(1)}L)`, -totalCost, 'fuel');
      this.fullTankNotice = this.save.fuelL >= spec.tankCapacityL - 0.1;
      if (this.fullTankNotice) this.fullTankTimer = 3.5;
      this.lowFuelWarned = false;
      this.liveRefuelFuelType = params.fuelType;
      this.liveRefuelLitres = actualLitres;
      this.liveRefuelCostInr = totalCost;
      this.refuelStage = 'done';
      this.refuelStageTimer = 2.0;
      this.syncPetrolAnim();
      this.sound.playCash();
      this.sound.playCheckpoint(this.fullTankNotice);
      this.showBanner(
        `Refuelled +${actualLitres.toFixed(1)}L ${params.fuelType.toUpperCase()} for ${formatInr(totalCost)} · Tank ${Math.round(this.save.fuelL)}/${spec.tankCapacityL}L`
      );
      this.fuelPanelOpen = false;
      this.syncPersistentRuntimeState();
      persistSaveData(this.save);
    } finally {
      this.fuelTxBusy = false;
      this.emitHud();
    }
  }

  public openJobMenu(): void {
    this.sound.unlock(this.save.muted);
    this.fuelPanelOpen = false;
    this.jobMenuOpen = true;
    this.emitHud();
  }

  public closeJobMenu(): void {
    this.jobMenuOpen = false;
    this.emitHud();
  }

  public toggleJobMenu(): void {
    if (this.jobMenuOpen) this.closeJobMenu();
    else this.openJobMenu();
  }

  public offerJob(jobId: string): void {
    const job = JOBS_CATALOG.find((j) => j.id === jobId);
    if (!job) return;
    const cdEnd = this.save.jobCooldowns?.[job.id] ?? 0;
    const rem = Math.max(0, Math.ceil((cdEnd - Date.now()) / 1000));
    this.jobOffer = {
      job,
      providerName: job.providerName ?? 'City Dispatcher',
      onCooldownSec: rem,
    };
    this.emitHud();
  }

  public declineJob(): void {
    this.jobOffer = null;
    this.emitHud();
  }

  public routeToJob(job: JobDef): void {
    this.setGpsWaypoint({
      id: `route_${job.id}`,
      label: `Job: ${job.pickupName}`,
      tamilLabel: job.tamilTitle,
      x: job.pickupX,
      z: job.pickupZ,
      category: 'Job',
    });
    this.showBanner(`GPS routed to ${job.pickupName}`);
    this.emitHud();
  }

  public startJob(jobId: string): void {
    const job = JOBS_CATALOG.find((j) => j.id === jobId);
    if (!job) return;
    if (this.activeJob) {
      this.showBanner('Finish or cancel your active job first');
      this.emitHud();
      return;
    }
    const cdEnd = this.save.jobCooldowns?.[job.id] ?? 0;
    const rem = Math.ceil((cdEnd - Date.now()) / 1000);
    if (rem > 0) {
      this.showBanner(`${job.title} available in ${rem}s`);
      this.emitHud();
      return;
    }
    const px = this.isWalking ? this.walkerPos.x : this.carPos.x;
    const pz = this.isWalking ? this.walkerPos.z : this.carPos.z;
    const runId = `${job.id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this.jobOffer = null;
    this.activeJob = {
      runId,
      job,
      stage: 'pickup',
      timeLeftSec: job.durationSec,
      distanceM: Math.round(Math.hypot(px - job.pickupX, pz - job.pickupZ)),
      atDestination: false,
      providerName: job.providerName ?? 'City Dispatcher',
    };
    this.setGpsWaypoint({
      id: `job_${job.id}_p`,
      label: `Pickup: ${job.pickupName}`,
      tamilLabel: job.tamilTitle,
      x: job.pickupX,
      z: job.pickupZ,
      category: 'Job',
    });
    if (job.wantedRisk >= 2) {
      this.escalatePolice(1, `${job.title} Dispatch Alert`, 800);
    }
    this.showBanner(`Job Accepted: ${job.title} (${formatInr(job.payInr)})`);
    this.syncPersistentRuntimeState();
    persistSaveData(this.save);
    this.emitHud();
  }

  public completeActiveJob(): void {
    if (!this.activeJob) return;
    const aj = this.activeJob;
    if (!aj.atDestination) {
      this.showBanner(`Reach ${aj.stage === 'pickup' ? aj.job.pickupName : aj.job.dropoffName} first (${aj.distanceM}m away)`);
      this.emitHud();
      return;
    }
    if (aj.stage === 'pickup') {
      aj.stage = 'dropoff';
      aj.atDestination = false;
      this.sound.playCheckpoint(false);
      this.setGpsWaypoint({
        id: `job_${aj.job.id}_d`,
        label: `Drop-off: ${aj.job.dropoffName}`,
        tamilLabel: aj.job.tamilTitle,
        x: aj.job.dropoffX,
        z: aj.job.dropoffZ,
        category: 'Job',
      });
      this.showBanner(`Picked up! Deliver to ${aj.job.dropoffName}`);
      this.syncPersistentRuntimeState();
      persistSaveData(this.save);
      this.emitHud();
      return;
    }
    // Single-payout guard using unique runId
    if (!this.save.claimedJobRunIds) this.save.claimedJobRunIds = [];
    if (this.save.claimedJobRunIds.includes(aj.runId)) {
      this.activeJob = null;
      this.save.savedActiveJob = null;
      this.clearGpsWaypoint();
      this.emitHud();
      return;
    }
    const tip = aj.timeLeftSec > 20 ? aj.job.tipBonusInr : Math.round(aj.job.tipBonusInr * 0.4);
    const total = aj.job.payInr + tip;
    this.save.claimedJobRunIds.push(aj.runId);
    if (this.save.claimedJobRunIds.length > 100) {
      this.save.claimedJobRunIds = this.save.claimedJobRunIds.slice(-100);
    }
    this.save.credits += total;
    this.save.jobsCompleted += 1;
    const rec: CompletedJobRecord = {
      runId: aj.runId,
      jobId: aj.job.id,
      title: aj.job.title,
      payInr: aj.job.payInr,
      tipInr: tip,
      completedAtMs: Date.now(),
    };
    if (!this.save.completedJobHistory) this.save.completedJobHistory = [];
    this.save.completedJobHistory.unshift(rec);
    if (this.save.completedJobHistory.length > 50) {
      this.save.completedJobHistory = this.save.completedJobHistory.slice(0, 50);
    }
    if (!this.save.jobCooldowns) this.save.jobCooldowns = {};
    this.save.jobCooldowns[aj.job.id] = Date.now() + (aj.job.cooldownSec ?? 30) * 1000;
    this.recordTx(`Job: ${aj.job.title}`, total, 'job');
    this.sound.playCash();
    this.sound.playCheckpoint(true);
    if (aj.job.wantedRisk >= 2) {
      this.escalatePolice(aj.job.wantedRisk, `${aj.job.title} Pursuit`, 1500);
    }
    this.showBanner(`Job Complete! Earned ${formatInr(total)} (incl. ${formatInr(tip)} tip)`);
    this.activeJob = null;
    this.clearGpsWaypoint();
    this.syncPersistentRuntimeState();
    persistSaveData(this.save);
    this.emitHud();
  }

  public cancelJob(): void {
    if (!this.activeJob) return;
    this.activeJob = null;
    this.clearGpsWaypoint();
    this.showBanner('Job cancelled.');
    this.syncPersistentRuntimeState();
    persistSaveData(this.save);
    this.emitHud();
  }

  private computeInteractPrompt(speedKmh: number): { label: string; keyHint: string; kind: string } | null {
    if (this.fuelPanelOpen || this.jobMenuOpen || this.openBusiness || this.activeNpc) return null;
    if (this.activeJob?.atDestination) {
      return {
        label: this.activeJob.stage === 'pickup' ? 'Confirm Pickup' : 'Complete Job & Collect ₹',
        keyHint: 'E',
        kind: 'job',
      };
    }
    if (this.nearStationId && (this.isWalking || speedKmh <= 12)) {
      if (this.engineOn) {
        return { label: 'Switch OFF Engine to Refuel', keyHint: 'F', kind: 'engine' };
      }
      if (!this.isWalking && !this.nearFuelPump) {
        return { label: 'Open Fuel Dispenser', keyHint: 'E', kind: 'fuel' };
      }
      return { label: `Use Fuel Pump (${this.getActiveVehicleSpec().fuelType.toUpperCase()})`, keyHint: 'E', kind: 'fuel' };
    }
    if (this.isWalking && this.nearVehicleToEnter) {
      return { label: `Enter ${this.getActiveVehicleSpec().name}`, keyHint: 'E', kind: 'vehicle' };
    }
    if (this.nearNpc) {
      return { label: `Talk to ${this.nearNpc.name}`, keyHint: 'E', kind: 'npc' };
    }
    if (this.nearBell) {
      return { label: 'Ring Temple Bell', keyHint: 'E', kind: 'bell' };
    }
    if (this.nearBusiness) {
      return { label: `Enter ${this.nearBusiness.name}`, keyHint: 'E', kind: 'business' };
    }
    if (this.nearAtm) {
      return { label: 'Use ATM / Bank', keyHint: 'E', kind: 'atm' };
    }
    if (this.nearJobMarker && !this.activeJob) {
      return { label: `Job Offer: ${this.nearJobMarker.title}`, keyHint: 'E', kind: 'job_offer' };
    }
    if (this.nearHouseEntrance) {
      return { label: 'Visit Residence', keyHint: 'E', kind: 'house' };
    }
    if (this.nearExploreSite && !this.isWalking) {
      return { label: `Explore ${this.nearExploreSite.name}`, keyHint: 'E', kind: 'explore' };
    }
    return null;
  }

  public performContextInteract(): void {
    this.sound.unlock(this.save.muted);
    if (this.activeJob?.atDestination) {
      this.completeActiveJob();
      return;
    }
    if (this.nearStationId && (this.isWalking || this.carVel.length() * 3.6 <= 12)) {
      if (this.engineOn) {
        this.showBanner('Switch OFF Engine (F) before refuelling!');
        this.sound.playRadioBeep();
        this.emitHud();
        return;
      }
      this.openFuelPanel();
      return;
    }
    if (this.isWalking && this.nearVehicleToEnter) {
      this.enterVehicle(Boolean(this.activeExploreSite));
      return;
    }
    if (this.nearNpc) {
      this.interactWithNearestNpc();
      return;
    }
    if (this.nearBell) {
      this.ringTempleBell();
      return;
    }
    if (this.nearBusiness) {
      this.openBusinessPanel();
      return;
    }
    if (this.nearJobMarker && !this.activeJob) {
      this.offerJob(this.nearJobMarker.id);
      return;
    }
    if (this.nearExploreSite && !this.isWalking) {
      this.toggleExploreSite();
      return;
    }
    if (this.nearHouseEntrance) {
      this.integrity = 100;
      this.save.stamina = 100;
      this.showBanner('Home Restored! Stamina & Vehicle Condition 100%');
      this.syncPersistentRuntimeState();
      persistSaveData(this.save);
      this.emitHud();
      return;
    }
    if (!this.isWalking) {
      this.exitVehicle();
    }
  }

  public setActiveCompanion(companionId: string | null): void {
    if (companionId === null) {
      this.save.activeCompanionId = null;
      this.showBanner('Companion stepped out safely.');
      persistSaveData(this.save);
      this.emitHud();
      return;
    }
    const comp = COMPANION_DEFS.find((c) => c.id === companionId);
    if (!comp) return;
    this.save.activeCompanionId = comp.id;
    this.save.friendships[comp.id] = Math.max(25, this.save.friendships[comp.id] ?? 0);
    this.showReactionToast(comp.name, comp.dateLineEn, comp.dateLineTa, true);
    this.showBanner(`${comp.name} is riding along with you!`);
    this.sound.playGreet();
    persistSaveData(this.save);
    this.emitHud();
  }

  public giveCompanionGift(itemId: string): void {
    const compId = this.save.activeCompanionId;
    if (!compId) {
      this.showBanner('Pick a companion to ride along first!');
      return;
    }
    const idx = this.save.inventory.findIndex((it) => it.id === itemId && it.qty > 0);
    if (idx < 0) {
      this.showBanner('Buy this gift in the Shopping catalog first!');
      return;
    }
    const item = this.save.inventory[idx];
    item.qty -= 1;
    if (item.qty <= 0) this.save.inventory.splice(idx, 1);
    const bonus = item.relBonus ?? 15;
    this.save.friendships[compId] = Math.min(100, (this.save.friendships[compId] ?? 0) + bonus);
    const comp = COMPANION_DEFS.find((c) => c.id === compId);
    const tier = getRelationshipTier(this.save.friendships[compId]);
    this.showBanner(`Gifted ${item.name} to ${comp?.name ?? 'Companion'} · ${tier}!`);
    this.triggerReaction('romance', false);
    this.sound.playCheckpoint(false);
    persistSaveData(this.save);
    this.emitHud();
  }

  public inviteCompanionDate(venue: 'spice' | 'marina_grand' | 'srirangam' | 'beach'): void {
    const map: Record<string, { label: string; ta: string; x: number; z: number }> = {
      spice: { label: 'Spice Darbar Date', ta: 'ஸ்பைஸ் தர்பார்', x: 60, z: 185 },
      marina_grand: { label: 'Marina Grand Hotel', ta: 'மெரீனா கிராண்ட்', x: -180, z: 195 },
      srirangam: { label: 'Srirangam Temple', ta: 'ஸ்ரீரங்கம் கோவில்', x: -180, z: -300 },
      beach: { label: 'Marina Beach Drive', ta: 'மெரீனா கடற்கரை', x: 444, z: 274 },
    };
    const spot = map[venue];
    if (!spot) return;
    if (this.save.activeCompanionId) {
      this.save.friendships[this.save.activeCompanionId] = Math.min(
        100,
        (this.save.friendships[this.save.activeCompanionId] ?? 0) + 8
      );
    }
    this.setGpsWaypoint({
      id: `date_${venue}`,
      label: spot.label,
      tamilLabel: spot.ta,
      x: spot.x,
      z: spot.z,
      category: 'Date',
    });
    this.triggerReaction('romance', false);
    persistSaveData(this.save);
    this.emitHud();
  }

  public buyShopCatalogItem(itemId: string): void {
    const entry = SHOP_CATALOG_INR.find((s) => s.id === itemId);
    if (!entry) return;
    if (this.save.credits < entry.priceInr) {
      this.showBanner(`Need ${formatInr(entry.priceInr)} for ${entry.name}`);
      this.emitHud();
      return;
    }
    this.save.credits -= entry.priceInr;
    this.addInventoryItem(entry.id, entry.name, entry.category, entry.relBonus);
    this.sound.playCash();
    this.showBanner(`Purchased ${entry.name} (${formatInr(entry.priceInr)})`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public setMusicEnabled(enabled: boolean): void {
    this.save.musicEnabled = enabled;
    this.music.setEnabled(enabled);
    persistSaveData(this.save);
    this.emitHud();
  }

  public setMusicVolume(volume: number): void {
    this.save.musicVolume = Math.max(0, Math.min(1, volume));
    this.music.setVolume(this.save.musicVolume);
    persistSaveData(this.save);
    this.emitHud();
  }

  public setSteeringStyle(style: SteeringStyle): void {
    this.save.steeringStyle = style;
    persistSaveData(this.save);
    this.emitHud();
  }

  private addInventoryItem(
    id: string,
    name: string,
    category: 'gift' | 'food' | 'gadget' | 'clothes' | 'grocery',
    relBonus?: number
  ): void {
    const existing = this.save.inventory.find((it) => it.id === id);
    if (existing) existing.qty += 1;
    else this.save.inventory.push({ id, name, qty: 1, category, relBonus });
  }

  private escalatePolice(addStars: number, reason: string, fine: number): void {
    const nextLevel = Math.min(5, Math.max(1, (this.police.wantedLevel || 0) + addStars));
    this.police.wanted = true;
    this.police.wantedLevel = nextLevel;
    this.police.reason = reason;
    this.police.fineAmount = fine;
    this.police.alertTimer = 14 + nextLevel * 4;
    this.police.violationCount = (this.police.violationCount ?? 0) + 1;
    this.police.singamActive = nextLevel >= 4;
    this.save.finesOwed += fine;
    this.police.totalFines = this.save.finesOwed;
    const districtNow = this.city?.getDistrictName(this.carPos.x, this.carPos.z) ?? 'AMPERE';
    this.police.radioMessage =
      nextLevel >= 4
        ? `SINGAM TASK FORCE: All units intercept vehicle in ${districtNow}! (${nextLevel}★)`
        : `Dispatch: ${reason} near ${districtNow}. Fine ${formatInr(fine)}.`;
    this.sound.playRadioBeep();
    this.sound.playSiren();
    if (nextLevel >= 4) {
      this.triggerReaction('singam', true);
    }
    this.showBanner(`${nextLevel >= 4 ? 'SINGAM ALERT' : 'Police Notice'} (${nextLevel}★) · +${formatInr(fine)}`);
    persistSaveData(this.save);
  }

  private updateActiveJob(dt: number): void {
    if (!this.activeJob) return;
    const aj = this.activeJob;
    aj.timeLeftSec = Math.max(0, aj.timeLeftSec - dt);
    const tx = aj.stage === 'pickup' ? aj.job.pickupX : aj.job.dropoffX;
    const tz = aj.stage === 'pickup' ? aj.job.pickupZ : aj.job.dropoffZ;
    const px = this.isWalking ? this.walkerPos.x : this.carPos.x;
    const pz = this.isWalking ? this.walkerPos.z : this.carPos.z;
    const dist = Math.hypot(px - tx, pz - tz);
    aj.distanceM = Math.round(dist);
    aj.atDestination = dist < 20 && (this.isWalking || this.lastGroundClearance < 6);

    if (aj.timeLeftSec <= 0) {
      this.activeJob = null;
      this.save.savedActiveJob = null;
      this.clearGpsWaypoint();
      this.showBanner('Job timer expired — try again!');
      persistSaveData(this.save);
      return;
    }

    if (aj.atDestination && aj.stage === 'pickup') {
      aj.stage = 'dropoff';
      aj.atDestination = false;
      this.sound.playCheckpoint(false);
      this.setGpsWaypoint({
        id: `job_${aj.job.id}_d`,
        label: `Drop-off: ${aj.job.dropoffName}`,
        tamilLabel: aj.job.tamilTitle,
        x: aj.job.dropoffX,
        z: aj.job.dropoffZ,
        category: 'Job',
      });
      this.showBanner(`Picked up! Head to ${aj.job.dropoffName}`);
      this.syncPersistentRuntimeState();
      persistSaveData(this.save);
    }
  }

  private pickContextMusicSlot(): MusicSlotId {
    if (this.police.encounterActive || (this.police.wanted && this.police.wantedLevel >= 4)) {
      return 'singam_chase';
    }
    if (this.police.wanted && this.police.wantedLevel >= 1) {
      return 'pokkiri_trouble';
    }
    if (this.activeJob) {
      return this.activeJob.job.musicSlot;
    }
    const px = this.isWalking ? this.walkerPos.x : this.carPos.x;
    const pz = this.isWalking ? this.walkerPos.z : this.carPos.z;
    if (px < -485 && Math.abs(pz) < 120) {
      return 'ayyappa_chant';
    }
    if (Math.hypot(px - 385, pz - -290) < 75) {
      return 'adhi_live';
    }
    if (Math.hypot(px - 420, pz - 85) < 90) {
      return 'ipl_crowd';
    }
    if (this.city?.isNearEventGround?.(this.isWalking ? this.walkerPos : this.carPos)) {
      const th = this.save.eventTheme;
      if (th === 'ntk') return 'ntk_seeman';
      if (th === 'dmk') return 'dmk_stalin';
      if (th === 'aiadmk') return 'admk_meeting';
      return 'tvk_vijay';
    }
    const dist = this.city?.getDistrictName(this.carPos.x, this.carPos.z) ?? '';
    if (
      this.activeExploreSite?.kind === 'temple' ||
      dist.includes('Srirangam') ||
      dist.includes('Thiruvanaikaval')
    ) {
      return 'temple_ambience';
    }
    if (this.save.activeCompanionId) {
      return 'romance_theme';
    }
    return 'none';
  }

  private triggerReaction(key: keyof typeof REACTION_LIBRARY, speak: boolean): void {
    const entry = REACTION_LIBRARY[key];
    if (!entry) return;
    this.showReactionToast(entry.speaker, entry.tanglish, entry.tamil, speak);
  }

  private showReactionToast(speaker: string, textEn: string, textTa: string, speak: boolean): void {
    if (this.reactionCooldown > 0 && !speak) return;
    this.reactionToast = { speaker, textEn, textTa, timestampMs: Date.now() };
    this.reactionTimer = 4.6;
    this.reactionCooldown = 3.2;
    if (speak) {
      speakNpcLine(
        this.save.language === 'ta' ? textTa : textEn,
        'pedestrian',
        this.save.language,
        this.save.voiceEnabled && !this.save.muted,
        this.save.soundVolume
      );
    }
  }

  public dispose(): void {
    this.disposed = true;
    stopSpeech();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);
      this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDownBound);
    }

    this.music.dispose();
    this.sound.dispose();
    this.waypointBeacon?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    this.walkerMesh?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    this.playerRig?.dispose();
    this.traffic?.dispose();
    this.glbProps?.dispose();
    this.petrolBunks?.dispose();
    disposeGlbCache();
    this.npcs?.dispose();
    this.animals?.dispose();
    this.checkpointVisual?.dispose();
    this.city?.dispose();
    this.env?.dispose();
    this.textures?.dispose();
    this.particlePoints?.geometry.dispose();
    (this.particlePoints?.material as THREE.Material | undefined)?.dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
