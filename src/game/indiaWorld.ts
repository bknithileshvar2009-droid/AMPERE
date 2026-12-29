import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { BusinessDef, ColliderBox, LandingPad, LandmarkDef } from './types';

export interface IndiaWorldExpansion {
  group: THREE.Group;
  businesses: BusinessDef[];
  landmarks: LandmarkDef[];
  landingPads: LandingPad[];
  colliders: ColliderBox[];
  getGroundHeight: (x: number, z: number, currentY: number) => number | null;
  getDistrictName: (x: number, z: number) => string;
  getSpeedLimitKmh: (x: number, z: number) => number;
  update: (dt: number, time: number, nightFactor: number) => void;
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

export const BUSINESS_DEFS: BusinessDef[] = [
  {
    id: 'spice_darbar',
    name: 'Spice Darbar',
    subtitle: 'Traditional South Indian Restaurant',
    type: 'restaurant',
    x: 60,
    y: 0.24,
    z: 202,
    radius: 17,
    district: 'Midtown Market',
    interiorTheme: 'Warm teak tables, brass filter-coffee counter & aroma lamps',
    actions: [
      { id: 'coffee', label: 'Filter Coffee', cost: 40, effectLabel: '+20% Stamina · +15% Hunger' },
      { id: 'thali', label: 'Royal Banana Leaf Meal', cost: 220, effectLabel: '+45% Hunger · +40% Hull' },
    ],
  },
  {
    id: 'madras_bakery',
    name: 'Madras Oven Bakery',
    subtitle: 'Cake Shop & Artisan Coffee',
    type: 'bakery',
    x: 60,
    y: 0.24,
    z: 320,
    radius: 16,
    district: 'South Boulevard',
    interiorTheme: 'Glass pastry cases, fresh plum cakes & pastel tiled counter',
    actions: [
      { id: 'cake', label: 'Plum Cake & Tea', cost: 80, effectLabel: '+25% Hunger · +20% Stamina' },
      { id: 'gift_box', label: 'Gift Sweet Box', cost: 350, effectLabel: '+25 Relationship · Gift' },
    ],
  },
  {
    id: 'marina_hotel',
    name: 'Marina Grand Hotel',
    subtitle: 'Boutique Residency & EV Valet',
    type: 'hotel',
    x: -180,
    y: 0.24,
    z: 202,
    radius: 18,
    district: 'West Residency',
    interiorTheme: 'Chandelier lobby, carved stone reception & quiet suite',
    actions: [
      { id: 'rest', label: 'Day Suite + Fuel Valet', cost: 1800, effectLabel: '100% Stamina/Hull + 40L' },
      { id: 'tea_lounge', label: 'Lobby Chai & Snacks', cost: 140, effectLabel: '+25% Hunger · +18% Stamina' },
    ],
  },
  {
    id: 'central_mall',
    name: 'Chennai Central Mall',
    subtitle: 'Retail Atrium, Tech & Dining',
    type: 'mall',
    x: -278,
    y: 0.24,
    z: -60,
    radius: 19,
    district: 'West Commercial Hub',
    interiorTheme: 'Multi-level skylit atrium with boutiques & electronics',
    actions: [
      { id: 'souvenir', label: 'Silk Shawl / Gift Box', cost: 950, effectLabel: '+30 Relationship · Gift' },
      { id: 'accessory', label: 'Car Polish & Detailing', cost: 650, effectLabel: '+40% Integrity' },
    ],
  },
  {
    id: 'horizon_bank',
    name: 'State Horizon Bank',
    subtitle: 'Savings, Deposits & EV Grants',
    type: 'bank',
    x: -60,
    y: 0.24,
    z: 320,
    radius: 17,
    district: 'South Financial Row',
    interiorTheme: 'Granite banking hall, teller desks & digital ATM lobby',
    actions: [
      { id: 'interest', label: 'Claim Savings Dividend', cost: 0, effectLabel: '+₹2,500' },
      { id: 'pay_fines', label: 'Settle Traffic Fines', cost: 0, effectLabel: 'Clear Wanted/Fines' },
    ],
  },
  {
    id: 'apollo_hospital',
    name: 'Apollo Care Hospital',
    subtitle: '24/7 Emergency & Safety Desk',
    type: 'hospital',
    x: -278,
    y: 0.24,
    z: 60,
    radius: 19,
    district: 'West Civic Zone',
    interiorTheme: 'Clean triage reception, pharmacy & emergency ambulance bay',
    actions: [
      { id: 'checkup', label: 'Full Checkup & Repair', cost: 1200, effectLabel: '100% Integrity/Stamina' },
      { id: 'first_aid', label: 'First Aid Kit', cost: 280, effectLabel: '+35% Integrity/Stamina' },
    ],
  },
  {
    id: 'kaveri_tech',
    name: 'Kaveri Tech Park',
    subtitle: 'Startups, Offices & Networking',
    type: 'office',
    x: 180,
    y: 0.24,
    z: -158,
    radius: 18,
    district: 'IT Corridor',
    interiorTheme: 'Glass conference floor, co-working lounge & EV lab',
    actions: [
      { id: 'pitch', label: 'Pitch Flying EV Concept', cost: 0, effectLabel: '+₹3,200' },
      { id: 'network', label: 'Meet Founders', cost: 0, effectLabel: '+20 Social Rep' },
    ],
  },
  {
    id: 'tn_secretariat',
    name: 'TN Secretariat',
    subtitle: 'Government Civic Complex & Traffic HQ',
    type: 'government',
    x: 278,
    y: 0.24,
    z: -60,
    radius: 21,
    district: 'Administrative District',
    interiorTheme: 'Indo-Saracenic domed hall, civic service counters & police desk',
    actions: [
      { id: 'permit', label: 'Claim Heritage Air Permit', cost: 0, effectLabel: '+₹5,000 (Once)' },
      { id: 'pay_fines', label: 'Pay Traffic Fine at Desk', cost: 0, effectLabel: 'Clear Fines' },
    ],
  },
];

export function buildIndiaWorld(
  scene: THREE.Scene,
  textures: TextureLibrary,
  isSoftwareGl: boolean
): IndiaWorldExpansion {
  const group = new THREE.Group();
  scene.add(group);

  const rand = mulberry32(4701);
  const colliders: ColliderBox[] = [];
  const landingPads: LandingPad[] = [];
  const dynamicMats: THREE.Material[] = [];

  const registerMat = <T extends THREE.Material>(m: T): T => {
    dynamicMats.push(m);
    return m;
  };

  // Shared PBR Materials
  const sandstoneMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xc8a47c, roughness: 0.88, metalness: 0.04 }));
  const graniteMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x767a80, roughness: 0.84, metalness: 0.08 }));
  const creamWallMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 0.82, metalness: 0.04 }));
  const tealTrimMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48, metalness: 0.22 }));
  const maroonTrimMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x8a2828, roughness: 0.52, metalness: 0.14 }));
  const goldMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.88 }));
  const darkSteelMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x242a34, roughness: 0.38, metalness: 0.82 }));
  const yellowCraneMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.35 }));
  const gopuramMat = registerMat(new THREE.MeshStandardMaterial({ map: textures.gopuramMap, roughness: 0.78, metalness: 0.08 }));
  const tileRoofMat = registerMat(new THREE.MeshStandardMaterial({ map: textures.tileRoofMap, roughness: 0.82, metalness: 0.05 }));
  const sandMat = registerMat(new THREE.MeshStandardMaterial({ map: textures.sandMap, roughness: 0.94, metalness: 0.02 }));
  const lushGrassMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x2d5432, roughness: 0.95, metalness: 0.02 }));
  const mountainMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x26422c, roughness: 0.96, metalness: 0.02 }));
  const roadMat = registerMat(new THREE.MeshStandardMaterial({ map: textures.highwayMap, bumpMap: textures.roadBump, bumpScale: 0.03, roughness: 0.8, metalness: 0.08 }));
  const warmInteriorMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xffe0aa }));
  const coolGlassMat = registerMat(new THREE.MeshPhysicalMaterial({ color: 0x3b6e8c, roughness: 0.16, metalness: 0.28, clearcoat: 1 }));
  const templeWaterMat = registerMat(new THREE.MeshPhysicalMaterial({ color: 0x16647a, bumpMap: textures.waterBumpMap, bumpScale: 0.22, roughness: 0.16, metalness: 0.18, clearcoat: 1 }));
  const thatchMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xb08a52, roughness: 0.96, metalness: 0.02 }));
  const woodMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.88, metalness: 0.04 }));
  const whitePaintMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.12 }));

  const addSignboard = (
    parent: THREE.Object3D,
    title: string,
    subtitle: string,
    bgHex: string,
    fgHex: string,
    accentHex: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY = 0
  ) => {
    const tex = textures.createSignboardTexture(title, subtitle, bgHex, fgHex, accentHex);
    const mat = registerMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.35,
        roughness: 0.35,
      })
    );
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    parent.add(mesh);
  };

  // Subtle amber/cyan ground ring for interactive business zones
  const addZoneRing = (x: number, z: number, radius: number, colorHex: number) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 1.2, radius - 0.5, 32),
      registerMat(
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.27, z);
    group.add(ring);
  };

  // Helper: Composite realistic Palm / Coconut Tree positions
  const palmPositions: { x: number; y: number; z: number; scale: number; lean: number }[] = [];

  // Helper: Build enterable storefront building with open lit interior alcove
  const buildBusinessBlock = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    wallMat: THREE.Material,
    trimMat: THREE.Material,
    signTitle: string,
    signSub: string,
    signBg: string,
    signAccent: string,
    rotY = 0,
    zoneColor = 0x38bdf8,
    extraProps?: (g: THREE.Group) => void
  ) => {
    const bg = new THREE.Group();
    bg.position.set(cx, 0.22, cz);
    bg.rotation.y = rotY;
    group.add(bg);

    // Main exterior shell (recessed front opening for visible lit interior)
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, d - 4), wallMat);
    back.position.set(0, h / 2, -2);
    back.castShadow = !isSoftwareGl;
    back.receiveShadow = true;
    bg.add(back);

    // Left & right side piers framing the enterable lobby porch
    const pierW = Math.max(4, w * 0.2);
    for (const s of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(pierW, h, 4.4), wallMat);
      pier.position.set(s * (w / 2 - pierW / 2), h / 2, d / 2 - 2.2);
      pier.castShadow = !isSoftwareGl;
      bg.add(pier);
    }

    // Upper fascia lintel over open entrance
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w, h - 4.8, 4.4), wallMat);
    lintel.position.set(0, 4.8 + (h - 4.8) / 2, d / 2 - 2.2);
    bg.add(lintel);

    // Warm lit interior floor & back counter wall (visible right from the street!)
    const intWall = new THREE.Mesh(new THREE.PlaneGeometry(w - pierW * 2 - 0.5, 4.6), warmInteriorMat);
    intWall.position.set(0, 2.4, d / 2 - 4.05);
    bg.add(intWall);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, 1.15, 1.3), woodMat);
    counter.position.set(0, 0.58, d / 2 - 2.2);
    bg.add(counter);

    // Roof parapet trim
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 1.0, d + 0.9), trimMat);
    roofTrim.position.set(0, h + 0.5, 0);
    bg.add(roofTrim);

    // Projecting entrance canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.55, 5.4), trimMat);
    canopy.position.set(0, 4.65, d / 2 + 2.4);
    canopy.castShadow = !isSoftwareGl;
    bg.add(canopy);

    // Crisp signboard above canopy
    addSignboard(bg, signTitle, signSub, signBg, '#f8fafc', signAccent, 0, 6.2, d / 2 + 0.15, Math.min(w - 3, 20), 4.6, 0);

    // Entrance pillars
    for (const s of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.5, 10), whitePaintMat);
      col.position.set(s * (w * 0.3), 2.25, d / 2 + 4.2);
      bg.add(col);
    }

    if (extraProps) extraProps(bg);

    // Compute world-space collider roughly covering main hall (front porch stays drive-up friendly)
    const halfW = rotY === Math.PI / 2 || rotY === -Math.PI / 2 ? d / 2 - 1.5 : w / 2 - 1;
    const halfD = rotY === Math.PI / 2 || rotY === -Math.PI / 2 ? w / 2 - 1 : d / 2 - 1.5;
    colliders.push({
      minX: cx - halfW,
      maxX: cx + halfW,
      minY: 0,
      maxY: h + 1,
      minZ: cz - halfD,
      maxZ: cz + halfD,
      kind: 'building',
    });

    const titleKey = signTitle.toLowerCase();
    const bDef = BUSINESS_DEFS.find((b) => {
      const n = b.name.toLowerCase();
      return titleKey.split(' ').some((tok) => tok.length >= 4 && n.includes(tok));
    });
    if (bDef) addZoneRing(bDef.x, bDef.z, 10, zoneColor);
  };

  // --- A. CORE CITY INDIAN BUSINESSES & DISTRICTS ---

  // 1. Spice Darbar Restaurant (3, 4) -> (60, 180)
  buildBusinessBlock(
    60,
    176,
    36,
    24,
    11,
    creamWallMat,
    maroonTrimMat,
    'SPICE DARBAR',
    'South Indian Meals & Filter Coffee',
    '#3b0f12',
    '#f59e0b',
    0,
    0xf59e0b,
    (bg) => {
      // Outdoor dining tables under umbrella awning
      for (const tx of [-9, 9]) {
        const table = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.8, 12), woodMat);
        table.position.set(tx, 0.4, 16.5);
        const umb = new THREE.Mesh(new THREE.ConeGeometry(2.3, 0.9, 8), maroonTrimMat);
        umb.position.set(tx, 2.7, 16.5);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), darkSteelMat);
        pole.position.set(tx, 1.3, 16.5);
        bg.add(table, umb, pole);
      }
    }
  );

  // 2. Madras Oven Bakery (3, 5) -> (60, 300)
  buildBusinessBlock(
    60,
    296,
    32,
    22,
    9.5,
    registerMat(new THREE.MeshStandardMaterial({ color: 0xf4e1dc, roughness: 0.78 })),
    registerMat(new THREE.MeshStandardMaterial({ color: 0xbe185d, roughness: 0.45 })),
    'MADRAS OVEN',
    'Cakes · Pastries · Coffee',
    '#3b0f26',
    '#f9a8d4',
    0,
    0xf472b6
  );

  // 3. Marina Grand Hotel (1, 4) -> (-180, 180)
  buildBusinessBlock(
    -180,
    172,
    46,
    28,
    24,
    creamWallMat,
    goldMat,
    'MARINA GRAND',
    'Hotel · Suites · Valet',
    '#141e2e',
    '#f59e0b',
    0,
    0xeab308,
    (bg) => {
      // Decorative glass tower facade strip
      const glassBand = new THREE.Mesh(new THREE.BoxGeometry(36, 12, 0.5), coolGlassMat);
      glassBand.position.set(0, 15, 14.1);
      bg.add(glassBand);
    }
  );

  // 4. Chennai Central Mall (0, 2) -> (-300, -60)
  buildBusinessBlock(
    -306,
    -60,
    46,
    30,
    18,
    graniteMat,
    tealTrimMat,
    'CENTRAL MALL',
    'Shopping · Cinema · Food Court',
    '#0b2029',
    '#38bdf8',
    Math.PI / 2,
    0x38bdf8,
    (bg) => {
      const atrium = new THREE.Mesh(new THREE.BoxGeometry(28, 8, 12), coolGlassMat);
      atrium.position.set(0, 20, -2);
      bg.add(atrium);
    }
  );

  // 5. State Horizon Bank (2, 5) -> (-60, 300)
  buildBusinessBlock(
    -60,
    296,
    38,
    24,
    14,
    graniteMat,
    darkSteelMat,
    'HORIZON BANK',
    'Banking · ATM · EV Grants',
    '#0e1c2e',
    '#34d399',
    0,
    0x34d399
  );

  // 6. Apollo Care Hospital (0, 3) -> (-300, 60) with Ambulance!
  buildBusinessBlock(
    -306,
    60,
    44,
    28,
    20,
    whitePaintMat,
    tealTrimMat,
    'APOLLO CARE',
    '24/7 Emergency Hospital',
    '#062c2b',
    '#2dd4bf',
    Math.PI / 2,
    0x2dd4bf,
    (bg) => {
      // Glowing medical cross on top
      const redCrossMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.4, 0.5), redCrossMat);
      crossV.position.set(0, 22.8, 10);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 0.5), redCrossMat);
      crossH.position.set(0, 22.8, 10);
      bg.add(crossV, crossH);

      // Parked Indian Emergency Ambulance
      const amb = new THREE.Group();
      amb.position.set(10, 0, 18);
      amb.rotation.y = Math.PI / 2;
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.3, 5.2), whitePaintMat);
      body.position.y = 1.45;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.35, 5.25), redCrossMat);
      stripe.position.y = 1.3;
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.4), redCrossMat);
      beacon.position.set(0, 2.72, -1.2);
      amb.add(body, stripe, beacon);
      bg.add(amb);
    }
  );

  // 7. Kaveri Tech Park (4, 1) -> (180, -180)
  buildBusinessBlock(
    180,
    -188,
    46,
    26,
    26,
    coolGlassMat,
    darkSteelMat,
    'KAVERI TECH',
    'IT Corridor · Startups · EV Lab',
    '#0d1826',
    '#38bdf8',
    0,
    0x38bdf8
  );

  // 8. Tamil Nadu Secretariat / Government Administrative District (5, 2) -> (300, -60)
  buildBusinessBlock(
    306,
    -60,
    52,
    30,
    18,
    creamWallMat,
    maroonTrimMat,
    'TN SECRETARIAT',
    'Civic HQ · Traffic Police · Permits',
    '#2a1a12',
    '#eab308',
    -Math.PI / 2,
    0xeab308,
    (bg) => {
      // Indo-Saracenic grand central dome & side minarets
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 6, 16), creamWallMat);
      drum.position.set(0, 21.5, -2);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(8.4, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        whitePaintMat
      );
      dome.position.set(0, 24.4, -2);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.7, 4.5, 8), goldMat);
      finial.position.set(0, 34.8, -2);
      bg.add(drum, dome, finial);

      for (const sx of [-19, 19]) {
        const min = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 10, 10), creamWallMat);
        min.position.set(sx, 23, 8);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(1.9, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), maroonTrimMat);
        cap.position.set(sx, 28, 8);
        bg.add(min, cap);
      }
      // Civic flagpole (tricolor inspired saffron/white/green banner)
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 16, 6), whitePaintMat);
      pole.position.set(-14, 8, 22);
      const f1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 0.12), registerMat(new THREE.MeshBasicMaterial({ color: 0xf97316 })));
      f1.position.set(-12.1, 15.2, 22);
      const f2 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 0.12), registerMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc })));
      f2.position.set(-12.1, 14.3, 22);
      const f3 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 0.12), registerMat(new THREE.MeshBasicMaterial({ color: 0x16a34a })));
      f3.position.set(-12.1, 13.4, 22);
      bg.add(pole, f1, f2, f3);
    }
  );

  // 9. ACTIVE CONSTRUCTION SITE with Rotating Tower Crane & Scaffolding (3, 1) -> (60, -180)
  const siteGroup = new THREE.Group();
  siteGroup.position.set(60, 0.22, -180);
  group.add(siteGroup);

  const siteDirt = new THREE.Mesh(
    new THREE.PlaneGeometry(82, 82),
    registerMat(new THREE.MeshStandardMaterial({ color: 0x7c684f, roughness: 0.98 }))
  );
  siteDirt.rotation.x = -Math.PI / 2;
  siteDirt.position.y = 0.04;
  siteGroup.add(siteDirt);

  // Half-built concrete skeleton frame (5 open floors)
  const frameW = 28;
  const frameD = 24;
  for (let fl = 0; fl < 5; fl++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.65, frameD), graniteMat);
    slab.position.set(-6, 4.2 + fl * 4.2, -4);
    slab.castShadow = !isSoftwareGl;
    slab.receiveShadow = true;
    siteGroup.add(slab);
  }
  for (const px of [-18, -6, 6]) {
    for (const pz of [-14, 6]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 22, 1.1), graniteMat);
      col.position.set(px, 11, pz);
      siteGroup.add(col);
    }
  }
  // Steel scaffolding grid along front face
  for (let sx = -18; sx <= 6; sx += 6) {
    const scafPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 22, 6), darkSteelMat);
    scafPole.position.set(sx, 11, 9.5);
    siteGroup.add(scafPole);
  }
  for (let sy = 4; sy <= 20; sy += 4) {
    const scafBeam = new THREE.Mesh(new THREE.BoxGeometry(25, 0.22, 0.25), yellowCraneMat);
    scafBeam.position.set(-6, sy, 9.5);
    siteGroup.add(scafBeam);
  }
  // Brick & material stacks
  const brickMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x9c3d28, roughness: 0.9 }));
  for (let i = 0; i < 3; i++) {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 2.2), brickMat);
    stack.position.set(16 + i * 4.5, 0.9, 14);
    siteGroup.add(stack);
  }

  // Animated Rotating Tower Crane!
  const craneMast = new THREE.Mesh(new THREE.BoxGeometry(2.2, 42, 2.2), yellowCraneMat);
  craneMast.position.set(18, 21, -8);
  craneMast.castShadow = !isSoftwareGl;
  siteGroup.add(craneMast);

  const cranePivot = new THREE.Group();
  cranePivot.position.set(18, 42, -8);
  const craneJib = new THREE.Mesh(new THREE.BoxGeometry(46, 1.6, 1.6), yellowCraneMat);
  craneJib.position.set(10, 0, 0);
  const counterW = new THREE.Mesh(new THREE.BoxGeometry(5, 2.8, 2.6), graniteMat);
  counterW.position.set(-11, 0, 0);
  const craneCable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 16, 4), darkSteelMat);
  craneCable.position.set(22, -8, 0);
  const craneLoad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 2.2), graniteMat);
  craneLoad.position.set(22, -16, 0);
  cranePivot.add(craneJib, counterW, craneCable, craneLoad);
  siteGroup.add(cranePivot);

  colliders.push({
    minX: 60 - 20,
    maxX: 60 + 8,
    minY: 0,
    maxY: 22,
    minZ: -180 - 16,
    maxZ: -180 + 8,
    kind: 'building',
  });

  // 10. KOLLYWOOD FILM PRODUCTION SET (0, 4) -> (-300, 180)
  const filmGroup = new THREE.Group();
  filmGroup.position.set(-300, 0.22, 180);
  group.add(filmGroup);

  // Studio backlot arch & clapboard signboard
  const archL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 12, 2.4), darkSteelMat);
  archL.position.set(-14, 6, 30);
  const archR = archL.clone();
  archR.position.set(14, 6, 30);
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(31, 2.6, 2.6), darkSteelMat);
  archTop.position.set(0, 12.2, 30);
  filmGroup.add(archL, archR, archTop);
  addSignboard(filmGroup, 'KOLLYWOOD STUDIOS', 'Action · Lights · Camera', '#111827', '#f8fafc', '#f59e0b', 0, 12.2, 31.4, 22, 4.4);

  // Painted street facade backdrop stage
  const stageWall = new THREE.Mesh(new THREE.BoxGeometry(34, 14, 2.5), creamWallMat);
  stageWall.position.set(0, 7, -14);
  const stageTrim = new THREE.Mesh(new THREE.BoxGeometry(35, 1.2, 3), maroonTrimMat);
  stageTrim.position.set(0, 14.2, -14);
  filmGroup.add(stageWall, stageTrim);

  // Studio lighting trusses & bright softboxes
  const spotGlowMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
  for (const lx of [-14, 14]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 7.5, 6), darkSteelMat);
    stand.position.set(lx, 3.75, 4);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 0.8), spotGlowMat);
    lamp.position.set(lx, 7.6, 4);
    lamp.lookAt(0, 2, -12);
    filmGroup.add(stand, lamp);
  }
  // Cinema Dolly Camera on rails
  const dollyRail = new THREE.Mesh(new THREE.BoxGeometry(14, 0.16, 1.1), darkSteelMat);
  dollyRail.position.set(0, 0.08, 6);
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 2.0), darkSteelMat);
  camBody.position.set(0, 2.2, 6);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.1, 10), goldMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 2.2, 4.7);
  filmGroup.add(dollyRail, camBody, lens);

  // Film Vanity Production Van
  const van = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 8.6), whitePaintMat);
  van.position.set(22, 1.7, -4);
  const vanStripe = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.6, 8.65), maroonTrimMat);
  vanStripe.position.set(22, 1.7, -4);
  filmGroup.add(van, vanStripe);

  // --- B. TAMIL NADU & KERALA LANDMARKS ---

  // Helper: Sculpted multi-tier Dravidian Gopuram Tower!
  const buildGopuram = (x: number, z: number, tiers: number, baseW: number, baseD: number, totalH: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0.2, z);
    g.rotation.y = rotY;
    group.add(g);

    const tierH = totalH / (tiers + 1.4);
    // Granite gateway base with real OPEN walkable center archway!
    const archW = baseW * 0.36;
    const pierW = (baseW - archW) / 2;
    for (const s of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(pierW, tierH * 1.4, baseD), sandstoneMat);
      pier.position.set(s * (archW / 2 + pierW / 2), tierH * 0.7, 0);
      pier.castShadow = !isSoftwareGl;
      g.add(pier);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(archW + 0.4, tierH * 0.35, baseD), sandstoneMat);
    lintel.position.set(0, tierH * 1.225, 0);
    g.add(lintel);

    let y = tierH * 1.4;
    for (let i = 0; i < tiers; i++) {
      const f = 1 - (i + 1) / (tiers + 1.6);
      const tw = baseW * f;
      const td = baseD * f;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(tw, tierH * 0.92, td), gopuramMat);
      tier.position.y = y + tierH * 0.46;
      tier.castShadow = !isSoftwareGl;
      g.add(tier);
      y += tierH;
    }

    // Barrel-vaulted top crest + golden Kalasams
    const crestW = baseW * 0.32;
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(baseD * 0.16, baseD * 0.16, crestW, 12), gopuramMat);
    crest.rotation.z = Math.PI / 2;
    crest.position.y = y + 1.2;
    g.add(crest);

    for (let k = -2; k <= 2; k++) {
      const kal = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.2, 8), goldMat);
      kal.position.set(k * (crestW * 0.2), y + 3.4, 0);
      g.add(kal);
    }

    // Split colliders into left & right jambs so center archway stays walkable & open
    const isRotated = Math.abs(Math.sin(rotY)) > 0.5;
    for (const s of [-1, 1]) {
      const off = s * (archW / 2 + pierW / 2);
      if (isRotated) {
        colliders.push({
          minX: x - baseD * 0.45,
          maxX: x + baseD * 0.45,
          minY: 0,
          maxY: tierH * 1.4,
          minZ: z + off - pierW * 0.48,
          maxZ: z + off + pierW * 0.48,
          kind: 'building',
        });
      } else {
        colliders.push({
          minX: x + off - pierW * 0.48,
          maxX: x + off + pierW * 0.48,
          minY: 0,
          maxY: tierH * 1.4,
          minZ: z - baseD * 0.45,
          maxZ: z + baseD * 0.45,
          kind: 'building',
        });
      }
    }
  };

  // North Approach Roadway connecting city to Srirangam & Thiruvanaikaval
  const northPlaza = new THREE.Mesh(new THREE.BoxGeometry(440, 0.35, 220), sandstoneMat);
  northPlaza.position.set(0, -0.05, -510);
  northPlaza.receiveShadow = true;
  group.add(northPlaza);

  const northRoad = new THREE.Mesh(new THREE.PlaneGeometry(20, 140), roadMat);
  northRoad.rotation.x = -Math.PI / 2;
  northRoad.position.set(0, 0.16, -420);
  group.add(northRoad);

  // 1. SRIRANGAM RAJAGOPURAM COMPLEX (-120, -515)
  buildGopuram(-120, -490, 7, 36, 20, 68, 0);
  const srWallMat = sandstoneMat;
  for (const [wx, wz, ww, wd] of [
    [-120, -565, 130, 3],
    [-185, -525, 3, 82],
    [-55, -525, 3, 82],
  ]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 7.5, wd), srWallMat);
    wall.position.set(wx, 3.8, wz);
    group.add(wall);
  }
  // Detailed enterable Srirangam Mandapam & Sanctum built by temples.ts at (-120, -536)
  addSignboard(group, 'SRIRANGAM', 'Sacred Rajagopuram District', '#3b150d', '#fef3c7', '#f59e0b', -120, 12, -460, 24, 5.2, 0);

  // 2. THIRUVANAIKAVAL SACRED TANK & TEMPLE (120, -515)
  buildGopuram(120, -478, 5, 26, 16, 44, 0);
  const tankW = 72;
  const tankD = 56;
  const tankWater = new THREE.Mesh(new THREE.PlaneGeometry(tankW, tankD), templeWaterMat);
  tankWater.rotation.x = -Math.PI / 2;
  tankWater.position.set(120, 0.25, -535);
  group.add(tankWater);
  // Stepped tank walls
  for (const [wx, wz, ww, wd] of [
    [120, -535 - tankD / 2 - 2, tankW + 8, 4],
    [120, -535 + tankD / 2 + 2, tankW + 8, 4],
    [120 - tankW / 2 - 2, -535, 4, tankD + 8],
    [120 + tankW / 2 + 2, -535, 4, tankD + 8],
  ]) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(ww, 1.4, wd), graniteMat);
    step.position.set(wx, 0.6, wz);
    group.add(step);
  }
  // Central floating Mandapam pavilion
  const mandapBase = new THREE.Mesh(new THREE.BoxGeometry(12, 2.2, 12), graniteMat);
  mandapBase.position.set(120, 1.0, -535);
  const mandapRoof = new THREE.Mesh(new THREE.ConeGeometry(8.5, 5.5, 4), gopuramMat);
  mandapRoof.position.set(120, 7.6, -535);
  mandapRoof.rotation.y = Math.PI / 4;
  group.add(mandapBase, mandapRoof);
  for (const px of [-4.2, 4.2]) {
    for (const pz of [-4.2, 4.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 4.2, 8), graniteMat);
      col.position.set(120 + px, 3.8, -535 + pz);
      group.add(col);
    }
  }
  addSignboard(group, 'THIRUVANAIKAVAL', 'Sacred Temple Tank', '#0d2630', '#f8fafc', '#38bdf8', 120, 11, -455, 22, 4.8, 0);

  for (let i = 0; i < 18; i++) {
    palmPositions.push({
      x: -200 + rand() * 400,
      y: 0.16,
      z: -420 - rand() * 170,
      scale: 0.9 + rand() * 0.45,
      lean: (rand() - 0.5) * 0.16,
    });
  }

  // 3. PAMBAN SEA BRIDGE (x = 395..585, z = 60) -> RAMESWARAM ISLAND!
  const pambanStartX = 395;
  const pambanEndX = 585;
  const pambanLen = pambanEndX - pambanStartX;
  const pambanZ = 60;
  const pambanSegs = 16;

  for (let i = 0; i < pambanSegs; i++) {
    const t0 = i / pambanSegs;
    const t1 = (i + 1) / pambanSegs;
    const x0 = pambanStartX + t0 * pambanLen;
    const x1 = pambanStartX + t1 * pambanLen;
    const y0 = 0.15 + Math.sin(t0 * Math.PI) * 5.8;
    const y1 = 0.15 + Math.sin(t1 * Math.PI) * 5.8;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const segL = Math.hypot(dx, dy);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(segL + 0.3, 0.85, 16), roadMat);
    deck.position.set((x0 + x1) / 2, (y0 + y1) / 2 - 0.42, pambanZ);
    deck.rotation.z = Math.atan2(dy, dx);
    deck.castShadow = !isSoftwareGl;
    deck.receiveShadow = true;
    group.add(deck);

    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(segL + 0.2, 0.95, 0.5), whitePaintMat);
      rail.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.48, pambanZ + s * 7.8);
      rail.rotation.z = Math.atan2(dy, dx);
      group.add(rail);
    }
    if (i % 2 === 0) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, y0 + 2.5, 8), graniteMat);
      pier.position.set(x0, (y0 - 2.5) / 2, pambanZ);
      group.add(pier);
    }
  }
  // Iconic Pamban central lift truss steel arch
  for (const s of [-1, 1]) {
    const trussPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      trussPts.push(new THREE.Vector3(465 + t * 50, 5.8 + Math.sin(t * Math.PI) * 14, pambanZ + s * 7.6));
    }
    const truss = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trussPts), 18, 0.5, 6, false),
      registerMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.68 }))
    );
    group.add(truss);
  }
  addSignboard(group, 'PAMBAN BRIDGE', 'Gateway to Rameswaram Island', '#0b1926', '#f8fafc', '#38bdf8', 415, 7, pambanZ + 11, 20, 4.2, -Math.PI / 2);

  // 4. RAMESWARAM ISLAND & COASTAL FISHING VILLAGE (x = 585..735, z = -40..170)
  const island = new THREE.Mesh(new THREE.BoxGeometry(150, 2.2, 220), sandMat);
  island.position.set(660, -0.95, 65);
  island.receiveShadow = true;
  group.add(island);

  // Rameswaram Gopuram (endless painted mandala corridor built by temples.ts at (632, 60))
  buildGopuram(662, 60, 6, 30, 18, 52, -Math.PI / 2);

  // Rameswaram Island Coastal Village huts & fishing boats
  for (let h = 0; h < 7; h++) {
    const hx = 612 + (h % 3) * 32;
    const hz = -18 + Math.floor(h / 3) * 145 + (rand() - 0.5) * 16;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 3.8, 6.5), creamWallMat);
    wall.position.set(hx, 2.0, hz);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.2, 4), h % 2 === 0 ? thatchMat : tileRoofMat);
    roof.position.set(hx, 5.4, hz);
    roof.rotation.y = Math.PI / 4;
    group.add(wall, roof);
  }
  for (let b = 0; b < 5; b++) {
    const boat = new THREE.Group();
    boat.name = `placeholder_rameswaram_boat_${b}`;
    boat.position.set(596 + b * 24, 0.35, 155);
    boat.rotation.y = 0.25 + (b % 2) * 0.4;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 6.6), b % 2 === 0 ? tealTrimMat : maroonTrimMat);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 6.7), yellowCraneMat);
    trim.position.y = 0.35;
    boat.add(hull, trim);
    group.add(boat);
  }
  for (let i = 0; i < 24; i++) {
    palmPositions.push({
      x: 598 + rand() * 124,
      y: 0.15,
      z: -35 + rand() * 195,
      scale: 0.85 + rand() * 0.45,
      lean: (rand() - 0.5) * 0.22,
    });
  }

  // 5. MARINA TAMIL NADU BEACH (x = 400..565, z = 200..410)
  const beach = new THREE.Mesh(new THREE.BoxGeometry(170, 1.2, 210), sandMat);
  beach.position.set(485, -0.5, 305);
  beach.receiveShadow = true;
  group.add(beach);

  // Coastal Lighthouse with rotating light beam
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 30, 12), whitePaintMat);
  lhBase.position.set(430, 15, 224);
  lhBase.castShadow = !isSoftwareGl;
  const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.3, 6, 12), maroonTrimMat);
  lhStripe.position.set(430, 18, 224);
  const lhCap = new THREE.Mesh(new THREE.ConeGeometry(3.0, 4.2, 12), maroonTrimMat);
  lhCap.position.set(430, 32, 224);
  group.add(lhBase, lhStripe, lhCap);

  const lighthousePivot = new THREE.Group();
  lighthousePivot.position.set(430, 29.8, 224);
  const beamMat = registerMat(
    new THREE.MeshBasicMaterial({ color: 0xfff4bd, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  const lhBeam = new THREE.Mesh(new THREE.ConeGeometry(8, 48, 10, 1, true), beamMat);
  lhBeam.rotation.z = Math.PI / 2;
  lhBeam.position.x = 24;
  lighthousePivot.add(lhBeam);
  group.add(lighthousePivot);

  // Beach surf foam strips (animated gently!)
  const surfMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55 }));
  const surfStrip = new THREE.Mesh(new THREE.PlaneGeometry(8, 200), surfMat);
  surfStrip.rotation.x = -Math.PI / 2;
  surfStrip.position.set(570, 0.14, 305);
  group.add(surfStrip);

  // Beach food stalls
  for (let i = 0; i < 4; i++) {
    const stall = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.4, 4.5), i % 2 === 0 ? tealTrimMat : maroonTrimMat);
    stall.position.set(426, 1.7, 260 + i * 32);
    const sRoof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.4, 5.4), yellowCraneMat);
    sRoof.position.set(426, 3.6, 260 + i * 32);
    group.add(stall, sRoof);
  }
  for (let i = 0; i < 16; i++) {
    palmPositions.push({
      x: 416 + rand() * 88,
      y: 0.1,
      z: 215 + rand() * 185,
      scale: 0.8 + rand() * 0.4,
      lean: 0.12 + rand() * 0.14,
    });
  }

  // 6. KERALA LANDMARK: SABARIMALA HILLS, FOREST & PILGRIMAGE SHRINE (West: x = -700..-410)
  const hillBase = new THREE.Mesh(new THREE.BoxGeometry(290, 26, 440), mountainMat);
  hillBase.position.set(-630, 10, 0);
  hillBase.receiveShadow = true;
  group.add(hillBase);

  // Lush surrounding Western Ghats mountain peaks
  for (const [px, pz, r, h] of [
    [-690, -140, 88, 72],
    [-660, 145, 92, 68],
    [-710, 10, 105, 86],
    [-555, -165, 68, 48],
    [-550, 170, 66, 44],
  ]) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), mountainMat);
    peak.position.set(px, 16 + h / 2 - 12, pz);
    group.add(peak);
  }

  // Motorable AMPERE asphalt ends cleanly at Pamba Base (x=-390..-414), then transitions to a carved stone pilgrimage path (-414..-492)
  const pambaAsphalt = new THREE.Mesh(new THREE.BoxGeometry(25, 0.9, 18), roadMat);
  pambaAsphalt.position.set(-402, -0.33, 0);
  pambaAsphalt.receiveShadow = true;
  group.add(pambaAsphalt);

  const trailStartX = -414;
  const trailEndX = -492;
  const trailSegs = 28;
  for (let i = 0; i < trailSegs; i++) {
    const t0 = i / trailSegs;
    const t1 = (i + 1) / trailSegs;
    const x0 = trailStartX + t0 * (trailEndX - trailStartX);
    const x1 = trailStartX + t1 * (trailEndX - trailStartX);
    const y0 = 0.15 + t0 * 23.0;
    const y1 = 0.15 + t1 * 23.0;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);

    // Carved granite stepped pilgrimage path (narrower walking trail, not an asphalt highway)
    const stoneStep = new THREE.Mesh(new THREE.BoxGeometry(len + 0.35, 0.9, 8.8), graniteMat);
    stoneStep.position.set((x0 + x1) / 2, (y0 + y1) / 2 - 0.45, 0);
    stoneStep.rotation.z = Math.atan2(dy, dx);
    stoneStep.receiveShadow = true;
    group.add(stoneStep);

    // Steel pilgrimage handrails flanking both sides of the steep forest trail
    for (const rz of [-4.3, 4.3]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.12, 0.14), darkSteelMat);
      rail.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.95, rz);
      rail.rotation.z = Math.atan2(dy, dx);
      group.add(rail);
      if (i % 2 === 0) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6), darkSteelMat);
        post.position.set(x0, y0 + 0.5, rz);
        group.add(post);
      }
    }
  }

  // Sabarimala Kerala Temple Sanctuary at hilltop plateau (-570, 23.1, 0)
  const sabaGroup = new THREE.Group();
  sabaGroup.position.set(-570, 23.1, 0);
  group.add(sabaGroup);

  const sabaCourt = new THREE.Mesh(new THREE.BoxGeometry(92, 0.8, 92), graniteMat);
  sabaCourt.position.y = -0.35;
  sabaGroup.add(sabaCourt);

  // Detailed golden-gabled Kerala Srikovil & Chuttambalam built by temples.ts at (-576, 23.15, 0)

  // Pathinettam Padi (18 gleaming golden sacred steps facing east + flanking brass guard rails!)
  for (let s = 0; s < 18; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 8.2), goldMat);
    step.position.set(16 - s * 0.72, 0.17 + s * 0.28, 0);
    sabaGroup.add(step);
  }
  for (const rz of [-4.25, 4.25]) {
    const padiRail = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.22, 0.24), goldMat);
    padiRail.position.set(9.8, 3.65, rz);
    padiRail.rotation.z = -Math.atan2(17 * 0.28, 17 * 0.72);
    const padiWall = new THREE.Mesh(new THREE.BoxGeometry(13.6, 1.4, 0.35), graniteMat);
    padiWall.position.set(9.8, 2.35, rz);
    padiWall.rotation.z = -Math.atan2(17 * 0.28, 17 * 0.72);
    sabaGroup.add(padiRail, padiWall);
  }
  addSignboard(sabaGroup, 'SABARIMALA', 'Sree Dharma Sastha Sannidhanam', '#12291c', '#fef08a', '#eab308', 24, 9, 0, 20, 4.4, Math.PI / 2);

  // Kerala Hill Helicopter / Flying Car Landing Terrace
  const sabaPad = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 0.4, 24), registerMat(new THREE.MeshStandardMaterial({ map: textures.helipadMap, roughness: 0.7 })));
  sabaPad.position.set(22, 0.2, 28);
  sabaGroup.add(sabaPad);
  landingPads.push({ id: 'sabarimala_pad', name: 'Sabarimala Ridge Pad', x: -548, y: 23.5, z: 28, radius: 13 });

  // Lush Kerala forest palms on slopes
  for (let i = 0; i < 42; i++) {
    const px = -435 - rand() * 240;
    const pz = -195 + rand() * 390;
    if (Math.abs(pz) < 18 && px > -610) continue;
    palmPositions.push({
      x: px,
      y: px < -490 ? 22.8 : 0.2,
      z: pz,
      scale: 1.0 + rand() * 0.55,
      lean: (rand() - 0.5) * 0.2,
    });
  }

  // --- C. INSTANCED COCONUT PALM TREES (Coastal + Temple + Kerala!) ---
  if (palmPositions.length > 0) {
    const pTrunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 9.5, 6);
    pTrunkGeo.translate(0, 4.75, 0);
    const pTrunkMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x6b4e36, roughness: 0.94 }));
    const pTrunkInst = new THREE.InstancedMesh(pTrunkGeo, pTrunkMat, palmPositions.length);

    const pFrondGeo = new THREE.ConeGeometry(3.4, 2.2, 6);
    pFrondGeo.translate(0, 9.6, 0);
    const pFrondMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x266b2d, roughness: 0.85 }));
    const pFrondInst = new THREE.InstancedMesh(pFrondGeo, pFrondMat, palmPositions.length);

    const dummy = new THREE.Object3D();
    palmPositions.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.lean * 0.5, idx * 0.9, p.lean);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      pTrunkInst.setMatrixAt(idx, dummy.matrix);
      pFrondInst.setMatrixAt(idx, dummy.matrix);
    });
    pTrunkInst.instanceMatrix.needsUpdate = true;
    pFrondInst.instanceMatrix.needsUpdate = true;
    pTrunkInst.computeBoundingSphere();
    pFrondInst.computeBoundingSphere();
    group.add(pTrunkInst, pFrondInst);
  }

  // Expanded landmarks registry
  const landmarks: LandmarkDef[] = [
    { id: 'srirangam_temple', name: 'Srirangam Gopuram', x: -120, y: 36, z: -490, radius: 58 },
    { id: 'thiruvanaikaval', name: 'Thiruvanaikaval Tank', x: 120, y: 20, z: -535, radius: 55 },
    { id: 'pamban_bridge', name: 'Pamban Sea Bridge', x: 490, y: 14, z: 60, radius: 55 },
    { id: 'rameswaram', name: 'Rameswaram Village', x: 645, y: 24, z: 60, radius: 68 },
    { id: 'marina_beach', name: 'Marina Beach', x: 465, y: 12, z: 300, radius: 68 },
    { id: 'sabarimala', name: 'Sabarimala Hills', x: -570, y: 32, z: 0, radius: 65 },
    { id: 'kollywood_set', name: 'Kollywood Film Set', x: -300, y: 14, z: 180, radius: 46 },
    { id: 'tn_secretariat', name: 'TN Secretariat', x: 300, y: 24, z: -60, radius: 46 },
  ];

  // Ground height override for Pamban Bridge, Rameswaram Island, Marina Beach, North Temple Plaza & Sabarimala Ghat Road
  const getGroundHeight = (x: number, z: number, currentY: number): number | null => {
    // Pamban Sea Bridge deck (x = 395..585, z = 52..68)
    if (x >= pambanStartX && x <= pambanEndX && Math.abs(z - pambanZ) <= 9) {
      const t = (x - pambanStartX) / pambanLen;
      const dy = 0.15 + Math.sin(t * Math.PI) * 5.8;
      if (currentY >= dy - 3.5) return dy;
    }

    // Rameswaram Island
    if (x >= 585 && x <= 735 && z >= -45 && z <= 175) {
      return 0.18;
    }

    // Marina Beach
    if (x >= 400 && x <= 570 && z >= 200 && z <= 410) {
      return 0.12;
    }

    // North Temple Plaza (Srirangam & Thiruvanaikaval)
    if (x >= -220 && x <= 220 && z <= -400 && z >= -620) {
      return 0.16;
    }

    // Pamba flat turnaround & Sabarimala Neelimala stone pilgrimage climb (x = -492..-390, z = -18..18)
    if (x <= -390 && x > -414 && Math.abs(z) <= 18) {
      return 0.15;
    }
    if (x <= -414 && x >= -492 && Math.abs(z) <= 18) {
      const t = (-414 - x) / (-414 - -492);
      return 0.15 + t * 23.0;
    }

    // Sabarimala hilltop plateau
    if (x < -485 && x >= -765 && z >= -220 && z <= 220) {
      return 23.15;
    }

    return null;
  };

  const getDistrictName = (x: number, z: number): string => {
    if (z > 372 && x < -245) return 'AMPERE Kalyana Mandapam';
    if (z > 372 && x < -95) return 'Central Bus Station';
    if (z > 372 && x > 95) return 'AMPERE Railway Station';
    if (z > 372) return 'Public Event Plaza (Fictional)';
    if (x < -470) return 'Sabarimala Hills · Kerala';
    if (x >= 580 && z < 190) return 'Rameswaram Island · TN';
    if (x >= 395 && x < 580 && z >= 20 && z <= 100) return 'Pamban Sea Bridge';
    if (x >= 395 && z >= 195) return 'Marina Beach · TN';
    if (z <= -405 && x < 0) return 'Srirangam Temple District';
    if (z <= -405 && x >= 0) return 'Thiruvanaikaval';
    if (x < -240 && z > 120) return 'Kollywood Film District';
    if (x > 240 && z < 20 && z > -140) return 'TN Administrative District';
    if (x > 10 && x < 120 && z < -120 && z > -240) return 'AMPERE Construction Zone';
    if (x < -120 && z > -120 && z < 120) return 'Emerald Central Park';
    if (x > 120 && x < 240 && z > -120 && z < 120) return 'Azure Bay Waterfront';
    return 'AMPERE Metro · India';
  };

  const getSpeedLimitKmh = (x: number, z: number): number => {
    if (z <= -405 || x >= 580 || x < -470) return 50; // Temple / Village / Hill zones
    if (x >= 395 && x < 580 && z >= 20 && z <= 100) return 90; // Pamban bridge highway
    if (Math.abs(z + 120) < 10) return 90; // Elevated flyover
    return 70; // Standard city limit
  };

  const update = (dt: number, time: number, _nightFactor: number) => {
    // Rotate active construction crane jib gracefully
    cranePivot.rotation.y = Math.sin(time * 0.22) * 1.15;
    craneLoad.position.x = 22 + Math.sin(time * 0.7) * 0.6;

    // Rotate Marina lighthouse beam
    lighthousePivot.rotation.y += dt * 0.85;

    // Subtle beach surf pulse
    surfStrip.position.x = 570 + Math.sin(time * 1.2) * 3.2;
    surfMat.opacity = 0.35 + Math.sin(time * 1.2 + 0.5) * 0.18;
  };

  return {
    group,
    businesses: BUSINESS_DEFS,
    landmarks,
    landingPads,
    colliders,
    getGroundHeight,
    getDistrictName,
    getSpeedLimitKmh,
    update,
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      dynamicMats.forEach((m) => m.dispose());
      scene.remove(group);
    },
  };
}
