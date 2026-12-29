import * as THREE from 'three';
import {
  detectGlbRole,
  GLB_MANIFEST,
  loadGlbModel,
  normalizeGlbClone,
} from './glbLoader';

export interface GlbWorldPropsSystem {
  group: THREE.Group;
  update: (dt: number, time: number) => void;
  dispose: () => void;
}

interface FloatingBoat {
  obj: THREE.Object3D;
  baseY: number;
  baseRotZ: number;
  baseRotX: number;
  phase: number;
  ampY: number;
  ampRoll: number;
  cruiseRadius?: number;
  cruiseCenterX?: number;
  cruiseCenterZ?: number;
  cruiseSpeed?: number;
}

/**
 * Automatically enriches existing world landmarks when train & boat .glb models
 * are present in the GitHub repo:
 *  - AMPERE Central Railway Station (185, 516): raised platform canopy + moving electric train & parked locomotive
 *  - Marina Beach Jetty (568..604, 305): wooden timber pier + bobbing ferry, fishing boats, sailboat, speedboat, buoys
 */
export function createGlbWorldProps(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): GlbWorldPropsSystem {
  const group = new THREE.Group();
  group.name = 'glb_world_props';
  scene.add(group);

  let disposed = false;
  const disposableMats: THREE.Material[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const floatingBoats: FloatingBoat[] = [];

  const regMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };

  // --- 1. RAILWAY STATION PLATFORM CANOPY (x = 185, z = 507 beside tracks at z = 516) ---
  const railX = 185;
  const railTrackZ = 516;
  const platGroup = new THREE.Group();
  platGroup.position.set(railX, 0, 507);
  group.add(platGroup);

  const concreteMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xb9b4ab, roughness: 0.9, metalness: 0.04 })
  );
  const yellowEdgeMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.72, metalness: 0.08 })
  );
  const steelMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.78 })
  );
  const roofMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48, metalness: 0.35 })
  );

  const platSlab = new THREE.Mesh(regGeo(new THREE.BoxGeometry(74, 1.1, 7.6)), concreteMat);
  platSlab.position.y = 0.55;
  platSlab.receiveShadow = true;
  platSlab.castShadow = !isSoftwareGl;
  platGroup.add(platSlab);

  const safetyStrip = new THREE.Mesh(regGeo(new THREE.BoxGeometry(74, 0.08, 0.48)), yellowEdgeMat);
  safetyStrip.position.set(0, 1.12, 3.45);
  platGroup.add(safetyStrip);

  const pillarGeo = regGeo(new THREE.CylinderGeometry(0.18, 0.22, 4.6, 8));
  for (let px = -30; px <= 30; px += 12) {
    const pillar = new THREE.Mesh(pillarGeo, steelMat);
    pillar.position.set(px, 3.4, -0.4);
    pillar.castShadow = !isSoftwareGl;
    platGroup.add(pillar);
  }
  const canopyRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(70, 0.28, 7.2)), roofMat);
  canopyRoof.position.set(0, 5.75, 0.2);
  canopyRoof.castShadow = !isSoftwareGl;
  canopyRoof.receiveShadow = true;
  platGroup.add(canopyRoof);

  // Warm overhead station lamp strip (emissive glow at dusk/night)
  const lampBarMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff6dd,
      emissive: 0xffd580,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    })
  );
  const lampStrip = new THREE.Mesh(regGeo(new THREE.BoxGeometry(62, 0.08, 0.26)), lampBarMat);
  lampStrip.position.set(0, 5.56, 0.2);
  platGroup.add(lampStrip);

  // Train containers (GLB coaches replace smoothly when fetched from jsDelivr)
  const cityTrainPivot = new THREE.Group();
  cityTrainPivot.position.set(railX - 42, 0.64, railTrackZ + 1.6);
  group.add(cityTrainPivot);

  const parkedLocoPivot = new THREE.Group();
  parkedLocoPivot.position.set(railX, 0.64, railTrackZ - 1.6);
  group.add(parkedLocoPivot);

  let cityTrainX = railX - 58;
  let cityTrainDir = 1;
  let cityTrainPause = 0;

  // --- 2. MARINA BEACH TIMBER JETTY PIER (extends east over water from x = 566..608, z = 305) ---
  const jettyGroup = new THREE.Group();
  jettyGroup.position.set(566, 0, 305);
  group.add(jettyGroup);

  const woodDeckMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x7c5433, roughness: 0.88, metalness: 0.04 })
  );
  const pilingMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.94, metalness: 0.04 })
  );
  const ropeMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.92, metalness: 0.02 })
  );

  // Planked timber deck (42m long x 5.2m wide)
  const deckGeo = regGeo(new THREE.BoxGeometry(42, 0.36, 5.2));
  const deck = new THREE.Mesh(deckGeo, woodDeckMat);
  deck.position.set(21, 1.18, 0);
  deck.castShadow = !isSoftwareGl;
  deck.receiveShadow = true;
  jettyGroup.add(deck);

  // Cross planks accent for crisp silhouette
  const plankGeo = regGeo(new THREE.BoxGeometry(0.45, 0.06, 5.0));
  for (let i = 0; i < 24; i++) {
    const p = new THREE.Mesh(plankGeo, i % 2 === 0 ? woodDeckMat : pilingMat);
    p.position.set(1.2 + i * 1.72, 1.38, 0);
    jettyGroup.add(p);
  }

  // Timber pilings sunk into the bay + side mooring bollards
  const pilingGeo = regGeo(new THREE.CylinderGeometry(0.28, 0.34, 4.6, 8));
  for (let px = 4; px <= 40; px += 6) {
    for (const pz of [-2.35, 2.35]) {
      const piling = new THREE.Mesh(pilingGeo, pilingMat);
      piling.position.set(px, 0.12, pz);
      piling.castShadow = !isSoftwareGl;
      jettyGroup.add(piling);
    }
  }
  const railRopeGeo = regGeo(new THREE.BoxGeometry(36, 0.09, 0.09));
  for (const pz of [-2.35, 2.35]) {
    const rail = new THREE.Mesh(railRopeGeo, ropeMat);
    rail.position.set(22, 2.25, pz);
    jettyGroup.add(rail);
  }

  // Pier-head harbor lantern post
  const lanternPole = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.12, 0.16, 4.2, 8)),
    steelMat
  );
  lanternPole.position.set(40.2, 3.3, -2.0);
  const lanternHead = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.32, 10, 8)), lampBarMat);
  lanternHead.position.set(40.2, 5.45, -2.0);
  jettyGroup.add(lanternPole, lanternHead);

  // T-end boarding platform for ferry
  const headDeck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(6.8, 0.36, 13.5)), woodDeckMat);
  headDeck.position.set(43, 1.18, 0);
  headDeck.castShadow = !isSoftwareGl;
  headDeck.receiveShadow = true;
  jettyGroup.add(headDeck);

  // --- 3. ASYNC GLB LOADING (zero boot blocking, graceful fallback) ---
  void (async () => {
    const [cityTrainSrc, locoSrc] = await Promise.all([
      loadGlbModel(GLB_MANIFEST.trainCity),
      loadGlbModel(GLB_MANIFEST.trainLoco),
    ]);
    if (disposed) return;

    // Hide the boxy placeholder EMU train once real train GLB models arrive
    const placeholderEmu = scene.getObjectByName('placeholder_emu_train');
    if (placeholderEmu && (cityTrainSrc || locoSrc)) {
      placeholderEmu.visible = false;
    }

    if (cityTrainSrc) {
      const { targetLengthM } = detectGlbRole(GLB_MANIFEST.trainCity);
      // Link 2 electric city train cars end-to-end running east-west along X axis
      for (let i = 0; i < 2; i++) {
        const { group: coach, size } = normalizeGlbClone(cityTrainSrc, {
          targetLengthM,
          yawOffsetRad: Math.PI / 2,
          castShadow: !isSoftwareGl,
          receiveShadow: true,
        });
        const gap = Math.max(size.x, targetLengthM) + 0.8;
        coach.position.set(i * gap - gap / 2, 0, 0);
        cityTrainPivot.add(coach);
      }
    }

    if (locoSrc) {
      const { group: loco } = normalizeGlbClone(locoSrc, {
        targetLengthM: 16.5,
        yawOffsetRad: Math.PI / 2,
        castShadow: !isSoftwareGl,
        receiveShadow: true,
      });
      parkedLocoPivot.add(loco);
    }
  })();

  // Replace parked boxy 108 Ambulance & cars at Road Incident (-240, 22),
  // park an ambulance at Apollo Care Hospital (-278, 60),
  // and park real excavator & cement mixer at Construction Zone (60, -180).
  void (async () => {
    const [ambSrc, sedanSrc, suvSrc, excSrc, mixSrc] = await Promise.all([
      loadGlbModel(GLB_MANIFEST.ambulance),
      loadGlbModel(GLB_MANIFEST.sedan),
      loadGlbModel(GLB_MANIFEST.suv),
      loadGlbModel(GLB_MANIFEST.excavator),
      loadGlbModel(GLB_MANIFEST.cementMixer),
    ]);
    if (disposed) return;

    if (ambSrc) {
      const incAmb = scene.getObjectByName('placeholder_accident_amb');
      if (incAmb) {
        const body = incAmb.getObjectByName('placeholder_amb_body');
        const stripe = incAmb.getObjectByName('placeholder_amb_stripe');
        if (body) body.visible = false;
        if (stripe) stripe.visible = false;
        const { group: glbAmb, size: ambSize } = normalizeGlbClone(ambSrc, {
          targetLengthM: 5.4,
          yawOffsetRad: Math.PI,
          castShadow: !isSoftwareGl,
          receiveShadow: true,
        });
        incAmb.add(glbAmb);
        // Snap existing flashing beacons cleanly onto the real GLB ambulance roof
        const beaconY = Math.max(1.8, ambSize.y + 0.12);
        incAmb.children.forEach((c) => {
          if (c !== glbAmb && c.name === '' && c.position.y > 2.0) {
            c.position.y = beaconY;
          }
        });
      }
      // Parked 108 Ambulance ready at Apollo Care Hospital bay (-278, 60)
      const { group: hospAmb } = normalizeGlbClone(ambSrc, {
        targetLengthM: 5.4,
        yawOffsetRad: Math.PI / 2,
        castShadow: !isSoftwareGl,
        receiveShadow: true,
      });
      hospAmb.position.set(-264, 0.08, 68);
      group.add(hospAmb);
    }

    if (sedanSrc) {
      const carA = scene.getObjectByName('placeholder_accident_car_a');
      if (carA) {
        carA.visible = false;
        const { group: glbA } = normalizeGlbClone(sedanSrc, {
          targetLengthM: 4.3,
          yawOffsetRad: Math.PI - 0.35,
          castShadow: !isSoftwareGl,
          receiveShadow: true,
        });
        glbA.position.set(-240 + 5.8, 0.08, 22 + 4.6);
        group.add(glbA);
      }
    }

    if (suvSrc) {
      const carB = scene.getObjectByName('placeholder_accident_car_b');
      if (carB) {
        carB.visible = false;
        const { group: glbB } = normalizeGlbClone(suvSrc, {
          targetLengthM: 4.65,
          yawOffsetRad: Math.PI + 0.42,
          castShadow: !isSoftwareGl,
          receiveShadow: true,
        });
        glbB.position.set(-240 + 7.4, 0.08, 22 + 7.6);
        group.add(glbB);
      }
    }

    if (excSrc) {
      const { group: exc } = normalizeGlbClone(excSrc, {
        targetLengthM: 7.2,
        yawOffsetRad: 0.75,
        castShadow: !isSoftwareGl,
        receiveShadow: true,
      });
      exc.position.set(76, 0.08, -162);
      group.add(exc);
    }

    if (mixSrc) {
      const { group: mix } = normalizeGlbClone(mixSrc, {
        targetLengthM: 7.4,
        yawOffsetRad: -0.9,
        castShadow: !isSoftwareGl,
        receiveShadow: true,
      });
      mix.position.set(52, 0.08, -158);
      group.add(mix);
    }
  })();

  void (async () => {
    const [ferrySrc, fishSrc, sailSrc, speedSrc, buoySrc] = await Promise.all([
      loadGlbModel(GLB_MANIFEST.ferry),
      loadGlbModel(GLB_MANIFEST.boatFishing),
      loadGlbModel(GLB_MANIFEST.sailboat),
      loadGlbModel(GLB_MANIFEST.speedboat),
      loadGlbModel(GLB_MANIFEST.buoy),
    ]);
    if (disposed) return;

    const addBoat = (
      src: THREE.Group | null,
      filename: string,
      opts: {
        x: number;
        z: number;
        y?: number;
        yaw?: number;
        ampY?: number;
        ampRoll?: number;
        phase?: number;
        cruiseRadius?: number;
        cruiseSpeed?: number;
      }
    ) => {
      if (!src) return;
      const { targetLengthM } = detectGlbRole(filename);
      const { group: model } = normalizeGlbClone(src, {
        targetLengthM,
        yawOffsetRad: Math.PI,
        alignBottomToZero: true,
        castShadow: !isSoftwareGl,
        receiveShadow: true,
      });
      const baseY = opts.y ?? -0.18;
      model.position.set(opts.x, baseY, opts.z);
      model.rotation.y = opts.yaw ?? 0;
      group.add(model);
      floatingBoats.push({
        obj: model,
        baseY,
        baseRotZ: 0,
        baseRotX: 0,
        phase: opts.phase ?? Math.random() * Math.PI * 2,
        ampY: opts.ampY ?? 0.14,
        ampRoll: opts.ampRoll ?? 0.045,
        cruiseRadius: opts.cruiseRadius,
        cruiseCenterX: opts.x,
        cruiseCenterZ: opts.z,
        cruiseSpeed: opts.cruiseSpeed,
      });
    };

    // Passenger ferry docked right off the Marina timber jetty T-platform
    addBoat(ferrySrc, GLB_MANIFEST.ferry, {
      x: 620,
      z: 306,
      y: -0.25,
      yaw: 0.05,
      ampY: 0.09,
      ampRoll: 0.025,
      phase: 0.3,
    });

    // Two coastal fishing boats moored north & south of the jetty
    addBoat(fishSrc, GLB_MANIFEST.boatFishing, {
      x: 590,
      z: 282,
      y: -0.12,
      yaw: Math.PI * 0.42,
      ampY: 0.15,
      ampRoll: 0.06,
      phase: 1.4,
    });
    addBoat(fishSrc, GLB_MANIFEST.boatFishing, {
      x: 592,
      z: 332,
      y: -0.12,
      yaw: -Math.PI * 0.38,
      ampY: 0.14,
      ampRoll: 0.055,
      phase: 3.1,
    });

    // Sailboat cruising gently offshore east of Marina Beach
    addBoat(sailSrc, GLB_MANIFEST.sailboat, {
      x: 658,
      z: 348,
      y: -0.15,
      ampY: 0.16,
      ampRoll: 0.065,
      phase: 2.2,
      cruiseRadius: 22,
      cruiseSpeed: 0.14,
    });

    // Speedboat looping cleanly in open Azure Bay water
    addBoat(speedSrc, GLB_MANIFEST.speedboat, {
      x: 646,
      z: 256,
      y: -0.1,
      ampY: 0.12,
      ampRoll: 0.05,
      phase: 0.9,
      cruiseRadius: 26,
      cruiseSpeed: 0.46,
    });

    // Floating channel marker buoys guiding ferry into the jetty
    for (const [bx, bz, ph] of [
      [608, 286, 0.2],
      [608, 324, 1.9],
      [638, 304, 3.6],
    ] as const) {
      addBoat(buoySrc, GLB_MANIFEST.buoy, {
        x: bx,
        z: bz,
        y: -0.14,
        ampY: 0.2,
        ampRoll: 0.09,
        phase: ph,
      });
    }

    // Replace the 5 boxy Rameswaram Island fishing boat hulls with real GLB boats
    for (let b = 0; b < 5; b++) {
      const placeholder = scene.getObjectByName(`placeholder_rameswaram_boat_${b}`);
      const isSail = b === 3 && Boolean(sailSrc);
      const boatSrc = isSail ? sailSrc : fishSrc;
      const boatFile = isSail ? GLB_MANIFEST.sailboat : GLB_MANIFEST.boatFishing;
      if (placeholder && boatSrc) {
        placeholder.visible = false;
        addBoat(boatSrc, boatFile, {
          x: placeholder.position.x,
          z: placeholder.position.z,
          y: -0.1,
          yaw: placeholder.rotation.y,
          ampY: 0.13,
          ampRoll: 0.05,
          phase: b * 1.15,
        });
      }
    }
  })();

  const update = (dt: number, time: number) => {
    // Animate suburban electric train gliding between west & east with brief station stop
    if (cityTrainPivot.children.length > 0) {
      if (cityTrainPause > 0) {
        cityTrainPause -= dt;
      } else {
        cityTrainX += cityTrainDir * dt * 11.5;
        if (Math.abs(cityTrainX - railX) < 0.2 && cityTrainDir === 1) {
          cityTrainPause = 2.8;
        }
        if (cityTrainX > railX + 78) cityTrainDir = -1;
        if (cityTrainX < railX - 78) cityTrainDir = 1;
      }
      cityTrainPivot.position.x = cityTrainX;
    }

    // Gentle ocean wave bobbing & scenic cruising for Marina boats & buoys
    for (const b of floatingBoats) {
      const t = time * 1.45 + b.phase;
      b.obj.position.y = b.baseY + Math.sin(t) * b.ampY;
      b.obj.rotation.z = b.baseRotZ + Math.sin(t * 0.85) * b.ampRoll;
      b.obj.rotation.x = b.baseRotX + Math.cos(t * 0.65) * (b.ampRoll * 0.6);

      if (b.cruiseRadius && b.cruiseSpeed && b.cruiseCenterX !== undefined && b.cruiseCenterZ !== undefined) {
        const ang = time * b.cruiseSpeed + b.phase;
        const nx = b.cruiseCenterX + Math.cos(ang) * b.cruiseRadius;
        const nz = b.cruiseCenterZ + Math.sin(ang) * b.cruiseRadius;
        b.obj.position.x = nx;
        b.obj.position.z = nz;
        // Face tangent direction along the circular cruise path
        const dx = -Math.sin(ang);
        const dz = Math.cos(ang);
        b.obj.rotation.y = Math.atan2(dx, dz);
      }
    }
  };

  const dispose = () => {
    disposed = true;
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    scene.remove(group);
  };

  return { group, update, dispose };
}
