import * as THREE from 'three';
import { buildIndianStreetDistrict, IndianStreetDistrict } from './indianStreetDistrict';
import { buildIndiaWorld, IndiaWorldExpansion } from './indiaWorld';
import { buildLandmarkBuildings, LandmarkBuildingsExpansion } from './landmarkBuildings';
import { buildIndianMarkets, IndianMarketsWorld } from './markets';
import { FuelStationMount } from './petrolBunkSystem';
import { buildSabarimalaExpansion, SabarimalaExpansion } from './sabarimalaExpansion';
import { buildExplorableTemples, TempleComplexes } from './temples';
import { TextureLibrary } from './textures';
import { BusinessDef, ColliderBox, EventThemeId, ExploreSiteDef, FuelStationDef, LandingPad, LandmarkDef, TunnelVolume, VideoScreenHudState } from './types';
import { buildWorldEvents, WorldEventsExpansion } from './worldEvents';

export const ROAD_COORDS = [-360, -240, -120, 0, 120, 240, 360];
export const ROAD_WIDTH = 22;
export const BLOCK_SIZE = 120 - ROAD_WIDTH; // 98m
export const CITY_LIMIT = 745;

export interface WaterRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
}

export interface CityWorld {
  group: THREE.Group;
  colliders: ColliderBox[];
  landingPads: LandingPad[];
  fuelStations: FuelStationDef[];
  fuelStationMounts: FuelStationMount[];
  landmarks: LandmarkDef[];
  businesses: BusinessDef[];
  exploreSites: ExploreSiteDef[];
  tunnelVolumes: TunnelVolume[];
  waterRects: WaterRect[];
  waterMaterial: THREE.MeshPhysicalMaterial;
  roadMaterial: THREE.MeshStandardMaterial;
  getGroundHeight: (x: number, z: number, currentY: number) => number;
  getDistrictName: (x: number, z: number) => string;
  getSpeedLimitKmh: (x: number, z: number) => number;
  getTrafficLightPhase: (
    ix: number,
    iz: number
  ) => { nsGreen: boolean; nsYellow: boolean; ewGreen: boolean; ewYellow: boolean };
  setEventTheme: (theme: EventThemeId) => void;
  toggleVideoScreenPlayback: (screenId: string) => boolean;
  cycleVideoScreenChannel: (screenId: string) => void;
  getNearestVideoScreen: (playerPos: THREE.Vector3) => VideoScreenHudState | null;
  isNearEventGround: (playerPos: THREE.Vector3) => boolean;
  isNearMarriageHall: (playerPos: THREE.Vector3) => boolean;
  triggerRallyPanic: () => void;
  isRallyPanicActive: () => boolean;
  update: (
    dt: number,
    time: number,
    nightFactor: number,
    wetFactor: number,
    playerPos?: THREE.Vector3,
    cameraPos?: THREE.Vector3
  ) => void;
  setDetailLevel: (showFineDetails: boolean) => void;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface TrafficSignalMeshes {
  ix: number;
  iz: number;
  nsRed: THREE.MeshBasicMaterial;
  nsYellow: THREE.MeshBasicMaterial;
  nsGreen: THREE.MeshBasicMaterial;
  ewRed: THREE.MeshBasicMaterial;
  ewYellow: THREE.MeshBasicMaterial;
  ewGreen: THREE.MeshBasicMaterial;
}

export function buildCity(
  scene: THREE.Scene,
  textures: TextureLibrary,
  isSoftwareGl: boolean,
  onStadiumBoundary?: (isSix: boolean) => void
): CityWorld {
  const group = new THREE.Group();
  scene.add(group);

  const colliders: ColliderBox[] = [];
  const landingPads: LandingPad[] = [];
  const fuelStations: FuelStationDef[] = [];
  const fuelStationMounts: FuelStationMount[] = [];
  const tunnelVolumes: TunnelVolume[] = [];
  const waterRects: WaterRect[] = [];
  const rand = mulberry32(2026);

  const landmarks: LandmarkDef[] = [
    { id: 'central_spire', name: 'AMPERE Spire', x: -60, y: 120, z: -60, radius: 48 },
    { id: 'grand_bridge', name: 'Grand Arch Bridge', x: 180, y: 12, z: 0, radius: 42 },
    { id: 'central_park', name: 'Emerald Park', x: -180, y: 6, z: 0, radius: 52 },
    { id: 'north_tunnel', name: 'Northgate Tunnel', x: 0, y: 6, z: -300, radius: 36 },
    { id: 'azure_bay', name: 'Azure Bay Waterfront', x: 180, y: 8, z: -60, radius: 45 },
  ];

  // Shared PBR Materials
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x38413a,
    roughness: 0.94,
    metalness: 0.04,
  });

  const roadMaterial = new THREE.MeshStandardMaterial({
    map: textures.roadMap,
    roughnessMap: textures.roadRoughness,
    bumpMap: textures.roadBump,
    bumpScale: 0.045,
    roughness: 0.85,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const crosswalkMat = new THREE.MeshStandardMaterial({
    map: textures.crosswalkMap,
    bumpMap: textures.roadBump,
    bumpScale: 0.035,
    roughness: 0.84,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const highwayMat = new THREE.MeshStandardMaterial({
    map: textures.highwayMap,
    bumpMap: textures.roadBump,
    bumpScale: 0.03,
    roughness: 0.76,
    metalness: 0.1,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    roughness: 0.88,
    metalness: 0.05,
  });

  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grassMap,
    roughness: 0.95,
    metalness: 0.02,
  });

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x868d97,
    roughness: 0.82,
    metalness: 0.1,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x242a34,
    roughness: 0.4,
    metalness: 0.84,
  });

  const archWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xd6dde5,
    roughness: 0.34,
    metalness: 0.65,
  });

  const helipadMat = new THREE.MeshStandardMaterial({
    map: textures.helipadMap,
    roughness: 0.72,
    metalness: 0.15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const stationBayMat = new THREE.MeshStandardMaterial({
    map: textures.stationBayMap,
    roughness: 0.78,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const stationSignMat = new THREE.MeshStandardMaterial({
    map: textures.indianFuelFasciaMap,
    emissiveMap: textures.indianFuelFasciaMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.25,
    roughness: 0.32,
  });
  const fuelOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.38, metalness: 0.16 });
  const fuelBlueMat = new THREE.MeshStandardMaterial({ color: 0x035397, roughness: 0.38, metalness: 0.18 });
  const fuelTileRoofMat = new THREE.MeshStandardMaterial({ map: textures.tileRoofMap, roughness: 0.82, metalness: 0.05 });
  const fuelOfficeWallMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.82, metalness: 0.04 });
  const fuelBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72 });

  const pumpDisplayMat = new THREE.MeshBasicMaterial({
    map: textures.pumpDisplayMap,
  });

  const yellowBollardMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.42,
    metalness: 0.25,
  });

  const waterMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0f4c6c,
    bumpMap: textures.waterBumpMap,
    bumpScale: 0.36,
    roughness: 0.11,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 2.05,
  });

  const crownAccentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    metalness: 0.4,
  });

  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe6b8 });
  const warmStoreGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe2ad });

  const buildingMaterials = textures.buildingSets.map(
    (set) =>
      new THREE.MeshStandardMaterial({
        map: set.map,
        emissiveMap: set.emissiveMap,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.18,
        roughnessMap: set.roughnessMap,
        bumpMap: set.bumpMap,
        bumpScale: 0.2,
        roughness: 0.74,
        metalness: 0.46,
        envMapIntensity: 1.55,
      })
  );

  // Shared architectural trim & rooftop materials (zero extra shader bloat on mobile)
  const trimWarmStoneMat = new THREE.MeshStandardMaterial({
    color: 0xc2b59f,
    roughness: 0.86,
    metalness: 0.06,
  });
  const trimSlateMat = new THREE.MeshStandardMaterial({
    color: 0x3b4552,
    roughness: 0.62,
    metalness: 0.35,
  });
  const sintexBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0b5cab,
    roughness: 0.42,
    metalness: 0.12,
  });
  const hvacMat = new THREE.MeshStandardMaterial({
    color: 0x9aa3ae,
    roughness: 0.54,
    metalness: 0.55,
  });
  const lobbyGlassMat = new THREE.MeshStandardMaterial({
    color: 0x16293d,
    emissive: 0xffd79e,
    emissiveIntensity: 0.24,
    roughness: 0.16,
    metalness: 0.65,
    envMapIntensity: 1.6,
  });
  const fineDetailGroup = new THREE.Group();
  group.add(fineDetailGroup);

  // 1. Surrounding Ocean & Terrain (widened for coastal & hill regions!)
  const outerOcean = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600), waterMaterial);
  outerOcean.rotation.x = -Math.PI / 2;
  outerOcean.position.set(0, -1.6, 0);
  outerOcean.receiveShadow = true;
  group.add(outerOcean);

  const cityBase = new THREE.Mesh(new THREE.PlaneGeometry(920, 920), terrainMat);
  cityBase.rotation.x = -Math.PI / 2;
  cityBase.position.set(0, -0.05, 0);
  cityBase.receiveShadow = true;
  group.add(cityBase);

  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x2c3b3a,
    roughness: 0.96,
    metalness: 0.02,
  });
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    // Leave east coast (beach/Pamban), north (temples), and west (Sabarimala) open
    if (Math.cos(angle) > 0.35 || Math.cos(angle) < -0.55 || Math.sin(angle) < -0.65) continue;
    const dist = 860 + rand() * 160;
    const h = 48 + rand() * 88;
    const r = 100 + rand() * 95;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), hillMat);
    hill.position.set(Math.cos(angle) * dist, h / 2 - 4, Math.sin(angle) * dist);
    hill.scale.set(1.4, 1, 1.1);
    hill.rotation.y = rand() * Math.PI;
    group.add(hill);
  }

  // 2. Road Grid
  const segLen = 120 - ROAD_WIDTH;
  const roadSegGeoZ = new THREE.PlaneGeometry(ROAD_WIDTH, segLen);
  const roadSegGeoX = new THREE.PlaneGeometry(ROAD_WIDTH, segLen);
  const interGeo = new THREE.PlaneGeometry(ROAD_WIDTH + 0.4, ROAD_WIDTH + 0.4);
  const streetLampPositions: { x: number; z: number; rotY: number }[] = [];

  for (let xi = 0; xi < ROAD_COORDS.length; xi++) {
    const rx = ROAD_COORDS[xi];
    for (let zi = 0; zi < ROAD_COORDS.length; zi++) {
      const rz = ROAD_COORDS[zi];
      const inter = new THREE.Mesh(interGeo, crosswalkMat);
      inter.rotation.x = -Math.PI / 2;
      inter.position.set(rx, 0.06, rz);
      inter.receiveShadow = true;
      group.add(inter);

      if (zi < ROAD_COORDS.length - 1) {
        const segZ = new THREE.Mesh(roadSegGeoZ, roadMaterial);
        segZ.rotation.x = -Math.PI / 2;
        segZ.position.set(rx, 0.06, rz + 60);
        segZ.receiveShadow = true;
        group.add(segZ);

        const isBazaarBoulevard = rx === 0 && (rz === -120 || rz === 0);
        if (!isBazaarBoulevard) {
          for (const offset of [-30, 0, 30]) {
            streetLampPositions.push({ x: rx - ROAD_WIDTH / 2 - 1.2, z: rz + 60 + offset, rotY: 0 });
            streetLampPositions.push({ x: rx + ROAD_WIDTH / 2 + 1.2, z: rz + 60 + offset, rotY: Math.PI });
          }
        }
      }

      if (xi < ROAD_COORDS.length - 1) {
        const isGrandBridgeSpan = rx === 120 && rz === 0;
        if (!isGrandBridgeSpan) {
          const segX = new THREE.Mesh(roadSegGeoX, roadMaterial);
          segX.rotation.x = -Math.PI / 2;
          segX.rotation.z = Math.PI / 2;
          segX.position.set(rx + 60, 0.06, rz);
          segX.receiveShadow = true;
          group.add(segX);
        }
        for (const offset of [-30, 0, 30]) {
          if (!isGrandBridgeSpan) {
            streetLampPositions.push({ x: rx + 60 + offset, z: rz - ROAD_WIDTH / 2 - 1.2, rotY: -Math.PI / 2 });
            streetLampPositions.push({ x: rx + 60 + offset, z: rz + ROAD_WIDTH / 2 + 1.2, rotY: Math.PI / 2 });
          }
        }
      }
    }
  }

  // 3. Multi-Level Elevated Flyover Highway along z=-120 (x=-210..90, ramps smoothly to y=9.8m!)
  const flyStartX = -210;
  const flyEndX = 90;
  const flyMidStart = -150;
  const flyMidEnd = 30;
  const flyHeight = 9.8;
  const flyWidth = 11;
  const flySegs = 24;

  const flyoverHeightAt = (x: number): number => {
    if (x < flyStartX || x > flyEndX) return 0;
    if (x < flyMidStart) {
      return ((x - flyStartX) / (flyMidStart - flyStartX)) * flyHeight;
    }
    if (x > flyMidEnd) {
      return ((flyEndX - x) / (flyEndX - flyMidEnd)) * flyHeight;
    }
    return flyHeight;
  };

  for (let i = 0; i < flySegs; i++) {
    const x0 = flyStartX + (i / flySegs) * (flyEndX - flyStartX);
    const x1 = flyStartX + ((i + 1) / flySegs) * (flyEndX - flyStartX);
    const y0 = flyoverHeightAt(x0) + 0.1;
    const y1 = flyoverHeightAt(x1) + 0.1;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(len + 0.35, 0.72, flyWidth),
      highwayMat
    );
    deck.position.set((x0 + x1) / 2, (y0 + y1) / 2 - 0.36, -120);
    deck.rotation.z = ang;
    deck.castShadow = !isSoftwareGl;
    deck.receiveShadow = true;
    group.add(deck);

    // Side concrete barrier rails
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.3, 0.85, 0.45), archWhiteMat);
      rail.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.42, -120 + s * (flyWidth / 2 - 0.22));
      rail.rotation.z = ang;
      group.add(rail);
    }
  }
  // Support concrete piers (spaced clear of ground boulevard traffic)
  for (const px of [-150, -90, -30, 30]) {
    const ph = flyoverHeightAt(px) - 0.4;
    if (ph < 2) continue;
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, ph, 10), concreteMat);
    pier.position.set(px, ph / 2, -120);
    pier.castShadow = !isSoftwareGl;
    pier.receiveShadow = true;
    group.add(pier);
  }

  // 4. Azure Bay Lake & Grand Arch Bridge
  const bayMinX = 132;
  const bayMaxX = 228;
  const bayMinZ = -108;
  const bayMaxZ = 108;
  const bayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(bayMaxX - bayMinX, bayMaxZ - bayMinZ),
    waterMaterial
  );
  bayMesh.rotation.x = -Math.PI / 2;
  bayMesh.position.set((bayMinX + bayMaxX) / 2, 0.09, (bayMinZ + bayMaxZ) / 2);
  group.add(bayMesh);
  waterRects.push({ minX: bayMinX, maxX: bayMaxX, minZ: bayMinZ, maxZ: bayMaxZ, y: 0.09 });

  const wallH = 1.1;
  for (const [wx, wz, ww, wd] of [
    [(bayMinX + bayMaxX) / 2, bayMinZ - 1.5, bayMaxX - bayMinX + 6, 3],
    [(bayMinX + bayMaxX) / 2, bayMaxZ + 1.5, bayMaxX - bayMinX + 6, 3],
    [bayMinX - 1.5, 0, 3, bayMaxZ - bayMinZ],
    [bayMaxX + 1.5, 0, 3, bayMaxZ - bayMinZ],
  ]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, wallH, wd), concreteMat);
    wall.position.set(wx, wallH / 2 - 0.1, wz);
    wall.receiveShadow = true;
    group.add(wall);
  }

  const bridgeGroup = new THREE.Group();
  const bridgeSegs = 14;
  const bStartX = 128;
  const bEndX = 232;
  const bLen = bEndX - bStartX;
  for (let i = 0; i < bridgeSegs; i++) {
    const t0 = i / bridgeSegs;
    const t1 = (i + 1) / bridgeSegs;
    const x0 = bStartX + t0 * bLen;
    const x1 = bStartX + t1 * bLen;
    const y0 = Math.sin(t0 * Math.PI) * 4.4 + 0.06;
    const y1 = Math.sin(t1 * Math.PI) * 4.4 + 0.06;
    const ym = (y0 + y1) / 2;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const segLength = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(segLength + 0.25, 0.9, ROAD_WIDTH + 2),
      highwayMat
    );
    deck.position.set((x0 + x1) / 2, ym - 0.45, 0);
    deck.rotation.z = angle;
    deck.receiveShadow = true;
    deck.castShadow = !isSoftwareGl;
    bridgeGroup.add(deck);

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(segLength + 0.25, 1.0, 0.65),
        archWhiteMat
      );
      rail.position.set((x0 + x1) / 2, ym + 0.5, side * (ROAD_WIDTH / 2 + 0.7));
      rail.rotation.z = angle;
      bridgeGroup.add(rail);
    }
  }
  for (const side of [-1, 1]) {
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      curvePts.push(
        new THREE.Vector3(
          bStartX + t * bLen,
          Math.sin(t * Math.PI) * 24 + 0.4,
          side * (ROAD_WIDTH / 2 + 0.65)
        )
      );
    }
    const archCurve = new THREE.CatmullRomCurve3(curvePts);
    const archMesh = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 28, 0.85, 8, false), archWhiteMat);
    archMesh.castShadow = !isSoftwareGl;
    bridgeGroup.add(archMesh);

    for (let i = 2; i <= 18; i += 2) {
      const pt = archCurve.getPoint(i / 20);
      const t = i / 20;
      const deckY = Math.sin(t * Math.PI) * 4.4 + 0.1;
      const h = pt.y - deckY;
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, h, 6), darkSteelMat);
      cable.position.set(pt.x, deckY + h / 2, pt.z);
      bridgeGroup.add(cable);
    }
  }
  for (const t of [0.3, 0.5, 0.7]) {
    const bx = bStartX + t * bLen;
    const by = Math.sin(t * Math.PI) * 24 + 0.4;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, ROAD_WIDTH + 1.4), crownAccentMat);
    strut.position.set(bx, by, 0);
    bridgeGroup.add(strut);
  }
  group.add(bridgeGroup);

  // 5. Northgate City Tunnel
  const tunnelMinZ = -346;
  const tunnelMaxZ = -254;
  const tunnelLen = tunnelMaxZ - tunnelMinZ;
  const tunnelH = 9.5;
  const tunnelWallW = 2.6;
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(tunnelWallW, tunnelH, tunnelLen),
      concreteMat
    );
    wall.position.set(side * (ROAD_WIDTH / 2 + tunnelWallW / 2), tunnelH / 2, (tunnelMinZ + tunnelMaxZ) / 2);
    wall.castShadow = !isSoftwareGl;
    wall.receiveShadow = true;
    group.add(wall);
    colliders.push({
      minX: side * (ROAD_WIDTH / 2 + tunnelWallW / 2) - tunnelWallW / 2,
      maxX: side * (ROAD_WIDTH / 2 + tunnelWallW / 2) + tunnelWallW / 2,
      minY: 0,
      maxY: tunnelH + 3,
      minZ: tunnelMinZ,
      maxZ: tunnelMaxZ,
      kind: 'tunnelWall',
    });
  }
  const tunnelRoof = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_WIDTH + tunnelWallW * 2, 2.2, tunnelLen),
    concreteMat
  );
  tunnelRoof.position.set(0, tunnelH + 1.1, (tunnelMinZ + tunnelMaxZ) / 2);
  tunnelRoof.receiveShadow = true;
  tunnelRoof.castShadow = !isSoftwareGl;
  group.add(tunnelRoof);
  for (let lz = tunnelMinZ + 10; lz <= tunnelMaxZ - 10; lz += 16) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH * 0.52, 0.25, 2.8), lampGlowMat);
    strip.position.set(0, tunnelH - 0.12, lz);
    group.add(strip);
  }
  for (const pz of [tunnelMinZ, tunnelMaxZ]) {
    const portal = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + tunnelWallW * 2 + 1, 0.85, 1.2),
      crownAccentMat
    );
    portal.position.set(0, tunnelH + 1.8, pz);
    group.add(portal);
  }
  tunnelVolumes.push({
    minX: -ROAD_WIDTH / 2,
    maxX: ROAD_WIDTH / 2,
    minZ: tunnelMinZ,
    maxZ: tunnelMaxZ,
    ceilingY: tunnelH,
  });

  // Helper: Build a detailed realistic Fuel Station inside a full city block!
  const priceBoardMats: THREE.Material[] = [];
  const buildFuelStation = (
    id: string,
    name: string,
    cx: number,
    cz: number,
    pricePerL: number
  ) => {
    const stGroup = new THREE.Group();
    stGroup.position.set(cx, 0, cz);
    group.add(stGroup);

    // Wide flat refueling bay concrete pad (flush for smooth driving right in!)
    const bayPad = new THREE.Mesh(new THREE.PlaneGeometry(42, 34), stationBayMat);
    bayPad.rotation.x = -Math.PI / 2;
    bayPad.position.set(0, 0.24, 12);
    bayPad.receiveShadow = true;
    stGroup.add(bayPad);

    // Subtle glowing ground perimeter ring indicating refueling zone
    const zoneRing = new THREE.Mesh(
      new THREE.RingGeometry(16, 16.6, 36),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    zoneRing.rotation.x = -Math.PI / 2;
    zoneRing.position.set(0, 0.26, 12);
    stGroup.add(zoneRing);

    // Placeholder boxy structure group — hidden automatically when real 3D Warehouse GLB finishes loading!
    const placeholder = new THREE.Group();
    placeholder.name = `placeholder_${id}`;
    stGroup.add(placeholder);

    // Authentic Indian Oil style orange-and-royal-blue cantilevered canopy (fallback before GLB loads)
    const canopyH = 6.8;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(36, 1.35, 22), fuelOrangeMat);
    canopy.position.set(0, canopyH, 10);
    canopy.castShadow = !isSoftwareGl;
    canopy.receiveShadow = true;
    placeholder.add(canopy);

    // Royal blue upper trim band crowning the orange fascia
    const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(36.3, 0.38, 22.3), fuelBlueMat);
    canopyTrim.position.set(0, canopyH + 0.72, 10);
    placeholder.add(canopyTrim);

    // Bright white corrugated soffit underside
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(35.2, 0.14, 21.2), archWhiteMat);
    soffit.position.set(0, canopyH - 0.68, 10);
    placeholder.add(soffit);

    // Bilingual Indian fuel station fascia signboard on front & back
    const signGeo = new THREE.PlaneGeometry(24, 2.2);
    const frontSign = new THREE.Mesh(signGeo, stationSignMat);
    frontSign.position.set(0, canopyH + 0.08, 21.12);
    const backSign = new THREE.Mesh(signGeo, stationSignMat);
    backSign.rotation.y = Math.PI;
    backSign.position.set(0, canopyH + 0.08, -1.12);
    placeholder.add(frontSign, backSign);

    // Bright LED underside soffit lights
    for (const lx of [-10, 0, 10]) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.16, 8), lampGlowMat);
      led.position.set(lx, canopyH - 0.76, 10);
      placeholder.add(led);
    }

    // 4 Canopy support columns (orange lower base + white upper column)
    for (const px of [-14, 14]) {
      for (const pz of [2, 18]) {
        const lowerCol = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.7, 0.95), fuelOrangeMat);
        lowerCol.position.set(px, 1.55, pz);
        lowerCol.castShadow = !isSoftwareGl;
        const upperCol = new THREE.Mesh(new THREE.BoxGeometry(0.86, canopyH - 3.3, 0.86), archWhiteMat);
        upperCol.position.set(px, 2.9 + (canopyH - 3.3) / 2, pz);
        upperCol.castShadow = !isSoftwareGl;
        placeholder.add(lowerCol, upperCol);
      }
    }

    // 3 Detailed Fuel Pump Islands with orange dispensers & yellow-black safety kerbs
    for (const ix of [-8, 0, 8]) {
      const island = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 7.8), concreteMat);
      island.position.set(ix, 0.35, 10);
      placeholder.add(island);

      // Alternating yellow-black hazard kerb strips
      for (let ks = 0; ks < 6; ks++) {
        const kerb = new THREE.Mesh(
          new THREE.BoxGeometry(2.18, 0.24, 1.2),
          ks % 2 === 0 ? yellowBollardMat : fuelBlackMat
        );
        kerb.position.set(ix, 0.34, 6.8 + ks * 1.28);
        placeholder.add(kerb);
      }

      // Orange dispenser body with crisp white meter panel
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, 0.76), fuelOrangeMat);
      pump.position.set(ix, 1.55, 10);
      pump.castShadow = !isSoftwareGl;
      placeholder.add(pump);

      const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.68), pumpDisplayMat);
      disp.position.set(ix, 1.98, 10.4);
      const dispB = disp.clone();
      dispB.rotation.y = Math.PI;
      dispB.position.z = 9.6;
      placeholder.add(disp, dispB);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.32, 0.84), fuelBlueMat);
      cap.position.set(ix, 2.88, 10);
      placeholder.add(cap);

      // Protective yellow-and-black corner bollards at island ends
      for (const bz of [6.6, 13.4]) {
        const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.05, 8), yellowBollardMat);
        bol.position.set(ix, 0.78, bz);
        placeholder.add(bol);
      }

      // Slim collider strictly for center pump cabinet so player can pull right alongside
      colliders.push({
        minX: cx + ix - 0.85,
        maxX: cx + ix + 0.85,
        minY: 0,
        maxY: 3.2,
        minZ: cz + 10 - 0.65,
        maxZ: cz + 10 + 0.65,
        kind: 'pillar',
      });
    }

    // Cream-plaster Convenience Store / Station Office with Terracotta-Tiled Sloped Roof!
    const storeW = 30;
    const storeD = 14;
    const storeH = 5.4;
    const storeZ = -18;
    const store = new THREE.Mesh(new THREE.BoxGeometry(storeW, storeH, storeD), fuelOfficeWallMat);
    store.position.set(0, storeH / 2 + 0.2, storeZ);
    store.castShadow = !isSoftwareGl;
    store.receiveShadow = true;
    placeholder.add(store);

    const glassFront = new THREE.Mesh(
      new THREE.PlaneGeometry(storeW - 6, storeH - 2.1),
      warmStoreGlowMat
    );
    glassFront.position.set(0, storeH / 2 - 0.2, storeZ + storeD / 2 + 0.08);
    placeholder.add(glassFront);

    // Orange awning stripe above office windows
    const officeBand = new THREE.Mesh(new THREE.BoxGeometry(storeW + 0.8, 0.55, storeD + 0.8), fuelOrangeMat);
    officeBand.position.set(0, storeH - 0.2, storeZ);
    placeholder.add(officeBand);

    // Sloped terracotta-tiled roof matching Indian Oil station reference photo
    for (const s of [-1, 1]) {
      const roofSlope = new THREE.Mesh(new THREE.BoxGeometry(storeW + 2.2, 0.28, 9.2), fuelTileRoofMat);
      roofSlope.position.set(0, storeH + 1.55, storeZ + s * 3.8);
      roofSlope.rotation.x = s * 0.38;
      roofSlope.castShadow = !isSoftwareGl;
      placeholder.add(roofSlope);
    }

    colliders.push({
      minX: cx - storeW / 2,
      maxX: cx + storeW / 2,
      minY: 0,
      maxY: storeH + 2.5,
      minZ: cz + storeZ - storeD / 2,
      maxZ: cz + storeZ + storeD / 2,
      kind: 'building',
    });

    // Tall Illuminated Price Totem Sign at roadside corner (shifted clear of Midtown bazaar shophouses)
    const totemX = id === 'midtown_fuel' ? -18.5 : -28;
    const totemPole = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10.5, 0.9), darkSteelMat);
    totemPole.position.set(totemX, 5.25, 28);
    stGroup.add(totemPole);

    const priceTex = textures.createPriceBoardTexture(pricePerL, name);
    const pMat = new THREE.MeshBasicMaterial({ map: priceTex });
    priceBoardMats.push(pMat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(4.6, 6.8, 0.6), [
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      darkSteelMat,
      pMat,
      pMat,
    ]);
    board.position.set(totemX, 8.2, 28);
    stGroup.add(board);

    fuelStationMounts.push({
      id,
      name,
      group: stGroup,
      placeholder,
      x: cx,
      z: cz,
      pricePerL,
    });

    fuelStations.push({
      id,
      name,
      x: cx,
      y: 0.24,
      z: cz + 12,
      radius: 24,
      pricePerL,
    });
  };

  // 6. Populate City Blocks
  const treePositions: { x: number; z: number; scale: number; tint: number }[] = [];
  const beaconPositions: { x: number; y: number; z: number }[] = [];

  // Shared lightweight rooftop geometries for instanced/reused architectural polish
  const waterTankGeo = new THREE.CylinderGeometry(1.05, 1.05, 2.0, 10);
  const hvacGeo = new THREE.BoxGeometry(2.4, 1.35, 1.8);
  const dishGeo = new THREE.CylinderGeometry(0.95, 0.22, 0.42, 10);

  const addBuilding = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    styleIdx: number,
    addPenthouse = true,
    hasRoofPad = false,
    padName = '',
    padId = ''
  ) => {
    const mat = buildingMaterials[styleIdx % buildingMaterials.length];
    const trimMat = styleIdx % 3 === 2 || styleIdx % 7 === 5 ? trimWarmStoneMat : trimSlateMat;
    const isModernTower = styleIdx % 7 === 0 || styleIdx % 7 === 1 || styleIdx % 7 === 3;
    const isTall = h >= 58;
    const hasSetback = isTall && !hasRoofPad && addPenthouse && w >= 28 && d >= 28;
    const lowerH = hasSetback ? h * 0.64 : h;
    const upperH = hasSetback ? h - lowerH : 0;

    // 1. Ground-floor architectural podium / plinth with entrance canopy & illuminated lobby
    const podiumH = Math.min(5.2, Math.max(3.6, h * 0.12));
    const podiumW = Math.min(w + 1.0, w * 1.03);
    const podiumD = Math.min(d + 1.0, d * 1.03);
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(podiumW, podiumH, podiumD),
      trimMat
    );
    podium.position.set(cx, podiumH / 2, cz);
    podium.castShadow = !isSoftwareGl;
    podium.receiveShadow = true;
    group.add(podium);

    // Recessed warm illuminated lobby glass band wrapping ground level
    if (!hasRoofPad && h > 16) {
      const lobby = new THREE.Mesh(
        new THREE.BoxGeometry(podiumW + 0.12, podiumH * 0.56, podiumD + 0.12),
        lobbyGlassMat
      );
      lobby.position.set(cx, podiumH * 0.44, cz);
      fineDetailGroup.add(lobby);

      // Front entrance canopy awning
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(12, w * 0.48), 0.36, 2.2),
        darkSteelMat
      );
      awning.position.set(cx, podiumH * 0.88, cz + d / 2 + 1.0);
      fineDetailGroup.add(awning);
    }

    // 2. Primary lower/main facade shaft (proper world-scaled UVs)
    const bGeo = new THREE.BoxGeometry(w, lowerH, d);
    const uvAttr = bGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      const face = Math.floor(i / 4);
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      if (face === 2 || face === 3) {
        uvAttr.setXY(i, u * 0.2, v * 0.2);
      } else {
        const horiz = face === 0 || face === 1 ? d : w;
        uvAttr.setXY(i, u * Math.max(1, Math.round(horiz / 22)), v * Math.max(1, Math.round(lowerH / 26)));
      }
    }
    const mesh = new THREE.Mesh(bGeo, mat);
    mesh.position.set(cx, lowerH / 2, cz);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    group.add(mesh);

    // 3. Corner pilasters & projecting architectural cornice/balcony bands
    if (!hasRoofPad || h > 24) {
      const pilSize = 1.15;
      const pilGeo = new THREE.BoxGeometry(pilSize, lowerH, pilSize);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pil = new THREE.Mesh(pilGeo, trimMat);
          pil.position.set(cx + sx * (w / 2 - 0.12), lowerH / 2, cz + sz * (d / 2 - 0.12));
          fineDetailGroup.add(pil);
        }
      }

      // Horizontal balcony / mechanical louver ledges every ~14m
      const bandStep = isModernTower ? 18 : 11;
      for (let by = podiumH + bandStep; by < lowerH - 3; by += bandStep) {
        const ledge = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.95, isModernTower ? 0.52 : 0.72, d + 0.95),
          trimMat
        );
        ledge.position.set(cx, by, cz);
        fineDetailGroup.add(ledge);
      }
    }

    // 4. Stepped upper setback tier on tall skyscrapers (breaks rectangular silhouette!)
    let topW = w;
    let topD = d;
    if (hasSetback && upperH > 10) {
      topW = w * 0.76;
      topD = d * 0.76;
      const deckCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.75, d + 0.9), trimMat);
      deckCap.position.set(cx, lowerH + 0.36, cz);
      group.add(deckCap);

      const uGeo = new THREE.BoxGeometry(topW, upperH, topD);
      const uUv = uGeo.attributes.uv;
      for (let i = 0; i < uUv.count; i++) {
        const face = Math.floor(i / 4);
        const u = uUv.getX(i);
        const v = uUv.getY(i);
        if (face === 2 || face === 3) {
          uUv.setXY(i, u * 0.2, v * 0.2);
        } else {
          const horiz = face === 0 || face === 1 ? topD : topW;
          uUv.setXY(i, u * Math.max(1, Math.round(horiz / 20)), v * Math.max(1, Math.round(upperH / 24)));
        }
      }
      const upperMesh = new THREE.Mesh(uGeo, mat);
      upperMesh.position.set(cx, lowerH + upperH / 2, cz);
      upperMesh.castShadow = !isSoftwareGl;
      upperMesh.receiveShadow = true;
      group.add(upperMesh);

      // Vertical architectural fins along upper tier
      if (isModernTower) {
        const finH = upperH * 0.96;
        for (const fOff of [-topW * 0.28, 0, topW * 0.28]) {
          const finF = new THREE.Mesh(new THREE.BoxGeometry(0.45, finH, topD + 0.65), trimMat);
          finF.position.set(cx + fOff, lowerH + upperH / 2, cz);
          fineDetailGroup.add(finF);
        }
      }
    }

    // 5. Roof slab + parapet coping rim (gives crisp skyline silhouette against fog)
    const cap = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.85, 0.85, topD + 0.85), darkSteelMat);
    cap.position.set(cx, h + 0.42, cz);
    group.add(cap);

    const parapetH = hasRoofPad ? 0.55 : 1.15;
    const pThick = 0.62;
    const pN = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.7, parapetH, pThick), trimMat);
    pN.position.set(cx, h + 0.82 + parapetH / 2, cz - topD / 2);
    const pS = pN.clone();
    pS.position.z = cz + topD / 2;
    const pE = new THREE.Mesh(new THREE.BoxGeometry(pThick, parapetH, topD + 0.7), trimMat);
    pE.position.set(cx + topW / 2, h + 0.82 + parapetH / 2, cz);
    const pW = pE.clone();
    pW.position.x = cx - topW / 2;
    fineDetailGroup.add(pN, pS, pE, pW);

    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: 0,
      maxY: h + 0.8,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      kind: 'building',
    });

    if (hasRoofPad) {
      const padMesh = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.5, 24), helipadMat);
      padMesh.position.set(cx, h + 1.0, cz);
      padMesh.receiveShadow = true;
      group.add(padMesh);
      landingPads.push({ id: padId, name: padName, x: cx, y: h + 1.25, z: cz, radius: 11.5 });
      beaconPositions.push({ x: cx + topW / 2 - 1, y: h + 2.2, z: cz + topD / 2 - 1 });
      return;
    }

    // 6. Authentic rooftop life: mechanical penthouses, HVAC chillers, blue Sintex tanks & antennas
    if (addPenthouse && h > 16) {
      const phW = topW * 0.42;
      const phD = topD * 0.42;
      const phH = h > 34 ? 3.8 + rand() * 4.2 : 2.6 + rand() * 1.4;
      const ph = new THREE.Mesh(new THREE.BoxGeometry(phW, phH, phD), trimMat);
      ph.position.set(cx - topW * 0.1, h + 0.85 + phH / 2, cz - topD * 0.08);
      ph.castShadow = !isSoftwareGl;
      group.add(ph);

      // Rooftop HVAC chiller units beside penthouse
      const hvac1 = new THREE.Mesh(hvacGeo, hvacMat);
      hvac1.position.set(cx + topW * 0.25, h + 1.5, cz + topD * 0.22);
      const hvac2 = new THREE.Mesh(hvacGeo, hvacMat);
      hvac2.position.set(cx + topW * 0.25, h + 1.5, cz + topD * 0.02);
      hvac2.scale.set(0.85, 0.8, 0.85);
      fineDetailGroup.add(hvac1, hvac2);

      // Signature Indian rooftop blue Sintex water tanks on mid-rise residential/commercial blocks!
      if (h < 52) {
        for (let ti = 0; ti < 2; ti++) {
          const tank = new THREE.Mesh(waterTankGeo, sintexBlueMat);
          tank.position.set(
            cx - topW * 0.26 + ti * 2.5,
            h + 1.85,
            cz + topD * 0.26
          );
          fineDetailGroup.add(tank);
        }
        const dish = new THREE.Mesh(dishGeo, hvacMat);
        dish.position.set(cx + topW * 0.3, h + 1.45, cz - topD * 0.26);
        dish.rotation.x = 0.72;
        dish.rotation.z = 0.35;
        fineDetailGroup.add(dish);
      }

      if (h > 64) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(topW + 1.05, 0.9, topD + 1.05),
          crownAccentMat
        );
        ring.position.set(cx, h - 1.15, cz);
        group.add(ring);

        const antH = 12 + rand() * 16;
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, antH, 8), darkSteelMat);
        ant.position.set(cx - topW * 0.1, h + 0.85 + phH + antH / 2, cz - topD * 0.08);
        group.add(ant);
        beaconPositions.push({ x: cx - topW * 0.1, y: h + 0.85 + phH + antH + 0.5, z: cz - topD * 0.08 });
      }
    }
  };

  for (let bx = 0; bx < 6; bx++) {
    for (let bz = 0; bz < 6; bz++) {
      const cx = -300 + bx * 120;
      const cz = -300 + bz * 120;

      // Azure Bay Lake occupies (4,2) & (4,3)
      if (bx === 4 && (bz === 2 || bz === 3)) continue;

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(BLOCK_SIZE, 0.35, BLOCK_SIZE),
        sidewalkMat
      );
      slab.position.set(cx, 0.04, cz);
      slab.receiveShadow = true;
      group.add(slab);

      // 4 Realistic Fuel Stations (Tamil Nadu INR prices ₹102–₹108/L)!
      if (bx === 3 && bz === 3) {
        buildFuelStation('midtown_fuel', 'Midtown Energy', cx, cz, 102.63);
        continue;
      }
      if (bx === 2 && bz === 4) {
        buildFuelStation('park_fuel', 'Emerald Energy', cx, cz, 103.85);
        continue;
      }
      if (bx === 1 && bz === 1) {
        buildFuelStation('north_fuel', 'Northgate Fuel', cx, cz, 106.4);
        continue;
      }
      if (bx === 5 && bz === 3) {
        buildFuelStation('harbor_fuel', 'Harbor Bay Fuel', cx, cz, 107.9);
        continue;
      }

      // Reserved Indian Business, Government, Construction & Film Set blocks (built by indiaWorld!)
      const isIndiaBlock =
        (bx === 3 && bz === 4) || // Spice Darbar Restaurant
        (bx === 3 && bz === 5) || // Madras Oven Bakery
        (bx === 1 && bz === 4) || // Marina Grand Hotel
        (bx === 0 && bz === 2) || // Chennai Central Mall
        (bx === 2 && bz === 5) || // State Horizon Bank
        (bx === 0 && bz === 3) || // Apollo Care Hospital
        (bx === 4 && bz === 1) || // Kaveri Tech Park
        (bx === 5 && bz === 2) || // TN Secretariat (Gov District)
        (bx === 3 && bz === 1) || // Active Construction Site
        (bx === 0 && bz === 4) || // Kollywood Film Production Set
        (bx === 4 && bz === 5) || // Palavara Santhai Market
        (bx === 5 && bz === 4) || // Ponmalai Wholesale Market
        (bx === 5 && bz === 5) || // Coastal Fish Market
        (bx === 0 && bz === 0) || // MGM College Campus
        (bx === 2 && bz === 0) || // Old Preventorium
        (bx === 4 && bz === 0) || // Reid Hospital (Heritage Wing)
        (bx === 5 && bz === 0) || // Skyview Commercial Tower
        (bx === 0 && bz === 5) || // Kaveri Residency & Arcade
        (bx === 1 && bz === 5);   // Children's Indoor Playground
      if (isIndiaBlock) {
        continue;
      }

      // Emerald Central Park at (1,2) & (1,3)
      if (bx === 1 && (bz === 2 || bz === 3)) {
        const lawn = new THREE.Mesh(
          new THREE.PlaneGeometry(BLOCK_SIZE - 8, BLOCK_SIZE - 8),
          grassMat
        );
        lawn.rotation.x = -Math.PI / 2;
        lawn.position.set(cx, 0.24, cz);
        lawn.receiveShadow = true;
        group.add(lawn);

        const path1 = new THREE.Mesh(new THREE.PlaneGeometry(6, BLOCK_SIZE - 8), sidewalkMat);
        path1.rotation.x = -Math.PI / 2;
        path1.position.set(cx, 0.26, cz);
        const path2 = new THREE.Mesh(new THREE.PlaneGeometry(BLOCK_SIZE - 8, 6), sidewalkMat);
        path2.rotation.x = -Math.PI / 2;
        path2.position.set(cx, 0.26, cz);
        group.add(path1, path2);

        const pond = new THREE.Mesh(new THREE.CircleGeometry(14, 28), waterMaterial);
        pond.rotation.x = -Math.PI / 2;
        pond.position.set(cx, 0.29, cz);
        group.add(pond);

        const rim = new THREE.Mesh(new THREE.TorusGeometry(14, 0.65, 8, 28), concreteMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(cx, 0.35, cz);
        group.add(rim);

        // Park benches facing pond
        for (const [bxOff, bzOff, rot] of [
          [0, 17, 0],
          [0, -17, Math.PI],
          [17, 0, Math.PI / 2],
          [-17, 0, -Math.PI / 2],
        ]) {
          const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 0.9), darkSteelMat);
          bench.position.set(cx + bxOff, 0.5, cz + bzOff);
          bench.rotation.y = rot;
          group.add(bench);
        }

        for (let t = 0; t < 18; t++) {
          const tx = cx + (rand() - 0.5) * 78;
          const tz = cz + (rand() - 0.5) * 78;
          if (Math.hypot(tx - cx, tz - cz) < 20) continue;
          treePositions.push({
            x: tx,
            z: tz,
            scale: 0.8 + rand() * 0.58,
            tint: 0.85 + rand() * 0.3,
          });
        }
        continue;
      }

      // SKYLINE CENTRAL SPIRE at (-60, -60)
      if (bx === 2 && bz === 2) {
        addBuilding(cx, cz, 52, 52, 34, 3, false);
        addBuilding(cx, cz, 38, 38, 86, 3, false);
        addBuilding(cx, cz, 26, 26, 136, 0, false);
        addBuilding(cx, cz, 16, 16, 174, 3, false);
        const crown = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.9, 10, 28), crownAccentMat);
        crown.rotation.x = Math.PI / 2;
        crown.position.set(cx, 175.5, cz);
        group.add(crown);
        const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.4, 38, 10), archWhiteMat);
        needle.position.set(cx, 175 + 19, cz);
        group.add(needle);
        beaconPositions.push({ x: cx, y: 214, z: cz });
        for (const sx of [-36, 36]) {
          for (const sz of [-36, 36]) {
            treePositions.push({ x: cx + sx, z: cz + sz, scale: 1.0, tint: 1.0 });
          }
        }
        continue;
      }

      // Bayview Waterfront Vertiport Pad at (180, 180)
      if (bx === 4 && bz === 4) {
        const padMesh = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.35, 32), helipadMat);
        padMesh.position.set(cx, 0.36, cz);
        padMesh.receiveShadow = true;
        group.add(padMesh);
        landingPads.push({
          id: 'bayview_ground',
          name: 'Bayview Vertiport',
          x: cx,
          y: 0.54,
          z: cz,
          radius: 16.5,
        });
        addBuilding(cx + 24, cz + 24, 24, 20, 10, 1, false);
        continue;
      }

      // Rooftop Vertiports
      if (bx === 2 && bz === 3) {
        addBuilding(cx, cz, 44, 44, 34, 1, false, true, 'Skyhub Roof Pad', 'skyhub_roof');
        continue;
      }
      if (bx === 3 && bz === 2) {
        addBuilding(cx, cz, 40, 40, 44, 0, false, true, 'Horizon Deck Pad', 'horizon_roof');
        continue;
      }
      if (bx === 2 && bz === 1) {
        addBuilding(cx, cz, 40, 40, 56, 2, false, true, 'North Spire Pad', 'north_roof');
        continue;
      }

      const distFromCore = Math.hypot(cx, cz);
      const isDowntown = distFromCore < 220;
      const isMidtown = distFromCore < 320;

      const subLayout = isDowntown ? (rand() > 0.45 ? 2 : 3) : 4;
      if (subLayout === 2) {
        const w = 38 + rand() * 8;
        const d = 66 + rand() * 14;
        const h1 = 68 + rand() * 76;
        const h2 = 52 + rand() * 68;
        addBuilding(cx - 22, cz, w * 0.88, d, h1, Math.floor(rand() * 4));
        addBuilding(cx + 22, cz, w * 0.88, d * 0.88, h2, Math.floor(rand() * 4));
      } else if (subLayout === 3) {
        const w1 = 38 + rand() * 8;
        const h1 = 64 + rand() * 84;
        addBuilding(cx - 20, cz - 14, w1, 50, h1, Math.floor(rand() * 4));
        addBuilding(cx + 22, cz - 20, 32, 32, 46 + rand() * 42, Math.floor(rand() * 4));
        addBuilding(cx + 20, cz + 22, 34, 34, 34 + rand() * 38, Math.floor(rand() * 4));
      } else {
        for (const sx of [-22, 22]) {
          for (const sz of [-22, 22]) {
            const w = 30 + rand() * 6;
            const d = 30 + rand() * 6;
            const h = isMidtown ? 26 + rand() * 44 : 15 + rand() * 26;
            const style = isMidtown
              ? Math.floor(rand() * buildingMaterials.length)
              : rand() > 0.45
              ? 5
              : rand() > 0.5
              ? 4
              : 6;
            addBuilding(cx + sx, cz + sz, w, d, h, style);
          }
        }
      }

      for (const sx of [-42, 42]) {
        if (rand() > 0.45) {
          treePositions.push({ x: cx + sx, z: cz + (rand() > 0.5 ? 42 : -42), scale: 0.72, tint: 0.95 });
        }
      }
    }
  }

  // 7. Instanced Sculpted Multi-Tier Foliage Trees (flared trunk + branches + 3-shade layered canopy + contact shadow)
  const treeMaterials: THREE.Material[] = [];
  const treeContactShadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  treeMaterials.push(treeContactShadowMat);

  if (treePositions.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.56, 4.2, 7);
    trunkGeo.translate(0, 2.1, 0);
    const branchGeoL = new THREE.CylinderGeometry(0.08, 0.17, 2.35, 6);
    branchGeoL.rotateZ(0.64);
    branchGeoL.translate(-0.82, 3.8, 0.15);
    const branchGeoR = new THREE.CylinderGeometry(0.08, 0.16, 2.15, 6);
    branchGeoR.rotateZ(-0.58);
    branchGeoR.rotateY(0.5);
    branchGeoR.translate(0.72, 3.95, -0.22);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.96 });
    treeMaterials.push(trunkMat);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const branchLInst = new THREE.InstancedMesh(branchGeoL, trunkMat, treePositions.length);
    const branchRInst = new THREE.InstancedMesh(branchGeoR, trunkMat, treePositions.length);
    trunkInst.castShadow = !isSoftwareGl;

    // Multi-layered low-poly organic foliage tiers (flattened oct-cones & layered leaf plates, not blobs)
    const tierBaseGeo = new THREE.CylinderGeometry(0.85, 2.85, 1.55, 7);
    tierBaseGeo.scale(1.12, 1.0, 1.04);
    tierBaseGeo.translate(-0.3, 4.35, 0.14);

    const tierMidGeo = new THREE.CylinderGeometry(0.65, 2.35, 1.45, 7);
    tierMidGeo.rotateY(0.42);
    tierMidGeo.rotateZ(-0.08);
    tierMidGeo.translate(0.58, 5.25, -0.32);

    const tierTopGeo = new THREE.ConeGeometry(1.85, 1.85, 7);
    tierTopGeo.rotateY(0.85);
    tierTopGeo.translate(0.05, 6.45, 0.08);

    const tierAccentGeo = new THREE.CylinderGeometry(0.55, 1.65, 1.15, 6);
    tierAccentGeo.rotateZ(0.14);
    tierAccentGeo.translate(-0.78, 5.45, -0.45);

    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true,
    });
    treeMaterials.push(canopyMat);
    const canopyInst1 = new THREE.InstancedMesh(tierBaseGeo, canopyMat, treePositions.length);
    const canopyInst2 = new THREE.InstancedMesh(tierMidGeo, canopyMat, treePositions.length);
    const canopyInst3 = new THREE.InstancedMesh(tierTopGeo, canopyMat, treePositions.length);
    const canopyInst4 = new THREE.InstancedMesh(tierAccentGeo, canopyMat, treePositions.length);
    canopyInst1.castShadow = !isSoftwareGl;
    canopyInst1.receiveShadow = true;

    const treeShadowGeo = new THREE.PlaneGeometry(6.8, 6.8);
    treeShadowGeo.rotateX(-Math.PI / 2);
    const treeShadowInst = new THREE.InstancedMesh(
      treeShadowGeo,
      treeContactShadowMat,
      treePositions.length
    );

    const dummy = new THREE.Object3D();
    const sDummy = new THREE.Object3D();
    const tColor = new THREE.Color();
    treePositions.forEach((t, i) => {
      const sVar = t.scale * (0.9 + ((i * 7) % 5) * 0.05);
      dummy.position.set(t.x, 0.22, t.z);
      dummy.scale.set(sVar, sVar * (0.92 + (i % 3) * 0.09), sVar);
      dummy.rotation.y = i * 1.17;
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      branchLInst.setMatrixAt(i, dummy.matrix);
      branchRInst.setMatrixAt(i, dummy.matrix);
      canopyInst1.setMatrixAt(i, dummy.matrix);
      canopyInst2.setMatrixAt(i, dummy.matrix);
      canopyInst3.setMatrixAt(i, dummy.matrix);
      canopyInst4.setMatrixAt(i, dummy.matrix);

      sDummy.position.set(t.x, 0.24, t.z);
      sDummy.rotation.set(0, 0, 0);
      sDummy.scale.setScalar(sVar);
      sDummy.updateMatrix();
      treeShadowInst.setMatrixAt(i, sDummy.matrix);

      // 3 distinct rich green foliage shades
      tColor.setRGB(0.11 * t.tint, 0.33 * t.tint, 0.14 * t.tint); // deep neem shade
      canopyInst1.setColorAt(i, tColor);
      tColor.setRGB(0.17 * t.tint, 0.44 * t.tint, 0.18 * t.tint); // mid leaf green
      canopyInst2.setColorAt(i, tColor);
      canopyInst4.setColorAt(i, tColor);
      tColor.setRGB(0.25 * t.tint, 0.54 * t.tint, 0.21 * t.tint); // sunlit crown green
      canopyInst3.setColorAt(i, tColor);
    });
    for (const inst of [
      trunkInst,
      branchLInst,
      branchRInst,
      canopyInst1,
      canopyInst2,
      canopyInst3,
      canopyInst4,
      treeShadowInst,
    ]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
    }
    if (canopyInst1.instanceColor) canopyInst1.instanceColor.needsUpdate = true;
    if (canopyInst2.instanceColor) canopyInst2.instanceColor.needsUpdate = true;
    if (canopyInst3.instanceColor) canopyInst3.instanceColor.needsUpdate = true;
    if (canopyInst4.instanceColor) canopyInst4.instanceColor.needsUpdate = true;
    group.add(
      trunkInst,
      branchLInst,
      branchRInst,
      canopyInst1,
      canopyInst2,
      canopyInst3,
      canopyInst4,
      treeShadowInst
    );
  }

  // 7b. Instanced Curved Coconut / Palm Trees (curved segmented trunk + 10 arched frond blades + contact shadow)
  const palmSpots: Array<{ x: number; z: number; scale: number; rot: number }> = [
    // Coastal & Beach palm avenue
    ...Array.from({ length: 14 }, (_, i) => ({ x: 405 + (i % 2) * 14, z: 210 + i * 16, scale: 0.95 + (i % 3) * 0.12, rot: i * 0.9 })),
    // Vayalur paddy-edge palms
    ...Array.from({ length: 14 }, (_, i) => ({ x: -392 + (i % 4) * 32, z: -342 + Math.floor(i / 4) * 34, scale: 0.9 + (i % 3) * 0.14, rot: i * 1.4 })),
    // Midtown boulevard accent palms
    { x: -18, z: -102, scale: 0.92, rot: 0.4 },
    { x: 18, z: -102, scale: 0.96, rot: 2.7 },
    { x: -18, z: 102, scale: 0.9, rot: 1.3 },
    { x: 18, z: 102, scale: 0.95, rot: 4.1 },
    { x: -18, z: 218, scale: 0.98, rot: 0.8 },
    { x: 18, z: 218, scale: 0.94, rot: 3.6 },
    { x: 378, z: -260, scale: 1.0, rot: 2.1 },
    { x: 410, z: -245, scale: 0.96, rot: 0.6 },
  ];
  if (palmSpots.length > 0) {
    const pCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.45, 2.8, 0.1),
      new THREE.Vector3(0.95, 5.6, 0.05),
      new THREE.Vector3(1.15, 8.2, 0),
    ]);
    const pTrunkGeo = new THREE.TubeGeometry(pCurve, 8, 0.24, 6, false);
    const pTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.94 });
    treeMaterials.push(pTrunkMat);
    const pTrunkInst = new THREE.InstancedMesh(pTrunkGeo, pTrunkMat, palmSpots.length);
    pTrunkInst.castShadow = !isSoftwareGl;

    const fCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(1.3, 0.62, 0),
      new THREE.Vector3(2.55, -0.32, 0),
      new THREE.Vector3(3.3, -1.35, 0),
    ]);
    const frondGeo = new THREE.TubeGeometry(fCurve, 5, 0.15, 4, false);
    frondGeo.scale(1, 0.28, 2.3);
    const frondMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    treeMaterials.push(frondMat);
    const frondsPerPalm = 10;
    const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmSpots.length * frondsPerPalm);

    const palmShadowGeo = new THREE.PlaneGeometry(5.8, 5.8);
    palmShadowGeo.rotateX(-Math.PI / 2);
    const palmShadowInst = new THREE.InstancedMesh(
      palmShadowGeo,
      treeContactShadowMat,
      palmSpots.length
    );

    const dummy = new THREE.Object3D();
    const sDummy = new THREE.Object3D();
    const fColor = new THREE.Color();
    palmSpots.forEach((p, i) => {
      dummy.position.set(p.x, 0.12, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      pTrunkInst.setMatrixAt(i, dummy.matrix);

      sDummy.position.set(p.x + Math.cos(p.rot) * 0.55, 0.23, p.z - Math.sin(p.rot) * 0.55);
      sDummy.rotation.set(0, 0, 0);
      sDummy.scale.setScalar(p.scale);
      sDummy.updateMatrix();
      palmShadowInst.setMatrixAt(i, sDummy.matrix);

      const topX = p.x + Math.cos(p.rot) * 1.15 * p.scale;
      const topZ = p.z - Math.sin(p.rot) * 1.15 * p.scale;
      const topY = 0.12 + 8.1 * p.scale;
      for (let f = 0; f < frondsPerPalm; f++) {
        const idx = i * frondsPerPalm + f;
        dummy.position.set(topX, topY, topZ);
        dummy.rotation.set(0.14 + (f % 3) * 0.18, p.rot + (f / frondsPerPalm) * Math.PI * 2, 0);
        dummy.scale.setScalar(p.scale * (0.86 + (f % 3) * 0.1));
        dummy.updateMatrix();
        frondInst.setMatrixAt(idx, dummy.matrix);
        fColor.setRGB(0.15 + (f % 3) * 0.05, 0.41 + (f % 3) * 0.07, 0.15);
        frondInst.setColorAt(idx, fColor);
      }
    });
    pTrunkInst.instanceMatrix.needsUpdate = true;
    frondInst.instanceMatrix.needsUpdate = true;
    palmShadowInst.instanceMatrix.needsUpdate = true;
    if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
    pTrunkInst.computeBoundingSphere();
    frondInst.computeBoundingSphere();
    palmShadowInst.computeBoundingSphere();
    group.add(pTrunkInst, frondInst, palmShadowInst);
  }

  // 8. Instanced Streetlamps + Warm Night Light Pools (with camera-occlusion fading)
  const lampPoolMat = new THREE.MeshBasicMaterial({
    color: 0xffc978,
    map: textures.glowDiscMap,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  let poleInst: THREE.InstancedMesh | null = null;
  let bulbInst: THREE.InstancedMesh | null = null;
  let lampPoolInst: THREE.InstancedMesh | null = null;
  const lampScaleVis = new Float32Array(streetLampPositions.length).fill(1);
  if (streetLampPositions.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.18, 7.2, 6);
    poleGeo.translate(0, 3.6, 0);
    poleInst = new THREE.InstancedMesh(poleGeo, darkSteelMat, streetLampPositions.length);

    const bulbGeo = new THREE.BoxGeometry(1.1, 0.18, 0.42);
    bulbGeo.translate(0.7, 7.2, 0);
    bulbInst = new THREE.InstancedMesh(bulbGeo, lampGlowMat, streetLampPositions.length);

    const poolGeo = new THREE.PlaneGeometry(11.5, 11.5);
    poolGeo.rotateX(-Math.PI / 2);
    lampPoolInst = new THREE.InstancedMesh(poolGeo, lampPoolMat, streetLampPositions.length);

    const dummy = new THREE.Object3D();
    streetLampPositions.forEach((lp, i) => {
      dummy.position.set(lp.x, 0.18, lp.z);
      dummy.rotation.set(0, lp.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst!.setMatrixAt(i, dummy.matrix);
      bulbInst!.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lp.x + Math.cos(lp.rotY) * 1.4, 0.11, lp.z - Math.sin(lp.rotY) * 1.4);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      lampPoolInst!.setMatrixAt(i, dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    lampPoolInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    lampPoolInst.computeBoundingSphere();
    group.add(poleInst, bulbInst, lampPoolInst);
  }

  // 9. Red Aviation Warning Beacons
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2a3a });
  if (beaconPositions.length > 0) {
    const bGeo = new THREE.SphereGeometry(0.85, 8, 8);
    const bInst = new THREE.InstancedMesh(bGeo, beaconMat, beaconPositions.length);
    const dummy = new THREE.Object3D();
    beaconPositions.forEach((bp, i) => {
      dummy.position.set(bp.x, bp.y, bp.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
    });
    bInst.instanceMatrix.needsUpdate = true;
    bInst.computeBoundingSphere();
    group.add(bInst);
  }

  // 10. Traffic Lights
  const signals: TrafficSignalMeshes[] = [];
  for (let xi = 1; xi <= 5; xi++) {
    for (let zi = 1; zi <= 5; zi++) {
      const ix = ROAD_COORDS[xi];
      const iz = ROAD_COORDS[zi];
      const sGroup = new THREE.Group();
      sGroup.position.set(ix, 0.1, iz);

      const nsRed = new THREE.MeshBasicMaterial({ color: 0x3a0e0e });
      const nsYellow = new THREE.MeshBasicMaterial({ color: 0x3d300c });
      const nsGreen = new THREE.MeshBasicMaterial({ color: 0x0e3a20 });
      const ewRed = new THREE.MeshBasicMaterial({ color: 0x3a0e0e });
      const ewYellow = new THREE.MeshBasicMaterial({ color: 0x3d300c });
      const ewGreen = new THREE.MeshBasicMaterial({ color: 0x0e3a20 });

      const addHead = (x: number, z: number, rotY: number, isNS: boolean) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 6), darkSteelMat);
        pole.position.set(x, 3.1, z);
        sGroup.add(pole);
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.45, 0.45), darkSteelMat);
        box.position.set(x, 5.4, z);
        box.rotation.y = rotY;
        sGroup.add(box);

        const rMat = isNS ? nsRed : ewRed;
        const yMat = isNS ? nsYellow : ewYellow;
        const gMat = isNS ? nsGreen : ewGreen;
        const lGeo = new THREE.SphereGeometry(0.16, 6, 6);
        const redM = new THREE.Mesh(lGeo, rMat);
        const yelM = new THREE.Mesh(lGeo, yMat);
        const grnM = new THREE.Mesh(lGeo, gMat);
        redM.position.set(0, 0.42, 0.2);
        yelM.position.set(0, 0, 0.2);
        grnM.position.set(0, -0.42, 0.2);
        box.add(redM, yelM, grnM);
      };

      addHead(-ROAD_WIDTH / 2 - 1.3, -ROAD_WIDTH / 2 - 1.3, 0, true);
      addHead(ROAD_WIDTH / 2 + 1.3, ROAD_WIDTH / 2 + 1.3, Math.PI, true);
      addHead(ROAD_WIDTH / 2 + 1.3, -ROAD_WIDTH / 2 - 1.3, -Math.PI / 2, false);
      addHead(-ROAD_WIDTH / 2 - 1.3, ROAD_WIDTH / 2 + 1.3, Math.PI / 2, false);

      group.add(sGroup);
      signals.push({ ix, iz, nsRed, nsYellow, nsGreen, ewRed, ewYellow, ewGreen });
    }
  }

  let signalClock = 0;

  // 11. Build Indian Open World Expansion (Businesses, Construction, Film Set, TN & Kerala Landmarks)
  const indiaWorld: IndiaWorldExpansion = buildIndiaWorld(scene, textures, isSoftwareGl);
  colliders.push(...indiaWorld.colliders);
  landingPads.push(...indiaWorld.landingPads);
  landmarks.push(...indiaWorld.landmarks);

  // 12. Build Detailed Tamil Nadu Bazaar District framing Midtown Blvd spawn
  const streetDistrict: IndianStreetDistrict = buildIndianStreetDistrict(scene, textures, isSoftwareGl);
  colliders.push(...streetDistrict.colliders);

  // 13. Build 4 Explorable 3D Temples & Pamba River + 3 Indian Market Districts
  const temples: TempleComplexes = buildExplorableTemples(scene, textures, isSoftwareGl);
  colliders.push(...temples.colliders);

  const markets: IndianMarketsWorld = buildIndianMarkets(scene, textures, isSoftwareGl);
  colliders.push(...markets.colliders);

  // 14. Build AMPERE Posters, Banners, Marriage Hall, Video Screens, Bus/Rail Stations, Checkpoint & Ambulance Scene
  const worldEvents: WorldEventsExpansion = buildWorldEvents(scene, textures, isSoftwareGl, onStadiumBoundary);
  colliders.push(...worldEvents.colliders);

  // 15. Build 6 Architectural Landmark Buildings (MGM College, Playground, Reid Hospital, Preventorium, Towers)
  const landmarkBuildings: LandmarkBuildingsExpansion = buildLandmarkBuildings(scene, textures, isSoftwareGl);
  colliders.push(...landmarkBuildings.colliders);
  landmarks.push(...landmarkBuildings.landmarks);

  // 16. Build Real Sabarimala Ayyappa Temple & Pilgrimage Expansion (Pamba → Neelimala → Appachimedu → Saramkuthi → Sannidhanam)
  const sabarimalaExpansion: SabarimalaExpansion = buildSabarimalaExpansion(scene, textures, isSoftwareGl);
  colliders.push(...sabarimalaExpansion.colliders);
  landmarks.push(...sabarimalaExpansion.landmarks);

  const exploreSites: ExploreSiteDef[] = [
    ...temples.exploreSites,
    ...markets.exploreSites,
    ...worldEvents.exploreSites,
    ...landmarkBuildings.exploreSites,
    ...sabarimalaExpansion.exploreSites,
  ];
  const _defaultOrigin = new THREE.Vector3();

  const getTrafficLightPhase = (ix: number, iz: number) => {
    const hash = Math.abs(Math.round((ix + iz) * 0.05)) * 3.1;
    const cycle = (signalClock + hash) % 18;
    const nsGreen = cycle < 7;
    const nsYellow = cycle >= 7 && cycle < 9;
    const ewGreen = cycle >= 9 && cycle < 16;
    const ewYellow = cycle >= 16;
    return { nsGreen, nsYellow, ewGreen, ewYellow };
  };

  const getGroundHeight = (x: number, z: number, currentY: number): number => {
    const weY = worldEvents.getGroundHeight(x, z);
    if (weY !== null) {
      return weY;
    }

    // Check Indian Open World expansion decks (Pamban Bridge, Sabarimala Ghat, Island, Temples)
    const expY = indiaWorld.getGroundHeight(x, z, currentY);
    if (expY !== null) {
      return expY;
    }

    // Elevated Flyover Highway deck along z=-120
    if (x >= flyStartX && x <= flyEndX && Math.abs(z + 120) <= flyWidth / 2 + 0.6) {
      const fY = flyoverHeightAt(x) + 0.12;
      if (currentY >= fY - 2.6) {
        return fY;
      }
    }

    // Grand Arch Bridge deck along z=0
    if (x >= 128 && x <= 232 && Math.abs(z) <= ROAD_WIDTH / 2 + 1.2) {
      const t = (x - 128) / 104;
      const deckY = Math.sin(t * Math.PI) * 4.4 + 0.08;
      if (currentY >= deckY - 3.5) {
        return deckY;
      }
    }

    // Tunnel roof landing
    if (
      Math.abs(x) <= ROAD_WIDTH / 2 + 2.6 &&
      z >= tunnelMinZ &&
      z <= tunnelMaxZ &&
      currentY >= tunnelH + 1.0
    ) {
      return tunnelH + 2.2;
    }

    // Rooftop vertiport landing pads
    for (const pad of landingPads) {
      if (pad.y > 2) {
        const dist = Math.hypot(x - pad.x, z - pad.z);
        if (dist <= pad.radius + 10 && currentY >= pad.y - 2.0) {
          return pad.y;
        }
      }
    }

    // Grounded vertiport pads
    for (const pad of landingPads) {
      if (pad.y <= 2 && Math.hypot(x - pad.x, z - pad.z) <= pad.radius) {
        return pad.y;
      }
    }

    // Any building roof if car flies above it
    for (const col of colliders) {
      if (
        col.kind === 'building' &&
        x >= col.minX - 0.8 &&
        x <= col.maxX + 0.8 &&
        z >= col.minZ - 0.8 &&
        z <= col.maxZ + 0.8 &&
        currentY >= col.maxY - 1.5
      ) {
        return col.maxY;
      }
    }

    // Azure Bay water surface
    if (x > bayMinX && x < bayMaxX && z > bayMinZ && z < bayMaxZ) {
      return 0.09;
    }

    // Sidewalk slightly raised inside blocks
    const onRoadX = ROAD_COORDS.some((rx) => Math.abs(x - rx) <= ROAD_WIDTH / 2 + 0.5);
    const onRoadZ = ROAD_COORDS.some((rz) => Math.abs(z - rz) <= ROAD_WIDTH / 2 + 0.5);
    if (!onRoadX && !onRoadZ) {
      return 0.22;
    }

    return 0.06;
  };

  const _occDummy = new THREE.Object3D();

  const update = (
    dt: number,
    time: number,
    nightFactor: number,
    wetFactor: number,
    playerPos?: THREE.Vector3,
    cameraPos?: THREE.Vector3
  ) => {
    signalClock += dt;

    textures.waterBumpMap.offset.x = time * 0.028;
    textures.waterBumpMap.offset.y = time * 0.019;

    const winEmissive = 0.08 + nightFactor * 1.65;
    buildingMaterials.forEach((m) => {
      m.emissiveIntensity = winEmissive;
    });

    // Wet road specular sheen during rain (roughness: 0.25, metalness: 0.15)
    roadMaterial.roughness = THREE.MathUtils.lerp(0.86, 0.25, wetFactor);
    roadMaterial.metalness = THREE.MathUtils.lerp(0.08, 0.15, wetFactor);
    crosswalkMat.roughness = THREE.MathUtils.lerp(0.84, 0.25, wetFactor);
    crosswalkMat.metalness = THREE.MathUtils.lerp(0.06, 0.15, wetFactor);

    stationSignMat.emissiveIntensity = 0.42 + nightFactor * 1.25;
    lampGlowMat.color.setHex(nightFactor > 0.25 ? 0xffe4ad : 0xcbd5e1);
    lampPoolMat.opacity = THREE.MathUtils.clamp((nightFactor - 0.12) * 0.52, 0, 0.46) * (1 + wetFactor * 0.32);
    if (lampPoolInst) lampPoolInst.visible = nightFactor > 0.14;
    crownAccentMat.emissiveIntensity = 0.8 + nightFactor * 2.05;

    // Smoothly shrink/hide streetlights that cross directly between chase camera & player car
    if (poleInst && bulbInst && streetLampPositions.length > 0) {
      let dirty = false;
      const checkCam = Boolean(playerPos && cameraPos);
      const ax = checkCam ? cameraPos!.x : 0;
      const az = checkCam ? cameraPos!.z : 0;
      const bx = checkCam ? playerPos!.x : 0;
      const bz = checkCam ? playerPos!.z : 0;
      const abx = bx - ax;
      const abz = bz - az;
      const abLenSq = abx * abx + abz * abz;

      for (let i = 0; i < streetLampPositions.length; i++) {
        const lp = streetLampPositions[i];
        let targetVis = 1;
        if (checkCam && abLenSq > 4) {
          const apx = lp.x - ax;
          const apz = lp.z - az;
          const t = THREE.MathUtils.clamp((apx * abx + apz * abz) / abLenSq, 0.02, 0.96);
          const closestX = ax + abx * t;
          const closestZ = az + abz * t;
          const dx = lp.x - closestX;
          const dz = lp.z - closestZ;
          if (dx * dx + dz * dz < 6.25 && t > 0.02 && t < 0.96) {
            targetVis = 0.01;
          }
        }
        const cur = lampScaleVis[i];
        if (Math.abs(cur - targetVis) > 0.005) {
          const next = THREE.MathUtils.damp(cur, targetVis, targetVis < cur ? 18 : 10, dt);
          lampScaleVis[i] = next;
          _occDummy.position.set(lp.x, 0.18, lp.z);
          _occDummy.rotation.set(0, lp.rotY, 0);
          _occDummy.scale.setScalar(next);
          _occDummy.updateMatrix();
          poleInst.setMatrixAt(i, _occDummy.matrix);
          bulbInst.setMatrixAt(i, _occDummy.matrix);
          dirty = true;
        }
      }
      if (dirty) {
        poleInst.instanceMatrix.needsUpdate = true;
        bulbInst.instanceMatrix.needsUpdate = true;
      }
    }

    const blink = Math.sin(time * 2.8) > 0.35;
    beaconMat.color.setHex(blink ? 0xff2a3a : 0x450a0a);

    for (const s of signals) {
      const p = getTrafficLightPhase(s.ix, s.iz);
      s.nsGreen.color.setHex(p.nsGreen ? 0x22c55e : 0x0a2915);
      s.nsYellow.color.setHex(p.nsYellow ? 0xf59e0b : 0x2e2307);
      s.nsRed.color.setHex(!p.nsGreen && !p.nsYellow ? 0xef4444 : 0x2b0a0a);
      s.ewGreen.color.setHex(p.ewGreen ? 0x22c55e : 0x0a2915);
      s.ewYellow.color.setHex(p.ewYellow ? 0xf59e0b : 0x2e2307);
      s.ewRed.color.setHex(!p.ewGreen && !p.ewYellow ? 0xef4444 : 0x2b0a0a);
    }
    indiaWorld.update(dt, time, nightFactor);
    streetDistrict.update(time, nightFactor);
    temples.update(dt, time, nightFactor);
    markets.update(time, nightFactor);
    worldEvents.update(dt, time, nightFactor, playerPos ?? _defaultOrigin);
    landmarkBuildings.update(dt, time, nightFactor, playerPos ?? _defaultOrigin);
    sabarimalaExpansion.update(dt, time, nightFactor);
  };

  return {
    group,
    colliders,
    landingPads,
    fuelStations,
    fuelStationMounts,
    landmarks,
    businesses: indiaWorld.businesses,
    exploreSites,
    tunnelVolumes,
    waterRects,
    waterMaterial,
    roadMaterial,
    getGroundHeight,
    getDistrictName: indiaWorld.getDistrictName,
    getSpeedLimitKmh: indiaWorld.getSpeedLimitKmh,
    getTrafficLightPhase,
    setEventTheme: worldEvents.setEventTheme,
    toggleVideoScreenPlayback: worldEvents.toggleVideoScreenPlayback,
    cycleVideoScreenChannel: worldEvents.cycleVideoScreenChannel,
    getNearestVideoScreen: worldEvents.getNearestVideoScreen,
    isNearEventGround: worldEvents.isNearEventGround,
    isNearMarriageHall: worldEvents.isNearMarriageHall,
    triggerRallyPanic: worldEvents.triggerRallyPanic,
    isRallyPanicActive: worldEvents.isRallyPanicActive,
    update,
    setDetailLevel: (showFineDetails: boolean) => {
      fineDetailGroup.visible = showFineDetails;
    },
    dispose: () => {
      sabarimalaExpansion.dispose();
      landmarkBuildings.dispose();
      worldEvents.dispose();
      markets.dispose();
      temples.dispose();
      streetDistrict.dispose();
      indiaWorld.dispose();
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      waterTankGeo.dispose();
      hvacGeo.dispose();
      dishGeo.dispose();
      buildingMaterials.forEach((m) => m.dispose());
      priceBoardMats.forEach((m) => m.dispose());
      treeMaterials.forEach((m) => m.dispose());
      trimWarmStoneMat.dispose();
      trimSlateMat.dispose();
      sintexBlueMat.dispose();
      hvacMat.dispose();
      lobbyGlassMat.dispose();
      terrainMat.dispose();
      roadMaterial.dispose();
      crosswalkMat.dispose();
      highwayMat.dispose();
      sidewalkMat.dispose();
      grassMat.dispose();
      concreteMat.dispose();
      darkSteelMat.dispose();
      archWhiteMat.dispose();
      helipadMat.dispose();
      stationBayMat.dispose();
      stationSignMat.dispose();
      fuelOrangeMat.dispose();
      fuelBlueMat.dispose();
      fuelTileRoofMat.dispose();
      fuelOfficeWallMat.dispose();
      fuelBlackMat.dispose();
      pumpDisplayMat.dispose();
      yellowBollardMat.dispose();
      waterMaterial.dispose();
      crownAccentMat.dispose();
      lampGlowMat.dispose();
      lampPoolMat.dispose();
      warmStoreGlowMat.dispose();
      beaconMat.dispose();
      scene.remove(group);
    },
  };
}
