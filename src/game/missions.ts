import * as THREE from 'three';
import { MissionDef, MissionId } from './types';

export const MISSIONS: Record<MissionId, MissionDef> = {
  free: {
    id: 'free',
    name: 'Free Roam',
    subtitle: 'Explore the city and discover all 5 landmarks',
    rewardCredits: 0,
    checkpoints: [],
  },
  downtown: {
    id: 'downtown',
    name: 'Downtown Circuit',
    subtitle: 'Drive the grand boulevard, arch bridge, and park loop',
    rewardCredits: 280,
    checkpoints: [
      { x: 0, y: 2.2, z: -60, radius: 10, kind: 'drive', label: 'Midtown Gate' },
      { x: 60, y: 2.2, z: 0, radius: 10, kind: 'drive', label: 'Bay Approach' },
      { x: 180, y: 6.5, z: 0, radius: 11, kind: 'drive', label: 'Grand Arch Bridge' },
      { x: 240, y: 2.2, z: 120, radius: 10, kind: 'drive', label: 'Harbor Turn' },
      { x: 0, y: 2.2, z: 120, radius: 10, kind: 'drive', label: 'South Boulevard' },
      { x: -120, y: 2.2, z: 0, radius: 10, kind: 'drive', label: 'Emerald Park Gate' },
      { x: 0, y: 2.2, z: 0, radius: 11, kind: 'drive', label: 'Finish Plaza' },
    ],
  },
  spire: {
    id: 'spire',
    name: 'AMPERE Spire Run',
    subtitle: 'Take off and weave through high-altitude sky rings',
    rewardCredits: 420,
    checkpoints: [
      { x: 0, y: 24, z: -80, radius: 13, kind: 'flight', label: 'Ascent Gate' },
      { x: -60, y: 58, z: -120, radius: 13, kind: 'flight', label: 'Tower Corridor' },
      { x: -120, y: 92, z: -60, radius: 14, kind: 'flight', label: 'West Spire Pass' },
      { x: -60, y: 128, z: 0, radius: 14, kind: 'flight', label: 'AMPERE Crown Approach' },
      { x: 60, y: 78, z: -60, radius: 14, kind: 'flight', label: 'East Glide' },
      { x: 180, y: 34, z: 0, radius: 15, kind: 'flight', label: 'Arch Bridge Flyover' },
      { x: 180, y: 2.5, z: 180, radius: 16, kind: 'land', label: 'Bayview Landing' },
    ],
  },
  vertiport: {
    id: 'vertiport',
    name: 'Vertiport Hop',
    subtitle: 'Land cleanly across 4 metropolitan vertiport pads',
    rewardCredits: 520,
    checkpoints: [
      { x: -60, y: 36, z: 60, radius: 13, kind: 'land', label: 'Skyhub Roof Pad' },
      { x: 60, y: 46, z: -60, radius: 13, kind: 'land', label: 'Horizon Deck Pad' },
      { x: -60, y: 58, z: -180, radius: 13, kind: 'land', label: 'North Spire Pad' },
      { x: 180, y: 2.2, z: 180, radius: 16, kind: 'land', label: 'Bayview Vertiport' },
    ],
  },
  pilgrimage: {
    id: 'pilgrimage',
    name: 'TN–Kerala Heritage Tour',
    subtitle: 'Visit Srirangam, Thiruvanaikaval, Pamban Bridge, Rameswaram & Sabarimala',
    rewardCredits: 650,
    checkpoints: [
      { x: -120, y: 12, z: -465, radius: 18, kind: 'flight', label: 'Srirangam Gopuram' },
      { x: 120, y: 10, z: -470, radius: 18, kind: 'flight', label: 'Thiruvanaikaval Tank' },
      { x: 490, y: 14, z: 60, radius: 18, kind: 'flight', label: 'Pamban Sea Bridge' },
      { x: 645, y: 12, z: 60, radius: 20, kind: 'flight', label: 'Rameswaram Village' },
      { x: -548, y: 24.5, z: 28, radius: 16, kind: 'land', label: 'Sabarimala Ridge Pad' },
    ],
  },
  film_shoot: {
    id: 'film_shoot',
    name: 'Kollywood Production Run',
    subtitle: 'Assist the film crew across Tech Park, Studio Set, Marina Beach & Secretariat',
    rewardCredits: 480,
    checkpoints: [
      { x: 180, y: 2.4, z: -158, radius: 14, kind: 'drive', label: 'Pick Up Camera Rig' },
      { x: -300, y: 2.4, z: 205, radius: 14, kind: 'drive', label: 'Kollywood Film Set' },
      { x: 445, y: 6.0, z: 280, radius: 18, kind: 'flight', label: 'Marina Beach Shoot' },
      { x: 278, y: 2.4, z: -60, radius: 16, kind: 'drive', label: 'Deliver Cuts · Secretariat' },
    ],
  },
  investigation: {
    id: 'investigation',
    name: 'Civic Patrol Investigation',
    subtitle: 'Follow peaceful witness clues to recover missing heritage plans',
    rewardCredits: 550,
    checkpoints: [
      { x: -60, y: 2.4, z: 320, radius: 15, kind: 'drive', label: 'Bank Clue · Manager Tip' },
      { x: -278, y: 2.4, z: -60, radius: 16, kind: 'drive', label: 'Mall Witness Statement' },
      { x: 616, y: 3.0, z: 72, radius: 18, kind: 'drive', label: 'Coastal Village Trail' },
      { x: 278, y: 2.4, z: -60, radius: 16, kind: 'drive', label: 'File Report · Insp. Murugan' },
    ],
  },
  emergency_rescue: {
    id: 'emergency_rescue',
    name: '108 Ambulance Escort',
    subtitle: 'Clear a safe route from the road incident to Apollo Care Hospital',
    rewardCredits: 460,
    checkpoints: [
      { x: -240, y: 2.4, z: 22, radius: 14, kind: 'drive', label: 'Check Road Incident' },
      { x: -278, y: 2.4, z: 60, radius: 16, kind: 'drive', label: 'Apollo Care Emergency Bay' },
      { x: -240, y: 2.4, z: 195, radius: 14, kind: 'drive', label: 'Report to Traffic Checkpoint' },
    ],
  },
  event_evacuation: {
    id: 'event_evacuation',
    name: 'Public Event Safety Route',
    subtitle: 'Guide fictional rally crowds safely toward Bus & Railway Stations',
    rewardCredits: 490,
    checkpoints: [
      { x: 0, y: 2.4, z: 452, radius: 16, kind: 'drive', label: 'Public Event Stage (Fictional)' },
      { x: -170, y: 2.4, z: 448, radius: 16, kind: 'drive', label: 'Guide to Bus Station' },
      { x: 185, y: 2.4, z: 448, radius: 16, kind: 'drive', label: 'Guide to Railway Station' },
      { x: -305, y: 2.4, z: 442, radius: 16, kind: 'drive', label: 'Check Kalyana Mandapam' },
    ],
  },
};

export const MISSION_ORDER: MissionId[] = [
  'free',
  'downtown',
  'spire',
  'vertiport',
  'pilgrimage',
  'film_shoot',
  'investigation',
  'emergency_rescue',
  'event_evacuation',
];

export interface CheckpointVisual {
  group: THREE.Group;
  ring: THREE.Mesh;
  beam: THREE.Mesh;
  setStyle: (kind: 'drive' | 'flight' | 'land', radius: number) => void;
  update: (time: number) => void;
  dispose: () => void;
}

export function createCheckpointVisual(scene: THREE.Scene): CheckpointVisual {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(8, 0.45, 10, 32), ringMat);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.18, 6, 32), innerMat);
  ring.add(inner);
  group.add(ring);

  const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, 160, 12, 1, true), beamMat);
  beam.position.y = 80;
  group.add(beam);

  let currentKind: 'drive' | 'flight' | 'land' = 'drive';

  const setStyle = (kind: 'drive' | 'flight' | 'land', radius: number) => {
    currentKind = kind;
    const color =
      kind === 'flight' ? 0x38bdf8 : kind === 'land' ? 0xf59e0b : 0x34d399;
    ringMat.color.setHex(color);
    beamMat.color.setHex(color);
    const scale = radius / 10;
    ring.scale.set(scale, scale, scale);
    if (kind === 'land') {
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.6;
    } else {
      ring.rotation.x = 0;
      ring.position.y = 0;
    }
  };

  const update = (time: number) => {
    if (!group.visible) return;
    if (currentKind === 'land') {
      ring.rotation.z = time * 1.1;
      ring.position.y = 1.2 + Math.sin(time * 3.2) * 0.45;
    } else {
      ring.rotation.y = time * 0.8;
    }
    beamMat.opacity = 0.11 + Math.sin(time * 3) * 0.04;
  };

  return {
    group,
    ring,
    beam,
    setStyle,
    update,
    dispose: () => {
      ring.geometry.dispose();
      inner.geometry.dispose();
      beam.geometry.dispose();
      ringMat.dispose();
      innerMat.dispose();
      beamMat.dispose();
      scene.remove(group);
    },
  };
}
