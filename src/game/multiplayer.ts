import * as THREE from 'three';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { PlayerIdentityProfile } from '../components/PlayerIdentityModal';
import { paintPlateCanvas } from './vehicle';

export interface RemotePlayerPayload {
  playerId: string;
  name: string;
  numberPlate: string;
  carModel: string;
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  speed: number;
  isFlying: boolean;
  boostActive: boolean;
  cash: number;
  fuel: number;
  updatedAt: number;
}

interface RemotePlayerVisual {
  playerId: string;
  carModel: string;
  numberPlate: string;
  name: string;
  root: THREE.Group;
  body: THREE.Group;
  plateCtx: CanvasRenderingContext2D;
  plateTex: THREE.CanvasTexture;
  labelCtx: CanvasRenderingContext2D;
  labelTex: THREE.CanvasTexture;
  hoverGroup: THREE.Group;
  boostFlameL: THREE.Mesh;
  boostFlameR: THREE.Mesh;
  targetPos: THREE.Vector3;
  targetRotX: number;
  targetRotY: number;
  targetRotZ: number;
  isFlying: boolean;
  boostActive: boolean;
  lastSeenMs: number;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function sanitizePayload(
  profile: PlayerIdentityProfile,
  state: {
    x: number;
    y: number;
    z: number;
    rotX: number;
    rotY: number;
    rotZ: number;
    speed: number;
    isFlying: boolean;
    boostActive: boolean;
    cash: number;
    fuel: number;
  }
): RemotePlayerPayload {
  const cleanName = (profile.name || 'Driver').trim().slice(0, 24) || 'Driver';
  let cleanPlate =
    (profile.numberPlate || 'TN 45 BK 2026')
      .toUpperCase()
      .replace(/[^A-Z0-9 ]/g, '')
      .trim()
      .slice(0, 13) || 'TN 45 BK 2026';
  if (cleanPlate.length < 4) cleanPlate = `${cleanPlate} TN01`.slice(0, 13);

  return {
    playerId: profile.playerId.slice(0, 48),
    name: cleanName,
    numberPlate: cleanPlate,
    carModel: (profile.carModel || 'koenigsegg_jesko').slice(0, 64),
    x: Math.round(clamp(state.x, -1480, 1480) * 100) / 100,
    y: Math.round(clamp(state.y, -45, 880) * 100) / 100,
    z: Math.round(clamp(state.z, -1480, 1480) * 100) / 100,
    rotX: Math.round(clamp(state.rotX, -3.2, 3.2) * 1000) / 1000,
    rotY: Math.round(clamp(state.rotY, -6.5, 6.5) * 1000) / 1000,
    rotZ: Math.round(clamp(state.rotZ, -3.2, 3.2) * 1000) / 1000,
    speed: Math.round(clamp(state.speed, -90, 640) * 10) / 10,
    isFlying: Boolean(state.isFlying),
    boostActive: Boolean(state.boostActive),
    cash: Math.max(0, Math.round(state.cash)),
    fuel: Math.round(clamp(state.fuel, 0, 999) * 10) / 10,
    updatedAt: Date.now(),
  };
}

function paintLabelCanvas(ctx: CanvasRenderingContext2D, name: string, plate: string): void {
  ctx.clearRect(0, 0, 320, 72);
  ctx.fillStyle = 'rgba(7, 11, 20, 0.84)';
  ctx.beginPath();
  ctx.roundRect(6, 6, 308, 60, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 21px Oxanium, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name.slice(0, 18), 160, 32);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 17px Oxanium, monospace';
  ctx.fillText(plate, 160, 56);
}

function buildRemoteMesh(p: RemotePlayerPayload): RemotePlayerVisual {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Pick silhouette category from carModel
  const id = p.carModel.toLowerCase();
  const isBike =
    id.includes('enfield') ||
    id.includes('yamaha') ||
    id.includes('kawasaki') ||
    id.includes('ducati');
  const isAircraft =
    id.includes('cessna') || id.includes('learjet') || id.includes('fighter') || id.includes('space');

  // Deterministic player accent tint from playerId
  let hash = 0;
  for (let i = 0; i < p.playerId.length; i++) {
    hash = (hash * 31 + p.playerId.charCodeAt(i)) >>> 0;
  }
  const colors = [0x38bdf8, 0xf43f5e, 0xf59e0b, 0x22c55e, 0xa855f7, 0xe2e8f0];
  const colorHex = colors[hash % colors.length];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 0.95,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x071a2c,
    metalness: 0.85,
    roughness: 0.12,
  });
  const pinkMat = new THREE.MeshBasicMaterial({ color: 0xff1e8e });
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x00f2ff });

  let plateZ = 2.45;
  let plateY = 0.56;
  let thrustZ = 2.42;

  if (isBike) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 1.85), paintMat);
    frame.position.set(0, 0.68, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.45), glassMat);
    visor.position.set(0, 0.95, -0.58);
    visor.rotation.x = 0.45;
    for (const wz of [-0.82, 0.82]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.16, 14), darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0, 0.35, wz);
      body.add(wheel);
    }
    body.add(frame, visor);
    plateZ = 1.05;
    plateY = 0.65;
    thrustZ = 1.0;
  } else if (isAircraft) {
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 5.8, 12), paintMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.set(0, 1.05, 0);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.09, 1.45), paintMat);
    wings.position.set(0, 1.15, 0.15);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.48, 1.8), glassMat);
    canopy.position.set(0, 1.42, -1.1);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.85), paintMat);
    tailFin.position.set(0, 1.68, 2.45);
    body.add(fuse, wings, canopy, tailFin);
    plateZ = 2.95;
    plateY = 1.05;
    thrustZ = 2.9;
  } else {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.56, 4.75), paintMat);
    hull.position.set(0, 0.56, 0);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.46, 2.15), glassMat);
    cabin.position.set(0, 1.0, 0.06);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 0.08), cyanMat);
    head.position.set(0, 0.56, -2.38);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 0.08), pinkMat);
    tail.position.set(0, 0.72, 2.38);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.06, 0.34), darkMat);
    wing.position.set(0, 1.18, 2.16);
    for (const [wx, wz] of [
      [-0.96, -1.42],
      [0.96, -1.42],
      [-0.98, 1.42],
      [0.98, 1.42],
    ]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.36, wz);
      body.add(wheel);
    }
    body.add(hull, cabin, head, tail, wing);
  }

  // Rear IND 3D Bumper License Plate
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 64;
  const plateCtx = plateCanvas.getContext('2d')!;
  paintPlateCanvas(plateCtx, p.numberPlate);
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const plateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(isBike ? 0.34 : 0.54, isBike ? 0.11 : 0.14, 0.04),
    new THREE.MeshBasicMaterial({ map: plateTex })
  );
  plateMesh.position.set(0, plateY, plateZ);
  body.add(plateMesh);

  // Hover rings when airborne
  const hoverGroup = new THREE.Group();
  const hMat = new THREE.MeshBasicMaterial({
    color: 0x00f2ff,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const [hx, hz] of isBike
    ? [
        [0, -0.82],
        [0, 0.82],
      ]
    : [
        [-0.92, -1.35],
        [0.92, -1.35],
        [-0.92, 1.35],
        [0.92, 1.35],
      ]) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.44, 18), hMat);
    r.rotation.x = -Math.PI / 2;
    r.position.set(hx, 0.18, hz);
    hoverGroup.add(r);
  }
  hoverGroup.visible = false;
  body.add(hoverGroup);

  // Dual thruster flame cones
  const flameGeo = new THREE.ConeGeometry(0.16, 1.35, 10);
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.65);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff1e8e,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const boostFlameL = new THREE.Mesh(flameGeo, flameMat);
  boostFlameL.position.set(isBike ? -0.18 : -0.36, isAircraft ? 0.96 : 0.48, thrustZ);
  const boostFlameR = new THREE.Mesh(flameGeo, flameMat);
  boostFlameR.position.set(isBike ? 0.18 : 0.36, isAircraft ? 0.96 : 0.48, thrustZ);
  boostFlameL.visible = false;
  boostFlameR.visible = false;
  body.add(boostFlameL, boostFlameR);

  // Floating Name + TN Plate Billboard Sprite
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 320;
  labelCanvas.height = 72;
  const labelCtx = labelCanvas.getContext('2d')!;
  paintLabelCanvas(labelCtx, p.name, p.numberPlate);
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const spriteMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.position.set(0, isAircraft ? 2.85 : 2.35, 0);
  sprite.scale.set(3.8, 0.86, 1);
  root.add(sprite);

  root.position.set(p.x, p.y, p.z);
  root.rotation.y = p.rotY;

  return {
    playerId: p.playerId,
    carModel: p.carModel,
    numberPlate: p.numberPlate,
    name: p.name,
    root,
    body,
    plateCtx,
    plateTex,
    labelCtx,
    labelTex,
    hoverGroup,
    boostFlameL,
    boostFlameR,
    targetPos: new THREE.Vector3(p.x, p.y, p.z),
    targetRotX: p.rotX,
    targetRotY: p.rotY,
    targetRotZ: p.rotZ,
    isFlying: p.isFlying,
    boostActive: p.boostActive,
    lastSeenMs: Date.now(),
  };
}

function disposeRemoteVisual(v: RemotePlayerVisual, scene: THREE.Scene): void {
  scene.remove(v.root);
  v.plateTex.dispose();
  v.labelTex.dispose();
  v.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh || (obj as THREE.Sprite).isSprite) {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mt) => mt?.dispose?.());
    }
  });
}

export interface MultiplayerWorldController {
  setProfile: (profile: PlayerIdentityProfile) => void;
  pushState: (state: {
    carModel: string;
    x: number;
    y: number;
    z: number;
    rotX: number;
    rotY: number;
    rotZ: number;
    speed: number;
    isFlying: boolean;
    boostActive: boolean;
    cash: number;
    fuel: number;
  }) => void;
  logPersonalEvent: (category: string, message: string) => void;
  update: (dt: number, time: number) => void;
  getOnlineCount: () => number;
  getOtherPlayerPositions: () => Array<{ x: number; z: number; name: string; plate: string }>;
  dispose: () => void;
}

export function createMultiplayerWorldSync(
  scene: THREE.Scene,
  initialProfile: PlayerIdentityProfile | null
): MultiplayerWorldController {
  let activeProfile: PlayerIdentityProfile | null = initialProfile ? { ...initialProfile } : null;
  const remotes = new Map<string, RemotePlayerVisual>();
  let disposed = false;

  let latestLocalState = {
    carModel: activeProfile?.carModel || 'koenigsegg_jesko',
    x: 0,
    y: 0,
    z: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    speed: 0,
    isFlying: false,
    boostActive: false,
    cash: 12500,
    fuel: 60,
  };
  let lastWrittenX = Infinity;
  let lastWrittenY = Infinity;
  let lastWrittenZ = Infinity;
  let lastWrittenRotY = Infinity;
  let lastWrittenModel = '';
  let lastWrittenFly = false;
  let lastWrittenBoost = false;
  let lastWriteMs = 0;

  // Instant same-browser multi-tab sync (BroadcastChannel) + Firestore cross-device sync
  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('ampere_mp_sync_v1');
      bc.onmessage = (ev) => {
        if (disposed || !ev.data) return;
        if (ev.data.type === 'state' && ev.data.payload) {
          applyRemotePayload(ev.data.payload as RemotePlayerPayload);
        } else if (ev.data.type === 'leave' && typeof ev.data.playerId === 'string') {
          const prev = remotes.get(ev.data.playerId);
          if (prev) {
            disposeRemoteVisual(prev, scene);
            remotes.delete(ev.data.playerId);
          }
        }
      };
    }
  } catch {
    bc = null;
  }

  function applyRemotePayload(p: RemotePlayerPayload): void {
    if (disposed || !p || !p.playerId) return;
    if (activeProfile && p.playerId === activeProfile.playerId) return;
    if (Date.now() - (p.updatedAt || 0) > 18000) return;

    const existing = remotes.get(p.playerId);
    if (!existing) {
      const built = buildRemoteMesh(p);
      remotes.set(p.playerId, built);
      scene.add(built.root);
      return;
    }

    if (existing.carModel !== p.carModel) {
      disposeRemoteVisual(existing, scene);
      const rebuilt = buildRemoteMesh(p);
      remotes.set(p.playerId, rebuilt);
      scene.add(rebuilt.root);
      return;
    }

    if (existing.numberPlate !== p.numberPlate || existing.name !== p.name) {
      existing.numberPlate = p.numberPlate;
      existing.name = p.name;
      paintPlateCanvas(existing.plateCtx, p.numberPlate);
      existing.plateTex.needsUpdate = true;
      paintLabelCanvas(existing.labelCtx, p.name, p.numberPlate);
      existing.labelTex.needsUpdate = true;
    }

    existing.targetPos.set(p.x, p.y, p.z);
    existing.targetRotX = p.rotX;
    existing.targetRotY = p.rotY;
    existing.targetRotZ = p.rotZ;
    existing.isFlying = p.isFlying;
    existing.boostActive = p.boostActive;
    existing.lastSeenMs = Date.now();
  }

  // Subscribe strictly to /players collection (per-player documents, zero shared overwrite)
  const unsubSnapshot = onSnapshot(
    query(collection(db, 'players'), limit(24)),
    (snap) => {
      if (disposed) return;
      const seenIds = new Set<string>();
      snap.forEach((docSnap) => {
        const data = docSnap.data() as RemotePlayerPayload;
        if (!data || !data.playerId) return;
        if (activeProfile && data.playerId === activeProfile.playerId) return;
        if (Date.now() - (data.updatedAt || 0) > 18000) return;
        seenIds.add(data.playerId);
        applyRemotePayload(data);
      });
      for (const [id, vis] of remotes.entries()) {
        if (!seenIds.has(id) && Date.now() - vis.lastSeenMs > 18000) {
          disposeRemoteVisual(vis, scene);
          remotes.delete(id);
        }
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'players', activeProfile?.playerId);
    }
  );

  const flushSyncToCloud = (force = false) => {
    if (disposed || !activeProfile) return;
    const now = Date.now();
    const moved =
      Math.hypot(
        latestLocalState.x - lastWrittenX,
        latestLocalState.y - lastWrittenY,
        latestLocalState.z - lastWrittenZ
      ) > 0.14 ||
      Math.abs(latestLocalState.rotY - lastWrittenRotY) > 0.035 ||
      latestLocalState.carModel !== lastWrittenModel ||
      latestLocalState.isFlying !== lastWrittenFly ||
      latestLocalState.boostActive !== lastWrittenBoost;

    const keepaliveDue = now - lastWriteMs >= 4200;
    if (!force && !moved && !keepaliveDue) return;

    const payload = sanitizePayload(
      { ...activeProfile, carModel: latestLocalState.carModel || activeProfile.carModel },
      latestLocalState
    );

    lastWrittenX = payload.x;
    lastWrittenY = payload.y;
    lastWrittenZ = payload.z;
    lastWrittenRotY = payload.rotY;
    lastWrittenModel = payload.carModel;
    lastWrittenFly = payload.isFlying;
    lastWrittenBoost = payload.boostActive;
    lastWriteMs = now;

    if (bc) {
      try {
        bc.postMessage({ type: 'state', payload });
      } catch {
        // ignore closed channel
      }
    }

    void setDoc(doc(db, 'players', payload.playerId), payload).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, `players/${payload.playerId}`, payload.playerId);
    });
  };

  // Throttled ~10 Hz network interval
  const intervalId = window.setInterval(() => {
    flushSyncToCloud(false);
  }, 105);

  const cleanupPresence = () => {
    if (!activeProfile) return;
    const id = activeProfile.playerId;
    if (bc) {
      try {
        bc.postMessage({ type: 'leave', playerId: id });
      } catch {
        // ignore
      }
    }
    void deleteDoc(doc(db, 'players', id)).catch(() => {});
  };

  const handleBeforeUnload = () => {
    cleanupPresence();
  };
  window.addEventListener('pagehide', handleBeforeUnload);
  window.addEventListener('beforeunload', handleBeforeUnload);

  return {
    setProfile: (profile) => {
      const prevId = activeProfile?.playerId;
      activeProfile = { ...profile };
      if (prevId && prevId !== profile.playerId) {
        void deleteDoc(doc(db, 'players', prevId)).catch(() => {});
      }
      flushSyncToCloud(true);
    },
    pushState: (state) => {
      latestLocalState = { ...state };
    },
    logPersonalEvent: (category, message) => {
      if (disposed || !activeProfile) return;
      const entryId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const entry = {
        id: entryId,
        playerId: activeProfile.playerId,
        category: (category || 'info').slice(0, 32),
        message: (message || 'Event logged').slice(0, 180),
        createdAt: Date.now(),
      };
      // Strictly personal path: /logs/{playerId}/entries/{entryId} (never leaks to other players)
      void setDoc(doc(db, 'logs', activeProfile.playerId, 'entries', entryId), entry).catch((err) => {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `logs/${activeProfile?.playerId}/entries/${entryId}`,
          activeProfile?.playerId
        );
      });
    },
    update: (dt, time) => {
      const now = Date.now();
      const lerpAlpha = 1 - Math.exp(-dt * 12);
      for (const [id, vis] of remotes.entries()) {
        if (now - vis.lastSeenMs > 18000) {
          disposeRemoteVisual(vis, scene);
          remotes.delete(id);
          continue;
        }
        vis.root.position.lerp(vis.targetPos, lerpAlpha);
        // Smooth shortest-angle yaw interpolation
        let dy = vis.targetRotY - vis.root.rotation.y;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        vis.root.rotation.y += dy * lerpAlpha;
        vis.body.rotation.x = THREE.MathUtils.lerp(vis.body.rotation.x, vis.targetRotX, lerpAlpha);
        vis.body.rotation.z = THREE.MathUtils.lerp(vis.body.rotation.z, vis.targetRotZ, lerpAlpha);
        vis.hoverGroup.visible = vis.isFlying;
        const showFlame = vis.boostActive || vis.isFlying;
        vis.boostFlameL.visible = showFlame;
        vis.boostFlameR.visible = showFlame;
        if (showFlame) {
          const fl = (vis.boostActive ? 1.25 : 0.72) + Math.sin(time * 40) * 0.14;
          vis.boostFlameL.scale.set(1, 1, fl);
          vis.boostFlameR.scale.set(1, 1, fl);
        }
      }
    },
    getOnlineCount: () => 1 + remotes.size,
    getOtherPlayerPositions: () =>
      Array.from(remotes.values()).map((r) => ({
        x: r.root.position.x,
        z: r.root.position.z,
        name: r.name,
        plate: r.numberPlate,
      })),
    dispose: () => {
      disposed = true;
      window.clearInterval(intervalId);
      window.removeEventListener('pagehide', handleBeforeUnload);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      cleanupPresence();
      unsubSnapshot();
      bc?.close();
      for (const vis of remotes.values()) {
        disposeRemoteVisual(vis, scene);
      }
      remotes.clear();
    },
  };
}
