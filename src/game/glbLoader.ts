import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const GLB_CDN_BASE =
  'https://cdn.jsdelivr.net/gh/bknithileshvar2009-droid/Glb-files@main/';
export const GLB_RAW_BASE =
  'https://raw.githubusercontent.com/bknithileshvar2009-droid/Glb-files/main/';

/**
 * Curated mapping of verified .glb files in bknithileshvar2009-droid/Glb-files.
 * Note: No street_lamp.glb or auto.glb exists in the repo, so existing procedural
 * Indian streetlamps and the curved TN-45 Auto-Rickshaw remain intact.
 */
export const GLB_MANIFEST = {
  player: 'cyber-hover-car.glb',
  playerFallback: 'car-futuristic-race-car.glb',
  ambulance: 'car-ambulance.glb',
  police: 'car-police-car.glb',
  bus: 'school-school-bus.glb',
  sedan: 'car-sedan-sports.glb',
  hatchback: 'car-hatchback-sports.glb',
  suv: 'car-suv.glb',
  suvLuxury: 'car-suv-luxury.glb',
  raceCar: 'car-racing-car.glb',
  van: 'car-van.glb',
  delivery: 'workshop-van.glb',
  truck: 'car-truck.glb',
  fireTruck: 'car-fire-truck.glb',
  garbageTruck: 'car-garbage-truck.glb',
  scooter: 'rides-scooter.glb',
  helicopter: 'aircraft-helicopter.glb',
  airliner: 'aircraft-airliner.glb',
  blimp: 'aircraft-blimp.glb',
  excavator: 'construction-excavator.glb',
  cementMixer: 'construction-cement-mixer.glb',
  trainCity: 'train-train-electric-city.glb',
  trainLoco: 'train-train-locomotive-passenger.glb',
  ferry: 'mistwake-ferry-passenger-ferry.glb',
  boatFishing: 'watercraft-boat-fishing-small.glb',
  sailboat: 'watercraft-sailboat.glb',
  speedboat: 'watercraft-speedboat.glb',
  buoy: 'watercraft-buoy-flag.glb',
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
 * Measured directly from GLB binary vertex coordinates/taillight markers:
 *  - workshop-van.glb: oriented along X (+X front -> autoRotate PI/2 maps +X to -Z, so offset 0)
 *  - all other car/bus/train/aircraft/scooter GLBs: +Z front -> offset Math.PI
 */
export function getGlbForwardYawOffset(filename: string): number {
  const n = filename.toLowerCase();
  if (n === 'workshop-van.glb') return 0;
  return Math.PI;
}

export function detectGlbRole(filename: string): { role: GlbRole; targetLengthM: number } {
  const n = filename.toLowerCase();
  if (n.includes('ambulance')) return { role: 'ambulance', targetLengthM: 5.4 };
  if (n.includes('police')) return { role: 'police', targetLengthM: 4.5 };
  if (n.includes('school-bus') || n.includes('bus')) return { role: 'bus', targetLengthM: 9.8 };
  if (n.includes('fire-truck')) return { role: 'truck', targetLengthM: 7.4 };
  if (n.includes('garbage-truck')) return { role: 'truck', targetLengthM: 7.6 };
  if (n.includes('truck')) return { role: 'truck', targetLengthM: 7.1 };
  if (n.includes('excavator')) return { role: 'construction', targetLengthM: 7.2 };
  if (n.includes('cement-mixer')) return { role: 'construction', targetLengthM: 7.4 };
  if (n.includes('van')) return { role: 'van', targetLengthM: 4.9 };
  if (n.includes('suv-luxury')) return { role: 'suv', targetLengthM: 4.9 };
  if (n.includes('suv')) return { role: 'suv', targetLengthM: 4.65 };
  if (n.includes('hover-car')) return { role: 'player', targetLengthM: 4.85 };
  if (n.includes('scooter')) return { role: 'scooter', targetLengthM: 1.9 };
  if (n.includes('lamp')) return { role: 'street_lamp', targetLengthM: 6.0 };
  if (n.includes('train') || n.includes('tram')) return { role: 'train', targetLengthM: 15.5 };
  if (n.includes('ferry')) return { role: 'boat', targetLengthM: 19.0 };
  if (n.includes('sailboat')) return { role: 'boat', targetLengthM: 8.2 };
  if (n.includes('speedboat')) return { role: 'boat', targetLengthM: 6.4 };
  if (n.includes('boat') || n.includes('ship') || n.includes('canoe'))
    return { role: 'boat', targetLengthM: 6.6 };
  if (n.includes('buoy')) return { role: 'prop', targetLengthM: 1.6 };
  if (n.includes('airliner')) return { role: 'aircraft', targetLengthM: 22.0 };
  if (n.includes('blimp')) return { role: 'aircraft', targetLengthM: 18.0 };
  if (n.includes('helicopter') || n.includes('aircraft') || n.includes('drone'))
    return { role: 'aircraft', targetLengthM: 8.2 };
  if (n.includes('racing-car')) return { role: 'car', targetLengthM: 4.45 };
  if (n.includes('car') || n.includes('sedan') || n.includes('hatchback'))
    return { role: 'car', targetLengthM: 4.3 };
  return { role: 'prop', targetLengthM: 4.0 };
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

function loadFromUrl(loader: GLTFLoader, url: string, timeoutMs = 15000): Promise<THREE.Group> {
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

/**
 * Fetches and caches a .glb model from jsDelivr CDN with automatic fallback
 * to raw.githubusercontent.com. Returns null silently if offline/unreachable.
 */
export function loadGlbModel(filename: string): Promise<THREE.Group | null> {
  const cached = modelPromiseCache.get(filename);
  if (cached) return cached;

  const loader = getGltfLoader();
  const cdnUrl = `${GLB_CDN_BASE}${encodeURIComponent(filename)}`;
  const rawUrl = `${GLB_RAW_BASE}${encodeURIComponent(filename)}`;

  const promise = (async (): Promise<THREE.Group | null> => {
    try {
      const scene = await loadFromUrl(loader, cdnUrl);
      loadedMasters.set(filename, scene);
      return scene;
    } catch {
      try {
        const scene = await loadFromUrl(loader, rawUrl);
        loadedMasters.set(filename, scene);
        return scene;
      } catch {
        return null;
      }
    }
  })();

  modelPromiseCache.set(filename, promise);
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
    envMapIntensity = 1.25,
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
