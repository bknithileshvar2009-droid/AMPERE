import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { ColliderBox, ExploreSiteDef } from './types';

export interface TempleComplexes {
  group: THREE.Group;
  colliders: ColliderBox[];
  exploreSites: ExploreSiteDef[];
  update: (dt: number, time: number, nightFactor: number) => void;
  dispose: () => void;
}

export function buildExplorableTemples(
  scene: THREE.Scene,
  textures: TextureLibrary,
  isSoftwareGl: boolean
): TempleComplexes {
  const group = new THREE.Group();
  scene.add(group);

  const colliders: ColliderBox[] = [];
  const mats: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Authentic South Indian temple PBR materials
  const carvedGraniteMat = reg(
    new THREE.MeshStandardMaterial({
      map: textures.carvedGraniteMap,
      bumpMap: textures.carvedGraniteBump,
      bumpScale: 0.09,
      roughness: 0.84,
      metalness: 0.06,
    })
  );
  const darkGraniteMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4b463f,
      bumpMap: textures.carvedGraniteBump,
      bumpScale: 0.1,
      roughness: 0.88,
      metalness: 0.08,
    })
  );
  const creamPillarMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf0dfbe,
      roughness: 0.72,
      metalness: 0.06,
    })
  );
  const mandalaCeilMat = reg(
    new THREE.MeshStandardMaterial({
      map: textures.templeMandalaCeilingMap,
      roughness: 0.6,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const goldMat = reg(new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.24, metalness: 0.9 }));
  const brassMat = reg(new THREE.MeshStandardMaterial({ color: 0xd49635, roughness: 0.3, metalness: 0.86 }));
  const silverMat = reg(new THREE.MeshStandardMaterial({ color: 0xdce3ea, roughness: 0.22, metalness: 0.9 }));
  const redTrimMat = reg(new THREE.MeshStandardMaterial({ color: 0xa61f1f, roughness: 0.58 }));
  const greenTrimMat = reg(new THREE.MeshStandardMaterial({ color: 0x187a4a, roughness: 0.62 }));
  const orangeMarigoldMat = reg(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.76 }));
  const railSteelMat = reg(new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.35, metalness: 0.82 }));
  const ironFenceMat = reg(new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.48, metalness: 0.78 }));
  const whiteMat = reg(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
  const tileRoofMat = reg(
    new THREE.MeshStandardMaterial({ map: textures.tileRoofMap, roughness: 0.82, metalness: 0.05 })
  );
  const lampFlameMat = reg(new THREE.MeshBasicMaterial({ color: 0xffc857 }));
  const sanctumGlowMat = reg(new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  const incenseMat = reg(
    new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    })
  );
  const riverWaterMat = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x1d6f85,
      bumpMap: textures.waterBumpMap,
      bumpScale: 0.25,
      roughness: 0.14,
      metalness: 0.2,
      clearcoat: 1,
    })
  );
  const redStripMat = reg(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.68 }));

  const flameMeshes: THREE.Mesh[] = [];
  const incenseWisps: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  const bellPivots: THREE.Group[] = [];

  // Reusable sculpted Dravidian pillar with base plinth, fluted shaft, lotus neck, & colorful yali corbel bracket!
  const addDravidianPillar = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    h: number,
    painted: boolean
  ) => {
    const pMat = painted ? creamPillarMat : carvedGraniteMat;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.75, 1.15), painted ? redTrimMat : darkGraniteMat);
    base.position.set(x, y + 0.375, z);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.76, h - 1.65, 0.76), pMat);
    shaft.position.set(x, y + 0.75 + (h - 1.65) / 2, z);
    shaft.castShadow = !isSoftwareGl;
    shaft.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.45, 1.18), painted ? greenTrimMat : darkGraniteMat);
    cap.position.set(x, y + h - 0.68, z);
    // Decorative lion / yali bracket block facing inward
    const yali = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 0.55), painted ? goldMat : carvedGraniteMat);
    yali.position.set(x, y + h - 0.26, z);
    parent.add(base, shaft, cap, yali);
    if (painted) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.84), redTrimMat);
      band.position.set(x, y + h * 0.48, z);
      parent.add(band);
    }
  };

  // Brass standing oil lamp (Kuthuvilakku) with animated flame
  const addKuthuvilakku = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.14, 8), brassMat);
    foot.position.set(x, y + 0.07, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.25, 8), brassMat);
    stem.position.set(x, y + 0.72, z);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.12, 0.16, 10), brassMat);
    bowl.position.set(x, y + 1.38, z);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 6), lampFlameMat);
    flame.position.set(x, y + 1.58, z);
    parent.add(foot, stem, bowl, flame);
    flameMeshes.push(flame);
  };

  // Hanging brass temple bell
  const addTempleBell = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const piv = new THREE.Group();
    piv.position.set(x, y, z);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 5), brassMat);
    chain.position.y = -0.7;
    const bellBody = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.56, 10), brassMat);
    bellBody.position.y = -1.56;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 6, 12), goldMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = -1.84;
    piv.add(chain, bellBody, lip);
    parent.add(piv);
    bellPivots.push(piv);
  };

  // Subtle incense smoke puffs rising near sanctum
  const addIncense = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    for (let i = 0; i < 3; i++) {
      const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.45 + i * 0.16, 6, 6), incenseMat);
      wisp.position.set(x + (i - 1) * 0.3, y + i * 0.7, z);
      parent.add(wisp);
      incenseWisps.push({ mesh: wisp, baseY: y, phase: i * 2.1 });
    }
  };

  // =====================================================================
  // 1. SRIRANGAM RANGANATHASWAMY TEMPLE — Enterable Painted Mandapam & Sanctum!
  //    Situated at (-120, -536) behind the 7-tier Rajagopuram (-120, -490)
  // =====================================================================
  const sri = new THREE.Group();
  sri.position.set(-120, 0.18, -536);
  group.add(sri);

  // Polished granite courtyard floor
  const sriFloor = new THREE.Mesh(new THREE.BoxGeometry(34, 0.3, 46), darkGraniteMat);
  sriFloor.position.set(0, 0.15, 0);
  sriFloor.receiveShadow = true;
  sri.add(sriFloor);

  // Side colonnade walls (open front entrance facing +Z!)
  for (const s of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8.2, 44), carvedGraniteMat);
    sideWall.position.set(s * 16.3, 4.1, 0);
    sideWall.receiveShadow = true;
    sri.add(sideWall);
    colliders.push({
      minX: -120 + s * 16.3 - 0.8,
      maxX: -120 + s * 16.3 + 0.8,
      minY: 0,
      maxY: 9,
      minZ: -536 - 22,
      maxZ: -536 + 22,
      kind: 'building',
    });
  }

  // Famous painted cobalt-blue Mandala Mandapam ceiling above central corridor!
  const sriCeil = new THREE.Mesh(new THREE.PlaneGeometry(18, 44), mandalaCeilMat);
  sriCeil.rotation.x = Math.PI / 2;
  sriCeil.position.set(0, 7.6, 0);
  sri.add(sriCeil);

  // Double side corridor granite roofs leaving soft golden sky slits on outer flanks
  for (const s of [-1, 1]) {
    const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.7, 44), carvedGraniteMat);
    wingRoof.position.set(s * 12.6, 7.9, 0);
    sri.add(wingRoof);
  }

  // Two majestic rows of sculpted pillars with colorful yali corbels
  for (let pz = -16; pz <= 18; pz += 6.5) {
    addDravidianPillar(sri, -6.2, 0.3, pz, 7.3, true);
    addDravidianPillar(sri, 6.2, 0.3, pz, 7.3, true);
    addDravidianPillar(sri, -12.2, 0.3, pz, 7.3, false);
    addDravidianPillar(sri, 12.2, 0.3, pz, 7.3, false);
  }

  // Sanctum entrance wall with Vaishnava Thirunamam plaques & golden doorway frame (respectful restricted sanctum!)
  const sriBack = new THREE.Mesh(new THREE.BoxGeometry(33, 8.2, 1.8), carvedGraniteMat);
  sriBack.position.set(0, 4.1, -21);
  sri.add(sriBack);
  const sriDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(6.8, 5.6, 0.8), goldMat);
  sriDoorFrame.position.set(0, 2.9, -19.9);
  const sriDoorGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), sanctumGlowMat);
  sriDoorGlow.position.set(0, 2.6, -19.45);
  // Stylized golden deity silhouette alcove inside sanctum
  const sriIdol = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 2.6, 10), goldMat);
  sriIdol.position.set(0, 2.0, -19.1);
  const sriGarland = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.16, 6, 16), orangeMarigoldMat);
  sriGarland.position.set(0, 2.4, -18.8);
  sri.add(sriDoorFrame, sriDoorGlow, sriIdol, sriGarland);

  // Iconic white & red Thirunamam (U-emblem) plaques flanking the sanctum doorway!
  for (const sx of [-5.2, 5.2]) {
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.2), whiteMat);
    plaque.position.set(sx, 3.6, -19.95);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.4, 0.24), redTrimMat);
    mark.position.set(sx, 3.6, -19.9);
    sri.add(plaque, mark);
  }

  // Respectful stainless-steel queue barricades keeping devotees at sanctum threshold
  const qBar = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.1, 0.1), railSteelMat);
  qBar.position.set(0, 1.05, -13.5);
  const qBarL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), railSteelMat);
  qBarL.position.set(-4.6, 0.55, -13.5);
  const qBarR = qBarL.clone();
  qBarR.position.x = 4.6;
  sri.add(qBar, qBarL, qBarR);

  // Hanging bells, brass Kuthuvilakku oil lamps & gentle incense wisps
  addTempleBell(sri, 0, 7.5, 4.0);
  addTempleBell(sri, -2.5, 7.5, -10.5);
  addKuthuvilakku(sri, -3.4, 0.3, -15.5);
  addKuthuvilakku(sri, 3.4, 0.3, -15.5);
  addKuthuvilakku(sri, -3.8, 0.3, 10.5);
  addKuthuvilakku(sri, 3.8, 0.3, 10.5);
  addIncense(sri, 0, 2.4, -17.0);

  // Golden Vimanam tower soaring directly above the sanctum roof!
  const vimanamBase = new THREE.Mesh(new THREE.BoxGeometry(12, 4.5, 12), carvedGraniteMat);
  vimanamBase.position.set(0, 10.2, -16);
  const vimanamGold = new THREE.Mesh(new THREE.ConeGeometry(7.2, 11, 4), goldMat);
  vimanamGold.rotation.y = Math.PI / 4;
  vimanamGold.position.set(0, 17.8, -16);
  sri.add(vimanamBase, vimanamGold);

  // Red & white striped outer temple compound walls (matching classic TN temple style!)
  for (let i = -3; i <= 3; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(18, 6.2, 0.4), i % 2 === 0 ? whiteMat : redStripMat);
    stripe.position.set(i * 18, 3.1, -28.5);
    sri.add(stripe);
  }

  // =====================================================================
  // 2. RAMESWARAM RAMANATHASWAMY TEMPLE — Iconic Endless Painted Corridor!
  //    Situated at (636, 60) running straight west->east into the Gopuram
  // =====================================================================
  const ram = new THREE.Group();
  ram.position.set(632, 0.2, 60);
  ram.rotation.y = -Math.PI / 2; // Local -Z runs east toward the shrine
  group.add(ram);

  const ramFloor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 52), carvedGraniteMat);
  ramFloor.position.set(0, 0.15, 0);
  ramFloor.receiveShadow = true;
  ram.add(ramFloor);

  // World-famous vibrant cobalt-blue repeating Mandala ceiling!
  const ramCeil = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 52), mandalaCeilMat);
  ramCeil.rotation.x = Math.PI / 2;
  ramCeil.position.set(0, 8.2, 0);
  ram.add(ramCeil);

  // Outer carved stone slab roof above mandala ceiling
  const ramOuterRoof = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.6, 52.5), creamPillarMat);
  ramOuterRoof.position.set(0, 8.6, 0);
  ram.add(ramOuterRoof);

  // Raised side walkways + 10 pairs of painted cream/gold fluted pillars with red/green lotus corbels
  for (const s of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 52), carvedGraniteMat);
    curb.position.set(s * 6.4, 0.55, 0);
    ram.add(curb);
  }
  for (let pz = -22; pz <= 22; pz += 5.5) {
    addDravidianPillar(ram, -5.2, 0.9, pz, 7.3, true);
    addDravidianPillar(ram, 5.2, 0.9, pz, 7.3, true);
  }

  // Sacred miniature temple chariot / Nandi shrine glowing at the far end of the corridor
  const ramShrine = new THREE.Mesh(new THREE.BoxGeometry(5.2, 5.2, 4.2), goldMat);
  ramShrine.position.set(0, 2.8, -23.5);
  const ramGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.6), sanctumGlowMat);
  ramGlow.position.set(0, 2.5, -21.3);
  ram.add(ramShrine, ramGlow);
  addKuthuvilakku(ram, -2.6, 0.3, -18);
  addKuthuvilakku(ram, 2.6, 0.3, -18);
  addTempleBell(ram, 0, 8.0, 2.0);
  addIncense(ram, 0, 2.0, -19.5);

  // =====================================================================
  // 3. THIRUVANAIKAVAL JAMBUKESWARAR TEMPLE — Pillared Mandapam & Sacred Tank
  //    Situated at (120, -496) overlooking the stepped tank (-535)
  // =====================================================================
  const thi = new THREE.Group();
  thi.position.set(120, 0.18, -496);
  group.add(thi);

  const thiFloor = new THREE.Mesh(new THREE.BoxGeometry(28, 0.3, 22), darkGraniteMat);
  thiFloor.position.set(0, 0.15, 0);
  thiFloor.receiveShadow = true;
  thi.add(thiFloor);
  const thiRoof = new THREE.Mesh(new THREE.BoxGeometry(28, 0.85, 22), carvedGraniteMat);
  thiRoof.position.set(0, 7.6, 0);
  thi.add(thiRoof);

  for (const px of [-10, -4.5, 4.5, 10]) {
    for (const pz of [-8, 0, 8]) {
      addDravidianPillar(thi, px, 0.3, pz, 7.1, false);
    }
  }
  const thiSanctum = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.2, 3.2), carvedGraniteMat);
  thiSanctum.position.set(0, 2.9, -9.2);
  const thiGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.8), sanctumGlowMat);
  thiGlow.position.set(0, 2.4, -7.5);
  thi.add(thiSanctum, thiGlow);
  addKuthuvilakku(thi, -2.5, 0.3, -6.0);
  addKuthuvilakku(thi, 2.5, 0.3, -6.0);
  addTempleBell(thi, 0, 7.2, 2.0);
  addIncense(thi, 0, 2.2, -6.5);

  // =====================================================================
  // 4. SABARIMALA AYYAPPA TEMPLE & PAMBA RIVER — Kerala Golden Gabled Shrine!
  //    Situated at (-570, 23.1, 0) + Flowing Pamba River at (-452, 0.2, -80..80)
  // =====================================================================
  const saba = new THREE.Group();
  saba.position.set(-576, 23.15, 0);
  group.add(saba);

  // Traditional Kerala stone courtyard & surrounding Chuttambalam colonnade perimeter
  const sabaPav = new THREE.Mesh(new THREE.BoxGeometry(30, 0.45, 34), darkGraniteMat);
  sabaPav.position.set(-4, 0.22, 0);
  saba.add(sabaPav);

  // Chuttambalam perimeter cloister walls (North, South, West + open East entrance facing Namaskara Mandapam)
  const chuttWestWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.6, 32), creamPillarMat);
  chuttWestWall.position.set(-18.2, 2.5, 0);
  const chuttWestRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 34), tileRoofMat);
  chuttWestRoof.position.set(-18.2, 5.1, 0);
  chuttWestRoof.rotation.z = 0.22;
  saba.add(chuttWestWall, chuttWestRoof);

  for (const s of [-1, 1]) {
    const chuttSideWall = new THREE.Mesh(new THREE.BoxGeometry(27, 4.6, 1.1), creamPillarMat);
    chuttSideWall.position.set(-5, 2.5, s * 15.6);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(29, 0.45, 9.5), tileRoofMat);
    wing.position.set(-5, 5.6, s * 13.8);
    wing.rotation.x = s * 0.42;
    saba.add(chuttSideWall, wing);

    // Chuttambalam inner colonnade granite pillars
    for (let px = -14; px <= 5; px += 4.75) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.5, 8), darkGraniteMat);
      col.position.set(px, 2.5, s * 10.6);
      saba.add(col);
    }
  }

  // Main Golden-Plated Kerala Srikovil (Sanctum Sanctorum) + Brass Sopanam steps
  const srikovilPlinth = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.9, 13.8), darkGraniteMat);
  srikovilPlinth.position.set(-8, 0.65, 0);
  const srikovilBody = new THREE.Mesh(new THREE.BoxGeometry(10.6, 6.2, 12.2), darkGraniteMat);
  srikovilBody.position.set(-8, 4.1, 0);
  const srikovilBrassBand = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.45, 12.4), goldMat);
  srikovilBrassBand.position.set(-8, 6.9, 0);
  const srikovilWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 4.8), silverMat);
  srikovilWall.position.set(-2.55, 3.6, 0);
  const srikovilGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.9), sanctumGlowMat);
  srikovilGlow.rotation.y = Math.PI / 2;
  srikovilGlow.position.set(-2.18, 3.3, 0);
  // Iconic golden idol silhouette inside sanctum + Sopanam doorway brass steps
  const ayyappaIdol = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.2, 8), goldMat);
  ayyappaIdol.position.set(-2.5, 2.8, 0);
  saba.add(srikovilPlinth, srikovilBody, srikovilBrassBand, srikovilWall, srikovilGlow, ayyappaIdol);
  for (let st = 0; st < 3; st++) {
    const sopStep = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, 3.8), brassMat);
    sopStep.position.set(-1.7 + st * 0.42, 0.55 + (2 - st) * 0.26, 0);
    saba.add(sopStep);
  }

  // Two-tier Kerala Golden Plated Roof + Ornate Mukhamandapam East Gable + Three Thazhikakudam Finials
  const lowerGoldEaves = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.42, 16.4), goldMat);
  lowerGoldEaves.position.set(-8, 7.6, 0);
  const upperPyramidalRoof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 4.4, 4), goldMat);
  upperPyramidalRoof.rotation.y = Math.PI / 4;
  upperPyramidalRoof.position.set(-8, 10.6, 0);
  const eastGableRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.6, 4), goldMat);
  eastGableRoof.rotation.y = Math.PI / 4;
  eastGableRoof.position.set(-1.8, 8.2, 0);
  saba.add(lowerGoldEaves, upperPyramidalRoof, eastGableRoof);

  for (const [fx, fy, fz] of [
    [-8, 13.3, 0],
    [-11.2, 11.4, 0],
    [-1.8, 10.0, 0],
  ]) {
    const thazhika = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.85, 10), goldMat);
    thazhika.position.set(fx, fy, fz);
    saba.add(thazhika);
  }

  // Black iron pilgrimage crowd queue barricades leading up to the sanctum courtyard
  for (const fz of [-4.6, 4.6]) {
    const fence = new THREE.Mesh(new THREE.BoxGeometry(11, 1.2, 0.16), ironFenceMat);
    fence.position.set(4, 0.8, fz);
    saba.add(fence);
  }
  addKuthuvilakku(saba, -0.5, 0.45, -2.5);
  addKuthuvilakku(saba, -0.5, 0.45, 2.5);
  addTempleBell(saba, 2.2, 5.4, -2.6);
  addIncense(saba, -1.2, 2.4, 0);

  // Sacred PAMBA RIVER curving at the foot of Sabarimala Ghat hill!
  const pambaPts = [
    new THREE.Vector3(-420, 0.25, -180),
    new THREE.Vector3(-448, 0.25, -80),
    new THREE.Vector3(-436, 0.25, 25),
    new THREE.Vector3(-458, 0.25, 120),
    new THREE.Vector3(-426, 0.25, 210),
  ];
  const pambaCurve = new THREE.CatmullRomCurve3(pambaPts);
  const pambaGeo = new THREE.TubeGeometry(pambaCurve, 32, 13, 6, false);
  pambaGeo.scale(1, 0.04, 1);
  const pambaRiver = new THREE.Mesh(pambaGeo, riverWaterMat);
  pambaRiver.position.y = 0.22;
  group.add(pambaRiver);

  // Stone bathing steps along Pamba Riverbank
  for (let st = 0; st < 3; st++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 18), carvedGraniteMat);
    step.position.set(-423 + st * 1.4, 0.2 + st * 0.28, -32);
    group.add(step);
  }

  // Register REAL enterable walking sites for all 4 temples!
  const exploreSites: ExploreSiteDef[] = [
    {
      id: 'srirangam',
      name: 'Srirangam Ranganathaswamy Temple',
      tamilName: 'ஸ்ரீரங்கம் ரங்கநாதர் கோவில்',
      kind: 'temple',
      entranceX: -120,
      entranceZ: -492,
      entranceRadius: 24,
      walkSpawnX: -120,
      walkSpawnY: 0.45,
      walkSpawnZ: -518,
      walkSpawnYaw: 0, // facing -Z toward painted mandala hall & sanctum
      bellX: -120,
      bellY: 5.5,
      bellZ: -532,
      sanctumX: -120,
      sanctumZ: -549,
      hoursLabel: 'Open 5:30 AM – 9:00 PM',
    },
    {
      id: 'thiruvanaikaval',
      name: 'Thiruvanaikaval Jambukeswarar Temple',
      tamilName: 'திருவானைக்காவல் ஜம்புகேஸ்வரர் கோவில்',
      kind: 'temple',
      entranceX: 120,
      entranceZ: -474,
      entranceRadius: 24,
      walkSpawnX: 120,
      walkSpawnY: 0.45,
      walkSpawnZ: -489,
      walkSpawnYaw: 0,
      bellX: 120,
      bellY: 5.5,
      bellZ: -494,
      sanctumX: 120,
      sanctumZ: -503,
      hoursLabel: 'Open 5:30 AM – 8:30 PM',
    },
    {
      id: 'rameswaram',
      name: 'Rameswaram Ramanathaswamy Temple',
      tamilName: 'ராமேஸ்வரம் ராமநாதசுவாமி கோவில்',
      kind: 'temple',
      entranceX: 608,
      entranceZ: 60,
      entranceRadius: 24,
      walkSpawnX: 616,
      walkSpawnY: 0.45,
      walkSpawnZ: 60,
      walkSpawnYaw: -Math.PI / 2, // facing +X down endless painted mandala corridor!
      bellX: 634,
      bellY: 6.0,
      bellZ: 60,
      sanctumX: 650,
      sanctumZ: 60,
      hoursLabel: 'Open 5:00 AM – 9:00 PM',
    },
    {
      id: 'sabarimala',
      name: 'Sabarimala Ayyappa Temple',
      tamilName: 'சபரிமலை ஐயப்பன் கோவில்',
      kind: 'temple',
      entranceX: -548,
      entranceZ: 0,
      entranceRadius: 26,
      walkSpawnX: -564,
      walkSpawnY: 23.45,
      walkSpawnZ: 0,
      walkSpawnYaw: Math.PI / 2, // facing -X toward golden gabled Srikovil & Pathinettam Padi
      bellX: -573.8,
      bellY: 27.5,
      bellZ: -2.6,
      sanctumX: -578,
      sanctumZ: 0,
      hoursLabel: 'Open 4:00 AM – 10:30 PM',
    },
  ];

  const update = (_dt: number, time: number, _nightFactor: number) => {
    // Flickering sacred oil-lamp flames
    const flicker = 0.9 + Math.sin(time * 9.5) * 0.14;
    for (let i = 0; i < flameMeshes.length; i++) {
      flameMeshes[i].scale.set(1, flicker + (i % 3) * 0.05, 1);
    }
    // Gently rising incense smoke wisps
    for (let i = 0; i < incenseWisps.length; i++) {
      const iw = incenseWisps[i];
      const cycle = ((time * 0.35 + iw.phase) % 1);
      iw.mesh.position.y = iw.baseY + cycle * 2.8;
      iw.mesh.scale.setScalar(0.75 + cycle * 0.8);
    }
    // Subtle temple bell breeze swing
    for (let i = 0; i < bellPivots.length; i++) {
      bellPivots[i].rotation.z = Math.sin(time * 1.4 + i) * 0.05;
    }
  };

  return {
    group,
    colliders,
    exploreSites,
    update,
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      mats.forEach((m) => m.dispose());
      scene.remove(group);
    },
  };
}
