import * as THREE from 'three';
import { CityWorld, ROAD_COORDS } from './city';
import {
  detectGlbRole,
  getGlbForwardYawOffset,
  GLB_MANIFEST,
  loadGlbModel,
  normalizeGlbClone,
} from './glbLoader';
import { createTrafficCar } from './vehicle';

type TrafficRole =
  | 'police'
  | 'ambulance'
  | 'bike'
  | 'scooter'
  | 'auto'
  | 'bus'
  | 'truck'
  | 'delivery'
  | 'hatchback'
  | 'sedan'
  | 'suv'
  | 'van';

interface RoadCar {
  mesh: THREE.Group;
  role: TrafficRole;
  colorHex?: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number; // fixed perpendicular road + lane offset
  pos: number; // position along active axis
  speed: number;
  maxSpeed: number;
  isPolice?: boolean;
  isAmbulance?: boolean;
  hitRadius: number;
}

interface SkyCruiser {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  altitude: number;
  laneCoord: number;
  pos: number;
  speed: number;
}

export interface TrafficSystem {
  group: THREE.Group;
  cars: RoadCar[];
  update: (dt: number, playerPos: THREE.Vector3) => void;
  setActiveCount: (count: number) => void;
  setPursuitMode: (active: boolean, level?: number) => void;
  onBlockedHonk?: () => void;
  getNearestPoliceDist: (playerPos: THREE.Vector3) => number;
  getPolicePositions: () => Array<{ x: number; z: number }>;
  setRoadBlockZones: (zones: Array<{ x: number; z: number; radius: number }>) => void;
  dispatchAmbulanceTo: (x: number, z: number) => void;
  checkPlayerCollision: (playerPos: THREE.Vector3, radius: number) => {
    hit: boolean;
    nx: number;
    nz: number;
    relSpeed: number;
  };
  dispose: () => void;
}

const CAR_COLORS = [0xd4d9e0, 0x262c36, 0x3b5978, 0x8d1b24, 0x5c6670, 0x9c8b70, 0x1e4238];
const LANE_OFFSET = 5.4;

export function createTrafficSystem(
  scene: THREE.Scene,
  city: CityWorld,
  initialCount: number,
  contactShadowMap?: THREE.Texture
): TrafficSystem {
  const group = new THREE.Group();
  scene.add(group);

  const cars: RoadCar[] = [];
  const maxPool = 54;

  // Shared Indian vehicle materials (auto-rickshaw, bus, police, trucks, two-wheelers)
  const autoYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.25 });
  const autoBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65, metalness: 0.15 });
  const busGreenMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5, metalness: 0.22 });
  const busCreamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55, metalness: 0.12 });
  const truckCabMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.3 });
  const truckCargoMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.68, metalness: 0.14 });
  const truckWoodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82, metalness: 0.06 });
  const deliveryWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42, metalness: 0.2 });
  const deliveryStripeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5, metalness: 0.1 });
  const bikeRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35, metalness: 0.55 });
  const scooterTealMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.38, metalness: 0.32 });
  const riderShirtMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const riderShirtAltMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 });
  const riderHelmetMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.4 });
  const riderSkinMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.9 });
  const headlampMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const tailGlowMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const glassDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.16, metalness: 0.65 });
  const policeRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const policeBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const wheelBlackMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });
  const wheelWellMat = new THREE.MeshStandardMaterial({ color: 0x090b0f, roughness: 0.94 });
  const trafficShadowMat = new THREE.MeshBasicMaterial({
    color: contactShadowMap ? 0xffffff : 0x05070b,
    map: contactShadowMap,
    transparent: true,
    opacity: contactShadowMap ? 0.54 : 0.32,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const trafficConeMat = new THREE.MeshBasicMaterial({
    color: 0xfff0c8,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const trafficConeGeo = new THREE.ConeGeometry(0.65, 4.0, 10, 1, true);
  trafficConeGeo.translate(0, -2.0, 0);
  trafficConeGeo.rotateX(Math.PI / 2);

  const addShadowPlane = (parent: THREE.Group, w: number, len: number) => {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(w, len), trafficShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.04;
    parent.add(sh);
  };
  const addHeadCones = (parent: THREE.Group, xs: number[], y: number, z: number) => {
    for (const x of xs) {
      const c = new THREE.Mesh(trafficConeGeo, trafficConeMat);
      c.position.set(x, y, z);
      parent.add(c);
    }
  };

  // Canvas textures for 108 Ambulance, TN Town Bus route board, and Auto TN-45 plate (disposed cleanly)
  const disposableTexs: THREE.Texture[] = [];
  const makeLabelTex = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    draw(ctx);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    disposableTexs.push(tex);
    return tex;
  };

  const ambSideTex = makeLabelTex(512, 128, (ctx) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 82, 512, 24);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 108, 512, 20);
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 46px Oxanium, sans-serif';
    ctx.fillText('108', 24, 56);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('AMBULANCE', 120, 54);
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('அவசர ஊர்தி · FREE 24x7', 122, 76);
    // Red cross badge
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(424, 22, 20, 52);
    ctx.fillRect(408, 38, 52, 20);
  });
  const ambSideMat = new THREE.MeshStandardMaterial({ map: ambSideTex, roughness: 0.35, metalness: 0.1 });

  const busBoardTex = makeLabelTex(512, 96, (ctx) => {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 88);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 34px Oxanium, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('45B · VAYALUR – TRICHY', 256, 46);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('வயலூர் – திருச்சி நகரப் பேருந்து', 256, 76);
  });
  const busBoardMat = new THREE.MeshBasicMaterial({ map: busBoardTex });

  const autoPlateTex = makeLabelTex(128, 64, (ctx) => {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, 124, 60);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TN 45', 64, 28);
    ctx.fillText('A 4508', 64, 52);
  });
  const autoPlateMat = new THREE.MeshBasicMaterial({ map: autoPlateTex });

  const autoGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.44, metalness: 0.25 });
  const createAutoRickshaw = () => {
    const g = new THREE.Group();
    // Green lower steel tub + yellow upper band
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.64, 2.48), autoGreenMat);
    lower.position.y = 0.56;
    const yellowBand = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.22, 2.5), autoYellowMat);
    yellowBand.position.y = 0.94;
    // Iconic curved black/yellow canopy roof
    const canopyGeo = new THREE.CylinderGeometry(0.73, 0.75, 2.08, 12, 1, false, 0, Math.PI);
    canopyGeo.rotateZ(Math.PI / 2);
    canopyGeo.rotateY(Math.PI / 2);
    const canopy = new THREE.Mesh(canopyGeo, autoYellowMat);
    canopy.position.set(0, 1.38, 0.16);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.1, 2.02), autoBlackMat);
    roofCap.position.set(0, 1.82, 0.16);
    // Support rods
    for (const [rx, rz] of [[-0.68, -0.78], [0.68, -0.78], [-0.68, 1.1], [0.68, 1.1]]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6), chromeMat);
      rod.position.set(rx, 1.32, rz);
      g.add(rod);
    }
    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.56, 0.08), glassDarkMat);
    shield.position.set(0, 1.32, -0.94);
    shield.rotation.x = 0.18;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.64, 0.36), autoGreenMat);
    nose.position.set(0, 0.6, -1.24);
    const mudguard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.55), autoYellowMat);
    mudguard.position.set(0, 0.5, -1.16);
    const light = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10), headlampMat);
    light.rotation.x = Math.PI / 2;
    light.position.set(0, 0.78, -1.42);
    // Side mirror + rear TN plate + tail lights
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), chromeMat);
    mirror.position.set(-0.78, 1.24, -0.84);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.18), autoPlateMat);
    plate.position.set(0, 0.58, 1.27);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.1, 0.06), tailGlowMat);
    tail.position.set(0, 0.74, 1.26);
    g.add(lower, yellowBand, canopy, roofCap, shield, nose, mudguard, light, mirror, plate, tail);
    const wGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12);
    wGeo.rotateZ(Math.PI / 2);
    const wf = new THREE.Mesh(wGeo, wheelBlackMat);
    wf.position.set(0, 0.28, -1.06);
    const wbl = new THREE.Mesh(wGeo, wheelBlackMat);
    wbl.position.set(-0.68, 0.28, 0.88);
    const wbr = new THREE.Mesh(wGeo, wheelBlackMat);
    wbr.position.set(0.68, 0.28, 0.88);
    g.add(wf, wbl, wbr);
    addHeadCones(g, [0], 0.78, -1.44);
    addShadowPlane(g, 1.9, 3.0);
    return g;
  };

  const createCityBus = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.58, 2.34, 8.35), busGreenMat);
    body.position.y = 1.6;
    const roofBevel = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.18, 8.15), busCreamMat);
    roofBevel.position.y = 2.82;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.56, 8.4), busCreamMat);
    stripe.position.y = 1.98;
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.86, 7.25), glassDarkMat);
    win.position.y = 2.18;
    const frontWind = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.96, 0.14), glassDarkMat);
    frontWind.position.set(0, 2.18, -4.18);
    frontWind.rotation.x = -0.06;
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 5.2), chromeMat);
    roofRack.position.set(0, 2.98, 0.4);
    const routeBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.42), busBoardMat);
    routeBoard.position.set(0, 2.74, -4.22);
    routeBoard.rotation.y = Math.PI;
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.28, 0.24), autoBlackMat);
    bumper.position.set(0, 0.58, -4.24);
    const frontLight = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 0.09), headlampMat);
    frontLight.position.set(0, 0.86, -4.22);
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.08), tailGlowMat);
    tailBar.position.set(0, 0.88, 4.22);
    for (const sx of [-1.42, 1.42]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.12), autoBlackMat);
      m.position.set(sx, 2.15, -3.98);
      g.add(m);
    }
    g.add(body, roofBevel, stripe, win, frontWind, roofRack, routeBoard, bumper, frontLight, tailBar);
    const archGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.34, 12, 1, false, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    archGeo.rotateX(Math.PI / 2);
    const wGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.28, 12);
    wGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 8);
    rGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-1.24, -2.55],
      [1.24, -2.55],
      [-1.24, 2.45],
      [1.24, 2.45],
    ]) {
      const arch = new THREE.Mesh(archGeo, wheelWellMat);
      arch.position.set(wx * 0.96, 0.48, wz);
      const wh = new THREE.Mesh(wGeo, wheelBlackMat);
      wh.position.set(wx, 0.46, wz);
      const rm = new THREE.Mesh(rGeo, chromeMat);
      rm.position.set(wx, 0.46, wz);
      g.add(arch, wh, rm);
    }
    addHeadCones(g, [-0.88, 0.88], 0.86, -4.24);
    addShadowPlane(g, 3.25, 9.2);
    return g;
  };

  const createIndianTruck = () => {
    const g = new THREE.Group();
    // Painted Indian cargo truck cab + iconic tall crown fascia
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.1, 2.15), truckCabMat);
    cab.position.set(0, 1.55, -2.45);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 0.65), autoYellowMat);
    crown.position.set(0, 2.8, -3.1);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.75, 0.1), glassDarkMat);
    windshield.position.set(0, 1.98, -3.53);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.28, 0.24), autoYellowMat);
    bumper.position.set(0, 0.62, -3.6);
    const lights = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.08), headlampMat);
    lights.position.set(0, 0.92, -3.56);

    // Tall colourful painted timber/steel cargo box behind cab
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.55, 5.2), truckCargoMat);
    cargo.position.set(0, 1.95, 1.35);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.4, 5.26), truckWoodMat);
    rail.position.set(0, 1.25, 1.35);
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.24, 5.24), autoYellowMat);
    topBand.position.set(0, 3.0, 1.35);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.18, 0.08), tailGlowMat);
    tail.position.set(0, 0.85, 3.97);
    g.add(cab, crown, windshield, bumper, lights, cargo, rail, topBand, tail);

    const wGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.3, 10);
    wGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-1.18, -2.5],
      [1.18, -2.5],
      [-1.18, 1.35],
      [1.18, 1.35],
      [-1.18, 2.65],
      [1.18, 2.65],
    ]) {
      const wh = new THREE.Mesh(wGeo, wheelBlackMat);
      wh.position.set(wx, 0.48, wz);
      g.add(wh);
    }
    addHeadCones(g, [-0.82, 0.82], 0.92, -3.58);
    addShadowPlane(g, 3.1, 8.4);
    return g;
  };

  const createDeliveryVan = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.98, 1.92, 4.3), deliveryWhiteMat);
    body.position.y = 1.35;
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.14, 4.05), deliveryWhiteMat);
    roofCap.position.y = 2.34;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.32, 4.34), deliveryStripeMat);
    stripe.position.y = 1.15;
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.68, 0.12), glassDarkMat);
    wind.position.set(0, 1.72, -2.14);
    wind.rotation.x = -0.18;
    const lights = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 0.08), headlampMat);
    lights.position.set(0, 0.78, -2.2);
    g.add(body, roofCap, stripe, wind, lights);
    const archGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.28, 10, 1, false, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    archGeo.rotateX(Math.PI / 2);
    const wGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.22, 10);
    wGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-0.98, -1.35],
      [0.98, -1.35],
      [-0.98, 1.35],
      [0.98, 1.35],
    ]) {
      const arch = new THREE.Mesh(archGeo, wheelWellMat);
      arch.position.set(wx * 0.95, 0.38, wz);
      const wh = new THREE.Mesh(wGeo, wheelBlackMat);
      wh.position.set(wx, 0.36, wz);
      g.add(arch, wh);
    }
    addHeadCones(g, [-0.66, 0.66], 0.78, -2.22);
    addShadowPlane(g, 2.55, 5.1);
    return g;
  };

  const createMotorcycle = () => {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.65), autoBlackMat);
    frame.position.set(0, 0.58, 0);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.68), bikeRedMat);
    tank.position.set(0, 0.88, -0.22);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.72), autoBlackMat);
    seat.position.set(0, 0.78, 0.34);
    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.06), chromeMat);
    handlebar.position.set(0, 1.06, -0.62);
    const headLight = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), headlampMat);
    headLight.position.set(0, 0.92, -0.84);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 6), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.2, 0.42, 0.48);

    const wGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.14, 10);
    wGeo.rotateZ(Math.PI / 2);
    const wf = new THREE.Mesh(wGeo, wheelBlackMat);
    wf.position.set(0, 0.31, -0.78);
    const wr = new THREE.Mesh(wGeo, wheelBlackMat);
    wr.position.set(0, 0.31, 0.72);

    // Helmeted rider silhouette leaning forward slightly
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.24), riderShirtMat);
    torso.position.set(0, 1.18, 0.16);
    torso.rotation.x = 0.24;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), riderHelmetMat);
    head.position.set(0, 1.56, 0.04);
    g.add(frame, tank, seat, handlebar, headLight, exhaust, wf, wr, torso, head);
    addHeadCones(g, [0], 0.92, -0.86);
    addShadowPlane(g, 1.05, 2.2);
    return g;
  };

  const createScooter = () => {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 1.38), scooterTealMat);
    deck.position.set(0, 0.36, 0.02);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.28), scooterTealMat);
    apron.position.set(0, 0.72, -0.54);
    apron.rotation.x = -0.18;
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.72), scooterTealMat);
    rearBody.position.set(0, 0.64, 0.46);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.06), chromeMat);
    bar.position.set(0, 1.05, -0.5);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.08), headlampMat);
    lamp.position.set(0, 1.02, -0.64);
    const wGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10);
    wGeo.rotateZ(Math.PI / 2);
    const wf = new THREE.Mesh(wGeo, wheelBlackMat);
    wf.position.set(0, 0.22, -0.64);
    const wr = new THREE.Mesh(wGeo, wheelBlackMat);
    wr.position.set(0, 0.22, 0.56);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.22), riderShirtAltMat);
    torso.position.set(0, 1.15, 0.22);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), riderSkinMat);
    head.position.set(0, 1.54, 0.2);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.158, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), autoBlackMat);
    hair.position.set(0, 1.56, 0.2);
    g.add(deck, apron, rearBody, bar, lamp, wf, wr, torso, head, hair);
    addHeadCones(g, [0], 1.0, -0.66);
    addShadowPlane(g, 1.0, 2.0);
    return g;
  };

  const createPoliceSUV = () => {
    const g = createTrafficCar(0xf8fafc, 'suv', contactShadowMap);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.32), policeRedMat);
    barL.position.set(-0.3, 1.98, -0.15);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.32), policeBlueMat);
    barR.position.set(0.3, 1.98, -0.15);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.26, 3.6), policeBlueMat);
    stripe.position.set(0, 0.92, 0);
    g.add(barL, barR, stripe);
    return g;
  };

  const createAmbulance = () => {
    const g = new THREE.Group();
    // Rear sculpted medical box van cabin + beveled roof crown
    const rearCabin = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.84, 3.35), deliveryWhiteMat);
    rearCabin.position.set(0, 1.54, 0.72);
    const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.14, 3.18), deliveryWhiteMat);
    roofCrown.position.set(0, 2.51, 0.72);
    // Front engine hood & contoured driver cab (Force Traveller / Maruti 108 style)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.38, 1.15), deliveryWhiteMat);
    cab.position.set(0, 1.24, -1.45);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.68, 0.86), deliveryWhiteMat);
    hood.position.set(0, 0.88, -2.26);
    hood.rotation.x = 0.16;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.68, 0.12), glassDarkMat);
    windshield.position.set(0, 1.66, -1.94);
    windshield.rotation.x = -0.34;
    // Bumper, grille, headlights & tail lights
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.26, 0.26), autoBlackMat);
    bumper.position.set(0, 0.48, -2.62);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.08), chromeMat);
    grille.position.set(0, 0.82, -2.66);
    const headL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), headlampMat);
    headL.position.set(-0.72, 0.84, -2.65);
    const headR = headL.clone();
    headR.position.x = 0.72;
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 0.08), tailGlowMat);
    tailL.position.set(-0.88, 1.18, 2.42);
    const tailR = tailL.clone();
    tailR.position.x = 0.88;
    // Side wing mirrors & rear double door seam
    for (const sx of [-1.14, 1.14]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.12), autoBlackMat);
      mirror.position.set(sx, 1.56, -1.72);
      g.add(mirror);
    }
    const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.56, 0.06), autoBlackMat);
    doorSeam.position.set(0, 1.48, 2.41);
    // Canvas-textured "108 AMBULANCE" / "அவசர ஊர்தி" decals on both sides + rear
    const sideL = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.96), ambSideMat);
    sideL.position.set(-1.08, 1.56, 0.72);
    sideL.rotation.y = -Math.PI / 2;
    const sideR = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.96), ambSideMat);
    sideR.position.set(1.08, 1.56, 0.72);
    sideR.rotation.y = Math.PI / 2;
    const rearCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.08), policeRedMat);
    rearCrossV.position.set(0, 1.88, 2.42);
    const rearCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.08), policeRedMat);
    rearCrossH.position.set(0, 1.88, 2.42);
    // Roof AC unit + alternating flashing red/blue beacon lightbar
    const acBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.85), chromeMat);
    acBox.position.set(0, 2.64, 0.45);
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.36), autoBlackMat);
    barBase.position.set(0, 2.58, -0.78);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.32), policeRedMat);
    barL.position.set(-0.32, 2.72, -0.78);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.32), policeBlueMat);
    barR.position.set(0.32, 2.72, -0.78);
    // 4 rubber tires + silver rims + visible recessed wheel arches
    const archGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.32, 10, 1, false, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    archGeo.rotateX(Math.PI / 2);
    const wGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12);
    wGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.28, 10);
    rGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-1.02, -1.68], [1.02, -1.68], [-1.02, 1.48], [1.02, 1.48]]) {
      const arch = new THREE.Mesh(archGeo, wheelWellMat);
      arch.position.set(wx * 0.94, 0.4, wz);
      const wh = new THREE.Mesh(wGeo, wheelBlackMat);
      wh.position.set(wx, 0.38, wz);
      const rm = new THREE.Mesh(rGeo, chromeMat);
      rm.position.set(wx, 0.38, wz);
      g.add(arch, wh, rm);
    }
    g.add(rearCabin, roofCrown, cab, hood, windshield, bumper, grille, headL, headR, tailL, tailR, doorSeam, sideL, sideR, rearCrossV, rearCrossH, acBox, barBase, barL, barR);
    addHeadCones(g, [-0.72, 0.72], 0.84, -2.67);
    addShadowPlane(g, 2.75, 5.7);
    return g;
  };

  let strobeClock = 0;
  let pursuitActive = false;
  let pursuitLevel = 0;
  let ambulanceTarget: { x: number; z: number; timer: number } | null = null;
  let honkCooldown = 0;
  let honkCb: (() => void) | undefined;

  // Build reusable pool of Indian road traffic (autos, buses, trucks, delivery vans, motorcycles, scooters, police patrols, ambulances, cars)
  for (let i = 0; i < maxPool; i++) {
    const mod = i % 12;
    const isPolice = mod === 0;
    const isAmbulance = i === 10 || i === 22 || i === 34;
    const isBike = mod === 1 || mod === 6;
    const isScooter = mod === 4 || mod === 9;
    const isAuto = mod === 2 || mod === 7;
    const isBus = mod === 3;
    const isTruck = mod === 5;
    const isDelivery = mod === 8;

    let mesh: THREE.Group;
    let role: TrafficRole = 'sedan';
    let colorHex: number | undefined;
    let hitRadius = 2.15;
    if (isPolice) {
      mesh = createPoliceSUV();
      role = 'police';
    } else if (isAmbulance) {
      mesh = createAmbulance();
      role = 'ambulance';
      hitRadius = 2.4;
    } else if (isBike) {
      mesh = createMotorcycle();
      role = 'bike';
      hitRadius = 1.05;
    } else if (isScooter) {
      mesh = createScooter();
      role = 'scooter';
      hitRadius = 1.0;
    } else if (isAuto) {
      mesh = createAutoRickshaw();
      role = 'auto';
      hitRadius = 1.5;
    } else if (isBus) {
      mesh = createCityBus();
      role = 'bus';
      hitRadius = 3.2;
    } else if (isTruck) {
      mesh = createIndianTruck();
      role = 'truck';
      hitRadius = 3.1;
    } else if (isDelivery) {
      mesh = createDeliveryVan();
      role = 'delivery';
      hitRadius = 2.35;
    } else {
      const color = CAR_COLORS[i % CAR_COLORS.length];
      colorHex = color;
      const bodyType =
        i % 5 === 0 ? 'van' : i % 3 === 0 ? 'suv' : i % 2 === 0 ? 'hatchback' : 'sedan';
      role = bodyType;
      mesh = createTrafficCar(color, bodyType, contactShadowMap);
    }

    const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    // Keep several vehicles right on Midtown Blvd (x = 0) so the starting Indian bazaar feels busy!
    const roadIdx = i < 6 ? 3 : (i * 3 + 1) % ROAD_COORDS.length;
    const roadBase = ROAD_COORDS[roadIdx];
    const bikeLaneShift = isBike || isScooter ? (dir === 1 ? -1.9 : 1.9) : 0;
    const laneCoord = roadBase + (dir === 1 ? -LANE_OFFSET : LANE_OFFSET) + bikeLaneShift;
    const pos = i < 6 ? -80 + i * 28 : -340 + ((i * 57) % 680);
    const maxSpeed = isBus || isTruck ? 10.2 : isAuto ? 11.2 : isScooter ? 12.2 : isBike ? 15.2 : isAmbulance ? 16.5 : 12.5 + (i % 5) * 2.0;

    const car: RoadCar = { mesh, role, colorHex, axis, dir, laneCoord, pos, speed: maxSpeed, maxSpeed, isPolice, isAmbulance, hitRadius };
    if (axis === 'z') {
      mesh.position.set(laneCoord, 0.06, pos);
      mesh.rotation.y = dir === 1 ? Math.PI : 0; // -Z is forward
    } else {
      mesh.position.set(pos, 0.06, laneCoord);
      mesh.rotation.y = dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    }

    mesh.visible = i < initialCount;
    group.add(mesh);
    cars.push(car);
  }

  // Ambient high-altitude sky traffic cruisers for living futuristic skyline
  const skyCruisers: SkyCruiser[] = [];
  const skyBodyMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.75,
    roughness: 0.25,
  });
  const skyGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const skyTailMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 4.6), skyBodyMat);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 2.2), skyGlowMat);
    canopy.position.set(0, 0.42, -0.2);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.14), skyTailMat);
    tail.position.set(0, 0.05, 2.32);
    cg.add(hull, canopy, tail);

    const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    const alt = 56 + (i % 5) * 24;
    const laneCoord = ROAD_COORDS[(i * 2 + 1) % ROAD_COORDS.length];
    const pos = -400 + i * 60;
    cg.rotation.y = axis === 'z' ? (dir === 1 ? Math.PI : 0) : dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    group.add(cg);

    skyCruisers.push({ mesh: cg, axis, dir, altitude: alt, laneCoord, pos, speed: 30 + (i % 4) * 9 });
  }

  // Progressively upgrade procedural meshes with real .glb vehicle models from jsDelivr CDN.
  // Procedural auto-rickshaw & motorcycle remain untouched (no matching .glb in repo).
  let disposed = false;
  const roleFileVariants: Partial<Record<TrafficRole, readonly string[]>> = {
    police: [GLB_MANIFEST.police, GLB_MANIFEST.policeTractor],
    ambulance: [GLB_MANIFEST.ambulance],
    bus: [GLB_MANIFEST.bus],
    truck: [
      GLB_MANIFEST.truck,
      GLB_MANIFEST.fireTruck,
      GLB_MANIFEST.garbageTruck,
      GLB_MANIFEST.portTruckFlat,
      GLB_MANIFEST.portTruckLoaded,
      GLB_MANIFEST.airportFuelTruck,
    ],
    delivery: [GLB_MANIFEST.delivery, GLB_MANIFEST.deliveryFlat, GLB_MANIFEST.workshopPickup],
    scooter: [GLB_MANIFEST.scooter, GLB_MANIFEST.quadBike, GLB_MANIFEST.utilityBicycle, GLB_MANIFEST.sprintKart],
    sedan: [
      GLB_MANIFEST.sedan,
      GLB_MANIFEST.workshopSedan,
      GLB_MANIFEST.raceCar,
      GLB_MANIFEST.futuristicRaceCar,
    ],
    hatchback: [
      GLB_MANIFEST.hatchback,
      GLB_MANIFEST.driftCoupe,
      GLB_MANIFEST.workshopRacer,
      GLB_MANIFEST.player,
    ],
    suv: [
      GLB_MANIFEST.suv,
      GLB_MANIFEST.suvLuxury,
      GLB_MANIFEST.enduranceProto,
      GLB_MANIFEST.formulaSprinter,
    ],
    van: [GLB_MANIFEST.van, GLB_MANIFEST.workshopPickup, GLB_MANIFEST.deliveryFlat],
  };

  (Object.entries(roleFileVariants) as Array<[TrafficRole, readonly string[]]>).forEach(
    ([role, files]) => {
      let roleIdx = 0;
      const roleCars = cars.filter((c) => c.role === role);
      roleCars.forEach((car) => {
        const filename = files[roleIdx++ % files.length];
        void loadGlbModel(filename).then((src) => {
          if (disposed || !src) return;
          const { targetLengthM } = detectGlbRole(filename);
          const yawOffsetRad = getGlbForwardYawOffset(filename);

          // Hide placeholder meshes while keeping roof beacon lightbars, bus route board & shadows
          car.mesh.children.forEach((child) => {
            const m = child as THREE.Mesh;
            const isRoofBeacon =
              (m.material === policeRedMat || m.material === policeBlueMat) &&
              child.position.y > 1.5 &&
              child.position.z < 1.0;
            if (isRoofBeacon || m.material === busBoardMat) {
              return;
            }
            if (m.geometry && m.geometry.type === 'PlaneGeometry' && m.rotation.x < -1) {
              return; // Keep contact shadow disc
            }
            child.visible = false;
          });

          const { group: glbModel, size } = normalizeGlbClone(src, {
            targetLengthM,
            yawOffsetRad,
            castShadow: true,
            receiveShadow: true,
            tintHex: car.colorHex,
          });
          glbModel.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.userData.sharedGlbAsset = true;
            }
          });
          car.mesh.add(glbModel);

          // Snap preserved beacons/route board snugly onto the loaded GLB roof height
          if (role === 'police' || role === 'ambulance') {
            const roofY = Math.max(1.4, size.y + 0.08);
            car.mesh.children.forEach((child) => {
              const m = child as THREE.Mesh;
              if (
                (m.material === policeRedMat || m.material === policeBlueMat) &&
                child.visible &&
                m.geometry.type === 'BoxGeometry'
              ) {
                child.position.y = roofY;
              }
            });
          } else if (role === 'bus') {
            car.mesh.children.forEach((child) => {
              const m = child as THREE.Mesh;
              if (m.material === busBoardMat) {
                child.position.set(0, Math.max(2.1, size.y * 0.86), -size.z / 2 - 0.08);
              }
            });
          }
        });
      });
    }
  );

  // Replace ambient sky cruisers with real helicopters, aircraft, drones & DBSBT craft
  const skyFiles: readonly string[] = [
    GLB_MANIFEST.dbsbt,
    GLB_MANIFEST.helicopter,
    GLB_MANIFEST.airliner,
    GLB_MANIFEST.blimp,
    GLB_MANIFEST.jetFighter,
    GLB_MANIFEST.propPlane,
    GLB_MANIFEST.biplane,
    GLB_MANIFEST.glider,
    GLB_MANIFEST.hotAirBalloon,
    GLB_MANIFEST.drone,
    GLB_MANIFEST.cyberDrone,
    GLB_MANIFEST.spaceFighter,
    GLB_MANIFEST.spaceShuttle,
    GLB_MANIFEST.flyingSaucer,
  ];
  skyCruisers.forEach((sc, idx) => {
    const filename = skyFiles[idx % skyFiles.length];
    void loadGlbModel(filename).then((src) => {
      if (disposed || !src) return;
      const { targetLengthM } = detectGlbRole(filename);
      sc.mesh.children.forEach((c) => {
        c.visible = false;
      });
      const { group: aircraft } = normalizeGlbClone(src, {
        targetLengthM,
        yawOffsetRad: getGlbForwardYawOffset(filename),
        alignBottomToZero: false,
        castShadow: false,
        receiveShadow: false,
      });
      aircraft.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.userData.sharedGlbAsset = true;
        }
      });
      sc.mesh.add(aircraft);
    });
  });

  let activeCount = initialCount;
  let roadBlockZones: Array<{ x: number; z: number; radius: number }> = [];

  const setActiveCount = (count: number) => {
    activeCount = Math.max(0, Math.min(maxPool, count));
    cars.forEach((c, idx) => {
      c.mesh.visible = idx < activeCount;
    });
  };

  const update = (dt: number, playerPos: THREE.Vector3) => {
    strobeClock += dt;
    honkCooldown = Math.max(0, honkCooldown - dt);
    const flash = Math.floor(strobeClock * (pursuitLevel >= 4 ? 10 : 6)) % 2 === 0;
    policeRedMat.color.setHex(flash ? 0xff2222 : 0x550000);
    policeBlueMat.color.setHex(flash ? 0x001a66 : 0x3b82f6);

    for (let i = 0; i < activeCount; i++) {
      const c = cars[i];
      const chaseBoost = pursuitLevel >= 4 ? 2.15 : pursuitLevel >= 2 ? 1.8 : 1.55;
      let targetSpeed = c.isPolice && pursuitActive ? c.maxSpeed * chaseBoost : c.maxSpeed;

      // Police ignore red lights when actively pursuing a wanted driver
      if (!(c.isPolice && pursuitActive)) {
        for (const rc of ROAD_COORDS) {
          const distToCenter = (rc - c.pos) * c.dir;
          if (distToCenter > 13 && distToCenter < 22) {
            const ix = c.axis === 'z' ? c.laneCoord : rc;
            const iz = c.axis === 'x' ? c.laneCoord : rc;
            const phase = city.getTrafficLightPhase(ix, iz);
            const canGo = c.axis === 'z' ? phase.nsGreen : phase.ewGreen;
            if (!canGo) {
              targetSpeed = 0;
            }
            break;
          }
        }
      } else {
        // Flip patrol direction toward player along its road corridor during pursuit
        const pAlong = c.axis === 'z' ? playerPos.z : playerPos.x;
        const delta = pAlong - c.pos;
        if (Math.abs(delta) > 18) {
          const desiredDir: 1 | -1 = delta > 0 ? 1 : -1;
          if (desiredDir !== c.dir) {
            c.dir = desiredDir;
            c.mesh.rotation.y =
              c.axis === 'z' ? (c.dir === 1 ? Math.PI : 0) : c.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
          }
        }
      }

      // Check car ahead in same lane
      for (let j = 0; j < activeCount; j++) {
        if (i === j) continue;
        const other = cars[j];
        if (other.axis === c.axis && other.dir === c.dir && Math.abs(other.laneCoord - c.laneCoord) < 1.5) {
          const gap = (other.pos - c.pos) * c.dir;
          if (gap > 0 && gap < 14) {
            targetSpeed = gap < 8.5 ? 0 : Math.min(targetSpeed, other.speed);
          }
        }
      }

      // Yield for player if player is right ahead on same lane at street level
      if (playerPos.y < 3.5 && !(c.isPolice && pursuitActive)) {
        const px = c.axis === 'z' ? playerPos.x : playerPos.z;
        const py = c.axis === 'z' ? playerPos.z : playerPos.x;
        if (Math.abs(px - c.laneCoord) < 2.8) {
          const gap = (py - c.pos) * c.dir;
          if (gap > 0 && gap < 14) {
            targetSpeed = 0;
            if (gap < 11.5 && honkCooldown <= 0 && honkCb) {
              honkCooldown = 4.5 + Math.random() * 2.5;
              honkCb();
            }
          }
        }
      }

      // Pause & queue smoothly before active Protest / Accident barricades
      if (!c.isAmbulance && !(c.isPolice && pursuitActive) && roadBlockZones.length > 0) {
        const cx = c.axis === 'z' ? c.laneCoord : c.pos;
        const cz = c.axis === 'x' ? c.laneCoord : c.pos;
        for (const bz of roadBlockZones) {
          const dBlock = Math.hypot(cx - bz.x, cz - bz.z);
          if (dBlock < bz.radius + 9) {
            targetSpeed = 0;
            if (honkCooldown <= 0 && Math.hypot(cx - playerPos.x, cz - playerPos.z) < 60 && honkCb) {
              honkCooldown = 5.5 + Math.random() * 3;
              honkCb();
            }
            break;
          }
        }
      }

      c.speed += (targetSpeed - c.speed) * Math.min(1, dt * 4.5);
      c.pos += c.speed * c.dir * dt;

      if (c.pos > 395) c.pos = -395;
      if (c.pos < -395) c.pos = 395;

      const x = c.axis === 'z' ? c.laneCoord : c.pos;
      const z = c.axis === 'x' ? c.laneCoord : c.pos;
      const deckY = city.getGroundHeight(x, z, c.mesh.position.y + 1.5);
      c.mesh.position.set(x, deckY, z);
    }

    // Update dispatched 108 Ambulance rushing to an accident spot
    if (ambulanceTarget) {
      ambulanceTarget.timer -= dt;
      const ambCar = cars.find((c) => c.isAmbulance);
      if (ambCar) {
        const dx = ambulanceTarget.x - ambCar.mesh.position.x;
        const dz = ambulanceTarget.z - ambCar.mesh.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 6.5) {
          const step = Math.min(d, dt * 22);
          ambCar.mesh.position.x += (dx / d) * step;
          ambCar.mesh.position.z += (dz / d) * step;
          ambCar.mesh.position.y = city.getGroundHeight(ambCar.mesh.position.x, ambCar.mesh.position.z, 2);
          ambCar.mesh.rotation.y = Math.atan2(-dx, -dz);
          ambCar.mesh.visible = true;
        }
      }
      if (ambulanceTarget.timer <= 0) ambulanceTarget = null;
    }

    // Update sky traffic
    for (const sc of skyCruisers) {
      sc.pos += sc.speed * sc.dir * dt;
      if (sc.pos > 440) sc.pos = -440;
      if (sc.pos < -440) sc.pos = 440;
      if (sc.axis === 'z') {
        sc.mesh.position.set(sc.laneCoord, sc.altitude, sc.pos);
      } else {
        sc.mesh.position.set(sc.pos, sc.altitude, sc.laneCoord);
      }
    }
  };

  const checkPlayerCollision = (playerPos: THREE.Vector3, radius: number) => {
    for (let i = 0; i < activeCount; i++) {
      const c = cars[i];
      const dy = Math.abs(playerPos.y - c.mesh.position.y);
      if (dy > 2.1) continue;
      const dx = playerPos.x - c.mesh.position.x;
      const dz = playerPos.z - c.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      const minSep = radius + c.hitRadius;
      if (dist < minSep && dist > 0.001) {
        return {
          hit: true,
          nx: dx / dist,
          nz: dz / dist,
          relSpeed: c.speed + 8,
        };
      }
    }
    return { hit: false, nx: 0, nz: 0, relSpeed: 0 };
  };

  const getNearestPoliceDist = (playerPos: THREE.Vector3): number => {
    let best = Infinity;
    for (let i = 0; i < activeCount; i++) {
      const c = cars[i];
      if (!c.isPolice || !c.mesh.visible) continue;
      const d = Math.hypot(playerPos.x - c.mesh.position.x, playerPos.z - c.mesh.position.z);
      if (d < best) best = d;
    }
    return best;
  };

  const getPolicePositions = (): Array<{ x: number; z: number }> => {
    const out: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < activeCount; i++) {
      const c = cars[i];
      if (c.isPolice && c.mesh.visible) {
        out.push({ x: c.mesh.position.x, z: c.mesh.position.z });
      }
    }
    return out;
  };

  return {
    group,
    cars,
    update,
    setActiveCount,
    setPursuitMode: (active: boolean, level = 0) => {
      pursuitActive = active;
      pursuitLevel = active ? Math.max(1, level) : 0;
    },
    get onBlockedHonk() {
      return honkCb;
    },
    set onBlockedHonk(fn: (() => void) | undefined) {
      honkCb = fn;
    },
    getNearestPoliceDist,
    getPolicePositions,
    setRoadBlockZones: (zones) => {
      roadBlockZones = zones;
    },
    dispatchAmbulanceTo: (x: number, z: number) => {
      ambulanceTarget = { x, z, timer: 24 };
      const ambCar = cars.find((c) => c.isAmbulance);
      if (ambCar) {
        const ang = Math.atan2(z, x);
        ambCar.mesh.position.set(x + Math.cos(ang + 1.2) * 58, 0.08, z + Math.sin(ang + 1.2) * 58);
        ambCar.mesh.visible = true;
      }
    },
    checkPlayerCollision,
    dispose: () => {
      disposed = true;
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && !obj.userData?.sharedGlbAsset) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      disposableTexs.forEach((t) => t.dispose());
      ambSideMat.dispose();
      busBoardMat.dispose();
      autoPlateMat.dispose();
      autoYellowMat.dispose();
      autoGreenMat.dispose();
      autoBlackMat.dispose();
      busGreenMat.dispose();
      busCreamMat.dispose();
      truckCabMat.dispose();
      truckCargoMat.dispose();
      truckWoodMat.dispose();
      deliveryWhiteMat.dispose();
      deliveryStripeMat.dispose();
      bikeRedMat.dispose();
      scooterTealMat.dispose();
      riderShirtMat.dispose();
      riderShirtAltMat.dispose();
      riderHelmetMat.dispose();
      riderSkinMat.dispose();
      chromeMat.dispose();
      headlampMat.dispose();
      tailGlowMat.dispose();
      glassDarkMat.dispose();
      policeRedMat.dispose();
      policeBlueMat.dispose();
      wheelBlackMat.dispose();
      wheelWellMat.dispose();
      trafficShadowMat.dispose();
      trafficConeMat.dispose();
      trafficConeGeo.dispose();
      skyBodyMat.dispose();
      skyGlowMat.dispose();
      skyTailMat.dispose();
      scene.remove(group);
    },
  };
}
