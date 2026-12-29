import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { ColliderBox, ExploreSiteDef, LandmarkDef } from './types';

export interface LandmarkBuildingsExpansion {
  group: THREE.Group;
  colliders: ColliderBox[];
  landmarks: LandmarkDef[];
  exploreSites: ExploreSiteDef[];
  update: (dt: number, time: number, nightFactor: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

export interface LandmarkAssetStatus {
  id: string;
  label: string;
  sketchfabUid: string;
  creator: string;
  downloadable: boolean;
  license: string;
  status: 'procedural-replacement';
  reason: string;
  location: { x: number; z: number };
}

/**
 * Verified Sketchfab license & download audit for the 6 requested building references.
 * None could be downloaded unauthenticated from the public API (auth-gated 401, non-downloadable,
 * or non-commercial NC license), so each slot ships with a high-detail, textured,
 * collidable 3D architectural replacement.
 */
export const SKETCHFAB_BUILDING_AUDIT: LandmarkAssetStatus[] = [
  {
    id: 'skyview_building_1',
    label: 'Skyview Commercial Tower (Building 1)',
    sketchfabUid: '326d4562369b43908ddb46f765204642',
    creator: 'mohitsingh7341',
    downloadable: true,
    license: 'CC BY (by)',
    status: 'procedural-replacement',
    reason: 'Sketchfab /download API returns 401 without an authenticated token (1.2M faces — also requires decimation).',
    location: { x: 300, z: -300 },
  },
  {
    id: 'mgm_college',
    label: 'MGM College Campus',
    sketchfabUid: '4d0351e7417747e4889ba72610a654a9',
    creator: 'Nirbhay1972',
    downloadable: false,
    license: 'none',
    status: 'procedural-replacement',
    reason: 'Creator disabled downloads and assigned no license.',
    location: { x: -300, z: -300 },
  },
  {
    id: 'reid_hospital',
    label: 'Reid Memorial Hospital (Heritage Wing)',
    sketchfabUid: 'd0b6d124ccb84e358442e678c9cb4c04',
    creator: 'spogna',
    downloadable: true,
    license: 'CC BY-NC (by-nc)',
    status: 'procedural-replacement',
    reason: 'Non-commercial license (BY-NC) and auth-gated download endpoint.',
    location: { x: 180, z: -300 },
  },
  {
    id: 'old_preventorium',
    label: 'Old Preventorium Heritage Sanatorium',
    sketchfabUid: '8c6dcec66a6e413cae864348b1c9c37c',
    creator: 'jmch',
    downloadable: true,
    license: 'CC BY (by)',
    status: 'procedural-replacement',
    reason: 'Sketchfab /download API returns 401 without an authenticated token (895k faces — also requires decimation).',
    location: { x: -60, z: -300 },
  },
  {
    id: 'heritage_building_2',
    label: 'Kaveri Residency & Arcade (Building 2)',
    sketchfabUid: '505d003dca004dc6a14ace08720b8e31',
    creator: 'zainzafar',
    downloadable: true,
    license: 'CC BY (by)',
    status: 'procedural-replacement',
    reason: 'Sketchfab /download API returns 401 without an authenticated token (324k faces).',
    location: { x: -300, z: 300 },
  },
  {
    id: 'childrens_playground',
    label: "Children's Indoor Playground Pavilion",
    sketchfabUid: '76f6a2736a8a429ebaad86b5b7c35a44',
    creator: 'Apr.9th',
    downloadable: false,
    license: 'Sketchfab Standard (st)',
    status: 'procedural-replacement',
    reason: 'Creator disabled downloads under Sketchfab Standard license.',
    location: { x: -180, z: 300 },
  },
];

function createWindowFacadeTex(
  bg: string,
  trim: string,
  winColor: string,
  cols: number,
  rows: number,
  weathered = false
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle plaster/masonry variation
  for (let i = 0; i < (weathered ? 900 : 300); i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const sz = 2 + Math.random() * (weathered ? 14 : 6);
    ctx.fillStyle = weathered
      ? `rgba(40, 32, 24, ${0.08 + Math.random() * 0.16})`
      : `rgba(255, 255, 255, ${0.02 + Math.random() * 0.04})`;
    ctx.fillRect(px, py, sz, sz * 0.8);
  }

  // Horizontal cornices / slab lines
  const rowH = 512 / rows;
  const colW = 512 / cols;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = trim;
    ctx.fillRect(0, r * rowH, 512, 8);
    for (let col = 0; col < cols; col++) {
      const wx = col * colW + colW * 0.18;
      const wy = r * rowH + rowH * 0.22;
      const ww = colW * 0.64;
      const wh = rowH * 0.58;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      ctx.fillStyle = weathered && Math.random() < 0.35 ? '#1e2428' : winColor;
      ctx.fillRect(wx, wy, ww, wh);
      // Window mullions
      ctx.fillStyle = trim;
      ctx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      ctx.fillRect(wx, wy + wh / 2 - 1.5, ww, 3);
      // Boarded planks on weathered/abandoned hospital windows
      if (weathered && Math.random() < 0.28) {
        ctx.fillStyle = '#5c4028';
        ctx.save();
        ctx.translate(wx + ww / 2, wy + wh / 2);
        ctx.rotate((Math.random() - 0.5) * 0.32);
        ctx.fillRect(-ww * 0.6, -5, ww * 1.2, 10);
        ctx.restore();
      }
      // Ledge sill
      ctx.fillStyle = trim;
      ctx.fillRect(wx - 5, wy + wh + 2, ww + 10, 5);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSignTex(
  title: string,
  tamil: string,
  subtitle: string,
  bg: string,
  fg: string,
  accent: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(tamil, 256, 58);

  ctx.fillStyle = fg;
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText(title, 256, 112);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 21px sans-serif';
  ctx.fillText(subtitle, 256, 154);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildLandmarkBuildings(
  scene: THREE.Scene,
  _textures: TextureLibrary,
  isSoftwareGl: boolean
): LandmarkBuildingsExpansion {
  const group = new THREE.Group();
  group.name = 'ampere_landmark_buildings';
  scene.add(group);

  const colliders: ColliderBox[] = [];
  const landmarks: LandmarkDef[] = [];
  const exploreSites: ExploreSiteDef[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTex: THREE.Texture[] = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const regTex = <T extends THREE.Texture>(t: T): T => {
    disposableTex.push(t);
    return t;
  };

  const addBoxCollider = (cx: number, cz: number, w: number, h: number, d: number) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: 0,
      maxY: h,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      kind: 'building',
    });
  };

  const addSign = (
    parent: THREE.Group,
    title: string,
    tamil: string,
    subtitle: string,
    bg: string,
    fg: string,
    accent: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY = 0
  ) => {
    const tex = regTex(createSignTex(title, tamil, subtitle, bg, fg, accent));
    const mat = regMat(new THREE.MeshBasicMaterial({ map: tex }));
    const board = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, 0.35)), [
      regMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })),
      regMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })),
      regMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })),
      regMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })),
      mat,
      mat,
    ]);
    board.position.set(x, y, z);
    board.rotation.y = rotY;
    parent.add(board);
    return board;
  };

  const addTree = (parent: THREE.Group, x: number, z: number, scale = 1, canopyHex = 0x2e6f35) => {
    const trunk = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.24 * scale, 0.36 * scale, 3.2 * scale, 7)),
      regMat(new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.92 }))
    );
    trunk.position.set(x, 1.6 * scale, z);
    const crown = new THREE.Mesh(
      regGeo(new THREE.DodecahedronGeometry(2.2 * scale, 0)),
      regMat(new THREE.MeshStandardMaterial({ color: canopyHex, roughness: 0.85 }))
    );
    crown.position.set(x, 4.1 * scale, z);
    crown.castShadow = !isSoftwareGl;
    parent.add(trunk, crown);
  };

  const pavementMat = regMat(new THREE.MeshStandardMaterial({ color: 0x8b8f94, roughness: 0.92 }));
  const lawnMat = regMat(new THREE.MeshStandardMaterial({ color: 0x3b7a3d, roughness: 0.95 }));
  const darkMetalMat = regMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.48, metalness: 0.7 }));
  const whiteStoneMat = regMat(new THREE.MeshStandardMaterial({ color: 0xeae5d9, roughness: 0.82 }));
  const clayTileMat = regMat(new THREE.MeshStandardMaterial({ color: 0x9b3e28, roughness: 0.78 }));
  const glassMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x67b8de,
      roughness: 0.14,
      metalness: 0.45,
      transparent: true,
      opacity: 0.72,
    })
  );

  const playgroundInteriorGroup = new THREE.Group();
  let flickerLamp: THREE.PointLight | null = null;
  let playgroundBeaconMat: THREE.MeshBasicMaterial | null = null;

  // =========================================================================
  // 1. MGM COLLEGE CAMPUS — (-300, -300)  [block (0,0)]
  // =========================================================================
  {
    const cx = -300;
    const cz = -300;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    group.add(g);

    const campusPad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(92, 0.36, 92)), lawnMat);
    campusPad.position.y = 0.18;
    campusPad.receiveShadow = true;
    g.add(campusPad);

    const walkway = new THREE.Mesh(regGeo(new THREE.BoxGeometry(14, 0.4, 52)), pavementMat);
    walkway.position.set(0, 0.2, 20);
    g.add(walkway);

    const mgmTex = regTex(createWindowFacadeTex('#dfd3bd', '#7c3424', '#31546b', 6, 3));
    const mgmMat = regMat(new THREE.MeshStandardMaterial({ map: mgmTex, roughness: 0.78 }));

    // Main central academic block
    const main = new THREE.Mesh(regGeo(new THREE.BoxGeometry(58, 16, 22)), mgmMat);
    main.position.set(0, 8.2, -16);
    main.castShadow = !isSoftwareGl;
    main.receiveShadow = true;
    g.add(main);
    addBoxCollider(cx, cz - 16, 58, 16, 22);

    // Side wings forming classic college U-courtyard
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(regGeo(new THREE.BoxGeometry(16, 13, 30)), mgmMat);
      wing.position.set(s * 26, 6.7, 4);
      wing.castShadow = !isSoftwareGl;
      g.add(wing);
      addBoxCollider(cx + s * 26, cz + 4, 16, 13, 30);
      const wingRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(17.5, 0.9, 31.5)), clayTileMat);
      wingRoof.position.set(s * 26, 13.6, 4);
      g.add(wingRoof);
    }

    // Neoclassical central pediment portico + 6 white colonnade pillars
    const porticoRoof = new THREE.Mesh(regGeo(new THREE.ConeGeometry(12, 5.2, 4)), clayTileMat);
    porticoRoof.rotation.y = Math.PI / 4;
    porticoRoof.scale.set(1.3, 1, 0.85);
    porticoRoof.position.set(0, 17.5, -2);
    g.add(porticoRoof);

    const porticoSlab = new THREE.Mesh(regGeo(new THREE.BoxGeometry(22, 1.4, 9)), whiteStoneMat);
    porticoSlab.position.set(0, 14.2, -2);
    g.add(porticoSlab);

    for (let i = 0; i < 6; i++) {
      const px = -8.5 + i * 3.4;
      const col = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.45, 0.52, 13.6, 10)), whiteStoneMat);
      col.position.set(px, 7.0, 1.2);
      g.add(col);
    }

    // Central clock tower turret
    const turret = new THREE.Mesh(regGeo(new THREE.BoxGeometry(9, 10, 9)), whiteStoneMat);
    turret.position.set(0, 21.0, -16);
    const turretDome = new THREE.Mesh(regGeo(new THREE.ConeGeometry(6.4, 6.2, 4)), clayTileMat);
    turretDome.rotation.y = Math.PI / 4;
    turretDome.position.set(0, 29.0, -16);
    const clockFace = new THREE.Mesh(
      regGeo(new THREE.CircleGeometry(2.1, 20)),
      regMat(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }))
    );
    clockFace.position.set(0, 22.0, -11.4);
    g.add(turret, turretDome, clockFace);

    // Flagpole in courtyard
    const pole = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.12, 0.16, 11, 8)), whiteStoneMat);
    pole.position.set(0, 5.7, 16);
    const flag = new THREE.Mesh(
      regGeo(new THREE.PlaneGeometry(3.4, 2.0)),
      regMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }))
    );
    flag.position.set(1.7, 10.0, 16);
    g.add(pole, flag);

    // Entry arch & trilingual signboard
    addSign(g, 'MGM COLLEGE', 'எம்.ஜி.எம் கல்லூரி', 'Arts, Science & Engineering', '#1e293b', '#f8fafc', '#fbbf24', 0, 7.5, 42, 18, 4.4, 0);
    for (const sx of [-10, 10]) {
      const gatePillar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.8, 7.2, 1.8)), whiteStoneMat);
      gatePillar.position.set(sx, 3.6, 42);
      g.add(gatePillar);
    }

    addTree(g, -34, 28, 1.15);
    addTree(g, 34, 28, 1.1);
    addTree(g, -13, 28, 0.85);
    addTree(g, 13, 28, 0.85);

    landmarks.push({
      id: 'mgm_college',
      name: 'MGM College Campus',
      district: 'North Heritage Quarter',
      x: cx,
      y: 12,
      z: cz,
      radius: 42,
      description: 'Colonnaded academic courtyard with clock tower and gardens.',
    });
    exploreSites.push({
      id: 'mgm_college_courtyard',
      name: 'MGM College Courtyard',
      tamilName: 'எம்.ஜி.எம் கல்லூரி வளாகம்',
      kind: 'market',
      entranceX: cx,
      entranceZ: cz + 44,
      entranceRadius: 16,
      walkSpawnX: cx,
      walkSpawnY: 0.4,
      walkSpawnZ: cz + 26,
      walkSpawnYaw: 0,
      hoursLabel: 'Campus Open 7:30 AM – 6:30 PM',
    });
  }

  // =========================================================================
  // 2. OLD PREVENTORIUM HERITAGE BUILDING — (-60, -300)  [block (2,0)]
  // =========================================================================
  {
    const cx = -60;
    const cz = -300;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    group.add(g);

    const pad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(88, 0.34, 88)), lawnMat);
    pad.position.y = 0.17;
    pad.receiveShadow = true;
    g.add(pad);

    const prevTex = regTex(createWindowFacadeTex('#c8bfa8', '#6b6352', '#263842', 8, 2, true));
    const prevMat = regMat(new THREE.MeshStandardMaterial({ map: prevTex, roughness: 0.9 }));

    // Long curved-wing heritage sanatorium main block
    const body = new THREE.Mesh(regGeo(new THREE.BoxGeometry(62, 11.5, 18)), prevMat);
    body.position.set(0, 5.9, -12);
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    g.add(body);
    addBoxCollider(cx, cz - 12, 62, 11.5, 18);

    // Terracotta pitched roof
    for (const s of [-1, 1]) {
      const slope = new THREE.Mesh(regGeo(new THREE.BoxGeometry(65, 0.45, 11.6)), clayTileMat);
      slope.position.set(0, 13.6, -12 + s * 4.7);
      slope.rotation.x = s * 0.46;
      g.add(slope);
    }

    // Open veranda colonnade facing south courtyard
    const verandaFloor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(60, 0.55, 6)), pavementMat);
    verandaFloor.position.set(0, 0.45, 0);
    g.add(verandaFloor);
    for (let i = -5; i <= 5; i++) {
      const pil = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.65, 5.2, 0.65)), whiteStoneMat);
      pil.position.set(i * 5.2, 3.0, 2.2);
      g.add(pil);
    }
    const verandaRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(60, 0.35, 6.2)), clayTileMat);
    verandaRoof.position.set(0, 5.7, 0);
    verandaRoof.rotation.x = 0.16;
    g.add(verandaRoof);

    // Overgrown heritage courtyard garden & pines
    for (const [tx, tz, sc] of [
      [-32, 16, 1.2],
      [-20, 24, 0.95],
      [24, 22, 1.15],
      [34, 8, 1.3],
      [-35, -24, 1.25],
      [35, -22, 1.1],
    ]) {
      addTree(g, tx, tz, sc, 0x264e34);
    }

    addSign(g, 'OLD PREVENTORIUM', 'பழைய நலவாழ்வு மையம்', '1938 Heritage Sanatorium Site', '#29221a', '#f5e7d0', '#d97706', 0, 5.2, 36, 18, 4.0, 0);

    landmarks.push({
      id: 'old_preventorium',
      name: 'Old Preventorium',
      district: 'North Heritage Quarter',
      x: cx,
      y: 10,
      z: cz,
      radius: 40,
      description: 'Restored 1938 colonial sanatorium wing with shaded veranda.',
    });
  }

  // =========================================================================
  // 3. ABANDONED REID HOSPITAL (HERITAGE WING) — (180, -300)  [block (4,0)]
  // =========================================================================
  {
    const cx = 180;
    const cz = -300;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    group.add(g);

    const pad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(88, 0.32, 88)), pavementMat);
    pad.position.y = 0.16;
    pad.receiveShadow = true;
    g.add(pad);

    const brickTex = regTex(createWindowFacadeTex('#7d4f43', '#493630', '#1c2833', 7, 4, true));
    const brickMat = regMat(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.93 }));

    // Tall central abandoned hospital block
    const center = new THREE.Mesh(regGeo(new THREE.BoxGeometry(36, 20, 22)), brickMat);
    center.position.set(0, 10.2, -14);
    center.castShadow = !isSoftwareGl;
    g.add(center);
    addBoxCollider(cx, cz - 14, 36, 20, 22);

    // Flank wards
    for (const s of [-1, 1]) {
      const ward = new THREE.Mesh(regGeo(new THREE.BoxGeometry(20, 15, 16)), brickMat);
      ward.position.set(s * 26, 7.7, -8);
      ward.castShadow = !isSoftwareGl;
      g.add(ward);
      addBoxCollider(cx + s * 26, cz - 8, 20, 15, 16);
    }

    // Broken concrete portico canopy & ambulance ramp
    const canopy = new THREE.Mesh(regGeo(new THREE.BoxGeometry(16, 0.7, 9)), regMat(new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.92 })));
    canopy.position.set(0, 5.2, 1.5);
    canopy.rotation.z = 0.04;
    g.add(canopy);

    const redCross = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(3.2, 0.9, 0.4)),
      regMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.75 }))
    );
    redCross.position.set(0, 22.0, -2.8);
    const redCrossV = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.9, 3.2, 0.4)),
      regMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.75 }))
    );
    redCrossV.position.set(0, 22.0, -2.8);
    g.add(redCross, redCrossV);

    // Rusted perimeter security fence
    for (const sx of [-24, 24]) {
      const fence = new THREE.Mesh(regGeo(new THREE.BoxGeometry(32, 2.2, 0.3)), darkMetalMat);
      fence.position.set(sx, 1.3, 36);
      g.add(fence);
    }

    if (!isSoftwareGl) {
      flickerLamp = new THREE.PointLight(0xf59e0b, 14, 26, 1.8);
      flickerLamp.position.set(0, 4.6, 4.5);
      g.add(flickerLamp);
    }

    addSign(g, 'REID HOSPITAL', 'ரீட் பழைய மருத்துவமனை', 'Closed Wing · Heritage Survey', '#1c1917', '#e7e5e4', '#b91c1c', 0, 4.8, 36, 17, 4.0, 0);

    addTree(g, -35, 22, 1.1, 0x3b4d2f);
    addTree(g, 35, 24, 1.15, 0x35472c);

    landmarks.push({
      id: 'reid_hospital',
      name: 'Reid Hospital (Old Wing)',
      district: 'North Heritage Quarter',
      x: cx,
      y: 16,
      z: cz,
      radius: 40,
      description: 'Atmospheric weathered brick hospital wing preserved as a survey landmark.',
    });
  }

  // =========================================================================
  // 4. BUILDING 1 — SKYVIEW COMMERCIAL TOWER — (300, -300)  [block (5,0)]
  // =========================================================================
  {
    const cx = 300;
    const cz = -300;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    group.add(g);

    const plaza = new THREE.Mesh(regGeo(new THREE.BoxGeometry(88, 0.36, 88)), pavementMat);
    plaza.position.y = 0.18;
    plaza.receiveShadow = true;
    g.add(plaza);

    const facadeTex = regTex(createWindowFacadeTex('#334155', '#94a3b8', '#38bdf8', 8, 10));
    const towerMat = regMat(new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.38, metalness: 0.35 }));

    // Podium retail arcade
    const podium = new THREE.Mesh(regGeo(new THREE.BoxGeometry(62, 10, 52)), regMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 })));
    podium.position.set(0, 5.2, -6);
    podium.castShadow = !isSoftwareGl;
    g.add(podium);
    addBoxCollider(cx, cz - 6, 62, 10, 52);

    // Stepped upper tower tiers
    const tier1 = new THREE.Mesh(regGeo(new THREE.BoxGeometry(44, 34, 34)), towerMat);
    tier1.position.set(0, 27, -10);
    tier1.castShadow = !isSoftwareGl;
    g.add(tier1);
    const tier2 = new THREE.Mesh(regGeo(new THREE.BoxGeometry(30, 18, 24)), towerMat);
    tier2.position.set(0, 53, -10);
    tier2.castShadow = !isSoftwareGl;
    g.add(tier2);

    // Rooftop crown louvers & accent light band
    const crown = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(31, 1.4, 25)),
      regMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }))
    );
    crown.position.set(0, 62.5, -10);
    g.add(crown);

    // Glass entrance canopy
    const glassCanopy = new THREE.Mesh(regGeo(new THREE.BoxGeometry(20, 0.4, 10)), glassMat);
    glassCanopy.position.set(0, 6.2, 23);
    g.add(glassCanopy);

    addSign(g, 'SKYVIEW TOWER', 'ஸ்கைவியூ வணிக வளாகம்', 'Offices · Retail · Sky Plaza', '#0f172a', '#f8fafc', '#38bdf8', 0, 8.8, 20.6, 18, 4.2, 0);
    addTree(g, -33, 30, 1.0);
    addTree(g, 33, 30, 1.0);

    landmarks.push({
      id: 'skyview_building_1',
      name: 'Skyview Commercial Tower',
      district: 'Northeast Corporate Park',
      x: cx,
      y: 36,
      z: cz,
      radius: 42,
      description: 'Stepped glass-and-steel commercial tower with retail podium.',
    });
  }

  // =========================================================================
  // 5. BUILDING 2 — KAVERI RESIDENCY & ARCADE — (-300, 300)  [block (0,5)]
  // =========================================================================
  {
    const cx = -300;
    const cz = 300;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    group.add(g);

    const pad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(88, 0.34, 88)), pavementMat);
    pad.position.y = 0.17;
    pad.receiveShadow = true;
    g.add(pad);

    const resTex = regTex(createWindowFacadeTex('#ead7be', '#b45309', '#1e3a5f', 6, 5));
    const resMat = regMat(new THREE.MeshStandardMaterial({ map: resTex, roughness: 0.72 }));

    const block = new THREE.Mesh(regGeo(new THREE.BoxGeometry(56, 22, 34)), resMat);
    block.position.set(0, 11.2, -6);
    block.castShadow = !isSoftwareGl;
    g.add(block);
    addBoxCollider(cx, cz - 6, 56, 22, 34);

    // Projecting South-Indian concrete balconies & terracotta sunshades
    for (let fl = 1; fl <= 4; fl++) {
      const y = 3.2 + fl * 4.1;
      const slab = new THREE.Mesh(regGeo(new THREE.BoxGeometry(52, 0.35, 3.2)), whiteStoneMat);
      slab.position.set(0, y, 12.2);
      const rail = new THREE.Mesh(regGeo(new THREE.BoxGeometry(52, 0.9, 0.18)), darkMetalMat);
      rail.position.set(0, y + 0.6, 13.7);
      g.add(slab, rail);
    }

    // Ground floor shop shutters & colored awnings
    const awningCols = [0xd97706, 0x059669, 0x0284c7, 0xe11d48];
    for (let i = 0; i < 4; i++) {
      const ax = -20 + i * 13.3;
      const aw = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(10.5, 0.25, 4.2)),
        regMat(new THREE.MeshStandardMaterial({ color: awningCols[i], roughness: 0.65 }))
      );
      aw.position.set(ax, 4.1, 13.2);
      aw.rotation.x = 0.22;
      g.add(aw);
    }

    // Rooftop water tanks (authentic Indian residential detail!)
    const tankMat = regMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }));
    for (const tx of [-14, -10.5, 11, 14.5]) {
      const tank = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 12)), tankMat);
      tank.position.set(tx, 23.3, -12);
      g.add(tank);
    }

    addSign(g, 'KAVERI RESIDENCY', 'காவேரி குடியிருப்பு', 'Apartments & Ground Arcade', '#451a03', '#fef3c7', '#fbbf24', 0, 5.5, 22, 18, 4.0, 0);
    addTree(g, -34, 26, 1.0);
    addTree(g, 34, 26, 1.0);

    landmarks.push({
      id: 'heritage_building_2',
      name: 'Kaveri Residency & Arcade',
      district: 'Southwest Town',
      x: cx,
      y: 16,
      z: cz,
      radius: 40,
      description: 'South-Indian mixed-use apartment block with balconies and shops.',
    });
  }

  // =========================================================================
  // 6. CHILDREN'S INDOOR PLAYGROUND PAVILION — (-180, 300)  [block (1,5)]
  // =========================================================================
  {
    const cx = -180;
    const cz = 300;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    group.add(g);

    const pad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(88, 0.34, 88)), lawnMat);
    pad.position.y = 0.17;
    pad.receiveShadow = true;
    g.add(pad);

    // Bright glass-walled family pavilion exterior
    const floor = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(58, 0.5, 42)),
      regMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 }))
    );
    floor.position.set(0, 0.45, -4);
    g.add(floor);

    const backWall = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(58, 11, 2.2)),
      regMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.55 }))
    );
    backWall.position.set(0, 5.8, -24);
    g.add(backWall);

    for (const s of [-1, 1]) {
      const sideWall = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(2.0, 11, 42)),
        regMat(new THREE.MeshStandardMaterial({ color: s < 0 ? 0xf59e0b : 0xf43f5e, roughness: 0.55 }))
      );
      sideWall.position.set(s * 28, 5.8, -4);
      g.add(sideWall);
    }

    // See-through glass front facade so kids' play equipment shines inside!
    const frontGlassL = new THREE.Mesh(regGeo(new THREE.BoxGeometry(20, 9.5, 0.35)), glassMat);
    frontGlassL.position.set(-18, 5.3, 16.5);
    const frontGlassR = new THREE.Mesh(regGeo(new THREE.BoxGeometry(20, 9.5, 0.35)), glassMat);
    frontGlassR.position.set(18, 5.3, 16.5);
    g.add(frontGlassL, frontGlassR);

    // Colorful scalloped roof canopy
    const roof = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(62, 1.4, 46)),
      regMat(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.48 }))
    );
    roof.position.set(0, 11.6, -4);
    roof.castShadow = !isSoftwareGl;
    g.add(roof);

    // Rainbow arch entrance
    const archCols = [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6];
    archCols.forEach((col, i) => {
      const arch = new THREE.Mesh(
        regGeo(new THREE.TorusGeometry(6.8 - i * 0.55, 0.32, 8, 22, Math.PI)),
        regMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.42 }))
      );
      arch.position.set(0, 0.5, 19);
      g.add(arch);
    });

    // Side colliders (open front entrance so player can walk inside!)
    addBoxCollider(cx, cz - 24, 58, 11, 2.5);
    addBoxCollider(cx - 28, cz - 4, 2.5, 11, 42);
    addBoxCollider(cx + 28, cz - 4, 2.5, 11, 42);

    // Detailed interior soft-play structures (LOD toggled by distance in update)
    playgroundInteriorGroup.position.set(0, 0.7, -4);
    g.add(playgroundInteriorGroup);

    // Multi-level soft-play climbing tower
    const playColors = [0xf43f5e, 0xfacc15, 0x22c55e, 0x8b5cf6, 0x06b6d4];
    const towerBase = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(14, 3.6, 12)),
      regMat(new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.5 }))
    );
    towerBase.position.set(-10, 1.8, -6);
    const towerTop = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(10, 3.2, 8)),
      regMat(new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.45 }))
    );
    towerTop.position.set(-10, 5.2, -6);
    playgroundInteriorGroup.add(towerBase, towerTop);

    // Curved yellow slide
    const slide = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(3.2, 0.4, 11.5)),
      regMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }))
    );
    slide.position.set(-3.5, 2.2, 1.8);
    slide.rotation.x = 0.45;
    slide.rotation.y = 0.35;
    playgroundInteriorGroup.add(slide);

    // Ball-pit zone with instanced colorful balls
    const pitRim = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(16, 1.2, 14)),
      regMat(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5 }))
    );
    pitRim.position.set(12, 0.6, -4);
    playgroundInteriorGroup.add(pitRim);

    const ballGeo = regGeo(new THREE.SphereGeometry(0.45, 7, 6));
    const ballMat = regMat(new THREE.MeshStandardMaterial({ roughness: 0.35 }));
    const ballCount = 48;
    const ballInst = new THREE.InstancedMesh(ballGeo, ballMat, ballCount);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < ballCount; i++) {
      dummy.position.set(
        6 + (i % 8) * 1.65,
        1.1 + (i % 2) * 0.25,
        -9.5 + Math.floor(i / 8) * 1.9
      );
      dummy.updateMatrix();
      ballInst.setMatrixAt(i, dummy.matrix);
      color.setHex(playColors[i % playColors.length]);
      ballInst.setColorAt(i, color);
    }
    ballInst.instanceMatrix.needsUpdate = true;
    if (ballInst.instanceColor) ballInst.instanceColor.needsUpdate = true;
    playgroundInteriorGroup.add(ballInst);

    // Trampoline pads
    for (const tx of [-12, -2, 8]) {
      const padMesh = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(2.6, 2.6, 0.5, 16)),
        regMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }))
      );
      padMesh.position.set(tx, 0.35, 10);
      playgroundInteriorGroup.add(padMesh);
    }

    playgroundBeaconMat = regMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    const beacon = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.8, 12, 10)), playgroundBeaconMat);
    beacon.position.set(0, 13.0, 16);
    g.add(beacon);

    addSign(g, "KIDS PLAYLAND", 'குழந்தைகள் விளையாட்டு மையம்', 'Indoor Soft Play & Trampolines', '#1e3a8a', '#fef08a', '#f43f5e', 0, 13.6, 17, 22, 4.4, 0);
    addTree(g, -35, 22, 0.95);
    addTree(g, 35, 22, 0.95);

    landmarks.push({
      id: 'childrens_playground',
      name: "Children's Indoor Playground",
      district: 'Southwest Family Zone',
      x: cx,
      y: 10,
      z: cz,
      radius: 40,
      description: 'Glass-fronted family indoor soft-play pavilion with ball pit and slides.',
    });
    exploreSites.push({
      id: 'childrens_playground_inside',
      name: "Children's Indoor Playground",
      tamilName: 'குழந்தைகள் விளையாட்டு மையம்',
      kind: 'market',
      entranceX: cx,
      entranceZ: cz + 28,
      entranceRadius: 16,
      walkSpawnX: cx,
      walkSpawnY: 0.5,
      walkSpawnZ: cz + 14,
      walkSpawnYaw: 0,
      hoursLabel: 'Open Daily 10:00 AM – 8:30 PM',
    });
  }

  const update = (_dt: number, time: number, nightFactor: number, playerPos: THREE.Vector3) => {
    // Simple distance-based LOD: hide detailed interior playground balls when player is far away
    const distPlay = Math.hypot(playerPos.x - -180, playerPos.z - 300);
    playgroundInteriorGroup.visible = distPlay < 190;

    // Subtle atmospheric flickering lamp outside Reid Hospital wing
    if (flickerLamp) {
      flickerLamp.intensity = (0.35 + nightFactor * 1.1) * (10 + Math.sin(time * 13) * 4 + (Math.sin(time * 31) > 0.7 ? 5 : 0));
    }
    if (playgroundBeaconMat) {
      playgroundBeaconMat.color.setHex(Math.sin(time * 2.5) > 0 ? 0xfef08a : 0x38bdf8);
    }
  };

  const dispose = () => {
    scene.remove(group);
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    disposableTex.forEach((t) => t.dispose());
  };

  return { group, colliders, landmarks, exploreSites, update, dispose };
}
