import * as THREE from 'three';
import { WeatherMode } from './types';

export interface EnvironmentSystem {
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  skyMesh: THREE.Mesh;
  stars: THREE.Points;
  rainLines: THREE.LineSegments;
  update: (params: {
    dt: number;
    time: number;
    timeOfDay: number;
    weather: WeatherMode;
    focusPos: THREE.Vector3;
    onThunder?: () => void;
  }) => { nightFactor: number; wetFactor: number; exposure: number };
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
        vec3 col = mix(bottomColor, topColor, pow(h, 0.58));

        float sDot = max(dot(dir, normalize(sunDir)), 0.0);
        float sunVis = (1.0 - nightFactor * 0.78) * (1.0 - cloudCover * 0.65);
        float horizonGlow = pow(1.0 - h, 4.0) * pow(sDot, 2.2) * (1.0 - nightFactor * 0.85);
        float halo = pow(sDot, 10.0) * sunVis;
        float disc = smoothstep(0.9985, 0.9996, sDot) * (1.0 - cloudCover * 0.85) * (1.0 - nightFactor * 0.65);
        col += sunColor * (halo * 0.42 + disc * 1.65 + horizonGlow * 0.48);

        // Subtle crisp moon disc & atmospheric halo at night
        vec3 moonDir = normalize(vec3(-sunDir.x, max(0.32, abs(sunDir.y) + 0.2), -sunDir.z));
        float mDot = max(dot(dir, moonDir), 0.0);
        float moonHalo = pow(mDot, 28.0) * nightFactor * (1.0 - cloudCover * 0.7);
        float moonDisc = smoothstep(0.9988, 0.9994, mDot) * nightFactor * (1.0 - cloudCover * 0.82);
        col += vec3(0.76, 0.86, 1.0) * (moonHalo * 0.35 + moonDisc * 1.25);

        // Soft drifting procedural cloud deck with golden-hour rim lighting
        if (dir.y > 0.03) {
          vec2 uv = dir.xz / (dir.y + 0.18) * 1.6 + vec2(time * 0.012, time * 0.005);
          float n = fbm(uv);
          float threshold = mix(0.66, 0.28, cloudCover);
          float alpha = smoothstep(threshold, threshold + 0.28, n) * smoothstep(0.03, 0.22, dir.y);
          vec3 cloudLight = mix(vec3(0.96, 0.97, 1.0), vec3(0.11, 0.15, 0.23), nightFactor);
          cloudLight = mix(cloudLight, sunColor * 1.12, pow(sDot, 4.0) * 0.72 * (1.0 - nightFactor));
          cloudLight = mix(cloudLight, vec3(0.42, 0.47, 0.56) * (1.0 - nightFactor * 0.65), cloudCover * 0.6);
          col = mix(col, cloudLight, alpha * (0.48 + cloudCover * 0.44));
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

  const hemiLight = new THREE.HemisphereLight(0x88b4e6, 0x3b4048, 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.3);
  sunLight.position.set(120, 140, 80);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = isSoftwareGl ? 512 : 2048;
  sunLight.shadow.mapSize.height = isSoftwareGl ? 512 : 2048;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 420;
  const d = 110;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  sunLight.shadow.radius = 2.6;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Opposing non-shadow-casting cool/warm rim fill light to carve shadow-side buildings
  const rimLight = new THREE.DirectionalLight(0x8cb8e8, 0.55);
  rimLight.position.set(-90, 68, -80);
  rimLight.castShadow = false;
  scene.add(rimLight);
  scene.add(rimLight.target);

  scene.fog = new THREE.FogExp2(0x9fb8d4, 0.0014);

  const dropCount = 960;
  const rainPositions = new Float32Array(dropCount * 6);
  const rainOffsets = new Float32Array(dropCount * 3);
  for (let i = 0; i < dropCount; i++) {
    rainOffsets[i * 3] = (Math.random() - 0.5) * 86;
    rainOffsets[i * 3 + 1] = Math.random() * 48;
    rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 86;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xc2d8ee,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);

  let nextLightningTimer = 4 + Math.random() * 8;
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
    if (!enabled) rainLines.visible = false;
  };

  const update: EnvironmentSystem['update'] = ({
    dt,
    time,
    timeOfDay,
    weather,
    focusPos,
    onThunder,
  }) => {
    const sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);
    const sunCos = Math.cos(sunAngle);

    const dayFactor = THREE.MathUtils.smoothstep(sunElev, -0.05, 0.35);
    const sunsetFactor = Math.exp(-Math.pow((sunElev - 0.08) / 0.16, 2));
    const nightFactor = 1 - THREE.MathUtils.smoothstep(sunElev, -0.22, 0.14);

    const rainAmt =
      weather === 'clear' ? 0 : weather === 'cloudy' ? 0.32 : weather === 'rain' ? 0.68 : 1.0;
    const targetCloud =
      weather === 'clear' ? 0.22 : weather === 'cloudy' ? 0.72 : weather === 'rain' ? 0.85 : 0.96;
    smoothCloud = THREE.MathUtils.damp(smoothCloud, targetCloud, 0.9, dt);
    const targetWet = weather === 'rain' || weather === 'storm' ? 1 : 0;
    smoothWet = THREE.MathUtils.damp(smoothWet, targetWet, 1.4, dt);

    if (weather === 'storm') {
      nextLightningTimer -= dt;
      if (nextLightningTimer <= 0) {
        lightningFlash = 1.0;
        nextLightningTimer = 5 + Math.random() * 9;
        if (onThunder) onThunder();
      }
    }
    lightningFlash = Math.max(0, lightningFlash - dt * 3.8);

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
      const dark = weather === 'storm' ? 0.3 : weather === 'rain' ? 0.56 : 0.78;
      const slateTop = new THREE.Color(0.13, 0.16, 0.22).multiplyScalar(dayFactor * dark + 0.35);
      const slateBot = new THREE.Color(0.28, 0.32, 0.39).multiplyScalar(dayFactor * dark + 0.35);
      _skyTop.lerp(slateTop, rainAmt * 0.78);
      _skyHorizon.lerp(slateBot, rainAmt * 0.78);
    }

    if (lightningFlash > 0) {
      _skyTop.addScalar(lightningFlash * 0.35);
      _skyHorizon.addScalar(lightningFlash * 0.45);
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
    // Texel-snapped shadow target so soft shadows never shimmer or crawl while driving
    const halfRange = sunLight.shadow.camera.right || 110;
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
        (THREE.MathUtils.lerp(0.65, 2.45, dayFactor) + sunsetFactor * 0.65) *
          (1 - rainAmt * 0.52) +
        lightningFlash * 2.6;
    } else {
      sunLight.color.setHex(0x9ec5ff);
      sunLight.intensity = 0.62 * (1 - rainAmt * 0.35) + lightningFlash * 2.8;
    }

    _hemiSky.copy(_skyTop).lerp(_skyHorizon, 0.45);
    _hemiGround.setHex(nightFactor > 0.5 ? 0x111722 : 0x3b4048);
    hemiLight.color.copy(_hemiSky);
    hemiLight.groundColor.copy(_hemiGround);
    hemiLight.intensity = THREE.MathUtils.lerp(0.58, 1.12, dayFactor) + lightningFlash * 0.8;

    // Rim fill light opposes the key sun to give skyscrapers crisp architectural edge separation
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
    const baseDensity = (0.00105 + nightFactor * 0.00042) * fogScale;
    fog.density =
      baseDensity +
      (weather === 'cloudy' ? 0.00045 : weather === 'rain' ? 0.0011 : weather === 'storm' ? 0.0021 : 0);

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
    } else {
      rainLines.visible = true;
      rainMat.opacity = weather === 'storm' ? 0.56 : 0.38;
      const fallSpeed = weather === 'storm' ? 54 : 38;
      const streakLen = weather === 'storm' ? 2.8 : 1.9;
      const windX = weather === 'storm' ? 6.5 : 2.2;
      const posArr = rainGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < dropCount; i++) {
        let ry = rainOffsets[i * 3 + 1] - fallSpeed * dt;
        if (ry < 0) ry += 48;
        rainOffsets[i * 3 + 1] = ry;

        const rx = focusPos.x + rainOffsets[i * 3];
        const wy = Math.max(0, focusPos.y - 16) + ry;
        const rz = focusPos.z + rainOffsets[i * 3 + 2];

        const base = i * 6;
        posArr[base] = rx;
        posArr[base + 1] = wy;
        posArr[base + 2] = rz;
        posArr[base + 3] = rx - windX * 0.055;
        posArr[base + 4] = wy - streakLen;
        posArr[base + 5] = rz;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    // Dynamic ACESFilmic exposure tuned per natural Indian time-of-day
    const exposure =
      nightFactor > 0.5
        ? THREE.MathUtils.lerp(1.12, 1.24, nightFactor)
        : sunsetFactor > 0.25
        ? THREE.MathUtils.lerp(0.98, 1.12, sunsetFactor)
        : THREE.MathUtils.lerp(1.05, 0.96, dayFactor);

    return { nightFactor, wetFactor: smoothWet, exposure };
  };

  return {
    sunLight,
    rimLight,
    hemiLight,
    skyMesh,
    stars,
    rainLines,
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
    },
  };
}
