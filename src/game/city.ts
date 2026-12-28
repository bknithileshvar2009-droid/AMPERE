import * as THREE from 'three';
import { buildIndianStreetDistrict, IndianStreetDistrict } from './indianStreetDistrict';
import { buildIndiaWorld, IndiaWorldExpansion } from './indiaWorld';
import { TextureLibrary } from './textures';
import { BusinessDef, ColliderBox, FuelStationDef, LandingPad, LandmarkDef, TunnelVolume } from './types';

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
  landmarks: LandmarkDef[];
  businesses: BusinessDef[];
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
  update: (dt: number, time: number, nightFactor: number, wetFactor: number) => void;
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
  isSoftwareGl: boolean
): CityWorld {
  const group = new THREE.Group();
  scene.add(group);

  const colliders: ColliderBox[] = [];
  const landingPads: LandingPad[] = [];
  const fuelStations: FuelStationDef[] = [];
  const tunnelVolumes: TunnelVolume[] = [];
  const waterRects: WaterRect[] = [];
  const rand = mulberry32(2026);

  const landmarks: LandmarkDef[] = [
    { id: 'central_spire', name: 'Skyline Spire', x: -60, y: 120, z: -60, radius: 48 },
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
    map: textures.stationSignMap,
    emissiveMap: textures.stationSignMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });

  const pumpDisplayMat = new THREE.MeshBasicMaterial({
    map: textures.pumpDisplayMap,
  });

  const yellowBollardMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.42,
    metalness: 0.25,
  });

  const waterMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x154566,
    bumpMap: textures.waterBumpMap,
    bumpScale: 0.3,
    roughness: 0.14,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.65,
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
        emissiveIntensity: 0.15,
        roughnessMap: set.roughnessMap,
        bumpMap: set.bumpMap,
        bumpScale: 0.12,
        roughness: 0.8,
        metalness: 0.38,
      })
  );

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

    // Modern cantilevered canopy roof over fuel pumps
    const canopyH = 6.8;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(36, 1.2, 22), darkSteelMat);
    canopy.position.set(0, canopyH, 10);
    canopy.castShadow = !isSoftwareGl;
    canopy.receiveShadow = true;
    stGroup.add(canopy);

    // Fascia signage on front & back of canopy
    const signGeo = new THREE.PlaneGeometry(18, 2.2);
    const frontSign = new THREE.Mesh(signGeo, stationSignMat);
    frontSign.position.set(0, canopyH + 0.2, 21.08);
    const backSign = new THREE.Mesh(signGeo, stationSignMat);
    backSign.rotation.y = Math.PI;
    backSign.position.set(0, canopyH + 0.2, -1.08);
    stGroup.add(frontSign, backSign);

    // Bright LED underside soffit lights
    for (const lx of [-10, 0, 10]) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.16, 8), lampGlowMat);
      led.position.set(lx, canopyH - 0.62, 10);
      stGroup.add(led);
    }

    // 4 Canopy support columns
    for (const px of [-14, 14]) {
      for (const pz of [2, 18]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, canopyH - 0.5, 12), archWhiteMat);
        col.position.set(px, (canopyH - 0.5) / 2 + 0.2, pz);
        col.castShadow = !isSoftwareGl;
        stGroup.add(col);
      }
    }

    // 3 Detailed Fuel Pump Islands (centered along z=10 so player drives alongside smoothly!)
    for (const ix of [-8, 0, 8]) {
      // Concrete curb island
      const island = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 7.6), concreteMat);
      island.position.set(ix, 0.35, 10);
      stGroup.add(island);

      // Pump cabinet body
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.35, 0.72), archWhiteMat);
      pump.position.set(ix, 1.55, 10);
      pump.castShadow = !isSoftwareGl;
      stGroup.add(pump);

      // Pump digital meter screens (front & back)
      const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.62), pumpDisplayMat);
      disp.position.set(ix, 1.95, 10.38);
      const dispB = disp.clone();
      dispB.rotation.y = Math.PI;
      dispB.position.z = 9.62;
      stGroup.add(disp, dispB);

      // Amber fuel header cap
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.32, 0.78), yellowBollardMat);
      cap.position.set(ix, 2.86, 10);
      stGroup.add(cap);

      // Protective yellow safety bollards at island ends
      for (const bz of [6.8, 13.2]) {
        const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.05, 8), yellowBollardMat);
        bol.position.set(ix, 0.75, bz);
        stGroup.add(bol);
      }

      // Slim collider strictly for the center pump cabinet so player can pull right alongside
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

    // Convenience Store Building behind canopy
    const storeW = 30;
    const storeD = 16;
    const storeH = 6.2;
    const storeZ = -18;
    const store = new THREE.Mesh(new THREE.BoxGeometry(storeW, storeH, storeD), darkSteelMat);
    store.position.set(0, storeH / 2 + 0.2, storeZ);
    store.castShadow = !isSoftwareGl;
    store.receiveShadow = true;
    stGroup.add(store);

    // Warm illuminated storefront window wall
    const glassFront = new THREE.Mesh(
      new THREE.PlaneGeometry(storeW - 4, storeH - 2.2),
      warmStoreGlowMat
    );
    glassFront.position.set(0, storeH / 2 - 0.1, storeZ + storeD / 2 + 0.08);
    stGroup.add(glassFront);

    // Store parapet accent
    const storeTrim = new THREE.Mesh(
      new THREE.BoxGeometry(storeW + 0.8, 0.65, storeD + 0.8),
      yellowBollardMat
    );
    storeTrim.position.set(0, storeH + 0.35, storeZ);
    stGroup.add(storeTrim);

    colliders.push({
      minX: cx - storeW / 2,
      maxX: cx + storeW / 2,
      minY: 0,
      maxY: storeH + 1,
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

    fuelStations.push({
      id,
      name,
      x: cx,
      y: 0.24,
      z: cz + 12,
      radius: 21,
      pricePerL,
    });
  };

  // 6. Populate City Blocks
  const treePositions: { x: number; z: number; scale: number; tint: number }[] = [];
  const beaconPositions: { x: number; y: number; z: number }[] = [];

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
    const bGeo = new THREE.BoxGeometry(w, h, d);
    const uvAttr = bGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      const face = Math.floor(i / 4);
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      if (face === 2 || face === 3) {
        uvAttr.setXY(i, u * 0.2, v * 0.2);
      } else {
        const horiz = face === 0 || face === 1 ? d : w;
        uvAttr.setXY(i, u * Math.max(1, Math.round(horiz / 22)), v * Math.max(1, Math.round(h / 28)));
      }
    }
    const mesh = new THREE.Mesh(bGeo, mat);
    mesh.position.set(cx, h / 2, cz);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    group.add(mesh);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.8, d + 0.6), darkSteelMat);
    cap.position.set(cx, h + 0.4, cz);
    group.add(cap);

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
      beaconPositions.push({ x: cx + w / 2 - 1, y: h + 2.2, z: cz + d / 2 - 1 });
      return;
    }

    if (addPenthouse && h > 28) {
      const phW = w * 0.46;
      const phD = d * 0.46;
      const phH = 3.5 + rand() * 4.5;
      const ph = new THREE.Mesh(new THREE.BoxGeometry(phW, phH, phD), darkSteelMat);
      ph.position.set(cx, h + 0.8 + phH / 2, cz);
      group.add(ph);

      if (h > 64) {
        const ring = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.9, 0.95, d + 0.9),
          crownAccentMat
        );
        ring.position.set(cx, h - 1.2, cz);
        group.add(ring);

        const antH = 12 + rand() * 16;
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.4, antH, 6), darkSteelMat);
        ant.position.set(cx, h + 0.8 + phH + antH / 2, cz);
        group.add(ant);
        beaconPositions.push({ x: cx, y: h + 0.8 + phH + antH + 0.5, z: cz });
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

      // 4 Realistic Fuel Stations!
      if (bx === 3 && bz === 3) {
        buildFuelStation('midtown_fuel', 'Midtown Energy', cx, cz, 1.89);
        continue;
      }
      if (bx === 2 && bz === 4) {
        buildFuelStation('park_fuel', 'Emerald Energy', cx, cz, 1.79);
        continue;
      }
      if (bx === 1 && bz === 1) {
        buildFuelStation('north_fuel', 'Northgate Fuel', cx, cz, 1.92);
        continue;
      }
      if (bx === 5 && bz === 3) {
        buildFuelStation('harbor_fuel', 'Harbor Bay Fuel', cx, cz, 1.85);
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
        (bx === 0 && bz === 4);   // Kollywood Film Production Set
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
            const style = isMidtown ? Math.floor(rand() * 5) : rand() > 0.35 ? 4 : 2;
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

  // 7. Instanced Two-Tier Organic Trees
  if (treePositions.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.44, 3.8, 7);
    trunkGeo.translate(0, 1.9, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2e, roughness: 0.95 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);

    const canopyLowerGeo = new THREE.IcosahedronGeometry(2.6, 1);
    canopyLowerGeo.translate(0, 4.7, 0);
    const canopyUpperGeo = new THREE.IcosahedronGeometry(1.9, 1);
    canopyUpperGeo.translate(0.5, 6.4, 0.3);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
    const canopyInst1 = new THREE.InstancedMesh(canopyLowerGeo, canopyMat, treePositions.length);
    const canopyInst2 = new THREE.InstancedMesh(canopyUpperGeo, canopyMat, treePositions.length);

    const dummy = new THREE.Object3D();
    const tColor = new THREE.Color();
    treePositions.forEach((t, i) => {
      dummy.position.set(t.x, 0.22, t.z);
      dummy.scale.set(t.scale, t.scale * (0.9 + (i % 3) * 0.1), t.scale);
      dummy.rotation.y = i * 1.1;
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      canopyInst1.setMatrixAt(i, dummy.matrix);
      canopyInst2.setMatrixAt(i, dummy.matrix);

      tColor.setRGB(0.15 * t.tint, 0.39 * t.tint, 0.17 * t.tint);
      canopyInst1.setColorAt(i, tColor);
      tColor.setRGB(0.2 * t.tint, 0.45 * t.tint, 0.21 * t.tint);
      canopyInst2.setColorAt(i, tColor);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst1.instanceMatrix.needsUpdate = true;
    canopyInst2.instanceMatrix.needsUpdate = true;
    if (canopyInst1.instanceColor) canopyInst1.instanceColor.needsUpdate = true;
    if (canopyInst2.instanceColor) canopyInst2.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    canopyInst1.computeBoundingSphere();
    canopyInst2.computeBoundingSphere();
    group.add(trunkInst, canopyInst1, canopyInst2);
  }

  // 8. Instanced Streetlamps
  if (streetLampPositions.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.18, 7.2, 6);
    poleGeo.translate(0, 3.6, 0);
    const poleInst = new THREE.InstancedMesh(poleGeo, darkSteelMat, streetLampPositions.length);

    const bulbGeo = new THREE.BoxGeometry(1.1, 0.18, 0.42);
    bulbGeo.translate(0.7, 7.2, 0);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, lampGlowMat, streetLampPositions.length);

    const dummy = new THREE.Object3D();
    streetLampPositions.forEach((lp, i) => {
      dummy.position.set(lp.x, 0.18, lp.z);
      dummy.rotation.set(0, lp.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      bulbInst.setMatrixAt(i, dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    group.add(poleInst, bulbInst);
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

  const update = (dt: number, time: number, nightFactor: number, wetFactor: number) => {
    signalClock += dt;

    textures.waterBumpMap.offset.x = time * 0.028;
    textures.waterBumpMap.offset.y = time * 0.019;

    const winEmissive = 0.08 + nightFactor * 1.45;
    buildingMaterials.forEach((m) => {
      m.emissiveIntensity = winEmissive;
    });

    // Enhanced wet road specular reflections during rain/storm
    roadMaterial.roughness = THREE.MathUtils.lerp(0.86, 0.16, wetFactor);
    roadMaterial.metalness = THREE.MathUtils.lerp(0.08, 0.48, wetFactor);
    crosswalkMat.roughness = THREE.MathUtils.lerp(0.84, 0.18, wetFactor);

    stationSignMat.emissiveIntensity = 0.4 + nightFactor * 0.85;
    lampGlowMat.color.setHex(nightFactor > 0.25 ? 0xffe4ad : 0xcbd5e1);
    crownAccentMat.emissiveIntensity = 0.65 + nightFactor * 1.55;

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
  };

  return {
    group,
    colliders,
    landingPads,
    fuelStations,
    landmarks,
    businesses: indiaWorld.businesses,
    tunnelVolumes,
    waterRects,
    waterMaterial,
    roadMaterial,
    getGroundHeight,
    getDistrictName: indiaWorld.getDistrictName,
    getSpeedLimitKmh: indiaWorld.getSpeedLimitKmh,
    getTrafficLightPhase,
    update,
    dispose: () => {
      streetDistrict.dispose();
      indiaWorld.dispose();
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      buildingMaterials.forEach((m) => m.dispose());
      priceBoardMats.forEach((m) => m.dispose());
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
      pumpDisplayMat.dispose();
      yellowBollardMat.dispose();
      waterMaterial.dispose();
      crownAccentMat.dispose();
      lampGlowMat.dispose();
      warmStoreGlowMat.dispose();
      beaconMat.dispose();
      scene.remove(group);
    },
  };
}
