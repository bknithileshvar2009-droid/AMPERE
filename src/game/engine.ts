import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createAnimalSystem, AnimalSystem } from './animals';
import { SoundEngine } from './audio';
import { buildCity, CITY_LIMIT, CityWorld } from './city';
import {
  formatMemoryNote,
  getChoicesForNpc,
  NpcMemory,
  resolveDialogueChoice,
} from './dialogue';
import { createEnvironment, EnvironmentSystem } from './environment';
import {
  getScheduleLabel,
  HOTEL_LISTINGS,
  HOUSE_PROPERTIES,
  PHONE_CONTACTS,
  PUBLIC_EVENT_THEMES,
  RESTAURANT_LISTINGS,
  WORLD_TRANSIT_MARKERS,
} from './lifeSimData';
import { createCheckpointVisual, CheckpointVisual, MISSIONS } from './missions';
import { createNpcSystem, NpcSystem } from './npcs';
import { speakNpcLine, stopSpeech } from './speech';
import { clearSaveData, loadSaveData, persistSaveData } from './storage';
import { createTextureLibrary, TextureLibrary } from './textures';
import { createTrafficSystem, TrafficSystem } from './traffic';
import {
  ActiveCallState,
  AppLanguage,
  BusinessDef,
  CameraMode,
  ControlState,
  EventThemeId,
  ExploreSiteDef,
  FUEL_CAPACITY_L,
  GamePhase,
  GpsWaypoint,
  GraphicsQuality,
  HudSnapshot,
  LOW_FUEL_PCT,
  MapMarker,
  MeetupTask,
  MissionId,
  NpcInteractionState,
  NpcProfile,
  PhoneThemeId,
  PoliceState,
  SaveData,
  ShoppingCategory,
  UPGRADE_COSTS,
  VehicleCustomization,
  VehicleMode,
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
  private playerRig!: PlayerVehicleRig;
  private checkpointVisual!: CheckpointVisual;
  private sound = new SoundEngine();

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
  };
  private policeCooldown = 0;
  private lastBellDistrict = '';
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
      }
    };
    this.handlePointerMoveBound = (e: PointerEvent) => {
      if (this.phase === 'garage' && this.garageDragging) {
        const dx = e.clientX - this.lastPointerX;
        this.lastPointerX = e.clientX;
        this.garageOrbitAngle -= dx * 0.008;
      }
    };
    this.handlePointerUpBound = () => {
      this.garageDragging = false;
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
      // Selective subtle bloom only for bright emissives (headlights, lamps, Tamil LED boards)
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(cw, ch), 0.24, 0.35, 0.94);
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
    this.playerRig.root.position.copy(this.carPos);
    this.scene.add(this.playerRig.root);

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
    this.npcs = createNpcSystem(this.scene, this.city);
    this.animals = createAnimalSystem(this.scene, this.city);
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
    const basePr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, q === 'ultra' ? 2.0 : 1.75);
    const scaledPr = this.isSoftwareGl
      ? 1
      : Math.max(0.55, Math.min(2.0, basePr * this.save.resolutionScale));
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
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused' || this.phase === 'garage') this.setPhase('playing');
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'KeyF' && !this.isWalking) this.cycleMode();
    if (code === 'KeyT' && !this.isWalking) this.triggerTakeOff();
    if (code === 'KeyL' && !this.isWalking) this.triggerLand();
    if (code === 'KeyC' && !this.isWalking) this.toggleCamera();
    if (code === 'KeyG' && !this.isWalking) this.openGarage();
    if (code === 'KeyM') this.toggleMute();
    if (code === 'KeyV') this.toggleExploreSite();
    if (code === 'KeyB' && this.nearBell) this.ringTempleBell();
    if (code === 'KeyE') {
      if (this.nearNpc) this.interactWithNearestNpc();
      else if (this.nearStationId && !this.isWalking) this.toggleRefuel();
      else if (this.nearBusiness && !this.isWalking) this.openBusinessPanel();
      else if (this.nearBell) this.ringTempleBell();
      else if (this.nearExploreSite && !this.isWalking) this.toggleExploreSite();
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
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    if (this.save.autoCycleTime && this.phase === 'playing') {
      this.save.timeOfDay = (this.save.timeOfDay + dt * 0.085) % 24;
    }

    if (this.missionBannerTimer > 0) {
      this.missionBannerTimer -= dt;
      if (this.missionBannerTimer <= 0) this.missionBanner = null;
    }

    if (this.fullTankTimer > 0) {
      this.fullTankTimer -= dt;
      if (this.fullTankTimer <= 0) this.fullTankNotice = false;
    }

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
    const { nightFactor, wetFactor } = this.env.update({
      dt,
      time: this.elapsedTime,
      timeOfDay: this.save.timeOfDay,
      weather: this.save.weather,
      focusPos: _focusPos,
      onThunder: () => this.sound.playThunder(),
    });

    this.city.update(dt, this.elapsedTime, nightFactor, wetFactor, _focusPos);
    this.checkpointVisual.update(this.elapsedTime);
    if (this.waypointBeacon) {
      this.waypointBeacon.visible = Boolean(this.save.activeWaypoint);
      if (this.save.activeWaypoint) {
        this.waypointBeacon.position.set(this.save.activeWaypoint.x, 0.2, this.save.activeWaypoint.z);
        this.waypointBeacon.rotation.y = this.elapsedTime * 0.9;
      }
    }
    this.traffic?.setPursuitMode(this.police.wanted);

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

    // Check active GPS waypoint arrival
    if (this.save.activeWaypoint && this.phase === 'playing') {
      const wDist = Math.hypot(activeFocus.x - this.save.activeWaypoint.x, activeFocus.z - this.save.activeWaypoint.z);
      if (wDist < 18) {
        this.showBanner(`Arrived at ${this.save.activeWaypoint.label}`);
        this.sound.playCheckpoint(false);
        this.save.activeWaypoint = null;
        persistSaveData(this.save);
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

    if (this.phase === 'playing' && now - this.lastSaveTime > 10000) {
      this.lastSaveTime = now;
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
  }

  private updateSimulation(dt: number): void {
    if (dt <= 0) return;

    this.sampleControls();
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);

    // On-Foot Walking Mode inside explorable temples & markets!
    if (this.isWalking) {
      this.carVel.set(0, 0, 0);
      this.walkerMesh.visible = true;
      const turnRate = 2.4;
      this.walkerYaw += this.control.steer * turnRate * dt;
      const fwd = this.control.throttle - this.control.brake;
      const walkSpeed = 6.2;
      if (Math.abs(fwd) > 0.05) {
        const dx = -Math.sin(this.walkerYaw) * fwd * walkSpeed * dt;
        const dz = -Math.cos(this.walkerYaw) * fwd * walkSpeed * dt;
        let nx = this.walkerPos.x + dx;
        let nz = this.walkerPos.z + dz;
        if (this.activeExploreSite) {
          const ox = nx - this.activeExploreSite.walkSpawnX;
          const oz = nz - this.activeExploreSite.walkSpawnZ;
          const maxR = 40;
          const d = Math.hypot(ox, oz);
          if (d > maxR) {
            nx = this.activeExploreSite.walkSpawnX + (ox / d) * maxR;
            nz = this.activeExploreSite.walkSpawnZ + (oz / d) * maxR;
          }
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
        const stride = Math.sin(this.elapsedTime * 9.5) * 0.52;
        this.walkerLeftLeg.rotation.x = stride;
        this.walkerRightLeg.rotation.x = -stride;
      } else {
        this.walkerLeftLeg.rotation.x = THREE.MathUtils.damp(this.walkerLeftLeg.rotation.x, 0, 10, dt);
        this.walkerRightLeg.rotation.x = THREE.MathUtils.damp(this.walkerRightLeg.rotation.x, 0, 10, dt);
      }

      this.walkerMesh.position.copy(this.walkerPos);
      this.walkerMesh.rotation.y = this.walkerYaw;

      this.nearNpc = this.npcs ? this.npcs.getNearestInteractable(this.walkerPos, 9) : null;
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

    const hasFuel = this.save.fuelL > 0.05;
    const boosting = this.control.boost && hasFuel;

    // Continuous Fuel Consumption Model (600L max tank)
    if (!this.isRefueling && hasFuel) {
      let burnRate = 0.02; // gentle idle
      if (this.mode === 'drive') {
        burnRate = 0.02 + this.control.throttle * 1.55 + Math.abs(fwdSpeed) * 0.018;
      } else if (this.mode === 'hover') {
        burnRate = 2.4 + this.control.throttle * 1.2 + Math.abs(this.control.altitudeInput) * 1.1;
      } else {
        burnRate = 3.6 + this.control.throttle * 2.2 + Math.abs(this.control.altitudeInput) * 0.9;
      }
      if (boosting) burnRate += 4.5;
      this.save.fuelL = Math.max(0, this.save.fuelL - burnRate * fuelEff * dt);
    }

    // Smooth auto-descent if fuel runs completely dry mid-air
    if (this.save.fuelL <= 0.05 && this.mode !== 'drive') {
      const groundY = this.city.getGroundHeight(this.carPos.x, this.carPos.z, this.carPos.y);
      if (this.carPos.y - groundY > 0.6) {
        this.carVel.y = Math.min(this.carVel.y, -7.5);
        this.mode = 'hover';
        this.targetMode = 'hover';
      } else {
        this.mode = 'drive';
        this.targetMode = 'drive';
        this.carVel.y = 0;
        this.showBanner('Fuel Empty · Reach Nearest Fuel Station');
      }
    }

    if (this.mode === 'drive' && !this.isAutoTakingOff && !this.isAutoLanding) {
      // If empty, gentle limp crawl (28 km/h) so player can coast to a nearby pump
      const fuelCapScale = hasFuel ? 1.0 : 0.22;
      const maxSpeed = 48 * speedBonus * (boosting ? 1.28 : 1.0) * fuelCapScale;
      const accelForce = (boosting ? 34 : 24) * speedBonus * (hasFuel ? 1.0 : 0.35);
      const netDrive = this.isRefueling ? 0 : this.control.throttle;
      const netBrake = this.isRefueling ? 1 : this.control.brake;

      let nextFwd = fwdSpeed;
      if (netDrive > 0.01) {
        nextFwd += netDrive * accelForce * dt;
      } else if (netBrake > 0.01) {
        if (fwdSpeed > 1.5) nextFwd -= netBrake * 38 * dt;
        else nextFwd -= netBrake * 15 * dt;
      } else {
        nextFwd = THREE.MathUtils.damp(nextFwd, 0, 1.35, dt);
      }
      nextFwd = THREE.MathUtils.clamp(nextFwd, -18, maxSpeed);

      const turnDir = nextFwd >= -0.2 ? 1 : -1;
      const turnFactor = Math.min(1, Math.abs(nextFwd) / 7.5);
      const steerRate = 1.95 * (1 - Math.min(0.45, Math.abs(nextFwd) / 85));
      this.carYaw += this.control.steer * steerRate * turnFactor * turnDir * dt;

      const grip = this.save.weather === 'clear' || this.save.weather === 'cloudy' ? 8.5 : 5.4;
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
      }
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

    // Check Fuel Stations proximity & animate refueling!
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
      this.nearStationPrice = foundStation.pricePerL;

      if (this.isRefueling) {
        const flowRate = 55; // Litres per second animated filling
        const deltaL = Math.min(flowRate * dt, FUEL_CAPACITY_L - this.save.fuelL);
        if (deltaL > 0) {
          this.save.fuelL += deltaL;
          const cost = deltaL * foundStation.pricePerL * 0.25; // friendly game economy
          if (this.save.credits >= cost) {
            this.save.credits = Math.max(0, this.save.credits - cost);
          }
        }
        if (this.save.fuelL >= FUEL_CAPACITY_L - 0.1) {
          this.save.fuelL = FUEL_CAPACITY_L;
          this.isRefueling = false;
          this.fullTankNotice = true;
          this.fullTankTimer = 3.5;
          this.sound.playCheckpoint(true);
          this.showBanner('Tank Full · 600 / 600 L');
          persistSaveData(this.save);
        }
      }
    } else {
      this.nearStationId = null;
      this.nearStationName = null;
      this.isRefueling = false;
    }

    // Keep auxiliary battery tied gently to health/fuel for legacy displays
    this.battery = Math.round((this.save.fuelL / FUEL_CAPACITY_L) * 100);

    // Discover landmarks (including Tamil Nadu & Kerala heritage sites!)
    for (const lm of this.city.landmarks) {
      if (this.save.discoveredLandmarks.includes(lm.id)) continue;
      const dist = Math.hypot(this.carPos.x - lm.x, this.carPos.z - lm.z);
      if (dist < lm.radius && this.carPos.y < lm.y + 45) {
        this.save.discoveredLandmarks.push(lm.id);
        this.save.credits += 150;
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
        this.showBanner(`Landmark Discovered: ${lm.name} (+150 CR)`);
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

    // Indian Police & Traffic Rules Enforcement (ground mode)
    const speedKmhNow = this.carVel.length() * 3.6;
    const speedLimit = this.city.getSpeedLimitKmh(this.carPos.x, this.carPos.z);
    this.police.speedLimitKmh = speedLimit;
    if (this.policeCooldown > 0) this.policeCooldown -= dt;
    if (this.police.alertTimer > 0) {
      this.police.alertTimer -= dt;
      if (this.police.alertTimer <= 0) {
        this.police.wanted = false;
        this.police.wantedLevel = 0;
        this.police.reason = null;
        this.police.radioMessage = null;
      }
    }

    if (this.mode === 'drive' && this.policeCooldown <= 0) {
      const nearPolDist = this.traffic.getNearestPoliceDist(this.carPos);
      if (nearPolDist < 65 && speedKmhNow > speedLimit + 28) {
        const excess = speedKmhNow - speedLimit;
        const level = excess > 75 ? 3 : excess > 48 ? 2 : 1;
        const fine = level === 3 ? 120 : level === 2 ? 80 : 50;
        this.police.wanted = true;
        this.police.wantedLevel = level;
        this.police.reason = `Speeding (${Math.round(speedKmhNow)} in ${speedLimit} zone)`;
        this.police.fineAmount = fine;
        this.police.alertTimer = 10 + level * 4;
        this.police.radioMessage = `Unit 4 to Dispatch: Vehicle ${Math.round(speedKmhNow)} km/h in ${speedLimit} zone near ${districtNow}.`;
        this.save.finesOwed += fine;
        this.police.totalFines = this.save.finesOwed;
        this.policeCooldown = 14;
        this.sound.playRadioBeep();
        this.sound.playSiren();
        this.showBanner(`Traffic Police Notice (${level}★) · Fine ${fine} CR`);
        persistSaveData(this.save);
      }
    }

    this.updateMission(dt);
  }

  private applyDamage(amount: number, pos: THREE.Vector3): void {
    const dmg = Math.max(0, Math.min(28, amount));
    if (dmg < 1.2) return;
    this.integrity = Math.max(0, this.integrity - dmg);
    this.damageFlash = 1.0;
    this.shakeIntensity = Math.min(1.1, this.shakeIntensity + dmg * 0.06);
    if (dmg > 8) this.hitstopTimer = 0.04;
    this.sound.playImpact(dmg / 14);
    this.spawnSparks(pos, Math.min(22, Math.round(dmg * 1.6)));

    if (this.integrity <= 0) {
      this.integrity = 0;
      this.isWrecked = true;
      this.showBanner('Critical Damage · Press Repair to Continue');
      this.emitHud();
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
        : 60 + Math.min(18, (speedMs / 65) * 16) + (this.control.boost ? 4 : 0);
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

    // Third-person dynamic chase camera with adjustable distance
    const isAir = this.mode !== 'drive';
    const baseDist = isAir ? 10.6 + Math.min(3.5, speedMs * 0.04) : 8.8 + Math.min(2.6, speedMs * 0.035);
    const dist = baseDist * camScale;
    const height = (isAir ? 3.8 : 3.2) * (0.85 + camScale * 0.15);
    const backX = Math.sin(this.carYaw);
    const backZ = Math.cos(this.carYaw);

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

    const fuelL = Math.round(this.save.fuelL * 10) / 10;
    const fuelPct = Math.round((this.save.fuelL / FUEL_CAPACITY_L) * 100);
    const speedKmh = Math.round(this.carVel.length() * 3.6);
    const canRefuel =
      this.nearStationId !== null &&
      speedKmh <= 12 &&
      this.save.fuelL < FUEL_CAPACITY_L - 0.5 &&
      this.mode === 'drive';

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
      fuelCapacityL: FUEL_CAPACITY_L,
      fuelPct,
      lowFuelWarning: fuelPct <= LOW_FUEL_PCT,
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
    });
  }

  // ---- Public API ----

  public startPlay(): void {
    this.sound.unlock(this.save.muted);
    this.phase = 'playing';
    this.emitHud();
  }

  public setPhase(phase: GamePhase): void {
    if (phase === 'playing') this.sound.unlock(this.save.muted);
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
    this.sound.unlock(this.save.muted);
    if (!this.nearStationId) return;
    if (this.isRefueling) {
      this.isRefueling = false;
      this.showBanner('Refuelling Stopped');
      persistSaveData(this.save);
    } else if (this.save.fuelL < FUEL_CAPACITY_L - 0.5 && this.carVel.length() * 3.6 <= 14) {
      this.isRefueling = true;
      this.fullTankNotice = false;
      this.showBanner(`Refuelling at ${this.nearStationName}`);
    }
    this.emitHud();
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
      this.businessFeedback = `Need ${act.cost} CR for ${act.label}.`;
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
        this.businessFeedback =
          this.save.finesOwed <= 0
            ? `Settled ${pay} CR fine. Record cleared!`
            : `Paid ${pay} CR. ${this.save.finesOwed} CR remaining.`;
      }
      persistSaveData(this.save);
      this.sound.playGreet();
      this.emitHud();
      return;
    }

    if (actionId === 'interest') {
      const nowMs = Date.now();
      if (nowMs - this.save.bankLastClaimMs < 60_000) {
        this.businessFeedback = 'Dividend already claimed recently — check back in a minute.';
      } else {
        this.save.bankLastClaimMs = nowMs;
        this.save.credits += 120;
        this.businessFeedback = 'Received +120 CR EV Green Savings dividend!';
        this.sound.playCheckpoint(false);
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
        this.save.credits += 150;
        this.businessFeedback = 'TN Heritage Air Permit approved (+150 CR grant)!';
        this.sound.playCheckpoint(true);
      }
      persistSaveData(this.save);
      this.emitHud();
      return;
    }

    if (actionId === 'pitch') {
      this.save.credits += 110;
      this.save.socialNetworkCount += 1;
      this.businessFeedback = 'Founders loved the Aether S9 demo (+110 CR & +1 Network)!';
      this.sound.playCheckpoint(false);
      persistSaveData(this.save);
      this.emitHud();
      return;
    }

    this.save.credits -= act.cost;
    if (actionId === 'coffee' || actionId === 'tea_lounge') {
      this.integrity = Math.min(100, this.integrity + 15);
      this.businessFeedback = 'Refreshed! +15% vehicle & crew readiness.';
    } else if (actionId === 'thali') {
      this.integrity = Math.min(100, this.integrity + 45);
      this.businessFeedback = 'Delicious banana-leaf meal! +45% integrity.';
    } else if (actionId === 'cake') {
      this.integrity = Math.min(100, this.integrity + 20);
      this.businessFeedback = 'Warm plum cake & chai enjoyed! +20% integrity.';
    } else if (actionId === 'gift_box' || actionId === 'souvenir') {
      this.save.socialNetworkCount += 2;
      this.businessFeedback = 'Shared thoughtful gifts! Social reputation increased.';
    } else if (actionId === 'rest') {
      this.integrity = 100;
      this.save.fuelL = Math.min(FUEL_CAPACITY_L, this.save.fuelL + 60);
      this.businessFeedback = 'Rested well! Hull 100% and +60L fuel added.';
    } else if (actionId === 'accessory' || actionId === 'first_aid') {
      this.integrity = Math.min(100, this.integrity + 35);
      this.businessFeedback = 'Service complete! +35% integrity.';
    } else if (actionId === 'checkup') {
      this.integrity = 100;
      this.businessFeedback = 'Full safety & hull inspection complete (100%).';
    } else if (actionId === 'network') {
      this.save.socialNetworkCount += 2;
      this.businessFeedback = 'Connected with Chennai tech entrepreneurs!';
    }
    this.sound.playGreet();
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
      this.isWalking = false;
      this.activeExploreSite = null;
      this.activeNpc = null;
      this.nearBell = false;
      this.nearSanctum = false;
      if (this.walkerMesh) this.walkerMesh.visible = false;
      this.showBanner('Returned to Aether S9');
      this.emitHud();
      return;
    }
    if (!this.nearExploreSite) return;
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
    if (!this.nearNpc) return;
    this.openBusiness = null;
    const score = this.save.friendships[this.nearNpc.id] ?? 0;
    const mem = this.npcMemories[this.nearNpc.id] ?? {};
    const tamilGreeting = mem.greeted ? 'மீண்டும் சந்தித்ததில் மகிழ்ச்சி!' : 'வணக்கம்! நலமா இருக்கீங்களா?';
    const speakText = this.save.language === 'ta' ? tamilGreeting : this.nearNpc.greeting;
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
      memoryNote: formatMemoryNote(mem),
      choices: getChoicesForNpc(this.nearNpc, mem),
      negotiatedPrice: mem.bargainedPrice ?? null,
      contactSaved,
      speechStatus: this.describeSpeechResult(res),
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
    if (this.mode === 'drive') {
      if (this.save.fuelL <= 0.1) {
        this.showBanner('Fuel Empty · Refuel to Fly');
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
    if (this.save.fuelL <= 0.1) {
      this.showBanner('Fuel Empty · Refuel at a Fuel Station');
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
    this.save.muted = !this.save.muted;
    this.sound.setMuted(this.save.muted);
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

  public setTimeOfDay(hour: number): void {
    this.save.timeOfDay = Math.max(0, Math.min(24, hour));
    persistSaveData(this.save);
    this.emitHud();
  }

  public setAutoCycleTime(enabled: boolean): void {
    this.save.autoCycleTime = enabled;
    persistSaveData(this.save);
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
        this.showBanner(`Need ${house.priceCr} CR to buy ${house.name}`);
        this.emitHud();
        return;
      }
      this.save.credits -= house.priceCr;
      this.save.ownedHomes.push(house.id);
      this.sound.playCheckpoint(true);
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
      this.showBanner(`Need ${room.ratePerNight} CR for ${room.name}`);
      this.emitHud();
      return;
    }
    this.save.credits -= room.ratePerNight;
    this.integrity = 100;
    if (room.id === 'mg_exec' || room.id === 'hi_family') {
      this.save.fuelL = Math.min(FUEL_CAPACITY_L, this.save.fuelL + 40);
    }
    this.save.hotelBooking = {
      hotelId: hotel.id,
      hotelName: hotel.name,
      roomId: room.id,
      roomName: room.name,
      ratePerNight: room.ratePerNight,
      checkedInAtMs: Date.now(),
    };
    this.sound.playCheckpoint(false);
    this.showBanner(`Checked in: ${room.name} at ${hotel.name}`);
    persistSaveData(this.save);
    this.emitHud();
  }

  public orderRoomService(hotelId: string, dishId: string): void {
    const hotel = HOTEL_LISTINGS.find((h) => h.id === hotelId);
    const dish = hotel?.roomServiceMenu.find((d) => d.id === dishId);
    if (!hotel || !dish) return;
    if (this.save.credits < dish.priceCr) {
      this.showBanner(`Need ${dish.priceCr} CR for ${dish.name}`);
      this.emitHud();
      return;
    }
    this.save.credits -= dish.priceCr;
    this.integrity = Math.min(100, this.integrity + dish.integrityBonus);
    this.save.restaurantOrders.unshift({
      id: `ord_${Date.now()}`,
      restaurantName: `${hotel.name} Room Service`,
      itemsSummary: dish.name,
      totalCr: dish.priceCr,
      status: 'Preparing',
      createdAtMs: Date.now(),
    });
    this.save.restaurantOrders = this.save.restaurantOrders.slice(0, 8);
    this.sound.playMessagePing();
    this.showBanner(`Ordered ${dish.name} (Preparing)`);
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
      this.showBanner(`Need ${dish.priceCr} CR for ${dish.name}`);
      this.emitHud();
      return;
    }
    this.save.credits -= dish.priceCr;
    this.integrity = Math.min(100, this.integrity + dish.integrityBonus);
    this.save.restaurantOrders.unshift({
      id: `ord_${Date.now()}`,
      restaurantName: rest.name,
      itemsSummary: dish.name,
      totalCr: dish.priceCr,
      status: 'Preparing',
      createdAtMs: Date.now(),
    });
    this.save.restaurantOrders = this.save.restaurantOrders.slice(0, 8);
    this.sound.playMessagePing();
    this.showBanner(`Order Placed: ${dish.name} (${dish.priceCr} CR)`);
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
      this.showBanner('Not enough credits to settle fines');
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
    }
    this.sound.playGreet();
    this.showBanner(`Paid ${pay} CR fine${this.save.finesOwed <= 0 ? ' · Clear Record!' : ''}`);
    persistSaveData(this.save);
    this.emitHud();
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
