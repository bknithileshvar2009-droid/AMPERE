import * as THREE from 'three';

export interface CricketStadiumController {
  group: THREE.Group;
  update: (dt: number, time: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

function createCrowdTierTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  const palette = ['#facc15', '#ef4444', '#fde047', '#dc2626', '#38bdf8', '#f8fafc', '#f59e0b'];
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 128; col++) {
      ctx.fillStyle = palette[(row * 7 + col * 13) % palette.length];
      ctx.fillRect(col * 4 + (row % 2), row * 8 + 1, 2.8, 5.5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(14, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCricketStadium(
  centerX = 420,
  centerZ = 85,
  onBoundaryRoar?: (isSix: boolean) => void
): CricketStadiumController {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Outfield turf & striped grass rings
  const turf = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(42, 42, 0.35, 40)),
    regMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.88 }))
  );
  turf.position.set(centerX, 0.14, centerZ);
  turf.receiveShadow = true;

  const innerRing = new THREE.Mesh(
    regGeo(new THREE.RingGeometry(21.5, 22.1, 44)),
    regMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }))
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.set(centerX, 0.33, centerZ);

  const boundaryRope = new THREE.Mesh(
    regGeo(new THREE.TorusGeometry(39.4, 0.32, 8, 48)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.45 }))
  );
  boundaryRope.rotation.x = Math.PI / 2;
  boundaryRope.position.set(centerX, 0.42, centerZ);

  // 22-yard pitch + white creases
  const pitch = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(3.4, 0.12, 20.4)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xd6b27c, roughness: 0.92 }))
  );
  pitch.position.set(centerX, 0.31, centerZ);
  group.add(turf, innerRing, boundaryRope, pitch);

  // Stumps at both ends
  const stumpGeo = regGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.82, 6));
  const stumpMat = regMat(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0x713f12, emissiveIntensity: 0.3 }));
  for (const endZ of [-9.4, 9.4]) {
    for (const sx of [-0.14, 0, 0.14]) {
      const s = new THREE.Mesh(stumpGeo, stumpMat);
      s.position.set(centerX + sx, 0.78, centerZ + endZ);
      group.add(s);
    }
  }

  // Multi-tier Chepauk Bowl Stands + Layered 1,00,000+ Crowd Density Backdrop Textures
  const crowdTex = createCrowdTierTexture();
  textures.push(crowdTex);

  const standTiers: [number, number, number, number, number][] = [
    [45, 49, 7.5, 4.1, 0x1e293b], // Lower tier
    [50.5, 55.5, 8.2, 12.0, 0x172554], // Middle tier
    [56.5, 62, 8.8, 20.5, 0x0f172a], // Upper deck
  ];
  for (const [rBottom, rTop, h, yCenter, col] of standTiers) {
    const tierWall = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(rTop, rBottom, h, 36, 1, true)),
      regMat(
        new THREE.MeshStandardMaterial({
          color: col,
          map: crowdTex,
          roughness: 0.75,
          side: THREE.DoubleSide,
        })
      )
    );
    tierWall.position.set(centerX, yCenter, centerZ);
    group.add(tierWall);
  }

  // Cantilever Roof Ring
  const roofRing = new THREE.Mesh(
    regGeo(new THREE.TorusGeometry(60.2, 3.2, 8, 40)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.45, roughness: 0.38 }))
  );
  roofRing.rotation.x = Math.PI / 2;
  roofRing.scale.set(1, 1, 0.42);
  roofRing.position.set(centerX, 26.2, centerZ);
  group.add(roofRing);

  // 4 Floodlight Towers
  const steelMat = regMat(new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.4 }));
  const warmLightMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef9c3,
      emissiveIntensity: 2.2,
    })
  );
  for (const ang of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
    const fx = centerX + Math.cos(ang) * 63;
    const fz = centerZ + Math.sin(ang) * 63;
    const mast = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.68, 1.2, 38, 8)), steelMat);
    mast.position.set(fx, 19, fz);
    const bank = new THREE.Mesh(regGeo(new THREE.BoxGeometry(8.6, 4.8, 1.6)), warmLightMat);
    bank.position.set(fx, 38, fz);
    bank.lookAt(centerX, 0, centerZ);
    group.add(mast, bank);
  }

  // Giant Live LED Scoreboard ("CSK vs RCB · LIVE")
  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 512;
  sbCanvas.height = 192;
  const sbCtx = sbCanvas.getContext('2d')!;
  const sbTex = new THREE.CanvasTexture(sbCanvas);
  sbTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(sbTex);

  const sbFrame = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(20, 8.2, 0.9)),
    regMat(new THREE.MeshStandardMaterial({ color: 0x0b0f19, metalness: 0.6, roughness: 0.4 }))
  );
  sbFrame.position.set(centerX, 20.5, centerZ - 57);
  const sbScreen = new THREE.Mesh(
    regGeo(new THREE.PlaneGeometry(18.8, 7.2)),
    regMat(new THREE.MeshBasicMaterial({ map: sbTex }))
  );
  sbScreen.position.set(centerX, 20.5, centerZ - 56.45);
  group.add(sbFrame, sbScreen);

  // THREE.InstancedMesh 1,00,000+ Stadium Crowd Simulation (11,500 GPU-animated spectators in 1 draw call!)
  const CROWD_COUNT = 11520;
  const specGeo = regGeo(new THREE.BoxGeometry(0.42, 0.92, 0.28));
  specGeo.translate(0, 0.46, 0);
  const cheerTimeUniform = { value: 0 };
  const cheerBoostUniform = { value: 0 };
  const specMat = regMat(
    new THREE.MeshLambertMaterial({ color: 0xffffff })
  );
  specMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = cheerTimeUniform;
    shader.uniforms.uCheerBoost = cheerBoostUniform;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uCheerBoost;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float waveAng = atan(instanceMatrix[3][2] - ${centerZ.toFixed(1)}, instanceMatrix[3][0] - ${centerX.toFixed(1)});
        float wave = pow(max(0.0, sin(waveAng * 2.0 - uTime * 3.8)), 4.0);
        float jump = abs(sin(uTime * (4.2 + uCheerBoost * 5.0) + waveAng * 9.0)) * (0.35 + uCheerBoost * 0.75 + wave * 0.85);
        transformed.y += step(0.1, position.y) * jump;`
      );
  };

  const crowdInst = new THREE.InstancedMesh(specGeo, specMat, CROWD_COUNT);
  crowdInst.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const jerseyColors = [0xfacc15, 0xfde047, 0xef4444, 0xdc2626, 0xf59e0b, 0x38bdf8, 0xf8fafc];
  let idx = 0;
  for (let tier = 0; tier < 3; tier++) {
    const baseR = tier === 0 ? 43.2 : tier === 1 ? 49.4 : 55.6;
    const baseY = tier === 0 ? 1.2 : tier === 1 ? 8.6 : 16.8;
    const rows = 12;
    const cols = 320;
    for (let r = 0; r < rows; r++) {
      const rad = baseR + r * 0.48;
      const y = baseY + r * 0.52;
      for (let c = 0; c < cols; c++) {
        if (idx >= CROWD_COUNT) break;
        const a = (c / cols) * Math.PI * 2 + r * 0.03;
        dummy.position.set(centerX + Math.cos(a) * rad, y, centerZ + Math.sin(a) * rad);
        dummy.rotation.set(0, -a - Math.PI / 2, 0);
        dummy.updateMatrix();
        crowdInst.setMatrixAt(idx, dummy.matrix);
        // CSK Yellow dominant on East/South, RCB Red pocket on North
        const isRcbPocket = a > Math.PI * 0.85 && a < Math.PI * 1.45;
        const colHex = isRcbPocket
          ? c % 3 === 0
            ? 0xef4444
            : 0xdc2626
          : c % 7 === 0
          ? jerseyColors[(idx + r) % jerseyColors.length]
          : 0xfacc15;
        color.setHex(colHex);
        crowdInst.setColorAt(idx, color);
        idx++;
      }
    }
  }
  crowdInst.instanceMatrix.needsUpdate = true;
  if (crowdInst.instanceColor) crowdInst.instanceColor.needsUpdate = true;
  group.add(crowdInst);

  // Looping Automated 3D Cricket Players + Bat + Ball + Boundary Fireworks
  const makeCricketer = (jerseyHex: number, helmet: boolean) => {
    const p = new THREE.Group();
    const torso = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.46, 0.72, 0.28)),
      regMat(new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.7 }))
    );
    torso.position.y = 1.05;
    const legs = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.38, 0.72, 0.24)),
      regMat(new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.75 }))
    );
    legs.position.y = 0.36;
    const head = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.18, 8, 8)),
      regMat(new THREE.MeshStandardMaterial({ color: helmet ? jerseyHex : 0xc68642, roughness: 0.6 }))
    );
    head.position.y = 1.6;
    p.add(torso, legs, head);
    group.add(p);
    return p;
  };

  const batsman = makeCricketer(0xfacc15, true);
  batsman.position.set(centerX, 0.36, centerZ + 8.6);
  const batPivot = new THREE.Group();
  batPivot.position.set(0.28, 0.95, -0.2);
  const bat = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.12, 0.88, 0.06)),
    regMat(new THREE.MeshStandardMaterial({ color: 0xe7c68b, roughness: 0.6 }))
  );
  bat.position.y = -0.36;
  batPivot.add(bat);
  batsman.add(batPivot);

  const bowler = makeCricketer(0xef4444, false);
  bowler.position.set(centerX + 0.5, 0.36, centerZ - 14);

  const fielders: THREE.Group[] = [];
  const fielderSpots: [number, number][] = [
    [-16, -6],
    [18, -8],
    [-24, 14],
    [22, 18],
    [0, -28],
    [-14, 28],
  ];
  for (const [fx, fz] of fielderSpots) {
    const fl = makeCricketer(0xef4444, false);
    fl.position.set(centerX + fx, 0.36, centerZ + fz);
    fielders.push(fl);
  }

  const ballMesh = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(0.24, 10, 10)),
    regMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }))
  );
  group.add(ballMesh);

  // Fireworks burst spheres around stadium rim
  const fireworkBursts: Array<{ mesh: THREE.Mesh; life: number; vy: number }> = [];
  const fwColors = [0xfacc15, 0xff1e8e, 0x00f2ff, 0x22c55e, 0xf97316];
  for (let i = 0; i < 6; i++) {
    const fw = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(1.1, 8, 8)),
      regMat(
        new THREE.MeshBasicMaterial({
          color: fwColors[i % fwColors.length],
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );
    fw.visible = false;
    group.add(fw);
    fireworkBursts.push({ mesh: fw, life: 0, vy: 0 });
  }

  let matchCycle = 0;
  let scoreCsk = 186;
  const scoreRcb = 182;
  let oversBalls = 114;
  let eventBanner = 'DHONI ON STRIKE!';
  let shotAngle = 0.65;
  let shotIsSix = false;
  let lastScoreboardUpdate = -1;
  let boundaryAwarded = false;

  const paintScoreboard = () => {
    sbCtx.fillStyle = '#070b15';
    sbCtx.fillRect(0, 0, 512, 192);
    sbCtx.fillStyle = '#facc15';
    sbCtx.fillRect(0, 0, 512, 14);
    sbCtx.fillStyle = '#ef4444';
    sbCtx.fillRect(256, 0, 256, 14);

    sbCtx.fillStyle = '#facc15';
    sbCtx.font = 'bold 24px Oxanium, sans-serif';
    sbCtx.textAlign = 'left';
    sbCtx.fillText(`CSK  ${scoreCsk}/3`, 24, 62);

    sbCtx.fillStyle = '#f87171';
    sbCtx.textAlign = 'right';
    sbCtx.fillText(`RCB  ${scoreRcb}/6`, 488, 62);

    const ov = `${Math.floor(oversBalls / 6)}.${oversBalls % 6} OVERS`;
    sbCtx.fillStyle = '#38bdf8';
    sbCtx.textAlign = 'center';
    sbCtx.font = 'bold 22px Oxanium, sans-serif';
    sbCtx.fillText(`CSK vs RCB · LIVE · ${ov}`, 256, 108);

    sbCtx.fillStyle = cheerBoostUniform.value > 0.2 ? '#ff1e8e' : '#f8fafc';
    sbCtx.font = 'bold 30px Oxanium, sans-serif';
    sbCtx.fillText(eventBanner, 256, 158);
    sbTex.needsUpdate = true;
  };
  paintScoreboard();

  const triggerFireworks = (isSix: boolean) => {
    fireworkBursts.forEach((b, i) => {
      const ang = (i / fireworkBursts.length) * Math.PI * 2 + Math.random() * 0.4;
      b.mesh.position.set(centerX + Math.cos(ang) * 44, 24 + (i % 3) * 4, centerZ + Math.sin(ang) * 44);
      b.life = isSix ? 1.8 : 1.1;
      b.vy = 4 + Math.random() * 3;
      b.mesh.visible = true;
    });
  };

  const update = (dt: number, time: number, playerPos: THREE.Vector3) => {
    const dist = Math.hypot(playerPos.x - centerX, playerPos.z - centerZ);
    cheerTimeUniform.value = time;
    cheerBoostUniform.value = Math.max(0, cheerBoostUniform.value - dt * 0.35);

    // Skip detailed simulation if player is far across the map
    if (dist > 280) return;

    matchCycle += dt;
    if (matchCycle >= 7.5) {
      matchCycle = 0;
      boundaryAwarded = false;
      shotAngle = (Math.random() - 0.5) * 2.2;
      shotIsSix = Math.random() < 0.45;
      oversBalls = Math.min(120, oversBalls + 1);
      if (oversBalls >= 120) {
        oversBalls = 108;
        scoreCsk = 178;
      }
      eventBanner = 'BOWLER RUNNING IN...';
      paintScoreboard();
    }

    if (matchCycle < 2.2) {
      // Bowler run-up
      const t = matchCycle / 2.2;
      bowler.position.set(centerX + 0.45, 0.36, centerZ - 16 + t * 6.8);
      batPivot.rotation.x = 0.25;
      ballMesh.position.copy(bowler.position).add(new THREE.Vector3(0.25, 1.35, 0.2));
    } else if (matchCycle < 3.1) {
      // Delivery to batsman
      const t = (matchCycle - 2.2) / 0.9;
      ballMesh.position.set(
        centerX + THREE.MathUtils.lerp(0.35, 0, t),
        0.5 + Math.sin(t * Math.PI) * 1.1,
        centerZ + THREE.MathUtils.lerp(-9.2, 8.2, t)
      );
      batPivot.rotation.x = THREE.MathUtils.lerp(0.25, -1.3, Math.max(0, t - 0.7) * 3.3);
    } else {
      // Ball hit to boundary or six + fielder chase!
      const t = Math.min(1, (matchCycle - 3.1) / 2.4);
      const reach = shotIsSix ? 43 : 39.2;
      const height = shotIsSix ? Math.sin(t * Math.PI) * 14.5 : Math.sin(t * Math.PI) * 3.8;
      const bx = centerX + Math.sin(shotAngle) * reach * t;
      const bz = centerZ + 8.2 - Math.cos(shotAngle) * reach * t;
      ballMesh.position.set(bx, 0.55 + height, bz);
      batPivot.rotation.x = -0.35;

      // Nearest fielder chases ball
      const chaser = fielders[0];
      chaser.position.x = THREE.MathUtils.damp(chaser.position.x, bx, 2.5, dt);
      chaser.position.z = THREE.MathUtils.damp(chaser.position.z, bz, 2.5, dt);

      if (t > 0.62 && !boundaryAwarded) {
        boundaryAwarded = true;
        const runs = shotIsSix ? 6 : 4;
        scoreCsk += runs;
        cheerBoostUniform.value = 1.0;
        eventBanner = shotIsSix ? 'MAXIMUM SIX! · 6 RUNS!' : 'CRACKING FOUR! · BOUNDARY!';
        paintScoreboard();
        triggerFireworks(shotIsSix);
        if (dist < 165 && onBoundaryRoar) {
          onBoundaryRoar(shotIsSix);
        }
      }
    }

    // Update fireworks
    for (const fw of fireworkBursts) {
      if (fw.life > 0) {
        fw.life -= dt;
        fw.mesh.position.y += fw.vy * dt;
        const s = 1 + (1.8 - fw.life) * 3.8;
        fw.mesh.scale.setScalar(s);
        (fw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, fw.life * 0.65);
        if (fw.life <= 0) fw.mesh.visible = false;
      }
    }

    if (Math.floor(time) !== lastScoreboardUpdate && Math.floor(time) % 3 === 0) {
      lastScoreboardUpdate = Math.floor(time);
      paintScoreboard();
    }
  };

  return {
    group,
    update,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
