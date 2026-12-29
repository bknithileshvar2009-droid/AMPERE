let cachedLogoImg: HTMLImageElement | null = null;
let logoLoadStarted = false;
const logoListeners = new Set<() => void>();

export const AMPERE_LOGO_URL = '/assets/ampere-logo.jpg';

/**
 * Loads `/assets/ampere-logo.jpg` once and invokes callbacks when ready so both
 * 3D billboards/banners and the 2D promo reel stay in sync without duplicate fetches.
 */
export function getSharedAmpereLogoImage(onReady?: () => void): HTMLImageElement | null {
  if (onReady && (!cachedLogoImg || !cachedLogoImg.complete)) {
    logoListeners.add(onReady);
  }
  if (!logoLoadStarted && typeof Image !== 'undefined') {
    logoLoadStarted = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      cachedLogoImg = img;
      logoListeners.forEach((cb) => {
        try {
          cb();
        } catch {
          // ignore listener callback failure
        }
      });
      logoListeners.clear();
    };
    img.onerror = () => {
      logoListeners.clear();
    };
    img.src = AMPERE_LOGO_URL;
  }
  if (cachedLogoImg && cachedLogoImg.complete && cachedLogoImg.naturalWidth > 0) {
    return cachedLogoImg;
  }
  return null;
}

const PROMO_DURATION_SEC = 9.6;

/**
 * Draws a crisp 16:9 frame of the AMPERE official promo reel into any 2D canvas
 * (shared between the Home Title Menu player and in-game 3D LED video screens).
 */
export function drawAmperePromoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  paused = false
): void {
  const logoImg = getSharedAmpereLogoImage();
  const loopT = ((timeSec % PROMO_DURATION_SEC) + PROMO_DURATION_SEC) % PROMO_DURATION_SEC;

  ctx.save();

  // Shot breakdown matching the official 4-beat trailer:
  // 0.0 - 2.4s: Rainy Neon Boulevard + Temple Festival Billboard + Wedge Car Drift
  // 2.4 - 4.7s: Police Interceptor Pursuit on Wet Asphalt
  // 4.7 - 7.1s: Illuminated Pamban Suspension Bridge Hover Takeoff
  // 7.1 - 9.6s: Coastal Cricket Stadium Fireworks & AMPERE Emblem Endcard
  if (loopT < 2.4) {
    const p = loopT / 2.4;
    drawStreetDriftShot(ctx, w, h, p, timeSec);
  } else if (loopT < 4.7) {
    const p = (loopT - 2.4) / 2.3;
    drawPoliceChaseShot(ctx, w, h, p, timeSec);
  } else if (loopT < 7.1) {
    const p = (loopT - 4.7) / 2.4;
    drawBridgeTakeoffShot(ctx, w, h, p, timeSec);
  } else {
    const p = (loopT - 7.1) / 2.5;
    drawStadiumFinaleShot(ctx, w, h, p, timeSec, logoImg);
  }

  // Subtle letterbox cinema polish + corner emblem lockup (before endcard)
  if (loopT < 8.15 && logoImg) {
    const badgeH = Math.round(h * 0.16);
    const badgeW = badgeH;
    const bx = Math.round(w * 0.025);
    const by = Math.round(h * 0.045);
    ctx.save();
    ctx.fillStyle = 'rgba(7, 10, 16, 0.78)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = Math.max(1.5, w * 0.0028);
    roundRectPath(ctx, bx, by, badgeW, badgeH, Math.round(badgeH * 0.18));
    ctx.fill();
    ctx.stroke();
    ctx.clip();
    ctx.drawImage(logoImg, bx + 2, by + 2, badgeW - 4, badgeH - 4);
    ctx.restore();
  }

  // Subtle rain streaks overlay in outdoor action shots
  if (loopT < 7.3) {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
    ctx.lineWidth = Math.max(1, w * 0.0018);
    for (let i = 0; i < 24; i++) {
      const rx = ((i * 73 + timeSec * 290) % (w + 40)) - 20;
      const ry = ((i * 59 + timeSec * 460) % (h + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - w * 0.015, ry + h * 0.075);
      ctx.stroke();
    }
  }

  // Bottom cinema caption + progress bar
  const barH = Math.max(3, Math.round(h * 0.015));
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.fillRect(0, h - barH, w, barH);
  const progressGrad = ctx.createLinearGradient(0, 0, w, 0);
  progressGrad.addColorStop(0, '#06b6d4');
  progressGrad.addColorStop(0.55, '#38bdf8');
  progressGrad.addColorStop(1, '#ec4899');
  ctx.fillStyle = progressGrad;
  ctx.fillRect(0, h - barH, w * (loopT / PROMO_DURATION_SEC), barH);

  if (paused) {
    ctx.fillStyle = 'rgba(7, 10, 16, 0.45)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, h * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#070a10';
    ctx.beginPath();
    ctx.moveTo(w * 0.482, h * 0.44);
    ctx.lineTo(w * 0.482, h * 0.56);
    ctx.lineTo(w * 0.538, h * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawStreetDriftShot(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  timeSec: number
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#050811');
  sky.addColorStop(1, '#101d34');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Perspective wet road
  const horY = h * 0.58;
  const roadGrad = ctx.createLinearGradient(0, horY, 0, h);
  roadGrad.addColorStop(0, '#111827');
  roadGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, horY, w, h - horY);

  // Neon street puddle reflections & lane dashes
  const dashShift = (timeSec * 380) % 90;
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.lineWidth = Math.max(2, w * 0.004);
  for (let i = 0; i < 6; i++) {
    const t = ((i * 90 + dashShift) % 540) / 540;
    const x1 = w * 0.48 - t * w * 0.34;
    const y1 = horY + t * (h - horY);
    const x2 = x1 - w * 0.045 * (0.3 + t);
    const y2 = y1 + h * 0.05 * (0.3 + t);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // City skyscrapers + Temple Festival billboard on right
  const buildings = [0.08, 0.22, 0.78, 0.91];
  buildings.forEach((bx, idx) => {
    const bw = w * 0.13;
    const bh = h * (0.38 + (idx % 2) * 0.14);
    ctx.fillStyle = '#0c1526';
    ctx.fillRect(bx * w - bw * 0.5, horY - bh, bw, bh);
    // Glowing billboards
    ctx.fillStyle = idx === 2 ? '#7c1d12' : idx % 2 === 0 ? '#0369a1' : '#be185d';
    ctx.fillRect(bx * w - bw * 0.4, horY - bh * 0.78, bw * 0.8, bh * 0.46);
    ctx.strokeStyle = idx === 2 ? '#facc15' : '#38bdf8';
    ctx.lineWidth = Math.max(1.2, w * 0.0025);
    ctx.strokeRect(bx * w - bw * 0.4, horY - bh * 0.78, bw * 0.8, bh * 0.46);
  });

  // White futuristic wedge car drifting across wet road + dual magenta thrusters
  const cx = w * (0.44 + p * 0.14);
  const cy = h * 0.72;
  drawThrusterFlame(ctx, cx - w * 0.12, cy + h * 0.015, w * 0.16, h * 0.036, '#ff1e8e', '#38bdf8');
  drawSideWedgeCar(ctx, cx, cy, w * 0.26, h * 0.14, 0.05);
}

function drawPoliceChaseShot(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  timeSec: number
): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.55, '#111c33');
  bg.addColorStop(1, '#1e293b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Cyan & magenta horizon strips
  ctx.fillStyle = 'rgba(6, 182, 212, 0.22)';
  ctx.fillRect(0, h * 0.5, w, h * 0.03);
  ctx.fillStyle = 'rgba(236, 72, 153, 0.18)';
  ctx.fillRect(0, h * 0.53, w, h * 0.03);

  // Pursuing police cruiser behind on left with red/blue strobe flash
  const px = w * (0.28 + Math.sin(p * 3) * 0.02);
  const py = h * 0.62;
  const flash = Math.floor(timeSec * 12) % 2 === 0;
  ctx.fillStyle = flash ? 'rgba(239, 68, 68, 0.6)' : 'rgba(59, 130, 246, 0.6)';
  ctx.beginPath();
  ctx.arc(px, py - h * 0.055, h * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  roundRectPath(ctx, px - w * 0.075, py - h * 0.03, w * 0.15, h * 0.075, h * 0.015);
  ctx.fill();
  ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
  ctx.fillRect(px - w * 0.025, py - h * 0.048, w * 0.025, h * 0.018);
  ctx.fillStyle = flash ? '#3b82f6' : '#ef4444';
  ctx.fillRect(px, py - h * 0.048, w * 0.025, h * 0.018);

  // Hero car front-3/4 silhouette right foreground with magenta front LED fang bar
  const hx = w * (0.64 - p * 0.05);
  const hy = h * 0.72;
  drawFrontHeroCar(ctx, hx, hy, w * 0.28, h * 0.18);
}

function drawBridgeTakeoffShot(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  timeSec: number
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#040812');
  sky.addColorStop(0.54, '#0c1930');
  sky.addColorStop(1, '#082f49');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Ocean waves shimmer
  const seaY = h * 0.58;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = Math.max(1.2, w * 0.0025);
  for (let row = 0; row < 5; row++) {
    const wy = seaY + row * h * 0.075;
    ctx.beginPath();
    for (let x = 0; x <= w; x += w * 0.06) {
      const y = wy + Math.sin(x * 0.03 + timeSec * 4 + row) * (h * 0.012);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Twin cable-stayed bridge pylons
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.max(2, w * 0.006);
  const pyTop = h * 0.16;
  const pylonX = w * 0.28;
  ctx.beginPath();
  ctx.moveTo(pylonX, pyTop);
  ctx.lineTo(pylonX, seaY + h * 0.14);
  ctx.moveTo(pylonX + w * 0.08, pyTop);
  ctx.lineTo(pylonX + w * 0.08, seaY + h * 0.14);
  ctx.stroke();

  // Stay cables
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
  ctx.lineWidth = Math.max(1, w * 0.0018);
  for (let c = 1; c <= 5; c++) {
    ctx.beginPath();
    ctx.moveTo(pylonX, pyTop + c * h * 0.02);
    ctx.lineTo(pylonX - c * w * 0.055, seaY + h * 0.06);
    ctx.moveTo(pylonX + w * 0.08, pyTop + c * h * 0.02);
    ctx.lineTo(pylonX + w * 0.08 + c * w * 0.07, seaY + h * 0.06);
    ctx.stroke();
  }

  // Hovering cyber wedge car lifting off bridge deck with plasma rings + magenta exhaust
  const liftY = h * (0.64 - p * 0.25);
  const carX = w * (0.48 + p * 0.16);
  drawThrusterFlame(ctx, carX - w * 0.13, liftY + h * 0.01, w * 0.19, h * 0.045, '#ec4899', '#00f2ff');
  // Cyan hover discs underneath
  ctx.strokeStyle = '#00f2ff';
  ctx.lineWidth = Math.max(1.5, w * 0.003);
  for (const ox of [-w * 0.065, w * 0.065]) {
    ctx.beginPath();
    ctx.ellipse(carX + ox, liftY + h * 0.065, w * 0.042, h * 0.015, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawSideWedgeCar(ctx, carX, liftY, w * 0.24, h * 0.13, -0.16);
}

function drawStadiumFinaleShot(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  timeSec: number,
  logoImg: HTMLImageElement | null
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#040610');
  sky.addColorStop(0.65, '#0b1830');
  sky.addColorStop(1, '#09111f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Stadium floodlight beams & emerald oval turf below
  ctx.fillStyle = 'rgba(22, 163, 74, 0.72)';
  ctx.beginPath();
  ctx.ellipse(w * 0.56, h * 0.79, w * 0.28, h * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = Math.max(2, w * 0.004);
  ctx.stroke();

  // Golden & cyan fireworks bursting in night sky
  const bursts = [
    { x: w * 0.62, y: h * 0.25, color: '#fbbf24' },
    { x: w * 0.8, y: h * 0.34, color: '#38bdf8' },
    { x: w * 0.24, y: h * 0.28, color: '#f472b6' },
  ];
  bursts.forEach((b, idx) => {
    const rad = h * (0.07 + 0.05 * Math.abs(Math.sin(timeSec * 2.5 + idx)));
    ctx.strokeStyle = b.color;
    ctx.lineWidth = Math.max(1.2, w * 0.0024);
    for (let r = 0; r < 10; r++) {
      const a = (r / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(b.x + Math.cos(a) * rad * 0.3, b.y + Math.sin(a) * rad * 0.3);
      ctx.lineTo(b.x + Math.cos(a) * rad, b.y + Math.sin(a) * rad);
      ctx.stroke();
    }
  });

  // Hero car banking past stadium lights
  if (p < 0.62) {
    const carX = w * (0.3 + p * 0.55);
    const carY = h * (0.56 - p * 0.16);
    drawThrusterFlame(ctx, carX - w * 0.12, carY + h * 0.01, w * 0.18, h * 0.04, '#ff1e8e', '#38bdf8');
    drawSideWedgeCar(ctx, carX, carY, w * 0.22, h * 0.12, -0.1);
  }

  // Official AMPERE Emblem reveal endcard (p >= 0.42 -> smooth fade in)
  if (p >= 0.36) {
    const alpha = Math.min(1, (p - 0.36) / 0.24);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(7, 10, 16, 0.9)';
    ctx.fillRect(0, 0, w, h);

    if (logoImg) {
      const logoSize = Math.min(w * 0.52, h * 0.72);
      ctx.drawImage(logoImg, (w - logoSize) * 0.5, h * 0.06, logoSize, logoSize);
    } else {
      ctx.fillStyle = '#f8fafc';
      ctx.font = `bold ${Math.round(h * 0.16)}px Oxanium, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('AMPERE', w * 0.5, h * 0.5);
    }

    ctx.fillStyle = '#38bdf8';
    ctx.font = `bold ${Math.max(10, Math.round(h * 0.056))}px Oxanium, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('DRIVE · HOVER · FLY · INDIAN OPEN WORLD', w * 0.5, h * 0.87);
    ctx.restore();
  }
}

function drawThrusterFlame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  halfH: number,
  outerHex: string,
  coreHex: string
): void {
  const grad = ctx.createLinearGradient(x, y, x - len, y);
  grad.addColorStop(0, coreHex);
  grad.addColorStop(0.45, outerHex);
  grad.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y - halfH);
  ctx.lineTo(x - len, y);
  ctx.lineTo(x, y + halfH);
  ctx.closePath();
  ctx.fill();
}

function drawSideWedgeCar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  carW: number,
  carH: number,
  tiltRad: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tiltRad);

  // Sleek white wedge body
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(-carW * 0.48, carH * 0.15);
  ctx.lineTo(-carW * 0.44, -carH * 0.25);
  ctx.lineTo(-carW * 0.1, -carH * 0.52);
  ctx.lineTo(carW * 0.22, -carH * 0.42);
  ctx.lineTo(carW * 0.52, carH * 0.02);
  ctx.lineTo(carW * 0.46, carH * 0.26);
  ctx.lineTo(-carW * 0.48, carH * 0.26);
  ctx.closePath();
  ctx.fill();

  // Tinted canopy glass
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-carW * 0.18, -carH * 0.24);
  ctx.lineTo(-carW * 0.05, -carH * 0.44);
  ctx.lineTo(carW * 0.18, -carH * 0.36);
  ctx.lineTo(carW * 0.24, -carH * 0.16);
  ctx.closePath();
  ctx.fill();

  // Neon magenta tail light & cyan side accent
  ctx.fillStyle = '#ff1e8e';
  ctx.fillRect(-carW * 0.49, -carH * 0.18, carW * 0.05, carH * 0.16);
  ctx.fillStyle = '#00f2ff';
  ctx.fillRect(-carW * 0.3, carH * 0.18, carW * 0.65, carH * 0.06);

  // Wheels
  ctx.fillStyle = '#090d16';
  for (const wx of [-carW * 0.28, carW * 0.27]) {
    ctx.beginPath();
    ctx.arc(wx, carH * 0.26, carH * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFrontHeroCar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  carW: number,
  carH: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Body shell
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(-carW * 0.5, carH * 0.2);
  ctx.lineTo(-carW * 0.42, -carH * 0.15);
  ctx.lineTo(-carW * 0.24, -carH * 0.45);
  ctx.lineTo(carW * 0.24, -carH * 0.45);
  ctx.lineTo(carW * 0.42, -carH * 0.15);
  ctx.lineTo(carW * 0.5, carH * 0.2);
  ctx.lineTo(carW * 0.42, carH * 0.34);
  ctx.lineTo(-carW * 0.42, carH * 0.34);
  ctx.closePath();
  ctx.fill();

  // Windshield
  ctx.fillStyle = '#0b1220';
  ctx.beginPath();
  ctx.moveTo(-carW * 0.22, -carH * 0.4);
  ctx.lineTo(carW * 0.22, -carH * 0.4);
  ctx.lineTo(carW * 0.28, -carH * 0.16);
  ctx.lineTo(-carW * 0.28, -carH * 0.16);
  ctx.closePath();
  ctx.fill();

  // Magenta signature light bar & cyan headlights
  ctx.strokeStyle = '#ff1e8e';
  ctx.lineWidth = Math.max(2, carH * 0.06);
  ctx.beginPath();
  ctx.moveTo(-carW * 0.42, carH * 0.06);
  ctx.lineTo(-carW * 0.18, carH * 0.16);
  ctx.lineTo(carW * 0.18, carH * 0.16);
  ctx.lineTo(carW * 0.42, carH * 0.06);
  ctx.stroke();

  ctx.fillStyle = '#00f2ff';
  ctx.fillRect(-carW * 0.36, -carH * 0.05, carW * 0.13, carH * 0.07);
  ctx.fillRect(carW * 0.23, -carH * 0.05, carW * 0.13, carH * 0.07);

  ctx.restore();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
