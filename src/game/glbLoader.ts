import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const GLB_CDN_BASE =
  'https://cdn.jsdelivr.net/gh/bknithileshvar2009-droid/Glb-files@main/';
export const GLB_RAW_BASE =
  'https://raw.githubusercontent.com/bknithileshvar2009-droid/Glb-files/main/';

export const AMPERETEMPLES_CDN_BASE =
  'https://cdn.jsdelivr.net/gh/bknithileshvar2009-droid/Amperetemples@main/';
export const AMPERETEMPLES_RAW_BASE =
  'https://raw.githubusercontent.com/bknithileshvar2009-droid/Amperetemples/main/';

export type GlbRepoId = 'glb-files' | 'amperetemples';

const AMPERETEMPLES_FILES = new Set<string>(['dbsbt.glb']);

/**
 * Complete registry of verified .glb models across bknithileshvar2009-droid/Amperetemples
 * and bknithileshvar2009-droid/Glb-files.
 */
export const GLB_MANIFEST = {
  // From bknithileshvar2009-droid/Amperetemples
  dbsbt: 'dbsbt.glb',

  // Playable & Traffic Cars / Motorsports / Commercial / Utility
  player: 'cyber-hover-car.glb',
  playerFallback: 'car-futuristic-race-car.glb',
  futuristicRaceCar: 'car-futuristic-race-car.glb',
  ambulance: 'car-ambulance.glb',
  police: 'car-police-car.glb',
  policeTractor: 'car-police-tractor.glb',
  bus: 'school-school-bus.glb',
  sedan: 'car-sedan-sports.glb',
  hatchback: 'car-hatchback-sports.glb',
  suv: 'car-suv.glb',
  suvLuxury: 'car-suv-luxury.glb',
  raceCar: 'car-racing-car.glb',
  van: 'car-van.glb',
  delivery: 'workshop-van.glb',
  deliveryFlat: 'car-delivery-flat.glb',
  truck: 'car-truck.glb',
  fireTruck: 'car-fire-truck.glb',
  garbageTruck: 'car-garbage-truck.glb',
  tractor: 'car-tractor.glb',
  tractorShovel: 'car-tractor-shovel.glb',
  driftCoupe: 'gridline-motorsports-drift-coupe.glb',
  enduranceProto: 'gridline-motorsports-endurance-prototype.glb',
  formulaSprinter: 'gridline-motorsports-formula-sprinter.glb',
  sprintKart: 'gridline-motorsports-sprint-kart.glb',
  workshopPickup: 'workshop-pickup.glb',
  workshopRacer: 'workshop-racer.glb',
  workshopSedan: 'workshop-sedan.glb',
  airportFuelTruck: 'airport-fuel-truck.glb',
  portForklift: 'cargo-port-forklift.glb',
  portTruckFlat: 'cargo-port-truck-flat.glb',
  portTruckLoaded: 'cargo-port-truck-loaded.glb',
  parcelRover: 'cairnpost-parcel-rover.glb',
  utilityBicycle: 'cycle-lane-cargo-utility-bicycle.glb',
  quadBike: 'rides-quad-bike.glb',
  scooter: 'rides-scooter.glb',
  snowmobile: 'rides-snowmobile.glb',
  tank: 'rides-tank.glb',
  campingTrailer: 'camping-teardrop-trailer.glb',

  // Aircraft & Sci-Fi Craft
  helicopter: 'aircraft-helicopter.glb',
  airliner: 'aircraft-airliner.glb',
  blimp: 'aircraft-blimp.glb',
  biplane: 'aircraft-biplane.glb',
  drone: 'aircraft-drone.glb',
  glider: 'aircraft-glider.glb',
  hotAirBalloon: 'aircraft-hot-air-balloon.glb',
  jetFighter: 'aircraft-jet-fighter.glb',
  propPlane: 'aircraft-prop-plane.glb',
  seaplane: 'aircraft-seaplane.glb',
  cyberDrone: 'cyber-delivery-drone.glb',
  flyingSaucer: 'workshop-flying-saucer.glb',
  spaceFighter: 'workshop-space-fighter.glb',
  spaceShuttle: 'workshop-space-shuttle.glb',

  // Construction & World Props
  excavator: 'construction-excavator.glb',
  cementMixer: 'construction-cement-mixer.glb',
  towerCrane: 'construction-tower-crane.glb',
  racingBarrier: 'racing-barrier.glb',
  racingGrandstand: 'racing-grand-stand-awning.glb',
  windmillCart: 'bramblehill-windmill-miller-handcart.glb',
  blacksmith: 'villagers-blacksmith.glb',
  displayLift: 'warehouse-works-display-lift.glb',

  // Trains & Trams
  trainCity: 'train-train-electric-city.glb',
  trainBullet: 'train-train-electric-bullet.glb',
  trainDouble: 'train-train-electric-double.glb',
  trainSquare: 'train-train-electric-square.glb',
  trainSubway: 'train-train-electric-subway.glb',
  trainDiesel: 'train-train-diesel.glb',
  trainDieselBox: 'train-diesel-box-train.glb',
  trainLoco: 'train-train-locomotive-passenger.glb',
  trainLocoFreight: 'train-train-locomotive.glb',
  trainCarContainer: 'train-train-carriage-container.glb',
  trainCarFlatbed: 'train-train-carriage-flatbed.glb',
  trainCarLumber: 'train-train-carriage-lumber.glb',
  trainCarTank: 'train-train-carriage-tank-large.glb',
  trainConnector: 'train-train-connector.glb',
  tramClassic: 'train-train-tram-classic.glb',
  tramModern: 'train-train-tram-modern.glb',
  greenlineTram: 'streetcar-network-greenline-tram.glb',

  // Watercraft & Maritime
  ferry: 'mistwake-ferry-passenger-ferry.glb',
  boatFishing: 'watercraft-boat-fishing-small.glb',
  boatFan: 'watercraft-boat-fan.glb',
  boatTow: 'watercraft-boat-tow.glb',
  sailboat: 'watercraft-sailboat.glb',
  speedboat: 'watercraft-speedboat.glb',
  houseboat: 'watercraft-houseboat.glb',
  oceanLiner: 'watercraft-ocean-liner.glb',
  cargoShip: 'watercraft-cargo-ship.glb',
  shipLarge: 'watercraft-ship-large.glb',
  shipSmall: 'watercraft-ship-small.glb',
  cargoContainer: 'watercraft-cargo-container.glb',
  cargoPile: 'watercraft-cargo-pile.glb',
  buoyFlag: 'watercraft-buoy-flag.glb',
  buoy: 'watercraft-buoy.glb',
  portFreighter: 'cargo-port-freighter.glb',
  portTug: 'cargo-port-tug.glb',
  portBuoy: 'cargo-port-buoy.glb',
  vikingLongship: 'vikings-longship.glb',
  campingCanoe: 'camping-canoe.glb',
  workshopCanoe: 'workshop-canoe.glb',
  workshopRowboat: 'workshop-rowboat.glb',
  workshopSailboat: 'workshop-sailboat.glb',
  submarine: 'underwater-submarine.glb',
  ridesSubmarine: 'rides-submarine.glb',
} as const;

export type GlbRole =
  | 'player'
  | 'ambulance'
  | 'police'
  | 'bus'
  | 'truck'
  | 'van'
  | 'suv'
  | 'car'
  | 'scooter'
  | 'street_lamp'
  | 'train'
  | 'boat'
  | 'aircraft'
  | 'construction'
  | 'prop';

/**
 * Returns the exact yaw offset (in radians) needed after auto-aligning a model's
 * longest horizontal axis to Z, so the vehicle faces -Z (AMPERE's forward axis).
 */
export function getGlbForwardYawOffset(filename: string): number {
  const n = filename.toLowerCase();
  if (n === 'workshop-van.glb') return 0;
  if (n === 'dbsbt.glb') return Math.PI / 2;
  return Math.PI;
}

export function detectGlbRole(filename: string): { role: GlbRole; targetLengthM: number } {
  const n = filename.toLowerCase();
  if (n === 'dbsbt.glb') return { role: 'aircraft', targetLengthM: 6.2 };
  if (n.includes('ambulance')) return { role: 'ambulance', targetLengthM: 5.4 };
  if (n.includes('police-tractor')) return { role: 'truck', targetLengthM: 4.8 };
  if (n.includes('police')) return { role: 'police', targetLengthM: 4.5 };
  if (n.includes('school-bus') || n.includes('bus')) return { role: 'bus', targetLengthM: 9.8 };
  if (n.includes('fire-truck')) return { role: 'truck', targetLengthM: 7.4 };
  if (n.includes('garbage-truck')) return { role: 'truck', targetLengthM: 7.6 };
  if (n.includes('fuel-truck') || n.includes('port-truck')) return { role: 'truck', targetLengthM: 7.4 };
  if (n.includes('truck')) return { role: 'truck', targetLengthM: 7.1 };
  if (n.includes('tractor')) return { role: 'construction', targetLengthM: 5.2 };
  if (n.includes('forklift') || n.includes('display-lift')) return { role: 'construction', targetLengthM: 4.2 };
  if (n.includes('crane')) return { role: 'construction', targetLengthM: 28.0 };
  if (n.includes('excavator')) return { role: 'construction', targetLengthM: 7.2 };
  if (n.includes('cement-mixer')) return { role: 'construction', targetLengthM: 7.4 };
  if (n.includes('van') || n.includes('pickup')) return { role: 'van', targetLengthM: 4.9 };
  if (n.includes('suv-luxury')) return { role: 'suv', targetLengthM: 4.95 };
  if (n.includes('suv')) return { role: 'suv', targetLengthM: 4.65 };
  if (n.includes('hover-car')) return { role: 'player', targetLengthM: 4.85 };
  if (n.includes('futuristic-race-car')) return { role: 'player', targetLengthM: 4.9 };
  if (n.includes('endurance-prototype')) return { role: 'car', targetLengthM: 4.85 };
  if (n.includes('formula-sprinter')) return { role: 'car', targetLengthM: 4.65 };
  if (n.includes('drift-coupe')) return { role: 'car', targetLengthM: 4.55 };
  if (n.includes('sprint-kart')) return { role: 'scooter', targetLengthM: 2.35 };
  if (n.includes('scooter') || n.includes('bicycle')) return { role: 'scooter', targetLengthM: 1.95 };
  if (n.includes('quad-bike') || n.includes('snowmobile')) return { role: 'scooter', targetLengthM: 2.55 };
  if (n.includes('rover')) return { role: 'prop', targetLengthM: 1.65 };
  if (n.includes('tank')) return { role: 'truck', targetLengthM: 6.8 };
  if (n.includes('lamp')) return { role: 'street_lamp', targetLengthM: 6.0 };
  if (n.includes('train') || n.includes('tram')) return { role: 'train', targetLengthM: 15.5 };
  if (n.includes('ferry')) return { role: 'boat', targetLengthM: 19.0 };
  if (n.includes('ocean-liner')) return { role: 'boat', targetLengthM: 34.0 };
  if (n.includes('cargo-ship') || n.includes('freighter') || n.includes('ship-large'))
    return { role: 'boat', targetLengthM: 26.0 };
  if (n.includes('houseboat')) return { role: 'boat', targetLengthM: 13.5 };
  if (n.includes('sailboat')) return { role: 'boat', targetLengthM: 8.2 };
  if (n.includes('speedboat')) return { role: 'boat', targetLengthM: 6.4 };
  if (n.includes('submarine')) return { role: 'boat', targetLengthM: 14.5 };
  if (n.includes('longship')) return { role: 'boat', targetLengthM: 14.0 };
  if (n.includes('boat') || n.includes('ship') || n.includes('canoe') || n.includes('tug'))
    return { role: 'boat', targetLengthM: 7.2 };
  if (n.includes('buoy')) return { role: 'prop', targetLengthM: 1.6 };
  if (n.includes('airliner')) return { role: 'aircraft', targetLengthM: 24.0 };
  if (n.includes('blimp')) return { role: 'aircraft', targetLengthM: 20.0 };
  if (n.includes('hot-air-balloon')) return { role: 'aircraft', targetLengthM: 11.5 };
  if (n.includes('space-shuttle')) return { role: 'aircraft', targetLengthM: 13.5 };
  if (n.includes('space-fighter') || n.includes('flying-saucer'))
    return { role: 'aircraft', targetLengthM: 7.2 };
  if (n.includes('jet-fighter') || n.includes('seaplane') || n.includes('prop-plane') || n.includes('biplane') || n.includes('glider'))
    return { role: 'aircraft', targetLengthM: 10.5 };
  if (n.includes('helicopter') || n.includes('aircraft') || n.includes('drone'))
    return { role: 'aircraft', targetLengthM: 7.5 };
  if (n.includes('racing-car') || n.includes('racer')) return { role: 'car', targetLengthM: 4.55 };
  if (n.includes('car') || n.includes('sedan') || n.includes('hatchback') || n.includes('delivery-flat'))
    return { role: 'car', targetLengthM: 4.4 };
  if (n.includes('grand-stand')) return { role: 'prop', targetLengthM: 14.0 };
  if (n.includes('trailer')) return { role: 'prop', targetLengthM: 4.4 };
  return { role: 'prop', targetLengthM: 3.6 };
}

let sharedLoader: GLTFLoader | null = null;
let sharedDraco: DRACOLoader | null = null;
const modelPromiseCache = new Map<string, Promise<THREE.Group | null>>();
const loadedMasters = new Map<string, THREE.Group>();

function getGltfLoader(): GLTFLoader {
  if (sharedLoader) return sharedLoader;
  THREE.Cache.enabled = true;

  const loader = new GLTFLoader();
  try {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    loader.setDRACOLoader(draco);
    sharedDraco = draco;
  } catch {
    // Draco optional fallback
  }

  try {
    if (MeshoptDecoder) {
      loader.setMeshoptDecoder(MeshoptDecoder);
    }
  } catch {
    // Meshopt optional fallback
  }

  sharedLoader = loader;
  return loader;
}

function loadFromUrl(loader: GLTFLoader, url: string, timeoutMs = 18000): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`GLB load timeout: ${url}`));
    }, timeoutMs);

    loader.load(
      url,
      (gltf) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(gltf.scene);
      },
      undefined,
      (err) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    );
  });
}

function enhanceMasterTextures(root: THREE.Group): void {
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const m = obj as THREE.Mesh;
    if (m.geometry && !m.geometry.attributes?.normal) {
      m.geometry.computeVertexNormals();
    }
    const meshName = (m.name || '').toLowerCase();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    mats.forEach((mat) => {
      if (!mat) return;
      const std = mat as THREE.MeshStandardMaterial;
      const matName = (std.name || '').toLowerCase();
      const tag = `${matName} ${meshName}`;

      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.anisotropy = Math.max(std.map.anisotropy || 1, 8);
        std.map.needsUpdate = true;
      }
      if (std.emissiveMap) {
        std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        std.emissiveMap.anisotropy = Math.max(std.emissiveMap.anisotropy || 1, 4);
      }
      if (std.normalMap) {
        std.normalMap.anisotropy = Math.max(std.normalMap.anisotropy || 1, 4);
      }

      const isGlass =
        std.transparent ||
        tag.includes('glass') ||
        tag.includes('window') ||
        tag.includes('windshield') ||
        tag.includes('canopy');
      const isChrome =
        tag.includes('chrome') ||
        tag.includes('rim') ||
        tag.includes('metal') ||
        tag.includes('alloy') ||
        tag.includes('steel');
      const isTire =
        tag.includes('tire') ||
        tag.includes('tyre') ||
        tag.includes('rubber') ||
        tag.includes('wheel');
      const isLight =
        tag.includes('light') ||
        tag.includes('lamp') ||
        tag.includes('beacon') ||
        tag.includes('glow') ||
        tag.includes('headlight') ||
        tag.includes('taillight');

      if (isGlass) {
        std.roughness = 0.08;
        std.metalness = 0.86;
        std.envMapIntensity = 2.25;
        if (std.color) {
          std.color.lerp(new THREE.Color(0x0f172a), 0.35);
        }
      } else if (isChrome) {
        std.roughness = 0.18;
        std.metalness = 0.92;
        std.envMapIntensity = 2.15;
      } else if (isTire) {
        std.roughness = 0.86;
        std.metalness = 0.05;
        std.envMapIntensity = 1.05;
      } else if (isLight) {
        std.roughness = 0.2;
        std.envMapIntensity = 1.8;
        if (std.emissive && std.emissive.r + std.emissive.g + std.emissive.b < 0.08 && std.color) {
          std.emissive.copy(std.color);
        }
        std.emissiveIntensity = Math.max(std.emissiveIntensity ?? 1, 1.85);
      } else {
        if (typeof std.roughness === 'number') {
          std.roughness = THREE.MathUtils.clamp(std.roughness, 0.24, 0.68);
        }
        if (typeof std.envMapIntensity === 'number') {
          std.envMapIntensity = Math.max(std.envMapIntensity, 1.65);
        }
      }
      std.needsUpdate = true;
    });
  });
}

/**
 * Fetches and caches a .glb model from jsDelivr CDN with automatic fallback
 * to raw.githubusercontent.com across both Amperetemples and Glb-files repos.
 */
export function loadGlbModel(
  filename: string,
  repo?: GlbRepoId
): Promise<THREE.Group | null> {
  const resolvedRepo: GlbRepoId =
    repo ?? (AMPERETEMPLES_FILES.has(filename) ? 'amperetemples' : 'glb-files');
  const cacheKey = `${resolvedRepo}:${filename}`;
  const cached = modelPromiseCache.get(cacheKey);
  if (cached) return cached;

  const loader = getGltfLoader();
  const cdnBase = resolvedRepo === 'amperetemples' ? AMPERETEMPLES_CDN_BASE : GLB_CDN_BASE;
  const rawBase = resolvedRepo === 'amperetemples' ? AMPERETEMPLES_RAW_BASE : GLB_RAW_BASE;
  const cdnUrl = `${cdnBase}${encodeURIComponent(filename)}`;
  const rawUrl = `${rawBase}${encodeURIComponent(filename)}`;

  const promise = (async (): Promise<THREE.Group | null> => {
    try {
      const scene = await loadFromUrl(loader, cdnUrl);
      enhanceMasterTextures(scene);
      loadedMasters.set(cacheKey, scene);
      return scene;
    } catch {
      try {
        const scene = await loadFromUrl(loader, rawUrl);
        enhanceMasterTextures(scene);
        loadedMasters.set(cacheKey, scene);
        return scene;
      } catch {
        return null;
      }
    }
  })();

  modelPromiseCache.set(cacheKey, promise);
  return promise;
}

export interface NormalizeGlbOptions {
  targetLengthM: number;
  /** Offset in radians applied after auto-aligning the longest horizontal axis to Z. */
  yawOffsetRad?: number;
  /** Keep bottom aligned to y = 0 (default true). */
  alignBottomToZero?: boolean;
  /** Enable castShadow/receiveShadow on all meshes (default true). */
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Optional subtle color tint applied to bright non-glass body materials. */
  tintHex?: number;
  /** Environment reflection boost for PBR metallic/gloss look. */
  envMapIntensity?: number;
  /** Optional target height override instead of longest horizontal dimension. */
  scaleByHeight?: boolean;
}

export interface NormalizedGlbResult {
  group: THREE.Group;
  size: THREE.Vector3;
}

/**
 * Clones a cached GLB scene, normalizes its scale via Box3, centers X/Z at 0,
 * aligns bottom to y = 0, aligns its long axis to Z, enables shadows, and
 * optionally tints neutral body panels.
 */
export function normalizeGlbClone(
  source: THREE.Group,
  options: NormalizeGlbOptions
): NormalizedGlbResult {
  const {
    targetLengthM,
    yawOffsetRad = 0,
    alignBottomToZero = true,
    castShadow = true,
    receiveShadow = true,
    tintHex,
    envMapIntensity = 1.45,
    scaleByHeight = false,
  } = options;

  const clone = source.clone(true);
  clone.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(clone);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  const longestHoriz = Math.max(rawSize.x, rawSize.z, 0.001);
  const refDim = scaleByHeight ? Math.max(rawSize.y, 0.001) : longestHoriz;
  const scale = targetLengthM / refDim;

  // Inner pivot holds the scaled + centered GLB; outer wrapper holds rotation alignment
  const inner = new THREE.Group();
  clone.scale.setScalar(scale);
  clone.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(clone);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);

  clone.position.x -= center.x;
  clone.position.z -= center.z;
  if (alignBottomToZero) {
    clone.position.y -= scaledBox.min.y;
  } else {
    clone.position.y -= center.y;
  }
  inner.add(clone);

  // Orient longest horizontal axis along Z automatically before applying yawOffsetRad
  const autoRotateY = rawSize.x > rawSize.z * 1.08 ? Math.PI / 2 : 0;
  inner.rotation.y = autoRotateY + yawOffsetRad;

  const tintColor = tintHex !== undefined ? new THREE.Color(tintHex) : null;
  const hsl = { h: 0, s: 0, l: 0 };

  clone.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;

    const hasVertexColors = Boolean(mesh.geometry?.attributes?.color);
    const processMat = (mat: THREE.Material): THREE.Material => {
      const m = mat as THREE.MeshStandardMaterial;
      if (!m || !('color' in m)) return mat;

      // Clone only when tinting non-vertex-colored meshes so shared materials stay fast
      const applyTint = Boolean(tintColor && !hasVertexColors);
      const out = applyTint ? m.clone() : m;
      if ('envMapIntensity' in out && typeof out.envMapIntensity === 'number') {
        out.envMapIntensity = Math.max(out.envMapIntensity, envMapIntensity);
      }

      if (applyTint && tintColor) {
        const matName = (out.name || '').toLowerCase();
        const isGlass =
          out.transparent || matName.includes('glass') || matName.includes('window');
        const isEmissive =
          out.emissive &&
          (out.emissive.r + out.emissive.g + out.emissive.b > 0.35 ||
            matName.includes('light') ||
            matName.includes('lamp'));
        const isDarkTrim = (() => {
          out.color.getHSL(hsl);
          return hsl.l < 0.24 || matName.includes('tire') || matName.includes('wheel') || matName.includes('rubber') || matName.includes('black');
        })();
        if (!isGlass && !isEmissive && !isDarkTrim && !out.map) {
          out.color.lerp(tintColor, 0.72);
        }
      }
      return out;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(processMat);
    } else if (mesh.material) {
      mesh.material = processMat(mesh.material);
    }
  });

  const wrapper = new THREE.Group();
  wrapper.add(inner);
  wrapper.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(wrapper);
  const finalSize = new THREE.Vector3();
  finalBox.getSize(finalSize);

  return { group: wrapper, size: finalSize };
}

export function disposeGlbCache(): void {
  loadedMasters.forEach((root) => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (!mat) return;
          const std = mat as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.normalMap?.dispose();
          std.roughnessMap?.dispose();
          std.metalnessMap?.dispose();
          std.emissiveMap?.dispose();
          mat.dispose();
        });
      }
    });
  });
  loadedMasters.clear();
  modelPromiseCache.clear();
  sharedDraco?.dispose();
  sharedDraco = null;
  sharedLoader = null;
}
