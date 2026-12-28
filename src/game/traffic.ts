import * as THREE from 'three';
import { CityWorld, ROAD_COORDS } from './city';
import { createTrafficCar } from './vehicle';

interface RoadCar {
  mesh: THREE.Group;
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
  setPursuitMode: (active: boolean) => void;
  getNearestPoliceDist: (playerPos: THREE.Vector3) => number;
  getPolicePositions: () => Array<{ x: number; z: number }>;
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

export function createTrafficSystem(scene: THREE.Scene, city: CityWorld, initialCount: number): TrafficSystem {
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
  const glassDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.6 });
  const policeRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const policeBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const wheelBlackMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });

  const createAutoRickshaw = () => {
    const g = new THREE.Group();
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 2.55), autoBlackMat);
    lower.position.y = 0.62;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.85, 2.1), autoYellowMat);
    canopy.position.set(0, 1.38, 0.18);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.62, 0.12), glassDarkMat);
    shield.position.set(0, 1.28, -0.95);
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headlampMat);
    light.position.set(0, 0.76, -1.29);
    g.add(lower, canopy, shield, light);
    const wGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10);
    wGeo.rotateZ(Math.PI / 2);
    const wf = new THREE.Mesh(wGeo, wheelBlackMat);
    wf.position.set(0, 0.28, -1.0);
    const wbl = new THREE.Mesh(wGeo, wheelBlackMat);
    wbl.position.set(-0.68, 0.28, 0.88);
    const wbr = new THREE.Mesh(wGeo, wheelBlackMat);
    wbr.position.set(0.68, 0.28, 0.88);
    g.add(wf, wbl, wbr);
    return g;
  };

  const createCityBus = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.5, 8.2), busGreenMat);
    body.position.y = 1.65;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 8.25), busCreamMat);
    stripe.position.y = 2.05;
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.78, 7.1), glassDarkMat);
    win.position.y = 2.15;
    const frontLight = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 0.1), headlampMat);
    frontLight.position.set(0, 0.85, -4.12);
    g.add(body, stripe, win, frontLight);
    const wGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.28, 10);
    wGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-1.24, -2.5],
      [1.24, -2.5],
      [-1.24, 2.4],
      [1.24, 2.4],
    ]) {
      const wh = new THREE.Mesh(wGeo, wheelBlackMat);
      wh.position.set(wx, 0.46, wz);
      g.add(wh);
    }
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
    return g;
  };

  const createDeliveryVan = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.98, 1.95, 4.35), deliveryWhiteMat);
    body.position.y = 1.35;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.32, 4.38), deliveryStripeMat);
    stripe.position.y = 1.15;
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.68, 0.1), glassDarkMat);
    wind.position.set(0, 1.72, -2.18);
    const lights = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 0.08), headlampMat);
    lights.position.set(0, 0.78, -2.2);
    g.add(body, stripe, wind, lights);
    const wGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.22, 10);
    wGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-0.98, -1.35],
      [0.98, -1.35],
      [-0.98, 1.35],
      [0.98, 1.35],
    ]) {
      const wh = new THREE.Mesh(wGeo, wheelBlackMat);
      wh.position.set(wx, 0.36, wz);
      g.add(wh);
    }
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
    return g;
  };

  const createPoliceSUV = () => {
    const g = createTrafficCar(0xf8fafc, 'suv');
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
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.25, 5.0), deliveryWhiteMat);
    body.position.y = 1.42;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.36, 5.05), policeRedMat);
    stripe.position.y = 1.25;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.72, 0.22), policeRedMat);
    crossV.position.set(0, 1.78, 0.6);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.35), policeRedMat);
    barL.position.set(-0.35, 2.66, -1.2);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.35), policeBlueMat);
    barR.position.set(0.35, 2.66, -1.2);
    g.add(body, stripe, crossV, barL, barR);
    return g;
  };

  let strobeClock = 0;
  let pursuitActive = false;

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
    let hitRadius = 2.15;
    if (isPolice) {
      mesh = createPoliceSUV();
    } else if (isAmbulance) {
      mesh = createAmbulance();
      hitRadius = 2.4;
    } else if (isBike) {
      mesh = createMotorcycle();
      hitRadius = 1.05;
    } else if (isScooter) {
      mesh = createScooter();
      hitRadius = 1.0;
    } else if (isAuto) {
      mesh = createAutoRickshaw();
      hitRadius = 1.5;
    } else if (isBus) {
      mesh = createCityBus();
      hitRadius = 3.2;
    } else if (isTruck) {
      mesh = createIndianTruck();
      hitRadius = 3.1;
    } else if (isDelivery) {
      mesh = createDeliveryVan();
      hitRadius = 2.35;
    } else {
      const color = CAR_COLORS[i % CAR_COLORS.length];
      const bodyType = i % 5 === 0 ? 'van' : i % 3 === 0 ? 'suv' : 'sedan';
      mesh = createTrafficCar(color, bodyType);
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

    const car: RoadCar = { mesh, axis, dir, laneCoord, pos, speed: maxSpeed, maxSpeed, isPolice, isAmbulance, hitRadius };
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

  for (let i = 0; i < 8; i++) {
    const cg = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 4.6), skyBodyMat);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 2.2), skyGlowMat);
    canopy.position.set(0, 0.42, -0.2);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.14), skyTailMat);
    tail.position.set(0, 0.05, 2.32);
    cg.add(hull, canopy, tail);

    const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    const alt = 58 + (i % 4) * 26;
    const laneCoord = ROAD_COORDS[(i * 2 + 1) % ROAD_COORDS.length];
    const pos = -380 + i * 95;
    cg.rotation.y = axis === 'z' ? (dir === 1 ? Math.PI : 0) : dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    group.add(cg);

    skyCruisers.push({ mesh: cg, axis, dir, altitude: alt, laneCoord, pos, speed: 32 + (i % 3) * 11 });
  }

  let activeCount = initialCount;

  const setActiveCount = (count: number) => {
    activeCount = Math.max(0, Math.min(maxPool, count));
    cars.forEach((c, idx) => {
      c.mesh.visible = idx < activeCount;
    });
  };

  const update = (dt: number, playerPos: THREE.Vector3) => {
    strobeClock += dt;
    const flash = Math.floor(strobeClock * 6) % 2 === 0;
    policeRedMat.color.setHex(flash ? 0xff2222 : 0x550000);
    policeBlueMat.color.setHex(flash ? 0x001a66 : 0x3b82f6);

    for (let i = 0; i < activeCount; i++) {
      const c = cars[i];
      let targetSpeed = c.isPolice && pursuitActive ? c.maxSpeed * 1.65 : c.maxSpeed;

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
    setPursuitMode: (active: boolean) => {
      pursuitActive = active;
    },
    getNearestPoliceDist,
    getPolicePositions,
    checkPlayerCollision,
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      autoYellowMat.dispose();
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
      skyBodyMat.dispose();
      skyGlowMat.dispose();
      skyTailMat.dispose();
      scene.remove(group);
    },
  };
}
