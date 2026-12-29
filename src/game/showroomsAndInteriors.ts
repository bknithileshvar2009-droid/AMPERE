import * as THREE from 'three';
import { VEHICLE_SPECS } from './lifeSimData';
import { MapMarker, VehicleSpec } from './types';

export interface ShowroomDisplayHit {
  showroomId: string;
  showroomName: string;
  vehicle: VehicleSpec;
  distM: number;
}

export interface InteriorActionHit {
  kind: 'hospital_heal' | 'mess_meal' | 'temple_bell' | 'hotel_vip';
  label: string;
  costInr: number;
}

export interface ShowroomsAndInteriorsController {
  group: THREE.Group;
  markers: MapMarker[];
  getGroundHeight: (x: number, z: number) => number | null;
  getNearestShowroomVehicle: (playerPos: THREE.Vector3) => ShowroomDisplayHit | null;
  getNearestInteriorAction: (playerPos: THREE.Vector3) => InteriorActionHit | null;
  update: (dt: number, time: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

function makeSpecBoardTexture(title: string, brand: string, priceInr: number, topKmh: number, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = accent;
  ctx.font = 'bold 16px Oxanium, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(brand.toUpperCase(), 128, 28);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px Oxanium, sans-serif';
  ctx.fillText(title.slice(0, 24), 128, 56);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px Oxanium, sans-serif';
  ctx.fillText(`₹${priceInr.toLocaleString('en-IN')}`, 128, 86);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 13px Oxanium, sans-serif';
  ctx.fillText(`${topKmh} KM/H TOP · WALK UP TO TEST`, 128, 112);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMiniatureShowcaseModel(spec: VehicleSpec, darkMat: THREE.Material, glassMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: spec.flameHex || '#38bdf8',
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 0.9,
  });

  if (spec.vehicleCategory === 'bike') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 1.85), bodyMat);
    body.position.y = 0.65;
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.56), glassMat);
    cowl.position.set(0, 0.92, -0.58);
    cowl.rotation.x = 0.4;
    for (const wz of [-0.82, 0.82]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 14), darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(0, 0.34, wz);
      g.add(w);
    }
    g.add(body, cowl);
  } else if (spec.vehicleCategory === 'aircraft') {
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 5.2, 12), bodyMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.y = 1.05;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.08, 1.25), bodyMat);
    wings.position.y = 1.15;
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.44, 1.6), glassMat);
    cockpit.position.set(0, 1.38, -0.95);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.75), bodyMat);
    fin.position.set(0, 1.58, 2.2);
    g.add(fuse, wings, cockpit, fin);
  } else {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.52, 4.45), bodyMat);
    hull.position.y = 0.52;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.42, 2.05), glassMat);
    cabin.position.set(0, 0.94, 0.08);
    for (const [wx, wz] of [
      [-0.95, -1.35],
      [0.95, -1.35],
      [-0.95, 1.35],
      [0.95, 1.35],
    ]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.36, wz);
      g.add(w);
    }
    g.add(hull, cabin);
  }
  return g;
}

export function createShowroomsAndInteriors(scene: THREE.Scene): ShowroomsAndInteriorsController {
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

  const showroomFloorMat = regMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.35 }));
  const glassWallMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      metalness: 0.2,
      roughness: 0.1,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const frameMat = regMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 }));
  const darkMat = regMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75 }));
  const glassDarkMat = regMat(new THREE.MeshStandardMaterial({ color: 0x071a2c, metalness: 0.85, roughness: 0.15 }));
  const ringGlowMat = regMat(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
  );

  const turntables: THREE.Group[] = [];
  const displaySlots: Array<{
    showroomId: string;
    showroomName: string;
    vehicle: VehicleSpec;
    worldPos: THREE.Vector3;
  }> = [];

  const buildShowroomPavilion = (
    id: string,
    name: string,
    cx: number,
    cz: number,
    vehicleIds: string[],
    accentColor: string,
    isHangar = false
  ) => {
    const specs = vehicleIds
      .map((vid) => VEHICLE_SPECS.find((v) => v.id === vid))
      .filter((v): v is VehicleSpec => Boolean(v));
    const width = Math.max(26, specs.length * 8.5);
    const depth = isHangar ? 22 : 17;

    const floor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(width, 0.22, depth)), showroomFloorMat);
    floor.position.set(cx, 0.11, cz);
    floor.receiveShadow = true;

    const roof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(width + 1, 0.45, depth + 1)), frameMat);
    roof.position.set(cx, isHangar ? 7.8 : 6.2, cz);

    const signMat = regMat(
      new THREE.MeshBasicMaterial({
        map: (() => {
          const c = document.createElement('canvas');
          c.width = 512;
          c.height = 96;
          const ctx = c.getContext('2d')!;
          ctx.fillStyle = '#070b14';
          ctx.fillRect(0, 0, 512, 96);
          ctx.strokeStyle = accentColor;
          ctx.lineWidth = 6;
          ctx.strokeRect(4, 4, 504, 88);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 28px Oxanium, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(name.toUpperCase(), 256, 58);
          const t = new THREE.CanvasTexture(c);
          t.colorSpace = THREE.SRGBColorSpace;
          texs.push(t);
          return t;
        })(),
      })
    );
    const signBoard = new THREE.Mesh(regGeo(new THREE.BoxGeometry(width * 0.65, 2.2, 0.35)), signMat);
    signBoard.position.set(cx, isHangar ? 8.9 : 7.3, cz + depth * 0.5);

    // Side & back glass walls (front south side wide open so player walks straight in!)
    const wallH = isHangar ? 7.6 : 6.0;
    const backWall = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(width, wallH)), glassWallMat);
    backWall.position.set(cx, wallH * 0.5, cz - depth * 0.5);
    const leftWall = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(depth, wallH)), glassWallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(cx - width * 0.5, wallH * 0.5, cz);
    const rightWall = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(depth, wallH)), glassWallMat);
    rightWall.rotation.y = Math.PI / 2;
    rightWall.position.set(cx + width * 0.5, wallH * 0.5, cz);

    group.add(floor, roof, signBoard, backWall, leftWall, rightWall);

    const spacing = width / Math.max(1, specs.length);
    specs.forEach((spec, idx) => {
      const sx = cx - width * 0.5 + spacing * (idx + 0.5);
      const sz = cz - 0.8;

      const pad = new THREE.Group();
      pad.position.set(sx, 0.24, sz);
      const plinth = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(isHangar ? 3.8 : 2.8, isHangar ? 4.0 : 3.0, 0.22, 24)),
        frameMat
      );
      const glow = new THREE.Mesh(
        regGeo(new THREE.RingGeometry(isHangar ? 3.7 : 2.7, isHangar ? 3.95 : 2.95, 28)),
        ringGlowMat
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.13;
      const model = buildMiniatureShowcaseModel(spec, darkMat, glassDarkMat);
      model.position.y = 0.12;
      pad.add(plinth, glow, model);
      group.add(pad);
      turntables.push(pad);

      const boardTex = makeSpecBoardTexture(
        spec.name,
        spec.brand,
        spec.priceInr,
        spec.topSpeedKmh,
        accentColor
      );
      texs.push(boardTex);
      const board = new THREE.Mesh(
        regGeo(new THREE.PlaneGeometry(4.2, 2.1)),
        regMat(new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide }))
      );
      board.position.set(sx, 3.65, sz - 2.6);
      group.add(board);

      displaySlots.push({
        showroomId: id,
        showroomName: name,
        vehicle: spec,
        worldPos: new THREE.Vector3(sx, 0.5, sz),
      });
    });
  };

  // 1. Luxury & Hypercar Showroom (60, -60)
  buildShowroomPavilion(
    'showroom_hyper',
    'AMPERE Hyper & Luxury Showroom',
    60,
    -60,
    ['koenigsegg_jesko', 'lambo_aventador_svj', 'f1_racer', 'tesla_cyber', 'rolls_royce_phantom'],
    '#38bdf8'
  );

  // 2. Superbike Showroom (60, 120)
  buildShowroomPavilion(
    'showroom_bikes',
    'AMPERE Superbike Showroom',
    60,
    120,
    ['royal_enfield_gt', 'yamaha_r15_mt', 'kawasaki_ninja_h2', 'ducati_panigale_v4'],
    '#f97316'
  );

  // 3. Aviation Hangar & 140m Airport Runway (-300, -180)
  buildShowroomPavilion(
    'showroom_airport',
    'AMPERE Aviation Hangar & Jet Showroom',
    -300,
    -198,
    ['cessna_172', 'learjet_75', 'fighter_hover_jet'],
    '#facc15',
    true
  );

  // Illuminated 140m Asphalt Runway Strip along Z at x = -300, z = -168..-28
  const runway = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(22, 0.14, 140)),
    regMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 }))
  );
  runway.position.set(-300, 0.07, -104);
  runway.receiveShadow = true;
  group.add(runway);
  const stripeMat = regMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  const edgeBlueMat = regMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  for (let z = -168; z <= -40; z += 10) {
    const dash = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(0.65, 5.2)), stripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(-300, 0.16, z);
    group.add(dash);
    for (const sx of [-10.4, 10.4]) {
      const beacon = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.24, 6, 6)), edgeBlueMat);
      beacon.position.set(-300 + sx, 0.25, z);
      group.add(beacon);
    }
  }

  // ============================================================================
  // PROXIMITY-STREAMED ENTERABLE INTERIORS (load <58m, unload >78m for mobile RAM)
  // ============================================================================
  interface InteriorStreamNode {
    id: string;
    x: number;
    z: number;
    activeGroup: THREE.Group | null;
    action: InteriorActionHit;
    actionPos: THREE.Vector3;
    buildInterior: (container: THREE.Group) => { doorL?: THREE.Mesh; doorR?: THREE.Mesh };
    doors?: { doorL?: THREE.Mesh; doorR?: THREE.Mesh };
  }

  const goldLampMat = regMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }));
  const flameMat = regMat(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  const graniteMat = regMat(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 }));
  const hospitalWhiteMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
  const medicRedMat = regMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.4 }));
  const marbleMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.22, metalness: 0.15 }));
  const bananaLeafMat = regMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 }));
  const woodTableMat = regMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }));

  const addNpcMini = (parent: THREE.Group, x: number, y: number, z: number, shirtHex: number) => {
    const npc = new THREE.Group();
    const body = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.45, 0.85, 0.28)),
      regMat(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.65 }))
    );
    body.position.y = 0.95;
    const legs = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.36, 0.55, 0.24)), darkMat);
    legs.position.y = 0.28;
    const head = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.18, 8, 8)),
      regMat(new THREE.MeshStandardMaterial({ color: 0xc68642, roughness: 0.6 }))
    );
    head.position.y = 1.56;
    npc.add(body, legs, head);
    npc.position.set(x, y, z);
    parent.add(npc);
  };

  const interiorNodes: InteriorStreamNode[] = [
    {
      id: 'interior_temple_vayalur',
      x: -340,
      z: -290,
      activeGroup: null,
      action: { kind: 'temple_bell', label: 'Ring Brass Temple Bell · Blessings', costInr: 0 },
      actionPos: new THREE.Vector3(-340, 0.5, -290),
      buildInterior: (c) => {
        // Granite mandapam pillars + twin brass kuthuvilakku oil lamps + brass bell
        for (const [px, pz] of [
          [-4.2, -3.5],
          [4.2, -3.5],
          [-4.2, 3.5],
          [4.2, 3.5],
        ]) {
          const pil = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.75, 4.6, 0.75)), graniteMat);
          pil.position.set(-340 + px, 2.3, -290 + pz);
          c.add(pil);
        }
        for (const lx of [-1.8, 1.8]) {
          const stand = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.18, 0.36, 1.6, 10)), goldLampMat);
          stand.position.set(-340 + lx, 0.85, -290 - 2.2);
          const wick = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.14, 8, 8)), flameMat);
          wick.position.set(-340 + lx, 1.78, -290 - 2.2);
          c.add(stand, wick);
        }
        const bell = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.42, 0.65, 12)), goldLampMat);
        bell.position.set(-340, 3.4, -290 + 1.2);
        c.add(bell);
        addNpcMini(c, -340, 0.15, -290 - 1.2, 0xf8fafc); // Temple Priest
        addNpcMini(c, -340 + 2.4, 0.15, -290 + 1.8, 0xfacc15); // Devotee
        return {};
      },
    },
    {
      id: 'interior_apollo_hospital',
      x: -278,
      z: 60,
      activeGroup: null,
      action: { kind: 'hospital_heal', label: 'Apollo Pharmacy · Full Health Restore (₹150)', costInr: 150 },
      actionPos: new THREE.Vector3(-278, 0.5, 60),
      buildInterior: (c) => {
        const floor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(14, 0.16, 12)), hospitalWhiteMat);
        floor.position.set(-278, 0.08, 60);
        c.add(floor);
        // Auto-sliding glass doors at front entrance
        const doorL = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.1, 3.2, 0.12)), glassWallMat);
        doorL.position.set(-278 - 1.05, 1.7, 60 + 5.8);
        const doorR = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.1, 3.2, 0.12)), glassWallMat);
        doorR.position.set(-278 + 1.05, 1.7, 60 + 5.8);
        c.add(doorL, doorR);
        // Emergency beds & Pharmacy desk
        for (const bx of [-4.4, 4.4]) {
          const bed = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.4, 0.65, 2.4)), hospitalWhiteMat);
          bed.position.set(-278 + bx, 0.45, 60 - 1.5);
          const blanket = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.36, 0.12, 1.4)), medicRedMat);
          blanket.position.set(-278 + bx, 0.8, 60 - 1.1);
          c.add(bed, blanket);
        }
        const pharmacy = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.2, 1.1, 1.1)), medicRedMat);
        pharmacy.position.set(-278, 0.6, 60 - 4.2);
        c.add(pharmacy);
        addNpcMini(c, -278, 0.16, 60 - 3.2, 0xf8fafc); // Doctor
        addNpcMini(c, -278 + 2.8, 0.16, 60, 0x38bdf8); // Nurse
        return { doorL, doorR };
      },
    },
    {
      id: 'interior_marina_hotel',
      x: -180,
      z: 202,
      activeGroup: null,
      action: { kind: 'hotel_vip', label: 'Marina Grand VIP Balcony · Rest & Save (₹250)', costInr: 250 },
      actionPos: new THREE.Vector3(-180, 0.5, 202),
      buildInterior: (c) => {
        // Marble lobby + accessible ramp staircase up to VIP Suite 2nd-floor balcony (y = 6.2m!)
        const lobby = new THREE.Mesh(regGeo(new THREE.BoxGeometry(16, 0.18, 14)), marbleMat);
        lobby.position.set(-180, 0.09, 202);
        const desk = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.4, 1.05, 1.2)), goldLampMat);
        desk.position.set(-180, 0.6, 202 - 4.5);
        // Walkable Staircase ramp up to balcony at y=6.2
        const ramp = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.2, 0.25, 13.5)), goldLampMat);
        ramp.position.set(-180 + 5.8, 3.15, 202 - 0.5);
        ramp.rotation.x = 0.48;
        const vipBalcony = new THREE.Mesh(regGeo(new THREE.BoxGeometry(14, 0.3, 6.2)), marbleMat);
        vipBalcony.position.set(-180, 6.1, 202 + 4.8);
        const rail = new THREE.Mesh(regGeo(new THREE.BoxGeometry(14, 0.9, 0.18)), goldLampMat);
        rail.position.set(-180, 6.7, 202 + 7.8);
        c.add(lobby, desk, ramp, vipBalcony, rail);
        addNpcMini(c, -180 - 2.6, 0.18, 202 + 3.2, 0x1e293b); // Concierge Guard
        addNpcMini(c, -180 + 2.6, 0.18, 202 + 3.2, 0x1e293b);
        return {};
      },
    },
    {
      id: 'interior_spice_darbar',
      x: 60,
      z: 202,
      activeGroup: null,
      action: { kind: 'mess_meal', label: 'Spice Darbar Banana-Leaf Meals · +Stamina (₹120)', costInr: 120 },
      actionPos: new THREE.Vector3(60, 0.5, 202),
      buildInterior: (c) => {
        const floor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(14, 0.16, 12)), marbleMat);
        floor.position.set(60, 0.08, 202);
        c.add(floor);
        for (const [tx, tz] of [
          [-3.2, 1.5],
          [3.2, 1.5],
          [-3.2, -2.5],
          [3.2, -2.5],
        ]) {
          const tbl = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.8, 0.85, 1.3)), woodTableMat);
          tbl.position.set(60 + tx, 0.45, 202 + tz);
          const leafL = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(0.95, 0.62)), bananaLeafMat);
          leafL.rotation.x = -Math.PI / 2;
          leafL.position.set(60 + tx - 0.65, 0.9, 202 + tz);
          const leafR = leafL.clone();
          leafR.position.x = 60 + tx + 0.65;
          c.add(tbl, leafL, leafR);
        }
        addNpcMini(c, 60, 0.16, 202 - 4.2, 0xf8fafc); // Master Chef
        addNpcMini(c, 60 + 1.8, 0.16, 202, 0xf97316); // Server
        return {};
      },
    },
  ];

  const markers: MapMarker[] = [
    { x: 60, z: -60, kind: 'showroom', discovered: true, label: 'Hypercar Showroom' },
    { x: 60, z: 120, kind: 'showroom', discovered: true, label: 'Superbike Showroom' },
    { x: -300, z: -180, kind: 'airport', discovered: true, label: 'Aviation Hangar & Runway' },
  ];

  return {
    group,
    markers,
    getGroundHeight: (x, z) => {
      // Marina Grand Hotel VIP Balcony walkway
      if (x >= -187 && x <= -173 && z >= 203.5 && z <= 210) {
        return 6.25;
      }
      return null;
    },
    getNearestShowroomVehicle: (playerPos) => {
      let best: ShowroomDisplayHit | null = null;
      let bestDist = 7.2;
      for (const slot of displaySlots) {
        const d = Math.hypot(playerPos.x - slot.worldPos.x, playerPos.z - slot.worldPos.z);
        if (d < bestDist) {
          bestDist = d;
          best = {
            showroomId: slot.showroomId,
            showroomName: slot.showroomName,
            vehicle: slot.vehicle,
            distM: Math.round(d * 10) / 10,
          };
        }
      }
      return best;
    },
    getNearestInteriorAction: (playerPos) => {
      for (const node of interiorNodes) {
        const d = Math.hypot(playerPos.x - node.actionPos.x, playerPos.z - node.actionPos.z);
        if (d < 8.5) return node.action;
      }
      return null;
    },
    update: (dt, _time, playerPos) => {
      // Spin showroom turntables smoothly
      for (const tt of turntables) {
        tt.rotation.y += dt * 0.55;
      }

      // Distance-based interior streaming (<58m mount, >78m unload)
      for (const node of interiorNodes) {
        const d = Math.hypot(playerPos.x - node.x, playerPos.z - node.z);
        if (d < 58 && !node.activeGroup) {
          const cont = new THREE.Group();
          node.doors = node.buildInterior(cont);
          group.add(cont);
          node.activeGroup = cont;
        } else if (d > 78 && node.activeGroup) {
          group.remove(node.activeGroup);
          node.activeGroup = null;
          node.doors = undefined;
        }

        // Auto-sliding Hospital glass doors animation
        if (node.doors?.doorL && node.doors?.doorR) {
          const doorDist = Math.hypot(playerPos.x - node.x, playerPos.z - (node.z + 5.8));
          const targetOffset = doorDist < 12 ? 2.15 : 1.05;
          node.doors.doorL.position.x = THREE.MathUtils.damp(node.doors.doorL.position.x, node.x - targetOffset, 7, dt);
          node.doors.doorR.position.x = THREE.MathUtils.damp(node.doors.doorR.position.x, node.x + targetOffset, 7, dt);
        }
      }
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
      scene.remove(group);
    },
  };
}
