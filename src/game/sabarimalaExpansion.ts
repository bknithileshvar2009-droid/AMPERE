import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { ColliderBox, ExploreSiteDef, LandmarkDef } from './types';

export interface SabarimalaExpansion {
  group: THREE.Group;
  colliders: ColliderBox[];
  landmarks: LandmarkDef[];
  exploreSites: ExploreSiteDef[];
  update: (dt: number, time: number, nightFactor: number) => void;
  dispose: () => void;
}

function makeTrilingualBoardTex(
  ml: string,
  ta: string,
  en: string,
  bg = '#0f291d',
  accent = '#eab308'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 224;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 224);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 624, 208);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(ml, 320, 62);

  ctx.fillStyle = '#fed7aa';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(ta, 320, 118);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(en, 320, 174);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface WalkingPilgrim {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  speed: number;
  phase: number;
}

/**
 * Carefully researched, respectful 3D game recreation of the REAL Sabarimala
 * Sree Dharma Sastha Temple (Pathanamthitta, Kerala) & pilgrimage route:
 *   AMPERE Road → Pamba Base & KSRTC Bus Stand → Pamba River Bridge & Ganapathy Shrine
 *   → Neelimala Climb → Appachimedu Clinic → Saramkuthi → Nadappanthal
 *   → Pathinettam Padi (18 steps), Valiya Kadutha, Karuppaswami, Vavar Nada
 *   → Kodimaram, Balipeedam, Namaskara Mandapam, Golden Srikovil (restricted)
 *   → Malikappurathamma Temple, Manimandapam, Annadanam, Prasadam, Accommodation & Medical Aid.
 *
 * Note: Original procedural architectural recreation built from public pilgrimage
 * references (not an official laser scan or ripped third-party model).
 */
export function buildSabarimalaExpansion(
  scene: THREE.Scene,
  _textures: TextureLibrary,
  isSoftwareGl: boolean
): SabarimalaExpansion {
  const group = new THREE.Group();
  group.name = 'sabarimala_real_pilgrimage_recreation';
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

  const goldMat = regMat(new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.88, roughness: 0.22 }));
  const brassMat = regMat(new THREE.MeshStandardMaterial({ color: 0xc29336, metalness: 0.74, roughness: 0.34 }));
  const copperMat = regMat(new THREE.MeshStandardMaterial({ color: 0x9c4e32, metalness: 0.55, roughness: 0.42 }));
  const tileRoofMat = regMat(new THREE.MeshStandardMaterial({ color: 0x8b3322, roughness: 0.8 }));
  const graniteMat = regMat(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 }));
  const creamWallMat = regMat(new THREE.MeshStandardMaterial({ color: 0xece3d2, roughness: 0.84 }));
  const darkWoodMat = regMat(new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.86 }));
  const ironMat = regMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.52, metalness: 0.72 }));
  const shadeGreenMat = regMat(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.88 }));
  const vavarGreenMat = regMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 }));
  const flameMat = regMat(new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  const redCrossMat = regMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 }));
  const ksrtcRedMat = regMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.52 }));
  const ksrtcCreamMat = regMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 }));

  const flameMeshes: THREE.Mesh[] = [];
  const mistPlanes: { mesh: THREE.Mesh; baseX: number; phase: number }[] = [];
  const pilgrims: WalkingPilgrim[] = [];

  const addTriBoard = (
    parent: THREE.Group,
    ml: string,
    ta: string,
    en: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY = 0,
    bg = '#0f291d',
    accent = '#eab308'
  ) => {
    const tex = regTex(makeTrilingualBoardTex(ml, ta, en, bg, accent));
    const mat = regMat(new THREE.MeshBasicMaterial({ map: tex }));
    const board = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, 0.25)), [
      ironMat,
      ironMat,
      ironMat,
      ironMat,
      mat,
      mat,
    ]);
    board.position.set(x, y, z);
    board.rotation.y = rotY;
    parent.add(board);
  };

  const addOilLamp = (parent: THREE.Group, x: number, y: number, z: number, height = 1.6) => {
    const base = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.14, 0.34, height, 8)), brassMat);
    base.position.set(x, y + height / 2, z);
    const bowl = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.32, 0.14, 0.18, 10)), brassMat);
    bowl.position.set(x, y + height, z);
    const flame = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.1, 0.28, 6)), flameMat);
    flame.position.set(x, y + height + 0.22, z);
    flameMeshes.push(flame);
    parent.add(base, bowl, flame);
  };

  const addSmallShrine = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roofMat: THREE.Material,
    wallMat: THREE.Material,
    ml: string,
    ta: string,
    en: string,
    rotY = 0
  ) => {
    const sh = new THREE.Group();
    sh.position.set(x, y, z);
    sh.rotation.y = rotY;
    parent.add(sh);

    const plinth = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w + 1.2, 0.5, d + 1.2)), graniteMat);
    plinth.position.y = 0.25;
    const body = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, d)), wallMat);
    body.position.y = 0.5 + h / 2;
    const roof = new THREE.Mesh(regGeo(new THREE.ConeGeometry(Math.max(w, d) * 0.8, 2.8, 4)), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.5 + h + 1.3;
    const kal = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.28, 1.1, 8)), goldMat);
    kal.position.y = 0.5 + h + 3.0;
    sh.add(plinth, body, roof, kal);
    addOilLamp(sh, 0, 0.5, d / 2 + 1.2, 1.25);
    addTriBoard(sh, ml, ta, en, 0, 0.5 + h + 0.3, d / 2 + 0.4, Math.max(5.4, w), 1.55, 0);
  };

  const addPilgrimStall = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    rotY: number,
    ml: string,
    ta: string,
    en: string,
    awningHex: number
  ) => {
    const st = new THREE.Group();
    st.position.set(x, y, z);
    st.rotation.y = rotY;
    parent.add(st);

    const counter = new THREE.Mesh(regGeo(new THREE.BoxGeometry(6.8, 1.3, 3.0)), creamWallMat);
    counter.position.set(0, 0.65, 0);
    const top = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.2, 0.2, 3.4)), darkWoodMat);
    top.position.set(0, 1.35, 0);
    st.add(counter, top);
    for (const px of [-3.1, 3.1]) {
      const p = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.12, 0.12, 3.4, 6)), darkWoodMat);
      p.position.set(px, 1.7, 1.2);
      st.add(p);
    }
    const roof = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(7.8, 0.28, 4.4)),
      regMat(new THREE.MeshStandardMaterial({ color: awningHex, roughness: 0.78 }))
    );
    roof.position.set(0, 3.5, 0.15);
    roof.rotation.x = 0.22;
    st.add(roof);
    for (let i = -2; i <= 2; i++) {
      const basket = new THREE.Mesh(
        regGeo(new THREE.SphereGeometry(0.32, 8, 6)),
        regMat(new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xf59e0b : 0xf43f5e, roughness: 0.75 }))
      );
      basket.position.set(i * 1.15, 1.65, 0.2);
      st.add(basket);
    }
    addTriBoard(st, ml, ta, en, 0, 4.5, 1.6, 6.2, 1.6, 0, '#1e293b', '#fbbf24');
  };

  // =========================================================================
  // 1. PAMBA BASE AREA — Motorable End, KSRTC Bus Stand, Ganapathy & Bridge
  // =========================================================================
  const pamba = new THREE.Group();
  pamba.position.set(-402, 0.15, 0);
  group.add(pamba);

  const pambaPlaza = new THREE.Mesh(regGeo(new THREE.BoxGeometry(40, 0.35, 118)), graniteMat);
  pambaPlaza.position.set(0, 0.15, 0);
  pambaPlaza.receiveShadow = true;
  pamba.add(pambaPlaza);

  // KSRTC Pamba Bus Stand & 2 Red/Cream Kerala State Buses (south side z = +34)
  const busStand = new THREE.Group();
  busStand.position.set(4, 0.32, 34);
  pamba.add(busStand);
  const standRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(26, 0.55, 16)), tileRoofMat);
  standRoof.position.y = 5.4;
  busStand.add(standRoof);
  for (const px of [-11, 0, 11]) {
    for (const pz of [-6.5, 6.5]) {
      const post = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.22, 0.24, 5.4, 8)), ironMat);
      post.position.set(px, 2.7, pz);
      busStand.add(post);
    }
  }
  // Parked KSRTC pilgrim buses
  for (const bz of [-3.2, 3.2]) {
    const busLower = new THREE.Mesh(regGeo(new THREE.BoxGeometry(9.6, 1.4, 2.5)), ksrtcRedMat);
    busLower.position.set(-2.5, 1.15, bz);
    const busUpper = new THREE.Mesh(regGeo(new THREE.BoxGeometry(9.6, 1.5, 2.48)), ksrtcCreamMat);
    busUpper.position.set(-2.5, 2.55, bz);
    busStand.add(busLower, busUpper);
  }
  addTriBoard(busStand, 'പമ്പ കെ.എസ്.ആർ.ടി.സി ബസ് സ്റ്റാൻഡ്', 'பம்பா பேருந்து நிலையம்', 'KSRTC Pamba Bus Stand', 0, 6.8, -8.2, 13, 2.5, 0, '#7f1d1d', '#fde047');

  // Vehicle End Checkpoint Arch ("NO VEHICLES BEYOND PAMBA — CONTINUE ON FOOT")
  for (const pz of [-9, 9]) {
    const pillar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.1, 6.2, 1.1)), ironMat);
    pillar.position.set(-14, 3.2, pz);
    pamba.add(pillar);
  }
  addTriBoard(
    pamba,
    'വാഹനങ്ങൾക്ക് ഇവിടെ വരെ മാത്രം · നടന്ന് പോകുക',
    'வாகனங்கள் இங்கே நிறுத்தவும் · நடந்து செல்லவும்',
    'Vehicles End at Pamba · Pilgrimage On Foot',
    -14,
    7.0,
    0,
    18,
    2.8,
    Math.PI / 2,
    '#7c2d12',
    '#fde047'
  );

  // Pamba Ganapathy Temple (north-west bank)
  addSmallShrine(
    pamba,
    -8,
    0.32,
    -28,
    10.5,
    4.6,
    10.5,
    tileRoofMat,
    creamWallMat,
    'പമ്പ ഗണപതി ക്ഷേത്രം',
    'பம்பா கணபதி கோவில்',
    'Pamba Ganapathy Temple',
    Math.PI / 2
  );
  colliders.push({
    minX: -415.5,
    maxX: -404.5,
    minY: 0,
    maxY: 9,
    minZ: -33.5,
    maxZ: -22.5,
    kind: 'building',
  });

  // Triveni Bathing Ghat + Footbridge across Pamba River
  const bridgeDeck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(34, 0.55, 7.2)), graniteMat);
  bridgeDeck.position.set(-34, 1.4, -10);
  pamba.add(bridgeDeck);
  for (const rz of [-13.4, -6.6]) {
    const rail = new THREE.Mesh(regGeo(new THREE.BoxGeometry(34, 0.95, 0.22)), ironMat);
    rail.position.set(-34, 2.1, rz);
    pamba.add(rail);
  }

  // Pamba Information, Police Security & Medical Aid Tent
  addTriBoard(pamba, 'ഹരിത ശബരിമല · വിവരകേന്ദ്രം', 'தகவல் மையம் · பிளாஸ்டிக் தவிர்க்கவும்', 'Info & Security · Green Protocol', 10, 3.6, -18, 9.2, 2.4, Math.PI / 2, '#0d3320', '#fde047');

  const pambaMed = new THREE.Group();
  pambaMed.position.set(10, 0.32, 16);
  pamba.add(pambaMed);
  const pMedRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.5, 0.35, 7.5)), regMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })));
  pMedRoof.position.y = 3.5;
  const pCrossH = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.2, 0.65, 0.22)), redCrossMat);
  pCrossH.position.set(3.85, 3.5, 0);
  pCrossH.rotation.y = Math.PI / 2;
  const pCrossV = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.65, 2.2, 0.22)), redCrossMat);
  pCrossV.position.set(3.85, 3.5, 0);
  pCrossV.rotation.y = Math.PI / 2;
  pambaMed.add(pMedRoof, pCrossH, pCrossV);
  addTriBoard(pambaMed, 'വൈദ്യസഹായം · 108', 'மருத்துவ உதவி', 'Pamba Medical Aid', 4.0, 5.0, 0, 6.2, 1.5, Math.PI / 2, '#450a0a', '#fca5a5');

  addPilgrimStall(pamba, -6, 0.32, 16, Math.PI / 2, 'പൂവ് · തേങ്ങ · മാല', 'பூ · தேங்காய்', 'Flowers & Pooja Stall', 0xc2410c);

  landmarks.push({
    id: 'pamba_bus_base',
    name: 'Pamba Base & KSRTC Stand',
    district: 'Sabarimala Foothills',
    x: -398,
    y: 4,
    z: 34,
    radius: 36,
    description: 'Motorable end of the AMPERE road journey with KSRTC bus stand, medical aid, and Pamba Ganapathy Temple.',
  });
  landmarks.push({
    id: 'pamba_ganapathy',
    name: 'Pamba Ganapathy Temple',
    district: 'Sabarimala Foothills',
    x: -410,
    y: 4,
    z: -28,
    radius: 30,
    description: 'Traditional foothill Ganapathy shrine beside the sacred Pamba River bathing ghat.',
  });

  // =========================================================================
  // 2. WALKING PILGRIMAGE LANDMARKS — Neelimala, Appachimedu & Saramkuthi
  // =========================================================================
  // Neelimala steep stone steps & shaded rest shelter (x = -462, y ≈ 13.5m)
  const neeli = new THREE.Group();
  neeli.position.set(-462, 13.4, -12);
  group.add(neeli);
  const nDeck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(12, 0.5, 10)), graniteMat);
  const nRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(12.5, 0.35, 10.5)), shadeGreenMat);
  nRoof.position.y = 4.2;
  neeli.add(nDeck, nRoof);
  for (const px of [-5.2, 5.2]) {
    for (const pz of [-4.2, 4.2]) {
      const p = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.14, 0.14, 4.2, 6)), ironMat);
      p.position.set(px, 2.1, pz);
      neeli.add(p);
    }
  }
  addTriBoard(neeli, 'നീലിമല · 1.2 കി.മീ', 'நீலிமலை · 1.2 கி.மீ', 'Neelimala · Drinking Water & Rest', 0, 5.4, 5.2, 9.2, 2.2, 0);

  // Appachimedu ridge viewpoint & Emergency Cardiology Aid Booth (x = -492, y = 23.15m)
  const appa = new THREE.Group();
  appa.position.set(-492, 23.15, -14);
  group.add(appa);
  const aDeck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(16, 0.4, 12)), graniteMat);
  const aBooth = new THREE.Mesh(regGeo(new THREE.BoxGeometry(8, 3.8, 6)), creamWallMat);
  aBooth.position.set(-2, 2.1, 0);
  const aCross = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.8, 0.6, 0.25)), redCrossMat);
  aCross.position.set(-2, 3.3, 3.15);
  appa.add(aDeck, aBooth, aCross);
  addTriBoard(appa, 'അപ്പാച്ചിമേട് · വൈദ്യസഹായം', 'அப்பாச்சிமேடு · மருத்துவ உதவி', 'Appachimedu · Cardiology Aid', 0, 5.5, 4.0, 9.8, 2.3, 0, '#450a0a', '#fca5a5');

  // Saramkuthi — Sacred arrow-offering tree/altar for first-time Kanni Ayyappas (x = -516, y = 23.15m)
  const saram = new THREE.Group();
  saram.position.set(-516, 23.15, -11);
  group.add(saram);
  const sTrunk = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.6, 0.9, 5.5, 8)), darkWoodMat);
  sTrunk.position.y = 2.75;
  const sCrown = new THREE.Mesh(regGeo(new THREE.DodecahedronGeometry(3.8, 1)), shadeGreenMat);
  sCrown.position.y = 6.8;
  const sAltar = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(3.2, 3.4, 0.8, 12)), graniteMat);
  sAltar.position.y = 0.4;
  // Bundle of ceremonial arrows placed respectfully around altar
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const arrow = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 5)), darkWoodMat);
    arrow.position.set(Math.cos(ang) * 2.2, 1.3, Math.sin(ang) * 2.2);
    arrow.rotation.z = Math.cos(ang) * 0.25;
    saram.add(arrow);
  }
  saram.add(sTrunk, sCrown, sAltar);
  addTriBoard(saram, 'ശരംകുത്തി · 400 മീ', 'சரம்குத்தி · 400 மீ', 'Saramkuthi · Sacred Arrow Shrine', 0, 4.4, 4.2, 8.8, 2.1, 0);

  landmarks.push({
    id: 'saramkuthi',
    name: 'Saramkuthi',
    district: 'Sabarimala Trail',
    x: -516,
    y: 25,
    z: -11,
    radius: 26,
    description: 'Traditional trekking milestone where Kanni Ayyappas respectfully offer wooden arrows.',
  });

  // =========================================================================
  // 3. SANNIDHANAM COMPLEX — Real Relative Layout (y = 23.15m)
  // =========================================================================
  const sann = new THREE.Group();
  sann.position.set(-570, 23.15, 0);
  group.add(sann);

  // Kodimaram (Sacred Golden Flagstaff) aligned directly east of Srikovil
  const flagBase = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(1.1, 1.45, 2.2, 12)), brassMat);
  flagBase.position.set(17.5, 1.1, -6.5);
  const flagPole = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.24, 0.42, 18.0, 12)), goldMat);
  flagPole.position.set(17.5, 10.9, -6.5);
  const flagBanner = new THREE.Mesh(
    regGeo(new THREE.PlaneGeometry(3.8, 1.6)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide }))
  );
  flagBanner.position.set(19.4, 17.8, -6.5);
  sann.add(flagBase, flagPole, flagBanner);

  // Balipeedam (carved granite/brass sacrificial altar) & Namaskara Mandapam
  const bali = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.75, 1.25, 1.9, 8)), brassMat);
  bali.position.set(2.5, 0.95, 0);
  const mandapamFloor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(5.6, 0.45, 5.6)), graniteMat);
  mandapamFloor.position.set(-0.2, 0.25, 0);
  const mandapamRoof = new THREE.Mesh(regGeo(new THREE.ConeGeometry(4.6, 2.2, 4)), copperMat);
  mandapamRoof.rotation.y = Math.PI / 4;
  mandapamRoof.position.set(-0.2, 5.2, 0);
  sann.add(bali, mandapamFloor, mandapamRoof);
  for (const px of [-2.2, 2.2]) {
    for (const pz of [-2.2, 2.2]) {
      const col = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 8)), brassMat);
      col.position.set(-0.2 + px, 2.5, pz);
      sann.add(col);
    }
  }

  // Valiya Kadutha Swamy (north base of Pathinettam Padi) & Karuppaswami (south base)
  addSmallShrine(
    sann,
    15.5,
    0,
    -9.8,
    4.6,
    3.2,
    4.2,
    tileRoofMat,
    creamWallMat,
    'വലിയ കടുത്ത',
    'வலிய கடுத்த',
    'Valiya Kadutha',
    Math.PI / 2
  );
  addSmallShrine(
    sann,
    15.5,
    0,
    9.8,
    4.6,
    3.2,
    4.2,
    tileRoofMat,
    creamWallMat,
    'കറുപ്പസ്വാമി',
    'கருப்பசாமி',
    'Karuppaswami',
    Math.PI / 2
  );

  // Vavar Nada (authentic green-canopied shrine dedicated to Vavar Swamy)
  const vavar = new THREE.Group();
  vavar.position.set(14.5, 0, 19.5);
  sann.add(vavar);
  const vBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(6.8, 3.6, 6.8)), creamWallMat);
  vBase.position.y = 1.8;
  const vCloth = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.0, 0.65, 7.0)), vavarGreenMat);
  vCloth.position.y = 3.8;
  const vDome = new THREE.Mesh(regGeo(new THREE.BoxGeometry(5.6, 1.4, 5.6)), tileRoofMat);
  vDome.position.y = 4.6;
  vavar.add(vBase, vCloth, vDome);
  addOilLamp(vavar, 4.0, 0, 0, 1.4);
  addTriBoard(vavar, 'വാവർ നട', 'வாவர் நடை', 'Vavar Nada Shrine', 3.9, 5.6, 0, 6.4, 1.7, Math.PI / 2, '#14532d', '#fde047');

  // Malikappurathamma Temple (north-west adjacent to main Srikovil)
  addSmallShrine(
    sann,
    -18,
    0,
    -24,
    10.5,
    4.8,
    10.5,
    copperMat,
    creamWallMat,
    'മാളികപ്പുറത്തമ്മ',
    'மாளிகைப்புறத்தம்மன்',
    'Malikappurathamma',
    0
  );

  // Manimandapam (adjacent ceremonial pavilion beside Malikappurathamma)
  const mani = new THREE.Group();
  mani.position.set(-6, 0, -21);
  sann.add(mani);
  const maniPad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(8.5, 0.6, 8.5)), graniteMat);
  maniPad.position.y = 0.3;
  const maniRoof = new THREE.Mesh(regGeo(new THREE.ConeGeometry(6.8, 3.1, 4)), tileRoofMat);
  maniRoof.rotation.y = Math.PI / 4;
  maniRoof.position.y = 6.2;
  mani.add(maniPad, maniRoof);
  for (const px of [-3.4, 3.4]) {
    for (const pz of [-3.4, 3.4]) {
      const p = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.2, 0.24, 4.6, 8)), brassMat);
      p.position.set(px, 2.7, pz);
      mani.add(p);
    }
  }
  addTriBoard(mani, 'മണിമണ്ഡപം', 'மணிமண்டபம்', 'Manimandapam', 0, 4.9, 4.4, 6.8, 1.6, 0);

  // Deepastambham (Tall multi-tiered brass lamp pillar)
  const deepa = new THREE.Group();
  deepa.position.set(17.5, 0, 6.5);
  sann.add(deepa);
  const dShaft = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.22, 0.52, 7.6, 10)), brassMat);
  dShaft.position.y = 3.8;
  deepa.add(dShaft);
  for (let t = 0; t < 4; t++) {
    const r = 1.35 - t * 0.24;
    const tier = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(r, r * 0.72, 0.2, 12)), brassMat);
    tier.position.y = 2.0 + t * 1.5;
    deepa.add(tier);
    for (let a = 0; a < 4; a++) {
      const ang = (a / 4) * Math.PI * 2;
      const fl = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.09, 0.25, 6)), flameMat);
      fl.position.set(Math.cos(ang) * (r - 0.12), 2.25 + t * 1.5, Math.sin(ang) * (r - 0.12));
      flameMeshes.push(fl);
      deepa.add(fl);
    }
  }

  // Nadappanthal — Shaded queue corridor leading directly to Pathinettam Padi
  const nada = new THREE.Group();
  nada.position.set(32, 0, 0);
  sann.add(nada);
  const nadaRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(28, 0.45, 16)), shadeGreenMat);
  nadaRoof.position.set(0, 5.2, 0);
  nada.add(nadaRoof);
  for (const px of [-12, 0, 12]) {
    for (const pz of [-7.2, 7.2]) {
      const post = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.18, 0.2, 5.2, 8)), ironMat);
      post.position.set(px, 2.6, pz);
      nada.add(post);
    }
  }
  for (const rz of [-3.6, 0, 3.6]) {
    const rail = new THREE.Mesh(regGeo(new THREE.BoxGeometry(24, 0.14, 0.14)), ironMat);
    rail.position.set(0, 1.15, rz);
    nada.add(rail);
  }
  addTriBoard(nada, 'വലിയ നടപ്പന്തൽ · ക്യൂ', 'நடப்பந்தல் · வரிசை வளாகம்', 'Nadappanthal Queue Canopy', 14.2, 5.6, 0, 9.6, 2.4, Math.PI / 2);

  // Annadanam Mandapam (Free dining hall)
  const anna = new THREE.Group();
  anna.position.set(6, 0, -40);
  sann.add(anna);
  const annaWall = new THREE.Mesh(regGeo(new THREE.BoxGeometry(30, 5.4, 14)), creamWallMat);
  annaWall.position.y = 2.7;
  const annaRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(33, 0.5, 18)), tileRoofMat);
  annaRoof.position.y = 6.2;
  anna.add(annaWall, annaRoof);
  addTriBoard(anna, 'അന്നദാന മണ്ഡപം', 'அன்னதான மண்டபம்', 'Annadanam Dining Hall', 0, 5.6, 7.4, 12, 2.6, 0);
  colliders.push({
    minX: -570 + 6 - 15,
    maxX: -570 + 6 + 15,
    minY: 22,
    maxY: 31,
    minZ: -40 - 7,
    maxZ: -40 + 7,
    kind: 'building',
  });

  // Pilgrim Accommodation Guesthouse Block (south-west ridge)
  const accom = new THREE.Group();
  accom.position.set(-14, 0, 42);
  sann.add(accom);
  const acBody = new THREE.Mesh(regGeo(new THREE.BoxGeometry(28, 7.5, 12)), creamWallMat);
  acBody.position.y = 3.75;
  const acRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(30, 0.6, 14)), tileRoofMat);
  acRoof.position.y = 7.8;
  accom.add(acBody, acRoof);
  addTriBoard(accom, 'തീർത്ഥാടക താമസസൗകര്യം', 'பக்தர்கள் தங்கும் விடுதி', 'Pilgrim Accommodation', 0, 6.2, -6.3, 12, 2.4, Math.PI);
  colliders.push({
    minX: -570 - 14 - 14,
    maxX: -570 - 14 + 14,
    minY: 22,
    maxY: 32,
    minZ: 42 - 6,
    maxZ: 42 + 6,
    kind: 'building',
  });

  // Prasadam Counters, Flower/Coconut Shops, Drinking Water, Restrooms & Medical Aid
  addPilgrimStall(sann, 24, 0, -28, 0, 'അരവണ പ്രസാദം', 'அரவணை பிரசாதம்', 'Aravana & Appam Counter', 0x92400e);
  addPilgrimStall(sann, 24, 0, -14, Math.PI / 2, 'പൂവ് · മാല · തേങ്ങ', 'பூ · மாலை · தேங்காய்', 'Garlands & Sacred Items', 0xb45309);
  addTriBoard(sann, 'കുടിവെള്ളം · ശുചിമുറി', 'குடிநீர் · கழிவறை', 'Drinking Water & Restrooms', 34, 3.8, -22, 9.2, 2.4, Math.PI / 2, '#0c4a6e', '#7dd3fc');
  addTriBoard(sann, 'വൈദ്യസഹായ കേന്ദ്രം', 'மருத்துவ உதவி மையம்', 'Sannidhanam Medical Aid', 34, 3.8, 18, 9.2, 2.4, Math.PI / 2, '#450a0a', '#fca5a5');

  // Respectful Restricted Sanctum Boundary Rail (prevents walking inside Srikovil)
  const boundaryRail = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.28, 1.35, 11.5)), brassMat);
  boundaryRail.position.set(-10.5, 0.7, 0);
  sann.add(boundaryRail);
  colliders.push({
    minX: -582.5,
    maxX: -579.0,
    minY: 22,
    maxY: 29,
    minZ: -7,
    maxZ: 7,
    kind: 'building',
  });

  // =========================================================================
  // 4. WESTERN GHATS FOREST, MIST & ANIMATED IRUMUDI PILGRIMS
  // =========================================================================
  const treeCount = 78;
  const trunkGeo = regGeo(new THREE.CylinderGeometry(0.32, 0.56, 8.2, 6));
  trunkGeo.translate(0, 4.1, 0);
  const trunkMat = regMat(new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.95 }));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

  const canopyGeo = regGeo(new THREE.ConeGeometry(4.2, 9.5, 7));
  canopyGeo.translate(0, 10.2, 0);
  const canopyMat = regMat(new THREE.MeshStandardMaterial({ color: 0x1c4f2b, roughness: 0.9 }));
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2;
    const rad = 68 + (i % 5) * 18;
    const tx = -575 + Math.cos(angle) * rad * 1.1;
    const tz = Math.sin(angle) * rad * 1.65;
    if (tx > -435 && Math.abs(tz) < 55) continue;
    const ty = tx < -492 ? 22.8 : 0.2;
    const sc = 0.85 + (i % 4) * 0.28;
    dummy.position.set(tx, ty, tz);
    dummy.scale.setScalar(sc);
    dummy.rotation.y = i * 1.1;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    canopyInst.setMatrixAt(i, dummy.matrix);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  group.add(trunkInst, canopyInst);

  const mistMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: isSoftwareGl ? 0.08 : 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  for (let i = 0; i < 6; i++) {
    const mist = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(95, 22)), mistMat);
    const mx = -520 - i * 32;
    mist.position.set(mx, 28 + (i % 3) * 10, -110 + i * 44);
    mist.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.45;
    group.add(mist);
    mistPlanes.push({ mesh: mist, baseX: mx, phase: i * 1.3 });
  }

  const makePilgrim = (
    shirtHex: number,
    veshtiHex: number,
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    speed: number,
    phase: number
  ) => {
    const g = new THREE.Group();
    const skinMat = regMat(new THREE.MeshStandardMaterial({ color: 0x9b6438, roughness: 0.78 }));
    const topMat = regMat(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.78 }));
    const dhotiMat = regMat(new THREE.MeshStandardMaterial({ color: veshtiHex, roughness: 0.85 }));

    const torso = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.46, 0.62, 0.26)), topMat);
    torso.position.y = 1.02;
    const head = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.18, 9, 7)), skinMat);
    head.position.y = 1.52;
    const irumudi = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.24, 9, 7)),
      regMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }))
    );
    irumudi.scale.set(1.15, 0.72, 1.15);
    irumudi.position.y = 1.82;

    const legGeo = regGeo(new THREE.BoxGeometry(0.17, 0.7, 0.17));
    legGeo.translate(0, -0.35, 0);
    const leftLeg = new THREE.Mesh(legGeo, dhotiMat);
    leftLeg.position.set(-0.12, 0.7, 0);
    const rightLeg = new THREE.Mesh(legGeo, dhotiMat);
    rightLeg.position.set(0.12, 0.7, 0);

    g.add(torso, head, irumudi, leftLeg, rightLeg);
    g.position.copy(p0);
    group.add(g);
    pilgrims.push({ group: g, leftLeg, rightLeg, p0, p1, speed, phase });
  };

  // Walking pilgrims along Pamba base, Nadappanthal queue & Sannidhanam courtyard
  makePilgrim(0x111827, 0x1f2937, new THREE.Vector3(-402, 0.48, -20), new THREE.Vector3(-402, 0.48, 28), 0.11, 0.1);
  makePilgrim(0x1d4ed8, 0x1e3a8a, new THREE.Vector3(-404, 0.48, -16), new THREE.Vector3(-404, 0.48, 26), 0.1, 0.9);
  makePilgrim(0x0f172a, 0x111827, new THREE.Vector3(-400, 0.48, 24), new THREE.Vector3(-400, 0.48, -18), 0.095, 2.2);
  makePilgrim(0x111827, 0x111827, new THREE.Vector3(-525, 23.15, -2), new THREE.Vector3(-548, 23.15, -2), 0.12, 0.4);
  makePilgrim(0xc2410c, 0x111827, new THREE.Vector3(-527, 23.15, 2), new THREE.Vector3(-549, 23.15, 2), 0.11, 1.4);
  makePilgrim(0x1e3a8a, 0x111827, new THREE.Vector3(-532, 23.15, -1), new THREE.Vector3(-550, 23.15, -1), 0.1, 2.6);
  makePilgrim(0x111827, 0x1f2937, new THREE.Vector3(-544, 23.15, -26), new THREE.Vector3(-566, 23.15, -26), 0.13, 3.1);
  makePilgrim(0x111827, 0x111827, new THREE.Vector3(-568, 23.15, -22), new THREE.Vector3(-545, 23.15, -22), 0.12, 4.0);
  makePilgrim(0x0f172a, 0x1d4ed8, new THREE.Vector3(-549, 23.15, 16), new THREE.Vector3(-564, 23.15, -14), 0.09, 5.1);

  exploreSites.push({
    id: 'pamba_ghat',
    name: 'Pamba Ganapathy & River Ghat',
    tamilName: 'பம்பா கணபதி மற்றும் நதி துறை',
    kind: 'temple',
    entranceX: -404,
    entranceZ: 0,
    entranceRadius: 22,
    walkSpawnX: -414,
    walkSpawnY: 0.52,
    walkSpawnZ: -12,
    walkSpawnYaw: Math.PI / 2,
    hoursLabel: 'Open 24 Hours · Pilgrimage Base',
  });

  landmarks.push({
    id: 'malikappurathamma',
    name: 'Malikappurathamma & Manimandapam',
    district: 'Sabarimala Hills',
    x: -588,
    y: 26,
    z: -24,
    radius: 30,
    description: 'Adjacent sacred shrines north-west of the main Srikovil.',
  });
  landmarks.push({
    id: 'sannidhanam_annadanam',
    name: 'Sannidhanam Annadanam & Shops',
    district: 'Sabarimala Hills',
    x: -564,
    y: 26,
    z: -40,
    radius: 36,
    description: 'Free Annadanam dining hall, Aravana counter, medical aid & queue canopy.',
  });

  const update = (_dt: number, time: number, _nightFactor: number) => {
    const fl = 0.88 + Math.sin(time * 9.5) * 0.16;
    for (let i = 0; i < flameMeshes.length; i++) {
      flameMeshes[i].scale.set(1, fl + (i % 3) * 0.04, 1);
    }
    for (const m of mistPlanes) {
      m.mesh.position.x = m.baseX + Math.sin(time * 0.12 + m.phase) * 14;
    }
    for (const p of pilgrims) {
      const cycle = (time * p.speed + p.phase) % 2;
      const forward = cycle <= 1;
      const t = forward ? cycle : 2 - cycle;
      p.group.position.lerpVectors(p.p0, p.p1, t);
      const dx = forward ? p.p1.x - p.p0.x : p.p0.x - p.p1.x;
      const dz = forward ? p.p1.z - p.p0.z : p.p0.z - p.p1.z;
      p.group.rotation.y = Math.atan2(dx, dz);
      const swing = Math.sin(time * 5.2 + p.phase) * 0.42;
      p.leftLeg.rotation.x = swing;
      p.rightLeg.rotation.x = -swing;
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
