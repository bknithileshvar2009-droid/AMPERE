import * as THREE from 'three';
import { BlockedZone, MapMarker } from './types';

export interface LiveEventsController {
  group: THREE.Group;
  update: (
    dt: number,
    time: number,
    playerPos: THREE.Vector3,
    wantedLevel: number
  ) => void;
  getVipAlert: (playerPos: THREE.Vector3) => { label: string; x: number; z: number } | null;
  getAccidentBlockedZone: () => BlockedZone | null;
  getMarkers: () => MapMarker[];
  isNearVipArea: (playerPos: THREE.Vector3) => boolean;
  dispose: () => void;
}

const INTERSECTION_SPOTS: [number, number][] = [
  [-120, -120],
  [120, -120],
  [120, 120],
  [-120, 120],
  [0, 120],
  [-240, 0],
];

function createBannerTex(title: string, bg: string, fg: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 82, 256, 14);
  ctx.fillStyle = fg;
  ctx.font = 'bold 24px Oxanium, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 56);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createLiveEventsController(
  scene: THREE.Scene,
  onAccidentStart?: (x: number, z: number) => void
): LiveEventsController {
  const group = new THREE.Group();
  scene.add(group);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const darkMat = regMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }));
  const chromeMat = regMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }));
  const sirenRedMat = regMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const sirenBlueMat = regMat(new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  const hazardMat = regMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));

  // ============================================================================
  // 1. MOVING POLITICAL ROADSHOWS (TVK Vijay & DMK Convoys)
  // ============================================================================
  const buildRoadshowTruck = (label: string, primaryHex: number, bgCss: string, accentCss: string) => {
    const truck = new THREE.Group();
    const hull = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(2.8, 2.2, 6.8)),
      regMat(new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.4 }))
    );
    hull.position.y = 1.45;
    const deck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.6, 0.22, 4.2)), darkMat);
    deck.position.set(0, 2.65, 0.6);

    const bTex = createBannerTex(label, bgCss, '#ffffff', accentCss);
    texs.push(bTex);
    const bMat = regMat(new THREE.MeshBasicMaterial({ map: bTex, side: THREE.DoubleSide }));
    for (const sx of [-1.42, 1.42]) {
      const sideBanner = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(5.6, 1.6)), bMat);
      sideBanner.rotation.y = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
      sideBanner.position.set(sx, 1.5, 0);
      truck.add(sideBanner);
    }

    // Leader standing & waving on roof podium
    const leader = new THREE.Group();
    const shirt = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.55, 0.9, 0.34)),
      regMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }))
    );
    shirt.position.y = 1.1;
    const head = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.22, 10, 10)),
      regMat(new THREE.MeshStandardMaterial({ color: 0xc68642 }))
    );
    head.position.y = 1.78;
    const arm = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.16, 0.58, 0.16)), darkMat);
    arm.position.set(0.36, 1.55, 0);
    arm.rotation.z = -0.6;
    leader.add(shirt, head, arm);
    leader.position.set(0, 2.75, 0.6);
    truck.add(hull, deck, leader);

    // Wheels
    for (const [wx, wz] of [
      [-1.3, -2.2],
      [1.3, -2.2],
      [-1.3, 2.2],
      [1.3, 2.2],
    ]) {
      const w = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.32, 12)), darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.46, wz);
      truck.add(w);
    }
    group.add(truck);
    return { truck, arm };
  };

  const tvkConvoy = buildRoadshowTruck('VIJAY TVK ROADSHOW · LIVE', 0xb91c1c, '#7f1d1d', '#facc15');
  const dmkConvoy = buildRoadshowTruck('DMK ROADSHOW · TRICHY', 0x111827, '#111827', '#ef4444');

  // ============================================================================
  // 2. PM MODI VIP BLACK-SUV CONVOY + MARINA GRAND HOTEL BALCONY WAVE
  // ============================================================================
  const vipConvoyGroup = new THREE.Group();
  const blackSuvMat = regMat(new THREE.MeshPhysicalMaterial({ color: 0x0b0e14, metalness: 0.85, roughness: 0.16, clearcoat: 1 }));
  for (let i = 0; i < 3; i++) {
    const suv = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.05, 1.25, 4.9)), blackSuvMat);
    suv.position.set(0, 0.82, i * 8.2);
    const beaconL = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.28, 0.12, 0.18)), sirenRedMat);
    beaconL.position.set(-0.35, 1.52, i * 8.2 - 0.5);
    const beaconR = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.28, 0.12, 0.18)), sirenBlueMat);
    beaconR.position.set(0.35, 1.52, i * 8.2 - 0.5);
    vipConvoyGroup.add(suv, beaconL, beaconR);
  }
  group.add(vipConvoyGroup);

  // Balcony VIP waving at Marina Grand 5-Star Hotel (-180, 6.25, 208)
  const balconyVip = new THREE.Group();
  const vipKurta = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.54, 0.9, 0.32)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7 }))
  );
  vipKurta.position.y = 1.0;
  const vipVest = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.56, 0.65, 0.34)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xf97316 }))
  );
  vipVest.position.y = 1.08;
  const vipHead = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(0.21, 10, 10)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xd9a066 }))
  );
  vipHead.position.y = 1.66;
  const vipArm = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.15, 0.56, 0.15)), vipKurta.material);
  vipArm.position.set(0.36, 1.48, 0);
  balconyVip.add(vipKurta, vipVest, vipHead, vipArm);
  balconyVip.position.set(-180, 6.25, 207.2);
  group.add(balconyVip);

  // ============================================================================
  // 3. PERIODIC DYNAMIC ROAD ACCIDENTS + CONES + SMOKE + BYSTANDERS
  // ============================================================================
  const accidentGroup = new THREE.Group();
  accidentGroup.visible = false;
  group.add(accidentGroup);

  const accCarA = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(1.85, 0.95, 4.1)),
    regMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6, roughness: 0.35 }))
  );
  accCarA.position.set(-1.3, 0.55, 0);
  accCarA.rotation.y = 0.45;
  const accCarB = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(1.9, 1.05, 4.3)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.35 }))
  );
  accCarB.position.set(1.4, 0.6, -0.8);
  accCarB.rotation.y = -0.55;
  const hazardL = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.35, 0.16, 0.16)), hazardMat);
  hazardL.position.set(-1.3, 1.1, 0);
  const hazardR = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.35, 0.16, 0.16)), hazardMat);
  hazardR.position.set(1.4, 1.18, -0.8);
  accidentGroup.add(accCarA, accCarB, hazardL, hazardR);

  const coneMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 }));
  const coneGeo = regGeo(new THREE.ConeGeometry(0.24, 0.62, 8));
  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * Math.PI * 2;
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(Math.cos(a) * 5.2, 0.31, Math.sin(a) * 5.2);
    accidentGroup.add(cone);
  }
  const smokeMat = regMat(
    new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.48, depthWrite: false })
  );
  const smokePuffs: THREE.Mesh[] = [];
  for (let s = 0; s < 5; s++) {
    const puff = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.55, 8, 8)), smokeMat);
    puff.position.set((s - 2) * 0.28, 1.2 + s * 0.5, -0.3);
    accidentGroup.add(puff);
    smokePuffs.push(puff);
  }
  // 16 instanced onlookers around accident
  const bystanderInst = new THREE.InstancedMesh(
    regGeo(new THREE.BoxGeometry(0.42, 1.5, 0.28)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 })),
    16
  );
  const dummy = new THREE.Object3D();
  for (let b = 0; b < 16; b++) {
    const a = (b / 16) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 6.8, 0.75, Math.sin(a) * 6.8);
    dummy.rotation.y = -a;
    dummy.updateMatrix();
    bystanderInst.setMatrixAt(b, dummy.matrix);
  }
  bystanderInst.instanceMatrix.needsUpdate = true;
  accidentGroup.add(bystanderInst);

  let accidentActive = false;
  let accidentTimer = 18; // first accident triggers cleanly 18s after start
  let accidentSpotIdx = 0;
  let currentAccidentPos = { x: -120, z: -120 };

  // ============================================================================
  // 4. 5-STAR SINGAM POLICE HELICOPTER + VOLUMETRIC SEARCHLIGHT CONE
  // ============================================================================
  const chopper = new THREE.Group();
  chopper.visible = false;
  const fuse = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.6, 1.35, 4.4)), darkMat);
  const tailBoom = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.35, 0.42, 3.6)), darkMat);
  tailBoom.position.set(0, 0.25, 3.5);
  const rotor = new THREE.Group();
  rotor.position.set(0, 0.95, 0);
  const rBlade1 = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.2, 0.05, 0.22)), chromeMat);
  const rBlade2 = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.22, 0.05, 7.2)), chromeMat);
  rotor.add(rBlade1, rBlade2);
  const spotlightCone = new THREE.Mesh(
    regGeo(new THREE.ConeGeometry(8.5, 34, 18, 1, true)),
    regMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    )
  );
  spotlightCone.position.set(0, -17.5, -1.2);
  chopper.add(fuse, tailBoom, rotor, spotlightCone);
  group.add(chopper);

  return {
    group,
    update: (dt, time, playerPos, wantedLevel) => {
      const flash = Math.floor(time * 8) % 2 === 0;
      sirenRedMat.color.setHex(flash ? 0xff2222 : 0x550000);
      sirenBlueMat.color.setHex(flash ? 0x001a66 : 0x38bdf8);
      hazardMat.color.setHex(Math.floor(time * 4) % 2 === 0 ? 0xf59e0b : 0x451a03);

      // 1. TVK Roadshow loops along x = +-120, z = +-120 rectangle
      const t1 = (time * 0.08) % (Math.PI * 2);
      const tvkX = Math.cos(t1) * 120;
      const tvkZ = Math.sin(t1) * 120;
      tvkConvoy.truck.position.set(tvkX, 0.1, tvkZ);
      tvkConvoy.truck.rotation.y = Math.atan2(Math.sin(t1), -Math.cos(t1));
      tvkConvoy.arm.rotation.z = -0.5 + Math.sin(time * 6) * 0.35;

      // 2. DMK Roadshow patrols outer avenue
      const t2 = (time * 0.065 + 2.5) % (Math.PI * 2);
      const dmkX = Math.cos(t2) * 240;
      const dmkZ = Math.sin(t2) * 240;
      dmkConvoy.truck.position.set(dmkX, 0.1, dmkZ);
      dmkConvoy.truck.rotation.y = Math.atan2(Math.sin(t2), -Math.cos(t2));
      dmkConvoy.arm.rotation.z = -0.5 + Math.cos(time * 5.5) * 0.35;

      // 3. PM Modi VIP Convoy shuttles back & forth near Marina Grand (-180, 202..0)
      const vipT = (Math.sin(time * 0.14) + 1) * 0.5;
      const vipZ = THREE.MathUtils.lerp(-80, 178, vipT);
      vipConvoyGroup.position.set(-180, 0.1, vipZ);
      vipConvoyGroup.rotation.y = Math.cos(time * 0.14) >= 0 ? Math.PI : 0;
      vipArm.rotation.z = -0.55 + Math.sin(time * 5) * 0.4;

      // 4. Periodic Dynamic Road Accidents + 108 Ambulance dispatch
      accidentTimer -= dt;
      if (accidentTimer <= 0) {
        if (!accidentActive) {
          accidentActive = true;
          accidentTimer = 45;
          const [ax, az] = INTERSECTION_SPOTS[accidentSpotIdx % INTERSECTION_SPOTS.length];
          accidentSpotIdx++;
          currentAccidentPos = { x: ax, z: az };
          accidentGroup.position.set(ax, 0.05, az);
          accidentGroup.visible = true;
          onAccidentStart?.(ax, az);
        } else {
          accidentActive = false;
          accidentTimer = 35;
          accidentGroup.visible = false;
        }
      }
      if (accidentActive) {
        smokePuffs.forEach((p, idx) => {
          p.position.y = 1.1 + ((time * 1.8 + idx * 0.45) % 2.4);
          p.scale.setScalar(0.8 + ((time * 1.2 + idx * 0.3) % 1.2));
        });
      }

      // 5. 5-Star Singam Police Helicopter
      if (wantedLevel >= 5) {
        chopper.visible = true;
        const orbAng = time * 0.65;
        chopper.position.set(
          playerPos.x + Math.cos(orbAng) * 18,
          playerPos.y + 32,
          playerPos.z + Math.sin(orbAng) * 18
        );
        chopper.lookAt(playerPos.x, playerPos.y + 12, playerPos.z);
        rotor.rotation.y += dt * 28;
      } else {
        chopper.visible = false;
      }
    },
    getVipAlert: (playerPos) => {
      const distVip = Math.hypot(playerPos.x - vipConvoyGroup.position.x, playerPos.z - vipConvoyGroup.position.z);
      if (distVip < 95) {
        return {
          label: 'PM VIP Convoy · Escort Active near Marina Grand',
          x: vipConvoyGroup.position.x,
          z: vipConvoyGroup.position.z,
        };
      }
      const distTvk = Math.hypot(playerPos.x - tvkConvoy.truck.position.x, playerPos.z - tvkConvoy.truck.position.z);
      if (distTvk < 95) {
        return {
          label: 'Vijay TVK Roadshow Convoy Passing Nearby',
          x: tvkConvoy.truck.position.x,
          z: tvkConvoy.truck.position.z,
        };
      }
      return null;
    },
    getAccidentBlockedZone: () => {
      if (!accidentActive) return null;
      return {
        id: 'live_accident_zone',
        label: 'Road Accident · 108 Ambulance Dispatched',
        x: currentAccidentPos.x,
        z: currentAccidentPos.z,
        radius: 10.5,
        kind: 'accident',
      };
    },
    getMarkers: () => {
      const list: MapMarker[] = [
        {
          x: vipConvoyGroup.position.x,
          z: vipConvoyGroup.position.z,
          kind: 'event',
          discovered: true,
          label: 'PM VIP Convoy',
        },
        {
          x: tvkConvoy.truck.position.x,
          z: tvkConvoy.truck.position.z,
          kind: 'event',
          discovered: true,
          label: 'TVK Roadshow',
        },
      ];
      if (accidentActive) {
        list.push({
          x: currentAccidentPos.x,
          z: currentAccidentPos.z,
          kind: 'accident',
          discovered: true,
          label: 'Road Accident · 108',
        });
      }
      return list;
    },
    isNearVipArea: (playerPos) =>
      Math.hypot(playerPos.x - vipConvoyGroup.position.x, playerPos.z - vipConvoyGroup.position.z) < 28 ||
      Math.hypot(playerPos.x - tvkConvoy.truck.position.x, playerPos.z - tvkConvoy.truck.position.z) < 22,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
      scene.remove(group);
    },
  };
}
