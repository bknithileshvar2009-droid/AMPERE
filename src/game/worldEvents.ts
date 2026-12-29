import * as THREE from 'three';
import { createCricketStadium } from './cricketStadium';
import { PUBLIC_EVENT_THEMES, VIDEO_CHANNEL_LIST } from './lifeSimData';
import { drawAmperePromoFrame, getSharedAmpereLogoImage } from './promoReel';
import { TextureLibrary } from './textures';
import { ColliderBox, EventThemeId, ExploreSiteDef, VideoScreenHudState } from './types';

export interface WorldEventsExpansion {
  group: THREE.Group;
  colliders: ColliderBox[];
  exploreSites: ExploreSiteDef[];
  getGroundHeight: (x: number, z: number) => number | null;
  setEventTheme: (theme: EventThemeId) => void;
  toggleVideoScreenPlayback: (screenId: string) => boolean;
  cycleVideoScreenChannel: (screenId: string) => void;
  getNearestVideoScreen: (playerPos: THREE.Vector3) => VideoScreenHudState | null;
  isNearEventGround: (playerPos: THREE.Vector3) => boolean;
  isNearMarriageHall: (playerPos: THREE.Vector3) => boolean;
  triggerRallyPanic: () => void;
  isRallyPanicActive: () => boolean;
  update: (dt: number, time: number, nightFactor: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

interface PosterSpec {
  title: string;
  tamil: string;
  subtitle: string;
  bg: string;
  fg: string;
  accent: string;
}

const POSTER_SPECS: PosterSpec[] = [
  { title: 'VAANAM EXPRESS', tamil: 'வானம் எக்ஸ்பிரஸ்', subtitle: 'FICTIONAL TAMIL CINEMA · FRIDAY', bg: '#2c0f38', fg: '#fef3c7', accent: '#f59e0b' },
  { title: 'TEMPLE FESTIVAL', tamil: 'ஆண்டுத் திருவிழா', subtitle: 'MUSIC · PROCESSIONS · PRASAD', bg: '#5c140e', fg: '#fffbeb', accent: '#facc15' },
  { title: 'CARNATIC CONCERT', tamil: 'இசை நிகழ்ச்சி', subtitle: 'MARINA CULTURAL HALL · 6 PM', bg: '#0c273b', fg: '#f8fafc', accent: '#38bdf8' },
  { title: 'CRICKET CUP 2026', tamil: 'கிரிக்கெட் போட்டி', subtitle: 'COASTAL STADIUM · FREE ENTRY', bg: '#0a3320', fg: '#ecfdf5', accent: '#34d399' },
  { title: 'AMPERE INSTITUTE', tamil: 'பொறியியல் கல்லூரி', subtitle: 'ADMISSIONS OPEN · EV & AI', bg: '#132447', fg: '#f1f5f9', accent: '#60a5fa' },
  { title: 'SPICE DARBAR', tamil: 'சுடச்சுட பில்டர் காபி', subtitle: 'THALI · DOSA · OPEN 6 AM', bg: '#451212', fg: '#fef3c7', accent: '#fb923c' },
  { title: 'SILK SAREE SALE', tamil: 'பட்டுப் புடவை சலுகை', subtitle: 'FESTIVAL OFFER · 30% OFF', bg: '#5c163d', fg: '#fdf2f8', accent: '#f9a8d4' },
  { title: 'DRIVE SAFE', tamil: 'சாலை பாதுகாப்பு', subtitle: 'SLOW NEAR CROSSWALKS · 108', bg: '#1f2937', fg: '#f8fafc', accent: '#fbbf24' },
  { title: 'KALYANA INVITE', tamil: 'திருமண அழைப்பிதழ்', subtitle: 'AMPERE KALYANA MANDAPAM', bg: '#691914', fg: '#fef9c3', accent: '#eab308' },
  { title: 'AETHER S9 EV', tamil: 'மின்சார பறக்கும் கார்', subtitle: 'ZERO EMISSION · TEST DRIVE', bg: '#0d2233', fg: '#e0f2fe', accent: '#38bdf8' },
];

interface AnimatedVideoPlayer {
  id: string;
  locationName: string;
  pos: THREE.Vector3;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  channelIndex: number;
  playing: boolean;
  frameClock: number;
  lastDist: number;
}

function makePosterTexture(spec: PosterSpec, seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Decorative border frame
  ctx.strokeStyle = spec.accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 320);
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 216, 300);

  // Diagonal banner stripe
  ctx.fillStyle = spec.accent;
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  ctx.moveTo(0, 110);
  ctx.lineTo(256, 60);
  ctx.lineTo(256, 150);
  ctx.lineTo(0, 200);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Emblem circle
  ctx.fillStyle = spec.accent;
  ctx.beginPath();
  ctx.arc(128, 128, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = spec.bg;
  ctx.beginPath();
  ctx.arc(128, 128, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = spec.accent;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(seed % 2 === 0 ? '★' : '❖', 128, 129);

  // Tamil headline
  ctx.fillStyle = spec.fg;
  ctx.font = 'bold 20px "Noto Sans Tamil", sans-serif';
  ctx.fillText(spec.tamil, 128, 208);

  // English title
  ctx.fillStyle = spec.accent;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(spec.title, 128, 248);

  // Subtitle
  ctx.fillStyle = spec.fg;
  ctx.globalAlpha = 0.85;
  ctx.font = '600 12px sans-serif';
  ctx.fillText(spec.subtitle, 128, 284);
  ctx.globalAlpha = 1;

  // Subtle weathering speckles for realistic Indian street posters
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 40; i++) {
    const px = ((seed * 37 + i * 73) % 240) + 8;
    const py = ((seed * 19 + i * 97) % 320) + 8;
    ctx.fillRect(px, py, 6, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function drawLogoPoster(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  variant: number,
  logoImg: HTMLImageElement | null
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#070a10');
  grad.addColorStop(0.55, '#0b1526');
  grad.addColorStop(1, '#120b24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Neon cyan-to-magenta outer trim
  const borderGrad = ctx.createLinearGradient(0, 0, w, h);
  borderGrad.addColorStop(0, '#00f2ff');
  borderGrad.addColorStop(1, '#ff1e8e');
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  if (logoImg) {
    const pad = 20;
    const imgSize = w - pad * 2;
    ctx.drawImage(logoImg, pad, 18, imgSize, imgSize);
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px Oxanium, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AMPERE', w / 2, 130);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px Oxanium, sans-serif';
  ctx.fillText(variant % 2 === 0 ? 'DRIVE · HOVER · FLY' : 'OFFICIAL LAUNCH PROMO', w / 2, 266);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 15px "Noto Sans Tamil", sans-serif';
  ctx.fillText('ஆம்பியர் · பறக்கும் கார் நகரம்', w / 2, 294);

  ctx.fillStyle = '#f472b6';
  ctx.font = '600 11px sans-serif';
  ctx.fillText('INDIAN OPEN WORLD SIMULATOR', w / 2, 318);
}

function makeOverheadAmpereBannerTexture(
  bz: number,
  logoImg: HTMLImageElement | null,
  canvas?: HTMLCanvasElement,
  existingTex?: THREE.CanvasTexture
): THREE.CanvasTexture {
  const c = canvas ?? document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, c.width, 0);
  grad.addColorStop(0, '#070a10');
  grad.addColorStop(0.5, bz > 0 ? '#111827' : '#0b182c');
  grad.addColorStop(1, '#120a1f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  const trim = ctx.createLinearGradient(0, 0, c.width, 0);
  trim.addColorStop(0, '#00f2ff');
  trim.addColorStop(0.5, '#38bdf8');
  trim.addColorStop(1, '#ff1e8e');
  ctx.fillStyle = trim;
  ctx.fillRect(0, 0, c.width, 7);
  ctx.fillRect(0, c.height - 7, c.width, 7);

  if (logoImg) {
    ctx.drawImage(logoImg, 22, 10, 108, 108);
    ctx.drawImage(logoImg, c.width - 130, 10, 108, 108);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Oxanium, sans-serif';
  ctx.fillText('AMPERE · FLY THE FUTURE', c.width / 2, 46);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 24px "Noto Sans Tamil", sans-serif';
  ctx.fillText('ஆம்பியர் நகரம் · நல்வரவு · DRIVE · HOVER · FLY', c.width / 2, 92);

  const tex = existingTex ?? new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function drawVideoFrame(p: AnimatedVideoPlayer, time: number): void {
  const ch = VIDEO_CHANNEL_LIST[p.channelIndex % VIDEO_CHANNEL_LIST.length];
  if (ch.id === 'ampere_promo') {
    drawAmperePromoFrame(p.ctx, p.canvas.width, p.canvas.height, time, !p.playing);
    p.texture.needsUpdate = true;
    return;
  }

  const { ctx, canvas } = p;
  const w = canvas.width;
  const h = canvas.height;

  // Animated gradient backdrop
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, ch.bg);
  grad.addColorStop(1, '#090d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Moving motion-graphics stripes
  ctx.fillStyle = ch.accent;
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 5; i++) {
    const x = ((time * 95 + i * 120) % (w + 180)) - 120;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 54, 0);
    ctx.lineTo(x - 16, h);
    ctx.lineTo(x - 70, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Accent equalizer / pulse bars
  for (let b = 0; b < 14; b++) {
    const bh = 18 + Math.abs(Math.sin(time * 3.4 + b * 0.7)) * 46;
    ctx.fillStyle = b % 2 === 0 ? ch.accent : 'rgba(255,255,255,0.45)';
    ctx.fillRect(36 + b * 14, h - 22 - bh, 8, bh);
  }

  // Top live indicator badge
  ctx.fillStyle = ch.accent;
  ctx.fillRect(24, 20, 128, 28);
  ctx.fillStyle = '#090d16';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.playing ? '▶ AMPERE TV' : '❚❚ PAUSED', 34, 34);

  // Tamil title
  ctx.fillStyle = '#fef9c3';
  ctx.font = 'bold 26px "Noto Sans Tamil", sans-serif';
  ctx.fillText(ch.tamilTitle, 24, 108);

  // English title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(ch.title, 24, 152);

  // Scrolling ticker at bottom
  const tickerText = `  ★ AMPERE OPEN WORLD · ${ch.title} · ORIGINAL PROCEDURAL PROMO ★  `;
  const offset = (time * 80) % 420;
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '600 15px sans-serif';
  ctx.fillText(tickerText, w - offset, h - 14);

  p.texture.needsUpdate = true;
}

export function buildWorldEvents(
  scene: THREE.Scene,
  textures: TextureLibrary,
  isSoftwareGl: boolean,
  onStadiumBoundary?: (isSix: boolean) => void
): WorldEventsExpansion {
  const group = new THREE.Group();
  scene.add(group);

  const colliders: ColliderBox[] = [];
  const dynamicMats: THREE.Material[] = [];
  const dynamicTexs: THREE.Texture[] = [];
  const exploreSites: ExploreSiteDef[] = [];
  const bannerMeshes: THREE.Mesh[] = [];
  const laserCones: THREE.Mesh[] = [];
  const crowdFigures: { mesh: THREE.Object3D; baseX: number; baseY: number; baseZ: number; phase: number; isRally?: boolean; isConcert?: boolean }[] = [];
  const videoPlayers: AnimatedVideoPlayer[] = [];
  let rallyPanicTimer = 0;

  const regMat = <T extends THREE.Material>(m: T): T => {
    dynamicMats.push(m);
    return m;
  };
  const regTex = <T extends THREE.Texture>(t: T): T => {
    dynamicTexs.push(t);
    return t;
  };

  // Shared materials
  const plazaMat = regMat(new THREE.MeshStandardMaterial({ color: 0x62676e, roughness: 0.9 }));
  const roadMat = regMat(new THREE.MeshStandardMaterial({ map: textures.highwayMap, roughness: 0.8 }));
  const creamMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.82 }));
  const goldMat = regMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.82 }));
  const maroonMat = regMat(new THREE.MeshStandardMaterial({ color: 0x8b1e24, roughness: 0.56 }));
  const marigoldMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72 }));
  const jasmineMat = regMat(new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.7 }));
  const mangoLeafMat = regMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.76 }));
  const busGreenMat = regMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45, metalness: 0.2 }));
  const steelMat = regMat(new THREE.MeshStandardMaterial({ color: 0x27303c, roughness: 0.42, metalness: 0.78 }));
  const whiteMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.44, metalness: 0.12 }));
  const redCrossMat = regMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const blueStrobeMat = regMat(new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  const coneOrangeMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 }));
  const woodMat = regMat(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.84 }));
  const warmLightMat = regMat(new THREE.MeshBasicMaterial({ color: 0xffe4ad }));
  const emuBlueMat = regMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.28 }));
  const emuCreamMat = regMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 }));
  const leafPlateMat = regMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 }));

  const logoRefreshers: Array<() => void> = [];
  const logoImgNow = getSharedAmpereLogoImage(() => {
    logoRefreshers.forEach((fn) => fn());
  });

  const posterMats = POSTER_SPECS.map((spec, idx) => {
    const tex = regTex(makePosterTexture(spec, idx + 1));
    return regMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 }));
  });

  // Two official AMPERE Logo promo posters added to poster bank
  const logoPosterMats = [0, 1].map((variant) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 340;
    const ctx = c.getContext('2d')!;
    drawLogoPoster(ctx, c.width, c.height, variant, logoImgNow);
    const tex = regTex(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    logoRefreshers.push(() => {
      const ready = getSharedAmpereLogoImage();
      drawLogoPoster(ctx, c.width, c.height, variant, ready);
      tex.needsUpdate = true;
    });
    return regMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.28,
        roughness: 0.42,
      })
    );
  });

  const addPoster = (x: number, y: number, z: number, w: number, h: number, rotY: number, idx: number, useLogoBanner = false) => {
    const mat = useLogoBanner
      ? logoPosterMats[idx % logoPosterMats.length]
      : posterMats[idx % posterMats.length];
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    group.add(mesh);
  };

  const addSignboard = (
    parent: THREE.Object3D,
    title: string,
    sub: string,
    bg: string,
    fg: string,
    accent: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY = 0
  ) => {
    const tex = regTex(textures.createSignboardTexture(title, sub, bg, fg, accent));
    const mat = regMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.36,
        roughness: 0.35,
      })
    );
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    parent.add(mesh);
    return mat;
  };

  const addVideoScreen = (
    id: string,
    locationName: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY: number,
    channelIndex: number
  ) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 288;
    const ctx = canvas.getContext('2d')!;
    const texture = regTex(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, h + 0.8, 0.55), steelMat);
    frame.position.set(x, y, z);
    frame.rotation.y = rotY;
    group.add(frame);

    const screenMat = regMat(new THREE.MeshBasicMaterial({ map: texture }));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat);
    screen.position.set(0, 0, 0.3);
    frame.add(screen);

    const player: AnimatedVideoPlayer = {
      id,
      locationName,
      pos: new THREE.Vector3(x, y, z),
      canvas,
      ctx,
      texture,
      channelIndex,
      playing: true,
      frameClock: 0,
      lastDist: 0,
    };
    drawVideoFrame(player, 0);
    videoPlayers.push(player);
  };

  // Helper: Festive Indian human figure (for wedding & crowd scenes)
  const addCrowdPerson = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    shirtHex: number,
    lowerHex: number,
    phase = 0,
    animate = true,
    scale = 1
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    const skinMat = regMat(new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.72 }));
    const shirtMat = regMat(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.74 }));
    const lowerMat = regMat(new THREE.MeshStandardMaterial({ color: lowerHex, roughness: 0.8 }));
    const hairMat = regMat(new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.9 }));

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.78, 8), lowerMat);
    legs.position.y = 0.39;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.26), shirtMat);
    torso.position.y = 1.06;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), skinMat);
    head.position.y = 1.5;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.155, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hair.position.y = 1.53;
    g.add(legs, torso, head, hair);
    parent.add(g);
    if (animate) crowdFigures.push({ mesh: g, baseX: x, baseY: y, baseZ: z, phase, isRally: parent === group && Math.hypot(x, z - 476) < 42 });
    return g;
  };

  // --- 1. SOUTH CIVIC & CELEBRATION TERRACE (x: -405..365, z: 371..548) ---
  const southSlab = new THREE.Mesh(new THREE.BoxGeometry(770, 0.4, 182), plazaMat);
  southSlab.position.set(-20, -0.04, 460);
  southSlab.receiveShadow = true;
  group.add(southSlab);

  // Connecting road apron running east-west at z=398 linking Marriage Hall, Bus, Event & Railway
  const southPromenade = new THREE.Mesh(new THREE.PlaneGeometry(740, 18), roadMat);
  southPromenade.rotation.x = -Math.PI / 2;
  southPromenade.position.set(-20, 0.18, 398);
  group.add(southPromenade);

  // Road spurs from existing grid (-360, -240, -120, 0, 120, 240)
  for (const sx of [-240, -120, 0, 120, 240]) {
    const spur = new THREE.Mesh(new THREE.PlaneGeometry(18, 36), roadMat);
    spur.rotation.x = -Math.PI / 2;
    spur.position.set(sx, 0.18, 380);
    group.add(spur);
  }

  // --- 2. ENTERABLE INDIAN MARRIAGE HALL (AMPERE Kalyana Mandapam at -305, 468) ---
  const mhX = -305;
  const mhZ = 468;
  const mhW = 58;
  const mhD = 46;
  const mhH = 12.5;
  const mh = new THREE.Group();
  mh.position.set(mhX, 0.16, mhZ);
  group.add(mh);

  // Marble hall floor
  const mhFloor = new THREE.Mesh(
    new THREE.BoxGeometry(mhW, 0.25, mhD),
    regMat(new THREE.MeshStandardMaterial({ color: 0xf8f3e6, roughness: 0.35 }))
  );
  mhFloor.position.y = 0.08;
  mhFloor.receiveShadow = true;
  mh.add(mhFloor);

  // Left, right, back exterior walls (FRONT has WIDE open archway entrance!)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(mhW, mhH, 1.4), creamMat);
  backWall.position.set(0, mhH / 2, mhD / 2 - 0.7);
  mh.add(backWall);

  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, mhH, mhD), creamMat);
    sideWall.position.set(side * (mhW / 2 - 0.7), mhH / 2, 0);
    mh.add(sideWall);
    // Front piers leaving 14m open walkthrough entrance facing north (toward z=398 road)
    const frontPier = new THREE.Mesh(new THREE.BoxGeometry(20, mhH, 1.4), creamMat);
    frontPier.position.set(side * (mhW / 2 - 10), mhH / 2, -mhD / 2 + 0.7);
    mh.add(frontPier);
  }

  // Front fascia above open entrance
  const frontLintel = new THREE.Mesh(new THREE.BoxGeometry(18.5, 5.2, 1.6), maroonMat);
  frontLintel.position.set(0, mhH - 2.6, -mhD / 2 + 0.7);
  mh.add(frontLintel);

  // Roof deck with gold cornice parapet (slightly open ceiling feel with bright festival lights)
  const mhRoof = new THREE.Mesh(new THREE.BoxGeometry(mhW + 1.6, 0.85, mhD + 1.6), maroonMat);
  mhRoof.position.y = mhH + 0.4;
  mh.add(mhRoof);
  const goldBand = new THREE.Mesh(new THREE.BoxGeometry(mhW + 2.0, 0.45, mhD + 2.0), goldMat);
  goldBand.position.y = mhH + 0.05;
  mh.add(goldBand);

  // Exterior Tamil/English nameboard + floral wedding arch!
  addSignboard(
    mh,
    'AMPERE KALYANA MANDAPAM',
    'திருமண மண்டபம் · Welcome Wedding Guests',
    '#4a0f12',
    '#fef9c3',
    '#f59e0b',
    0,
    9.8,
    -mhD / 2 - 0.2,
    28,
    4.6,
    Math.PI
  );

  // Entrance floral arch + marigold garlands
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 7.6, 10), marigoldMat);
    pillar.position.set(s * 7.8, 3.8, -mhD / 2 - 3.6);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.5, 1.1, 8), goldMat);
    pot.position.set(s * 7.8, 0.55, -mhD / 2 - 3.6);
    mh.add(pillar, pot);
  }
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(17.5, 1.2, 1.2), jasmineMat);
  archTop.position.set(0, 7.8, -mhD / 2 - 3.6);
  const leafTrim = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.45, 1.35), mangoLeafMat);
  leafTrim.position.set(0, 7.1, -mhD / 2 - 3.6);
  mh.add(archTop, leafTrim);

  // Interior wedding stage (back wall) with floral canopy & garlands
  const stage = new THREE.Mesh(new THREE.BoxGeometry(20, 1.1, 10), maroonMat);
  stage.position.set(0, 0.55, mhD / 2 - 7);
  mh.add(stage);
  const backdrop = new THREE.Mesh(new THREE.BoxGeometry(18, 6.2, 0.8), marigoldMat);
  backdrop.position.set(0, 4.2, mhD / 2 - 2.6);
  const backdropGold = new THREE.Mesh(new THREE.BoxGeometry(14, 4.6, 0.9), jasmineMat);
  backdropGold.position.set(0, 4.1, mhD / 2 - 2.65);
  mh.add(backdrop, backdropGold);

  // Stage pillars & overhead floral valances
  for (const sx of [-8.5, 8.5]) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 6.2, 8), goldMat);
    sp.position.set(sx, 4.2, mhD / 2 - 11.2);
    mh.add(sp);
  }

  // Adult Fictional Bride & Groom on Wedding Stage (respectful traditional attire)
  addCrowdPerson(mh, -1.2, 1.1, mhD / 2 - 6.6, 0xfef3c7, 0xd97706, 0, true, 1.05); // Groom (silk shirt & veshti)
  addCrowdPerson(mh, 1.2, 1.1, mhD / 2 - 6.6, 0xb91c1c, 0xeab308, 1.4, true, 0.98); // Bride (red/gold saree)

  // Wedding Guest Seating Rows (Left & Right center aisle!)
  for (const side of [-1, 1]) {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const cx = side * (6 + c * 2.4);
        const cz = -4 + r * 3.1;
        const chair = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), whiteMat);
        chair.position.set(cx, 0.35, cz);
        mh.add(chair);
        if ((r + c) % 2 === 0) {
          const palette = [0xbe185d, 0x0f766e, 0xd97706, 0x4338ca, 0x15803d];
          addCrowdPerson(mh, cx, 0.08, cz, palette[(r * 3 + c) % palette.length], 0xfef3c7, r + c, true, 0.95);
        }
      }
    }
  }

  // Dining Hall Area (West interior side) with Banana Leaf Meal Tables!
  for (let t = 0; t < 3; t++) {
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 8.5), woodMat);
    table.position.set(-22, 0.5, -2 + t * 11 - 8);
    mh.add(table);
    for (let l = 0; l < 4; l++) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 1.2), leafPlateMat);
      leaf.position.set(-22, 0.95, -5.2 + l * 2.2 + t * 11 - 8);
      mh.add(leaf);
    }
  }
  // Kitchen / Catering Counter (Back-West corner)
  const kitchen = new THREE.Mesh(new THREE.BoxGeometry(10, 1.2, 2.5), steelMat);
  kitchen.position.set(-20, 0.7, mhD / 2 - 4.5);
  mh.add(kitchen);

  // Guest Registration / Reception Desk (near entrance)
  const desk = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.05, 1.4), woodMat);
  desk.position.set(11, 0.62, -mhD / 2 + 6.5);
  mh.add(desk);
  addCrowdPerson(mh, 11, 0.1, -mhD / 2 + 8.0, 0x0f766e, 0x1e293b, 2.1, true); // Organiser
  addCrowdPerson(mh, -5.5, 0.1, -mhD / 2 + 12.5, 0x334155, 0x0f172a, 0.6, true); // Photographer
  addCrowdPerson(mh, 16, 0.1, 10, 0xd97706, 0xfef3c7, 3.0, true); // Musician (Nadaswaram)

  // Warm overhead festival pendant lights inside hall
  for (const lx of [-14, 0, 14]) {
    for (const lz of [-10, 2, 12]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), warmLightMat);
      lamp.position.set(lx, mhH - 1.4, lz);
      mh.add(lamp);
    }
  }

  // Decorated White Wedding Car parked outside entrance with marigold hood garland
  const wCar = new THREE.Group();
  wCar.position.set(-22, 0.55, -mhD / 2 - 9.5);
  wCar.rotation.y = Math.PI / 2;
  const wCarBody = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 4.4), whiteMat);
  const wCarCabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 2.2), steelMat);
  wCarCabin.position.set(0, 0.65, 0.15);
  const wCarGarland = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 1.2), marigoldMat);
  wCarGarland.position.set(0, 0.48, -1.4);
  wCar.add(wCarBody, wCarCabin, wCarGarland);
  mh.add(wCar);

  // Wedding hall outer wall colliders (leaving wide front opening walkable!)
  colliders.push(
    { minX: mhX - mhW / 2, maxX: mhX - mhW / 2 + 1.5, minY: 0, maxY: mhH, minZ: mhZ - mhD / 2, maxZ: mhZ + mhD / 2, kind: 'building' },
    { minX: mhX + mhW / 2 - 1.5, maxX: mhX + mhW / 2, minY: 0, maxY: mhH, minZ: mhZ - mhD / 2, maxZ: mhZ + mhD / 2, kind: 'building' },
    { minX: mhX - mhW / 2, maxX: mhX + mhW / 2, minY: 0, maxY: mhH, minZ: mhZ + mhD / 2 - 1.5, maxZ: mhZ + mhD / 2, kind: 'building' },
    { minX: mhX - mhW / 2, maxX: mhX - 9, minY: 0, maxY: mhH, minZ: mhZ - mhD / 2, maxZ: mhZ - mhD / 2 + 1.5, kind: 'building' },
    { minX: mhX + 9, maxX: mhX + mhW / 2, minY: 0, maxY: mhH, minZ: mhZ - mhD / 2, maxZ: mhZ - mhD / 2 + 1.5, kind: 'building' }
  );

  // Register Marriage Hall as an explorable site (`V` to walk right inside!)
  exploreSites.push({
    id: 'kalyana_mandapam',
    name: 'AMPERE Kalyana Mandapam',
    tamilName: 'திருமண மண்டபம்',
    kind: 'marriage_hall',
    entranceX: mhX,
    entranceZ: mhZ - mhD / 2 - 7,
    entranceRadius: 16,
    walkSpawnX: mhX,
    walkSpawnY: 0.35,
    walkSpawnZ: mhZ - mhD / 2 + 5,
    walkSpawnYaw: Math.PI,
    hoursLabel: 'Live Wedding Reception',
  });

  // Wedding poster boards outside hall
  addPoster(mhX - 18, 3.6, mhZ - mhD / 2 - 0.1, 4.4, 5.8, Math.PI, 8);
  addPoster(mhX + 18, 3.6, mhZ - mhD / 2 - 0.1, 4.4, 5.8, Math.PI, 1);

  // --- 3. CENTRAL BUS STATION (CMBT-style at -170, 470) ---
  const busX = -170;
  const busZ = 470;
  const busRoof = new THREE.Mesh(new THREE.BoxGeometry(72, 1.4, 28), busGreenMat);
  busRoof.position.set(busX, 8.6, busZ);
  busRoof.castShadow = !isSoftwareGl;
  group.add(busRoof);
  for (const px of [-32, -10, 10, 32]) {
    for (const pz of [-12, 12]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 8.5, 8), whiteMat);
      col.position.set(busX + px, 4.25, busZ + pz);
      group.add(col);
    }
  }
  addSignboard(group, 'CENTRAL BUS STATION', 'மத்திய பேருந்து நிலையம் · TN STC Bays', '#062c2b', '#fef9c3', '#34d399', busX, 9.6, busZ - 14.3, 30, 4.2, Math.PI);

  // 3 Parked Green TN Buses
  for (let b = 0; b < 3; b++) {
    const bg = new THREE.Group();
    bg.position.set(busX - 20 + b * 20, 0.3, busZ + 2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 11.5), busGreenMat);
    body.position.y = 2.0;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.5, 11.55), emuCreamMat);
    stripe.position.y = 2.1;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.1, 9.5), steelMat);
    glass.position.y = 2.75;
    bg.add(body, stripe, glass);
    group.add(bg);
  }
  addVideoScreen('bus_screen', 'Central Bus Station', busX, 5.2, busZ - 14.6, 9.5, 5.3, Math.PI, 4);
  addPoster(busX - 32, 3.2, busZ - 12.6, 3.6, 4.8, Math.PI, 0);
  addPoster(busX + 32, 3.2, busZ - 12.6, 3.6, 4.8, Math.PI, 5);

  // --- 4. FICTIONAL PUBLIC EVENT GROUNDS (0, 476) ---
  const evX = 0;
  const evZ = 476;
  const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(34, 1.8, 16), steelMat);
  stageDeck.position.set(evX, 1.0, evZ + 8);
  group.add(stageDeck);

  const stageBackdropMat = regMat(new THREE.MeshStandardMaterial({ color: PUBLIC_EVENT_THEMES[0].bannerHex, roughness: 0.6 }));
  const stageTrimMat = regMat(new THREE.MeshStandardMaterial({ color: PUBLIC_EVENT_THEMES[0].accentHex, roughness: 0.45 }));

  const evBackdrop = new THREE.Mesh(new THREE.BoxGeometry(32, 9.5, 1.2), stageBackdropMat);
  evBackdrop.position.set(evX, 6.4, evZ + 14.5);
  const evTrim = new THREE.Mesh(new THREE.BoxGeometry(33, 1.1, 1.6), stageTrimMat);
  evTrim.position.set(evX, 11.4, evZ + 14.5);
  group.add(evBackdrop, evTrim);

  // Podium & speakers
  const podium = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 1.2), woodMat);
  podium.position.set(evX, 2.5, evZ + 3.2);
  group.add(podium);
  for (const sx of [-14.5, 14.5]) {
    const spk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.2, 2.2), steelMat);
    spk.position.set(evX + sx, 4.8, evZ + 5);
    group.add(spk);
  }
  const evSignMat = addSignboard(
    group,
    'FICTIONAL EVENT · PUBLIC RALLY',
    'TVK-INSPIRED · SIMULATED ONLY',
    PUBLIC_EVENT_THEMES[0].bannerColor,
    '#ffffff',
    PUBLIC_EVENT_THEMES[0].accentColor,
    evX,
    8.2,
    evZ + 13.7,
    24,
    4.6,
    Math.PI
  );

  // Speaker figure & cheering crowd (clearly fictional!)
  addCrowdPerson(group, evX, 1.9, evZ + 5.2, 0xf8fafc, 0xf8fafc, 0.5, true, 1.08);
  for (let i = 0; i < 18; i++) {
    const cx = evX - 18 + (i % 6) * 7.2 + Math.sin(i * 2.1) * 1.1;
    const cz = evZ - 10 - Math.floor(i / 6) * 5.2;
    const colors = [0xef4444, 0x2563eb, 0xf59e0b, 0x16a34a, 0x9333ea, 0xeab308];
    addCrowdPerson(group, cx, 0.16, cz, colors[i % colors.length], 0x1e293b, i * 0.6, true);
  }
  // Event campaign van
  const cVan = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 7.6), stageBackdropMat);
  cVan.position.set(evX + 26, 1.8, evZ + 6);
  const cVanTop = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.5, 7.7), stageTrimMat);
  cVanTop.position.set(evX + 26, 3.55, evZ + 6);
  group.add(cVan, cVanTop);

  // Giant LED screen facing north toward players
  addVideoScreen('event_screen', 'Public Event Plaza', evX - 24, 6.2, evZ + 6, 12, 6.75, Math.PI, 2);

  // --- 5. SUBURBAN RAILWAY STATION (AMPERE Central at 185, 470) ---
  const railX = 185;
  const railZ = 470;
  const stHouse = new THREE.Mesh(new THREE.BoxGeometry(52, 9.5, 18), creamMat);
  stHouse.position.set(railX, 4.9, railZ);
  stHouse.castShadow = !isSoftwareGl;
  group.add(stHouse);
  const stRoof = new THREE.Mesh(new THREE.BoxGeometry(54, 1.1, 20), maroonMat);
  stRoof.position.set(railX, 10.1, railZ);
  group.add(stRoof);
  addSignboard(group, 'AMPERE RAILWAY STATION', 'ஆம்பியர் ரயில் நிலையம் · Platform 1', '#141e2e', '#fef08a', '#38bdf8', railX, 8.2, railZ - 9.2, 28, 4.2, Math.PI);
  colliders.push({ minX: railX - 26, maxX: railX + 26, minY: 0, maxY: 10, minZ: railZ - 9, maxZ: railZ + 9, kind: 'building' });

  // Twin steel railway tracks + wooden sleepers running east-west behind station
  const trackZ = 516;
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(230, 0.35, 14), regMat(new THREE.MeshStandardMaterial({ color: 0x4b4642, roughness: 0.96 })));
  ballast.position.set(railX, 0.28, trackZ);
  group.add(ballast);
  for (const rz of [-2.4, -0.8, 0.8, 2.4]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(225, 0.18, 0.2), steelMat);
    rail.position.set(railX, 0.55, trackZ + rz);
    group.add(rail);
  }
  // Painted Blue & Cream EMU Suburban Train (3 coaches!) — tagged so GLB train swaps it cleanly
  const placeholderEmu = new THREE.Group();
  placeholderEmu.name = 'placeholder_emu_train';
  for (let c = 0; c < 3; c++) {
    const tx = railX - 38 + c * 32;
    const coach = new THREE.Mesh(new THREE.BoxGeometry(28, 4.2, 3.6), emuBlueMat);
    coach.position.set(tx, 2.75, trackZ - 1.6);
    const band = new THREE.Mesh(new THREE.BoxGeometry(28.1, 1.0, 3.66), emuCreamMat);
    band.position.set(tx, 2.85, trackZ - 1.6);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(28, 0.45, 3.8), steelMat);
    roof.position.set(tx, 4.95, trackZ - 1.6);
    placeholderEmu.add(coach, band, roof);
  }
  group.add(placeholderEmu);
  addVideoScreen('rail_screen', 'AMPERE Railway Station', railX + 34, 5.8, railZ - 8, 9.6, 5.4, Math.PI, 3);
  addPoster(railX - 18, 3.4, railZ - 9.25, 3.8, 5.0, Math.PI, 6);
  addPoster(railX + 18, 3.4, railZ - 9.25, 3.8, 5.0, Math.PI, 2);

  // --- 6. TRAFFIC POLICE CHECKPOINT (-240, 195) ---
  const cpGroup = new THREE.Group();
  cpGroup.position.set(-240, 0.08, 195);
  group.add(cpGroup);
  const cpBooth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 2.6), whiteMat);
  cpBooth.position.set(9.2, 1.4, 0);
  const cpCap = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.45, 3.1), blueStrobeMat);
  cpCap.position.set(9.2, 3.0, 0);
  cpGroup.add(cpBooth, cpCap);
  for (let i = 0; i < 4; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 8), coneOrangeMat);
    cone.position.set(5.5 - i * 1.4, 0.42, -5.5);
    cpGroup.add(cone);
  }
  addCrowdPerson(cpGroup, 6.8, 0, -2.5, 0xc8a47c, 0x7c5a3b, 0.2, true); // Traffic Officer

  // --- 7. NON-GRAPHIC ROAD ACCIDENT & 108 AMBULANCE SCENE (-240, 22) ---
  const accGroup = new THREE.Group();
  accGroup.position.set(-240, 0.08, 22);
  group.add(accGroup);

  // Parked 108 Ambulance with flashing red/blue beacon
  const amb = new THREE.Group();
  amb.name = 'placeholder_accident_amb';
  amb.position.set(5.8, 0, -2.8);
  amb.rotation.y = 0.22;
  const ambBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.4, 5.4), whiteMat);
  ambBody.name = 'placeholder_amb_body';
  ambBody.position.y = 1.45;
  const ambStripe = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.42, 5.45), redCrossMat);
  ambStripe.name = 'placeholder_amb_stripe';
  ambStripe.position.y = 1.3;
  const ambLightR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.35), redCrossMat);
  ambLightR.position.set(-0.35, 2.8, -1.6);
  const ambLightB = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.35), blueStrobeMat);
  ambLightB.position.set(0.35, 2.8, -1.6);
  amb.add(ambBody, ambStripe, ambLightR, ambLightB);
  accGroup.add(amb);

  // Two lightly parked fender-bent sedans (non-graphic) + cones
  const carA = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.3, 4.1), regMat(new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.4 })));
  carA.name = 'placeholder_accident_car_a';
  carA.position.set(5.8, 0.72, 4.6);
  carA.rotation.y = -0.35;
  const carB = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.3, 4.1), regMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4 })));
  carB.name = 'placeholder_accident_car_b';
  carB.position.set(7.4, 0.72, 7.6);
  carB.rotation.y = 0.42;
  accGroup.add(carA, carB);
  for (let c = 0; c < 5; c++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 8), coneOrangeMat);
    cone.position.set(2.4, 0.42, -5.5 + c * 3.8);
    accGroup.add(cone);
  }
  addCrowdPerson(accGroup, 3.8, 0, 2.2, 0xffffff, 0x0f766e, 0.8, true); // Paramedic
  addCrowdPerson(accGroup, 9.2, 0, 5.2, 0xd97706, 0x334155, 1.6, true); // Bystander

  // --- 8. INDIAN POSTERS, OFFICIAL AMPERE LOGO BANNERS & ANIMATED VIDEO SCREENS ---
  const streetPosterSpots: Array<[number, number, number, number, number, number, number, boolean?]> = [
    [-14, 3.2, 68, 3.2, 4.2, Math.PI / 2, 0, true],
    [14, 3.2, 46, 3.2, 4.2, -Math.PI / 2, 1],
    [-14, 3.2, 18, 3.2, 4.2, Math.PI / 2, 1, true],
    [14, 3.2, -26, 3.2, 4.2, -Math.PI / 2, 0, true],
    [-14, 3.2, -72, 3.2, 4.2, Math.PI / 2, 4],
    [14, 3.2, 168, 3.2, 4.2, -Math.PI / 2, 5],
    [-14, 3.2, 206, 3.2, 4.2, Math.PI / 2, 6],
    [42, 3.2, 198, 3.6, 4.6, 0, 7],
    [-162, 3.2, 198, 3.6, 4.6, 0, 8],
    [-280, 3.4, -38, 3.8, 4.8, Math.PI / 2, 0, true],
  ];
  streetPosterSpots.forEach(([px, py, pz, w, h, ry, idx, isLogo]) =>
    addPoster(px, py, pz, w, h, ry, idx, Boolean(isLogo))
  );

  // Overhead swaying official AMPERE Logo banners along Midtown Blvd (x=0)
  for (const bz of [-40, 26, 92, 148]) {
    const bCanvas = document.createElement('canvas');
    const bTex = regTex(makeOverheadAmpereBannerTexture(bz, logoImgNow, bCanvas));
    logoRefreshers.push(() => {
      makeOverheadAmpereBannerTexture(bz, getSharedAmpereLogoImage(), bCanvas, bTex);
    });
    const bMat = regMat(
      new THREE.MeshStandardMaterial({
        map: bTex,
        emissiveMap: bTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.55,
      })
    );
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.2), bMat);
    cloth.position.set(0, 8.8, bz);
    group.add(cloth);
    bannerMeshes.push(cloth);
    for (const sx of [-9.4, 9.4]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 9.8, 6), steelMat);
      pole.position.set(sx, 4.9, bz);
      group.add(pole);
    }
    // Marigold garland drops under banner
    for (let g = -7; g <= 7; g += 2.3) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), g % 2 === 0 ? marigoldMat : jasmineMat);
      puff.position.set(g, 7.55, bz);
      group.add(puff);
    }
  }

  // City Video Screens at Mall, Hotel & Midtown Bazaar (Midtown & Mall open directly on AMPERE Official Promo!)
  addVideoScreen('mall_screen', 'Central Mall Atrium', -280, 11.5, -60, 11, 6.2, Math.PI / 2, 0);
  addVideoScreen('hotel_screen', 'Marina Grand Hotel', -180, 10.2, 187.5, 9.6, 5.4, 0, 2);
  addVideoScreen('midtown_screen', 'Midtown Bazaar LED', 14.5, 8.8, 22, 9.2, 5.2, -Math.PI / 2, 0);

  // --- 9. VAYALUR DISTRICT: Lush Paddy Fields, Canal, Village Houses & Murugan Temple (-340, -290) ---
  const vyX = -340;
  const vyZ = -290;
  const paddyMat = regMat(new THREE.MeshStandardMaterial({ color: 0x3f8f29, roughness: 0.92 }));
  const paddyAltMat = regMat(new THREE.MeshStandardMaterial({ color: 0x52a332, roughness: 0.9 }));
  const canalMat = regMat(new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.22, metalness: 0.35 }));
  const tileRoofMat = regMat(new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 }));

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const pf = new THREE.Mesh(
        new THREE.BoxGeometry(26, 0.28, 19),
        (row + col) % 2 === 0 ? paddyMat : paddyAltMat
      );
      pf.position.set(vyX - 36 + col * 30, 0.08, vyZ - 32 + row * 22);
      group.add(pf);
    }
  }
  const canal = new THREE.Mesh(new THREE.BoxGeometry(98, 0.24, 6.5), canalMat);
  canal.position.set(vyX - 6, 0.05, vyZ + 44);
  group.add(canal);

  // Vayalur Murugan Temple (stepped Dravidian Gopuram + gold kalasam + sanctum)
  const vm = new THREE.Group();
  vm.position.set(vyX + 26, 0.14, vyZ - 12);
  group.add(vm);
  const vmBase = new THREE.Mesh(new THREE.BoxGeometry(20, 4.2, 22), creamMat);
  vmBase.position.y = 2.1;
  vm.add(vmBase);
  const vmColors = [0xd97706, 0xc2410c, 0x0284c7, 0x15803d, 0xfacc15];
  for (let tier = 0; tier < 4; tier++) {
    const tW = 13 - tier * 2.2;
    const tD = 7 - tier * 1.1;
    const tierMesh = new THREE.Mesh(new THREE.BoxGeometry(tW, 2.4, tD), regMat(new THREE.MeshStandardMaterial({ color: vmColors[tier], roughness: 0.65 })));
    tierMesh.position.set(0, 5.2 + tier * 2.3, -8.5);
    vm.add(tierMesh);
  }
  for (let k = -2; k <= 2; k++) {
    const kal = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.35, 8), goldMat);
    kal.position.set(k * 1.1, 14.2, -8.5);
    vm.add(kal);
  }
  addSignboard(vm, 'VAYALUR MURUGAN TEMPLE', 'வயலூர் சுப்பிரமணிய சுவாமி கோவில்', '#7c2d12', '#fef9c3', '#facc15', 0, 4.8, -11.3, 14, 2.8, Math.PI);

  // Sloped tile-roof village house in Vayalur
  for (const [hx, hz] of [[vyX - 38, vyZ + 56], [vyX - 10, vyZ + 56]]) {
    const hw = new THREE.Mesh(new THREE.BoxGeometry(10, 4.2, 8), creamMat);
    hw.position.set(hx, 2.2, hz);
    const hr = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.2, 4), tileRoofMat);
    hr.rotation.y = Math.PI / 4;
    hr.position.set(hx, 5.8, hz);
    group.add(hw, hr);
  }

  // --- 10. ALAGAR KOVIL SHRINE (Wear Black Mala & Collect Irumudi at -425, -85) ---
  const akX = -425;
  const akZ = -85;
  const ak = new THREE.Group();
  ak.position.set(akX, 0.14, akZ);
  group.add(ak);
  const akHall = new THREE.Mesh(new THREE.BoxGeometry(22, 5.5, 22), creamMat);
  akHall.position.y = 2.75;
  const akGop = new THREE.Mesh(new THREE.BoxGeometry(12, 9.5, 6), regMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 })));
  akGop.position.set(0, 7.6, -9);
  const akCap = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.6, 4.8), goldMat);
  akCap.position.set(0, 12.8, -9);
  const akLampL = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 2.6, 8), goldMat);
  akLampL.position.set(-5.5, 1.3, -12.5);
  const akLampR = akLampL.clone();
  akLampR.position.x = 5.5;
  ak.add(akHall, akGop, akCap, akLampL, akLampR);
  addSignboard(ak, 'ALAGAR KOVIL · MALA RITUAL', 'அழகர் கோவில் · மாலை & இருமுடி', '#451a03', '#fef08a', '#f59e0b', 0, 5.0, -11.3, 18, 3.0, Math.PI);
  addCrowdPerson(ak, 0, 0.1, -13.2, 0xfef3c7, 0x111827, 0.2, true); // Guru / Priest

  // --- 11. ST. MARY'S CATHEDRAL CHURCH (-85, 392) & JAMIA CRESCENT MOSQUE (92, 392) ---
  const ch = new THREE.Group();
  ch.position.set(-85, 0.16, 452);
  group.add(ch);
  const chNave = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 26), whiteMat);
  chNave.position.y = 4.5;
  const chTower = new THREE.Mesh(new THREE.BoxGeometry(6, 18, 6), whiteMat);
  chTower.position.set(0, 9, -11);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.8, 0.45), goldMat);
  crossV.position.set(0, 20, -11);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.45), goldMat);
  crossH.position.set(0, 20.6, -11);
  ch.add(chNave, chTower, crossV, crossH);
  addSignboard(ch, "ST. MARY'S CATHEDRAL", 'புனித மேரி தேவாலயம்', '#1e293b', '#f8fafc', '#38bdf8', 0, 6.2, -13.4, 13, 2.2, Math.PI);

  const mq = new THREE.Group();
  mq.position.set(92, 0.16, 452);
  group.add(mq);
  const mqBody = new THREE.Mesh(new THREE.BoxGeometry(20, 8, 18), whiteMat);
  mqBody.position.y = 4;
  const mqDome = new THREE.Mesh(new THREE.SphereGeometry(5.8, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), regMat(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.3, metalness: 0.35 })));
  mqDome.position.set(0, 8, 0);
  const minGeo = new THREE.CylinderGeometry(0.9, 1.25, 19, 10);
  for (const sx of [-10.5, 10.5]) {
    const min = new THREE.Mesh(minGeo, whiteMat);
    min.position.set(sx, 9.5, -8.5);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.8, 8), goldMat);
    tip.position.set(sx, 20.2, -8.5);
    mq.add(min, tip);
  }
  mq.add(mqBody, mqDome);
  addSignboard(mq, 'JAMIA CRESCENT MOSQUE', 'ஜாமியா மசூதி · Peace', '#064e3b', '#ecfdf5', '#34d399', 0, 5.8, -9.4, 15, 2.2, Math.PI);

  // --- 12. LIVE CONCERT ARENA: Hiphop Tamizha (Adhi) & Anirudh (385, -290) ---
  const caX = 385;
  const caZ = -290;
  const caStage = new THREE.Mesh(new THREE.BoxGeometry(36, 2.4, 16), steelMat);
  caStage.position.set(caX, 1.2, caZ - 16);
  const caRig = new THREE.Mesh(new THREE.BoxGeometry(38, 1.2, 1.2), steelMat);
  caRig.position.set(caX, 16.5, caZ - 16);
  group.add(caStage, caRig);
  for (const sx of [-18, 18]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 16.5, 8), steelMat);
    leg.position.set(caX + sx, 8.25, caZ - 16);
    group.add(leg);
  }
  addVideoScreen('concert_led', 'Concert Arena LED', caX, 9.6, caZ - 22, 24, 10, 0, 0);
  // Sweeping translucent laser cones
  const laserColors = [0x38bdf8, 0xec4899, 0xa855f7, 0xfacc15];
  for (let i = 0; i < 4; i++) {
    const lCone = new THREE.Mesh(
      new THREE.ConeGeometry(4.2, 24, 12, 1, true),
      regMat(
        new THREE.MeshBasicMaterial({
          color: laserColors[i],
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        })
      )
    );
    lCone.position.set(caX - 12 + i * 8, 14, caZ - 14);
    lCone.rotation.x = 0.55;
    group.add(lCone);
    laserCones.push(lCone);
  }
  for (let i = 0; i < 20; i++) {
    const px = caX - 16 + (i % 5) * 8;
    const pz = caZ - 2 + Math.floor(i / 5) * 5.2;
    const colors = [0x38bdf8, 0xf43f5e, 0xfacc15, 0xa855f7, 0x22c55e];
    const fig = addCrowdPerson(group, px, 0.16, pz, colors[i % colors.length], 0x111827, i * 0.55, true);
    crowdFigures.push({ mesh: fig, baseX: px, baseY: 0.16, baseZ: pz, phase: i * 0.55, isConcert: true });
  }

  // --- 13. CHEPAUK CRICKET STADIUM: Live 1,00,000+ Crowd Simulation & Automated Match (420, 85) ---
  const stX = 420;
  const stZ = 85;
  const cricketStadium = createCricketStadium(stX, stZ, onStadiumBoundary);
  group.add(cricketStadium.group);

  const setEventTheme = (themeId: EventThemeId) => {
    const def = PUBLIC_EVENT_THEMES.find((t) => t.id === themeId) ?? PUBLIC_EVENT_THEMES[0];
    stageBackdropMat.color.setHex(def.bannerHex);
    stageTrimMat.color.setHex(def.accentHex);
    const nextTex = regTex(
      textures.createSignboardTexture(
        'FICTIONAL EVENT · PUBLIC RALLY',
        `${def.partyTag} · ${def.titleEn}`,
        def.bannerColor,
        '#ffffff',
        def.accentColor
      )
    );
    evSignMat.map = nextTex;
    evSignMat.emissiveMap = nextTex;
    evSignMat.needsUpdate = true;
  };

  let strobeClock = 0;
  let videoTick = 0;

  const update = (dt: number, time: number, _nightFactor: number, playerPos: THREE.Vector3) => {
    strobeClock += dt;
    const flash = Math.floor(strobeClock * 6) % 2 === 0;
    redCrossMat.color.setHex(flash ? 0xff2222 : 0x660808);
    blueStrobeMat.color.setHex(flash ? 0x0b2566 : 0x3b82f6);

    // Gentle wind sway on cloth banners & concert laser sweeps
    for (let i = 0; i < bannerMeshes.length; i++) {
      bannerMeshes[i].rotation.x = Math.sin(time * 2.1 + i) * 0.08;
    }
    for (let i = 0; i < laserCones.length; i++) {
      laserCones[i].rotation.z = Math.sin(time * (1.8 + i * 0.35) + i) * 0.52;
      laserCones[i].rotation.x = 0.52 + Math.cos(time * 1.4 + i) * 0.18;
    }

    // Rally panic timer decay
    if (rallyPanicTimer > 0) rallyPanicTimer = Math.max(0, rallyPanicTimer - dt);

    // Subtle festive crowd bounce, BPM concert jump, or dynamic non-graphic rally panic scattering
    const panicFactor = Math.min(1, rallyPanicTimer / 4);
    for (let i = 0; i < crowdFigures.length; i++) {
      const f = crowdFigures[i];
      if (f.isRally && rallyPanicTimer > 0) {
        const dirX = f.baseX >= 0 ? 1 : -1;
        const spread = (1 - panicFactor) * 14 + 4 + (i % 4) * 1.4;
        const targetX = f.baseX + dirX * spread;
        const targetZ = f.baseZ - (6 + (i % 5) * 2.2);
        f.mesh.position.x = THREE.MathUtils.damp(f.mesh.position.x, targetX, 2.2, dt);
        f.mesh.position.z = THREE.MathUtils.damp(f.mesh.position.z, targetZ, 2.2, dt);
        f.mesh.position.y = f.baseY + Math.abs(Math.sin(time * 9.5 + f.phase)) * 0.22;
      } else if (f.isConcert) {
        f.mesh.position.y = f.baseY + Math.abs(Math.sin(time * 7.2 + f.phase)) * 0.34;
      } else {
        f.mesh.position.x = THREE.MathUtils.damp(f.mesh.position.x, f.baseX, 1.5, dt);
        f.mesh.position.z = THREE.MathUtils.damp(f.mesh.position.z, f.baseZ, 1.5, dt);
        f.mesh.position.y = f.baseY + Math.abs(Math.sin(time * 2.2 + f.phase)) * 0.09;
      }
    }

    // Update Chepauk stadium live match, instanced crowd wave & fireworks
    cricketStadium.update(dt, time, playerPos);

    // Distance-gated animated video screens (smooth ~12 FPS promo playback, pause distant screens for Android performance!)
    videoTick += dt;
    if (videoTick >= 0.085) {
      const stepDt = videoTick;
      videoTick = 0;
      for (const vp of videoPlayers) {
        const dist = playerPos.distanceTo(vp.pos);
        vp.lastDist = dist;
        if (vp.playing && dist < 185) {
          vp.frameClock += stepDt;
          drawVideoFrame(vp, vp.frameClock);
        }
      }
    }
  };

  const getGroundHeight = (x: number, z: number): number | null => {
    if (x >= -405 && x <= 365 && z >= 371 && z <= 550) {
      return 0.18;
    }
    return null;
  };

  const getNearestVideoScreen = (playerPos: THREE.Vector3): VideoScreenHudState | null => {
    let best: AnimatedVideoPlayer | null = null;
    let bestDist = 42;
    for (const vp of videoPlayers) {
      const d = playerPos.distanceTo(vp.pos);
      if (d < bestDist) {
        bestDist = d;
        best = vp;
      }
    }
    if (!best) return null;
    const ch = VIDEO_CHANNEL_LIST[best.channelIndex % VIDEO_CHANNEL_LIST.length];
    return {
      id: best.id,
      locationName: best.locationName,
      channelTitle: ch.title,
      tamilTitle: ch.tamilTitle,
      playing: best.playing,
      distanceM: Math.round(bestDist),
    };
  };

  return {
    group,
    colliders,
    exploreSites,
    getGroundHeight,
    setEventTheme,
    toggleVideoScreenPlayback: (screenId: string) => {
      const vp = videoPlayers.find((v) => v.id === screenId);
      if (!vp) return false;
      vp.playing = !vp.playing;
      drawVideoFrame(vp, vp.frameClock);
      return vp.playing;
    },
    cycleVideoScreenChannel: (screenId: string) => {
      const vp = videoPlayers.find((v) => v.id === screenId);
      if (!vp) return;
      vp.channelIndex = (vp.channelIndex + 1) % VIDEO_CHANNEL_LIST.length;
      drawVideoFrame(vp, vp.frameClock);
    },
    getNearestVideoScreen,
    isNearEventGround: (p: THREE.Vector3) => Math.hypot(p.x - evX, p.z - evZ) < 38,
    isNearMarriageHall: (p: THREE.Vector3) => Math.hypot(p.x - mhX, p.z - mhZ) < 36,
    triggerRallyPanic: () => {
      rallyPanicTimer = 18;
    },
    isRallyPanicActive: () => rallyPanicTimer > 0,
    update,
    dispose: () => {
      cricketStadium.dispose();
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      dynamicMats.forEach((m) => m.dispose());
      dynamicTexs.forEach((t) => t.dispose());
      scene.remove(group);
    },
  };
}
