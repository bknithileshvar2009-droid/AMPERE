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
  state: 'normal' | 'hurt_minor' | 'injured_down' | 'critical_down' | 'investigate' | 'flee';
  stateTimer: number;
  gatherX: number;
  gatherZ: number;
  gatherAngle: number;
}

export interface NpcImpactResult {
  hit: boolean;
  severity: 'minor' | 'serious' | 'critical';
  npcId: string;
  npcName: string;
  x: number;
  z: number;
  speedKmh: number;
}

export interface NpcSystem {
  group: THREE.Group;
  getNearestInteractable: (playerPos: THREE.Vector3, maxDist?: number) => NpcProfile | null;
  checkVehicleImpact: (carPos: THREE.Vector3, speedKmh: number, radius?: number) => NpcImpactResult | null;
  triggerPanicAt: (x: number, z: number) => void;
  update: (dt: number, time: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

interface RoleStyle {
  shirt: number;
  pants: number;
  skin: number;
  hat?: number;
  isFemale?: boolean;
  sareeBorder?: number;
  veshti?: boolean;
  vibhuti?: boolean;
  prop?: 'helmet' | 'box' | 'briefcase' | 'clipboard' | 'turban' | 'baton' | 'camera' | 'brick' | 'tray' | 'drum' | 'garland' | 'crate';
}

const SKIN_TONES = [0x8d5524, 0xa86f3f, 0x764522, 0xc68642];

const ROLE_STYLES: Record<NpcRole, RoleStyle> = {
  pedestrian: { shirt: 0x0ea5e9, pants: 0x1e293b, skin: 0x9c6638 },
  businessman: { shirt: 0x334155, pants: 0x0f172a, skin: 0xa86f3f, prop: 'briefcase' },
  construction: { shirt: 0xf97316, pants: 0x1e3a8a, skin: 0x8d5524, hat: 0xfacc15, prop: 'brick' },
  shopkeeper: { shirt: 0xfef3c7, pants: 0xf8fafc, skin: 0x9c6638, veshti: true, prop: 'clipboard' },
  restaurant: { shirt: 0xf8fafc, pants: 0x991b1b, skin: 0x8d5524, hat: 0xf8fafc },
  police: { shirt: 0xb59f6b, pants: 0x9c844c, skin: 0x8d5524, hat: 0x6b562d, prop: 'baton' },
  traffic_police: { shirt: 0xf8fafc, pants: 0x1e293b, skin: 0x9c6638, hat: 0xf8fafc, prop: 'baton' },
  doctor: { shirt: 0xf8fafc, pants: 0x0f766e, skin: 0xc68642, prop: 'clipboard' },
  teacher: { shirt: 0x6366f1, pants: 0x1f2937, skin: 0xa86f3f, isFemale: true, sareeBorder: 0xfacc15, prop: 'clipboard' },
  student: { shirt: 0x38bdf8, pants: 0x1e293b, skin: 0xb57c4b, prop: 'box' },
  delivery: { shirt: 0xef4444, pants: 0x111827, skin: 0x8d5524, hat: 0xef4444, prop: 'box' },
  tourist: { shirt: 0x10b981, pants: 0xd6d3d1, skin: 0xc68642, hat: 0xfde68a },
  pilgrim: { shirt: 0xf8fafc, pants: 0xea580c, skin: 0x8d5524, veshti: true, vibhuti: true },
  film_crew: { shirt: 0x111827, pants: 0x374151, skin: 0x9c6638, hat: 0xdc2626, prop: 'camera' },
  assistance: { shirt: 0x7c6f64, pants: 0x44403c, skin: 0x8d5524 },
  priest: { shirt: 0x8d5524, pants: 0xea580c, skin: 0x8d5524, veshti: true, vibhuti: true, prop: 'tray' },
  musician: { shirt: 0xfef3c7, pants: 0xf8fafc, skin: 0x9c6638, veshti: true, prop: 'drum' },
  volunteer: { shirt: 0xf97316, pants: 0xf8fafc, skin: 0xa86f3f, veshti: true, prop: 'clipboard' },
  fish_vendor: { shirt: 0x0284c7, pants: 0x0f766e, skin: 0x8d5524, isFemale: true, sareeBorder: 0xfde047, prop: 'crate' },
  veg_vendor: { shirt: 0xfef9c3, pants: 0x9d174d, skin: 0x9c6638, isFemale: true, sareeBorder: 0xbe185d, prop: 'crate' },
  fruit_vendor: { shirt: 0xf97316, pants: 0x15803d, skin: 0x8d5524, isFemale: true, sareeBorder: 0xfacc15, prop: 'crate' },
  flower_vendor: { shirt: 0xec4899, pants: 0xf59e0b, skin: 0x9c6638, isFemale: true, sareeBorder: 0xfef08a, prop: 'garland' },
  wholesale: { shirt: 0xe2e8f0, pants: 0xf8fafc, skin: 0x8d5524, veshti: true, prop: 'box' },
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
  malayalamLine?: string;
  tamilLine?: string;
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
  { id: 'divya_student', name: 'Divya', role: 'student', roleLabel: 'Engineering Student', district: 'Kaveri Tech Park', x: 192, z: -160, radius: 8, routine: 'walk', greeting: 'We are building drone delivery controllers at campus!', tip: 'Try flying over AMPERE Spire for great aerial views.' },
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
  // INSIDE TEMPLE INTERIORS (Priests, Musicians, Volunteers, Devotees)
  { id: 'priest_srirangam', name: 'Bhattar Sundararajan', role: 'priest', roleLabel: 'Head Priest · Srirangam', district: 'Srirangam Temple', x: -120, z: -546, radius: 1.4, routine: 'pray', greeting: 'Om Namo Narayanaya! Welcome to the sacred mandala hall.', tip: 'Built by generations of Dravidian artisans, this hall stays cool year-round.', yOverride: 0.45 },
  { id: 'musician_srirangam', name: 'Nadaswaram Balaji', role: 'musician', roleLabel: 'Temple Musician', district: 'Srirangam Temple', x: -125, z: -528, radius: 1.2, routine: 'work', greeting: 'May the morning ragas bring peace to your journey.', tip: 'Ring the hanging brass bell ahead before offering prayers.', yOverride: 0.45 },
  { id: 'priest_thiruvanaikaval', name: 'Shivachariyar Subramani', role: 'priest', roleLabel: 'Temple Priest', district: 'Thiruvanaikaval Temple', x: 120, z: -501, radius: 1.2, routine: 'pray', greeting: 'Om Namah Shivaya! Feel the serene breeze from the water element shrine.', tip: 'The stepped tank outside reflects the morning gopuram.', yOverride: 0.45 },
  { id: 'priest_rameswaram', name: 'Gurukkal Ramnath', role: 'priest', roleLabel: 'Priest · Rameswaram', district: 'Rameswaram Temple', x: 647, z: 60, radius: 1.2, routine: 'pray', greeting: 'Vanakkam! Walk peacefully under the painted endless corridor.', tip: 'Pamban Sea Bridge links this sacred island back to the mainland.', yOverride: 0.45 },
  { id: 'vol_rameswaram', name: 'Karthikeyan', role: 'volunteer', roleLabel: 'Temple Volunteer', district: 'Rameswaram Temple', x: 625, z: 58, radius: 1.6, routine: 'work', greeting: 'Please keep right along the queue rail for smooth darshan.', tip: 'Light an oil lamp near the inner shrine before departing.', yOverride: 0.45 },
  { id: 'priest_sabarimala', name: 'Melsanthi Nair', role: 'priest', roleLabel: 'Priest · Sabarimala', district: 'Sabarimala Temple', x: -576, z: 0, radius: 1.0, routine: 'pray', greeting: 'Swamiye Saranam Ayyappa! Welcome atop the sacred Western Ghats.', tip: 'The flowing Pamba River lies below at the foot of the ghat climb.', yOverride: 23.45 },
  // PALAVARA SANTHAI MARKET (180, 300)
  { id: 'veg_anbu', name: 'Lakshmi Amma', role: 'veg_vendor', roleLabel: 'Vegetable Vendor', district: 'Palavara Santhai', x: 170, z: 282, radius: 1.0, routine: 'work', greeting: 'Fresh tomatoes, carrots and greens picked before dawn!', tip: 'Feel free to bargain kindly — regulars always get a fair rate.' },
  { id: 'veg_saroja', name: 'Saroja', role: 'veg_vendor', roleLabel: 'Grocery & Onion Stall', district: 'Palavara Santhai', x: 170, z: 295, radius: 1.0, routine: 'work', greeting: 'Farm onions, brinjals and cabbages right here!', tip: 'Bulk sacks are cheaper at Ponmalai Wholesale Market east of here.' },
  { id: 'fruit_kamala', name: 'Kamala', role: 'fruit_vendor', roleLabel: 'Fruit Vendor', district: 'Palavara Santhai', x: 190, z: 282, radius: 1.0, routine: 'work', greeting: 'Honey-sweet Madurai mangoes and bananas!', tip: 'Fresh fruit restores your travel morale right away.' },
  { id: 'flower_valli', name: 'Valli', role: 'flower_vendor', roleLabel: 'Flower Vendor', district: 'Palavara Santhai', x: 190, z: 295, radius: 1.0, routine: 'work', greeting: 'Fresh jasmine strings and bright marigold temple garlands!', tip: 'Many devotees carry a garland north to Srirangam.' },
  // PONMALAI WHOLESALE SANTHAI (300, 180)
  { id: 'whole_murugan', name: 'Thangavel', role: 'wholesale', roleLabel: 'Wholesale Trader', district: 'Ponmalai Wholesale', x: 288, z: 170, radius: 1.2, routine: 'work', greeting: 'Bulk onion sacks and spice crates straight from the farms!', tip: 'Try negotiating on bulk sacks for the best city rate.' },
  { id: 'whole_rajan', name: 'Suresh', role: 'wholesale', roleLabel: 'Produce Merchant', district: 'Ponmalai Wholesale', x: 312, z: 172, radius: 1.2, routine: 'work', greeting: 'Morning wholesale rush! Fresh loads every hour.', tip: 'The Coastal Fish Market sits just one block south.' },
  // COASTAL FISH MARKET (300, 300)
  { id: 'fish_mari', name: 'Mariselvi', role: 'fish_vendor', roleLabel: 'Fresh Fish Vendor', district: 'Coastal Fish Market', x: 291, z: 286, radius: 1.0, routine: 'work', greeting: 'Fresh morning catch! Seer fish straight off the boats!', tip: 'Rameswaram fishing boats bring the freshest catch east of Marina Beach.' },
  { id: 'fish_kaveri', name: 'Pachaiammal', role: 'fish_vendor', roleLabel: 'Seafood Vendor', district: 'Coastal Fish Market', x: 309, z: 292, radius: 1.0, routine: 'work', greeting: 'Silvery pomfret and sea prawns on ice — ask for a good price!', tip: 'Watch your step on the wet concrete market floor.' },
  // REAL SABARIMALA PILGRIMAGE ROUTE & SANNIDHANAM NPCs (Malayalam + Tamil + English)
  { id: 'ksrtc_pamba', name: 'Driver Rajappan', role: 'volunteer', roleLabel: 'KSRTC Bus Staff · Pamba', district: 'Pamba Base', x: -396, z: 28, radius: 2.2, routine: 'work', greeting: 'Vehicles end at Pamba Base. Please park safely and proceed on foot!', tip: 'Cross the Pamba footbridge past Ganapathy Temple to climb Neelimala.', malayalamLine: 'വാഹനങ്ങൾ പമ്പ വരെ മാത്രം. നടന്ന് സന്നിധാനത്തേക്ക് പോകൂ.', tamilLine: 'வாகனங்கள் பம்பா வரை மட்டுமே. நடந்து சந்நிதானம் செல்லுங்கள்.' },
  { id: 'priest_pamba', name: 'Pamba Shanthi Krishnan', role: 'priest', roleLabel: 'Priest · Pamba Ganapathy', district: 'Pamba Base', x: -406, z: -26, radius: 1.4, routine: 'pray', greeting: 'Swamiye Saranam Ayyappa! Offer prayers to Lord Ganapathy before the climb.', tip: 'Carry drinking water and keep the forest plastic-free.', malayalamLine: 'സ്വാമിയേ ശരണം അയ്യപ്പാ! ഗണപതി ഭഗവാനെ തൊഴുത് യാത്ര തുടങ്ങൂ.', tamilLine: 'சுவாமியே சரணம் ஐயப்பா! கணபதியை வணங்கி யாத்திரையைத் தொடங்குங்கள்.' },
  { id: 'med_appachimedu', name: 'Dr. Meera Nair', role: 'volunteer', roleLabel: 'Cardiology Aid · Appachimedu', district: 'Sabarimala Trail', x: -492, z: -10, radius: 1.8, routine: 'work', greeting: 'Please climb slowly and rest here if you feel breathless.', tip: 'Free oxygen and first aid are available 24 hours on this ridge.', malayalamLine: 'മെല്ലെ കയറൂ. ശ്വാസം മുട്ടുണ്ടെങ്കിൽ ഇവിടെ വിശ്രമിക്കാം.', tamilLine: 'மெதுவாக ஏறுங்கள். மூச்சுத் திணறல் இருந்தால் இங்கே ஓய்வு எடுங்கள்.', yOverride: 23.25 },
  { id: 'sec_nadappanthal', name: 'Officer Harikumar', role: 'volunteer', roleLabel: 'Security · Nadappanthal', district: 'Sabarimala Trail', x: -536, z: 5, radius: 1.4, routine: 'work', greeting: 'Welcome to the Nadappanthal queue. Please keep the sanctity of the 18 steps.', tip: 'Only traditional devotees with Irumudi ascend Pathinettam Padi.', malayalamLine: 'വരിയിൽ ശാന്തമായി നീങ്ങൂ. പതിനെട്ടാം പടിയുടെ പവിത്രത കാത്തുസൂക്ഷിക്കൂ.', tamilLine: 'வரிசையில் அமைதியாகச் செல்லுங்கள். பதினெட்டாம் படியின் புனிதத்தைக் காக்கவும்.', yOverride: 23.25 },
  { id: 'vavar_guide', name: 'Abdul Rahim', role: 'volunteer', roleLabel: 'Caretaker · Vavar Nada', district: 'Sabarimala Sannidhanam', x: -553, z: 18, radius: 1.2, routine: 'work', greeting: 'Swamiye Saranam! Pilgrims pay respects at Vavar Nada as a symbol of harmony.', tip: 'Malikappurathamma and Manimandapam lie across the northern courtyard.', malayalamLine: 'വാവർ നടയിലേക്ക് സ്വാഗതം! സൗഹാർദ്ദത്തിന്റെ പുണ്യസ്ഥലം.', tamilLine: 'வாவர் நடைக்கு வருக! ஒற்றுமையின் புனிதத் தலம்.', yOverride: 23.25 },
  { id: 'anna_vol', name: 'Sreekumar', role: 'volunteer', roleLabel: 'Annadanam Volunteer', district: 'Sabarimala Sannidhanam', x: -564, z: -32, radius: 2.0, routine: 'work', greeting: 'Free hot Annadanam meal is served to every pilgrim inside the Mandapam.', tip: 'Drinking water and clean restrooms are signed along the eastern corridor.', malayalamLine: 'എല്ലാവർക്കും സൗജന്യ അന്നദാനം ലഭ്യമാണ്.', tamilLine: 'அனைத்து பக்தர்களுக்கும் இலவச அன்னதானம் வழங்கப்படுகிறது.', yOverride: 23.25 },
  { id: 'shop_aravana', name: 'Venugopal', role: 'flower_vendor', roleLabel: 'Prasadam & Flowers', district: 'Sabarimala Sannidhanam', x: -546, z: -24, radius: 1.6, routine: 'work', greeting: 'Traditional Aravana, Appam prasadam and fresh flower garlands available.', tip: 'Please dispose of wrappers only in the green bins.', malayalamLine: 'അരവണ, അപ്പം പ്രസാദവും പൂമാലകളും ഇവിടെ ലഭിക്കും.', tamilLine: 'அரவணை, அப்பம் பிரசாதம் மற்றும் பூமாலைகள் இங்கே கிடைக்கும்.', yOverride: 23.25 },
  // 6 NEW CITY LANDMARK BUILDING NPCs
  { id: 'npc_mgm', name: 'Dr. Anandavalli', role: 'teacher', roleLabel: 'Dean · MGM College', district: 'North Heritage Quarter', x: -300, z: -262, radius: 3.0, routine: 'walk', greeting: 'Welcome to MGM College! Explore our colonnaded courtyard and clock tower.', tip: 'Check the MiniMap to visit Old Preventorium or Srirangam nearby.' },
  { id: 'npc_prev', name: 'Subramaniyam', role: 'volunteer', roleLabel: 'Heritage Caretaker', district: 'North Heritage Quarter', x: -60, z: -268, radius: 2.8, routine: 'work', greeting: 'This 1938 Preventorium wing is preserved for city heritage walks.', tip: 'Park carefully along the shaded North Heritage Avenue.' },
  { id: 'npc_reid', name: 'Surveyor Vikram', role: 'volunteer', roleLabel: 'Survey Officer · Reid Wing', district: 'North Heritage Quarter', x: 180, z: -268, radius: 2.6, routine: 'work', greeting: 'The old Reid Hospital wing is closed for structural restoration — please stay outside.', tip: 'Apollo Care Hospital on the west avenue handles active emergency treatment.' },
  { id: 'npc_skyview', name: 'Ananya', role: 'shopkeeper', roleLabel: 'Reception · Skyview Tower', district: 'Northeast Corporate Park', x: 300, z: -266, radius: 2.8, routine: 'work', greeting: 'Welcome to Skyview Commercial Tower — offices, retail and coffee plaza inside!', tip: 'Top up aero-fuel at Harbor Bay Fuel south of here.' },
  { id: 'npc_kaveri', name: 'Muthukumar', role: 'shopkeeper', roleLabel: 'Shopkeeper · Kaveri Arcade', district: 'Southwest Town', x: -300, z: 326, radius: 2.8, routine: 'work', greeting: 'Welcome to Kaveri Residency & ground-floor shopping arcade.', tip: 'Head west on the ghat road from Pamba Base to reach Sabarimala Hills.' },
  { id: 'npc_play', name: 'Deepthi', role: 'volunteer', roleLabel: 'Host · Kids Playland', district: 'Southwest Family Zone', x: -180, z: 324, radius: 2.4, routine: 'work', greeting: 'Welcome to the Indoor Playground! Step inside to view the slides, ball pit & trampolines.', tip: 'Press E at the front arch to enter and walk around inside.' },
];

export function createNpcSystem(
  scene: THREE.Scene,
  city: CityWorld,
  contactShadowMap?: THREE.Texture
): NpcSystem {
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
  const npcShadowGeo = new THREE.PlaneGeometry(1.05, 1.05);
  const npcShadowMat = new THREE.MeshBasicMaterial({
    color: contactShadowMap ? 0xffffff : 0x05070b,
    map: contactShadowMap,
    transparent: true,
    opacity: contactShadowMap ? 0.5 : 0.34,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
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
    shirtOverride?: number,
    malayalamLine?: string,
    tamilLine?: string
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

    // Authentic South Indian attire: saree pallu + hair bun for female roles, veshti wrap & vibhuti marks
    if (st.isFemale) {
      const palluMat = makeMat(st.sareeBorder ?? 0xfacc15, 0.72);
      const pallu = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.08), palluMat);
      pallu.position.set(0.06, 1.0, 0.14);
      pallu.rotation.z = 0.28;
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.62, 8), pantsMat);
      skirt.position.set(0, 0.38, 0);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 6), hairMat);
      bun.position.set(0, 1.5, -0.17);
      const jasmineRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 5, 10), makeMat(0xfefce8, 0.8));
      jasmineRing.position.set(0, 1.5, -0.16);
      root.add(pallu, skirt, bun, jasmineRing);
    } else if (st.veshti) {
      const veshti = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.26, 0.54, 8), pantsMat);
      veshti.position.set(0, 0.42, 0);
      const border = new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.265, 0.06, 8), makeMat(0xeab308, 0.5));
      border.position.set(0, 0.18, 0);
      root.add(veshti, border);
    }

    if (st.vibhuti) {
      const ashMat = makeMat(0xf8fafc, 0.9);
      const ash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.03), ashMat);
      ash.position.set(0, 1.55, 0.172);
      root.add(ash);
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
    } else if (st.prop === 'tray') {
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.05, 10), makeMat(0xeab308, 0.28));
      tray.position.set(0, -0.35, 0.22);
      rightArm.add(tray);
    } else if (st.prop === 'drum') {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.34, 8), makeMat(0x92400e, 0.65));
      drum.rotation.z = Math.PI / 2;
      drum.position.set(0, -0.35, 0.2);
      rightArm.add(drum);
    } else if (st.prop === 'garland') {
      const gar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 5, 10), makeMat(0xf97316, 0.78));
      gar.position.set(0, -0.45, 0.1);
      rightArm.add(gar);
    } else if (st.prop === 'crate') {
      const cr = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.28), makeMat(0x0284c7, 0.5));
      cr.position.set(0, -0.42, 0.16);
      rightArm.add(cr);
    }

    const shadowDisc = new THREE.Mesh(npcShadowGeo, npcShadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.025;
    root.add(shadowDisc);

    const baseY = yOverride ?? city.getGroundHeight(bx, bz, 4);
    root.position.set(bx, baseY, bz);
    group.add(root);

    actors.push({
      profile: { id, name, role, roleLabel, district, greeting, tip, malayalamLine, tamilLine },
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
      state: 'normal',
      stateTimer: 0,
      gatherX: bx,
      gatherZ: bz,
      gatherAngle: 0,
    });
  };

  // Spawn named interactive Indian citizens
  NPC_SEED_LIST.forEach((n) => {
    spawnActor(
      n.id,
      n.name,
      n.role,
      n.roleLabel,
      n.district,
      n.x,
      n.z,
      n.radius,
      n.routine,
      n.greeting,
      n.tip,
      n.yOverride,
      undefined,
      n.malayalamLine,
      n.tamilLine
    );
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

  const checkVehicleImpact = (
    carPos: THREE.Vector3,
    speedKmh: number,
    radius = 2.0
  ): NpcImpactResult | null => {
    const absSpd = Math.abs(speedKmh);
    if (absSpd < 4 || carPos.y > 2.8) return null;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a.root.visible || a.state === 'injured_down' || a.state === 'critical_down') continue;
      if (Math.abs(carPos.y - a.activeY) > 2.2) continue;
      const dx = a.activeX - carPos.x;
      const dz = a.activeZ - carPos.z;
      const d = Math.hypot(dx, dz);
      if (d < radius + 0.72) {
        const severity: NpcImpactResult['severity'] =
          absSpd < 20 ? 'minor' : absSpd <= 50 ? 'serious' : 'critical';
        a.state =
          severity === 'minor'
            ? 'hurt_minor'
            : severity === 'serious'
              ? 'injured_down'
              : 'critical_down';
        a.stateTimer = severity === 'minor' ? 4.5 : severity === 'serious' ? 16 : 22;
        if (d > 0.01) {
          a.activeX += (dx / d) * (severity === 'minor' ? 1.8 : 2.6);
          a.activeZ += (dz / d) * (severity === 'minor' ? 1.8 : 2.6);
        }
        // Gather nearby pedestrians in a ring around serious/critical accidents
        if (severity !== 'minor') {
          const gatherR = severity === 'critical' ? 60 : 35;
          let ringIdx = 0;
          for (let j = 0; j < actors.length; j++) {
            const b = actors[j];
            if (j === i || !b.root.visible || b.state === 'injured_down' || b.state === 'critical_down' || b.routine === 'sit') continue;
            const bd = Math.hypot(b.activeX - a.activeX, b.activeZ - a.activeZ);
            if (bd < gatherR) {
              b.state = 'investigate';
              b.stateTimer = severity === 'critical' ? 20 : 14;
              b.gatherX = a.activeX;
              b.gatherZ = a.activeZ;
              b.gatherAngle = (ringIdx * 0.85) % (Math.PI * 2);
              ringIdx++;
            }
          }
        }
        return {
          hit: true,
          severity,
          npcId: a.profile.id,
          npcName: a.profile.name,
          x: a.activeX,
          z: a.activeZ,
          speedKmh: absSpd,
        };
      }
    }
    return null;
  };

  const triggerPanicAt = (x: number, z: number) => {
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a.root.visible || a.routine === 'sit') continue;
      if (Math.hypot(a.activeX - x, a.activeZ - z) < 55) {
        a.state = 'flee';
        a.stateTimer = 14;
        a.gatherX = x;
        a.gatherZ = z;
      }
    }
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

      if (a.state !== 'normal') {
        a.stateTimer -= dt;
        if (a.state === 'injured_down' || a.state === 'critical_down') {
          a.root.position.set(a.activeX, a.baseY + 0.16, a.activeZ);
          a.root.rotation.x = THREE.MathUtils.damp(a.root.rotation.x, Math.PI * 0.48, 8, dt);
          if (a.stateTimer <= 0) {
            a.state = 'normal';
            a.root.rotation.x = 0;
          }
          continue;
        }
        if (a.state === 'hurt_minor') {
          a.root.position.set(a.activeX, a.baseY, a.activeZ);
          a.root.rotation.x = Math.sin(time * 12) * 0.18;
          a.rightArm.rotation.x = -2.2 + Math.sin(time * 10) * 0.4;
          if (a.stateTimer <= 0) {
            a.state = 'normal';
            a.root.rotation.x = 0;
          }
          continue;
        }
        if (a.state === 'investigate') {
          const tx = a.gatherX + Math.cos(a.gatherAngle) * 4.1;
          const tz = a.gatherZ + Math.sin(a.gatherAngle) * 4.1;
          const dx = tx - a.activeX;
          const dz = tz - a.activeZ;
          const d = Math.hypot(dx, dz);
          if (d > 0.5) {
            const step = Math.min(d, dt * 4.8);
            a.activeX += (dx / d) * step;
            a.activeZ += (dz / d) * step;
            const stride = Math.sin(time * 12 + a.phase) * 0.65;
            a.leftLeg.rotation.x = stride;
            a.rightLeg.rotation.x = -stride;
            a.leftArm.rotation.x = -stride * 0.7;
            a.rightArm.rotation.x = stride * 0.7;
          } else {
            a.leftLeg.rotation.x = 0;
            a.rightLeg.rotation.x = 0;
            a.rightArm.rotation.x = -1.25; // concern / calling 108 gesture
          }
          a.root.position.set(a.activeX, a.baseY, a.activeZ);
          a.root.rotation.y = Math.atan2(a.gatherX - a.activeX, a.gatherZ - a.activeZ);
          if (a.stateTimer <= 0) a.state = 'normal';
          continue;
        }
        if (a.state === 'flee') {
          const dx = a.activeX - a.gatherX;
          const dz = a.activeZ - a.gatherZ;
          const d = Math.max(0.1, Math.hypot(dx, dz));
          a.activeX += (dx / d) * dt * 5.6;
          a.activeZ += (dz / d) * dt * 5.6;
          const stride = Math.sin(time * 14 + a.phase) * 0.78;
          a.leftLeg.rotation.x = stride;
          a.rightLeg.rotation.x = -stride;
          a.leftArm.rotation.x = -2.4;
          a.rightArm.rotation.x = -2.4;
          a.root.position.set(a.activeX, a.baseY, a.activeZ);
          a.root.rotation.y = Math.atan2(dx, dz);
          if (a.stateTimer <= 0) a.state = 'normal';
          continue;
        }
      }

      a.root.rotation.x = THREE.MathUtils.damp(a.root.rotation.x, 0, 8, dt);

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
        const playerDistSq =
          (playerPos.x - a.activeX) * (playerPos.x - a.activeX) +
          (playerPos.z - a.activeZ) * (playerPos.z - a.activeZ);
        if (playerDistSq < 11 * 11) {
          a.root.rotation.y = Math.atan2(playerPos.x - a.activeX, playerPos.z - a.activeZ);
        } else {
          a.root.rotation.y = -a.angle;
        }
        if (distSq < 150 * 150) {
          const swing = Math.sin(time * 3.5 + a.phase) * 0.35;
          a.leftArm.rotation.x = a.routine === 'pray' ? -1.1 : swing;
          a.rightArm.rotation.x = a.routine === 'pray' ? -1.1 : -swing * 0.8;
          a.leftLeg.rotation.x = swing * 0.4;
          a.rightLeg.rotation.x = -swing * 0.4;
        }
        continue;
      }

      // Smooth circular walking patrol with articulated bobbing stride
      a.angle += (a.speed / Math.max(2, a.patrolRadius)) * dt;
      a.activeX = a.baseX + Math.cos(a.angle) * a.patrolRadius;
      a.activeZ = a.baseZ + Math.sin(a.angle) * a.patrolRadius;
      const bob = Math.abs(Math.sin(time * 6.5 + a.phase)) * 0.05;
      a.root.position.set(a.activeX, a.baseY + bob, a.activeZ);
      const pdSq =
        (playerPos.x - a.activeX) * (playerPos.x - a.activeX) +
        (playerPos.z - a.activeZ) * (playerPos.z - a.activeZ);
      a.root.rotation.y =
        pdSq < 7 * 7
          ? Math.atan2(playerPos.x - a.activeX, playerPos.z - a.activeZ)
          : -a.angle;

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
    checkVehicleImpact,
    triggerPanicAt,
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
      npcShadowGeo.dispose();
      npcShadowMat.dispose();
      disposableMats.forEach((m) => m.dispose());
      scene.remove(group);
    },
  };
}
