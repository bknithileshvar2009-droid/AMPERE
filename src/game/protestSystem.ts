import * as THREE from 'three';
import { BlockedZone } from './types';

export interface ProtestController {
  group: THREE.Group;
  update: (
    dt: number,
    time: number,
    playerPos: THREE.Vector3
  ) => void;
  getActiveProtest: () => { locationName: string; x: number; z: number; radius: number } | null;
  getBlockedZone: () => BlockedZone | null;
  getProximityChantLevel: (playerPos: THREE.Vector3) => number;
  evaluateDisturbance: (
    playerPos: THREE.Vector3,
    isWalking: boolean,
    isHonking: boolean,
    speedMs: number,
    dt: number
  ) => { shouldEscalateWanted: boolean; targetStars: number; reason: string | null };
  dispose: () => void;
}

const PROTEST_SITES = [
  { name: 'TN Secretariat Gate', x: 300, z: -60 },
  { name: 'Main City Junction', x: 0, z: -120 },
  { name: 'Central Bus Stand', x: -170, z: 445 },
  { name: 'Emerald Central Park', x: -180, z: 0 },
];

function createPlacardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fefce8';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 26px "Noto Sans Tamil", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('நீதி வேண்டும்!', 128, 52);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px Oxanium, sans-serif';
  ctx.fillText('PUBLIC RALLY · PEACE', 128, 96);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createObVanTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Oxanium, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TAMIL NEWS · LIVE OB VAN', 128, 18);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px Oxanium, sans-serif';
  ctx.fillText('BREAKING COVERAGE', 128, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createProtestSystem(scene: THREE.Scene): ProtestController {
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

  // GPU-animated InstancedMesh Crowd (144 protesters holding Tamil/English placards!)
  const CROWD_COUNT = 144;
  const uTime = { value: 0 };

  const bodyGeo = regGeo(new THREE.BoxGeometry(0.46, 1.48, 0.3));
  bodyGeo.translate(0, 0.74, 0);
  const bodyMat = regMat(new THREE.MeshLambertMaterial({ color: 0xffffff }));
  bodyMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float ph = float(gl_InstanceID) * 0.43;
        transformed.y += abs(sin(uTime * 5.2 + ph)) * 0.18 * step(0.15, position.y);`
      );
  };
  const crowdBodies = new THREE.InstancedMesh(bodyGeo, bodyMat, CROWD_COUNT);
  crowdBodies.frustumCulled = false;

  const placardTex = createPlacardTexture();
  texs.push(placardTex);
  const placardGeo = regGeo(new THREE.PlaneGeometry(0.85, 0.46));
  placardGeo.translate(0, 2.05, 0);
  const placardMat = regMat(new THREE.MeshBasicMaterial({ map: placardTex, side: THREE.DoubleSide }));
  placardMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float ph = float(gl_InstanceID) * 0.43;
        transformed.y += abs(sin(uTime * 6.0 + ph)) * 0.34;`
      );
  };
  const placardInst = new THREE.InstancedMesh(placardGeo, placardMat, 72);
  placardInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const shirtHexes = [0xf8fafc, 0xef4444, 0xfacc15, 0x38bdf8, 0x22c55e, 0xf97316, 0xe2e8f0];
  let pIdx = 0;
  for (let i = 0; i < CROWD_COUNT; i++) {
    const ring = 2.6 + (i % 6) * 1.45;
    const ang = (i / CROWD_COUNT) * Math.PI * 2 + (i % 3) * 0.2;
    dummy.position.set(Math.cos(ang) * ring, 0.08, Math.sin(ang) * ring);
    dummy.rotation.set(0, -ang + Math.PI / 2, 0);
    dummy.updateMatrix();
    crowdBodies.setMatrixAt(i, dummy.matrix);
    col.setHex(shirtHexes[i % shirtHexes.length]);
    crowdBodies.setColorAt(i, col);
    if (i % 2 === 0 && pIdx < 72) {
      placardInst.setMatrixAt(pIdx, dummy.matrix);
      pIdx++;
    }
  }
  crowdBodies.instanceMatrix.needsUpdate = true;
  if (crowdBodies.instanceColor) crowdBodies.instanceColor.needsUpdate = true;
  placardInst.instanceMatrix.needsUpdate = true;
  group.add(crowdBodies, placardInst);

  // Metal Barricades + Cones + Megaphone Speaker Stand + News OB Van + Singam Police Jeeps
  const steelMat = regMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.3 }));
  const coneMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 }));
  const policeBodyMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.4, roughness: 0.35 }));
  const sirenRedMat = regMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const sirenBlueMat = regMat(new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));

  for (let b = 0; b < 8; b++) {
    const ang = (b / 8) * Math.PI * 2;
    const bar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.6, 1.05, 0.14)), steelMat);
    bar.position.set(Math.cos(ang) * 12.2, 0.52, Math.sin(ang) * 12.2);
    bar.rotation.y = -ang + Math.PI / 2;
    const cone = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.24, 0.62, 8)), coneMat);
    cone.position.set(Math.cos(ang) * 13.6, 0.31, Math.sin(ang) * 13.6);
    group.add(bar, cone);
  }

  // Megaphone Speaker Stand in center
  const megaPole = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.08, 0.12, 2.8, 8)), steelMat);
  megaPole.position.set(0, 1.4, 0);
  const megaHorn = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.45, 0.7, 10)), steelMat);
  megaHorn.rotation.x = Math.PI / 2;
  megaHorn.position.set(0, 2.75, 0.28);
  group.add(megaPole, megaHorn);

  // News Channel OB Van at edge
  const obTex = createObVanTexture();
  texs.push(obTex);
  const obVan = new THREE.Group();
  const vanHull = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(2.2, 2.1, 4.9)),
    regMat(new THREE.MeshBasicMaterial({ map: obTex }))
  );
  vanHull.position.y = 1.25;
  const satDish = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.65, 0.4, 12)), steelMat);
  satDish.position.set(0, 2.65, -0.5);
  satDish.rotation.x = -0.6;
  obVan.add(vanHull, satDish);
  obVan.position.set(-14.5, 0.08, -8.5);
  obVan.rotation.y = 0.45;
  group.add(obVan);

  // 2 Singam Police Patrol Jeeps keeping order at opposite edges
  for (const [jx, jz, rotY] of [
    [13.5, 8.2, -0.8],
    [-12.5, 11.2, 0.75],
  ]) {
    const jeep = new THREE.Group();
    const jHull = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.9, 1.2, 4.2)), policeBodyMat);
    jHull.position.y = 0.8;
    const beaconR = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.36, 0.14, 0.2)), sirenRedMat);
    beaconR.position.set(-0.28, 1.48, 0);
    const beaconB = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.36, 0.14, 0.2)), sirenBlueMat);
    beaconB.position.set(0.28, 1.48, 0);
    jeep.add(jHull, beaconR, beaconB);
    jeep.position.set(jx, 0.08, jz);
    jeep.rotation.y = rotY;
    group.add(jeep);
  }

  let siteIdx = 0;
  let active = true;
  let phaseTimer = 85;
  let honkAccum = 0;
  let currentSite = PROTEST_SITES[0];
  group.position.set(currentSite.x, 0, currentSite.z);

  return {
    group,
    update: (dt, time, _playerPos) => {
      uTime.value = time;
      const flash = Math.floor(time * 7) % 2 === 0;
      sirenRedMat.color.setHex(flash ? 0xff2222 : 0x550000);
      sirenBlueMat.color.setHex(flash ? 0x001a66 : 0x3b82f6);

      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        if (active) {
          active = false;
          group.visible = false;
          phaseTimer = 25; // quiet window before relocating protest
        } else {
          siteIdx = (siteIdx + 1) % PROTEST_SITES.length;
          currentSite = PROTEST_SITES[siteIdx];
          group.position.set(currentSite.x, 0, currentSite.z);
          active = true;
          group.visible = true;
          phaseTimer = 95;
          honkAccum = 0;
        }
      }
    },
    getActiveProtest: () => {
      if (!active) return null;
      return {
        locationName: currentSite.name,
        x: currentSite.x,
        z: currentSite.z,
        radius: 15.5,
      };
    },
    getBlockedZone: () => {
      if (!active) return null;
      return {
        id: 'active_public_protest',
        label: `Public Protest · ${currentSite.name} — Traffic Blocked`,
        x: currentSite.x,
        z: currentSite.z,
        radius: 16,
        kind: 'protest',
      };
    },
    getProximityChantLevel: (playerPos) => {
      if (!active) return 0;
      const d = Math.hypot(playerPos.x - currentSite.x, playerPos.z - currentSite.z);
      if (d > 68) return 0;
      return Math.max(0, Math.min(1, 1 - d / 68));
    },
    evaluateDisturbance: (playerPos, isWalking, isHonking, speedMs, dt) => {
      if (!active || playerPos.y > 4.5) {
        honkAccum = Math.max(0, honkAccum - dt);
        return { shouldEscalateWanted: false, targetStars: 0, reason: null };
      }
      const d = Math.hypot(playerPos.x - currentSite.x, playerPos.z - currentSite.z);
      if (d > 22) {
        honkAccum = Math.max(0, honkAccum - dt);
        return { shouldEscalateWanted: false, targetStars: 0, reason: null };
      }
      // Player on foot can walk freely through the protest area without trouble!
      if (isWalking) {
        return { shouldEscalateWanted: false, targetStars: 0, reason: null };
      }
      // Driving vehicle straight into barricades or continuous aggressive honking escalates Singam Police to 3-4 stars!
      if (d < 12.5 && speedMs > 5.5) {
        return {
          shouldEscalateWanted: true,
          targetStars: 4,
          reason: `Ramming protest barricades at ${currentSite.name}`,
        };
      }
      if (isHonking) {
        honkAccum += dt;
        if (honkAccum > 2.2) {
          honkAccum = 0;
          return {
            shouldEscalateWanted: true,
            targetStars: 3,
            reason: `Disturbing public assembly at ${currentSite.name}`,
          };
        }
      } else {
        honkAccum = Math.max(0, honkAccum - dt * 0.5);
      }
      return { shouldEscalateWanted: false, targetStars: 0, reason: null };
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
      scene.remove(group);
    },
  };
}
