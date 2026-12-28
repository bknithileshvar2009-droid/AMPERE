import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { ColliderBox } from './types';

export interface IndianStreetDistrict {
  group: THREE.Group;
  colliders: ColliderBox[];
  update: (time: number, nightFactor: number) => void;
  dispose: () => void;
}

interface ShopSpec {
  tamil: string;
  eng: string;
  wallIdx: number;
  awningHex: number;
  signBg: string;
  signAccent: string;
  floors: number;
  kind:
    | 'tea'
    | 'grocery'
    | 'bakery'
    | 'restaurant'
    | 'fruits'
    | 'veggies'
    | 'barber'
    | 'tailor'
    | 'autorepair'
    | 'house'
    | 'streetfood';
}

const WEST_SHOPS: ShopSpec[] = [
  { tamil: 'தேநீர் கடை', eng: 'Murugan Tea Kadai', wallIdx: 0, awningHex: 0x0f766e, signBg: '#0c2b26', signAccent: '#facc15', floors: 2, kind: 'tea' },
  { tamil: 'மளிகை கடை', eng: 'Annai Grocery', wallIdx: 3, awningHex: 0xb91c1c, signBg: '#2b0f12', signAccent: '#fef08a', floors: 3, kind: 'grocery' },
  { tamil: 'பழக்கடை', eng: 'Fresh Fruit Stall', wallIdx: 5, awningHex: 0xea580c, signBg: '#29150a', signAccent: '#fbbf24', floors: 2, kind: 'fruits' },
  { tamil: 'பேக்கரி', eng: 'Lotus Cake Shop', wallIdx: 1, awningHex: 0xbe185d, signBg: '#360d23', signAccent: '#fbcfe8', floors: 3, kind: 'bakery' },
  { tamil: 'முடி திருத்தகம்', eng: 'Star Barber Shop', wallIdx: 6, awningHex: 0x1d4ed8, signBg: '#0e1d38', signAccent: '#93c5fd', floors: 2, kind: 'barber' },
  { tamil: 'தமிழ் இல்லம்', eng: 'Kaveri Residence', wallIdx: 2, awningHex: 0x047857, signBg: '#0b261d', signAccent: '#a7f3d0', floors: 2, kind: 'house' },
];

const EAST_SHOPS: ShopSpec[] = [
  { tamil: 'உணவகம்', eng: 'Saravana Bhavan', wallIdx: 4, awningHex: 0x9a3412, signBg: '#2e1208', signAccent: '#fde047', floors: 3, kind: 'restaurant' },
  { tamil: 'ஆட்டோ ஒர்க்ஸ்', eng: 'Raja Auto Repair', wallIdx: 6, awningHex: 0x334155, signBg: '#0f172a', signAccent: '#38bdf8', floors: 2, kind: 'autorepair' },
  { tamil: 'தையல் கடை', eng: 'Meena Tailoring', wallIdx: 1, awningHex: 0x9d174d, signBg: '#2e0d1d', signAccent: '#f9a8d4', floors: 2, kind: 'tailor' },
  { tamil: 'காய்கறி கடை', eng: 'Green Veggies', wallIdx: 5, awningHex: 0x15803d, signBg: '#0b2413', signAccent: '#bbf7d0', floors: 2, kind: 'veggies' },
  { tamil: 'உணவு வண்டி', eng: 'Madurai Street Food', wallIdx: 0, awningHex: 0xc2410c, signBg: '#301408', signAccent: '#fdba74', floors: 2, kind: 'streetfood' },
  { tamil: 'மாடி வீடு', eng: 'Velan Terraces', wallIdx: 3, awningHex: 0x0e7490, signBg: '#0c232e', signAccent: '#7dd3fc', floors: 3, kind: 'house' },
];

export function buildIndianStreetDistrict(
  scene: THREE.Scene,
  textures: TextureLibrary,
  isSoftwareGl: boolean
): IndianStreetDistrict {
  const group = new THREE.Group();
  scene.add(group);

  const colliders: ColliderBox[] = [];
  const mats: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Weathered Tamil Nadu plaster wall materials
  const wallMats = textures.indianWallSets.map((ws) =>
    reg(
      new THREE.MeshStandardMaterial({
        map: ws.map,
        bumpMap: ws.bumpMap,
        bumpScale: 0.08,
        roughness: 0.88,
        metalness: 0.04,
      })
    )
  );
  const concreteTrimMat = reg(new THREE.MeshStandardMaterial({ color: 0xc4beb3, roughness: 0.88 }));
  const darkConcreteMat = reg(new THREE.MeshStandardMaterial({ color: 0x52565e, roughness: 0.9 }));
  const ironMat = reg(new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.48, metalness: 0.78 }));
  const woodMat = reg(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 }));
  const brassMat = reg(new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.28, metalness: 0.88 }));
  const blueTankMat = reg(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.1 }));
  const shutterMat = reg(
    new THREE.MeshStandardMaterial({
      map: textures.shutterMap,
      roughness: 0.52,
      metalness: 0.62,
    })
  );
  const windowGlassMat = reg(
    new THREE.MeshPhysicalMaterial({ color: 0x1d3b4d, roughness: 0.18, metalness: 0.35, clearcoat: 0.85 })
  );
  const warmShopGlowMat = reg(new THREE.MeshBasicMaterial({ color: 0xffd996 }));
  const bulbGlowMat = reg(new THREE.MeshBasicMaterial({ color: 0xffe8b0 }));
  const tilePavementMat = reg(
    new THREE.MeshStandardMaterial({
      map: textures.pavementTileMap,
      roughness: 0.86,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const drainGrateMat = reg(new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.65, metalness: 0.7 }));
  const potholeMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.25,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const breakerYellowMat = reg(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 }));
  const breakerBlackMat = reg(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 }));
  const greenBinMat = reg(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 }));
  const blueBinMat = reg(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 }));
  const redSignMat = reg(new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
  const whiteSignMat = reg(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  const marigoldMat = reg(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.78 }));
  const mangoLeafMat = reg(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.82 }));
  const fruitYellowMat = reg(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 }));
  const fruitRedMat = reg(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }));
  const fruitOrangeMat = reg(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }));
  const cableMat = reg(new THREE.MeshBasicMaterial({ color: 0x111317 }));
  const hangingBulbs: THREE.Mesh[] = [];

  // Shared detailed Indian building constructor (non-cube, balconies, stairs, chajja, rooftop Sintex tank, shutters!)
  const buildIndianShophouse = (
    worldX: number,
    worldZ: number,
    facingSign: 1 | -1, // +1 faces East (+X toward street), -1 faces West (-X toward street)
    spec: ShopSpec
  ) => {
    const bg = new THREE.Group();
    bg.position.set(worldX, 0.22, worldZ);
    bg.rotation.y = facingSign === 1 ? Math.PI / 2 : -Math.PI / 2;
    group.add(bg);

    const w = 13.8;
    const d = 11.2;
    const floorH = 3.9;
    const totalH = spec.floors * floorH;
    const wMat = wallMats[spec.wallIdx % wallMats.length];

    // Raised concrete plinth & two front entrance steps
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.45, d + 1.2), darkConcreteMat);
    plinth.position.set(0, 0.225, 0.4);
    bg.add(plinth);
    const step = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.22, 0.9), concreteTrimMat);
    step.position.set(0, 0.11, d / 2 + 1.2);
    bg.add(step);

    // Main multi-storey weathered plaster body
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, d), wMat);
    body.position.set(0, 0.45 + totalH / 2, 0);
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    bg.add(body);

    // Ground floor shop opening recess + corrugated rolling metal shutter (partially open for realism!)
    const recess = new THREE.Mesh(new THREE.PlaneGeometry(w - 2.6, 3.0), warmShopGlowMat);
    recess.position.set(0, 1.95, d / 2 + 0.04);
    bg.add(recess);
    // Half-rolled corrugated steel shutter above open doorway
    const shutter = new THREE.Mesh(new THREE.PlaneGeometry(w - 2.5, 1.35), shutterMat);
    shutter.position.set(0, 2.95, d / 2 + 0.08);
    bg.add(shutter);
    // Side closed shutter bay
    const sideShut = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.85), shutterMat);
    sideShut.position.set(-w / 2 + 1.25, 1.85, d / 2 + 0.07);
    bg.add(sideShut);

    // Sloped corrugated awning projecting over sidewalk
    const awningMat = reg(new THREE.MeshStandardMaterial({ color: spec.awningHex, roughness: 0.68, metalness: 0.25 }));
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.16, 3.1), awningMat);
    awning.position.set(0, 3.65, d / 2 + 1.45);
    awning.rotation.x = 0.22;
    awning.castShadow = !isSoftwareGl;
    bg.add(awning);

    // Awning thin iron support pipes
    for (const sx of [-w / 2 + 1.2, w / 2 - 1.2]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 5), ironMat);
      pipe.position.set(sx, 1.8, d / 2 + 2.75);
      bg.add(pipe);
    }

    // Crisp bilingual Tamil + English signboard!
    const signTex = textures.createTamilSignboardTexture(spec.tamil, spec.eng, spec.signBg, '#f8fafc', spec.signAccent);
    const signMat = reg(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.35,
        roughness: 0.38,
      })
    );
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w - 2.0, 2.05), signMat);
    sign.position.set(0, 4.95, d / 2 + 0.22);
    bg.add(sign);

    // Upper floor projecting balconies, balusters, recessed windows & concrete chajja sunshades!
    for (let fl = 1; fl < spec.floors; fl++) {
      const fy = 0.45 + fl * floorH;
      // Balcony slab
      const balcSlab = new THREE.Mesh(new THREE.BoxGeometry(w - 1.8, 0.28, 2.1), concreteTrimMat);
      balcSlab.position.set(0, fy + 0.08, d / 2 + 0.95);
      balcSlab.castShadow = !isSoftwareGl;
      bg.add(balcSlab);

      // Decorative balcony top rail + vertical balusters
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(w - 1.8, 0.12, 0.12), ironMat);
      railTop.position.set(0, fy + 1.22, d / 2 + 1.92);
      bg.add(railTop);
      for (let bx = -(w - 2.2) / 2; bx <= (w - 2.2) / 2; bx += 0.95) {
        const bal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), ironMat);
        bal.position.set(bx, fy + 0.65, d / 2 + 1.92);
        bg.add(bal);
      }
      // Side balcony rail edges
      for (const sx of [-1, 1]) {
        const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 1.95), ironMat);
        sideRail.position.set(sx * ((w - 1.8) / 2 - 0.06), fy + 0.65, d / 2 + 0.98);
        bg.add(sideRail);
      }

      // Recessed doors & windows with concrete chajja sunshades
      for (const wx of [-3.8, 0, 3.8]) {
        const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.15, 0.16), concreteTrimMat);
        winFrame.position.set(wx, fy + 1.6, d / 2 + 0.05);
        const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.75), windowGlassMat);
        winGlass.position.set(wx, fy + 1.6, d / 2 + 0.14);
        const chajja = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 0.72), concreteTrimMat);
        chajja.position.set(wx, fy + 2.72, d / 2 + 0.36);
        bg.add(winFrame, winGlass, chajja);
      }

      // Concrete floor band molding
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.28, d + 0.35), concreteTrimMat);
      band.position.set(0, fy, 0);
      bg.add(band);
    }

    // Concrete roof parapet wall & classic Indian rooftop blue Sintex water tank!
    const roofY = 0.45 + totalH;
    for (const [px, pz, pw, pd] of [
      [0, d / 2 - 0.2, w + 0.4, 0.45],
      [0, -d / 2 + 0.2, w + 0.4, 0.45],
      [-w / 2 + 0.2, 0, 0.45, d],
      [w / 2 - 0.2, 0, 0.45, d],
    ]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(pw, 1.1, pd), concreteTrimMat);
      parapet.position.set(px, roofY + 0.55, pz);
      bg.add(parapet);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 1.7, 10), blueTankMat);
    tank.position.set(3.2, roofY + 1.05, -2.0);
    bg.add(tank);

    // Exterior concrete staircase along one side!
    const stairSteps = 8;
    for (let st = 0; st < stairSteps; st++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.85), concreteTrimMat);
      stair.position.set(w / 2 + 0.55, 0.5 + st * 0.48, -2.5 + st * 0.72);
      bg.add(stair);
    }

    // Hanging warm porch bulb
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), bulbGlowMat);
    bulb.position.set(0, 3.25, d / 2 + 2.2);
    bg.add(bulb);
    hangingBulbs.push(bulb);

    // Street-level authentic Indian stall props right in front of each shop!
    if (spec.kind === 'tea') {
      // Authentic Tamil Nadu Tea Kadai: vibhuti-striped copper samovar, milk boiler, glass snack case, blue fridge & plastic stools!
      const copperMat = reg(new THREE.MeshStandardMaterial({ color: 0xb86b3a, roughness: 0.34, metalness: 0.78 }));
      const steelMat = reg(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 }));
      const redStoolMat = reg(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }));
      const fridgeBlueMat = reg(new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.35, metalness: 0.25 }));

      const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.05, 1.25), woodMat);
      counter.position.set(-1.3, 0.52, d / 2 + 3.15);
      // Iconic copper tea samovar boiler
      const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.05, 12), copperMat);
      urn.position.set(-2.4, 1.56, d / 2 + 3.15);
      const urnLid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 10), copperMat);
      urnLid.position.set(-2.4, 2.14, d / 2 + 3.15);
      // Three white vibhuti stripes on front of copper samovar
      for (let st = 0; st < 3; st++) {
        const vib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.04), whiteSignMat);
        vib.position.set(-2.4, 1.65 - st * 0.09, d / 2 + 3.5);
        bg.add(vib);
      }
      // Gleaming stainless steel milk boiler beside copper urn
      const milkPot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 10), steelMat);
      milkPot.position.set(-1.55, 1.4, d / 2 + 3.1);
      // Glass snack display box (bun butter jam, puffs, vadas)
      const snackGlass = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.65), windowGlassMat);
      snackGlass.position.set(-0.35, 1.38, d / 2 + 3.12);
      const snackTray = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.48), fruitOrangeMat);
      snackTray.position.set(-0.35, 1.2, d / 2 + 3.12);
      // Blue cold beverage display fridge at side of shopfront
      const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.85), fridgeBlueMat);
      fridge.position.set(2.4, 1.15, d / 2 + 2.2);
      const fridgeDoor = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.55), windowGlassMat);
      fridgeDoor.position.set(2.4, 1.35, d / 2 + 2.64);
      // Hanging aluminium kettles under awning
      for (const kx of [-2.9, -2.0]) {
        const kBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.24, 8), steelMat);
        kBody.position.set(kx, 2.95, d / 2 + 2.45);
        bg.add(kBody);
      }
      bg.add(counter, urn, urnLid, milkPot, snackGlass, snackTray, fridge, fridgeDoor);

      // Row of miniature tea glasses
      for (let g = 0; g < 5; g++) {
        const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.16, 6), windowGlassMat);
        glass.position.set(-1.3 + g * 0.2, 1.14, d / 2 + 2.82);
        bg.add(glass);
      }
      // Classic red & blue roadside plastic stools
      for (let s = 0; s < 2; s++) {
        const stool = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.46, 0.46),
          s === 0 ? redStoolMat : blueBinMat
        );
        stool.position.set(1.6 + s * 0.9, 0.23, d / 2 + 3.85);
        bg.add(stool);
      }
      // Hanging yellow banana bunch
      const banana = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 7), fruitYellowMat);
      banana.rotation.x = Math.PI;
      banana.position.set(-3.3, 2.75, d / 2 + 2.55);
      bg.add(banana);
    } else if (spec.kind === 'fruits' || spec.kind === 'veggies') {
      // Wooden pushcart with spoked wheels & colourful piles of produce!
      const cart = new THREE.Group();
      cart.position.set(0, 0, d / 2 + 3.4);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 1.65), woodMat);
      deck.position.y = 0.88;
      cart.add(deck);
      for (const sx of [-1.2, 1.2]) {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 10), ironMat);
        wh.rotation.x = Math.PI / 2;
        wh.position.set(sx, 0.42, 0.82);
        const wh2 = wh.clone();
        wh2.position.z = -0.82;
        cart.add(wh, wh2);
      }
      const piles = spec.kind === 'fruits' ? [fruitYellowMat, fruitOrangeMat, fruitRedMat] : [mangoLeafMat, fruitRedMat, concreteTrimMat];
      piles.forEach((pMat, idx) => {
        const heap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), pMat);
        heap.scale.set(1.25, 0.65, 1.1);
        heap.position.set(-0.95 + idx * 0.95, 1.16, 0);
        cart.add(heap);
      });
      bg.add(cart);
    } else if (spec.kind === 'autorepair') {
      // Stacked rubber spare tires + tool bench
      const tireMat = reg(new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92 }));
      for (let t = 0; t < 3; t++) {
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.14, 7, 14), tireMat);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(-3.2, 0.14 + t * 0.28, d / 2 + 2.8);
        bg.add(tire);
      }
    }

    // Side projecting vertical advertising sign
    const adMat = reg(new THREE.MeshStandardMaterial({ color: spec.awningHex, roughness: 0.45 }));
    const adBoard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 1.25), adMat);
    adBoard.position.set(-w / 2 + 0.4, 5.4, d / 2 + 0.85);
    bg.add(adBoard);

    // Compact AABB collider strictly around building footprint (sidewalk & stalls stay breezy!)
    colliders.push({
      minX: worldX - d / 2,
      maxX: worldX + d / 2,
      minY: 0,
      maxY: roofY + 1.2,
      minZ: worldZ - w / 2,
      maxZ: worldZ + w / 2,
      kind: 'building',
    });
  };

  // --- 1. Build Both Sides of Starting Midtown Indian Bazaar Street (z = -92 .. +92) ---
  const shopZs = [-86, -54, -22, 16, 48, 80];
  shopZs.forEach((sz, idx) => {
    buildIndianShophouse(-25, sz, 1, WEST_SHOPS[idx % WEST_SHOPS.length]);
    buildIndianShophouse(25, sz, -1, EAST_SHOPS[idx % EAST_SHOPS.length]);
  });

  // --- 2. Tiled Indian Pavements + Roadside Drainage Grates along Midtown Blvd ---
  for (const side of [-1, 1]) {
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 198), tilePavementMat);
    pv.rotation.x = -Math.PI / 2;
    pv.position.set(side * 15.8, 0.23, 0);
    pv.receiveShadow = true;
    group.add(pv);

    // Roadside drainage grates embedded along curb gutter
    for (let dz = -90; dz <= 90; dz += 18) {
      const grate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.04, 2.1), drainGrateMat);
      grate.position.set(side * 11.4, 0.08, dz);
      group.add(grate);
    }

    // Blue & Green municipal rubbish bins
    for (const bz of [-40, 28, 72]) {
      const bin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.28, 0.85, 8),
        bz > 0 ? greenBinMat : blueBinMat
      );
      bin.position.set(side * 12.6, 0.64, bz);
      group.add(bin);
    }
  }

  // --- 3. Black-and-Yellow Speed Breakers & Potholes on Midtown Blvd ---
  for (const sbZ of [-36, 36]) {
    const numStripes = 10;
    const sw = 20 / numStripes;
    for (let s = 0; s < numStripes; s++) {
      const hump = new THREE.Mesh(
        new THREE.BoxGeometry(sw, 0.14, 1.35),
        s % 2 === 0 ? breakerYellowMat : breakerBlackMat
      );
      hump.position.set(-10 + sw / 2 + s * sw, 0.11, sbZ);
      group.add(hump);
    }
  }

  for (const [px, pz, pr] of [
    [-4.2, 52, 1.1],
    [3.8, 12, 0.9],
    [-6.1, -18, 1.35],
    [5.2, -62, 1.05],
    [2.1, 78, 0.85],
  ]) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(pr, 9), potholeMat);
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(px, 0.075, pz);
    hole.scale.set(1.3, 0.78, 1);
    group.add(hole);
  }

  // --- 4. Indian Bus Stop Shelter + Traffic Signs ---
  const busStop = new THREE.Group();
  busStop.position.set(14.5, 0.22, -6);
  const bsBack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.7, 6.2), blueBinMat);
  bsBack.position.set(1.2, 1.35, 0);
  const bsRoof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 6.8), breakerYellowMat);
  bsRoof.position.set(0, 2.78, 0);
  const bsBench = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 4.8), ironMat);
  bsBench.position.set(0.65, 0.44, 0);
  busStop.add(bsBack, bsRoof, bsBench);
  group.add(busStop);

  for (const [sx, sz] of [
    [-12.2, 42],
    [12.2, -30],
  ]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), ironMat);
    pole.position.set(sx, 1.6, sz);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 14), redSignMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(sx, 3.1, sz);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), whiteSignMat);
    inner.rotation.x = Math.PI / 2;
    inner.position.set(sx, 3.1, sz);
    group.add(pole, ring, inner);
  }

  // --- 5. Overhead Electrical Poles & Curved Catenary Power Cables! ---
  const poleZs = [-92, -46, 0, 46, 92];
  for (const side of [-1, 1]) {
    poleZs.forEach((pz) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 8.8, 6), darkConcreteMat);
      pole.position.set(side * 12.1, 4.4, pz);
      const crossArm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.18), ironMat);
      crossArm.position.set(side * 12.1, 8.35, pz);
      group.add(pole, crossArm);
    });

    // Longitudinal drooping cables between poles
    for (let i = 0; i < poleZs.length - 1; i++) {
      for (const offsetX of [-0.75, 0.75]) {
        const pts = [
          new THREE.Vector3(side * 12.1 + offsetX, 8.35, poleZs[i]),
          new THREE.Vector3(side * 12.1 + offsetX, 7.15, (poleZs[i] + poleZs[i + 1]) / 2),
          new THREE.Vector3(side * 12.1 + offsetX, 8.35, poleZs[i + 1]),
        ];
        const curve = new THREE.CatmullRomCurve3(pts);
        const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.04, 4, false), cableMat);
        group.add(wire);
      }
    }
  }

  // Festive overhead mango-leaf & marigold bunting across the bazaar entrance!
  for (const fz of [28, -56]) {
    const pts = [
      new THREE.Vector3(-12.1, 7.8, fz),
      new THREE.Vector3(0, 6.9, fz),
      new THREE.Vector3(12.1, 7.8, fz),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.04, 4, false), cableMat);
    group.add(rope);
    for (let k = 1; k <= 11; k++) {
      const p = curve.getPoint(k / 12);
      const tassel = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.48, 5),
        k % 2 === 0 ? marigoldMat : mangoLeafMat
      );
      tassel.rotation.x = Math.PI;
      tassel.position.set(p.x, p.y - 0.25, p.z);
      group.add(tassel);
    }
  }

  // --- 6. Lush Roadside Neem / Banyan Shade Trees ---
  const trunkMat = reg(new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.94 }));
  const leafMat = reg(new THREE.MeshStandardMaterial({ color: 0x2b5f2c, roughness: 0.88 }));
  for (const [tx, tz] of [
    [-16.2, 66],
    [16.2, 34],
    [-16.2, -38],
    [16.2, -70],
  ]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 4.4, 7), trunkMat);
    trunk.position.set(tx, 2.2, tz);
    const crown1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), leafMat);
    crown1.position.set(tx, 5.4, tz);
    const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), leafMat);
    crown2.position.set(tx + 0.9, 6.4, tz - 0.6);
    group.add(trunk, crown1, crown2);
  }

  const update = (time: number, nightFactor: number) => {
    bulbGlowMat.color.setHex(nightFactor > 0.22 ? 0xffe4a0 : 0xfff5db);
    // Subtle breeze shimmer on porch lights (zero allocation)
    const flick = 0.92 + Math.sin(time * 2.4) * 0.06;
    hangingBulbs.forEach((b) => b.scale.setScalar(flick));
  };

  return {
    group,
    colliders,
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
