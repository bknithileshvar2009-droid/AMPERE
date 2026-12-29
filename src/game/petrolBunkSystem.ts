import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface FuelStationMount {
  id: string;
  name: string;
  group: THREE.Group;
  placeholder: THREE.Group;
  x: number;
  z: number;
  pricePerL: number;
}

export interface AttendantInfo {
  stationId: string;
  stationName: string;
  role: 'attendant' | 'cashier' | 'customer';
  name: string;
  worldX: number;
  worldZ: number;
  lineEn: string;
  lineTa: string;
}

export interface RefuelAnimParams {
  active: boolean;
  stage: 'idle' | 'nozzle_pickup' | 'nozzle_inserted' | 'pumping' | 'returning_nozzle' | 'payment' | 'done';
  stationId: string | null;
  targetPos: THREE.Vector3;
  litres: number;
  costInr: number;
  pricePerL: number;
  fuelType: 'petrol' | 'diesel';
}

export interface PetrolBunkSystem {
  getLoadStatus: () => 'loading' | 'loaded' | 'error';
  getStationCount: () => number;
  getNearestAttendant: (pos: THREE.Vector3, maxDist?: number) => AttendantInfo | null;
  getNearestDispenserPos: (stationId: string, refPos: THREE.Vector3) => THREE.Vector3 | null;
  setRefuelAnim: (params: RefuelAnimParams) => void;
  update: (dt: number, time: number, nightFactor: number) => void;
  dispose: () => void;
}

interface AnimatedNpc {
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  basePos: THREE.Vector3;
  baseYaw: number;
  phase: number;
  info: AttendantInfo;
}

interface StationRuntime {
  id: string;
  name: string;
  group: THREE.Group;
  placeholder: THREE.Group;
  worldX: number;
  worldZ: number;
  dispenserOffsets: THREE.Vector3[];
  npcs: AnimatedNpc[];
  glbAttached: boolean;
  bayLight: THREE.PointLight | null;
}

function makeNpcMesh(
  shirtColor: number,
  pantsColor: number,
  capColor: number | null,
  hasClipboard = false
): { group: THREE.Group; leftArm: THREE.Mesh; rightArm: THREE.Mesh } {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x9c6638, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.68 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.92 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 0.25), shirtMat);
  torso.position.y = 1.04;
  torso.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skinMat);
  head.position.y = 1.54;
  head.castShadow = true;

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
    capColor !== null ? new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.6 }) : hairMat
  );
  hair.position.set(0, 1.57, -0.01);

  const legGeo = new THREE.BoxGeometry(0.16, 0.68, 0.16);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(-0.11, 0.36, 0);
  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.set(0.11, 0.36, 0);

  const armGeo = new THREE.BoxGeometry(0.12, 0.56, 0.12);
  armGeo.translate(0, -0.24, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.31, 1.3, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.31, 1.3, 0);

  if (hasClipboard) {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.3, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    pad.position.set(0, -0.44, 0.1);
    rightArm.add(pad);
  }

  g.add(torso, head, hair, legL, legR, leftArm, rightArm);
  return { group: g, leftArm, rightArm };
}

function createMeterSprite(): {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.2, 2.1, 1);
  sprite.renderOrder = 10;
  sprite.visible = false;
  return { sprite, canvas, ctx, tex };
}

export function createPetrolBunkSystem(
  scene: THREE.Scene,
  mounts: FuelStationMount[],
  isSoftwareGl: boolean
): PetrolBunkSystem {
  let loadStatus: 'loading' | 'loaded' | 'error' = 'loading';
  let disposed = false;
  const stations: StationRuntime[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  // Shared animated fuel hose & nozzle assembly (attached directly in world space during refuelling)
  const hoseGroup = new THREE.Group();
  hoseGroup.name = 'active_fuel_hose_assembly';
  hoseGroup.visible = false;
  scene.add(hoseGroup);

  const hoseMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.65,
    metalness: 0.15,
  });
  const nozzleBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.35,
    metalness: 0.45,
  });
  const nozzleTipMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.85,
  });
  disposableMats.push(hoseMat, nozzleBodyMat, nozzleTipMat);

  let hoseMesh: THREE.Mesh | null = null;
  const nozzleGroup = new THREE.Group();
  const nBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.34), nozzleBodyMat);
  const nTip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.28, 10), nozzleTipMat);
  nTip.rotation.x = Math.PI / 2;
  nTip.position.set(0, 0.03, 0.26);
  const nHandle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.09), hoseMat);
  nHandle.position.set(0, -0.14, -0.08);
  nHandle.rotation.x = 0.28;
  nozzleGroup.add(nBody, nTip, nHandle);
  hoseGroup.add(nozzleGroup);

  const meter = createMeterSprite();
  scene.add(meter.sprite);

  let refuelState: RefuelAnimParams = {
    active: false,
    stage: 'idle',
    stationId: null,
    targetPos: new THREE.Vector3(),
    litres: 0,
    costInr: 0,
    pricePerL: 102.63,
    fuelType: 'petrol',
  };
  const nozzleCurPos = new THREE.Vector3();
  const hoseStartPos = new THREE.Vector3();

  // Build NPC staff (attendant, cashier, waiting customer) at every petrol station
  const attendantNames = [
    ['Murugan', 'Karthik', 'Senthil'],
    ['Saravanan', 'Prakash', 'Divya'],
    ['Balamurugan', 'Suresh', 'Priya'],
    ['Vignesh', 'Ramesh', 'Lakshmi'],
  ];

  mounts.forEach((m, idx) => {
    const names = attendantNames[idx % attendantNames.length];
    const rt: StationRuntime = {
      id: m.id,
      name: m.name,
      group: m.group,
      placeholder: m.placeholder,
      worldX: m.x,
      worldZ: m.z,
      dispenserOffsets: [
        new THREE.Vector3(-8, 1.45, 10.6),
        new THREE.Vector3(0, 1.45, 10.6),
        new THREE.Vector3(8, 1.45, 10.6),
      ],
      npcs: [],
      glbAttached: false,
      bayLight: null,
    };

    if (!isSoftwareGl) {
      const bayLight = new THREE.PointLight(0xffedd5, 0, 28, 1.6);
      bayLight.position.set(0, 6.2, 10);
      m.group.add(bayLight);
      rt.bayLight = bayLight;
    }

    // 1. Uniformed Pump Attendant standing beside center island
    const att = makeNpcMesh(0xf97316, 0x1e3a8a, 0x1e3a8a, false);
    att.group.position.set(2.4, 0.24, 11.4);
    att.group.rotation.y = Math.PI * 0.12;
    m.group.add(att.group);
    rt.npcs.push({
      group: att.group,
      leftArm: att.leftArm,
      rightArm: att.rightArm,
      basePos: att.group.position.clone(),
      baseYaw: att.group.rotation.y,
      phase: idx * 1.4,
      info: {
        stationId: m.id,
        stationName: m.name,
        role: 'attendant',
        name: names[0],
        worldX: m.x + 2.4,
        worldZ: m.z + 11.4,
        lineEn: 'Vanakkam sir! Please switch off engine (F) before refuelling. Petrol or Diesel?',
        lineTa: 'வணக்கம் சார்! எஞ்சினை அணைத்துவிட்டு (F) பெட்ரோல் / டீசல் போடுங்கள்!',
      },
    });

    // 2. Cashier near payment counter / office entrance
    const cash = makeNpcMesh(0x0284c7, 0x1e293b, null, true);
    cash.group.position.set(-4.5, 0.24, -8.5);
    cash.group.rotation.y = 0;
    m.group.add(cash.group);
    rt.npcs.push({
      group: cash.group,
      leftArm: cash.leftArm,
      rightArm: cash.rightArm,
      basePos: cash.group.position.clone(),
      baseYaw: 0,
      phase: idx * 1.4 + 2.1,
      info: {
        stationId: m.id,
        stationName: m.name,
        role: 'cashier',
        name: names[1],
        worldX: m.x - 4.5,
        worldZ: m.z - 8.5,
        lineEn: `UPI & Cash accepted! Today Petrol ₹102.63/L, Diesel ₹94.24/L.`,
        lineTa: 'UPI மற்றும் ரொக்கம் ஏற்கப்படும்! இன்று பெட்ரோல் ₹102.63/லி, டீசல் ₹94.24/லி.',
      },
    });

    // 3. Waiting Customer on the forecourt side
    const cust = makeNpcMesh(0x10b981, 0x334155, null, false);
    cust.group.position.set(-9.8, 0.24, 14.5);
    cust.group.rotation.y = -0.6;
    m.group.add(cust.group);
    rt.npcs.push({
      group: cust.group,
      leftArm: cust.leftArm,
      rightArm: cust.rightArm,
      basePos: cust.group.position.clone(),
      baseYaw: -0.6,
      phase: idx * 1.4 + 4.0,
      info: {
        stationId: m.id,
        stationName: m.name,
        role: 'customer',
        name: names[2],
        worldX: m.x - 9.8,
        worldZ: m.z + 14.5,
        lineEn: 'Quick service here! Good air & clean drinking water inside the office.',
        lineTa: 'இங்கே வேகமான சேவை! சுத்தமான குடிநீரும் காற்றும் வசதியும் உள்ளது.',
      },
    });

    stations.push(rt);
  });

  // Load the REAL imported SketchUp 3D Warehouse Indian Petrol Pump GLB!
  // Source: https://3dwarehouse.sketchup.com/model/ub8e08ddc-bdc2-4042-86b0-f14baed81bb5 (by bilalmirza)
  // Pre-optimized from 30.3 MB / 601k tris -> 4.71 MB / 95k tris, KHR_materials_pbrSpecularGlossiness converted to PBR.
  const loader = new GLTFLoader();
  loader.load(
    '/assets/indian-petrol-pump.glb',
    (gltf) => {
      if (disposed) return;
      const src = gltf.scene;
      // Measure & normalize master clone to ~48m footprint facing the road (+Z)
      const box = new THREE.Box3().setFromObject(src);
      const size = box.getSize(new THREE.Vector3());
      const maxHoriz = Math.max(size.x, size.z, 0.001);
      const targetSpanM = 48.0;
      const scale = targetSpanM / maxHoriz;
      const center = box.getCenter(new THREE.Vector3());

      // Compute uniform Y rotation so longest axis runs east-west along the forecourt road
      const rotY = size.z > size.x ? Math.PI / 2 : 0;

      for (const st of stations) {
        const inst = src.clone(true);
        inst.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = !isSoftwareGl;
            mesh.receiveShadow = true;
            const mat = mesh.material;
            if (Array.isArray(mat)) {
              mat.forEach((mm) => {
                if (mm && 'side' in mm) mm.side = THREE.DoubleSide;
              });
            } else if (mat && 'side' in mat) {
              mat.side = THREE.DoubleSide;
            }
          }
        });

        const pivot = new THREE.Group();
        pivot.name = `warehouse_petrol_pump_${st.id}`;
        inst.scale.setScalar(scale);
        inst.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        pivot.add(inst);
        pivot.rotation.y = rotY;
        // Sit flush on the concrete bay slab (y = 0.24) centered over the station block
        pivot.position.set(0, 0.24, 1.5);

        st.group.add(pivot);
        // Hide boxy placeholder meshes now that the authentic 3D Warehouse model is loaded!
        st.placeholder.visible = false;
        st.glbAttached = true;
      }
      loadStatus = 'loaded';
    },
    undefined,
    () => {
      if (disposed) return;
      loadStatus = 'error';
    }
  );

  const updateMeterCanvas = (p: RefuelAnimParams) => {
    const { ctx, canvas, tex } = meter;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dark LED dispenser panel background
    ctx.fillStyle = 'rgba(10, 18, 28, 0.94)';
    ctx.strokeStyle = p.stage === 'pumping' ? '#34d399' : '#f59e0b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(12, 12, canvas.width - 24, canvas.height - 24, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(
      `${p.fuelType.toUpperCase()}  ·  ₹${p.pricePerL.toFixed(2)} / L`,
      38,
      62
    );

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 58px monospace';
    ctx.fillText(`₹ ${Math.round(p.costInr).toLocaleString('en-IN')}`, 38, 138);

    ctx.fillStyle = p.stage === 'pumping' ? '#34d399' : '#38bdf8';
    ctx.font = 'bold 42px monospace';
    ctx.fillText(`${p.litres.toFixed(2)} L`, 38, 200);

    const statusText =
      p.stage === 'nozzle_pickup'
        ? 'PICKING UP NOZZLE'
        : p.stage === 'nozzle_inserted'
        ? 'READY TO PUMP'
        : p.stage === 'pumping'
        ? 'REFUELLING...'
        : p.stage === 'returning_nozzle'
        ? 'RETURNING NOZZLE'
        : p.stage === 'payment'
        ? 'PAY BILL'
        : 'COMPLETE';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(statusText, 245, 200);

    tex.needsUpdate = true;
  };

  const getNearestDispenserPos = (stationId: string, refPos: THREE.Vector3): THREE.Vector3 | null => {
    const st = stations.find((s) => s.id === stationId);
    if (!st) return null;
    let best: THREE.Vector3 | null = null;
    let bestD = Infinity;
    for (const off of st.dispenserOffsets) {
      const wp = new THREE.Vector3(st.worldX + off.x, off.y, st.worldZ + off.z);
      const d = wp.distanceTo(refPos);
      if (d < bestD) {
        bestD = d;
        best = wp;
      }
    }
    return best;
  };

  const setRefuelAnim = (params: RefuelAnimParams) => {
    const prevActive = refuelState.active;
    refuelState = {
      ...params,
      targetPos: params.targetPos.clone(),
    };
    if (params.active && params.stationId) {
      const disp = getNearestDispenserPos(params.stationId, params.targetPos);
      if (disp) {
        hoseStartPos.copy(disp);
        if (!prevActive) {
          nozzleCurPos.copy(disp);
        }
        hoseGroup.visible = true;
        meter.sprite.visible = true;
        meter.sprite.position.set(disp.x, 4.6, disp.z);
        updateMeterCanvas(refuelState);
      }
    } else {
      hoseGroup.visible = false;
      meter.sprite.visible = false;
    }
  };

  const getNearestAttendant = (pos: THREE.Vector3, maxDist = 14): AttendantInfo | null => {
    let best: AttendantInfo | null = null;
    let bestD = maxDist;
    for (const st of stations) {
      for (const npc of st.npcs) {
        const d = Math.hypot(pos.x - npc.info.worldX, pos.z - npc.info.worldZ);
        if (d < bestD) {
          bestD = d;
          best = npc.info;
        }
      }
    }
    return best;
  };

  const update = (dt: number, time: number, nightFactor: number) => {
    // Animate petrol bunk staff & warm night canopy lighting
    for (const st of stations) {
      if (st.bayLight) {
        st.bayLight.intensity = nightFactor * 28;
      }
      for (const npc of st.npcs) {
        const t = time * 1.9 + npc.phase;
        const isActiveAttendant =
          refuelState.active &&
          refuelState.stationId === st.id &&
          npc.info.role === 'attendant';

        if (isActiveAttendant) {
          // Attendant faces the car/dispenser & gestures attentively while pumping
          const dx = refuelState.targetPos.x - npc.group.position.x - st.worldX;
          const dz = refuelState.targetPos.z - npc.group.position.z - st.worldZ;
          npc.group.rotation.y = Math.atan2(dx, dz);
          npc.rightArm.rotation.x = -0.75 + Math.sin(t * 2.2) * 0.14;
          npc.leftArm.rotation.x = -0.2 + Math.sin(t) * 0.08;
        } else {
          npc.group.rotation.y = npc.baseYaw + Math.sin(t * 0.45) * 0.18;
          npc.leftArm.rotation.x = Math.sin(t * 0.9) * 0.12;
          npc.rightArm.rotation.x =
            npc.info.role === 'attendant'
              ? -0.35 + Math.sin(t * 1.6) * 0.25
              : Math.sin(t * 0.8 + 1) * 0.08;
        }
      }
    }

    // Animate curved fuel hose & handheld nozzle during active refuelling sequence
    if (refuelState.active && refuelState.stationId) {
      const desired =
        refuelState.stage === 'returning_nozzle' || refuelState.stage === 'done'
          ? hoseStartPos
          : refuelState.targetPos;
      const dampRate = refuelState.stage === 'pumping' ? 14 : 6.5;
      nozzleCurPos.lerp(desired, 1 - Math.exp(-dt * dampRate));

      const vibe = refuelState.stage === 'pumping' ? Math.sin(time * 38) * 0.015 : 0;
      nozzleGroup.position.set(nozzleCurPos.x, nozzleCurPos.y + vibe, nozzleCurPos.z);
      nozzleGroup.lookAt(
        hoseStartPos.x,
        nozzleCurPos.y - 0.15,
        hoseStartPos.z
      );

      // Build smooth drooping rubber hose spline between pump cabinet & nozzle
      const mid = new THREE.Vector3()
        .addVectors(hoseStartPos, nozzleCurPos)
        .multiplyScalar(0.5);
      mid.y = Math.max(0.45, Math.min(hoseStartPos.y, nozzleCurPos.y) - 0.55);

      const curve = new THREE.CatmullRomCurve3([
        hoseStartPos,
        mid,
        nozzleCurPos,
      ]);
      const nextGeo = new THREE.TubeGeometry(curve, 14, 0.036, 6, false);
      if (hoseMesh) {
        hoseMesh.geometry.dispose();
        hoseMesh.geometry = nextGeo;
      } else {
        hoseMesh = new THREE.Mesh(nextGeo, hoseMat);
        hoseMesh.castShadow = !isSoftwareGl;
        hoseGroup.add(hoseMesh);
      }

      updateMeterCanvas(refuelState);
    }
  };

  const dispose = () => {
    disposed = true;
    if (hoseMesh) hoseMesh.geometry.dispose();
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    meter.tex.dispose();
    (meter.sprite.material as THREE.SpriteMaterial).dispose();
    scene.remove(hoseGroup);
    scene.remove(meter.sprite);
  };

  return {
    getLoadStatus: () => loadStatus,
    getStationCount: () => stations.length,
    getNearestAttendant,
    getNearestDispenserPos,
    setRefuelAnim,
    update,
    dispose,
  };
}
