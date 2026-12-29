import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { FUEL_CAPACITY_L, VehicleCustomization, VehicleMode } from './types';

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
    altitudeM: number;
    mode: VehicleMode;
    nightFactor: number;
    groundClearance: number;
    pitchLean: number;
    rollLean: number;
    leftIndicator: boolean;
    rightIndicator: boolean;
  }) => void;
  applyCustomization: (custom: VehicleCustomization) => void;
  attachGlbShell: (source: THREE.Group) => void;
  setDoorAngle: (side: 'left' | 'right', rad: number) => void;
  dispose: () => void;
}

function buildRimSpokes(
  style: VehicleCustomization['rimStyle'],
  rimMat: THREE.Material,
  darkMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const radius = 0.258;

  const lip = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.019, 8, 28), rimMat);
  lip.rotation.y = Math.PI / 2;
  g.add(lip);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.095, 16), darkMat);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);

  const count = style === 'turbine' ? 10 : style === 'blade' ? 5 : 7;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const w = style === 'aero' ? 0.072 : style === 'blade' ? 0.044 : 0.026;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, radius * 1.85, w), rimMat);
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
  isSoftwareGl: boolean
): PlayerVehicleRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialCustom.paintHex),
    metalness: 0.82,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.85,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.carbonMap,
    metalness: 0.35,
    roughness: 0.4,
  });

  const trimChromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.94,
    roughness: 0.18,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x091522,
    metalness: 0.18,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    envMapIntensity: 2.0,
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

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialCustom.accentHex),
    emissive: new THREE.Color(initialCustom.accentHex),
    emissiveIntensity: 1.5,
    metalness: 0.2,
    roughness: 0.2,
  });

  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    emissive: 0xdceeff,
    emissiveIntensity: 2.2,
    roughness: 0.12,
  });

  const brakeLightMaterial = new THREE.MeshStandardMaterial({
    color: 0x8a0f18,
    emissive: 0xef233c,
    emissiveIntensity: 1.1,
    roughness: 0.18,
  });

  const leftIndMat = new THREE.MeshBasicMaterial({ color: 0x3b2606 });
  const rightIndMat = new THREE.MeshBasicMaterial({ color: 0x3b2606 });

  // 1. Sculpted lower aero body profile extruded along car width (X)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-2.38, 0.34);
  sideShape.quadraticCurveTo(-2.22, 0.69, -1.55, 0.83);
  sideShape.lineTo(-0.55, 0.95);
  sideShape.lineTo(1.56, 0.99);
  sideShape.quadraticCurveTo(2.18, 0.95, 2.36, 0.72);
  sideShape.lineTo(2.4, 0.36);
  sideShape.lineTo(1.9, 0.24);
  sideShape.lineTo(-1.95, 0.24);
  sideShape.lineTo(-2.34, 0.28);
  sideShape.closePath();

  const bodyWidth = 1.92;
  const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: bodyWidth,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.085,
    bevelThickness: 0.095,
  });
  bodyGeo.translate(0, 0, -bodyWidth / 2);
  bodyGeo.rotateY(Math.PI / 2);
  const mainBody = new THREE.Mesh(bodyGeo, paintMaterial);
  mainBody.castShadow = !isSoftwareGl;
  mainBody.receiveShadow = true;
  bodyGroup.add(mainBody);

  // Hood sculpted center crest & front intake grill aperture
  const hoodCrest = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.075, 1.42), paintMaterial);
  hoodCrest.position.set(0, 0.82, -1.28);
  hoodCrest.rotation.x = 0.14;
  bodyGroup.add(hoodCrest);

  const frontIntake = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.16, 0.1), carbonMat);
  frontIntake.position.set(0, 0.37, -2.38);
  bodyGroup.add(frontIntake);

  // Sculpted wheel arch flares for realistic automotive stance
  const flareGeo = new THREE.TorusGeometry(0.45, 0.055, 8, 18, Math.PI);
  flareGeo.rotateY(Math.PI / 2);
  for (const [fx, fz] of [
    [-1.0, -1.42],
    [1.0, -1.42],
    [-1.01, 1.44],
    [1.01, 1.44],
  ]) {
    const flare = new THREE.Mesh(flareGeo, paintMaterial);
    flare.position.set(fx, 0.4, fz);
    bodyGroup.add(flare);
  }

  // 2. Sculpted Fastback Canopy
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-1.08, 0.86);
  canopyShape.quadraticCurveTo(-0.34, 1.38, 0.36, 1.39);
  canopyShape.quadraticCurveTo(1.26, 1.35, 1.94, 0.94);
  canopyShape.lineTo(1.5, 0.88);
  canopyShape.lineTo(-0.92, 0.84);
  canopyShape.closePath();

  const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 1.46,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.06,
    bevelThickness: 0.09,
  });
  canopyGeo.translate(0, 0, -0.73);
  canopyGeo.rotateY(Math.PI / 2);
  const canopyMesh = new THREE.Mesh(canopyGeo, glassMat);
  canopyMesh.castShadow = !isSoftwareGl;
  canopyMesh.renderOrder = 2;
  bodyGroup.add(canopyMesh);

  // Roof rails + A-pillars + B-pillars + window beltline chrome trim
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 1.66), paintMaterial);
    rail.position.set(side * 0.68, 1.3, 0.32);
    rail.rotation.x = -0.05;
    bodyGroup.add(rail);

    // Sculpted A-pillar framing windshield
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.78), carbonMat);
    aPillar.position.set(side * 0.76, 1.15, -0.78);
    aPillar.rotation.x = 0.56;
    aPillar.rotation.y = side * -0.14;
    bodyGroup.add(aPillar);

    // Blacked-out B-pillar dividing front/rear glass
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.12), carbonMat);
    bPillar.position.set(side * 0.81, 1.14, 0.24);
    bPillar.rotation.z = side * 0.22;
    bodyGroup.add(bPillar);

    // Flush aero door handle + subtle chrome beltline trim
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.032, 0.22), trimChromeMat);
    handle.position.set(side * 1.02, 0.76, 0.28);
    bodyGroup.add(handle);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 2.38), trimChromeMat);
    trim.position.set(side * 0.86, 0.94, 0.14);
    bodyGroup.add(trim);
  }

  // Sculpted rear engine deck cooling louvers
  for (let i = 0; i < 4; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.026, 0.09), carbonMat);
    louver.position.set(0, 1.01 - i * 0.035, 1.56 + i * 0.16);
    louver.rotation.x = 0.24;
    bodyGroup.add(louver);
  }

  // Subtle charge-port cap seam on left rear fender
  const chargePort = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 0.18), accentMaterial);
  chargePort.position.set(-1.03, 0.78, 1.06);
  bodyGroup.add(chargePort);

  // Windshield wiper detail
  const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.02, 0.03), carbonMat);
  wiper.position.set(-0.08, 0.93, -0.98);
  wiper.rotation.y = 0.12;
  bodyGroup.add(wiper);

  // Carbon front splitter, side aero skirts, recessed intakes, mirrors
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.06, 0.44), carbonMat);
  splitter.position.set(0, 0.24, -2.28);
  bodyGroup.add(splitter);

  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 2.7), carbonMat);
    skirt.position.set(side * 1.0, 0.25, 0);
    bodyGroup.add(skirt);

    // Side aero vent behind front fender
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.19, 0.38), carbonMat);
    vent.position.set(side * 1.04, 0.62, -0.82);
    bodyGroup.add(vent);

    // Side mirror pods
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.06), carbonMat);
    mirrorStem.position.set(side * 0.98, 0.96, -0.68);
    bodyGroup.add(mirrorStem);
    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.078, 0.13), paintMaterial);
    mirrorCap.position.set(side * 1.11, 0.98, -0.66);
    bodyGroup.add(mirrorCap);

    // Mirror signal strip
    const mInd = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.022, 0.025),
      side < 0 ? leftIndMat : rightIndMat
    );
    mInd.position.set(side * 1.11, 0.97, -0.73);
    bodyGroup.add(mInd);

    // Door accent blade
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.042, 0.96), accentMaterial);
    fin.position.set(side * 1.04, 0.48, -0.15);
    bodyGroup.add(fin);
  }

  // Rear diffuser + license recess + fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.2, 0.34), carbonMat);
  diffuser.position.set(0, 0.29, 2.3);
  bodyGroup.add(diffuser);
  for (let i = -2; i <= 2; i++) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.22), carbonMat);
    strake.position.set(i * 0.28, 0.27, 2.43);
    bodyGroup.add(strake);
  }

  const tnPlateCanvas = document.createElement('canvas');
  tnPlateCanvas.width = 256;
  tnPlateCanvas.height = 64;
  const pCtx = tnPlateCanvas.getContext('2d')!;
  pCtx.fillStyle = '#f8fafc';
  pCtx.fillRect(0, 0, 256, 64);
  pCtx.fillStyle = '#1d4ed8';
  pCtx.fillRect(0, 0, 32, 64);
  pCtx.fillStyle = '#ffffff';
  pCtx.font = 'bold 14px sans-serif';
  pCtx.textAlign = 'center';
  pCtx.fillText('IND', 16, 40);
  pCtx.strokeStyle = '#0f172a';
  pCtx.lineWidth = 4;
  pCtx.strokeRect(2, 2, 252, 60);
  pCtx.fillStyle = '#0f172a';
  pCtx.font = 'bold 28px Oxanium, monospace';
  pCtx.fillText('TN 45 AB 2025', 144, 42);
  const tnPlateTex = new THREE.CanvasTexture(tnPlateCanvas);
  tnPlateTex.colorSpace = THREE.SRGBColorSpace;
  const tnPlateMat = new THREE.MeshBasicMaterial({ map: tnPlateTex });

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.03), tnPlateMat);
  rearPlate.position.set(0, 0.56, 2.42);
  bodyGroup.add(rearPlate);

  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.125, 0.03), tnPlateMat);
  frontPlate.position.set(0, 0.42, -2.41);
  frontPlate.rotation.y = Math.PI;
  bodyGroup.add(frontPlate);

  // Front LED Blade Headlights & Turn Indicators
  const noseLightStrip = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.045, 0.08), headlightMaterial);
  noseLightStrip.position.set(0, 0.57, -2.39);
  bodyGroup.add(noseLightStrip);

  for (const side of [-1, 1]) {
    // Dark recessed headlight housing + dual projector optics
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.085, 0.16), carbonMat);
    housing.position.set(side * 0.68, 0.62, -2.28);
    housing.rotation.y = side * -0.32;
    bodyGroup.add(housing);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.14), headlightMaterial);
    blade.position.set(side * 0.68, 0.635, -2.29);
    blade.rotation.y = side * -0.32;
    bodyGroup.add(blade);

    for (const pOff of [-0.1, 0.1]) {
      const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12), headlightMaterial);
      proj.rotation.x = Math.PI / 2;
      proj.position.set(side * 0.68 + pOff, 0.61, -2.36);
      bodyGroup.add(proj);
    }

    const fInd = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.045, 0.09),
      side < 0 ? leftIndMat : rightIndMat
    );
    fInd.position.set(side * 0.88, 0.55, -2.26);
    bodyGroup.add(fInd);
  }

  // Soft additive headlight ground pool + nose halo sprite (zero extra lights!)
  const headHaloMat = new THREE.MeshBasicMaterial({
    color: 0xd8ecff,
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

  const tailHaloMat = new THREE.MeshBasicMaterial({
    color: 0xef233c,
    map: textures.glowDiscMap,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const tailPool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.6), tailHaloMat);
  tailPool.rotation.x = -Math.PI / 2;
  tailPool.position.set(0, 0.08, 3.6);
  root.add(tailPool);

  let headlightBeamLeft: THREE.SpotLight | null = null;
  let headlightBeamRight: THREE.SpotLight | null = null;
  if (!isSoftwareGl) {
    headlightBeamLeft = new THREE.SpotLight(0xdceeff, 0, 62, Math.PI / 5.5, 0.55, 1.4);
    headlightBeamLeft.position.set(-0.7, 0.6, -2.3);
    headlightBeamLeft.target.position.set(-1.2, 0, -30);
    bodyGroup.add(headlightBeamLeft);
    bodyGroup.add(headlightBeamLeft.target);

    headlightBeamRight = new THREE.SpotLight(0xdceeff, 0, 62, Math.PI / 5.5, 0.55, 1.4);
    headlightBeamRight.position.set(0.7, 0.6, -2.3);
    headlightBeamRight.target.position.set(1.2, 0, -30);
    bodyGroup.add(headlightBeamRight);
    bodyGroup.add(headlightBeamRight.target);
  }

  // Rear full-width LED tail light bar + amber turn indicators + active spoiler lip
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.068, 0.08), brakeLightMaterial);
  tailBar.position.set(0, 0.72, 2.4);
  bodyGroup.add(tailBar);

  for (const side of [-1, 1]) {
    const rInd = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.068, 0.085),
      side < 0 ? leftIndMat : rightIndMat
    );
    rInd.position.set(side * 0.9, 0.72, 2.4);
    bodyGroup.add(rInd);
  }

  const rearLip = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.048, 0.25), carbonMat);
  rearLip.position.set(0, 0.95, 2.22);
  rearLip.rotation.x = 0.18;
  bodyGroup.add(rearLip);

  // Rear full-width LED tail light bar + F1 center rain brake LED
  const f1Brake = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.06), brakeLightMaterial);
  f1Brake.position.set(0, 0.25, 2.47);
  bodyGroup.add(f1Brake);

  // Rear Twin Vector-Thrust Nozzles + Dual-Layer Plasma Plumes (bright core + colored outer halo)
  const rearThrusters: THREE.Mesh[] = [];
  const thrusterOuterGeo = new THREE.ConeGeometry(0.155, 1.5, 14);
  thrusterOuterGeo.rotateX(Math.PI / 2);
  thrusterOuterGeo.translate(0, 0, 0.75);
  const thrusterInnerGeo = new THREE.ConeGeometry(0.08, 0.92, 12);
  thrusterInnerGeo.rotateX(Math.PI / 2);
  thrusterInnerGeo.translate(0, 0, 0.46);
  const thrusterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialCustom.accentHex),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const thrusterCoreMat = new THREE.MeshBasicMaterial({
    color: 0xeef8ff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.225, 0.36, 18),
      carbonMat
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(side * 0.52, 0.48, 2.32);
    bodyGroup.add(housing);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.022, 8, 22), accentMaterial);
    ring.position.set(side * 0.52, 0.48, 2.47);
    bodyGroup.add(ring);

    const plume = new THREE.Mesh(thrusterOuterGeo, thrusterMat);
    plume.position.set(side * 0.52, 0.48, 2.46);
    plume.visible = false;
    const innerCore = new THREE.Mesh(thrusterInnerGeo, thrusterCoreMat);
    plume.add(innerCore);
    bodyGroup.add(plume);
    rearThrusters.push(plume);
  }

  // 3. Detailed Interior Cockpit
  const dashGroup = new THREE.Group();
  dashGroup.position.set(0, 0.88, -0.52);
  bodyGroup.add(dashGroup);

  const dashBody = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.22, 0.52), interiorMat);
  dashGroup.add(dashBody);

  // Center console arm rest
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 1.25), interiorMat);
  consoleBox.position.set(0, 0.64, 0.14);
  bodyGroup.add(consoleBox);

  const dashCanvas = document.createElement('canvas');
  dashCanvas.width = 512;
  dashCanvas.height = 160;
  const dashCtx = dashCanvas.getContext('2d')!;
  const dashTexture = new THREE.CanvasTexture(dashCanvas);
  dashTexture.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: dashTexture });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.26), screenMat);
  screenMesh.position.set(0, 0.14, 0.18);
  screenMesh.rotation.x = -0.35;
  dashGroup.add(screenMesh);

  // Steering yoke
  const yoke = new THREE.Group();
  yoke.position.set(-0.34, 0.09, 0.34);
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

  // Subtle cockpit ambient LED strip across dashboard
  const dashAmbient = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.016, 0.025), accentMaterial);
  dashAmbient.position.set(0, 0.04, 0.26);
  dashGroup.add(dashAmbient);

  // Sport bucket seats with side bolsters + headrests
  for (const s of [-1, 1]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.46), interiorMat);
    seat.position.set(s * 0.36, 0.72, 0.18);
    bodyGroup.add(seat);
    for (const bs of [-1, 1]) {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.12), interiorMat);
      bolster.position.set(s * 0.36 + bs * 0.22, 0.76, 0.05);
      bolster.rotation.y = bs * -0.25;
      bodyGroup.add(bolster);
    }
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.12), interiorMat);
    headrest.position.set(s * 0.36, 1.06, 0.34);
    bodyGroup.add(headrest);
  }

  const cockpitCameraAnchor = new THREE.Object3D();
  cockpitCameraAnchor.position.set(-0.3, 1.16, -0.05);
  bodyGroup.add(cockpitCameraAnchor);

  // 4. Articulated Wheels with brake rotors & tread bump
  const wheelPositions: [number, number, number, boolean][] = [
    [-0.98, 0.38, -1.42, true],
    [0.98, 0.38, -1.42, true],
    [-0.99, 0.39, 1.44, false],
    [0.99, 0.39, 1.44, false],
  ];

  const wheelFoldGroups: THREE.Group[] = [];
  const wheelSteerGroups: THREE.Group[] = [];
  const wheelSpinGroups: THREE.Group[] = [];
  const rimGroups: THREE.Group[] = [];
  const hoverRings: THREE.Mesh[] = [];

  const tireGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.29, 26);
  tireGeo.rotateZ(Math.PI / 2);
  const rotorGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 18);
  rotorGeo.rotateZ(Math.PI / 2);

  wheelPositions.forEach(([wx, wy, wz, isFront]) => {
    const foldPivot = new THREE.Group();
    foldPivot.position.set(wx, wy, wz);
    bodyGroup.add(foldPivot);

    const steerPivot = new THREE.Group();
    foldPivot.add(steerPivot);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = !isSoftwareGl;
    spinGroup.add(tire);

    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.position.x = wx < 0 ? -0.06 : 0.06;
    spinGroup.add(rotor);

    const rim = buildRimSpokes(initialCustom.rimStyle, rimMat, interiorMat);
    rim.position.x = wx < 0 ? -0.118 : 0.118;
    spinGroup.add(rim);
    rimGroups.push(rim);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.13), caliperMat);
    caliper.position.set(wx < 0 ? -0.05 : 0.05, 0.12, -0.14);
    steerPivot.add(caliper);

    const hRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.036, 8, 22),
      accentMaterial
    );
    hRing.rotation.y = Math.PI / 2;
    hRing.position.x = wx < 0 ? 0.14 : -0.14;
    hRing.visible = false;
    steerPivot.add(hRing);
    hoverRings.push(hRing);

    wheelFoldGroups.push(foldPivot);
    if (isFront) wheelSteerGroups.push(steerPivot);
    wheelSpinGroups.push(spinGroup);
  });

  // 5. Retractable Flight Wings & Canards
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
  const wTipR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.34), accentMaterial);
  wTipR.position.set(1.9, 0.12, 0.86);
  wingRight.add(wMeshR, wTipR);
  wingRight.position.set(0.7, 0.78, 0.42);
  bodyGroup.add(wingRight);

  const wMeshL = new THREE.Mesh(wingGeo, paintMaterial);
  wMeshL.scale.x = -1;
  wMeshL.castShadow = !isSoftwareGl;
  const wTipL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.34), accentMaterial);
  wTipL.position.set(-1.9, 0.12, 0.86);
  wingLeft.add(wMeshL, wTipL);
  wingLeft.position.set(-0.7, 0.78, 0.42);
  bodyGroup.add(wingLeft);

  const canardLeft = new THREE.Group();
  const canardRight = new THREE.Group();
  const canardGeo = new THREE.BoxGeometry(0.62, 0.04, 0.28);
  const cMeshL = new THREE.Mesh(canardGeo, carbonMat);
  cMeshL.position.x = -0.31;
  cMeshL.rotation.y = 0.26;
  canardLeft.add(cMeshL);
  canardLeft.position.set(-0.85, 0.56, -1.62);
  bodyGroup.add(canardLeft);

  const cMeshR = new THREE.Mesh(canardGeo, carbonMat);
  cMeshR.position.x = 0.31;
  cMeshR.rotation.y = -0.26;
  canardRight.add(cMeshR);
  canardRight.position.set(0.85, 0.56, -1.62);
  bodyGroup.add(canardRight);

  // 6. Soft Contact Shadow
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.9, 6.4),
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

  // 5b. Articulated Hinged Doors (visible open/close swing during entry & exit)
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-0.98, 0.72, -0.58);
  const leftDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 1.18), paintMaterial);
  leftDoorPanel.position.set(0, 0, 0.59);
  const leftDoorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.2), trimChromeMat);
  leftDoorHandle.position.set(-0.02, 0.08, 0.94);
  leftDoorPivot.add(leftDoorPanel, leftDoorHandle);
  leftDoorPivot.visible = false;
  bodyGroup.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(0.98, 0.72, -0.58);
  const rightDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 1.18), paintMaterial);
  rightDoorPanel.position.set(0, 0, 0.59);
  const rightDoorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.2), trimChromeMat);
  rightDoorHandle.position.set(0.02, 0.08, 0.94);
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

  let glbShellGroup: THREE.Group | null = null;
  const glbTintMaterials: THREE.MeshStandardMaterial[] = [];

  const syncGlbTint = (paintHex: string, finish: VehicleCustomization['finish']) => {
    if (glbTintMaterials.length === 0) return;
    const tint = new THREE.Color(paintHex);
    for (const m of glbTintMaterials) {
      m.color.copy(tint);
      if (finish === 'gloss') {
        m.metalness = Math.max(m.metalness, 0.72);
        m.roughness = 0.18;
      } else if (finish === 'satin') {
        m.metalness = 0.56;
        m.roughness = 0.36;
      } else {
        m.metalness = 0.2;
        m.roughness = 0.68;
      }
      m.needsUpdate = true;
    }
  };

  const attachGlbShell = (source: THREE.Group) => {
    if (glbShellGroup) {
      bodyGroup.remove(glbShellGroup);
      glbShellGroup = null;
      glbTintMaterials.length = 0;
    }

    // Hide procedural opaque exterior shell & wheels while keeping wings, thrusters,
    // headlight beams, hover rings, cockpit camera anchor, dash & yoke live.
    const preserve = new Set<THREE.Object3D>([
      dashGroup,
      cockpitCameraAnchor,
      wingLeft,
      wingRight,
      canardLeft,
      canardRight,
      leftDoorPivot,
      rightDoorPivot,
      ...rearThrusters,
    ]);
    if (headlightBeamLeft) {
      preserve.add(headlightBeamLeft);
      preserve.add(headlightBeamLeft.target);
    }
    if (headlightBeamRight) {
      preserve.add(headlightBeamRight);
      preserve.add(headlightBeamRight.target);
    }

    for (const child of bodyGroup.children) {
      if (preserve.has(child)) continue;
      if (wheelFoldGroups.includes(child as THREE.Group)) {
        // Keep hover rings active inside wheel folds while hiding boxy tire rims
        child.traverse((o) => {
          if ((o as THREE.Mesh).isMesh && !hoverRings.includes(o as THREE.Mesh)) {
            o.visible = false;
          }
        });
        continue;
      }
      child.visible = false;
    }

    const shell = source.clone(true);
    shell.name = 'player_glb_shell';
    shell.position.y = 0.08;
    const hsl = { h: 0, s: 0, l: 0 };

    shell.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;

      const hasVertexColors = Boolean(mesh.geometry?.attributes?.color);
      const cloneForTint = (mat: THREE.Material): THREE.Material => {
        const m = mat as THREE.MeshStandardMaterial;
        if (!m || !('color' in m)) return mat;
        const cloned = m.clone();
        if (typeof cloned.envMapIntensity === 'number') {
          cloned.envMapIntensity = Math.max(cloned.envMapIntensity, 1.45);
        }
        // Preserve authentic baked vertex colors (tires, glass, lights, vents) intact!
        if (hasVertexColors) {
          return cloned;
        }
        const n = (cloned.name || '').toLowerCase();
        const isGlass = cloned.transparent || n.includes('glass') || n.includes('window');
        const isGlow =
          cloned.emissive &&
          (cloned.emissive.r + cloned.emissive.g + cloned.emissive.b > 0.35 ||
            n.includes('light') ||
            n.includes('neon') ||
            n.includes('glow'));
        cloned.color.getHSL(hsl);
        const isDark = hsl.l < 0.22 || n.includes('tire') || n.includes('wheel') || n.includes('black') || n.includes('metal');
        if (!isGlass && !isGlow && !isDark && !cloned.map) {
          glbTintMaterials.push(cloned);
        }
        return cloned;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(cloneForTint);
      } else if (mesh.material) {
        mesh.material = cloneForTint(mesh.material);
      }
    });

    glbShellGroup = shell;
    bodyGroup.add(shell);
    syncGlbTint(paintMaterial.color.getStyle(), currentFinish);
  };

  let currentFinish: VehicleCustomization['finish'] = initialCustom.finish;

  const applyCustomization = (custom: VehicleCustomization) => {
    currentFinish = custom.finish;
    paintMaterial.color.set(custom.paintHex);
    if (custom.finish === 'gloss') {
      paintMaterial.metalness = 0.78;
      paintMaterial.roughness = 0.18;
      paintMaterial.clearcoat = 1.0;
      paintMaterial.clearcoatRoughness = 0.06;
    } else if (custom.finish === 'satin') {
      paintMaterial.metalness = 0.64;
      paintMaterial.roughness = 0.38;
      paintMaterial.clearcoat = 0.35;
      paintMaterial.clearcoatRoughness = 0.28;
    } else {
      paintMaterial.metalness = 0.22;
      paintMaterial.roughness = 0.72;
      paintMaterial.clearcoat = 0.0;
      paintMaterial.clearcoatRoughness = 0.6;
    }
    paintMaterial.needsUpdate = true;
    syncGlbTint(custom.paintHex, custom.finish);

    accentMaterial.color.set(custom.accentHex);
    accentMaterial.emissive.set(custom.accentHex);
    thrusterMat.color.set(custom.accentHex);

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
  };

  let wheelSpinAccum = 0;
  let lastDashUpdate = 0;

  const updateDashCanvas = (
    speedKmh: number,
    altitudeM: number,
    fuelL: number,
    mode: VehicleMode
  ) => {
    const pct = Math.max(0, Math.min(100, (fuelL / FUEL_CAPACITY_L) * 100));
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

    // Fuel bar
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
    altitudeM,
    mode,
    nightFactor,
    groundClearance,
    pitchLean,
    rollLean,
    leftIndicator,
    rightIndicator,
  }) => {
    const m = THREE.MathUtils.clamp(flightMorph, 0, 1);

    bodyGroup.rotation.x = pitchLean;
    bodyGroup.rotation.z = rollLean;
    bodyGroup.position.y = m > 0.1 ? Math.sin(time * 3.1) * 0.055 * m : 0;

    wheelSpinAccum += speedMs * dt * 2.65 * (1 - m * 0.85);
    wheelSpinGroups.forEach((sg) => {
      sg.rotation.x = -wheelSpinAccum;
    });

    wheelSteerGroups.forEach((wg) => {
      wg.rotation.y = steer * 0.42 * (1 - m);
    });
    yoke.rotation.z = steer * 0.72;

    wheelFoldGroups.forEach((fg, idx) => {
      const isLeft = idx % 2 === 0;
      const targetZ = isLeft ? -m * (Math.PI / 2) : m * (Math.PI / 2);
      fg.rotation.z = targetZ;
      fg.position.y = 0.38 - m * 0.06;
    });

    const wingExt = THREE.MathUtils.smoothstep(m, 0.12, 0.92);
    wingRight.scale.set(0.08 + wingExt * 0.92, 1, 0.35 + wingExt * 0.65);
    wingRight.position.x = 0.45 + wingExt * 0.32;
    wingLeft.scale.set(0.08 + wingExt * 0.92, 1, 0.35 + wingExt * 0.65);
    wingLeft.position.x = -0.45 - wingExt * 0.32;

    canardRight.scale.set(0.05 + wingExt * 0.95, 1, 1);
    canardRight.position.x = 0.65 + wingExt * 0.25;
    canardLeft.scale.set(0.05 + wingExt * 0.95, 1, 1);
    canardLeft.position.x = -0.65 - wingExt * 0.25;

    const showHover = m > 0.22;
    hoverRings.forEach((r) => {
      r.visible = showHover;
    });
    const thrustPower = Math.max(0.18, throttle + (boost ? 0.65 : 0));
    const flicker = 0.9 + Math.sin(time * 48) * 0.1;
    rearThrusters.forEach((plume) => {
      plume.visible = m > 0.32 && (throttle > 0.04 || boost || mode === 'flight');
      if (plume.visible) {
        plume.scale.set(
          0.7 + (boost ? 0.45 : 0),
          0.7 + (boost ? 0.45 : 0),
          (0.35 + thrustPower * 1.18) * m * flicker
        );
      }
    });

    accentMaterial.emissiveIntensity = 1.1 + m * 1.3 + (boost ? 1.2 : 0) + nightFactor * 0.4;

    const damagedFlicker =
      integrity < 38 ? (Math.sin(time * 32) > -0.3 ? 1 : 0.22) : 1;
    const headIntensity = (1.6 + nightFactor * 1.9) * damagedFlicker;
    headlightMaterial.emissiveIntensity = headIntensity;
    if (headlightBeamLeft && headlightBeamRight) {
      const beamPow = nightFactor > 0.2 ? nightFactor * 48 * damagedFlicker : 0;
      headlightBeamLeft.intensity = beamPow;
      headlightBeamRight.intensity = beamPow;
    }

    brakeLightMaterial.emissiveIntensity = brake > 0.1 ? 3.8 : 0.9 + nightFactor * 0.85;
    headHaloMat.opacity = Math.max(0, nightFactor * 0.34 * damagedFlicker) * (groundClearance < 5 ? 1 : 0.25);
    tailHaloMat.opacity = Math.max(0, (brake > 0.1 ? 0.38 : 0.12) * Math.max(0.25, nightFactor)) * (groundClearance < 4 ? 1 : 0);

    // Functional amber turn indicators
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
      updateDashCanvas(Math.abs(speedMs) * 3.6, altitudeM, fuelL, mode);
    }
  };

  updateDashCanvas(0, 0, FUEL_CAPACITY_L, 'drive');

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
    updateVisuals,
    applyCustomization,
    attachGlbShell,
    setDoorAngle,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      leftIndMat.dispose();
      rightIndMat.dispose();
      headHaloMat.dispose();
      tailHaloMat.dispose();
      thrusterCoreMat.dispose();
      tnPlateMat.dispose();
      tnPlateTex.dispose();
      dashTexture.dispose();
    },
  };
}

export function createTrafficCar(
  colorHex: number,
  bodyType: 'hatchback' | 'sedan' | 'suv' | 'van'
): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1624,
    metalness: 0.24,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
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
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xbfc7d2,
    metalness: 0.85,
    roughness: 0.25,
  });
  const plateMat = new THREE.MeshBasicMaterial({ color: bodyType === 'van' ? 0xfacc15 : 0xf1f5f9 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff5de });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef233c });

  const length =
    bodyType === 'van' ? 4.9 : bodyType === 'suv' ? 4.75 : bodyType === 'hatchback' ? 3.85 : 4.35;
  const width = bodyType === 'van' ? 1.98 : bodyType === 'suv' ? 1.96 : 1.84;
  const lowerH =
    bodyType === 'sedan' ? 0.52 : bodyType === 'hatchback' ? 0.54 : bodyType === 'suv' ? 0.72 : 0.66;
  const upperH =
    bodyType === 'van' ? 0.92 : bodyType === 'suv' ? 0.68 : bodyType === 'hatchback' ? 0.52 : 0.48;
  const upperLen =
    bodyType === 'van' ? 4.1 : bodyType === 'suv' ? 3.05 : bodyType === 'hatchback' ? 2.3 : 2.15;
  const cabinZ = bodyType === 'van' ? 0.15 : bodyType === 'hatchback' ? 0.32 : bodyType === 'suv' ? 0.22 : 0.16;

  const lower = new THREE.Mesh(new THREE.BoxGeometry(width, lowerH, length), bodyMat);
  lower.position.y = 0.34 + lowerH / 2;
  g.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.87, upperH, upperLen), glassMat);
  cabin.position.set(0, 0.34 + lowerH + upperH / 2 - 0.04, cabinZ);
  g.add(cabin);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.85, 0.08, upperLen * 0.92),
    bodyMat
  );
  roof.position.set(0, 0.34 + lowerH + upperH - 0.04, cabinZ);
  g.add(roof);

  // SUV roof rails for Scorpio / Innova / Fortuner silhouette
  if (bodyType === 'suv') {
    for (const sx of [-width * 0.34, width * 0.34]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, upperLen * 0.76), chromeMat);
      rail.position.set(sx, 0.34 + lowerH + upperH + 0.04, cabinZ);
      g.add(rail);
    }
  }

  // Front chrome grille & Indian license plates (front & rear)
  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.44, 0.16, 0.08), chromeMat);
  grille.position.set(0, 0.56, -length / 2 - 0.02);
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.04), plateMat);
  fPlate.position.set(0, 0.4, -length / 2 - 0.02);
  const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.04), plateMat);
  rPlate.position.set(0, 0.48, length / 2 + 0.02);
  g.add(grille, fPlate, rPlate);

  // Side wing mirrors
  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.12), bodyMat);
    mirror.position.set(sx * (width * 0.54), 0.34 + lowerH + 0.08, -length * 0.14);
    g.add(mirror);
  }

  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.07), headMat);
  headL.position.set(-width * 0.32, 0.6, -length / 2 - 0.02);
  const headR = headL.clone();
  headR.position.x = width * 0.32;
  g.add(headL, headR);

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.12, 0.07), tailMat);
  tailBar.position.set(0, 0.64, length / 2 + 0.02);
  g.add(tailBar);

  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.26, 10);
  rGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-width * 0.48, -length * 0.31],
    [width * 0.48, -length * 0.31],
    [-width * 0.48, length * 0.31],
    [width * 0.48, length * 0.31],
  ]) {
    const w = new THREE.Mesh(wGeo, wheelMat);
    w.position.set(wx, 0.32, wz);
    const r = new THREE.Mesh(rGeo, rimMat);
    r.position.set(wx, 0.32, wz);
    g.add(w, r);
  }

  // Grounded contact shadow disc so traffic cars sit firmly planted on asphalt
  const cShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.18, length * 1.12),
    new THREE.MeshBasicMaterial({
      color: 0x05070b,
      transparent: true,
      opacity: 0.34,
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
