import * as THREE from 'three';
import { CityWorld } from './city';

type AnimalKind = 'cow' | 'dog' | 'goat';

interface GroundAnimal {
  kind: AnimalKind;
  root: THREE.Group;
  head: THREE.Group;
  legs: THREE.Mesh[];
  baseX: number;
  baseY: number;
  baseZ: number;
  radius: number;
  angle: number;
  speed: number;
  phase: number;
  grazing: boolean;
  timer: number;
}

interface BirdFlockMember {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  altitude: number;
  radius: number;
  angle: number;
  speed: number;
  phase: number;
}

export interface AnimalSystem {
  group: THREE.Group;
  update: (dt: number, time: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

export function createAnimalSystem(scene: THREE.Scene, city: CityWorld): AnimalSystem {
  const group = new THREE.Group();
  scene.add(group);

  const animals: GroundAnimal[] = [];
  const birds: BirdFlockMember[] = [];
  const mats: THREE.Material[] = [];

  const makeMat = (hex: number, rough = 0.88) => {
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.02 });
    mats.push(m);
    return m;
  };

  const legGeo = new THREE.BoxGeometry(0.14, 0.72, 0.14);
  legGeo.translate(0, -0.36, 0);

  const buildAnimal = (kind: AnimalKind, bx: number, bz: number, radius: number, colorHex: number, yOvr?: number) => {
    const root = new THREE.Group();
    const bodyMat = makeMat(colorHex);
    const scale = kind === 'cow' ? 1.0 : kind === 'goat' ? 0.62 : 0.52;

    const bodyLen = kind === 'cow' ? 1.95 : 1.15;
    const bodyH = kind === 'cow' ? 0.85 : 0.52;
    const bodyW = kind === 'cow' ? 0.72 : 0.44;
    const legH = kind === 'cow' ? 0.74 : 0.44;

    const body = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyLen), bodyMat);
    body.position.y = legH + bodyH * 0.42;
    root.add(body);

    // Indian zebu cow shoulder hump!
    if (kind === 'cow') {
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), bodyMat);
      hump.position.set(0, legH + bodyH * 0.95, 0.45);
      hump.scale.set(0.85, 0.95, 1.1);
      root.add(hump);
    }

    const head = new THREE.Group();
    head.position.set(0, legH + bodyH * 0.68, bodyLen * 0.5 + 0.12);
    const snout = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.58, bodyH * 0.56, kind === 'dog' ? 0.58 : 0.48),
      bodyMat
    );
    head.add(snout);

    if (kind === 'cow' || kind === 'goat') {
      const hornMat = makeMat(0xe5e0d5, 0.6);
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, kind === 'cow' ? 0.42 : 0.24, 5), hornMat);
        horn.position.set(s * 0.18, 0.28, -0.05);
        horn.rotation.z = s * -0.45;
        head.add(horn);
      }
    }
    root.add(head);

    const legs: THREE.Mesh[] = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, bodyMat);
        leg.position.set(sx * (bodyW * 0.34), legH, sz * (bodyLen * 0.34));
        leg.scale.set(scale, legH / 0.72, scale);
        root.add(leg);
        legs.push(leg);
      }
    }

    const baseY = yOvr ?? city.getGroundHeight(bx, bz, 4);
    root.position.set(bx, baseY, bz);
    group.add(root);

    animals.push({
      kind,
      root,
      head,
      legs,
      baseX: bx,
      baseY,
      baseZ: bz,
      radius,
      angle: Math.random() * Math.PI * 2,
      speed: kind === 'dog' ? 1.8 : 0.85,
      phase: Math.random() * Math.PI * 2,
      grazing: Math.random() > 0.5,
      timer: 3 + Math.random() * 6,
    });
  };

  // Street cows (gentle roaming & crossing market/temple roads)
  buildAnimal('cow', 32, 118, 12, 0xf1ece1);
  buildAnimal('cow', -108, -462, 10, 0xd6c7b2); // Srirangam temple cow
  buildAnimal('cow', 138, -478, 9, 0x8b5a2b);
  buildAnimal('cow', 628, 86, 12, 0xf5f5f4); // Rameswaram village cow
  buildAnimal('cow', 64, 152, 8, 0xb89674);
  // Street dogs
  buildAnimal('dog', 18, 66, 10, 0x9c6644);
  buildAnimal('dog', -172, 12, 14, 0x4a3728);
  buildAnimal('dog', 442, 266, 16, 0xc2956e);
  buildAnimal('dog', 606, 120, 12, 0x3b2f2f);
  // Goats at coastal village & Kerala foothills
  buildAnimal('goat', 620, 134, 10, 0xd6d3d1);
  buildAnimal('goat', 632, 126, 9, 0x78716c);
  buildAnimal('goat', 610, -4, 11, 0x57534e);
  buildAnimal('goat', -542, 18, 9, 0xe7e5e4, 23.2);
  buildAnimal('goat', -538, -20, 10, 0x9a7b66, 23.2);

  // Circling Birds & Pigeons above Emerald Park, Srirangam & Marina Beach
  const wingGeo = new THREE.BoxGeometry(0.65, 0.06, 0.28);
  const birdBodyGeo = new THREE.BoxGeometry(0.22, 0.16, 0.48);
  const birdCenters: Array<[number, number, number, number]> = [
    [-180, 0, 22, 26],
    [-120, -495, 42, 30],
    [120, -535, 28, 28],
    [475, 290, 26, 38],
    [640, 60, 32, 34],
    [-570, 0, 48, 32],
  ];

  birdCenters.forEach(([cx, cz, alt, rad], ci) => {
    const mat = makeMat(ci % 2 === 0 ? 0xf1f5f9 : 0x64748b, 0.65);
    for (let b = 0; b < 5; b++) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(birdBodyGeo, mat);
      const leftWing = new THREE.Mesh(wingGeo, mat);
      leftWing.position.set(-0.4, 0.04, 0);
      const rightWing = new THREE.Mesh(wingGeo, mat);
      rightWing.position.set(0.4, 0.04, 0);
      root.add(body, leftWing, rightWing);
      group.add(root);

      birds.push({
        root,
        leftWing,
        rightWing,
        centerX: cx,
        centerZ: cz,
        altitude: alt + (b % 3) * 4.5,
        radius: rad * (0.65 + (b % 4) * 0.18),
        angle: (b / 5) * Math.PI * 2,
        speed: 0.42 + (b % 3) * 0.12,
        phase: b * 1.4 + ci,
      });
    }
  });

  const update = (dt: number, time: number, playerPos: THREE.Vector3) => {
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i];
      const distSq =
        (playerPos.x - a.baseX) * (playerPos.x - a.baseX) +
        (playerPos.z - a.baseZ) * (playerPos.z - a.baseZ);
      if (distSq > 260 * 260) {
        a.root.visible = false;
        continue;
      }
      a.root.visible = true;

      a.timer -= dt;
      if (a.timer <= 0) {
        a.grazing = !a.grazing;
        a.timer = 4 + Math.random() * 6;
      }

      if (a.grazing) {
        a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, 0.48 + Math.sin(time * 2.5 + a.phase) * 0.1, 4, dt);
        for (const l of a.legs) l.rotation.x = THREE.MathUtils.damp(l.rotation.x, 0, 5, dt);
      } else {
        a.head.rotation.x = THREE.MathUtils.damp(a.head.rotation.x, 0, 4, dt);
        a.angle += (a.speed / Math.max(2, a.radius)) * dt;
        const nx = a.baseX + Math.cos(a.angle) * a.radius;
        const nz = a.baseZ + Math.sin(a.angle) * a.radius;
        a.root.position.set(nx, a.baseY, nz);
        a.root.rotation.y = -a.angle;

        const stride = Math.sin(time * 5.2 + a.phase) * 0.38;
        a.legs[0].rotation.x = stride;
        a.legs[1].rotation.x = -stride;
        a.legs[2].rotation.x = -stride;
        a.legs[3].rotation.x = stride;
      }
    }

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      b.angle += b.speed * dt;
      const x = b.centerX + Math.cos(b.angle) * b.radius;
      const z = b.centerZ + Math.sin(b.angle) * b.radius;
      const y = b.altitude + Math.sin(time * 1.4 + b.phase) * 1.8;
      b.root.position.set(x, y, z);
      b.root.rotation.y = -b.angle;
      const flap = Math.sin(time * 11 + b.phase) * 0.62;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }
  };

  return {
    group,
    update,
    dispose: () => {
      legGeo.dispose();
      wingGeo.dispose();
      birdBodyGeo.dispose();
      mats.forEach((m) => m.dispose());
      scene.remove(group);
    },
  };
}
