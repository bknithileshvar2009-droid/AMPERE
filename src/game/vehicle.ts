import * as THREE from 'three';
import { TextureLibrary } from './textures';
import {
  detectGlbRole,
  getGlbForwardYawOffset,
  GlbRepoId,
  loadGlbModel,
  normalizeGlbClone,
} from './glbLoader';
import {
  FUEL_CAPACITY_L,
  TeslaVariant,
  VehicleArchetypeId,
  VehicleCustomization,
  VehicleMode,
} from './types';

export interface PlayerVehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  cockpitCameraAnchor: THREE.Object3D;
  contactShadow: THREE.Mesh;
  paintMaterial: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  brakeLightMaterial: THREE.MeshStandardMaterial;
  headlightMaterial: THREE.MeshStandardMaterial;
  headlightBeamLeft: THREE.SpotLight | null;
  headlightBeamRight: THREE.SpotLight | null;
  wheelFoldGroups: THREE.Group[];
  wheelSteerGroups: THREE.Group[];
  wheelSpinGroups: THREE.Group[];
  rimGroups: THREE.Group[];
  wingLeft: THREE.Group;
  wingRight: THREE.Group;
  canardLeft: THREE.Group;
  canardRight: THREE.Group;
  hoverRings: THREE.Mesh[];
  rearThrusters: THREE.Mesh[];
  yoke: THREE.Group;
  dashCanvas: HTMLCanvasElement;
  dashCtx: CanvasRenderingContext2D;
  dashTexture: THREE.CanvasTexture;
  setVehicleModel: (
    vehicleId: string,
    teslaVariant?: TeslaVariant,
    hoverColorHex?: string,
    flameHex?: string,
    glbFilename?: string,
    glbRepo?: GlbRepoId
  ) => void;
  getThrusterOffsets: () => [number, number, number][];
  getTailRibbonSpec: () => { halfWidth: number; y: number; z: number; hex: string };
  updateVisuals: (params: {
    dt: number;
    time: number;
    flightMorph: number;
    speedMs: number;
    steer: number;
    throttle: number;
    brake: number;
    boost: boolean;
    integrity: number;
    fuelL: number;
    fuelCapacityL?: number;
    altitudeM: number;
    mode: VehicleMode;
    nightFactor: number;
    groundClearance: number;
    pitchLean: number;
    rollLean: number;
    leftIndicator: boolean;
    rightIndicator: boolean;
    zeroBounce?: boolean;
  }) => void;
  applyCustomization: (custom: VehicleCustomization) => void;
  attachGlbShell: (source: THREE.Group) => void;
  setDoorAngle: (side: 'left' | 'right', rad: number) => void;
  setNumberPlate: (plate: string) => void;
  dispose: () => void;
}

export function paintPlateCanvas(ctx: CanvasRenderingContext2D, plateText: string): void {
  const clean = (plateText || 'TN 45 BK 2026').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 13) || 'TN 45 BK 2026';
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 32, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IND', 16, 40);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px Oxanium, monospace';
  ctx.fillText(clean, 144, 42);
}

function buildRimSpokes(
  style: VehicleCustomization['rimStyle'],
  rimMat: THREE.Material,
  darkMat: THREE.Material,
  radius = 0.255,
  spokesOverride?: number
): THREE.Group {
  const g = new THREE.Group();

  const lip = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.018, 8, 24), rimMat);
  lip.rotation.y = Math.PI / 2;
  g.add(lip);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.26, radius * 0.26, 0.095, 14), darkMat);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);

  const count = spokesOverride ?? (style === 'turbine' ? 10 : style === 'blade' ? 5 : 7);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const w = style === 'aero' ? 0.068 : style === 'blade' ? 0.042 : 0.024;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, radius * 1.84, w), rimMat);
    spoke.rotation.x = a;
    if (style === 'turbine') {
      spoke.rotation.y = 0.14;
    }
    g.add(spoke);
  }
  return g;
}

export function createPlayerVehicle(
  textures: TextureLibrary,
  initialCustom: VehicleCustomization,
  isSoftwareGl: boolean,
  initialVehicleId = 'koenigsegg_jesko',
  initialTeslaVariant: TeslaVariant = 'cybertruck'
): PlayerVehicleRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const chassisMount = new THREE.Group();
  bodyGroup.add(chassisMount);

  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialCustom.paintHex),
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.85,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.carbonMap,
    metalness: 0.35,
    roughness: 0.42,
  });

  const stainlessMat = new THREE.MeshPhysicalMaterial({
    color: 0xcfd6df,
    metalness: 0.85,
    roughness: 0.2,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
    envMapIntensity: 2.1,
  });

  const rollsBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1016,
    metalness: 0.82,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.9,
  });

  const rollsSilverMat = new THREE.MeshPhysicalMaterial({
    color: 0xd5dce5,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    envMapIntensity: 2.0,
  });

  const f1RedMat = new THREE.MeshPhysicalMaterial({
    color: 0xd91c2b,
    metalness: 0.65,
    roughness: 0.2,
    clearcoat: 0.95,
  });

  const seamMat = new THREE.MeshStandardMaterial({
    color: 0x0a0d12,
    metalness: 0.3,
    roughness: 0.82,
  });

  const trimChromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ec,
    metalness: 0.95,
    roughness: 0.14,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x071828,
    metalness: 0.9,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    envMapIntensity: 2.1,
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    metalness: 0.12,
    roughness: 0.76,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15171b,
    bumpMap: textures.tireTreadMap,
    bumpScale: 0.025,
    metalness: 0.06,
    roughness: 0.9,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xc8d1dc,
    metalness: 0.94,
    roughness: 0.2,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x6f7782,
    metalness: 0.85,
    roughness: 0.34,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xd93829,
    metalness: 0.55,
    roughness: 0.32,
  });

  // Neon cyan / customizable underglow accent strip material
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialCustom.accentHex),
    emissive: new THREE.Color(initialCustom.accentHex),
    emissiveIntensity: 1.65,
    metalness: 0.2,
    roughness: 0.2,
  });

  // Neon-pink / magenta cyberpunk tail lightbar & skirt accent
  const neonPinkMat = new THREE.MeshStandardMaterial({
    color: 0xff1e8e,
    emissive: 0xff1e8e,
    emissiveIntensity: 2.5,
    roughness: 0.15,
  });

  // Crisp glowing cyan/white LED headlights
  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xe6fcff,
    emissive: 0x00f2ff,
    emissiveIntensity: 2.3,
    roughness: 0.1,
  });

  // Rear brake / tail LED bar
  const brakeLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xff1e8e,
    emissive: 0xff1e8e,
    emissiveIntensity: 2.4,
    roughness: 0.16,
  });

  const starlightMat = new THREE.MeshBasicMaterial({
    color: 0xfff3d1,
    transparent: true,
    opacity: 0.92,
  });

  const leftIndMat = new THREE.MeshBasicMaterial({ color: 0x3b2606 });
  const rightIndMat = new THREE.MeshBasicMaterial({ color: 0x3b2606 });

  const hoverRingMat = new THREE.MeshBasicMaterial({
    color: 0x00f2ff,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const hoverDiscMat = new THREE.MeshBasicMaterial({
    color: 0x00f2ff,
    map: textures.glowDiscMap,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const thrusterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ff1e8e'),
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const thrusterCoreMat = new THREE.MeshBasicMaterial({
    color: 0xeefcff,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const headHaloMat = new THREE.MeshBasicMaterial({
    color: 0xccf8ff,
    map: textures.glowDiscMap,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const headPool = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 14), headHaloMat);
  headPool.rotation.x = -Math.PI / 2;
  headPool.position.set(0, 0.08, -9.2);
  root.add(headPool);

  const headConeMat = new THREE.MeshBasicMaterial({
    color: 0xc2f6ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const headConeGeo = new THREE.ConeGeometry(1.1, 7.6, 14, 1, true);
  headConeGeo.translate(0, -3.8, 0);
  headConeGeo.rotateX(Math.PI / 2);
  const headConeL = new THREE.Mesh(headConeGeo, headConeMat);
  headConeL.position.set(-0.68, 0.62, -2.32);
  const headConeR = new THREE.Mesh(headConeGeo, headConeMat);
  headConeR.position.set(0.68, 0.62, -2.32);
  bodyGroup.add(headConeL, headConeR);

  let headlightBeamLeft: THREE.SpotLight | null = null;
  let headlightBeamRight: THREE.SpotLight | null = null;
  if (!isSoftwareGl) {
    headlightBeamLeft = new THREE.SpotLight(0xd8f8ff, 0, 65, Math.PI / 5.5, 0.55, 1.4);
    headlightBeamLeft.position.set(-0.7, 0.6, -2.3);
    headlightBeamLeft.target.position.set(-1.2, 0, -30);
    bodyGroup.add(headlightBeamLeft);
    bodyGroup.add(headlightBeamLeft.target);

    headlightBeamRight = new THREE.SpotLight(0xd8f8ff, 0, 65, Math.PI / 5.5, 0.55, 1.4);
    headlightBeamRight.position.set(0.7, 0.6, -2.3);
    headlightBeamRight.target.position.set(1.2, 0, -30);
    bodyGroup.add(headlightBeamRight);
    bodyGroup.add(headlightBeamRight.target);
  }

  const tailHaloMat = new THREE.MeshBasicMaterial({
    color: 0xff1e8e,
    map: textures.glowDiscMap,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const tailPool = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), tailHaloMat);
  tailPool.rotation.x = -Math.PI / 2;
  tailPool.position.set(0, 0.08, 3.6);
  root.add(tailPool);

  // License plate texture (shared, live-updatable via setNumberPlate)
  const tnPlateCanvas = document.createElement('canvas');
  tnPlateCanvas.width = 256;
  tnPlateCanvas.height = 64;
  const pCtx = tnPlateCanvas.getContext('2d')!;
  paintPlateCanvas(pCtx, 'TN 45 EV 0001');
  const tnPlateTex = new THREE.CanvasTexture(tnPlateCanvas);
  tnPlateTex.colorSpace = THREE.SRGBColorSpace;
  const tnPlateMat = new THREE.MeshBasicMaterial({ map: tnPlateTex });

  const setNumberPlate = (plate: string) => {
    paintPlateCanvas(pCtx, plate);
    tnPlateTex.needsUpdate = true;
  };

  // Thruster shared geometries
  const thrusterOuterGeo = new THREE.ConeGeometry(0.165, 1.55, 14);
  thrusterOuterGeo.rotateX(Math.PI / 2);
  thrusterOuterGeo.translate(0, 0, 0.775);
  const thrusterInnerGeo = new THREE.ConeGeometry(0.086, 0.96, 12);
  thrusterInnerGeo.rotateX(Math.PI / 2);
  thrusterInnerGeo.translate(0, 0, 0.48);

  // Cockpit digital telemetry dash
  const dashGroup = new THREE.Group();
  dashGroup.position.set(0, 0.88, -0.52);
  bodyGroup.add(dashGroup);

  const dashBody = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.2, 0.48), interiorMat);
  dashGroup.add(dashBody);

  const dashCanvas = document.createElement('canvas');
  dashCanvas.width = 512;
  dashCanvas.height = 160;
  const dashCtx = dashCanvas.getContext('2d')!;
  const dashTexture = new THREE.CanvasTexture(dashCanvas);
  dashTexture.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: dashTexture });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.24), screenMat);
  screenMesh.position.set(0, 0.14, 0.18);
  screenMesh.rotation.x = -0.35;
  dashGroup.add(screenMesh);

  const yoke = new THREE.Group();
  yoke.position.set(-0.3, 0.09, 0.32);
  dashGroup.add(yoke);
  const yokeBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.04), carbonMat);
  yoke.add(yokeBar);
  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.05), interiorMat);
    grip.position.set(s * 0.15, 0.04, 0);
    yoke.add(grip);
  }
  const yokeHub = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.05), accentMaterial);
  yoke.add(yokeHub);

  const dashAmbient = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.016, 0.025), accentMaterial);
  dashAmbient.position.set(0, 0.04, 0.25);
  dashGroup.add(dashAmbient);

  const cockpitCameraAnchor = new THREE.Object3D();
  cockpitCameraAnchor.position.set(-0.28, 1.14, -0.05);
  bodyGroup.add(cockpitCameraAnchor);

  // Retractable Flight Wings & Canards (used across futuristic hover cars)
  const wingLeft = new THREE.Group();
  const wingRight = new THREE.Group();
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(1.88, 0.72);
  wingShape.lineTo(1.94, 0.96);
  wingShape.lineTo(0.12, 0.85);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.015,
    bevelThickness: 0.015,
  });
  wingGeo.rotateX(Math.PI / 2);

  const wMeshR = new THREE.Mesh(wingGeo, paintMaterial);
  wMeshR.castShadow = !isSoftwareGl;
  const wTipR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.34), neonPinkMat);
  wTipR.position.set(1.9, 0.11, 0.86);
  wingRight.add(wMeshR, wTipR);
  wingRight.position.set(0.7, 0.74, 0.42);
  bodyGroup.add(wingRight);

  const wMeshL = new THREE.Mesh(wingGeo, paintMaterial);
  wMeshL.scale.x = -1;
  wMeshL.castShadow = !isSoftwareGl;
  const wTipL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.34), neonPinkMat);
  wTipL.position.set(-1.9, 0.11, 0.86);
  wingLeft.add(wMeshL, wTipL);
  wingLeft.position.set(-0.7, 0.74, 0.42);
  bodyGroup.add(wingLeft);

  const canardLeft = new THREE.Group();
  const canardRight = new THREE.Group();
  const canardGeo = new THREE.BoxGeometry(0.62, 0.04, 0.26);
  const cMeshL = new THREE.Mesh(canardGeo, carbonMat);
  cMeshL.position.x = -0.31;
  cMeshL.rotation.y = 0.26;
  canardLeft.add(cMeshL);
  canardLeft.position.set(-0.85, 0.52, -1.62);
  bodyGroup.add(canardLeft);

  const cMeshR = new THREE.Mesh(canardGeo, carbonMat);
  cMeshR.position.x = 0.31;
  cMeshR.rotation.y = -0.26;
  canardRight.add(cMeshR);
  canardRight.position.set(0.85, 0.52, -1.62);
  bodyGroup.add(canardRight);

  // Soft Contact Shadow underneath vehicle
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.1, 6.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.05;
  root.add(contactShadow);

  // Articulated Hinged Doors (for exit/enter animation)
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-0.98, 0.7, -0.58);
  const leftDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.16), paintMaterial);
  leftDoorPanel.position.set(0, 0, 0.58);
  const leftDoorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.2), trimChromeMat);
  leftDoorHandle.position.set(-0.02, 0.08, 0.92);
  leftDoorPivot.add(leftDoorPanel, leftDoorHandle);
  leftDoorPivot.visible = false;
  bodyGroup.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(0.98, 0.7, -0.58);
  const rightDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.16), paintMaterial);
  rightDoorPanel.position.set(0, 0, 0.58);
  const rightDoorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.2), trimChromeMat);
  rightDoorHandle.position.set(0.02, 0.08, 0.92);
  rightDoorPivot.add(rightDoorPanel, rightDoorHandle);
  rightDoorPivot.visible = false;
  bodyGroup.add(rightDoorPivot);

  const setDoorAngle = (side: 'left' | 'right', rad: number) => {
    const clamped = Math.max(0, Math.min(1.15, rad));
    if (side === 'left') {
      leftDoorPivot.rotation.y = clamped;
      leftDoorPivot.visible = clamped > 0.03;
    } else {
      rightDoorPivot.rotation.y = -clamped;
      rightDoorPivot.visible = clamped > 0.03;
    }
  };

  // Dynamic arrays rebuilt per vehicle archetype
  const wheelFoldGroups: THREE.Group[] = [];
  const wheelSteerGroups: THREE.Group[] = [];
  const wheelSpinGroups: THREE.Group[] = [];
  const rimGroups: THREE.Group[] = [];
  const wheelBaseY: number[] = [];
  const hoverRings: THREE.Mesh[] = [];
  const rearThrusters: THREE.Mesh[] = [];
  let drsWingFlap: THREE.Mesh | null = null;
  let f1ErsLightMesh: THREE.Mesh | null = null;
  let f1ErsMat: THREE.MeshStandardMaterial | null = null;
  let propellerGroup: THREE.Group | null = null;
  let currentIsTwoWheeler = false;
  let currentIsAircraft = false;
  let currentThrusterOffsets: [number, number, number][] = [
    [-0.45, 0.46, 2.42],
    [0.45, 0.46, 2.42],
  ];
  let tailRibbonSpec = { halfWidth: 0.86, y: 0.72, z: 2.42, hex: '#ff1e8e' };
  let activeVehicleId = initialVehicleId;
  let activeTeslaVariant: TeslaVariant = initialTeslaVariant;
  let currentCustom: VehicleCustomization = { ...initialCustom };

  const sharedMats = new Set<THREE.Material>([
    paintMaterial,
    carbonMat,
    stainlessMat,
    rollsBlackMat,
    rollsSilverMat,
    f1RedMat,
    seamMat,
    trimChromeMat,
    glassMat,
    interiorMat,
    tireMat,
    rimMat,
    rotorMat,
    caliperMat,
    accentMaterial,
    neonPinkMat,
    headlightMaterial,
    brakeLightMaterial,
    starlightMat,
    leftIndMat,
    rightIndMat,
    hoverRingMat,
    hoverDiscMat,
    thrusterMat,
    thrusterCoreMat,
    tnPlateMat,
  ]);

  let activeBuildSeq = 0;
  let activeGlbFilename: string | undefined;
  let activeGlbRepo: GlbRepoId | undefined;
  let activeGlbGroup: THREE.Group | null = null;

  const disposeChassis = () => {
    chassisMount.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (!m.userData?.sharedGlbAsset) {
          m.geometry.dispose();
        }
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mt of mats) {
          if (!mt || sharedMats.has(mt)) continue;
          if (!m.userData?.sharedGlbAsset || mt.userData?.clonedGlbMat) {
            mt.dispose();
          }
        }
      }
    });
    chassisMount.clear();
    wheelFoldGroups.length = 0;
    wheelSteerGroups.length = 0;
    wheelSpinGroups.length = 0;
    rimGroups.length = 0;
    wheelBaseY.length = 0;
    hoverRings.length = 0;
    rearThrusters.length = 0;
    drsWingFlap = null;
    f1ErsLightMesh = null;
    propellerGroup = null;
    currentIsTwoWheeler = false;
    currentIsAircraft = false;
    activeGlbGroup = null;
    if (f1ErsMat) {
      f1ErsMat.dispose();
      f1ErsMat = null;
    }
  };

  const addWheelAssembly = (
    wx: number,
    wy: number,
    wz: number,
    isFront: boolean,
    radius: number,
    width: number,
    spokes?: number
  ) => {
    const foldPivot = new THREE.Group();
    foldPivot.position.set(wx, wy, wz);
    chassisMount.add(foldPivot);

    const steerPivot = new THREE.Group();
    foldPivot.add(steerPivot);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const tGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
    tGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tGeo, tireMat);
    tire.castShadow = !isSoftwareGl;
    spinGroup.add(tire);

    const rGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.04, 16);
    rGeo.rotateZ(Math.PI / 2);
    const rotor = new THREE.Mesh(rGeo, rotorMat);
    rotor.position.x = wx < 0 ? -width * 0.2 : width * 0.2;
    spinGroup.add(rotor);

    const rim = buildRimSpokes(currentCustom.rimStyle, rimMat, interiorMat, radius * 0.72, spokes);
    rim.position.x = wx < 0 ? -(width * 0.44) : width * 0.44;
    spinGroup.add(rim);
    rimGroups.push(rim);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.1, radius * 0.45, radius * 0.34), caliperMat);
    caliper.position.set(wx < 0 ? -width * 0.18 : width * 0.18, radius * 0.32, -radius * 0.35);
    steerPivot.add(caliper);

    // Double concentric RingGeometry + soft additive hover-disc beneath wheel well when folded ±PI/2
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.62, radius * 0.96, 28),
      hoverRingMat
    );
    outerRing.rotation.y = Math.PI / 2;
    outerRing.position.x = wx < 0 ? width * 0.55 : -width * 0.55;
    outerRing.visible = false;

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.22, radius * 0.44, 20),
      hoverRingMat
    );
    innerRing.rotation.y = Math.PI / 2;
    innerRing.position.x = wx < 0 ? width * 0.58 : -width * 0.58;
    innerRing.visible = false;

    const coreDisc = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.15, 22), hoverDiscMat);
    coreDisc.rotation.y = Math.PI / 2;
    coreDisc.position.x = wx < 0 ? width * 0.56 : -width * 0.56;
    coreDisc.visible = false;

    steerPivot.add(outerRing, innerRing, coreDisc);
    hoverRings.push(outerRing, innerRing, coreDisc);

    wheelFoldGroups.push(foldPivot);
    wheelBaseY.push(wy);
    if (isFront) wheelSteerGroups.push(steerPivot);
    wheelSpinGroups.push(spinGroup);
  };

  const addThrusterBarrel = (x: number, y: number, z: number, barrelRadius = 0.175, length = 0.38) => {
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius * 0.9, barrelRadius * 1.08, length, 18),
      carbonMat
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(x, y, z);
    chassisMount.add(housing);

    const glowRim = new THREE.Mesh(new THREE.TorusGeometry(barrelRadius * 0.84, 0.02, 8, 22), accentMaterial);
    glowRim.position.set(x, y, z + length * 0.46);
    chassisMount.add(glowRim);

    const plume = new THREE.Mesh(thrusterOuterGeo, thrusterMat);
    plume.position.set(x, y, z + length * 0.42);
    plume.visible = false;
    const innerCore = new THREE.Mesh(thrusterInnerGeo, thrusterCoreMat);
    plume.add(innerCore);
    chassisMount.add(plume);
    rearThrusters.push(plume);
  };

  // ============================================================================
  // 1. KOENIGSEGG HYPERCAR (DeLorean / Wedge-Style Neon Cyber Hover Fusion)
  // ============================================================================
  const buildKoenigsegg = () => {
    // Sharp aerodynamic wedge body (brushed silver/white metallic + customizable clearcoat)
    const sideShape = new THREE.Shape();
    sideShape.moveTo(-2.46, 0.25);
    sideShape.lineTo(-2.34, 0.56);
    sideShape.quadraticCurveTo(-1.72, 0.78, -0.82, 0.89);
    sideShape.lineTo(0.85, 0.94);
    sideShape.lineTo(2.38, 0.82);
    sideShape.lineTo(2.44, 0.34);
    sideShape.lineTo(1.94, 0.22);
    sideShape.lineTo(-2.0, 0.22);
    sideShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
      depth: 1.98,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: 0.075,
      bevelThickness: 0.085,
    });
    bodyGeo.translate(0, 0, -0.99);
    bodyGeo.rotateY(Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, paintMaterial);
    bodyMesh.castShadow = !isSoftwareGl;
    bodyMesh.receiveShadow = true;
    chassisMount.add(bodyMesh);

    // Recessed door/hood panel seams
    for (const s of [-1, 1]) {
      const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.52, 0.022), seamMat);
      doorSeam.position.set(s * 1.075, 0.58, -0.52);
      const rearSeam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.48, 0.022), seamMat);
      rearSeam.position.set(s * 1.075, 0.62, 0.64);
      const beltSeam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 1.18), seamMat);
      beltSeam.position.set(s * 1.075, 0.82, 0.06);
      chassisMount.add(doorSeam, rearSeam, beltSeam);
    }

    // Wraparound fighter-jet tinted canopy (metalness 0.9, roughness 0.1, cyan sheen)
    const canopyShape = new THREE.Shape();
    canopyShape.moveTo(-1.12, 0.8);
    canopyShape.quadraticCurveTo(-0.36, 1.32, 0.24, 1.34);
    canopyShape.quadraticCurveTo(1.12, 1.28, 1.72, 0.9);
    canopyShape.lineTo(1.42, 0.84);
    canopyShape.lineTo(-0.98, 0.78);
    canopyShape.closePath();
    const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
      depth: 1.44,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.055,
      bevelThickness: 0.08,
    });
    canopyGeo.translate(0, 0, -0.72);
    canopyGeo.rotateY(Math.PI / 2);
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.renderOrder = 2;
    chassisMount.add(canopy);

    // Sharp front carbon splitter & aggressive side air intakes
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.05, 0.52), carbonMat);
    splitter.position.set(0, 0.22, -2.38);
    chassisMount.add(splitter);

    for (const side of [-1, 1]) {
      const intakeScoop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.82), carbonMat);
      intakeScoop.position.set(side * 1.02, 0.56, 0.56);
      chassisMount.add(intakeScoop);

      // Side skirt + thin glowing neon-pink underglow strip
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 2.74), carbonMat);
      skirt.position.set(side * 1.04, 0.23, 0);
      chassisMount.add(skirt);

      const underGlow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 2.58), neonPinkMat);
      underGlow.position.set(side * 1.09, 0.19, 0);
      chassisMount.add(underGlow);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.12), carbonMat);
      mirror.position.set(side * 1.08, 0.96, -0.68);
      chassisMount.add(mirror);
    }

    // Rear louvered engine deck (DeLorean/Hypercar cyber louvers)
    for (let i = 0; i < 5; i++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.025, 0.095), carbonMat);
      louver.position.set(0, 1.05 - i * 0.04, 1.44 + i * 0.17);
      louver.rotation.x = 0.22;
      chassisMount.add(louver);
    }

    // Top-mounted active swan-neck rear wing
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.055, 0.36), carbonMat);
    wingBlade.position.set(0, 1.38, 2.28);
    wingBlade.rotation.x = 0.12;
    chassisMount.add(wingBlade);
    for (const s of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.18), carbonMat);
      pylon.position.set(s * 0.46, 1.15, 2.16);
      pylon.rotation.x = 0.26;
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.48), paintMaterial);
      endplate.position.set(s * 1.08, 1.32, 2.28);
      const wingTipGlow = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, 0.42), neonPinkMat);
      wingTipGlow.position.set(s * 1.1, 1.24, 2.28);
      chassisMount.add(pylon, endplate, wingTipGlow);
    }

    // Quad-dot cyan/white LED headlights
    for (const side of [-1, 1]) {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.085, 0.18), carbonMat);
      housing.position.set(side * 0.72, 0.56, -2.36);
      housing.rotation.y = side * -0.26;
      chassisMount.add(housing);
      for (const dotOff of [-0.12, 0.12]) {
        const dot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.08), headlightMaterial);
        dot.position.set(side * 0.72 + dotOff, 0.565, -2.44);
        chassisMount.add(dot);
      }
      const fInd = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.036, 0.06), side < 0 ? leftIndMat : rightIndMat);
      fInd.position.set(side * 0.92, 0.52, -2.3);
      chassisMount.add(fInd);
    }

    // Full-width glowing neon-pink/magenta LED tail lightbar + glowing diffuser blade
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.065, 0.08), brakeLightMaterial);
    tailBar.position.set(0, 0.74, 2.48);
    chassisMount.add(tailBar);

    const diffuserBlade = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.045, 0.14), neonPinkMat);
    diffuserBlade.position.set(0, 0.24, 2.48);
    chassisMount.add(diffuserBlade);

    // Dual large center-rear thruster barrels
    addThrusterBarrel(-0.34, 0.48, 2.38, 0.18, 0.38);
    addThrusterBarrel(0.34, 0.48, 2.38, 0.18, 0.38);

    // License plates
    const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.03), tnPlateMat);
    rPlate.position.set(0, 0.56, 2.48);
    chassisMount.add(rPlate);

    // Staggered hypercar wheels + cyan hover rings
    addWheelAssembly(-1.02, 0.37, -1.42, true, 0.37, 0.29);
    addWheelAssembly(1.02, 0.37, -1.42, true, 0.37, 0.29);
    addWheelAssembly(-1.05, 0.39, 1.44, false, 0.39, 0.34);
    addWheelAssembly(1.05, 0.39, 1.44, false, 0.39, 0.34);

    cockpitCameraAnchor.position.set(-0.28, 1.12, -0.05);
    dashGroup.position.set(0, 0.85, -0.52);
    leftDoorPivot.position.set(-0.99, 0.68, -0.58);
    rightDoorPivot.position.set(0.99, 0.68, -0.58);
    currentThrusterOffsets = [
      [-0.34, 0.48, 2.58],
      [0.34, 0.48, 2.58],
    ];
    tailRibbonSpec = { halfWidth: 0.92, y: 0.74, z: 2.5, hex: '#ff1e8e' };
  };

  // ============================================================================
  // 2. FORMULA 1 (F1) OPEN-WHEEL RACE CAR
  // ============================================================================
  const buildFormula1 = () => {
    // Narrow sculpted monocoque cockpit & stepped nosecone
    const monoShape = new THREE.Shape();
    monoShape.moveTo(-2.65, 0.22);
    monoShape.lineTo(-2.35, 0.38);
    monoShape.lineTo(-1.35, 0.64);
    monoShape.lineTo(0.45, 0.68);
    monoShape.lineTo(1.75, 0.64);
    monoShape.lineTo(2.45, 0.42);
    monoShape.lineTo(2.45, 0.14);
    monoShape.lineTo(-2.45, 0.14);
    monoShape.closePath();

    const monoGeo = new THREE.ExtrudeGeometry(monoShape, {
      depth: 0.64,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.04,
      bevelThickness: 0.05,
    });
    monoGeo.translate(0, 0, -0.32);
    monoGeo.rotateY(Math.PI / 2);
    const monoMesh = new THREE.Mesh(monoGeo, paintMaterial);
    monoMesh.castShadow = !isSoftwareGl;
    monoMesh.receiveShadow = true;
    chassisMount.add(monoMesh);

    // Carbon floor plank & bargeboards
    const floorPlank = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.05, 4.1), carbonMat);
    floorPlank.position.set(0, 0.11, 0.25);
    chassisMount.add(floorPlank);

    // Multi-element front wing + sculpted endplates
    const fwMain = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.045, 0.46), carbonMat);
    fwMain.position.set(0, 0.16, -2.52);
    const fwFlap = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.04, 0.24), f1RedMat);
    fwFlap.position.set(0, 0.23, -2.42);
    fwFlap.rotation.x = 0.24;
    const fwCascade = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.035, 0.16), accentMaterial);
    fwCascade.position.set(0, 0.29, -2.32);
    fwCascade.rotation.x = 0.28;
    chassisMount.add(fwMain, fwFlap, fwCascade);

    for (const s of [-1, 1]) {
      const fwEnd = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.56), f1RedMat);
      fwEnd.position.set(s * 1.12, 0.26, -2.46);
      chassisMount.add(fwEnd);

      // Sculpted aero sidepods with dark cooling intakes
      const sidepod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 1.82), paintMaterial);
      sidepod.position.set(s * 0.58, 0.35, 0.32);
      const intakeDark = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.08), seamMat);
      intakeDark.position.set(s * 0.58, 0.38, -0.61);
      const podStripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 1.78), accentMaterial);
      podStripe.position.set(s * 0.58, 0.46, 0.32);
      chassisMount.add(sidepod, intakeDark, podStripe);
    }

    // Central airbox intake scoop + aero shark fin
    const airbox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.96), carbonMat);
    airbox.position.set(0, 0.88, 0.58);
    const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 1.24), f1RedMat);
    sharkFin.position.set(0, 0.84, 1.22);
    chassisMount.add(airbox, sharkFin);

    // Protective Halo cockpit safety bar
    const haloCenter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.54), carbonMat);
    haloCenter.position.set(0, 0.82, -0.34);
    haloCenter.rotation.x = 0.22;
    const haloHoop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 8, 18, Math.PI), carbonMat);
    haloHoop.rotation.x = Math.PI / 2;
    haloHoop.rotation.z = Math.PI;
    haloHoop.position.set(0, 0.86, 0.02);
    chassisMount.add(haloCenter, haloHoop);

    // Tall DRS rear wing (upper flap opens during boost!)
    const rwMain = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.05, 0.34), carbonMat);
    rwMain.position.set(0, 1.06, 2.38);
    rwMain.rotation.x = 0.14;
    drsWingFlap = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.04, 0.22), f1RedMat);
    drsWingFlap.position.set(0, 1.18, 2.48);
    drsWingFlap.rotation.x = 0.32;
    chassisMount.add(rwMain, drsWingFlap);
    for (const s of [-1, 1]) {
      const rwEnd = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.68, 0.56), f1RedMat);
      rwEnd.position.set(s * 0.78, 0.9, 2.38);
      chassisMount.add(rwEnd);
    }

    // Glowing central rain / ERS tail light (flashes fast during boost!)
    f1ErsMat = new THREE.MeshStandardMaterial({
      color: 0xff1122,
      emissive: 0xff1122,
      emissiveIntensity: 3.0,
      roughness: 0.1,
    });
    f1ErsLightMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.08), f1ErsMat);
    f1ErsLightMesh.position.set(0, 0.32, 2.52);
    chassisMount.add(f1ErsLightMesh);

    // Front nose LED strip (for night driving safety)
    const noseLed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.06), headlightMaterial);
    noseLed.position.set(0, 0.38, -2.58);
    chassisMount.add(noseLed);

    // Single central + twin side thruster nozzles + rear number plate
    addThrusterBarrel(-0.2, 0.44, 2.34, 0.125, 0.32);
    addThrusterBarrel(0.2, 0.44, 2.34, 0.125, 0.32);

    const f1Plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.03), tnPlateMat);
    f1Plate.position.set(0, 0.88, 2.52);
    chassisMount.add(f1Plate);

    // Exposed open wheels + double-wishbone suspension arms
    const f1Wheels: [number, number, number, boolean, number, number][] = [
      [-1.08, 0.37, -1.62, true, 0.37, 0.34],
      [1.08, 0.37, -1.62, true, 0.37, 0.34],
      [-1.12, 0.4, 1.56, false, 0.4, 0.42],
      [1.12, 0.4, 1.56, false, 0.4, 0.42],
    ];
    for (const [wx, wy, wz, isFront, rad, w] of f1Wheels) {
      addWheelAssembly(wx, wy, wz, isFront, rad, w, 6);
      // Upper & lower wishbone suspension struts connecting chassis to wheel hub
      for (const yOff of [-0.08, 0.1]) {
        const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.025, 0.045), carbonMat);
        arm1.position.set(wx * 0.64, wy + yOff, wz - 0.12);
        arm1.rotation.y = Math.sign(wx) * -0.18;
        const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.025, 0.045), carbonMat);
        arm2.position.set(wx * 0.64, wy + yOff, wz + 0.12);
        arm2.rotation.y = Math.sign(wx) * 0.18;
        chassisMount.add(arm1, arm2);
      }
    }

    cockpitCameraAnchor.position.set(0, 0.96, 0.02);
    dashGroup.position.set(0, 0.68, -0.5);
    leftDoorPivot.position.set(-0.5, 0.56, -0.4);
    rightDoorPivot.position.set(0.5, 0.56, -0.4);
    currentThrusterOffsets = [
      [-0.2, 0.44, 2.52],
      [0.2, 0.44, 2.52],
    ];
    tailRibbonSpec = { halfWidth: 0.78, y: 1.12, z: 2.46, hex: '#ff3322' };
  };

  // ============================================================================
  // 3. TESLA CYBERTRUCK & ROADSTER DUO
  // ============================================================================
  const buildTeslaCybertruck = () => {
    // Angular stainless-steel exoskeleton prism
    const cyberShape = new THREE.Shape();
    cyberShape.moveTo(-2.58, 0.34);
    cyberShape.lineTo(-2.5, 0.88);
    cyberShape.lineTo(-0.34, 1.78); // signature sharp apex
    cyberShape.lineTo(2.48, 1.12);
    cyberShape.lineTo(2.56, 0.44);
    cyberShape.lineTo(2.1, 0.3);
    cyberShape.lineTo(-2.15, 0.3);
    cyberShape.closePath();

    const cyberGeo = new THREE.ExtrudeGeometry(cyberShape, {
      depth: 2.02,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.035,
      bevelThickness: 0.04,
    });
    cyberGeo.translate(0, 0, -1.01);
    cyberGeo.rotateY(Math.PI / 2);
    const cyberMesh = new THREE.Mesh(cyberGeo, stainlessMat);
    cyberMesh.castShadow = !isSoftwareGl;
    cyberMesh.receiveShadow = true;
    chassisMount.add(cyberMesh);

    // Dark tinted angular glass windshield & roof
    const glassSlope = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.04, 1.88), glassMat);
    glassSlope.position.set(0, 1.36, -1.32);
    glassSlope.rotation.x = 0.41;
    const roofGlass = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.04, 1.48), glassMat);
    roofGlass.position.set(0, 1.59, 0.36);
    roofGlass.rotation.x = -0.24;
    const tonneauCover = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.06, 1.36), carbonMat);
    tonneauCover.position.set(0, 1.29, 1.78);
    tonneauCover.rotation.x = -0.23;
    chassisMount.add(glassSlope, roofGlass, tonneauCover);

    // Heavy black lower exoskeleton bumpers & angular wheel arch claddings
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 0.24), carbonMat);
    frontBumper.position.set(0, 0.38, -2.58);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 0.24), carbonMat);
    rearBumper.position.set(0, 0.44, 2.54);
    chassisMount.add(frontBumper, rearBumper);

    for (const s of [-1, 1]) {
      const rockSlider = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 2.48), carbonMat);
      rockSlider.position.set(s * 1.06, 0.34, 0);
      const blueUnderglow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 2.38), accentMaterial);
      blueUnderglow.position.set(s * 1.1, 0.26, 0);
      chassisMount.add(rockSlider, blueUnderglow);

      for (const wz of [-1.52, 1.52]) {
        const arch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 1.08), carbonMat);
        arch.position.set(s * 1.04, 0.78, wz);
        chassisMount.add(arch);
      }
    }

    // Razor-thin full-width white front LED lightbar
    const cyberFrontBar = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.042, 0.08), headlightMaterial);
    cyberFrontBar.position.set(0, 0.87, -2.54);
    chassisMount.add(cyberFrontBar);

    // Razor-thin full-width red rear LED lightbar
    const cyberTailBar = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.048, 0.08), brakeLightMaterial);
    cyberTailBar.position.set(0, 1.08, 2.52);
    chassisMount.add(cyberTailBar);

    // Silent Electric Neon-Blue Arc-Thrusters (flush, zero exhaust smoke)
    addThrusterBarrel(-0.56, 0.42, 2.38, 0.14, 0.26);
    addThrusterBarrel(0.56, 0.42, 2.38, 0.14, 0.26);

    const cyberPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.03), tnPlateMat);
    cyberPlate.position.set(0, 0.72, 2.56);
    chassisMount.add(cyberPlate);

    // Rugged off-road wheels
    addWheelAssembly(-1.04, 0.43, -1.52, true, 0.43, 0.34, 7);
    addWheelAssembly(1.04, 0.43, -1.52, true, 0.43, 0.34, 7);
    addWheelAssembly(-1.04, 0.43, 1.52, false, 0.43, 0.34, 7);
    addWheelAssembly(1.04, 0.43, 1.52, false, 0.43, 0.34, 7);

    cockpitCameraAnchor.position.set(-0.34, 1.38, -0.35);
    dashGroup.position.set(0, 1.02, -0.78);
    leftDoorPivot.position.set(-1.04, 0.84, -0.58);
    rightDoorPivot.position.set(1.04, 0.84, -0.58);
    currentThrusterOffsets = [
      [-0.56, 0.42, 2.54],
      [0.56, 0.42, 2.54],
    ];
    tailRibbonSpec = { halfWidth: 0.98, y: 1.08, z: 2.54, hex: '#38bdf8' };
  };

  const buildTeslaRoadster = () => {
    // Ultra-sleek DeLorean / Roadster cyber-wedge variant
    const sideShape = new THREE.Shape();
    sideShape.moveTo(-2.36, 0.26);
    sideShape.lineTo(-2.22, 0.58);
    sideShape.quadraticCurveTo(-1.38, 0.78, -0.65, 0.88);
    sideShape.lineTo(1.24, 0.93);
    sideShape.lineTo(2.28, 0.84);
    sideShape.lineTo(2.34, 0.34);
    sideShape.lineTo(1.88, 0.23);
    sideShape.lineTo(-1.92, 0.23);
    sideShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
      depth: 1.9,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: 0.075,
      bevelThickness: 0.08,
    });
    bodyGeo.translate(0, 0, -0.95);
    bodyGeo.rotateY(Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, paintMaterial);
    bodyMesh.castShadow = !isSoftwareGl;
    bodyMesh.receiveShadow = true;
    chassisMount.add(bodyMesh);

    const canopyShape = new THREE.Shape();
    canopyShape.moveTo(-0.98, 0.82);
    canopyShape.quadraticCurveTo(-0.26, 1.31, 0.32, 1.32);
    canopyShape.quadraticCurveTo(1.18, 1.24, 1.78, 0.9);
    canopyShape.lineTo(1.42, 0.84);
    canopyShape.lineTo(-0.84, 0.8);
    canopyShape.closePath();
    const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
      depth: 1.4,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.05,
      bevelThickness: 0.075,
    });
    canopyGeo.translate(0, 0, -0.7);
    canopyGeo.rotateY(Math.PI / 2);
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.renderOrder = 2;
    chassisMount.add(canopy);

    for (const s of [-1, 1]) {
      const under = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 2.48), accentMaterial);
      under.position.set(s * 1.04, 0.21, 0);
      chassisMount.add(under);
    }

    const fBar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.042, 0.08), headlightMaterial);
    fBar.position.set(0, 0.56, -2.32);
    const rBar = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.08), brakeLightMaterial);
    rBar.position.set(0, 0.76, 2.38);
    chassisMount.add(fBar, rBar);

    // SpaceX Cold-Gas Dual Thrusters behind license recess
    addThrusterBarrel(-0.42, 0.48, 2.26, 0.16, 0.34);
    addThrusterBarrel(0.42, 0.48, 2.26, 0.16, 0.34);

    const roadsterPlate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.03), tnPlateMat);
    roadsterPlate.position.set(0, 0.56, 2.39);
    chassisMount.add(roadsterPlate);

    addWheelAssembly(-0.98, 0.37, -1.36, true, 0.37, 0.28);
    addWheelAssembly(0.98, 0.37, -1.36, true, 0.37, 0.28);
    addWheelAssembly(-1.0, 0.38, 1.38, false, 0.38, 0.32);
    addWheelAssembly(1.0, 0.38, 1.38, false, 0.38, 0.32);

    cockpitCameraAnchor.position.set(-0.28, 1.12, -0.04);
    dashGroup.position.set(0, 0.85, -0.52);
    leftDoorPivot.position.set(-0.98, 0.68, -0.56);
    rightDoorPivot.position.set(0.98, 0.68, -0.56);
    currentThrusterOffsets = [
      [-0.42, 0.48, 2.44],
      [0.42, 0.48, 2.44],
    ];
    tailRibbonSpec = { halfWidth: 0.88, y: 0.76, z: 2.4, hex: '#38bdf8' };
  };

  // ============================================================================
  // 4. ROLLS-ROYCE LUXURY LIMOUSINE (Phantom / Spectre Two-Tone Style)
  // ============================================================================
  const buildRollsRoyce = () => {
    // Long commanding boxy-elegant wheelbase (two-tone: obsidian black lower + brushed silver upper hood/roof)
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.68, 5.44), rollsBlackMat);
    lowerHull.position.set(0, 0.62, 0);
    lowerHull.castShadow = !isSoftwareGl;
    lowerHull.receiveShadow = true;
    chassisMount.add(lowerHull);

    // Brushed silver upper hood deck + upper greenhouse roof
    const upperHood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.09, 1.98), rollsSilverMat);
    upperHood.position.set(0, 0.98, -1.72);
    chassisMount.add(upperHood);

    // Cabin greenhouse (dark tinted glass revealing starlight headliner inside!)
    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.56, 2.66), glassMat);
    cabinGlass.position.set(0, 1.24, 0.36);
    cabinGlass.renderOrder = 2;
    chassisMount.add(cabinGlass);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.09, 2.68), rollsSilverMat);
    roofCap.position.set(0, 1.54, 0.38);
    chassisMount.add(roofCap);

    // Starlight headliner LED pinpoints visible through tinted glass
    const starPositions: [number, number, number][] = [
      [-0.45, 1.47, -0.35],
      [0.35, 1.47, -0.2],
      [-0.15, 1.47, 0.15],
      [0.48, 1.47, 0.45],
      [-0.42, 1.47, 0.65],
      [0.1, 1.47, 0.92],
      [0.42, 1.47, 1.1],
      [-0.25, 1.47, 1.24],
    ];
    for (const [sx, sy, sz] of starPositions) {
      const star = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), starlightMat);
      star.position.set(sx, sy, sz);
      chassisMount.add(star);
    }

    // Tall vertical chrome Pantheon front grille + illuminated miniature Spirit hood ornament
    const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.14), trimChromeMat);
    grilleFrame.position.set(0, 0.64, -2.71);
    const grilleBacking = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.52, 0.12), seamMat);
    grilleBacking.position.set(0, 0.64, -2.725);
    chassisMount.add(grilleFrame, grilleBacking);
    for (let i = -4; i <= 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.5, 0.04), trimChromeMat);
      slat.position.set(i * 0.088, 0.64, -2.77);
      chassisMount.add(slat);
    }

    // Illuminated Spirit of Ecstasy hood ornament
    const ornamentPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.06, 10), trimChromeMat);
    ornamentPedestal.position.set(0, 1.04, -2.66);
    const ornamentSpirit = new THREE.Mesh(
      new THREE.ConeGeometry(0.036, 0.14, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfff8e7,
        emissive: 0xfde68a,
        emissiveIntensity: 1.5,
        metalness: 0.9,
        roughness: 0.1,
      })
    );
    ornamentSpirit.position.set(0, 1.13, -2.66);
    ornamentSpirit.rotation.x = 0.2;
    chassisMount.add(ornamentPedestal, ornamentSpirit);

    // Dual rectangular crystal LED headlights + ruby vertical rear jewel lamps
    for (const s of [-1, 1]) {
      const hBezel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.12), trimChromeMat);
      hBezel.position.set(s * 0.72, 0.74, -2.71);
      const hLed = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.08), headlightMaterial);
      hLed.position.set(s * 0.72, 0.74, -2.74);
      chassisMount.add(hBezel, hLed);

      const tLed = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.08), brakeLightMaterial);
      tLed.position.set(s * 0.82, 0.72, 2.72);
      chassisMount.add(tLed);

      // Chrome beltline + coach-style center-meeting door handles!
      const beltChrome = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 4.9), trimChromeMat);
      beltChrome.position.set(s * 1.0, 0.96, 0);
      const frontCoachHandle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.22), trimChromeMat);
      frontCoachHandle.position.set(s * 1.01, 0.84, 0.08);
      const rearCoachHandle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.22), trimChromeMat);
      rearCoachHandle.position.set(s * 1.01, 0.84, 0.38);
      const bSeam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.62, 0.022), seamMat);
      bSeam.position.set(s * 1.0, 0.66, 0.23);
      const goldUnderglow = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.024, 3.2), accentMaterial);
      goldUnderglow.position.set(s * 1.01, 0.27, 0);
      chassisMount.add(beltChrome, frontCoachHandle, rearCoachHandle, bSeam, goldUnderglow);
    }

    const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.03), tnPlateMat);
    rPlate.position.set(0, 0.66, 2.73);
    chassisMount.add(rPlate);

    // Silent golden-white luxury hover thrusters
    addThrusterBarrel(-0.56, 0.38, 2.54, 0.145, 0.3);
    addThrusterBarrel(0.56, 0.38, 2.54, 0.145, 0.3);

    // Commanding long-wheelbase plush wheels
    addWheelAssembly(-0.98, 0.39, -1.78, true, 0.39, 0.29, 10);
    addWheelAssembly(0.98, 0.39, -1.78, true, 0.39, 0.29, 10);
    addWheelAssembly(-0.98, 0.39, 1.78, false, 0.39, 0.29, 10);
    addWheelAssembly(0.98, 0.39, 1.78, false, 0.39, 0.29, 10);

    cockpitCameraAnchor.position.set(-0.34, 1.24, -0.15);
    dashGroup.position.set(0, 0.94, -0.68);
    leftDoorPivot.position.set(-0.99, 0.72, -0.62);
    rightDoorPivot.position.set(0.99, 0.72, -0.62);
    currentThrusterOffsets = [
      [-0.56, 0.38, 2.7],
      [0.56, 0.38, 2.7],
    ];
    tailRibbonSpec = { halfWidth: 0.84, y: 0.72, z: 2.74, hex: '#fde68a' };
  };

  const addGlbHoverPad = (hx: number, hy: number, hz: number, rad = 0.44) => {
    const hoverDiscGeo = new THREE.CircleGeometry(rad, 16);
    const hoverRingGeo = new THREE.RingGeometry(rad * 0.72, rad, 18);
    const hDisc = new THREE.Mesh(hoverDiscGeo, hoverDiscMat);
    hDisc.rotation.x = -Math.PI / 2;
    hDisc.position.set(hx, hy, hz);
    hDisc.visible = false;
    const hRing = new THREE.Mesh(hoverRingGeo, hoverRingMat);
    hRing.rotation.x = -Math.PI / 2;
    hRing.position.set(hx, hy + 0.01, hz);
    hRing.visible = false;
    chassisMount.add(hDisc, hRing);
    hoverRings.push(hRing, hDisc);
  };

  const mountGlbSource = (source: THREE.Group, filename: string) => {
    disposeChassis();
    const { targetLengthM } = detectGlbRole(filename);
    const isSpacecraft = filename.toLowerCase() === 'dbsbt.glb' || filename.toLowerCase().includes('space');
    const desiredLen = isSpacecraft ? Math.min(5.8, Math.max(4.9, targetLengthM)) : Math.max(4.4, targetLengthM);

    const { group, size } = normalizeGlbClone(source, {
      targetLengthM: desiredLen,
      yawOffsetRad: getGlbForwardYawOffset(filename),
      alignBottomToZero: true,
      castShadow: !isSoftwareGl,
      receiveShadow: true,
      tintHex: isSpacecraft ? undefined : new THREE.Color(currentCustom.paintHex).getHex(),
      envMapIntensity: 1.65,
    });

    // Tag shared GLB meshes so disposeChassis never disposes cached master geometries/textures
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.userData.sharedGlbAsset = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mt) => {
          if (mt) mt.userData.clonedGlbMat = !isSpacecraft;
        });
      }
    });

    if (filename.toLowerCase() === 'dbsbt.glb') {
      group.position.y = 0.24;
    }

    chassisMount.add(group);
    activeGlbGroup = group;

    const halfW = Math.max(0.65, size.x * 0.42);
    const halfL = Math.max(1.6, size.z * 0.46);
    const hoverY = filename.toLowerCase() === 'dbsbt.glb' ? 0.22 : 0.14;
    addGlbHoverPad(-halfW, hoverY, -halfL * 0.68, 0.46);
    addGlbHoverPad(halfW, hoverY, -halfL * 0.68, 0.46);
    addGlbHoverPad(-halfW, hoverY, halfL * 0.68, 0.46);
    addGlbHoverPad(halfW, hoverY, halfL * 0.68, 0.46);

    const thrustY = Math.max(0.36, size.y * 0.34);
    const thrustX = Math.min(0.75, halfW * 0.54);
    const thrustZ = halfL * 0.96;
    addThrusterBarrel(-thrustX, thrustY, thrustZ, 0.13, 0.28);
    addThrusterBarrel(thrustX, thrustY, thrustZ, 0.13, 0.28);

    // Subtle LED front & rear accents for night visibility
    for (const s of [-1, 1]) {
      const hLed = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.06), headlightMaterial);
      hLed.position.set(s * halfW * 0.62, Math.max(0.42, size.y * 0.36), -halfL * 0.98);
      chassisMount.add(hLed);
    }
    const tailBar = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 1.18, 0.06, 0.06),
      brakeLightMaterial
    );
    tailBar.position.set(0, Math.max(0.44, size.y * 0.38), halfL * 0.98);
    chassisMount.add(tailBar);

    const glbPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.03), tnPlateMat);
    glbPlate.position.set(0, Math.max(0.32, size.y * 0.26), halfL * 1.01);
    chassisMount.add(glbPlate);

    cockpitCameraAnchor.position.set(-0.22, Math.max(1.05, size.y * 0.72), -halfL * 0.12);
    dashGroup.position.set(0, Math.max(0.78, size.y * 0.52), -halfL * 0.44);
    leftDoorPivot.position.set(-halfW, Math.max(0.58, size.y * 0.45), -0.4);
    rightDoorPivot.position.set(halfW, Math.max(0.58, size.y * 0.45), -0.4);
    currentThrusterOffsets = [
      [-thrustX, thrustY, thrustZ + 0.14],
      [thrustX, thrustY, thrustZ + 0.14],
    ];
    tailRibbonSpec = {
      halfWidth: halfW * 0.9,
      y: Math.max(0.46, size.y * 0.38),
      z: halfL * 1.0,
      hex: brakeLightMaterial.color.getStyle(),
    };
  };

  // ============================================================================
  // 5. LAMBORGHINI AVENTADOR SVJ
  // ============================================================================
  const buildLamborghini = () => {
    const lamboMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      metalness: 0.78,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const razorShape = new THREE.Shape();
    razorShape.moveTo(-2.48, 0.22);
    razorShape.lineTo(-2.38, 0.48);
    razorShape.lineTo(-1.1, 0.86);
    razorShape.lineTo(0.85, 0.94);
    razorShape.lineTo(2.42, 0.84);
    razorShape.lineTo(2.46, 0.32);
    razorShape.lineTo(1.9, 0.22);
    razorShape.closePath();

    const geo = new THREE.ExtrudeGeometry(razorShape, {
      depth: 2.04,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.06,
      bevelThickness: 0.06,
    });
    geo.translate(0, 0, -1.02);
    geo.rotateY(Math.PI / 2);
    const body = new THREE.Mesh(geo, lamboMat);
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    chassisMount.add(body);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.42, 1.95), glassMat);
    canopy.position.set(0, 0.98, -0.08);
    canopy.rotation.x = 0.12;
    chassisMount.add(canopy);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.055, 0.42), carbonMat);
    wing.position.set(0, 1.24, 2.26);
    chassisMount.add(wing);
    for (const s of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.22), carbonMat);
      pylon.position.set(s * 0.42, 1.04, 2.2);
      const yHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.12), headlightMaterial);
      yHead.position.set(s * 0.74, 0.54, -2.42);
      yHead.rotation.y = s * -0.3;
      const yTail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.08), brakeLightMaterial);
      yTail.position.set(s * 0.68, 0.76, 2.48);
      chassisMount.add(pylon, yHead, yTail);
    }

    addThrusterBarrel(-0.22, 0.52, 2.38, 0.16, 0.34);
    addThrusterBarrel(0.22, 0.52, 2.38, 0.16, 0.34);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.03), tnPlateMat);
    plate.position.set(0, 0.52, 2.49);
    chassisMount.add(plate);

    addWheelAssembly(-1.04, 0.37, -1.44, true, 0.37, 0.3);
    addWheelAssembly(1.04, 0.37, -1.44, true, 0.37, 0.3);
    addWheelAssembly(-1.08, 0.39, 1.44, false, 0.39, 0.35);
    addWheelAssembly(1.08, 0.39, 1.44, false, 0.39, 0.35);

    cockpitCameraAnchor.position.set(-0.28, 1.08, -0.05);
    dashGroup.position.set(0, 0.84, -0.52);
    currentThrusterOffsets = [
      [-0.22, 0.52, 2.55],
      [0.22, 0.52, 2.55],
    ];
    tailRibbonSpec = { halfWidth: 0.94, y: 0.76, z: 2.5, hex: '#f59e0b' };
  };

  // ============================================================================
  // 6. SUPERBIKES (Royal Enfield, Yamaha R15/MT15, Kawasaki Ninja H2R, Ducati V4)
  // ============================================================================
  const buildSuperbike = (variantId: string) => {
    currentIsTwoWheeler = true;
    const isClassic = variantId === 'royal_enfield_gt';
    const bikeColorHex =
      variantId === 'royal_enfield_gt'
        ? 0xd97706
        : variantId === 'yamaha_r15_mt'
        ? 0x1d4ed8
        : variantId === 'kawasaki_ninja_h2'
        ? 0x16a34a
        : 0xdc2626;
    const bikePaint = new THREE.MeshPhysicalMaterial({
      color: bikeColorHex,
      metalness: 0.74,
      roughness: 0.2,
      clearcoat: 1.0,
    });

    // Twin-wheel motorcycle chassis (front & rear inline wheels)
    const wheelRad = 0.36;
    const wheelPositions: [number, boolean][] = [
      [-0.86, true],
      [0.86, false],
    ];
    for (const [wz, isFront] of wheelPositions) {
      const fold = new THREE.Group();
      fold.position.set(0, wheelRad, wz);
      chassisMount.add(fold);
      const steer = new THREE.Group();
      fold.add(steer);
      const spin = new THREE.Group();
      steer.add(spin);

      const tGeo = new THREE.CylinderGeometry(wheelRad, wheelRad, 0.16, 22);
      tGeo.rotateZ(Math.PI / 2);
      const tire = new THREE.Mesh(tGeo, tireMat);
      tire.castShadow = !isSoftwareGl;
      spin.add(tire);

      const rim = buildRimSpokes('blade', rimMat, interiorMat, wheelRad * 0.72, 6);
      rim.position.x = 0.08;
      const rim2 = buildRimSpokes('blade', rimMat, interiorMat, wheelRad * 0.72, 6);
      rim2.position.x = -0.08;
      spin.add(rim, rim2);

      const hRing = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.42, 22), hoverRingMat);
      hRing.rotation.y = Math.PI / 2;
      hRing.visible = false;
      steer.add(hRing);
      hoverRings.push(hRing);

      wheelFoldGroups.push(fold);
      wheelBaseY.push(wheelRad);
      if (isFront) wheelSteerGroups.push(steer);
      wheelSpinGroups.push(spin);
    }

    // Engine crankcase & trellis frame
    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.4, 0.64), carbonMat);
    engineBlock.position.set(0, 0.5, 0.02);
    chassisMount.add(engineBlock);

    // Sculpted fuel tank & sport fairing
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.68), bikePaint);
    tank.position.set(0, 0.84, -0.18);
    tank.rotation.x = 0.14;
    chassisMount.add(tank);

    if (!isClassic) {
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.62), bikePaint);
      cowl.position.set(0, 0.84, -0.66);
      cowl.rotation.x = 0.36;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.34), glassMat);
      visor.position.set(0, 1.06, -0.58);
      visor.rotation.x = 0.58;
      chassisMount.add(cowl, visor);
    } else {
      const cafeBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 16), trimChromeMat);
      cafeBezel.rotation.x = Math.PI / 2;
      cafeBezel.position.set(0, 0.92, -0.78);
      chassisMount.add(cafeBezel);
    }

    // Seat & raised tail section
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.78), interiorMat);
    seat.position.set(0, 0.79, 0.38);
    seat.rotation.x = -0.08;
    const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.48), bikePaint);
    tailCowl.position.set(0, 0.86, 0.82);
    tailCowl.rotation.x = -0.16;
    chassisMount.add(seat, tailCowl);

    // Front forks & clip-on handlebars
    for (const s of [-1, 1]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.76, 8), trimChromeMat);
      fork.position.set(s * 0.11, 0.7, -0.74);
      fork.rotation.x = -0.34;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), carbonMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(s * 0.22, 1.02, -0.56);
      chassisMount.add(fork, bar);
    }

    // Twin chrome/titanium exhaust pipes + rear LED & plate
    addThrusterBarrel(-0.22, 0.42, 0.84, 0.075, 0.36);
    addThrusterBarrel(0.22, 0.42, 0.84, 0.075, 0.36);

    const headLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.06), headlightMaterial);
    headLed.position.set(0, 0.88, -0.92);
    const tailLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), brakeLightMaterial);
    tailLed.position.set(0, 0.9, 1.06);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.02), tnPlateMat);
    plate.position.set(0, 0.68, 1.06);
    chassisMount.add(headLed, tailLed, plate);

    cockpitCameraAnchor.position.set(0, 1.24, -0.15);
    dashGroup.position.set(0, 0.96, -0.54);
    currentThrusterOffsets = [
      [-0.22, 0.42, 1.05],
      [0.22, 0.42, 1.05],
    ];
    tailRibbonSpec = { halfWidth: 0.22, y: 0.9, z: 1.08, hex: brakeLightMaterial.color.getStyle() };
  };

  // ============================================================================
  // 7. AVIATION HANGAR FLEET (Cessna 172, Learjet 75, Tejas Fighter Hover Jet)
  // ============================================================================
  const buildAircraft = (variantId: string) => {
    currentIsAircraft = true;
    const isCessna = variantId === 'cessna_172';
    const isFighter = variantId === 'fighter_hover_jet';
    const airPaint = new THREE.MeshPhysicalMaterial({
      color: isFighter ? 0x475569 : isCessna ? 0xf8fafc : 0xe2e8f0,
      metalness: isFighter ? 0.65 : 0.45,
      roughness: 0.22,
      clearcoat: 0.9,
    });
    const wingStripeMat = new THREE.MeshStandardMaterial({
      color: isFighter ? 0xff1e8e : isCessna ? 0x0284c7 : 0xf59e0b,
      emissive: isFighter ? 0xff1e8e : 0x000000,
      emissiveIntensity: isFighter ? 1.4 : 0,
    });

    // Fuselage
    const fuseLen = isCessna ? 5.2 : isFighter ? 6.6 : 7.0;
    const fuseRad = isCessna ? 0.56 : isFighter ? 0.48 : 0.62;
    const fuseGeo = new THREE.CylinderGeometry(fuseRad * 0.72, fuseRad, fuseLen, 18);
    fuseGeo.rotateX(Math.PI / 2);
    const fuselage = new THREE.Mesh(fuseGeo, airPaint);
    fuselage.position.set(0, 1.05, 0);
    fuselage.castShadow = !isSoftwareGl;
    chassisMount.add(fuselage);

    // Nose cone & cockpit canopy
    const nose = new THREE.Mesh(new THREE.ConeGeometry(fuseRad * 0.72, 1.35, 16), airPaint);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 1.05, -fuseLen * 0.5 - 0.64);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(fuseRad * 0.84, 16, 12), glassMat);
    canopy.scale.set(0.9, 0.75, 2.2);
    canopy.position.set(0, 1.38, -fuseLen * 0.24);
    chassisMount.add(nose, canopy);

    // Main Wings
    const span = isCessna ? 7.6 : isFighter ? 6.4 : 8.2;
    const wingY = isCessna ? 1.54 : 1.02;
    const wingZ = isCessna ? -0.35 : 0.35;
    const wingGeo = isFighter
      ? new THREE.BoxGeometry(span, 0.08, 2.2)
      : new THREE.BoxGeometry(span, 0.09, 1.25);
    const wings = new THREE.Mesh(wingGeo, airPaint);
    wings.position.set(0, wingY, wingZ);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(span * 0.96, 0.095, 0.22), wingStripeMat);
    trim.position.set(0, wingY + 0.01, wingZ + 0.32);
    chassisMount.add(wings, trim);

    // Horizontal & Vertical tail stabilizers
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.75), airPaint);
    hStab.position.set(0, 1.15, fuseLen * 0.45);
    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.92), wingStripeMat);
    vStab.position.set(0, 1.65, fuseLen * 0.44);
    vStab.rotation.x = -0.25;
    chassisMount.add(hStab, vStab);

    // Navigation Wingtip Lights + Landing Gear
    for (const s of [-1, 1]) {
      const navLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 8),
        new THREE.MeshBasicMaterial({ color: s < 0 ? 0xef4444 : 0x22c55e })
      );
      navLight.position.set(s * (span * 0.49), wingY, wingZ);
      chassisMount.add(navLight);

      if (!isCessna) {
        const enginePod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.6, 14), carbonMat);
        enginePod.rotation.x = Math.PI / 2;
        enginePod.position.set(s * 0.78, 1.1, fuseLen * 0.32);
        chassisMount.add(enginePod);
      }
    }

    if (isCessna) {
      propellerGroup = new THREE.Group();
      propellerGroup.position.set(0, 1.05, -fuseLen * 0.5 - 1.32);
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.11, 0.04), carbonMat);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.75, 0.04), carbonMat);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 12), trimChromeMat);
      spinner.rotation.x = -Math.PI / 2;
      propellerGroup.add(blade1, blade2, spinner);
      chassisMount.add(propellerGroup);
    }

    // Tricycle landing gear + rear thrusters + rear registration plate
    addWheelAssembly(0, 0.3, -fuseLen * 0.36, true, 0.26, 0.16, 5);
    addWheelAssembly(-0.85, 0.3, 0.28, false, 0.28, 0.18, 5);
    addWheelAssembly(0.85, 0.3, 0.28, false, 0.28, 0.18, 5);

    addThrusterBarrel(-0.34, 1.0, fuseLen * 0.48, 0.2, 0.42);
    addThrusterBarrel(0.34, 1.0, fuseLen * 0.48, 0.2, 0.42);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.03), tnPlateMat);
    plate.position.set(0, 1.24, fuseLen * 0.48 + 0.18);
    chassisMount.add(plate);

    cockpitCameraAnchor.position.set(0, 1.56, -fuseLen * 0.24);
    dashGroup.position.set(0, 1.24, -fuseLen * 0.38);
    currentThrusterOffsets = [
      [-0.34, 1.0, fuseLen * 0.48 + 0.22],
      [0.34, 1.0, fuseLen * 0.48 + 0.22],
    ];
    tailRibbonSpec = { halfWidth: span * 0.46, y: wingY, z: wingZ + 0.4, hex: '#38bdf8' };
  };

  const setVehicleModel = (
    vehicleId: string,
    teslaVariant: TeslaVariant = activeTeslaVariant,
    hoverColorHex?: string,
    flameHex?: string,
    glbFilename?: string,
    glbRepo?: GlbRepoId
  ) => {
    const seq = ++activeBuildSeq;
    activeVehicleId = vehicleId;
    activeTeslaVariant = teslaVariant;
    activeGlbFilename = glbFilename;
    activeGlbRepo = glbRepo;
    disposeChassis();

    if (hoverColorHex) {
      hoverRingMat.color.set(hoverColorHex);
      hoverDiscMat.color.set(hoverColorHex);
    }
    if (flameHex) {
      thrusterMat.color.set(flameHex);
      brakeLightMaterial.color.set(flameHex);
      brakeLightMaterial.emissive.set(flameHex);
    }

    if (glbFilename) {
      // Immediate sleek placeholder while GLB fetches asynchronously
      buildKoenigsegg();
      void loadGlbModel(glbFilename, glbRepo).then((scene) => {
        if (!scene || seq !== activeBuildSeq) return;
        mountGlbSource(scene, glbFilename);
      });
      return;
    }

    const id = vehicleId as VehicleArchetypeId | string;
    if (id === 'f1_racer') {
      buildFormula1();
    } else if (id === 'tesla_cyber') {
      if (teslaVariant === 'roadster') buildTeslaRoadster();
      else buildTeslaCybertruck();
    } else if (id === 'rolls_royce_phantom') {
      buildRollsRoyce();
    } else if (id === 'lambo_aventador_svj') {
      buildLamborghini();
    } else if (
      id === 'royal_enfield_gt' ||
      id === 'yamaha_r15_mt' ||
      id === 'kawasaki_ninja_h2' ||
      id === 'ducati_panigale_v4'
    ) {
      buildSuperbike(id);
    } else if (id === 'cessna_172' || id === 'learjet_75' || id === 'fighter_hover_jet') {
      buildAircraft(id);
    } else {
      buildKoenigsegg();
    }
  };

  let currentFinish: VehicleCustomization['finish'] = initialCustom.finish;

  const applyCustomization = (custom: VehicleCustomization) => {
    currentCustom = { ...custom };
    currentFinish = custom.finish;
    paintMaterial.color.set(custom.paintHex);
    if (currentFinish === 'gloss') {
      paintMaterial.metalness = 0.72;
      paintMaterial.roughness = 0.24;
      paintMaterial.clearcoat = 1.0;
      paintMaterial.clearcoatRoughness = 0.06;
    } else if (currentFinish === 'satin') {
      paintMaterial.metalness = 0.64;
      paintMaterial.roughness = 0.38;
      paintMaterial.clearcoat = 0.35;
      paintMaterial.clearcoatRoughness = 0.28;
    } else {
      paintMaterial.metalness = 0.24;
      paintMaterial.roughness = 0.72;
      paintMaterial.clearcoat = 0.0;
      paintMaterial.clearcoatRoughness = 0.6;
    }
    paintMaterial.needsUpdate = true;

    accentMaterial.color.set(custom.accentHex);
    accentMaterial.emissive.set(custom.accentHex);

    rimGroups.forEach((oldRim, idx) => {
      const parent = oldRim.parent;
      if (!parent) return;
      const xPos = oldRim.position.x;
      parent.remove(oldRim);
      oldRim.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          (o as THREE.Mesh).geometry.dispose();
        }
      });
      const nextRim = buildRimSpokes(custom.rimStyle, rimMat, interiorMat);
      nextRim.position.x = xPos;
      parent.add(nextRim);
      rimGroups[idx] = nextRim;
    });

    if (activeGlbGroup && activeGlbFilename && activeGlbFilename.toLowerCase() !== 'dbsbt.glb') {
      const fn = activeGlbFilename;
      const repo = activeGlbRepo;
      const seq = activeBuildSeq;
      void loadGlbModel(fn, repo).then((scene) => {
        if (!scene || seq !== activeBuildSeq) return;
        mountGlbSource(scene, fn);
      });
    }
  };

  // Build initial active vehicle immediately
  setVehicleModel(initialVehicleId, initialTeslaVariant, '#00f2ff', '#ff1e8e');

  let wheelSpinAccum = 0;
  let lastDashUpdate = 0;

  const updateDashCanvas = (
    speedKmh: number,
    altitudeM: number,
    fuelL: number,
    fuelCapL: number,
    mode: VehicleMode
  ) => {
    const pct = Math.max(0, Math.min(100, (fuelL / Math.max(1, fuelCapL)) * 100));
    const ctx = dashCtx;
    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, 512, 160);

    ctx.fillStyle = accentMaterial.emissive.getStyle();
    ctx.fillRect(0, 0, 512, 6);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px Oxanium, sans-serif';
    ctx.fillText(mode.toUpperCase(), 26, 40);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 68px Oxanium, sans-serif';
    ctx.fillText(`${Math.round(speedKmh)}`, 24, 114);
    ctx.fillStyle = '#64748b';
    ctx.font = '500 20px Oxanium, sans-serif';
    ctx.fillText('KM/H', 162, 112);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 40px Oxanium, sans-serif';
    ctx.fillText(`${Math.round(altitudeM)}m`, 288, 72);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 15px Oxanium, sans-serif';
    ctx.fillText('HEIGHT', 290, 94);

    ctx.fillStyle = pct < 20 ? '#ef4444' : '#f59e0b';
    ctx.font = '700 24px Oxanium, sans-serif';
    ctx.fillText(`${Math.round(fuelL)}L`, 414, 72);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 14px Oxanium, sans-serif';
    ctx.fillText(`${Math.round(pct)}%`, 416, 94);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(26, 130, 460, 14);
    ctx.fillStyle = pct < 20 ? '#ef4444' : '#f59e0b';
    ctx.fillRect(26, 130, (460 * pct) / 100, 14);
    dashTexture.needsUpdate = true;
  };

  const updateVisuals: PlayerVehicleRig['updateVisuals'] = ({
    dt,
    time,
    flightMorph,
    speedMs,
    steer,
    throttle,
    brake,
    boost,
    integrity,
    fuelL,
    fuelCapacityL = FUEL_CAPACITY_L,
    altitudeM,
    mode,
    nightFactor,
    groundClearance,
    pitchLean,
    rollLean,
    leftIndicator,
    rightIndicator,
    zeroBounce = false,
  }) => {
    const m = THREE.MathUtils.clamp(flightMorph, 0, 1);

    // Smooth pitch/roll flight banking + gentle hover sine-wave bobbing (dignified smooth for Rolls-Royce)
    bodyGroup.rotation.x = pitchLean;
    bodyGroup.rotation.z = rollLean;
    const bobAmp = zeroBounce ? 0.022 : 0.068;
    const bobFreq = zeroBounce ? 1.8 : 2.95;
    bodyGroup.position.y = m > 0.05 ? Math.sin(time * bobFreq) * bobAmp * m : 0;

    wheelSpinAccum += speedMs * dt * 2.65 * (1 - m * 0.85);
    wheelSpinGroups.forEach((sg) => {
      sg.rotation.x = -wheelSpinAccum;
    });
    if (propellerGroup) {
      propellerGroup.rotation.z += dt * (12 + Math.abs(speedMs) * 1.4 + (boost ? 18 : 0));
    }

    wheelSteerGroups.forEach((wg) => {
      wg.rotation.y = steer * 0.44 * (1 - m);
    });
    yoke.rotation.z = steer * 0.72;

    // Wheels tuck flat horizontally (±PI/2) when Hover/Fly is active (bikes stay upright/tuck minimally; aircraft retract slightly)
    wheelFoldGroups.forEach((fg, idx) => {
      if (currentIsTwoWheeler) {
        fg.rotation.z = 0;
        const baseY = wheelBaseY[idx] ?? 0.36;
        fg.position.y = baseY - m * 0.04;
      } else if (currentIsAircraft) {
        const baseY = wheelBaseY[idx] ?? 0.3;
        fg.position.y = baseY + m * 0.28;
        fg.scale.setScalar(1 - m * 0.65);
      } else {
        fg.scale.setScalar(1);
        const isLeft = idx % 2 === 0;
        const targetZ = isLeft ? -m * (Math.PI / 2) : m * (Math.PI / 2);
        fg.rotation.z = targetZ;
        const baseY = wheelBaseY[idx] ?? 0.38;
        fg.position.y = baseY - m * 0.05;
      }
    });

    // Wings only visibly deploy on hypercar / roadster / stealth modes (tucked cleanly for F1/Rolls/Cybertruck)
    const allowSideWings =
      activeVehicleId === 'koenigsegg_jesko' ||
      (activeVehicleId === 'tesla_cyber' && activeTeslaVariant === 'roadster');
    const wingExt = allowSideWings ? THREE.MathUtils.smoothstep(m, 0.12, 0.92) : 0;
    wingRight.visible = allowSideWings && wingExt > 0.02;
    wingLeft.visible = allowSideWings && wingExt > 0.02;
    canardRight.visible = allowSideWings && wingExt > 0.02;
    canardLeft.visible = allowSideWings && wingExt > 0.02;
    if (allowSideWings) {
      wingRight.scale.set(0.08 + wingExt * 0.92, 1, 0.35 + wingExt * 0.65);
      wingRight.position.x = 0.45 + wingExt * 0.32;
      wingLeft.scale.set(0.08 + wingExt * 0.92, 1, 0.35 + wingExt * 0.65);
      wingLeft.position.x = -0.45 - wingExt * 0.32;

      canardRight.scale.set(0.05 + wingExt * 0.95, 1, 1);
      canardRight.position.x = 0.65 + wingExt * 0.25;
      canardLeft.scale.set(0.05 + wingExt * 0.95, 1, 1);
      canardLeft.position.x = -0.65 - wingExt * 0.25;
    }

    // F1 DRS active rear wing flap opens during boost!
    if (drsWingFlap) {
      const targetDrs = boost ? 0.04 : 0.34;
      drsWingFlap.rotation.x = THREE.MathUtils.damp(drsWingFlap.rotation.x, targetDrs, 14, dt);
    }
    // F1 central rain/ERS tail light flashes rapidly during boost!
    if (f1ErsMat) {
      f1ErsMat.emissiveIntensity = boost
        ? Math.sin(time * 32) > 0
          ? 4.4
          : 0.4
        : brake > 0.1
        ? 3.8
        : 1.5;
    }

    // Pulsing additive hover-ring discs under every wheel well when Hover/Fly is active
    const showHover = m > 0.18;
    const ringPulse = 0.94 + Math.sin(time * 16) * 0.08 + (boost ? 0.12 : 0);
    hoverRings.forEach((r, idx) => {
      r.visible = showHover;
      if (showHover) {
        r.scale.setScalar(ringPulse + (idx % 3 === 1 ? 0.06 : 0));
      }
    });
    hoverRingMat.opacity = showHover ? 0.72 + Math.sin(time * 18) * 0.18 : 0;
    hoverDiscMat.opacity = showHover ? 0.42 + (boost ? 0.2 : 0) : 0;

    // Pulsing core flame glow cones inside rear thruster barrels (scales with speed & turns bright white-cyan at max boost)
    const speedNorm = Math.min(1.4, Math.abs(speedMs) / 48);
    const thrustPower = Math.max(0.16, throttle * 0.85 + speedNorm * 0.55 + (boost ? 0.9 : 0));
    const flicker = 0.88 + Math.sin(time * 54) * 0.12;
    const isMaxBoost = boost && throttle > 0.1;
    thrusterCoreMat.color.setHex(isMaxBoost ? 0xf0fcff : 0xb8f3ff);
    thrusterCoreMat.opacity = isMaxBoost ? 1.0 : 0.82;
    rearThrusters.forEach((plume) => {
      const activeThrust =
        isMaxBoost ||
        (m > 0.22 && (throttle > 0.04 || mode === 'flight' || mode === 'hover')) ||
        (throttle > 0.35 && speedMs > 8);
      plume.visible = activeThrust;
      if (activeThrust) {
        const radial = (0.62 + (isMaxBoost ? 0.58 : 0) + m * 0.18) * (0.94 + Math.sin(time * 42) * 0.06);
        plume.scale.set(
          radial,
          radial,
          (0.32 + thrustPower * 1.15) * (0.68 + m * 0.45) * flicker
        );
      }
    });

    accentMaterial.emissiveIntensity = 1.2 + m * 1.25 + (boost ? 1.3 : 0) + nightFactor * 0.45;
    neonPinkMat.emissiveIntensity = 2.2 + (boost ? 1.1 : 0) + nightFactor * 0.5;

    const damagedFlicker =
      integrity < 38 ? (Math.sin(time * 32) > -0.3 ? 1 : 0.22) : 1;
    const headIntensity = (1.9 + nightFactor * 1.7) * damagedFlicker;
    headlightMaterial.emissiveIntensity = headIntensity;
    if (headlightBeamLeft && headlightBeamRight) {
      const beamPow = nightFactor > 0.2 ? nightFactor * 48 * damagedFlicker : 0;
      headlightBeamLeft.intensity = beamPow;
      headlightBeamRight.intensity = beamPow;
    }

    brakeLightMaterial.emissiveIntensity = brake > 0.1 ? 3.8 : 2.1 + (boost ? 0.8 : 0) + nightFactor * 0.5;
    headHaloMat.opacity = Math.max(0, nightFactor * 0.34 * damagedFlicker) * (groundClearance < 5 ? 1 : 0.25);
    headConeMat.opacity = Math.max(0.015, (0.04 + nightFactor * 0.15) * damagedFlicker);
    tailHaloMat.opacity = Math.max(0, (brake > 0.1 ? 0.42 : 0.18) * Math.max(0.3, nightFactor)) * (groundClearance < 4 ? 1 : 0.12);

    const indBlink = Math.sin(time * 10) > 0;
    leftIndMat.color.setHex(leftIndicator && indBlink ? 0xffae00 : 0x3b2606);
    rightIndMat.color.setHex(rightIndicator && indBlink ? 0xffae00 : 0x3b2606);

    const shadowMat = contactShadow.material as THREE.MeshBasicMaterial;
    const h = Math.max(0, groundClearance);
    contactShadow.position.y = -h + 0.06;
    const scale = 1 + Math.min(2.2, h * 0.06);
    contactShadow.scale.set(scale, scale, 1);
    shadowMat.opacity = Math.max(0, 0.65 - h * 0.024);

    if (time - lastDashUpdate > 0.1) {
      lastDashUpdate = time;
      updateDashCanvas(Math.abs(speedMs) * 3.6, altitudeM, fuelL, fuelCapacityL, mode);
    }
  };

  const attachGlbShell = (_source: THREE.Group) => {
    // All 4 playable vehicles use 100% crisp procedural geometry (zero external .glb shell overrides)
  };

  updateDashCanvas(0, 0, FUEL_CAPACITY_L, FUEL_CAPACITY_L, 'drive');

  return {
    root,
    bodyGroup,
    cockpitCameraAnchor,
    contactShadow,
    paintMaterial,
    accentMaterial,
    brakeLightMaterial,
    headlightMaterial,
    headlightBeamLeft,
    headlightBeamRight,
    wheelFoldGroups,
    wheelSteerGroups,
    wheelSpinGroups,
    rimGroups,
    wingLeft,
    wingRight,
    canardLeft,
    canardRight,
    hoverRings,
    rearThrusters,
    yoke,
    dashCanvas,
    dashCtx,
    dashTexture,
    setVehicleModel,
    getThrusterOffsets: () => currentThrusterOffsets,
    getTailRibbonSpec: () => tailRibbonSpec,
    updateVisuals,
    applyCustomization,
    attachGlbShell,
    setDoorAngle,
    setNumberPlate,
    dispose: () => {
      activeBuildSeq++;
      disposeChassis();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (!m.userData?.sharedGlbAsset) {
            m.geometry.dispose();
          }
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => {
              if (!m.userData?.sharedGlbAsset || mat.userData?.clonedGlbMat) mat.dispose();
            });
          } else {
            if (!m.userData?.sharedGlbAsset || m.material.userData?.clonedGlbMat) m.material.dispose();
          }
        }
      });
      sharedMats.forEach((m) => m.dispose());
      headHaloMat.dispose();
      headConeMat.dispose();
      tailHaloMat.dispose();
      tnPlateTex.dispose();
      dashTexture.dispose();
    },
  };
}

export function createTrafficCar(
  colorHex: number,
  bodyType: 'hatchback' | 'sedan' | 'suv' | 'van',
  contactShadowMap?: THREE.Texture
): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1320,
    metalness: 0.22,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.9,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.92,
    roughness: 0.2,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.86,
  });
  const wheelWellMat = new THREE.MeshStandardMaterial({
    color: 0x0a0c10,
    roughness: 0.92,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xbfc7d2,
    metalness: 0.85,
    roughness: 0.25,
  });
  const plateMat = new THREE.MeshBasicMaterial({ color: bodyType === 'van' ? 0xfacc15 : 0xf1f5f9 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff5de });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef233c });
  const headConeMat = new THREE.MeshBasicMaterial({
    color: 0xfff0c8,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const length =
    bodyType === 'van' ? 4.9 : bodyType === 'suv' ? 4.75 : bodyType === 'hatchback' ? 3.85 : 4.35;
  const width = bodyType === 'van' ? 1.98 : bodyType === 'suv' ? 1.96 : 1.84;
  const lowerH =
    bodyType === 'sedan' ? 0.52 : bodyType === 'hatchback' ? 0.54 : bodyType === 'suv' ? 0.72 : 0.66;
  const upperH =
    bodyType === 'van' ? 0.92 : bodyType === 'suv' ? 0.68 : bodyType === 'hatchback' ? 0.52 : 0.48;
  const upperLen =
    bodyType === 'van' ? 4.0 : bodyType === 'suv' ? 3.05 : bodyType === 'hatchback' ? 2.3 : 2.15;
  const cabinZ = bodyType === 'van' ? 0.15 : bodyType === 'hatchback' ? 0.32 : bodyType === 'suv' ? 0.22 : 0.16;

  const halfL = length / 2;
  const hoodZ = bodyType === 'van' ? -halfL + 0.52 : -halfL + 1.15;
  const trunkZ = bodyType === 'sedan' ? halfL - 0.85 : halfL - 0.26;
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-halfL + 0.06, 0.32);
  bodyShape.lineTo(halfL - 0.06, 0.32);
  bodyShape.lineTo(halfL, 0.48);
  bodyShape.lineTo(halfL - 0.06, 0.34 + lowerH);
  bodyShape.lineTo(trunkZ, 0.34 + lowerH);
  bodyShape.lineTo(-halfL + 0.12, 0.34 + lowerH - (bodyType === 'van' ? 0.02 : 0.12));
  bodyShape.lineTo(-halfL, 0.48);
  bodyShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: width - 0.12,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  lowerGeo.rotateY(-Math.PI / 2);
  lowerGeo.translate((width - 0.12) / 2, 0, 0);
  const lower = new THREE.Mesh(lowerGeo, bodyMat);
  g.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, upperH, upperLen), glassMat);
  cabin.position.set(0, 0.34 + lowerH + upperH / 2 - 0.06, cabinZ);
  g.add(cabin);

  const windSlope = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.82, upperH * 0.85, 0.16),
    glassMat
  );
  windSlope.position.set(0, 0.34 + lowerH + upperH * 0.38, Math.max(-halfL + 0.65, hoodZ - 0.06));
  windSlope.rotation.x = -0.45;
  g.add(windSlope);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.82, 0.08, upperLen * 0.92),
    bodyMat
  );
  roof.position.set(0, 0.34 + lowerH + upperH - 0.06, cabinZ);
  g.add(roof);

  if (bodyType === 'suv') {
    for (const sx of [-width * 0.34, width * 0.34]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, upperLen * 0.76), chromeMat);
      rail.position.set(sx, 0.34 + lowerH + upperH + 0.02, cabinZ);
      g.add(rail);
    }
  }

  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.44, 0.16, 0.08), chromeMat);
  grille.position.set(0, 0.54, -length / 2 - 0.02);
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.04), plateMat);
  fPlate.position.set(0, 0.4, -length / 2 - 0.02);
  const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.04), plateMat);
  rPlate.position.set(0, 0.48, length / 2 + 0.02);
  g.add(grille, fPlate, rPlate);

  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.12), bodyMat);
    mirror.position.set(sx * (width * 0.53), 0.34 + lowerH + 0.08, -length * 0.14);
    g.add(mirror);
  }

  const coneGeo = new THREE.ConeGeometry(0.68, 4.2, 10, 1, true);
  coneGeo.translate(0, -2.1, 0);
  coneGeo.rotateX(Math.PI / 2);
  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.07), headMat);
  headL.position.set(-width * 0.32, 0.58, -length / 2 - 0.02);
  const headR = headL.clone();
  headR.position.x = width * 0.32;
  const coneL = new THREE.Mesh(coneGeo, headConeMat);
  coneL.position.set(-width * 0.32, 0.56, -length / 2 - 0.04);
  const coneR = new THREE.Mesh(coneGeo, headConeMat);
  coneR.position.set(width * 0.32, 0.56, -length / 2 - 0.04);
  g.add(headL, headR, coneL, coneR);

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.12, 0.07), tailMat);
  tailBar.position.set(0, 0.64, length / 2 + 0.02);
  g.add(tailBar);

  const archGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.3, 12, 1, false, 0, Math.PI);
  archGeo.rotateZ(Math.PI / 2);
  archGeo.rotateX(Math.PI / 2);
  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 10);
  rGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-width * 0.47, -length * 0.31],
    [width * 0.47, -length * 0.31],
    [-width * 0.47, length * 0.31],
    [width * 0.47, length * 0.31],
  ]) {
    const well = new THREE.Mesh(archGeo, wheelWellMat);
    well.position.set(wx * 0.94, 0.34, wz);
    const w = new THREE.Mesh(wGeo, wheelMat);
    w.position.set(wx, 0.32, wz);
    const r = new THREE.Mesh(rGeo, rimMat);
    r.position.set(wx, 0.32, wz);
    g.add(well, w, r);
  }

  const cShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.38, length * 1.24),
    new THREE.MeshBasicMaterial({
      color: contactShadowMap ? 0xffffff : 0x05070b,
      map: contactShadowMap,
      transparent: true,
      opacity: contactShadowMap ? 0.56 : 0.32,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  cShadow.rotation.x = -Math.PI / 2;
  cShadow.position.y = 0.04;
  g.add(cShadow);

  return g;
}
