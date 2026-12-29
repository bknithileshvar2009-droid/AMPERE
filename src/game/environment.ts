import * as THREE from 'three';
import { WeatherMode } from './types';

export interface EnvironmentSystem {
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  skyMesh: THREE.Mesh;
  stars: THREE.Points;
  rainLines: THREE.LineSegments;
  lightningBolts: THREE.LineSegments;
  update: (params: {
    dt: number;
    time: number;
    timeOfDay: number;
    weather: WeatherMode;
    focusPos: THREE.Vector3;
    carVel?: THREE.Vector3;
    onThunder?: () => void;
  }) => { nightFactor: number; wetFactor: number; exposure: number; lightningFlash: number };
  setShadowRange: (range: number, enabled: boolean, mapSize?: number) => void;
  setFogScale: (scale: number) => void;
  setEffectsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

const _skyTop = new THREE.Color();
const _skyHorizon = new THREE.Color();
const _sunColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _slateTop = new THREE.Color();
const _slateBot = new THREE.Color();
const _zeroVel = new THREE.Vector3();

function createSplashRingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 6, 32, 32, 30);
  grad.addColorStop(0, 'rgba(210, 232, 255, 0)');
  grad.addColorStop(0.62, 'rgba(215, 236, 255, 0.72)');
  grad.addColorStop(0.84, 'rgba(180, 220, 255, 0.35)');
  grad.addColorStop(1, 'rgba(180, 220, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createEnvironment(scene: THREE.Scene, isSoftwareGl: boolean): EnvironmentSystem {
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x1f4e8c) },
    bottomColor: { value: new THREE.Color(0xc8dcf0) },
    sunDir: { value: new THREE.Vector3(0.4, 0.5, -0.6).normalize() },
    sunColor: { value: new THREE.Color(0xfff0d0) },
    nightFactor: { value: 0.0 },
    cloudCover: { value: 0.25 },
    time: { value: 0.0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform float nightFactor;
      uniform float cloudCover;
      uniform float time;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(bottomColor, topColor, pow(h, 0.56));

        float sDot = max(dot(dir, normalize(sunDir)), 0.0);
        float sunVis = (1.0 - nightFactor * 0.78) * (1.0 - cloudCover * 0.65);
        float horizonGlow = pow(1.0 - h, 4.0) * pow(sDot, 2.2) * (1.0 - nightFactor * 0.85);
        float halo = pow(sDot, 10.0) * sunVis;
        float disc = smoothstep(0.9985, 0.9996, sDot) * (1.0 - cloudCover * 0.85) * (1.0 - nightFactor * 0.65);
        col += sunColor * (halo * 0.42 + disc * 1.65 + horizonGlow * 0.48);

        // Crisp moon disc & cool atmospheric halo at night
        vec3 moonDir = normalize(vec3(-sunDir.x, max(0.32, abs(sunDir.y) + 0.2), -sunDir.z));
        float mDot = max(dot(dir, moonDir), 0.0);
        float moonHalo = pow(mDot, 28.0) * nightFactor * (1.0 - cloudCover * 0.7);
        float moonDisc = smoothstep(0.9988, 0.9994, mDot) * nightFactor * (1.0 - cloudCover * 0.82);
        col += vec3(0.76, 0.86, 1.0) * (moonHalo * 0.35 + moonDisc * 1.25);

        // Soft drifting procedural cloud deck with storm & dusk rim lighting
        if (dir.y > 0.02) {
          vec2 uv = dir.xz / (dir.y + 0.18) * 1.6 + vec2(time * 0.015, time * 0.007);
          float n = fbm(uv);
          float threshold = mix(0.66, 0.25, cloudCover);
          float alpha = smoothstep(threshold, threshold + 0.28, n) * smoothstep(0.02, 0.22, dir.y);
          vec3 cloudLight = mix(vec3(0.96, 0.97, 1.0), vec3(0.11, 0.15, 0.23), nightFactor);
          cloudLight = mix(cloudLight, sunColor * 1.12, pow(sDot, 4.0) * 0.72 * (1.0 - nightFactor));
          cloudLight = mix(cloudLight, vec3(0.36, 0.41, 0.50) * (1.0 - nightFactor * 0.65), cloudCover * 0.64);
          col = mix(col, cloudLight, alpha * (0.48 + cloudCover * 0.46));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(980, 28, 16), skyMat);
  scene.add(skyMesh);

  const starCount = 520;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.92 + 0.06);
    const r = 880;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe6f0ff,
    size: 2.2,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Cool blue sky + warm asphalt ground bounce
  const hemiLight = new THREE.HemisphereLight(0x8ec0f2, 0x4d453d, 1.02);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.32);
  sunLight.position.set(120, 140, 80);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = isSoftwareGl ? 512 : 1024;
  sunLight.shadow.mapSize.height = isSoftwareGl ? 512 : 1024;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 360;
  const d = 88;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.022;
  sunLight.shadow.radius = 2.6;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Opposing non-shadow-casting cool/warm rim fill light
  const rimLight = new THREE.DirectionalLight(0x94c2f2, 0.58);
  rimLight.position.set(-90, 68, -80);
  rimLight.castShadow = false;
  scene.add(rimLight);
  scene.add(rimLight.target);

  scene.fog = new THREE.FogExp2(0x9fb8d4, 0.0014);

  // Dynamic monsoon rain streaks (thin, fast, angled with wind + car speed)
  const maxDrops = 1320;
  const rainPositions = new Float32Array(maxDrops * 6);
  const rainOffsets = new Float32Array(maxDrops * 3);
  for (let i = 0; i < maxDrops; i++) {
    rainOffsets[i * 3] = (Math.random() - 0.5) * 92;
    rainOffsets[i * 3 + 1] = Math.random() * 48;
    rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 92;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbe2fa,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);

  // Ground rain splash ripples (single Points draw call near player during rain/storm)
  const splashCount = 180;
  const splashPos = new Float32Array(splashCount * 3);
  const splashOffsets = new Float32Array(splashCount * 3);
  for (let i = 0; i < splashCount; i++) {
    splashOffsets[i * 3] = (Math.random() - 0.5) * 68;
    splashOffsets[i * 3 + 1] = Math.random();
    splashOffsets[i * 3 + 2] = (Math.random() - 0.5) * 68;
  }
  const splashTex = createSplashRingTexture();
  const splashGeo = new THREE.BufferGeometry();
  splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
  const splashMat = new THREE.PointsMaterial({
    map: splashTex,
    color: 0xd9ecff,
    size: 0.85,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const splashPoints = new THREE.Points(splashGeo, splashMat);
  splashPoints.frustumCulled = false;
  splashPoints.visible = false;
  scene.add(splashPoints);

  // Electric storm branching 3D lightning bolt geometry (main trunk + 2 forks = 18 segments)
  const boltSegmentCount = 20;
  const boltPositions = new Float32Array(boltSegmentCount * 6);
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPositions, 3));
  const boltMat = new THREE.LineBasicMaterial({
    color: 0xd8f0ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const lightningBolts = new THREE.LineSegments(boltGeo, boltMat);
  lightningBolts.frustumCulled = false;
  lightningBolts.visible = false;
  scene.add(lightningBolts);

  const rebuildLightningBolt = (cx: number, cz: number) => {
    const angle = Math.random() * Math.PI * 2;
    const dist = 160 + Math.random() * 160;
    const baseX = cx + Math.cos(angle) * dist;
    const baseZ = cz + Math.sin(angle) * dist;
    let curX = baseX;
    let curY = 230;
    let curZ = baseZ;
    let segIdx = 0;

    // 12 main descending jagged sky-to-horizon segments
    const mainSegs = 12;
    let forkOriginX = baseX;
    let forkOriginY = 160;
    let forkOriginZ = baseZ;
    for (let i = 0; i < mainSegs; i++) {
      const nextY = 230 - ((i + 1) / mainSegs) * 218;
      const nextX = curX + (Math.random() - 0.5) * 32;
      const nextZ = curZ + (Math.random() - 0.5) * 32;
      const base = segIdx * 6;
      boltPositions[base] = curX;
      boltPositions[base + 1] = curY;
      boltPositions[base + 2] = curZ;
      boltPositions[base + 3] = nextX;
      boltPositions[base + 4] = nextY;
      boltPositions[base + 5] = nextZ;
      segIdx++;
      if (i === 4) {
        forkOriginX = nextX;
        forkOriginY = nextY;
        forkOriginZ = nextZ;
      }
      curX = nextX;
      curY = nextY;
      curZ = nextZ;
    }

    // 2 jagged secondary fork branches
    let fx = forkOriginX;
    let fy = forkOriginY;
    let fz = forkOriginZ;
    const forkDirX = (Math.random() > 0.5 ? 1 : -1) * (14 + Math.random() * 14);
    const forkDirZ = (Math.random() - 0.5) * 22;
    for (let j = 0; j < 4; j++) {
      const nx = fx + forkDirX * 0.75 + (Math.random() - 0.5) * 14;
      const ny = fy - 24 - Math.random() * 12;
      const nz = fz + forkDirZ * 0.75 + (Math.random() - 0.5) * 14;
      const base = segIdx * 6;
      boltPositions[base] = fx;
      boltPositions[base + 1] = fy;
      boltPositions[base + 2] = fz;
      boltPositions[base + 3] = nx;
      boltPositions[base + 4] = ny;
      boltPositions[base + 5] = nz;
      segIdx++;
      fx = nx;
      fy = ny;
      fz = nz;
    }

    let fx2 = forkOriginX + (Math.random() - 0.5) * 12;
    let fy2 = forkOriginY - 22;
    let fz2 = forkOriginZ + (Math.random() - 0.5) * 12;
    for (let j = 0; j < 4; j++) {
      const nx = fx2 - forkDirX * 0.6 + (Math.random() - 0.5) * 14;
      const ny = fy2 - 20 - Math.random() * 12;
      const nz = fz2 - forkDirZ * 0.6 + (Math.random() - 0.5) * 14;
      const base = segIdx * 6;
      boltPositions[base] = fx2;
      boltPositions[base + 1] = fy2;
      boltPositions[base + 2] = fz2;
      boltPositions[base + 3] = nx;
      boltPositions[base + 4] = ny;
      boltPositions[base + 5] = nz;
      segIdx++;
      fx2 = nx;
      fy2 = ny;
      fz2 = nz;
    }
    boltGeo.attributes.position.needsUpdate = true;
  };

  let nextLightningTimer = 3.2 + Math.random() * 6.5;
  let lightningTimer = 0;
  let lightningFlash = 0;
  let smoothWet = 0;
  let smoothCloud = 0.2;
  let fogScale = 1.0;
  let effectsEnabled = true;

  const setShadowRange = (range: number, enabled: boolean, mapSize?: number) => {
    sunLight.castShadow = enabled && !isSoftwareGl;
    sunLight.shadow.camera.left = -range;
    sunLight.shadow.camera.right = range;
    sunLight.shadow.camera.top = range;
    sunLight.shadow.camera.bottom = -range;
    sunLight.shadow.camera.updateProjectionMatrix();
    if (mapSize && !isSoftwareGl && sunLight.shadow.mapSize.width !== mapSize) {
      sunLight.shadow.mapSize.set(mapSize, mapSize);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
    sunLight.shadow.needsUpdate = true;
  };

  const setFogScale = (scale: number) => {
    fogScale = Math.max(0.55, Math.min(1.5, scale));
  };

  const setEffectsEnabled = (enabled: boolean) => {
    effectsEnabled = enabled;
    stars.visible = enabled;
    rimLight.visible = enabled;
    if (!enabled) {
      rainLines.visible = false;
      splashPoints.visible = false;
      lightningBolts.visible = false;
    }
  };

  const update: EnvironmentSystem['update'] = ({
    dt,
    time,
    timeOfDay,
    weather,
    focusPos,
    carVel = _zeroVel,
    onThunder,
  }) => {
    const sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);
    const sunCos = Math.cos(sunAngle);

    const dayFactor = THREE.MathUtils.smoothstep(sunElev, -0.05, 0.35);
    const sunsetFactor = Math.exp(-Math.pow((sunElev - 0.08) / 0.16, 2));
    const nightFactor = 1 - THREE.MathUtils.smoothstep(sunElev, -0.22, 0.14);

    const rainAmt =
      weather === 'clear' ? 0 : weather === 'cloudy' ? 0.34 : weather === 'rain' ? 0.72 : 1.0;
    const targetCloud =
      weather === 'clear' ? 0.22 : weather === 'cloudy' ? 0.72 : weather === 'rain' ? 0.86 : 0.97;
    smoothCloud = THREE.MathUtils.damp(smoothCloud, targetCloud, 0.9, dt);
    const targetWet = weather === 'rain' || weather === 'storm' ? 1 : 0;
    smoothWet = THREE.MathUtils.damp(smoothWet, targetWet, 1.4, dt);

    // Multi-pulse electric storm lightning envelope
    if (weather === 'storm') {
      nextLightningTimer -= dt;
      if (nextLightningTimer <= 0) {
        lightningTimer = 0.55;
        nextLightningTimer = 3.8 + Math.random() * 7.2;
        rebuildLightningBolt(focusPos.x, focusPos.z);
        if (onThunder) onThunder();
      }
    } else {
      lightningTimer = Math.max(0, lightningTimer - dt * 2.5);
    }

    if (lightningTimer > 0) {
      lightningTimer = Math.max(0, lightningTimer - dt);
      const t = lightningTimer;
      // Double-strike electric flicker curve
      const pulse1 = Math.exp(-Math.pow((0.5 - t) * 14, 2));
      const pulse2 = Math.exp(-Math.pow((0.28 - t) * 16, 2)) * 0.82;
      lightningFlash = Math.min(1.0, Math.max(pulse1, pulse2));
    } else {
      lightningFlash = Math.max(0, lightningFlash - dt * 5.0);
    }

    lightningBolts.visible = effectsEnabled && lightningFlash > 0.08;
    if (lightningBolts.visible) {
      boltMat.opacity = Math.min(1, lightningFlash * 1.15);
    }

    _skyTop.setRGB(
      THREE.MathUtils.lerp(0.03, 0.16, dayFactor) + sunsetFactor * 0.14,
      THREE.MathUtils.lerp(0.05, 0.39, dayFactor) + sunsetFactor * 0.06,
      THREE.MathUtils.lerp(0.11, 0.74, dayFactor) - sunsetFactor * 0.1
    );
    _skyHorizon.setRGB(
      THREE.MathUtils.lerp(0.06, 0.68, dayFactor) + sunsetFactor * 0.36,
      THREE.MathUtils.lerp(0.08, 0.78, dayFactor) + sunsetFactor * 0.08,
      THREE.MathUtils.lerp(0.16, 0.9, dayFactor) - sunsetFactor * 0.34
    );

    if (rainAmt > 0) {
      const dark = weather === 'storm' ? 0.28 : weather === 'rain' ? 0.56 : 0.78;
      _slateTop.setRGB(0.12, 0.15, 0.22).multiplyScalar(dayFactor * dark + 0.34);
      _slateBot.setRGB(0.26, 0.31, 0.39).multiplyScalar(dayFactor * dark + 0.34);
      _skyTop.lerp(_slateTop, rainAmt * 0.8);
      _skyHorizon.lerp(_slateBot, rainAmt * 0.8);
    }

    if (lightningFlash > 0) {
      _skyTop.offsetHSL(0, 0, 0);
      _skyTop.addScalar(lightningFlash * 0.38);
      _skyHorizon.addScalar(lightningFlash * 0.5);
    }

    skyUniforms.topColor.value.copy(_skyTop);
    skyUniforms.bottomColor.value.copy(_skyHorizon);
    skyUniforms.nightFactor.value = nightFactor;
    skyUniforms.cloudCover.value = smoothCloud;
    skyUniforms.time.value = time;

    const sx = sunCos * 180;
    const sy = Math.max(sunElev * 165, -40);
    const sz = -105;
    skyUniforms.sunDir.value.set(sx, Math.max(sy, -10), sz).normalize();

    _sunColor.setRGB(
      1.0,
      THREE.MathUtils.lerp(0.62, 0.96, THREE.MathUtils.clamp((sunElev + 0.05) * 2.5, 0, 1)),
      THREE.MathUtils.lerp(0.38, 0.9, THREE.MathUtils.clamp((sunElev + 0.05) * 2.5, 0, 1))
    );
    skyUniforms.sunColor.value.copy(_sunColor);

    const activeElev = sunElev >= -0.05 ? sunElev : 0.55;
    const dirX = sunElev >= -0.05 ? sunCos : -0.45;
    const dirZ = sunElev >= -0.05 ? -0.65 : 0.62;
    // Texel-snapped shadow target centered on player car
    const halfRange = sunLight.shadow.camera.right || 88;
    const mapRes = sunLight.shadow.mapSize.width || 1024;
    const texelSize = (halfRange * 2) / mapRes;
    const snapX = Math.round(focusPos.x / texelSize) * texelSize;
    const snapZ = Math.round(focusPos.z / texelSize) * texelSize;
    sunLight.position.set(
      snapX + dirX * 140,
      focusPos.y + Math.max(24, activeElev * 165),
      snapZ + dirZ * 140
    );
    sunLight.target.position.set(snapX, focusPos.y, snapZ);

    if (sunElev >= -0.05) {
      sunLight.color.copy(_sunColor);
      sunLight.intensity =
        (THREE.MathUtils.lerp(0.68, 2.38, dayFactor) + sunsetFactor * 0.62) *
          (1 - rainAmt * 0.52) +
        lightningFlash * 3.1;
    } else {
      sunLight.color.setHex(0x9ec5ff);
      sunLight.intensity = 0.62 * (1 - rainAmt * 0.35) + lightningFlash * 3.4;
    }
    if (lightningFlash > 0.25) {
      sunLight.color.lerp(new THREE.Color(0xc7e4ff), lightningFlash * 0.85);
    }

    // Cool blue sky bounce + warm asphalt ground bounce
    _hemiSky.copy(_skyTop).lerp(_skyHorizon, 0.45);
    _hemiGround.setHex(nightFactor > 0.5 ? 0x161b24 : 0x4d453d);
    hemiLight.color.copy(_hemiSky);
    hemiLight.groundColor.copy(_hemiGround);
    hemiLight.intensity = THREE.MathUtils.lerp(0.62, 1.1, dayFactor) + lightningFlash * 1.15;

    rimLight.position.set(
      focusPos.x - dirX * 110,
      focusPos.y + 62,
      focusPos.z - dirZ * 110
    );
    rimLight.target.position.copy(focusPos);
    rimLight.color.setHex(nightFactor > 0.5 ? 0x4b79b8 : sunsetFactor > 0.35 ? 0x9bbce6 : 0xa6cbef);
    rimLight.intensity =
      (nightFactor > 0.5 ? 0.42 : THREE.MathUtils.lerp(0.38, 0.72, dayFactor) + sunsetFactor * 0.22) *
      (1 - rainAmt * 0.25);

    _fogColor.copy(_skyHorizon);
    const fog = scene.fog as THREE.FogExp2;
    fog.color.copy(_fogColor);
    const baseDensity = (0.00105 + nightFactor * 0.0004) * fogScale;
    fog.density =
      baseDensity +
      (weather === 'cloudy' ? 0.00045 : weather === 'rain' ? 0.00115 : weather === 'storm' ? 0.0022 : 0);

    skyMesh.position.set(focusPos.x, 0, focusPos.z);
    stars.position.set(focusPos.x, 0, focusPos.z);
    starMat.opacity = effectsEnabled
      ? Math.max(
          0,
          nightFactor * (1 - smoothCloud * 0.88) * (0.78 + Math.sin(time * 0.8) * 0.1)
        )
      : 0;

    if (!effectsEnabled || weather === 'clear' || weather === 'cloudy') {
      rainLines.visible = false;
      splashPoints.visible = false;
    } else {
      const isStorm = weather === 'storm';
      const activeDrops = isStorm ? maxDrops : 760;
      rainGeo.setDrawRange(0, activeDrops * 2);
      rainLines.visible = true;
      rainMat.opacity = isStorm ? 0.56 : 0.36;

      const fallSpeed = isStorm ? 58 : 40;
      const streakTime = isStorm ? 0.056 : 0.048;
      // Gusty monsoon wind + apparent horizontal shear from player car speed
      const gustX = isStorm ? 8.5 + Math.sin(time * 1.9) * 4.5 : 2.6 + Math.sin(time * 0.8) * 1.1;
      const gustZ = isStorm ? 3.2 + Math.cos(time * 1.4) * 3.0 : 0.8;
      const relVx = gustX - carVel.x * 0.85;
      const relVz = gustZ - carVel.z * 0.85;
      const dxStreak = relVx * streakTime;
      const dyStreak = fallSpeed * streakTime;
      const dzStreak = relVz * streakTime;

      const posArr = rainGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < activeDrops; i++) {
        const idx = i * 3;
        let ox = rainOffsets[idx] + relVx * dt * 0.55;
        let oy = rainOffsets[idx + 1] - fallSpeed * dt;
        let oz = rainOffsets[idx + 2] + relVz * dt * 0.55;
        if (oy < 0) oy += 48;
        if (ox > 46) ox -= 92;
        else if (ox < -46) ox += 92;
        if (oz > 46) oz -= 92;
        else if (oz < -46) oz += 92;
        rainOffsets[idx] = ox;
        rainOffsets[idx + 1] = oy;
        rainOffsets[idx + 2] = oz;

        const rx = focusPos.x + ox;
        const wy = Math.max(0, focusPos.y - 14) + oy;
        const rz = focusPos.z + oz;

        const base = i * 6;
        posArr[base] = rx;
        posArr[base + 1] = wy;
        posArr[base + 2] = rz;
        posArr[base + 3] = rx - dxStreak;
        posArr[base + 4] = wy - dyStreak;
        posArr[base + 5] = rz - dzStreak;
      }
      rainGeo.attributes.position.needsUpdate = true;

      // Ground rain splashes near player car
      splashPoints.visible = true;
      splashMat.opacity = isStorm ? 0.52 : 0.32;
      splashMat.size = isStorm ? 0.98 + Math.sin(time * 24) * 0.14 : 0.72;
      const sArr = splashGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < splashCount; i++) {
        const si = i * 3;
        splashOffsets[si + 1] -= dt * (isStorm ? 3.8 : 2.6);
        if (splashOffsets[si + 1] <= 0) {
          splashOffsets[si] = (Math.random() - 0.5) * 66;
          splashOffsets[si + 1] = 0.7 + Math.random() * 0.5;
          splashOffsets[si + 2] = (Math.random() - 0.5) * 66;
        }
        sArr[si] = focusPos.x + splashOffsets[si];
        sArr[si + 1] = 0.14;
        sArr[si + 2] = focusPos.z + splashOffsets[si + 2];
      }
      splashGeo.attributes.position.needsUpdate = true;
    }

    // Tuned ACESFilmic exposure baseline around 1.15
    const exposure =
      (nightFactor > 0.5
        ? THREE.MathUtils.lerp(1.15, 1.2, nightFactor)
        : sunsetFactor > 0.25
        ? THREE.MathUtils.lerp(1.14, 1.18, sunsetFactor)
        : 1.15) +
      lightningFlash * 0.16;

    return { nightFactor, wetFactor: smoothWet, exposure, lightningFlash };
  };

  return {
    sunLight,
    rimLight,
    hemiLight,
    skyMesh,
    stars,
    rainLines,
    lightningBolts,
    update,
    setShadowRange,
    setFogScale,
    setEffectsEnabled,
    dispose: () => {
      skyMesh.geometry.dispose();
      skyMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      splashGeo.dispose();
      splashMat.dispose();
      splashTex.dispose();
      boltGeo.dispose();
      boltMat.dispose();
    },
  };
}
