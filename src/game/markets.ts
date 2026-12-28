import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { ColliderBox, ExploreSiteDef } from './types';

export interface IndianMarketsWorld {
  group: THREE.Group;
  colliders: ColliderBox[];
  exploreSites: ExploreSiteDef[];
  update: (time: number, nightFactor: number) => void;
  dispose: () => void;
}

export function buildIndianMarkets(
  scene: THREE.Scene,
  textures: TextureLibrary,
  isSoftwareGl: boolean
): IndianMarketsWorld {
  const group = new THREE.Group();
  scene.add(group);

  const colliders: ColliderBox[] = [];
  const mats: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Authentic market materials directly inspired by uploaded reference photos
  const blueTarpMat = reg(new THREE.MeshStandardMaterial({ map: textures.marketTarpBlueMap, roughness: 0.78, side: THREE.DoubleSide }));
  const redTarpMat = reg(new THREE.MeshStandardMaterial({ map: textures.marketTarpRedMap, roughness: 0.78, side: THREE.DoubleSide }));
  const concreteFloorMat = reg(new THREE.MeshStandardMaterial({ color: 0x6f737a, roughness: 0.88 }));
  const wetFishFloorMat = reg(new THREE.MeshStandardMaterial({ color: 0x454d59, roughness: 0.25, metalness: 0.22 }));
  const bambooMat = reg(new THREE.MeshStandardMaterial({ color: 0x8a6d3b, roughness: 0.86 }));
  const woodCrateMat = reg(new THREE.MeshStandardMaterial({ color: 0x7c532d, roughness: 0.88 }));
  const burlapMat = reg(new THREE.MeshStandardMaterial({ color: 0x9c7b52, roughness: 0.96 }));
  const onionSackMat = reg(new THREE.MeshStandardMaterial({ color: 0xdc4a58, roughness: 0.85 }));
  const brassMat = reg(new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.85 }));
  const fishSilverMat = reg(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.82 }));
  const plasticBlueMat = reg(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }));
  const plasticRedMat = reg(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));
  const plasticGreenMat = reg(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45 }));
  const tomatoMat = reg(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.42 }));
  const cabbageMat = reg(new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.7 }));
  const carrotMat = reg(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 }));
  const eggplantMat = reg(new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.4 }));
  const mangoMat = reg(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 }));
  const jasmineMat = reg(new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.78 }));
  const marigoldMat = reg(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.74 }));
  const roseMat = reg(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.68 }));
  const bulbMat = reg(new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));

  const addTamilBoard = (
    parent: THREE.Object3D,
    tamil: string,
    eng: string,
    bg: string,
    accent: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY = 0
  ) => {
    const tex = textures.createTamilSignboardTexture(tamil, eng, bg, '#f8fafc', accent);
    const mat = reg(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.3,
        roughness: 0.4,
      })
    );
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    parent.add(m);
  };

  // Detailed Indian Produce Stall with bamboo poles, striped tarp canopy, wicker baskets & brass scale!
  const addStall = (
    parent: THREE.Object3D,
    x: number,
    z: number,
    rotY: number,
    kind: 'veg' | 'fruit' | 'flower' | 'fish' | 'grocery',
    isRedTarp: boolean
  ) => {
    const st = new THREE.Group();
    st.position.set(x, 0.22, z);
    st.rotation.y = rotY;
    parent.add(st);

    // Bamboo posts + sloped tarp canopy
    for (const px of [-2.5, 2.5]) {
      for (const pz of [-1.4, 1.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6), bambooMat);
        post.position.set(px, 1.6, pz);
        st.add(post);
      }
    }
    const tarp = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 3.8), isRedTarp ? redTarpMat : blueTarpMat);
    tarp.position.set(0, 3.25, 0.2);
    tarp.rotation.x = 0.14;
    tarp.castShadow = !isSoftwareGl;
    st.add(tarp);

    // Hanging warm market bulb
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), bulbMat);
    bulb.position.set(0, 2.85, 0.6);
    st.add(bulb);

    // Wooden counter bench
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.78, 1.9), woodCrateMat);
    counter.position.set(0, 0.39, 0);
    st.add(counter);

    // Stacked baskets & real 3D produce piles matching uploaded market photos!
    const bColors = [plasticBlueMat, plasticRedMat, plasticGreenMat];
    const prodMats =
      kind === 'veg'
        ? [tomatoMat, cabbageMat, carrotMat, eggplantMat]
        : kind === 'fruit'
          ? [mangoMat, tomatoMat, plasticGreenMat, carrotMat]
          : kind === 'flower'
            ? [marigoldMat, jasmineMat, roseMat, marigoldMat]
            : kind === 'fish'
              ? [fishSilverMat, fishSilverMat, fishSilverMat, fishSilverMat]
              : [burlapMat, onionSackMat, burlapMat, onionSackMat];

    for (let i = 0; i < 4; i++) {
      const bx = -1.65 + i * 1.1;
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.36, 0.32, 9),
        kind === 'fish' ? bColors[i % bColors.length] : woodCrateMat
      );
      basket.position.set(bx, 0.92, 0.15);
      st.add(basket);
      const heap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 7, 6), prodMats[i]);
      heap.scale.set(1.1, kind === 'fish' ? 0.38 : 0.68, 1.0);
      heap.position.set(bx, 1.06, 0.15);
      st.add(heap);
    }

    // Hanging marigold garlands along front eave for flower stalls
    if (kind === 'flower') {
      for (let g = -2.0; g <= 2.0; g += 0.65) {
        const garland = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.25, 6), marigoldMat);
        garland.position.set(g, 2.55, 1.75);
        st.add(garland);
      }
    }

    // Classic brass balance scale on right side of stall
    const scalePole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 5), brassMat);
    scalePole.position.set(2.0, 1.1, 0.4);
    const scaleBeam = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.04), brassMat);
    scaleBeam.position.set(2.0, 1.4, 0.4);
    st.add(scalePole, scaleBeam);

    // Extra red mesh onion sacks & crates sitting on ground beside stall
    if (kind === 'veg' || kind === 'grocery') {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 6), onionSackMat);
      sack.scale.set(0.95, 1.25, 0.9);
      sack.position.set(-2.3, 0.55, 1.3);
      st.add(sack);
    }
  };

  // Striped roadside market umbrella
  const addUmbrella = (parent: THREE.Object3D, x: number, z: number, red: boolean) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 6), bambooMat);
    pole.position.set(x, 1.5, z);
    const top = new THREE.Mesh(new THREE.ConeGeometry(2.5, 0.95, 8), red ? redTarpMat : blueTarpMat);
    top.position.set(x, 3.1, z);
    parent.add(pole, top);
  };

  // =====================================================================
  // 1. PALAVARA SANTHAI — Full Covered Market at (180, 300) [Block (4,5)]
  //    Vegetable, Fruit, Flower & Grocery wings + wide walkable center aisle
  // =====================================================================
  const pal = new THREE.Group();
  pal.position.set(180, 0.18, 300);
  group.add(pal);

  const palFloor = new THREE.Mesh(new THREE.BoxGeometry(88, 0.24, 88), concreteFloorMat);
  palFloor.position.y = 0.12;
  palFloor.receiveShadow = true;
  pal.add(palFloor);

  // Market Entrance Arch with crisp Tamil + English signboard facing North (-Z)
  const archL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 9, 1.8), redTarpMat);
  archL.position.set(-14, 4.5, -36);
  const archR = archL.clone();
  archR.position.x = 14;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(30, 1.2, 2.2), blueTarpMat);
  archTop.position.set(0, 9.2, -36);
  pal.add(archL, archR, archTop);
  addTamilBoard(pal, 'பல்லாவரம் சந்தை', 'Palavara Santhai · Market', '#0e2238', '#facc15', 0, 7.2, -34.7, 22, 4.4, 0);

  // West row: Vegetable & Grocery stalls
  for (let i = 0; i < 4; i++) {
    addStall(pal, -14, -20 + i * 13, Math.PI / 2, i % 2 === 0 ? 'veg' : 'grocery', i % 2 === 1);
  }
  // East row: Fruit & Flower stalls
  for (let i = 0; i < 4; i++) {
    addStall(pal, 14, -20 + i * 13, -Math.PI / 2, i % 2 === 0 ? 'fruit' : 'flower', i % 2 === 0);
  }
  // Colorful striped umbrellas framing outer walkways
  addUmbrella(pal, -28, -14, true);
  addUmbrella(pal, -28, 12, false);
  addUmbrella(pal, 28, -14, false);
  addUmbrella(pal, 28, 12, true);

  // =====================================================================
  // 2. PONMALAI WHOLESALE SANTHAI — Bulk Market & Loading Yard at (300, 180) [Block (5,4)]
  // =====================================================================
  const pon = new THREE.Group();
  pon.position.set(300, 0.18, 180);
  group.add(pon);

  const ponFloor = new THREE.Mesh(new THREE.BoxGeometry(88, 0.24, 88), concreteFloorMat);
  ponFloor.position.y = 0.12;
  ponFloor.receiveShadow = true;
  pon.add(ponFloor);

  addTamilBoard(pon, 'பொன்மலை மொத்த சந்தை', 'Ponmalai Wholesale Market', '#2b180a', '#fbbf24', 0, 7.2, -34, 24, 4.4, 0);

  for (let i = 0; i < 3; i++) {
    addStall(pon, -16, -16 + i * 15, Math.PI / 2, 'grocery', i === 1);
    addStall(pon, 16, -16 + i * 15, -Math.PI / 2, i % 2 === 0 ? 'veg' : 'fruit', i !== 1);
  }
  // Stacked wholesale onion & burlap grain sacks
  for (let s = 0; s < 5; s++) {
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 6), s % 2 === 0 ? burlapMat : onionSackMat);
    sack.scale.set(1.1, 0.72, 1.4);
    sack.position.set(-28 + (s % 2) * 2.2, 0.8 + Math.floor(s / 2) * 0.9, -18 + s * 4.5);
    pon.add(sack);
  }
  addUmbrella(pon, 0, -24, true);

  // =====================================================================
  // 3. KASIMEDU COASTAL FISH MARKET — Right beside Marina Beach at (300, 300) [Block (5,5)]
  // =====================================================================
  const fsh = new THREE.Group();
  fsh.position.set(300, 0.18, 300);
  group.add(fsh);

  const fishFloor = new THREE.Mesh(new THREE.BoxGeometry(84, 0.24, 84), wetFishFloorMat);
  fishFloor.position.y = 0.12;
  fishFloor.receiveShadow = true;
  fsh.add(fishFloor);

  addTamilBoard(fsh, 'மீன் சந்தை', 'Coastal Fish Market', '#072a40', '#38bdf8', 0, 7.0, -34, 20, 4.2, 0);

  for (let i = 0; i < 4; i++) {
    addStall(fsh, -12, -18 + i * 12, Math.PI / 2, 'fish', false);
    addStall(fsh, 12, -18 + i * 12, -Math.PI / 2, 'fish', false);
  }
  // Colourful fish baskets directly across wet market aisle (matching uploaded fish market photo!)
  const fBaskets = [plasticBlueMat, plasticRedMat, plasticGreenMat];
  for (let i = 0; i < 6; i++) {
    const bx = -4.2 + (i % 3) * 4.2;
    const bz = -6 + Math.floor(i / 3) * 14;
    const bsk = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 0.55, 10), fBaskets[i % 3]);
    bsk.position.set(bx, 0.5, bz);
    const fishHeap = new THREE.Mesh(new THREE.SphereGeometry(0.84, 8, 6), fishSilverMat);
    fishHeap.scale.set(1.05, 0.36, 1.05);
    fishHeap.position.set(bx, 0.74, bz);
    fsh.add(bsk, fishHeap);
  }

  const exploreSites: ExploreSiteDef[] = [
    {
      id: 'palavara_santhai',
      name: 'Palavara Santhai Market',
      tamilName: 'பல்லாவரம் சந்தை',
      kind: 'market',
      entranceX: 180,
      entranceZ: 262,
      entranceRadius: 24,
      walkSpawnX: 180,
      walkSpawnY: 0.45,
      walkSpawnZ: 274,
      walkSpawnYaw: 0, // facing +Z down center aisle! Wait: +Z is PI
      hoursLabel: 'Open 5:00 AM – 9:30 PM',
    },
    {
      id: 'ponmalai_santhai',
      name: 'Ponmalai Wholesale Market',
      tamilName: 'பொன்மலை மொத்த சந்தை',
      kind: 'market',
      entranceX: 300,
      entranceZ: 144,
      entranceRadius: 24,
      walkSpawnX: 300,
      walkSpawnY: 0.45,
      walkSpawnZ: 158,
      walkSpawnYaw: Math.PI,
      hoursLabel: 'Open 4:00 AM – 8:00 PM',
    },
    {
      id: 'fish_market',
      name: 'Coastal Fish Market',
      tamilName: 'மீன் சந்தை',
      kind: 'market',
      entranceX: 300,
      entranceZ: 262,
      entranceRadius: 24,
      walkSpawnX: 300,
      walkSpawnY: 0.45,
      walkSpawnZ: 274,
      walkSpawnYaw: Math.PI,
      hoursLabel: 'Open 4:30 AM – 6:30 PM',
    },
  ];
  // Fix Palavara spawn yaw to look down the market aisle (+Z -> Math.PI)
  exploreSites[0].walkSpawnYaw = Math.PI;

  const update = (time: number, nightFactor: number) => {
    bulbMat.color.setHex(nightFactor > 0.25 ? 0xffd782 : 0xfff5db);
    // Subtle shimmer on fresh silvery fish under lamps
    fishSilverMat.roughness = 0.16 + Math.sin(time * 2.0) * 0.04;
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
