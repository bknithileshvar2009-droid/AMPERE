import * as THREE from 'three';
import {
  detectGlbRole,
  getGlbForwardYawOffset,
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

  // Helper to place static or animated GLB props safely without blocking boot
  interface HoverCraftAnim {
    obj: THREE.Object3D;
    baseX: number;
    baseY: number;
    baseZ: number;
    phase: number;
    ampY: number;
    orbitRadius?: number;
    orbitSpeed?: number;
    spinSpeed?: number;
  }
  const hoverAnims: HoverCraftAnim[] = [];
  const movingTrams: Array<{ obj: THREE.Object3D; minX: number; maxX: number; dir: 1 | -1; speed: number; z: number; y: number }> = [];

  const placeProp = (
    src: THREE.Group | null,
    filename: string,
    opts: {
      x: number;
      y: number;
      z: number;
      yaw?: number;
      targetLengthM?: number;
      scaleByHeight?: boolean;
      alignBottomToZero?: boolean;
      yawOffsetRad?: number;
      tintHex?: number;
      hoverAmpY?: number;
      spinSpeed?: number;
      orbitRadius?: number;
      orbitSpeed?: number;
    }
  ): THREE.Group | null => {
    if (!src || disposed) return null;
    const roleInfo = detectGlbRole(filename);
    const { group: model } = normalizeGlbClone(src, {
      targetLengthM: opts.targetLengthM ?? roleInfo.targetLengthM,
      yawOffsetRad: opts.yawOffsetRad ?? getGlbForwardYawOffset(filename),
      alignBottomToZero: opts.alignBottomToZero ?? true,
      scaleByHeight: opts.scaleByHeight ?? false,
      castShadow: !isSoftwareGl,
      receiveShadow: true,
      tintHex: opts.tintHex,
      envMapIntensity: 1.55,
    });
    model.position.set(opts.x, opts.y, opts.z);
    if (opts.yaw !== undefined) model.rotation.y = opts.yaw;
    group.add(model);

    if (opts.hoverAmpY || opts.spinSpeed || opts.orbitRadius) {
      hoverAnims.push({
        obj: model,
        baseX: opts.x,
        baseY: opts.y,
        baseZ: opts.z,
        phase: Math.random() * Math.PI * 2,
        ampY: opts.hoverAmpY ?? 0.35,
        spinSpeed: opts.spinSpeed,
        orbitRadius: opts.orbitRadius,
        orbitSpeed: opts.orbitSpeed,
      });
    }
    return model;
  };

  // --- 4. AMPERETEMPLES FLAGSHIP DBSBT + VERTIPORTS + SKY PATROLS ---
  void (async () => {
    const [
      dbsbtSrc,
      heliSrc,
      shuttleSrc,
      fighterSrc,
      saucerSrc,
      spaceFighterSrc,
      balloonSrc,
      biplaneSrc,
      gliderSrc,
      propPlaneSrc,
      droneSrc,
      cyberDroneSrc,
      fuelTruckSrc,
    ] = await Promise.all([
      loadGlbModel(GLB_MANIFEST.dbsbt, 'amperetemples'),
      loadGlbModel(GLB_MANIFEST.helicopter),
      loadGlbModel(GLB_MANIFEST.spaceShuttle),
      loadGlbModel(GLB_MANIFEST.jetFighter),
      loadGlbModel(GLB_MANIFEST.flyingSaucer),
      loadGlbModel(GLB_MANIFEST.spaceFighter),
      loadGlbModel(GLB_MANIFEST.hotAirBalloon),
      loadGlbModel(GLB_MANIFEST.biplane),
      loadGlbModel(GLB_MANIFEST.glider),
      loadGlbModel(GLB_MANIFEST.propPlane),
      loadGlbModel(GLB_MANIFEST.drone),
      loadGlbModel(GLB_MANIFEST.cyberDrone),
      loadGlbModel(GLB_MANIFEST.airportFuelTruck),
    ]);
    if (disposed) return;

    // Showcase DBSBT Star Cruiser from Amperetemples at Kaveri Tech Park, Bayview Vertiport & Skyhub Pad
    placeProp(dbsbtSrc, GLB_MANIFEST.dbsbt, {
      x: 180,
      y: 2.1,
      z: -150,
      targetLengthM: 7.4,
      hoverAmpY: 0.42,
      spinSpeed: 0.35,
    });
    placeProp(dbsbtSrc, GLB_MANIFEST.dbsbt, {
      x: 180,
      y: 1.5,
      z: 180,
      targetLengthM: 6.4,
      hoverAmpY: 0.25,
      spinSpeed: 0.22,
    });
    placeProp(dbsbtSrc, GLB_MANIFEST.dbsbt, {
      x: -60,
      y: 36.1,
      z: 60,
      targetLengthM: 6.2,
      hoverAmpY: 0.28,
      spinSpeed: 0.28,
    });

    // Helicopters stationed at Horizon Rooftop Pad & Sabarimala Ridge Helipad
    placeProp(heliSrc, GLB_MANIFEST.helicopter, { x: 60, y: 45.3, z: -60, yaw: 0.6, targetLengthM: 9.2 });
    placeProp(heliSrc, GLB_MANIFEST.helicopter, { x: -548, y: 23.55, z: 28, yaw: -1.1, targetLengthM: 8.8 });

    // North Rooftop Pad orbital craft + Bayview ground fuel truck
    placeProp(shuttleSrc, GLB_MANIFEST.spaceShuttle, { x: -60, y: 57.3, z: -180, yaw: 0.35, targetLengthM: 12.5 });
    placeProp(fighterSrc, GLB_MANIFEST.jetFighter, { x: -52, y: 57.3, z: -172, yaw: 0.7, targetLengthM: 9.4 });
    placeProp(fuelTruckSrc, GLB_MANIFEST.airportFuelTruck, { x: 198, y: 0.22, z: 196, yaw: -0.9 });

    // Scenic sky showcase craft circling landmarks
    placeProp(saucerSrc, GLB_MANIFEST.flyingSaucer, {
      x: 24,
      y: 88,
      z: 18,
      hoverAmpY: 1.1,
      orbitRadius: 34,
      orbitSpeed: 0.22,
      spinSpeed: 0.9,
    });
    placeProp(spaceFighterSrc, GLB_MANIFEST.spaceFighter, {
      x: 180,
      y: 66,
      z: -180,
      hoverAmpY: 0.9,
      orbitRadius: 42,
      orbitSpeed: 0.38,
    });
    placeProp(balloonSrc, GLB_MANIFEST.hotAirBalloon, {
      x: -180,
      y: 38,
      z: -24,
      hoverAmpY: 1.4,
      orbitRadius: 16,
      orbitSpeed: 0.08,
    });
    placeProp(balloonSrc, GLB_MANIFEST.hotAirBalloon, {
      x: 618,
      y: 44,
      z: 75,
      hoverAmpY: 1.6,
      orbitRadius: 20,
      orbitSpeed: 0.07,
    });
    placeProp(biplaneSrc, GLB_MANIFEST.biplane, {
      x: 470,
      y: 62,
      z: 270,
      hoverAmpY: 0.8,
      orbitRadius: 56,
      orbitSpeed: 0.28,
    });
    placeProp(gliderSrc, GLB_MANIFEST.glider, {
      x: -440,
      y: 78,
      z: 0,
      hoverAmpY: 1.2,
      orbitRadius: 48,
      orbitSpeed: 0.2,
    });
    placeProp(propPlaneSrc, GLB_MANIFEST.propPlane, {
      x: -180,
      y: 74,
      z: 190,
      hoverAmpY: 0.7,
      orbitRadius: 52,
      orbitSpeed: 0.31,
    });
    placeProp(droneSrc, GLB_MANIFEST.drone, {
      x: 0,
      y: 26,
      z: -32,
      targetLengthM: 2.8,
      hoverAmpY: 0.55,
      orbitRadius: 18,
      orbitSpeed: 0.55,
    });
    placeProp(cyberDroneSrc, GLB_MANIFEST.cyberDrone, {
      x: 180,
      y: 22,
      z: -165,
      targetLengthM: 2.6,
      hoverAmpY: 0.5,
      orbitRadius: 15,
      orbitSpeed: 0.62,
    });
  })();

  // --- 5. EXTENDED RAILWAY CORRIDOR & MOVING TRAMS ---
  void (async () => {
    const [
      bulletSrc,
      doubleSrc,
      squareSrc,
      subwaySrc,
      dieselSrc,
      dieselBoxSrc,
      freightLocoSrc,
      carContSrc,
      carFlatSrc,
      carLumberSrc,
      carTankSrc,
      connSrc,
      tramClassicSrc,
      tramModernSrc,
      greenTramSrc,
    ] = await Promise.all([
      loadGlbModel(GLB_MANIFEST.trainBullet),
      loadGlbModel(GLB_MANIFEST.trainDouble),
      loadGlbModel(GLB_MANIFEST.trainSquare),
      loadGlbModel(GLB_MANIFEST.trainSubway),
      loadGlbModel(GLB_MANIFEST.trainDiesel),
      loadGlbModel(GLB_MANIFEST.trainDieselBox),
      loadGlbModel(GLB_MANIFEST.trainLocoFreight),
      loadGlbModel(GLB_MANIFEST.trainCarContainer),
      loadGlbModel(GLB_MANIFEST.trainCarFlatbed),
      loadGlbModel(GLB_MANIFEST.trainCarLumber),
      loadGlbModel(GLB_MANIFEST.trainCarTank),
      loadGlbModel(GLB_MANIFEST.trainConnector),
      loadGlbModel(GLB_MANIFEST.tramClassic),
      loadGlbModel(GLB_MANIFEST.tramModern),
      loadGlbModel(GLB_MANIFEST.greenlineTram),
    ]);
    if (disposed) return;

    // Bullet train + double-decker coaches parked along express siding east/west of Central Station
    placeProp(bulletSrc, GLB_MANIFEST.trainBullet, { x: railX + 52, y: 0.64, z: railTrackZ - 1.6, yawOffsetRad: Math.PI / 2, targetLengthM: 17 });
    placeProp(doubleSrc, GLB_MANIFEST.trainDouble, { x: railX + 70, y: 0.64, z: railTrackZ - 1.6, yawOffsetRad: Math.PI / 2, targetLengthM: 16 });
    placeProp(squareSrc, GLB_MANIFEST.trainSquare, { x: railX - 66, y: 0.64, z: railTrackZ - 1.6, yawOffsetRad: Math.PI / 2, targetLengthM: 15.5 });
    placeProp(subwaySrc, GLB_MANIFEST.trainSubway, { x: railX - 84, y: 0.64, z: railTrackZ - 1.6, yawOffsetRad: Math.PI / 2, targetLengthM: 15.5 });

    // Freight train consist on parallel outer siding (z = railTrackZ + 7.4)
    const freightZ = railTrackZ + 7.4;
    placeProp(freightLocoSrc, GLB_MANIFEST.trainLocoFreight, { x: railX + 26, y: 0.64, z: freightZ, yawOffsetRad: Math.PI / 2, targetLengthM: 15.5 });
    placeProp(connSrc, GLB_MANIFEST.trainConnector, { x: railX + 35, y: 0.64, z: freightZ, yawOffsetRad: Math.PI / 2, targetLengthM: 2.8 });
    placeProp(carContSrc, GLB_MANIFEST.trainCarContainer, { x: railX + 44, y: 0.64, z: freightZ, yawOffsetRad: Math.PI / 2, targetLengthM: 14.5 });
    placeProp(carFlatSrc, GLB_MANIFEST.trainCarFlatbed, { x: railX + 60, y: 0.64, z: freightZ, yawOffsetRad: Math.PI / 2, targetLengthM: 14.5 });
    placeProp(carLumberSrc, GLB_MANIFEST.trainCarLumber, { x: railX + 76, y: 0.64, z: freightZ, yawOffsetRad: Math.PI / 2, targetLengthM: 14.5 });
    placeProp(carTankSrc, GLB_MANIFEST.trainCarTank, { x: railX + 92, y: 0.64, z: freightZ, yawOffsetRad: Math.PI / 2, targetLengthM: 14.5 });
    placeProp(dieselSrc, GLB_MANIFEST.trainDiesel, { x: railX - 36, y: 0.64, z: freightZ, yawOffsetRad: Math.PI / 2, targetLengthM: 15 });
    placeProp(dieselBoxSrc, GLB_MANIFEST.trainDieselBox, { x: railX - 53, y: 0.64, z: freightZ, yawOffsetRad: Math.PI / 2, targetLengthM: 15 });

    // Moving streetcar trams gliding cleanly along southern station promenade (z = 472)
    const tram1 = placeProp(greenTramSrc, GLB_MANIFEST.greenlineTram, { x: -40, y: 0.14, z: 472, yawOffsetRad: Math.PI / 2, targetLengthM: 14.5 });
    if (tram1) movingTrams.push({ obj: tram1, minX: -210, maxX: 240, dir: 1, speed: 9.2, z: 472, y: 0.14 });
    const tram2 = placeProp(tramModernSrc, GLB_MANIFEST.tramModern, { x: 140, y: 0.14, z: 476, yawOffsetRad: Math.PI / 2, targetLengthM: 14.5 });
    if (tram2) movingTrams.push({ obj: tram2, minX: -210, maxX: 240, dir: -1, speed: 8.6, z: 476, y: 0.14 });
    placeProp(tramClassicSrc, GLB_MANIFEST.tramClassic, { x: 162, y: 0.18, z: 492, yawOffsetRad: Math.PI / 2, targetLengthM: 13.5 });
  })();

  // --- 6. MOTORSPORT, SUPERCAR SHOWGROUND, SERVICES & VILLAGES ---
  void (async () => {
    const [
      grandstandSrc,
      barrierSrc,
      kartSrc,
      sprinterSrc,
      driftSrc,
      protoSrc,
      futRacerSrc,
      cyberCarSrc,
      raceCarSrc,
      wsRacerSrc,
      wsPickupSrc,
      liftSrc,
      craneSrc,
      tractorSrc,
      tractorShovelSrc,
      fireTruckSrc,
      policeTractorSrc,
      tankSrc,
      roverSrc,
      bicycleSrc,
      blacksmithSrc,
      cartSrc,
      trailerSrc,
      quadSrc,
      snowmobileSrc,
    ] = await Promise.all([
      loadGlbModel(GLB_MANIFEST.racingGrandstand),
      loadGlbModel(GLB_MANIFEST.racingBarrier),
      loadGlbModel(GLB_MANIFEST.sprintKart),
      loadGlbModel(GLB_MANIFEST.formulaSprinter),
      loadGlbModel(GLB_MANIFEST.driftCoupe),
      loadGlbModel(GLB_MANIFEST.enduranceProto),
      loadGlbModel(GLB_MANIFEST.futuristicRaceCar),
      loadGlbModel(GLB_MANIFEST.player),
      loadGlbModel(GLB_MANIFEST.raceCar),
      loadGlbModel(GLB_MANIFEST.workshopRacer),
      loadGlbModel(GLB_MANIFEST.workshopPickup),
      loadGlbModel(GLB_MANIFEST.displayLift),
      loadGlbModel(GLB_MANIFEST.towerCrane),
      loadGlbModel(GLB_MANIFEST.tractor),
      loadGlbModel(GLB_MANIFEST.tractorShovel),
      loadGlbModel(GLB_MANIFEST.fireTruck),
      loadGlbModel(GLB_MANIFEST.policeTractor),
      loadGlbModel(GLB_MANIFEST.tank),
      loadGlbModel(GLB_MANIFEST.parcelRover),
      loadGlbModel(GLB_MANIFEST.utilityBicycle),
      loadGlbModel(GLB_MANIFEST.blacksmith),
      loadGlbModel(GLB_MANIFEST.windmillCart),
      loadGlbModel(GLB_MANIFEST.campingTrailer),
      loadGlbModel(GLB_MANIFEST.quadBike),
      loadGlbModel(GLB_MANIFEST.snowmobile),
    ]);
    if (disposed) return;

    // Motorsport Showcase Plaza around Bayview (150..208, 150..204)
    placeProp(grandstandSrc, GLB_MANIFEST.racingGrandstand, { x: 180, y: 0.24, z: 146, yaw: 0, targetLengthM: 16 });
    placeProp(barrierSrc, GLB_MANIFEST.racingBarrier, { x: 162, y: 0.24, z: 152, yaw: 0, targetLengthM: 4.0 });
    placeProp(barrierSrc, GLB_MANIFEST.racingBarrier, { x: 198, y: 0.24, z: 152, yaw: 0, targetLengthM: 4.0 });
    placeProp(liftSrc, GLB_MANIFEST.displayLift, { x: 156, y: 0.24, z: 174, yaw: 0.5, targetLengthM: 4.6 });
    placeProp(cyberCarSrc, GLB_MANIFEST.player, { x: 164, y: 0.24, z: 164, yaw: -0.4 });
    placeProp(futRacerSrc, GLB_MANIFEST.futuristicRaceCar, { x: 172, y: 0.24, z: 164, yaw: -0.25 });
    placeProp(protoSrc, GLB_MANIFEST.enduranceProto, { x: 188, y: 0.24, z: 164, yaw: 0.25 });
    placeProp(driftSrc, GLB_MANIFEST.driftCoupe, { x: 196, y: 0.24, z: 164, yaw: 0.4 });
    placeProp(sprinterSrc, GLB_MANIFEST.formulaSprinter, { x: 166, y: 0.24, z: 192, yaw: 0.3 });
    placeProp(raceCarSrc, GLB_MANIFEST.raceCar, { x: 194, y: 0.24, z: 192, yaw: -0.3 });
    placeProp(wsRacerSrc, GLB_MANIFEST.workshopRacer, { x: 158, y: 0.24, z: 188, yaw: 0.8 });
    placeProp(kartSrc, GLB_MANIFEST.sprintKart, { x: 174, y: 0.24, z: 196, yaw: 0.15 });
    placeProp(wsPickupSrc, GLB_MANIFEST.workshopPickup, { x: 204, y: 0.24, z: 178, yaw: -1.1 });

    // Construction Zone heavy gear (60, -180)
    placeProp(craneSrc, GLB_MANIFEST.towerCrane, { x: 84, y: 0.24, z: -198, yaw: 0.4, scaleByHeight: true, targetLengthM: 34 });
    placeProp(tractorSrc, GLB_MANIFEST.tractor, { x: 46, y: 0.24, z: -164, yaw: 0.85 });
    placeProp(tractorShovelSrc, GLB_MANIFEST.tractorShovel, { x: 64, y: 0.24, z: -156, yaw: -0.6 });

    // Civic Parade & Fire Bay beside Secretariat (272..312, -36..-86)
    placeProp(fireTruckSrc, GLB_MANIFEST.fireTruck, { x: 278, y: 0.24, z: -34, yaw: -Math.PI / 2 });
    placeProp(policeTractorSrc, GLB_MANIFEST.policeTractor, { x: 288, y: 0.24, z: -34, yaw: -Math.PI / 2 });
    placeProp(tankSrc, GLB_MANIFEST.tank, { x: 294, y: 0.24, z: -84, yaw: Math.PI });

    // Midtown Promenade parcel rover & utility cycle + Vayalur heritage village props
    const rover = placeProp(roverSrc, GLB_MANIFEST.parcelRover, {
      x: -14,
      y: 0.24,
      z: -16,
      hoverAmpY: 0.02,
      orbitRadius: 9,
      orbitSpeed: 0.35,
    });
    void rover;
    placeProp(bicycleSrc, GLB_MANIFEST.utilityBicycle, { x: 14, y: 0.24, z: 22, yaw: 0.7 });
    placeProp(blacksmithSrc, GLB_MANIFEST.blacksmith, { x: -138, y: 0.24, z: -516, yaw: 0.4, targetLengthM: 4.5 });
    placeProp(cartSrc, GLB_MANIFEST.windmillCart, { x: -132, y: 0.24, z: -522, yaw: 1.1, targetLengthM: 3.2 });

    // Midtown Welcome GLB Supercar & Hover Showcase around Central Spire open plaza corners (clear of x=0/z=0 roads)
    placeProp(cyberCarSrc, GLB_MANIFEST.player, {
      x: -24,
      y: 0.24,
      z: -24,
      yaw: 0.72,
      hoverAmpY: 0.12,
    });
    placeProp(futRacerSrc, GLB_MANIFEST.futuristicRaceCar, {
      x: -24,
      y: 0.24,
      z: -34,
      yaw: 1.05,
    });
    placeProp(protoSrc, GLB_MANIFEST.enduranceProto, {
      x: -34,
      y: 0.24,
      z: -23,
      yaw: 0.35,
    });
    placeProp(driftSrc, GLB_MANIFEST.driftCoupe, {
      x: 24,
      y: 0.24,
      z: -24,
      yaw: -0.78,
    });
    placeProp(liftSrc, GLB_MANIFEST.displayLift, {
      x: -25,
      y: 0.24,
      z: 24,
      yaw: 0.55,
      targetLengthM: 4.4,
    });

    // Marina Beach Adventure Camp (512, 355)
    placeProp(trailerSrc, GLB_MANIFEST.campingTrailer, { x: 512, y: 0.2, z: 356, yaw: -0.65 });
    placeProp(quadSrc, GLB_MANIFEST.quadBike, { x: 518, y: 0.2, z: 362, yaw: 0.4 });
    placeProp(snowmobileSrc, GLB_MANIFEST.snowmobile, { x: 506, y: 0.2, z: 364, yaw: -0.2 });
  })();

  // --- 7. EXTENDED MARITIME FLEET & CARGO HARBOR ---
  void (async () => {
    const [
      linerSrc,
      cargoShipSrc,
      freighterSrc,
      tugSrc,
      shipLargeSrc,
      shipSmallSrc,
      houseboatSrc,
      boatFanSrc,
      boatTowSrc,
      campCanoeSrc,
      wsCanoeSrc,
      wsRowboatSrc,
      wsSailSrc,
      longshipSrc,
      subSrc,
      rideSubSrc,
      seaplaneSrc,
      buoyFlagSrc,
      portBuoySrc,
      containerSrc,
      cargoPileSrc,
      forkliftSrc,
    ] = await Promise.all([
      loadGlbModel(GLB_MANIFEST.oceanLiner),
      loadGlbModel(GLB_MANIFEST.cargoShip),
      loadGlbModel(GLB_MANIFEST.portFreighter),
      loadGlbModel(GLB_MANIFEST.portTug),
      loadGlbModel(GLB_MANIFEST.shipLarge),
      loadGlbModel(GLB_MANIFEST.shipSmall),
      loadGlbModel(GLB_MANIFEST.houseboat),
      loadGlbModel(GLB_MANIFEST.boatFan),
      loadGlbModel(GLB_MANIFEST.boatTow),
      loadGlbModel(GLB_MANIFEST.campingCanoe),
      loadGlbModel(GLB_MANIFEST.workshopCanoe),
      loadGlbModel(GLB_MANIFEST.workshopRowboat),
      loadGlbModel(GLB_MANIFEST.workshopSailboat),
      loadGlbModel(GLB_MANIFEST.vikingLongship),
      loadGlbModel(GLB_MANIFEST.submarine),
      loadGlbModel(GLB_MANIFEST.ridesSubmarine),
      loadGlbModel(GLB_MANIFEST.seaplane),
      loadGlbModel(GLB_MANIFEST.buoyFlag),
      loadGlbModel(GLB_MANIFEST.portBuoy),
      loadGlbModel(GLB_MANIFEST.cargoContainer),
      loadGlbModel(GLB_MANIFEST.cargoPile),
      loadGlbModel(GLB_MANIFEST.portForklift),
    ]);
    if (disposed) return;

    const addWaterCraft = (
      src: THREE.Group | null,
      filename: string,
      x: number,
      z: number,
      y = -0.18,
      yaw = 0,
      cruiseRadius?: number,
      cruiseSpeed?: number
    ) => {
      if (!src || disposed) return;
      const { targetLengthM } = detectGlbRole(filename);
      const { group: model } = normalizeGlbClone(src, {
        targetLengthM,
        yawOffsetRad: getGlbForwardYawOffset(filename),
        alignBottomToZero: true,
        castShadow: !isSoftwareGl,
        receiveShadow: true,
        envMapIntensity: 1.55,
      });
      model.position.set(x, y, z);
      model.rotation.y = yaw;
      group.add(model);
      floatingBoats.push({
        obj: model,
        baseY: y,
        baseRotZ: 0,
        baseRotX: 0,
        phase: Math.random() * Math.PI * 2,
        ampY: 0.14,
        ampRoll: 0.04,
        cruiseRadius,
        cruiseCenterX: x,
        cruiseCenterZ: z,
        cruiseSpeed,
      });
    };

    // Deep-sea Ocean Liner, Freighter, Cargo Ship & Submarines offshore east
    addWaterCraft(linerSrc, GLB_MANIFEST.oceanLiner, 705, 325, -0.35, 0.18);
    addWaterCraft(cargoShipSrc, GLB_MANIFEST.cargoShip, 692, 228, -0.32, -0.25);
    addWaterCraft(freighterSrc, GLB_MANIFEST.portFreighter, 682, 400, -0.3, 0.4);
    addWaterCraft(tugSrc, GLB_MANIFEST.portTug, 658, 222, -0.15, 0.8);
    addWaterCraft(shipLargeSrc, GLB_MANIFEST.shipLarge, 675, 130, -0.28, -0.4);
    addWaterCraft(shipSmallSrc, GLB_MANIFEST.shipSmall, 634, 152, -0.14, 0.6);
    addWaterCraft(longshipSrc, GLB_MANIFEST.vikingLongship, 628, 392, -0.16, 0.9, 18, 0.16);
    addWaterCraft(subSrc, GLB_MANIFEST.submarine, 666, 286, -0.85, 0.12);
    addWaterCraft(rideSubSrc, GLB_MANIFEST.ridesSubmarine, 646, 318, -0.65, -0.4);
    addWaterCraft(seaplaneSrc, GLB_MANIFEST.seaplane, 616, 228, -0.08, -0.6);

    // Azure Bay Lake (180, -108..108) Kerala houseboat & recreational craft
    addWaterCraft(houseboatSrc, GLB_MANIFEST.houseboat, 182, -24, -0.16, 0.12, 24, 0.08);
    addWaterCraft(boatFanSrc, GLB_MANIFEST.boatFan, 174, 34, -0.1, 0.9, 16, 0.24);
    addWaterCraft(campCanoeSrc, GLB_MANIFEST.campingCanoe, 196, 52, -0.08, -0.5);
    addWaterCraft(wsSailSrc, GLB_MANIFEST.workshopSailboat, 168, -68, -0.12, 0.3, 14, 0.16);

    // Calm Rameswaram / Marina shore boats & dockyard crates
    addWaterCraft(boatTowSrc, GLB_MANIFEST.boatTow, 588, 260, -0.12, 0.5);
    addWaterCraft(wsCanoeSrc, GLB_MANIFEST.workshopCanoe, 584, 356, -0.08, -0.3);
    addWaterCraft(wsRowboatSrc, GLB_MANIFEST.workshopRowboat, 588, 368, -0.08, 0.2);
    addWaterCraft(buoyFlagSrc, GLB_MANIFEST.buoyFlag, 622, 268, -0.12, 0);
    addWaterCraft(portBuoySrc, GLB_MANIFEST.portBuoy, 622, 342, -0.12, 0);

    // Harbor cargo bay near Marina Pier entrance (556..564, 274..294)
    placeProp(containerSrc, GLB_MANIFEST.cargoContainer, { x: 556, y: 0.2, z: 282, yaw: 0, targetLengthM: 6.2 });
    placeProp(cargoPileSrc, GLB_MANIFEST.cargoPile, { x: 556, y: 0.2, z: 290, yaw: 0.5, targetLengthM: 4.5 });
    placeProp(forkliftSrc, GLB_MANIFEST.portForklift, { x: 562, y: 0.2, z: 286, yaw: -1.2 });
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

    // Animate moving street trams along station promenade
    for (const tr of movingTrams) {
      tr.obj.position.x += tr.dir * tr.speed * dt;
      if (tr.obj.position.x > tr.maxX) tr.dir = -1;
      if (tr.obj.position.x < tr.minX) tr.dir = 1;
      tr.obj.rotation.y = tr.dir === 1 ? 0 : Math.PI;
    }

    // Gentle hover / orbital patrol animations for showcase aircraft, DBSBT, balloons, saucers & rovers
    for (const h of hoverAnims) {
      const t = time + h.phase;
      h.obj.position.y = h.baseY + Math.sin(t * 1.65) * h.ampY;
      if (h.spinSpeed) {
        h.obj.rotation.y += h.spinSpeed * dt;
      }
      if (h.orbitRadius && h.orbitSpeed) {
        const ang = time * h.orbitSpeed + h.phase;
        h.obj.position.x = h.baseX + Math.cos(ang) * h.orbitRadius;
        h.obj.position.z = h.baseZ + Math.sin(ang) * h.orbitRadius;
        if (!h.spinSpeed) {
          h.obj.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
        }
      }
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
