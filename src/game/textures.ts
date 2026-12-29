import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface BuildingTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export interface TextureLibrary {
  roadMap: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  highwayMap: THREE.CanvasTexture;
  crosswalkMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  waterBumpMap: THREE.CanvasTexture;
  helipadMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  glowDiscMap: THREE.CanvasTexture;
  carbonMap: THREE.CanvasTexture;
  tireTreadMap: THREE.CanvasTexture;
  stationBayMap: THREE.CanvasTexture;
  stationSignMap: THREE.CanvasTexture;
  pumpDisplayMap: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  gopuramMap: THREE.CanvasTexture;
  tileRoofMap: THREE.CanvasTexture;
  pavementTileMap: THREE.CanvasTexture;
  shutterMap: THREE.CanvasTexture;
  templeMandalaCeilingMap: THREE.CanvasTexture;
  carvedGraniteMap: THREE.CanvasTexture;
  carvedGraniteBump: THREE.CanvasTexture;
  marketTarpBlueMap: THREE.CanvasTexture;
  marketTarpRedMap: THREE.CanvasTexture;
  indianFuelFasciaMap: THREE.CanvasTexture;
  indianWallSets: Array<{ map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; colorHex: string }>;
  createPriceBoardTexture: (pricePerL: number, name: string) => THREE.CanvasTexture;
  createSignboardTexture: (
    title: string,
    subtitle: string,
    bgHex: string,
    fgHex: string,
    accentHex: string
  ) => THREE.CanvasTexture;
  createTamilSignboardTexture: (
    tamilTitle: string,
    engTitle: string,
    bgHex: string,
    fgHex: string,
    accentHex: string
  ) => THREE.CanvasTexture;
  buildingSets: BuildingTextureSet[];
  dispose: () => void;
}

function configureTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  wrap: THREE.Wrapping = THREE.RepeatWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

function createRoadTextures(anisotropy: number) {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rctx = rc.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d')!;

  const rand = mulberry32(101);
  ctx.fillStyle = '#24282f';
  ctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#b8b8b8';
  rctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Fine asphalt mineral aggregate for realistic micro-bump & grain
  for (let i = 0; i < 20000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 26 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);

    const rv = 152 + Math.floor(rand() * 68);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, 2, 2);

    const bv = 95 + Math.floor(rand() * 65);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Subtle darker tire tracks per lane
  const lanes = [w * 0.16, w * 0.34, w * 0.66, w * 0.84];
  for (const lx of lanes) {
    const grad = ctx.createLinearGradient(lx - 28, 0, lx + 28, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(8,10,14,0.32)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(lx - 28, 0, 56, h);

    const rgrad = rctx.createLinearGradient(lx - 26, 0, lx + 26, 0);
    rgrad.addColorStop(0, 'rgba(130,130,130,0)');
    rgrad.addColorStop(0.5, 'rgba(82,82,82,0.52)');
    rgrad.addColorStop(1, 'rgba(130,130,130,0)');
    rctx.fillStyle = rgrad;
    rctx.fillRect(lx - 26, 0, 52, h);
  }

  // Subtle asphalt patching & faint longitudinal tar seams for lived-in realism
  for (let p = 0; p < 5; p++) {
    const px = 40 + rand() * (w - 80);
    const py = rand() * h;
    const pw = 24 + rand() * 58;
    const ph = 32 + rand() * 72;
    ctx.fillStyle = `rgba(22,25,30,${0.18 + rand() * 0.14})`;
    ctx.fillRect(px, py, pw, ph);
    rctx.fillStyle = `rgba(115,115,115,${0.25 + rand() * 0.2})`;
    rctx.fillRect(px, py, pw, ph);
  }
  ctx.strokeStyle = 'rgba(14,16,20,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 0);
  ctx.lineTo(w * 0.5, h);
  ctx.stroke();

  // Outer shoulder solid white lines with slight road wear
  ctx.fillStyle = 'rgba(221,226,232,0.92)';
  ctx.fillRect(14, 0, 8, h);
  ctx.fillRect(w - 22, 0, 8, h);

  // Double amber center lines
  ctx.fillStyle = '#e0a224';
  ctx.fillRect(w / 2 - 11, 0, 7, h);
  ctx.fillRect(w / 2 + 4, 0, 7, h);

  // Dashed lane dividers & retroreflective cat's-eye road studs
  ctx.fillStyle = 'rgba(220,226,234,0.9)';
  for (let y = 16; y < h; y += 96) {
    ctx.fillRect(w * 0.25 - 3, y, 6, 48);
    ctx.fillRect(w * 0.75 - 3, y, 6, 48);
    // Center amber cat's-eye studs & crisp white lane studs
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(w * 0.5 - 3, y + 6, 6, 6);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(w * 0.25 - 2, y + 68, 4, 5);
    ctx.fillRect(w * 0.75 - 2, y + 68, 4, 5);
    ctx.fillStyle = 'rgba(220,226,234,0.9)';
    rctx.fillStyle = '#383838';
    rctx.fillRect(w * 0.5 - 3, y + 6, 6, 6);
    bctx.fillStyle = '#d4d4d4';
    bctx.fillRect(w * 0.5 - 3, y + 6, 6, 6);
  }

  return {
    roadMap: configureTex(c, anisotropy, true, 1, 1),
    roadRoughness: configureTex(rc, anisotropy, false, 1, 1),
    roadBump: configureTex(bc, anisotropy, false, 1, 1),
  };
}

function createHighwayTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(204);

  ctx.fillStyle = '#2c3139';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9500; i++) {
    const v = 34 + Math.floor(rand() * 22);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  ctx.fillStyle = '#606770';
  ctx.fillRect(0, 0, 26, 512);
  ctx.fillRect(486, 0, 26, 512);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(34, 0, 7, 512);
  ctx.fillRect(471, 0, 7, 512);

  ctx.fillStyle = '#eab308';
  ctx.fillRect(248, 0, 6, 512);
  ctx.fillRect(258, 0, 6, 512);

  ctx.fillStyle = '#cbd5e1';
  for (let y = 12; y < 512; y += 96) {
    ctx.fillRect(138, y, 6, 48);
    ctx.fillRect(368, y, 6, 48);
  }

  return configureTex(c, anisotropy, true, 1, 1);
}

function createCrosswalkTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(309);

  ctx.fillStyle = '#23272e';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10000; i++) {
    const v = 25 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  ctx.fillStyle = 'rgba(228, 234, 242, 0.9)';
  const stripeCount = 9;
  const start = 58;
  const span = 512 - start * 2;
  const step = span / stripeCount;

  for (let i = 0; i < stripeCount; i++) {
    const pos = start + i * step + 4;
    const thick = step * 0.52;
    ctx.fillRect(pos, 18, thick, 44);
    ctx.fillRect(pos, 512 - 62, thick, 44);
    ctx.fillRect(18, pos, 44, thick);
    ctx.fillRect(512 - 62, pos, 44, thick);
  }

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(72, 72, 368, 368);

  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function createSidewalkTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(411);

  ctx.fillStyle = '#828892';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 5000; i++) {
    const v = 110 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  ctx.strokeStyle = 'rgba(38,43,50,0.48)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  // Subtle paving-stone corner wear & warm curb dust
  const dust = ctx.createLinearGradient(0, 224, 0, 256);
  dust.addColorStop(0, 'rgba(92,76,58,0)');
  dust.addColorStop(1, 'rgba(92,76,58,0.28)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 224, 256, 32);

  return configureTex(c, anisotropy, true, 6, 6);
}

function createGrassTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(512);

  ctx.fillStyle = '#335334';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const g = 70 + Math.floor(rand() * 48);
    const r = 40 + Math.floor(rand() * 26);
    const b = 34 + Math.floor(rand() * 20);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 3);
  }

  return configureTex(c, anisotropy, true, 4, 4);
}

function createWaterBumpTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const nx = (x / 256) * Math.PI * 2;
      const ny = (y / 256) * Math.PI * 2;
      const w =
        Math.sin(nx * 4 + ny * 2) * 0.3 +
        Math.sin(ny * 6 - nx * 3) * 0.25 +
        Math.cos(nx * 8 + ny * 7) * 0.2 +
        Math.sin(nx * 14 - ny * 10) * 0.12;
      const v = Math.floor(128 + w * 95);
      const idx = (y * 256 + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTex(c, anisotropy, false, 12, 12);
}

function createHelipadTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(607);

  ctx.fillStyle = '#252a32';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const v = 30 + Math.floor(rand() * 20);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 212, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.setLineDash([28, 18]);
  ctx.beginPath();
  ctx.arc(256, 256, 178, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(172, 146, 36, 220);
  ctx.fillRect(304, 146, 36, 220);
  ctx.fillRect(172, 238, 168, 36);

  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function createContactShadowTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0,0,0,0.78)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.36)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function createGlowDiscTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.46)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function createCarbonTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#17191d';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#242932' : '#14171c';
      ctx.fillRect(x, y, 4, 8);
      ctx.fillStyle = alt ? '#1b1f26' : '#292e37';
      ctx.fillRect(x + 4, y, 4, 8);
    }
  }
  return configureTex(c, anisotropy, true, 6, 6);
}

function createTireTreadTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#a8a8a8';
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(10, y + 2, 42, 10);
    ctx.fillRect(76, y + 6, 42, 10);
  }
  return configureTex(c, anisotropy, false, 4, 2);
}

function createStationBayTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(822);

  ctx.fillStyle = '#333942';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8000; i++) {
    const v = 42 + Math.floor(rand() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  // Crisp concrete bay apron stripes
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 464, 464);

  // Inner lane dividers for 3 refueling bays
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 6;
  ctx.setLineDash([24, 16]);
  ctx.beginPath();
  ctx.moveTo(176, 48);
  ctx.lineTo(176, 464);
  ctx.moveTo(336, 48);
  ctx.lineTo(336, 464);
  ctx.stroke();
  ctx.setLineDash([]);

  // FUEL bay text
  ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
  ctx.font = '700 42px Oxanium, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FUEL', 100, 420);
  ctx.fillText('FUEL', 256, 420);
  ctx.fillText('FUEL', 412, 420);

  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function createStationSignTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c1624';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 108, 512, 20);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 512, 10);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 54px Oxanium, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AMPERE FUEL', 256, 78);

  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function createPumpDisplayTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#09111c';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 176);

  ctx.fillStyle = '#f59e0b';
  ctx.font = '700 32px Oxanium, sans-serif';
  ctx.fillText('READY', 22, 54);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 26px Oxanium, sans-serif';
  ctx.fillText('LITRES  000', 22, 106);
  ctx.fillStyle = '#34d399';
  ctx.fillText('AERO-FUEL', 22, 154);

  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function buildPriceBoardTexture(
  anisotropy: number,
  pricePerL: number,
  name: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0d1522';
  ctx.fillRect(0, 0, 256, 384);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 62);
  ctx.fillStyle = '#0b1120';
  ctx.font = '700 30px Oxanium, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ENERGY', 128, 42);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px Oxanium, sans-serif';
  ctx.fillText(name.toUpperCase().slice(0, 14), 128, 96);

  // Price rows (realistic Tamil Nadu INR fuel pricing)
  const rows = [
    { label: 'PETROL', price: `₹${pricePerL.toFixed(2)}`, color: '#38bdf8' },
    { label: 'DIESEL', price: `₹${(pricePerL - 8.4).toFixed(2)}`, color: '#34d399' },
    { label: 'EV FAST', price: '₹14.50', color: '#f59e0b' },
  ];
  rows.forEach((r, i) => {
    const y = 136 + i * 74;
    ctx.fillStyle = '#060a10';
    ctx.fillRect(18, y, 220, 58);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 15px Oxanium, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(r.label, 28, y + 36);
    ctx.fillStyle = r.color;
    ctx.font = '700 30px Oxanium, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(r.price, 228, y + 40);
  });

  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function createBuildingFacade(
  anisotropy: number,
  seed: number,
  wallColor: string,
  mullionColor: string,
  glassBase: string,
  rows: number,
  cols: number,
  litChance: number,
  warmPalette: string[]
): BuildingTextureSet {
  const w = 512;
  const h = 512;
  const rand = mulberry32(seed);

  const albedo = document.createElement('canvas');
  albedo.width = w;
  albedo.height = h;
  const actx = albedo.getContext('2d')!;

  const emissive = document.createElement('canvas');
  emissive.width = w;
  emissive.height = h;
  const ectx = emissive.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = w;
  rough.height = h;
  const rctx = rough.getContext('2d')!;

  const bump = document.createElement('canvas');
  bump.width = w;
  bump.height = h;
  const bctx = bump.getContext('2d')!;

  actx.fillStyle = wallColor;
  actx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#e0e0e0'; // outer walls raised
  bctx.fillRect(0, 0, w, h);

  // Subtle architectural concrete/plaster surface grain for realistic close-up reads
  for (let i = 0; i < 3200; i++) {
    const gx = rand() * w;
    const gy = rand() * h;
    const ga = 0.03 + rand() * 0.06;
    actx.fillStyle = rand() > 0.5 ? `rgba(255,250,240,${ga})` : `rgba(18,22,28,${ga})`;
    actx.fillRect(gx, gy, 3, 2);
  }

  const cellW = w / cols;
  const cellH = h / rows;
  const padX = cellW * 0.14;
  const padY = cellH * 0.18;

  for (let r = 0; r < rows; r++) {
    const rowY = r * cellH;
    // Projecting floor slab / spandrel band with subtle under-ledge AO shadow
    actx.fillStyle = mullionColor;
    actx.fillRect(0, rowY, w, Math.max(3, padY * 0.78));
    const aoGrad = actx.createLinearGradient(0, rowY + padY * 0.72, 0, rowY + padY * 1.45);
    aoGrad.addColorStop(0, 'rgba(6,10,16,0.42)');
    aoGrad.addColorStop(1, 'rgba(6,10,16,0)');
    actx.fillStyle = aoGrad;
    actx.fillRect(0, rowY + padY * 0.72, w, padY * 0.75);
    bctx.fillStyle = '#f8f8f8';
    bctx.fillRect(0, rowY, w, Math.max(3, padY * 0.72));

    for (let c = 0; c < cols; c++) {
      const x = c * cellW + padX;
      const y = rowY + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 1.4;

      // Dark outer recessed window frame
      actx.fillStyle = 'rgba(10,14,20,0.68)';
      actx.fillRect(x - 2, y - 2, ww + 4, wh + 4);

      const shade = 0.8 + rand() * 0.36;
      const base = new THREE.Color(glassBase).multiplyScalar(shade);
      actx.fillStyle = `#${base.getHexString()}`;
      actx.fillRect(x, y, ww, wh);

      // Interior blinds, ceiling slab reflection & sky horizon bounce
      if (rand() < 0.42) {
        actx.fillStyle = 'rgba(16, 22, 32, 0.38)';
        actx.fillRect(x, y, ww, wh * (0.22 + rand() * 0.48));
      }
      if (rand() < 0.16) {
        // Occasional warm interior room tint visible even at dusk
        actx.fillStyle = 'rgba(218, 178, 118, 0.16)';
        actx.fillRect(x + 2, y + wh * 0.35, ww - 4, wh * 0.6);
      }

      const grad = actx.createLinearGradient(x, y, x, y + wh);
      grad.addColorStop(0, 'rgba(220,238,255,0.34)');
      grad.addColorStop(0.45, 'rgba(128,175,215,0.08)');
      grad.addColorStop(1, 'rgba(6,12,22,0.32)');
      actx.fillStyle = grad;
      actx.fillRect(x, y, ww, wh);

      // Subtle center vertical pane divider
      actx.fillStyle = 'rgba(14,20,28,0.52)';
      actx.fillRect(x + ww * 0.49, y, 2, wh);

      // Raised light window sill ledge
      actx.fillStyle = 'rgba(210,218,226,0.22)';
      actx.fillRect(x - 1, y + wh, ww + 2, 2);
      bctx.fillStyle = '#f2f2f2';
      bctx.fillRect(x - 1, y + wh, ww + 2, 2);

      // Recessed window pane in bump map
      bctx.fillStyle = '#383838';
      bctx.fillRect(x, y, ww, wh);

      // Glossy glass specular reflection in roughness map
      const gr = 18 + Math.floor(rand() * 24);
      rctx.fillStyle = `rgb(${gr},${gr},${gr})`;
      rctx.fillRect(x, y, ww, wh);

      if (rand() < litChance) {
        const colHex = warmPalette[Math.floor(rand() * warmPalette.length)];
        const intensity = 0.56 + rand() * 0.44;
        const ec = new THREE.Color(colHex).multiplyScalar(intensity);
        ectx.fillStyle = `#${ec.getHexString()}`;
        ectx.fillRect(x + 1, y + 1, ww * 0.48 - 1, wh - 2);
        if (rand() > 0.22) {
          ectx.fillRect(x + ww * 0.51, y + 1, ww * 0.48 - 1, wh - 2);
        }
      }
    }
  }

  actx.fillStyle = mullionColor;
  for (let c = 0; c < cols; c++) {
    actx.fillRect(c * cellW, 0, Math.max(2, padX * 0.5), h);
    bctx.fillStyle = '#f5f5f5';
    bctx.fillRect(c * cellW, 0, Math.max(2, padX * 0.5), h);
  }

  // Subtle vertical rain-streak weathering at top & base AO grounding shadow
  const topAO = actx.createLinearGradient(0, 0, 0, 28);
  topAO.addColorStop(0, 'rgba(6,8,12,0.34)');
  topAO.addColorStop(1, 'rgba(6,8,12,0)');
  actx.fillStyle = topAO;
  actx.fillRect(0, 0, w, 28);
  const botAO = actx.createLinearGradient(0, h - 34, 0, h);
  botAO.addColorStop(0, 'rgba(6,8,12,0)');
  botAO.addColorStop(1, 'rgba(6,8,12,0.36)');
  actx.fillStyle = botAO;
  actx.fillRect(0, h - 34, w, 34);

  return {
    map: configureTex(albedo, anisotropy, true, 1, 1),
    emissiveMap: configureTex(emissive, anisotropy, true, 1, 1),
    roughnessMap: configureTex(rough, anisotropy, false, 1, 1),
    bumpMap: configureTex(bump, anisotropy, false, 1, 1),
  };
}

function createSandTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(901);
  ctx.fillStyle = '#d4b886';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8500; i++) {
    const v = Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${202 + v},${172 + v},${118 + v})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  // subtle wind ripple lines
  ctx.strokeStyle = 'rgba(170,138,88,0.22)';
  ctx.lineWidth = 3;
  for (let y = 12; y < 256; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + 6, 170, y - 6, 256, y);
    ctx.stroke();
  }
  return configureTex(c, anisotropy, true, 6, 6);
}

function createGopuramTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const stripeColors = ['#c95432', '#e8b948', '#f0e5d1', '#3b7f9c', '#b4423b', '#3a8b5c'];
  const rows = 8;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = stripeColors[r % stripeColors.length];
    ctx.fillRect(0, r * rh, 256, rh);
    ctx.fillStyle = 'rgba(20,12,8,0.34)';
    ctx.fillRect(0, r * rh + rh - 4, 256, 4);
    // Miniature carved niche motifs
    for (let x = 8; x < 256; x += 28) {
      ctx.fillStyle = r % 2 === 0 ? '#f7e6c4' : '#d97a41';
      ctx.fillRect(x, r * rh + 6, 14, rh - 14);
      ctx.fillStyle = 'rgba(30,16,8,0.45)';
      ctx.fillRect(x + 3, r * rh + 10, 8, rh - 22);
    }
  }
  return configureTex(c, anisotropy, true, 2, 1);
}

function createTileRoofTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#8b3a24';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(777);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const shade = Math.floor(rand() * 26);
      ctx.fillStyle = `rgb(${128 + shade},${48 + Math.floor(shade * 0.5)},${30 + Math.floor(shade * 0.3)})`;
      ctx.fillRect(x + 1, y + 1, 14, 14);
    }
  }
  return configureTex(c, anisotropy, true, 4, 4);
}

function buildSignboardTexture(
  anisotropy: number,
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 148, 512, 12);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 20, 492, 120);

  ctx.fillStyle = fgHex;
  ctx.font = '700 40px Oxanium, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title.slice(0, 22), 256, 80);

  ctx.fillStyle = accentHex;
  ctx.font = '600 22px Oxanium, sans-serif';
  ctx.fillText(subtitle.toUpperCase().slice(0, 32), 256, 120);

  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function createPavementTileTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(1203);
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 256, 256);
  const cols = 8;
  const rows = 8;
  const tw = 256 / cols;
  const th = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const isAlt = (r + k) % 2 === 0;
      const v = Math.floor(rand() * 20);
      ctx.fillStyle = isAlt ? `rgb(${168 - v},${92 - Math.floor(v * 0.5)},${78 - Math.floor(v * 0.5)})` : `rgb(${148 - v},${144 - v},${136 - v})`;
      ctx.fillRect(k * tw + 2, r * th + 2, tw - 4, th - 4);
    }
  }
  return configureTex(c, anisotropy, true, 2, 16);
}

function createShutterTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 12) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, y + 6, 256, 4);
  }
  // Vertical side lock guide & weathered dirt near bottom
  const dirt = ctx.createLinearGradient(0, 175, 0, 256);
  dirt.addColorStop(0, 'rgba(55,42,30,0)');
  dirt.addColorStop(1, 'rgba(55,42,30,0.48)');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, 175, 256, 81);
  return configureTex(c, anisotropy, true, 1, 1);
}

function createWeatheredIndianWall(anisotropy: number, seed: number, baseHex: string) {
  const w = 256;
  const h = 256;
  const rand = mulberry32(seed);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, w, h);

  // Subtle plaster grain & weathered patches
  for (let i = 0; i < 4200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const alpha = 0.04 + rand() * 0.09;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,248,230,${alpha})` : `rgba(38,28,18,${alpha})`;
    ctx.fillRect(x, y, 3, 3);
    const bv = 110 + Math.floor(rand() * 55);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Vertical rain-streak weathering from roofline & damp base band
  for (let x = 8; x < w; x += 22) {
    if (rand() > 0.4) continue;
    const streakLen = 35 + rand() * 75;
    const sg = ctx.createLinearGradient(x, 0, x, streakLen);
    sg.addColorStop(0, 'rgba(35,30,22,0.22)');
    sg.addColorStop(1, 'rgba(35,30,22,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(x, 0, 5 + rand() * 6, streakLen);
  }
  const baseDirt = ctx.createLinearGradient(0, h - 42, 0, h);
  baseDirt.addColorStop(0, 'rgba(36,28,20,0)');
  baseDirt.addColorStop(1, 'rgba(36,28,20,0.38)');
  ctx.fillStyle = baseDirt;
  ctx.fillRect(0, h - 42, w, 42);

  return {
    map: configureTex(c, anisotropy, true, 1, 1),
    bumpMap: configureTex(bc, anisotropy, false, 1, 1),
    colorHex: baseHex,
  };
}

function buildTamilSignboardTexture(
  anisotropy: number,
  tamilTitle: string,
  engTitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 176;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 176);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 164, 512, 12);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 20, 492, 136);

  ctx.fillStyle = fgHex;
  ctx.font = '700 40px "Noto Sans Tamil", "Latha", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(tamilTitle, 256, 82);

  ctx.fillStyle = accentHex;
  ctx.font = '700 28px Oxanium, system-ui, sans-serif';
  ctx.fillText(engTitle.toUpperCase(), 256, 132);

  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

function createTempleMandalaCeilingTexture(anisotropy: number) {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Vivid South Indian temple cobalt/sky blue background matching Rameswaram & Srirangam corridors
  ctx.fillStyle = '#0d6fb8';
  ctx.fillRect(0, 0, w, h);

  // Ornamental gold & crimson border strips running down both corridor edges
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 26, h);
  ctx.fillRect(w - 26, 0, 26, h);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(26, 0, 10, h);
  ctx.fillRect(w - 36, 0, 10, h);
  for (let y = 8; y < h; y += 24) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(13, y, 5, 0, Math.PI * 2);
    ctx.arc(w - 13, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Two large concentric lotus mandala medallions per tile
  for (const cy of [128, 384]) {
    const cx = w / 2;
    const rings: Array<[number, string]> = [
      [112, '#7c2d12'],
      [104, '#facc15'],
      [94, '#dc2626'],
      [82, '#fef9c3'],
      [72, '#16a34a'],
      [58, '#f97316'],
      [44, '#f8fafc'],
      [30, '#0284c7'],
      [16, '#eab308'],
    ];
    rings.forEach(([r, col]) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Petal rays radiating outward
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.65)' : 'rgba(124,45,18,0.5)';
      ctx.beginPath();
      ctx.moveTo(22, -4);
      ctx.lineTo(100, -10);
      ctx.lineTo(100, 10);
      ctx.lineTo(22, 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  return configureTex(c, anisotropy, true, 1, 3);
}

function createCarvedGraniteTextures(anisotropy: number) {
  const w = 256;
  const h = 256;
  const rand = mulberry32(4409);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = '#8b8378';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Subtle carved ashlar stone courses & weathered moss/soot speckles
  for (let i = 0; i < 6500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 95 + Math.floor(rand() * 58);
    ctx.fillStyle = `rgb(${v + 8},${v + 2},${v - 8})`;
    ctx.fillRect(x, y, 2, 2);
    const bv = 80 + Math.floor(rand() * 90);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }
  for (let y = 0; y < h; y += 32) {
    ctx.fillStyle = 'rgba(32,26,20,0.42)';
    ctx.fillRect(0, y, w, 3);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, y, w, 3);
    // Decorative recessed temple molding border band every 64px
    if (y % 64 === 0) {
      ctx.fillStyle = 'rgba(220,206,182,0.28)';
      ctx.fillRect(0, y + 6, w, 6);
      for (let x = 8; x < w; x += 24) {
        ctx.fillStyle = 'rgba(56,46,38,0.45)';
        ctx.fillRect(x, y + 15, 14, 10);
        bctx.fillStyle = '#4a4a4a';
        bctx.fillRect(x, y + 15, 14, 10);
      }
    }
  }
  return {
    carvedGraniteMap: configureTex(c, anisotropy, true, 1, 2),
    carvedGraniteBump: configureTex(bc, anisotropy, false, 1, 2),
  };
}

function createMarketTarpTexture(anisotropy: number, colA: string, colB: string, colC: string) {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const stripes = [colA, colB, colC, colB];
  const sw = w / 8;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = stripes[i % stripes.length];
    ctx.fillRect(i * sw, 0, sw, h);
  }
  // Subtle woven fabric creases
  for (let y = 0; y < h; y += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, w, 3);
  }
  return configureTex(c, anisotropy, true, 1, 1);
}

function createIndianFuelFasciaTexture(anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  // Iconic Indian highway petrol bunk orange & deep royal blue fascia (matching uploaded photo)
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#035397';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillRect(0, 104, 512, 24);
  // White logo medallion box on left
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(18, 28, 92, 70);
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.arc(64, 63, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#035397';
  ctx.fillRect(42, 56, 44, 14);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 46px Oxanium, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('AMPERE OIL', 128, 72);
  ctx.fillStyle = '#fef08a';
  ctx.font = '600 18px "Noto Sans Tamil", system-ui, sans-serif';
  ctx.fillText('பெட்ரோல் · டீசல் · AERO-FUEL', 130, 96);

  return configureTex(c, anisotropy, true, 1, 1, THREE.ClampToEdgeWrapping);
}

export function createTextureLibrary(anisotropy: number): TextureLibrary {
  const { roadMap, roadRoughness, roadBump } = createRoadTextures(anisotropy);
  const highwayMap = createHighwayTexture(anisotropy);
  const crosswalkMap = createCrosswalkTexture(anisotropy);
  const sidewalkMap = createSidewalkTexture(anisotropy);
  const grassMap = createGrassTexture(anisotropy);
  const waterBumpMap = createWaterBumpTexture(anisotropy);
  const helipadMap = createHelipadTexture(anisotropy);
  const contactShadowMap = createContactShadowTexture(anisotropy);
  const glowDiscMap = createGlowDiscTexture(anisotropy);
  const carbonMap = createCarbonTexture(anisotropy);
  const tireTreadMap = createTireTreadTexture(anisotropy);
  const stationBayMap = createStationBayTexture(anisotropy);
  const stationSignMap = createStationSignTexture(anisotropy);
  const pumpDisplayMap = createPumpDisplayTexture(anisotropy);
  const sandMap = createSandTexture(anisotropy);
  const gopuramMap = createGopuramTexture(anisotropy);
  const tileRoofMap = createTileRoofTexture(anisotropy);
  const pavementTileMap = createPavementTileTexture(anisotropy);
  const shutterMap = createShutterTexture(anisotropy);
  const templeMandalaCeilingMap = createTempleMandalaCeilingTexture(anisotropy);
  const { carvedGraniteMap, carvedGraniteBump } = createCarvedGraniteTextures(anisotropy);
  const marketTarpBlueMap = createMarketTarpTexture(anisotropy, '#0284c7', '#f8fafc', '#1d4ed8');
  const marketTarpRedMap = createMarketTarpTexture(anisotropy, '#dc2626', '#fef08a', '#ea580c');
  const indianFuelFasciaMap = createIndianFuelFasciaTexture(anisotropy);

  // Authentic Tamil Nadu house & shop colours: yellow, pink, turquoise, cream, orange, green, blue
  const indianWallSets = [
    createWeatheredIndianWall(anisotropy, 3101, '#e6b84c'), // Tamil yellow
    createWeatheredIndianWall(anisotropy, 3102, '#d88296'), // Rose pink
    createWeatheredIndianWall(anisotropy, 3103, '#449e99'), // Coastal turquoise
    createWeatheredIndianWall(anisotropy, 3104, '#eadfc8'), // Warm cream
    createWeatheredIndianWall(anisotropy, 3105, '#db8244'), // Terracotta orange
    createWeatheredIndianWall(anisotropy, 3106, '#5f9a6d'), // Tropical green
    createWeatheredIndianWall(anisotropy, 3107, '#4f82b8'), // Heritage blue
  ];

  const dynamicTextures: THREE.CanvasTexture[] = [];
  const createPriceBoardTexture = (pricePerL: number, name: string) => {
    const t = buildPriceBoardTexture(anisotropy, pricePerL, name);
    dynamicTextures.push(t);
    return t;
  };
  const createSignboardTexture = (
    title: string,
    subtitle: string,
    bgHex: string,
    fgHex: string,
    accentHex: string
  ) => {
    const t = buildSignboardTexture(anisotropy, title, subtitle, bgHex, fgHex, accentHex);
    dynamicTextures.push(t);
    return t;
  };
  const createTamilSignboardTexture = (
    tamilTitle: string,
    engTitle: string,
    bgHex: string,
    fgHex: string,
    accentHex: string
  ) => {
    const t = buildTamilSignboardTexture(anisotropy, tamilTitle, engTitle, bgHex, fgHex, accentHex);
    dynamicTextures.push(t);
    return t;
  };

  const buildingSets: BuildingTextureSet[] = [
    createBuildingFacade(anisotropy, 1001, '#263240', '#18212b', '#3a5975', 14, 8, 0.42, [
      '#ffdca8', '#e2f1ff', '#ffcb85', '#bcdfff',
    ]),
    createBuildingFacade(anisotropy, 1002, '#536271', '#36424f', '#527894', 16, 10, 0.36, [
      '#d8ecff', '#ffe1b5', '#f8fbff', '#a8d4ff',
    ]),
    createBuildingFacade(anisotropy, 1003, '#a4937e', '#766756', '#334a5e', 12, 7, 0.38, [
      '#ffd599', '#fff1d6', '#f7c57c',
    ]),
    createBuildingFacade(anisotropy, 1004, '#1a222d', '#10161e', '#26435e', 18, 9, 0.48, [
      '#99e0ff', '#ffdca6', '#d2ecff', '#7fd2f5',
    ]),
    createBuildingFacade(anisotropy, 1005, '#9d6c56', '#6e4939', '#2b3d4c', 10, 6, 0.44, [
      '#ffc97a', '#ffe4b8', '#ffbc6b', '#e6f0ff',
    ]),
    createBuildingFacade(anisotropy, 1006, '#d9cdb8', '#9b8d77', '#2f4b5e', 10, 6, 0.4, [
      '#ffd99e', '#fff0d4', '#ffcf86',
    ]),
    createBuildingFacade(anisotropy, 1007, '#356668', '#224447', '#3f6b78', 12, 8, 0.36, [
      '#ffe1b0', '#d8f1ff', '#fff4df',
    ]),
  ];

  const baseTextures: THREE.Texture[] = [
    roadMap,
    roadRoughness,
    roadBump,
    highwayMap,
    crosswalkMap,
    sidewalkMap,
    grassMap,
    waterBumpMap,
    helipadMap,
    contactShadowMap,
    glowDiscMap,
    carbonMap,
    tireTreadMap,
    stationBayMap,
    stationSignMap,
    pumpDisplayMap,
    sandMap,
    gopuramMap,
    tileRoofMap,
    pavementTileMap,
    shutterMap,
    templeMandalaCeilingMap,
    carvedGraniteMap,
    carvedGraniteBump,
    marketTarpBlueMap,
    marketTarpRedMap,
    indianFuelFasciaMap,
    ...indianWallSets.flatMap((w) => [w.map, w.bumpMap]),
    ...buildingSets.flatMap((s) => [s.map, s.emissiveMap, s.roughnessMap, s.bumpMap]),
  ];

  return {
    roadMap,
    roadRoughness,
    roadBump,
    highwayMap,
    crosswalkMap,
    sidewalkMap,
    grassMap,
    waterBumpMap,
    helipadMap,
    contactShadowMap,
    glowDiscMap,
    carbonMap,
    tireTreadMap,
    stationBayMap,
    stationSignMap,
    pumpDisplayMap,
    sandMap,
    gopuramMap,
    tileRoofMap,
    pavementTileMap,
    shutterMap,
    templeMandalaCeilingMap,
    carvedGraniteMap,
    carvedGraniteBump,
    marketTarpBlueMap,
    marketTarpRedMap,
    indianFuelFasciaMap,
    indianWallSets,
    createPriceBoardTexture,
    createSignboardTexture,
    createTamilSignboardTexture,
    buildingSets,
    dispose: () => {
      baseTextures.forEach((t) => t.dispose());
      dynamicTextures.forEach((t) => t.dispose());
    },
  };
}
