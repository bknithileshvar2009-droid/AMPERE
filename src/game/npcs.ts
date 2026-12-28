import * as THREE from 'three';
import { CityWorld } from './city';
import { NpcProfile, NpcRole } from './types';

interface NpcActor {
  profile: NpcProfile;
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  patrolRadius: number;
  angle: number;
  speed: number;
  routine: 'walk' | 'work' | 'direct_traffic' | 'pray' | 'film' | 'sit';
  phase: number;
  activeX: number;
  activeY: number;
  activeZ: number;
}

export interface NpcSystem {
  group: THREE.Group;
  getNearestInteractable: (playerPos: THREE.Vector3, maxDist?: number) => NpcProfile | null;
  update: (dt: number, time: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

interface RoleStyle {
  shirt: number;
  pants: number;
  skin: number;
  hat?: number;
  prop?: 'helmet' | 'box' | 'briefcase' | 'clipboard' | 'turban' | 'baton' | 'camera' | 'brick';
}

const SKIN_TONES = [0x8d5524, 0xa86f3f, 0x764522, 0xc68642];

const ROLE_STYLES: Record<NpcRole, RoleStyle> = {
  pedestrian: { shirt: 0x0ea5e9, pants: 0x1e293b, skin: 0x9c6638 },
  businessman: { shirt: 0x334155, pants: 0x0f172a, skin: 0xa86f3f, prop: 'briefcase' },
  construction: { shirt: 0xf97316, pants: 0x1e3a8a, skin: 0x8d5524, hat: 0xfacc15, prop: 'brick' },
  shopkeeper: { shirt: 0xfef3c7, pants: 0x7c2d12, skin: 0x9c6638, prop: 'clipboard' },
  restaurant: { shirt: 0xf8fafc, pants: 0x991b1b, skin: 0x8d5524, hat: 0xf8fafc },
  police: { shirt: 0xb59f6b, pants: 0x9c844c, skin: 0x8d5524, hat: 0x6b562d, prop: 'baton' },
  traffic_police: { shirt: 0xf8fafc, pants: 0x1e293b, skin: 0x9c6638, hat: 0xf8fafc, prop: 'baton' },
  doctor: { shirt: 0xf8fafc, pants: 0x0f766e, skin: 0xc68642, prop: 'clipboard' },
  teacher: { shirt: 0x6366f1, pants: 0x1f2937, skin: 0xa86f3f, prop: 'clipboard' },
  student: { shirt: 0x38bdf8, pants: 0x1e293b, skin: 0xb57c4b, prop: 'box' },
  delivery: { shirt: 0xef4444, pants: 0x111827, skin: 0x8d5524, hat: 0xef4444, prop: 'box' },
  tourist: { shirt: 0x10b981, pants: 0xd6d3d1, skin: 0xc68642, hat: 0xfde68a },
  pilgrim: { shirt: 0xea580c, pants: 0xfef9c3, skin: 0x8d5524 },
  film_crew: { shirt: 0x111827, pants: 0x374151, skin: 0x9c6638, hat: 0xdc2626, prop: 'camera' },
  assistance: { shirt: 0x7c6f64, pants: 0x44403c, skin: 0x8d5524 },
};

const SHIRT_VARS = [0x0ea5e9, 0xec4899, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xef4444, 0xfef3c7];

const NPC_SEED_LIST: Array<{
  id: string;
  name: string;
  role: NpcRole;
  roleLabel: string;
  district: string;
  x: number;
  z: number;
  radius: number;
  routine: NpcActor['routine'];
  greeting: string;
  tip: string;
  yOverride?: number;
}> = [
  // Core Midtown Tamil Nadu Bazaar street life (z = -92 .. +92)
  { id: 'murugan_tea', name: 'Murugan', role: 'shopkeeper', roleLabel: 'Tea Master · Tea Kadai', district: 'Midtown Bazaar', x: -14.5, z: -85.0, radius: 1.4, routine: 'work', greeting: 'Vanakkam! Fresh strong filter coffee and ginger tea ready!', tip: 'Stop by any tea bench around Midtown to chat with locals.' },
  { id: 'fruit_selvi', name: 'Selvi', role: 'shopkeeper', roleLabel: 'Fruit Vendor', district: 'Midtown Bazaar', x: -14.2, z: -20.5, radius: 1.3, routine: 'work', greeting: 'Sweet Madurai mangoes and bananas, straight from the orchard!', tip: 'Slow down over the yellow-black speed breakers ahead.' },
  { id: 'barber_kumar', name: 'Kumar', role: 'shopkeeper', roleLabel: 'Barber · Star Shop', district: 'Midtown Bazaar', x: -15.6, z: 48, radius: 1.8, routine: 'work', greeting: 'Vanakkam brother! Quiet afternoon under the neem tree.', tip: 'Check out the Kollywood Film Set west of the city!' },
  { id: 'raja_mech', name: 'Raja', role: 'construction', roleLabel: 'Auto Mechanic', district: 'Midtown Bazaar', x: 15.6, z: -54, radius: 2.0, routine: 'work', greeting: 'Need tire pressure or aero-thruster check? Stop by anytime.', tip: 'Your flying car uses fuel faster in hover and boost modes.' },
  { id: 'meena_tailor', name: 'Meena', role: 'shopkeeper', roleLabel: 'Tailor · Meena Shop', district: 'Midtown Bazaar', x: 15.6, z: -22, radius: 1.8, routine: 'work', greeting: 'Welcome! Silk sarees and custom jackets altered here.', tip: 'Midtown Energy fuel station sits just south down this road.' },
  { id: 'food_muthu', name: 'Muthu', role: 'restaurant', roleLabel: 'Street Food Vendor', district: 'Midtown Bazaar', x: 15.6, z: 48, radius: 1.8, routine: 'work', greeting: 'Hot kothu parotta and dosas sizzling right off the pan!', tip: 'Visit Saravana Bhavan or Spice Darbar for full meals.' },
  { id: 'kandasamy_elder', name: 'Kandasamy', role: 'assistance', roleLabel: 'Citizen', district: 'Midtown Bazaar', x: 15.2, z: 70, radius: 0.4, routine: 'sit', greeting: 'Vanakkam, traveller. Resting here in the shade for a while.', tip: 'Even a small act of kindness makes this city feel like home.' },
  { id: 'arjun_traffic', name: 'SI Karthik', role: 'traffic_police', roleLabel: 'Traffic Police', district: 'Midtown Blvd', x: 13.8, z: 14, radius: 1.2, routine: 'direct_traffic', greeting: 'Vanakkam! Keep speed under 70 km/h and watch the signals.', tip: 'Red-light stops are monitored by TN Traffic HQ.' },
  { id: 'meena_spice', name: 'Meenakshi', role: 'restaurant', roleLabel: 'Chef · Spice Darbar', district: 'Midtown Market', x: 60, z: 196, radius: 5, routine: 'work', greeting: 'Vanakkam! Hot filter coffee and banana-leaf meals are ready.', tip: 'Drop by Spice Darbar anytime to restore vehicle morale.' },
  { id: 'sundar_baker', name: 'Sundaram', role: 'shopkeeper', roleLabel: 'Head Baker', district: 'South Boulevard', x: 60, z: 314, radius: 4, routine: 'work', greeting: 'Fresh plum cakes just came out of Madras Oven!', tip: 'Gifting a sweet box boosts your social standing across town.' },
  { id: 'priya_hotel', name: 'Priya Nair', role: 'businessman', roleLabel: 'Concierge · Marina Grand', district: 'West Residency', x: -180, z: 198, radius: 5, routine: 'work', greeting: 'Welcome to Marina Grand Hotel. Our EV valet is ready.', tip: 'Full rest at the hotel tops up 60L aero-fuel too.' },
  { id: 'vikram_mall', name: 'Vikram', role: 'shopkeeper', roleLabel: 'Retail Host', district: 'Chennai Central Mall', x: -282, z: -60, radius: 6, routine: 'walk', greeting: 'Namaskaram! Explore boutiques and grab gifts inside.', tip: 'Watch for the coastal road leading east to Marina Beach.' },
  { id: 'lakshmi_bank', name: 'Lakshmi', role: 'businessman', roleLabel: 'Branch Manager', district: 'South Financial Row', x: -60, z: 314, radius: 4, routine: 'work', greeting: 'Good day! State Horizon Bank rewards eco EV pilots.', tip: 'Claim your savings dividend at our banking counter.' },
  { id: 'dr_anitha', name: 'Dr. Anitha', role: 'doctor', roleLabel: 'Chief Physician', district: 'Apollo Care Hospital', x: -282, z: 60, radius: 5, routine: 'work', greeting: 'Drive safely! Emergency ambulances operate 24/7 here.', tip: 'You can always pull in here for a quick safety repair.' },
  { id: 'rohan_tech', name: 'Rohan Kumar', role: 'businessman', roleLabel: 'Startup Founder', district: 'Kaveri Tech Park', x: 180, z: -162, radius: 9, routine: 'walk', greeting: 'Love your Aether S9! Pitch your flying EV idea inside.', tip: 'Networking at Tech Park pays credits and unlocks contacts.' },
  { id: 'divya_student', name: 'Divya', role: 'student', roleLabel: 'Engineering Student', district: 'Kaveri Tech Park', x: 192, z: -160, radius: 8, routine: 'walk', greeting: 'We are building drone delivery controllers at campus!', tip: 'Try flying over Skyline Spire for great aerial views.' },
  { id: 'collector_rajan', name: 'Rajan IAS', role: 'police', roleLabel: 'Civic Officer', district: 'TN Secretariat', x: 280, z: -60, radius: 7, routine: 'walk', greeting: 'Welcome to the Administrative District. Safe travels!', tip: 'Claim your Heritage Air Permit and clear any fines here.' },
  { id: 'insp_murugan', name: 'Insp. Murugan', role: 'police', roleLabel: 'Patrol Inspector', district: 'TN Secretariat', x: 274, z: -48, radius: 9, routine: 'walk', greeting: 'We need honest pilots for the Civic Investigation route.', tip: 'Select Civic Patrol Investigation from the Pause menu.' },
  // Construction Site
  { id: 'velu_build', name: 'Velu', role: 'construction', roleLabel: 'Site Foreman', district: 'Construction Zone', x: 66, z: -166, radius: 8, routine: 'work', greeting: 'Heads up! Tower crane is hoisting steel slabs above.', tip: 'Keep flight altitude above 55m when crossing cranes.' },
  { id: 'selvam_build', name: 'Selvam', role: 'construction', roleLabel: 'Crane Worker', district: 'Construction Zone', x: 54, z: -164, radius: 6, routine: 'work', greeting: 'We are finishing the fifth floor sky-deck today.', tip: 'The elevated flyover runs right along the boulevard north.' },
  // Kollywood Film Set
  { id: 'dir_mani', name: 'Director Baskaran', role: 'film_crew', roleLabel: 'Film Director', district: 'Kollywood Film Set', x: -298, z: 190, radius: 4, routine: 'film', greeting: 'Quiet on set! Action! Great to see a flying EV cameo.', tip: 'Try the Kollywood Production Run mission from Pause.' },
  { id: 'actor_surya', name: 'Aarav', role: 'film_crew', roleLabel: 'Lead Actor', district: 'Kollywood Film Set', x: -300, z: 176, radius: 5, routine: 'film', greeting: 'Vanakkam! We are filming our big skyline chase scene.', tip: 'Marina Beach lighthouse looks dramatic at sunset.' },
  // Emerald Park & teachers/families
  { id: 'prof_kala', name: 'Prof. Kalavathi', role: 'teacher', roleLabel: 'College Professor', district: 'Emerald Central Park', x: -178, z: 18, radius: 10, routine: 'walk', greeting: 'Our students study urban ecology around this pond.', tip: 'Notice the birds soaring above the park and temples.' },
  { id: 'courier_deepak', name: 'Deepak', role: 'delivery', roleLabel: 'Express Courier', district: 'Midtown Market', x: 42, z: 120, radius: 16, routine: 'walk', greeting: 'On my way to deliver pastries from Madras Oven!', tip: 'Fuel stations are marked with amber F diamonds on the map.' },
  // Tamil Nadu & Kerala Landmarks
  { id: 'pilgrim_sri', name: 'Narayanan', role: 'pilgrim', roleLabel: 'Temple Pilgrim', district: 'Srirangam', x: -120, z: -468, radius: 12, routine: 'pray', greeting: 'Vanakkam! The 7-tier Rajagopuram glows at dawn.', tip: 'Thiruvanaikaval temple tank lies just east across the plaza.' },
  { id: 'pilgrim_thiru', name: 'Saradha', role: 'pilgrim', roleLabel: 'Devotee', district: 'Thiruvanaikaval', x: 120, z: -480, radius: 11, routine: 'pray', greeting: 'Such peaceful reflections across the sacred tank.', tip: 'Respect the 50 km/h speed limit in temple zones.' },
  { id: 'fisherman_ramesh', name: 'Senthil', role: 'shopkeeper', roleLabel: 'Coastal Fisherman', district: 'Rameswaram Village', x: 616, z: 72, radius: 14, routine: 'walk', greeting: 'The sea breeze across Pamban Bridge is wonderful today!', tip: 'You can fly or drive across Pamban straight to the island.' },
  { id: 'tourist_maya', name: 'Maya', role: 'tourist', roleLabel: 'Travel Photographer', district: 'Marina Beach', x: 444, z: 274, radius: 16, routine: 'walk', greeting: 'Sunrise at Marina Beach is pure magic!', tip: 'Try Clear or Golden Hour weather in Pause settings.' },
  { id: 'swami_kerala', name: 'Gopi', role: 'pilgrim', roleLabel: 'Hill Pilgrim', district: 'Sabarimala Hills', x: -545, z: -4, radius: 12, routine: 'pray', greeting: 'Swamiye Saranam! Welcome to the forested hills.', tip: 'You can land on the ridge helipad or drive the ghat road.', yOverride: 23.2 },
];

export function createNpcSystem(scene: THREE.Scene, city: CityWorld): NpcSystem {
  const group = new THREE.Group();
  scene.add(group);

  const actors: NpcActor[] = [];
  const disposableMats: THREE.Material[] = [];

  // Shared human body part & facial geometries
  const torsoGeo = new THREE.BoxGeometry(0.46, 0.62, 0.26);
  const headGeo = new THREE.SphereGeometry(0.18, 10, 8);
  const hairGeo = new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const eyeGeo = new THREE.SphereGeometry(0.022, 6, 6);
  const noseGeo = new THREE.BoxGeometry(0.035, 0.05, 0.045);
  const shoeGeo = new THREE.BoxGeometry(0.15, 0.07, 0.24);
  const legGeo = new THREE.BoxGeometry(0.16, 0.62, 0.16);
  legGeo.translate(0, -0.31, 0);
  const armGeo = new THREE.BoxGeometry(0.13, 0.54, 0.13);
  armGeo.translate(0, -0.24, 0);
  const hatGeo = new THREE.CylinderGeometry(0.2, 0.22, 0.14, 8);
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x161413, roughness: 0.92 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.88 });
  disposableMats.push(hairMat, eyeMat, shoeMat);

  const makeMat = (hex: number, rough = 0.8) => {
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.05 });
    disposableMats.push(m);
    return m;
  };

  const spawnActor = (
    id: string,
    name: string,
    role: NpcRole,
    roleLabel: string,
    district: string,
    bx: number,
    bz: number,
    radius: number,
    routine: NpcActor['routine'],
    greeting: string,
    tip: string,
    yOverride?: number,
    shirtOverride?: number
  ) => {
    const st = ROLE_STYLES[role];
    const root = new THREE.Group();

    const shirtMat = makeMat(shirtOverride ?? st.shirt);
    const pantsMat = makeMat(st.pants);
    const skinMat = makeMat(SKIN_TONES[id.length % SKIN_TONES.length], 0.72);

    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.y = 1.0;
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.49;

    // Hair cap + facial features (eyes & subtle nose bridge) facing +Z
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.set(0, 1.52, -0.015);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.062, 1.51, 0.162);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.062, 1.51, 0.162);
    const nose = new THREE.Mesh(noseGeo, skinMat);
    nose.position.set(0, 1.465, 0.175);

    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.12, 0.68, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.12, 0.68, 0);
    const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
    shoeL.position.set(0, -0.62, 0.04);
    const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
    shoeR.position.set(0, -0.62, 0.04);
    leftLeg.add(shoeL);
    rightLeg.add(shoeR);

    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.31, 1.24, 0);
    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.31, 1.24, 0);

    root.add(torso, head, hair, eyeL, eyeR, nose, leftLeg, rightLeg, leftArm, rightArm);

    if (st.hat) {
      const hat = new THREE.Mesh(hatGeo, makeMat(st.hat, 0.5));
      hat.position.y = 1.65;
      root.add(hat);
    }

    if (routine === 'sit') {
      // Dignified seated resting posture along sidewalk curb/shade
      torso.position.y = 0.62;
      head.position.y = 1.1;
      hair.position.y = 1.13;
      eyeL.position.y = 1.12;
      eyeR.position.y = 1.12;
      nose.position.y = 1.075;
      leftArm.position.set(-0.31, 0.86, 0.04);
      rightArm.position.set(0.31, 0.86, 0.04);
      leftArm.rotation.x = -0.55;
      rightArm.rotation.x = -0.55;
      leftLeg.position.set(-0.12, 0.34, 0.08);
      rightLeg.position.set(0.12, 0.34, 0.08);
      leftLeg.rotation.x = -1.42;
      rightLeg.rotation.x = -1.42;
    }

    if (st.prop === 'brick') {
      const brick = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.24), makeMat(0xb45309));
      brick.position.set(0, -0.45, 0.14);
      rightArm.add(brick);
    } else if (st.prop === 'box') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.3), makeMat(0xd97706));
      box.position.set(0, -0.4, 0.18);
      rightArm.add(box);
    } else if (st.prop === 'camera') {
      const cam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.42), makeMat(0x1f2937, 0.35));
      cam.position.set(0, -0.25, 0.25);
      rightArm.add(cam);
    } else if (st.prop === 'baton') {
      const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 5), makeMat(0xf59e0b, 0.35));
      baton.position.set(0, -0.5, 0.08);
      baton.rotation.x = Math.PI / 2;
      rightArm.add(baton);
    } else if (st.prop === 'briefcase') {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.38), makeMat(0x451a03, 0.55));
      bag.position.set(0, -0.52, 0.04);
      rightArm.add(bag);
    }

    const baseY = yOverride ?? city.getGroundHeight(bx, bz, 4);
    root.position.set(bx, baseY, bz);
    group.add(root);

    actors.push({
      profile: { id, name, role, roleLabel, district, greeting, tip },
      root,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      baseX: bx,
      baseY,
      baseZ: bz,
      patrolRadius: radius,
      angle: Math.random() * Math.PI * 2,
      speed: routine === 'walk' ? 1.55 + Math.random() * 0.75 : 0.45,
      routine,
      phase: Math.random() * Math.PI * 2,
      activeX: bx,
      activeY: baseY,
      activeZ: bz,
    });
  };

  // Spawn named interactive Indian citizens
  NPC_SEED_LIST.forEach((n) => {
    spawnActor(n.id, n.name, n.role, n.roleLabel, n.district, n.x, n.z, n.radius, n.routine, n.greeting, n.tip, n.yOverride);
  });

  // Spawn lively crowd extras across city, parks, beach, temples, construction & villages!
  const crowdCoords: Array<[number, number, NpcRole, string, number?]> = [
    [-168, -4, 'pedestrian', 'Emerald Park'],
    [-190, 12, 'student', 'Emerald Park'],
    [-174, -18, 'pedestrian', 'Emerald Park'],
    [16.2, 82, 'pedestrian', 'Midtown Bazaar'],
    [-15.2, 78, 'delivery', 'Midtown Bazaar'],
    [-15.0, -82, 'pedestrian', 'Midtown Bazaar'],
    [-14.8, -52, 'student', 'Midtown Bazaar'],
    [15.4, 18, 'shopkeeper', 'Midtown Bazaar'],
    [15.6, -84, 'restaurant', 'Midtown Bazaar'],
    [16, -24, 'businessman', 'Midtown Blvd'],
    [-16, -42, 'tourist', 'Midtown Blvd'],
    [52, 198, 'pedestrian', 'Midtown Market'],
    [72, 198, 'restaurant', 'Midtown Market'],
    [180, -162, 'businessman', 'Kaveri Tech Park'],
    [168, -162, 'student', 'Kaveri Tech Park'],
    [282, -46, 'police', 'TN Secretariat'],
    [120, -120, 'traffic_police', 'East Junction'],
    [-120, 0, 'traffic_police', 'Park Junction'],
    [0, 120, 'traffic_police', 'South Blvd'],
    [60, -168, 'construction', 'Construction Zone'],
    [70, -172, 'construction', 'Construction Zone'],
    [-306, 174, 'film_crew', 'Kollywood Set'],
    [-294, 174, 'film_crew', 'Kollywood Set'],
    [-132, -470, 'pilgrim', 'Srirangam'],
    [-108, -472, 'pilgrim', 'Srirangam'],
    [110, -490, 'pilgrim', 'Thiruvanaikaval'],
    [132, -490, 'tourist', 'Thiruvanaikaval'],
    [620, 48, 'pilgrim', 'Rameswaram'],
    [612, 118, 'pedestrian', 'Rameswaram Village'],
    [438, 250, 'tourist', 'Marina Beach'],
    [452, 290, 'pedestrian', 'Marina Beach'],
    [464, 326, 'pedestrian', 'Marina Beach'],
    [-556, 14, 'pilgrim', 'Sabarimala', 23.2],
    [-562, -16, 'pilgrim', 'Sabarimala', 23.2],
  ];

  crowdCoords.forEach(([x, z, role, district, yOvr], idx) => {
    spawnActor(
      `citizen_${idx}`,
      `Citizen ${idx + 1}`,
      role,
      role.replace('_', ' '),
      district,
      x,
      z,
      role === 'traffic_police' ? 0.6 : 5 + (idx % 6),
      role === 'traffic_police' ? 'direct_traffic' : role === 'construction' ? 'work' : role === 'pilgrim' ? 'pray' : 'walk',
      `Vanakkam from ${district}!`,
      'Watch out for crossing cows and obey road speed limits.',
      yOvr,
      role === 'pedestrian' || role === 'tourist' ? SHIRT_VARS[idx % SHIRT_VARS.length] : undefined
    );
  });

  const getNearestInteractable = (playerPos: THREE.Vector3, maxDist = 14): NpcProfile | null => {
    let best: NpcProfile | null = null;
    let bestD = maxDist;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a.root.visible) continue;
      const d = Math.hypot(playerPos.x - a.activeX, playerPos.z - a.activeZ);
      if (d < bestD && Math.abs(playerPos.y - a.activeY) < 6) {
        bestD = d;
        best = a.profile;
      }
    }
    return best;
  };

  const update = (dt: number, time: number, playerPos: THREE.Vector3) => {
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      const distSq =
        (playerPos.x - a.baseX) * (playerPos.x - a.baseX) +
        (playerPos.z - a.baseZ) * (playerPos.z - a.baseZ);

      // Mobile LOD culling: hide actors beyond 290m so city runs silky smooth
      if (distSq > 290 * 290) {
        a.root.visible = false;
        continue;
      }
      a.root.visible = true;

      if (a.routine === 'sit') {
        // Calm seated citizen facing toward the street
        a.root.rotation.y = a.baseX > 0 ? -Math.PI / 2 : Math.PI / 2;
        continue;
      }

      if (a.routine === 'direct_traffic') {
        // Rhythmic traffic police arm waving!
        const wave = Math.sin(time * 4.2 + a.phase);
        a.rightArm.rotation.x = -Math.PI * 0.55 + wave * 0.45;
        a.leftArm.rotation.z = -0.35 + Math.cos(time * 2.1 + a.phase) * 0.25;
        a.root.rotation.y = Math.sin(time * 0.6 + a.phase) * 0.8;
        continue;
      }

      if (a.routine === 'work' || a.routine === 'film' || a.routine === 'pray') {
        a.angle += dt * 0.35;
        a.activeX = a.baseX + Math.cos(a.angle) * (a.patrolRadius * 0.4);
        a.activeZ = a.baseZ + Math.sin(a.angle) * (a.patrolRadius * 0.4);
        a.root.position.set(a.activeX, a.baseY, a.activeZ);
        a.root.rotation.y = -a.angle;
        if (distSq < 150 * 150) {
          const swing = Math.sin(time * 3.5 + a.phase) * 0.35;
          a.leftArm.rotation.x = a.routine === 'pray' ? -1.1 : swing;
          a.rightArm.rotation.x = a.routine === 'pray' ? -1.1 : -swing * 0.8;
          a.leftLeg.rotation.x = swing * 0.4;
          a.rightLeg.rotation.x = -swing * 0.4;
        }
        continue;
      }

      // Smooth circular walking patrol
      a.angle += (a.speed / Math.max(2, a.patrolRadius)) * dt;
      a.activeX = a.baseX + Math.cos(a.angle) * a.patrolRadius;
      a.activeZ = a.baseZ + Math.sin(a.angle) * a.patrolRadius;
      a.root.position.set(a.activeX, a.baseY, a.activeZ);
      a.root.rotation.y = -a.angle;

      if (distSq < 140 * 140) {
        const stride = Math.sin(time * 6.5 + a.phase) * 0.48;
        a.leftLeg.rotation.x = stride;
        a.rightLeg.rotation.x = -stride;
        a.leftArm.rotation.x = -stride * 0.7;
        a.rightArm.rotation.x = stride * 0.7;
      }
    }
  };

  return {
    group,
    getNearestInteractable,
    update,
    dispose: () => {
      torsoGeo.dispose();
      headGeo.dispose();
      hairGeo.dispose();
      eyeGeo.dispose();
      noseGeo.dispose();
      shoeGeo.dispose();
      legGeo.dispose();
      armGeo.dispose();
      hatGeo.dispose();
      disposableMats.forEach((m) => m.dispose());
      scene.remove(group);
    },
  };
}
