import { AppLanguage, EventThemeId, JobDef, NpcRole, RelationshipTier } from './types';

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getRelationshipTier(score: number): RelationshipTier {
  if (score >= 80) return 'Partner';
  if (score >= 50) return 'Close Friend';
  if (score >= 20) return 'Friend';
  return 'Stranger';
}

export interface PhoneContactDef {
  id: string;
  name: string;
  tamilName: string;
  role: NpcRole | 'hotel' | 'dispatcher';
  roleLabel: string;
  phoneNumber: string;
  district: string;
  x: number;
  z: number;
  category: 'emergency' | 'friend' | 'family' | 'business' | 'service';
  greetingEn: string;
  greetingTa: string;
  npcId?: string;
}

export interface HousePropertyDef {
  id: string;
  name: string;
  tamilName: string;
  district: string;
  address: string;
  priceCr: number;
  ownedByDefault?: boolean;
  x: number;
  z: number;
  amenities: string[];
}

export interface HotelRoomDef {
  id: string;
  name: string;
  tamilName: string;
  ratePerNight: number;
  capacity: string;
  features: string[];
}

export interface HotelListingDef {
  id: string;
  name: string;
  tamilName: string;
  district: string;
  x: number;
  z: number;
  rating: string;
  rooms: HotelRoomDef[];
  roomServiceMenu: RestaurantDishDef[];
}

export interface RestaurantDishDef {
  id: string;
  name: string;
  tamilName: string;
  priceCr: number;
  integrityBonus: number;
  fuelBonusL?: number;
}

export interface RestaurantListingDef {
  id: string;
  name: string;
  tamilName: string;
  cuisine: string;
  district: string;
  x: number;
  z: number;
  dishes: RestaurantDishDef[];
}

export interface PublicEventThemeDef {
  id: EventThemeId;
  partyTag: string;
  titleEn: string;
  titleTa: string;
  bannerColor: string;
  accentColor: string;
  bannerHex: number;
  accentHex: number;
  cameoNoteEn: string;
  cameoNoteTa: string;
  speechEn: string;
  speechTa: string;
}

export const PHONE_CONTACTS: PhoneContactDef[] = [
  {
    id: 'police_100',
    name: 'TN Police Control',
    tamilName: 'காவல் கட்டுப்பாடு (100)',
    role: 'dispatcher',
    roleLabel: 'Emergency Dispatch',
    phoneNumber: '100',
    district: 'TN Secretariat',
    x: 278,
    z: -60,
    category: 'emergency',
    greetingEn: 'Control Room here. Stay calm, keep clear of diverted lanes, or settle any traffic fines via Horizon Bank.',
    greetingTa: 'காவல் கட்டுப்பாட்டு அறை பேசுகிறது. சாலை விதிகளைப் பின்பற்றி பாதுகாப்பாகப் பயணியுங்கள்.',
  },
  {
    id: 'ambulance_108',
    name: '108 Ambulance Desk',
    tamilName: '108 ஆம்புலன்ஸ் சேவை',
    role: 'doctor',
    roleLabel: 'Medical Emergency',
    phoneNumber: '108',
    district: 'Apollo Care Hospital',
    x: -278,
    z: 60,
    category: 'emergency',
    greetingEn: '108 Emergency active near the West Avenue scene. Help clear the route to Apollo Care Hospital anytime!',
    greetingTa: '108 ஆம்புலன்ஸ் சேவை தயாராக உள்ளது. மேற்கு சாலையில் விபத்து உதவிக்கு அப்பல்லோ மருத்துவமனைக்கு வழிவிடுங்கள்.',
  },
  {
    id: 'amma_family',
    name: 'Amma (Home)',
    tamilName: 'அம்மா',
    role: 'assistance',
    roleLabel: 'Family',
    phoneNumber: '98400 10011',
    district: 'West Residency',
    x: -180,
    z: 185,
    category: 'family',
    greetingEn: 'Have you eaten properly? Pick up vegetables from Palavara Santhai before sunset and drive slowly!',
    greetingTa: 'சாப்பிட்டியா? சாயங்காலம் வீட்டுக்கு வரும்போது பலாவரா சந்தையிலிருந்து காய்கறி வாங்கி வா, மெதுவா ஓட்டு!',
  },
  {
    id: 'karthik_friend',
    name: 'Karthik Rajan',
    tamilName: 'கார்த்திக் ராஜன்',
    role: 'businessman',
    roleLabel: 'Friend · EV Founder',
    phoneNumber: '98401 22448',
    district: 'Kaveri Tech Park',
    x: 180,
    z: -158,
    category: 'friend',
    greetingEn: 'Bro! Meet me at Kaveri Tech Park or Spice Darbar for filter coffee whenever you are free.',
    greetingTa: 'மச்சி! நேரம் கிடைச்சா காவேரி டெக் பார்க் அல்லது ஸ்பைஸ் தர்பார் வா, ஃபில்டர் காபி சாப்பிடலாம்.',
    npcId: 'tech_karthik',
  },
  {
    id: 'priya_friend',
    name: 'Priya Sundar',
    tamilName: 'பிரியா சுந்தர்',
    role: 'film_crew',
    roleLabel: 'Friend · Cinematographer',
    phoneNumber: '98402 77881',
    district: 'Kollywood Film Set',
    x: -300,
    z: 195,
    category: 'friend',
    greetingEn: 'We are shooting an aerial car sequence near Marina Beach! Want to catch up after pack-up?',
    greetingTa: 'மெரீனா பீச் பக்கத்துல ஷூட்டிங் நடக்குது! பேக்கப் ஆனதும் சந்திக்கலாமா?',
    npcId: 'film_priya',
  },
  {
    id: 'insp_murugan',
    name: 'Insp. Murugan',
    tamilName: 'ஆய்வாளர் முருகன்',
    role: 'police',
    roleLabel: 'Traffic & Patrol HQ',
    phoneNumber: '94440 10100',
    district: 'TN Secretariat',
    x: 278,
    z: -60,
    category: 'service',
    greetingEn: 'Checkpoints are active near South Boulevard. Watch your speed and avoid restricted rally corridors.',
    greetingTa: 'தெற்கு பவுல்வார்டில் சோதனைச் சாவடி உள்ளது. வேக வரம்பைப் பின்பற்றுங்கள்.',
    npcId: 'police_murugan',
  },
  {
    id: 'marina_desk',
    name: 'Marina Grand Desk',
    tamilName: 'மெரீனா கிராண்ட் ஹோட்டல்',
    role: 'hotel',
    roleLabel: 'Hotel Reception',
    phoneNumber: '044 2811 4000',
    district: 'West Residency',
    x: -180,
    z: 202,
    category: 'business',
    greetingEn: 'Vanakkam! Solo executive suites and room service dining are available right now in the Hotels app.',
    greetingTa: 'வணக்கம்! மெரீனா கிராண்ட் ஹோட்டலில் அறைகளும் ரூம் சர்வீஸும் தயாராக உள்ளன.',
  },
  {
    id: 'rameswaram_priest',
    name: 'Pandit Narayanan',
    tamilName: 'பண்டிதர் நாராயணன்',
    role: 'priest',
    roleLabel: 'Temple Guide',
    phoneNumber: '94431 88009',
    district: 'Srirangam District',
    x: -120,
    z: -515,
    category: 'service',
    greetingEn: 'Morning and evening darshan bells echo softly. You are always welcome for prasad and peace.',
    greetingTa: 'காலை மாலை தரிசனத்திற்கு எப்போது வேண்டுமானாலும் வாருங்கள். நலம் வளம் பெற ஆசிகள்.',
  },
];

export const HOUSE_PROPERTIES: HousePropertyDef[] = [
  {
    id: 'home_midtown',
    name: 'T. Nagar Terrace Home',
    tamilName: 'தி. நகர் மாடி வீடு',
    district: 'Midtown Market',
    address: '14 Bazaar Cross Rd, AMPERE Metro',
    priceCr: 0,
    ownedByDefault: true,
    x: -48,
    z: 145,
    amenities: ['Covered Carport', 'EV Wall Charger', 'Terrace Tank', 'Quiet Courtyard'],
  },
  {
    id: 'home_marina',
    name: 'Marina Breeze Villa',
    tamilName: 'மெரீனா கடற்கரை இல்லம்',
    district: 'Marina Beach · TN',
    address: '8 Coastal Promenade, East Shore',
    priceCr: 185000,
    x: 432,
    z: 255,
    amenities: ['Sea View Balcony', 'Rooftop Helipad Ready', 'Palm Garden', 'Solar Inverter'],
  },
  {
    id: 'home_kerala',
    name: 'Ghats Mist Retreat',
    tamilName: 'மலைச்சாரல் இல்லம்',
    district: 'Sabarimala Hills · Kerala',
    address: 'Ridge Lane 3, Western Ghats',
    priceCr: 240000,
    x: -545,
    z: 42,
    amenities: ['Tiled Veranda', 'Rainwater Harvesting', 'Private View Deck', 'Calm Pine Air'],
  },
];

export const HOTEL_LISTINGS: HotelListingDef[] = [
  {
    id: 'marina_grand',
    name: 'Marina Grand Hotel',
    tamilName: 'மெரீனா கிராண்ட் ஹோட்டல்',
    district: 'West Residency',
    x: -180,
    z: 202,
    rating: '4.8 ★',
    rooms: [
      {
        id: 'mg_solo',
        name: 'Classic Solo / Couple Room',
        tamilName: 'தனி / ஜோடி அறை',
        ratePerNight: 1800,
        capacity: '1–2 Adult Guests · AC',
        features: ['Wi-Fi', 'AC', 'Filter Coffee Kettle', 'Full Valet Check'],
      },
      {
        id: 'mg_exec',
        name: 'Executive Harbour Suite',
        tamilName: 'எக்ஸிகியூட்டிவ் சூட்',
        ratePerNight: 5500,
        capacity: '1–2 Adult Guests · Balcony',
        features: ['City View', 'Breakfast Buffet', '40L Complimentary Fuel', 'Quiet Lounge'],
      },
    ],
    roomServiceMenu: [
      { id: 'rs_coffee', name: 'Brass Filter Coffee', tamilName: 'பில்டர் காபி', priceCr: 140, integrityBonus: 18 },
      { id: 'rs_dosa', name: 'Ghee Roast Dosa', tamilName: 'நெய் ரோஸ்ட் தோசை', priceCr: 480, integrityBonus: 32 },
      { id: 'rs_meals', name: 'Grand South Veg Thali', tamilName: 'தென்னிந்திய சைவ சாப்பாடு', priceCr: 920, integrityBonus: 55 },
    ],
  },
  {
    id: 'heritage_inn',
    name: 'Coastal Heritage Lodge',
    tamilName: 'கடற்கரை பாரம்பரிய விடுதி',
    district: 'Marina Beach · TN',
    x: 426,
    z: 292,
    rating: '4.5 ★',
    rooms: [
      {
        id: 'hi_breeze',
        name: 'Sea Breeze Hourly / Day Room',
        tamilName: 'கடற்காற்று அறை',
        ratePerNight: 950,
        capacity: '1–2 Adult Guests',
        features: ['Balcony Swing', 'Morning Tea', 'Beach Walkway Access'],
      },
      {
        id: 'hi_family',
        name: 'Courtyard Deluxe Suite',
        tamilName: 'டீலக்ஸ் அறை',
        ratePerNight: 3200,
        capacity: 'Up to 3 Guests',
        features: ['Teak Beds', 'Complimentary Idli Tiffin', '25L Fuel Voucher'],
      },
    ],
    roomServiceMenu: [
      { id: 'rs_chai', name: 'Ginger Masala Chai', tamilName: 'இஞ்சி டீ', priceCr: 80, integrityBonus: 14 },
      { id: 'rs_pongal', name: 'Ven Pongal & Vada', tamilName: 'வெண் பொங்கல் & வடை', priceCr: 220, integrityBonus: 28 },
    ],
  },
];

export const RESTAURANT_LISTINGS: RestaurantListingDef[] = [
  {
    id: 'spice_darbar',
    name: 'Spice Darbar Fine Dining',
    tamilName: 'ஸ்பைஸ் தர்பார்',
    cuisine: 'South Indian Traditional',
    district: 'Midtown Market',
    x: 60,
    z: 202,
    dishes: [
      { id: 'sd_coffee', name: 'Degree Filter Coffee', tamilName: 'டிகிரி காபி', priceCr: 65, integrityBonus: 18 },
      { id: 'sd_idli', name: 'Sambar Idli Combo', tamilName: 'சாம்பார் இட்லி', priceCr: 140, integrityBonus: 28 },
      { id: 'sd_thali', name: 'Couple Royal Banana Leaf', tamilName: 'வாழை இலை விருந்து', priceCr: 850, integrityBonus: 55 },
      { id: 'sd_dinner', name: 'Candlelight Chettinad Feast', tamilName: 'செட்டிநாடு சிறப்பு விருந்து', priceCr: 1450, integrityBonus: 65 },
    ],
  },
  {
    id: 'madras_oven',
    name: 'Madras Oven Bakery',
    tamilName: 'மெட்ராஸ் ஓவன் பேக்கரி',
    cuisine: 'Bakery & Tea Stall',
    district: 'South Boulevard',
    x: 60,
    z: 320,
    dishes: [
      { id: 'mo_puff', name: 'Hot Veg Puff & Chai', tamilName: 'பஃப்ஸ் & டீ', priceCr: 55, integrityBonus: 16 },
      { id: 'mo_cake', name: 'Plum Cake Slice', tamilName: 'ப்ளம் கேக்', priceCr: 120, integrityBonus: 22 },
      { id: 'mo_box', name: 'Festive Sweet Gift Box', tamilName: 'இனிப்பு பெட்டி', priceCr: 420, integrityBonus: 35 },
    ],
  },
  {
    id: 'tea_kadai',
    name: 'Midtown Tea Kadai',
    tamilName: 'டீ கடை',
    cuisine: 'Street Chai & Snacks',
    district: 'Midtown Market',
    x: 18,
    z: 48,
    dishes: [
      { id: 'tk_meter', name: 'Meter Tea', tamilName: 'மீட்டர் டீ', priceCr: 20, integrityBonus: 12 },
      { id: 'tk_bajji', name: 'Hot Bajji & Bonda Plate', tamilName: 'சுடச்சுட பஜ்ஜி', priceCr: 45, integrityBonus: 16 },
      { id: 'tk_samosa', name: 'Samosa & Ginger Chai', tamilName: 'சமோசா & இஞ்சி டீ', priceCr: 65, integrityBonus: 20 },
    ],
  },
  {
    id: 'saravana_express',
    name: 'Bazaar Tiffin Mess',
    tamilName: 'பஜார் டிபன் சென்டர்',
    cuisine: 'Tiffin & Meals',
    district: 'Midtown Market',
    x: -18,
    z: 86,
    dishes: [
      { id: 'bh_masala', name: 'Masala Dosa', tamilName: 'மசாலா தோசை', priceCr: 95, integrityBonus: 30 },
      { id: 'bh_parotta', name: 'Madurai Kothu Parotta', tamilName: 'கொத்து பரோட்டா', priceCr: 180, integrityBonus: 36 },
      { id: 'bh_meals', name: 'Full South Mess Meals', tamilName: 'சாப்பாடு', priceCr: 130, integrityBonus: 34 },
    ],
  },
];

export const SHOP_CATALOG_INR = [
  { id: 'gift_jasmine', name: 'Jasmine Garland', tamilName: 'மல்லிகை பூ மாலை', category: 'gift' as const, priceInr: 120, relBonus: 14 },
  { id: 'gift_sweets', name: 'Grand Sweet Box', tamilName: 'பாதாம் இனிப்பு பெட்டி', category: 'gift' as const, priceInr: 450, relBonus: 20 },
  { id: 'gift_saree', name: 'Kanchipuram Silk Shawl', tamilName: 'காஞ்சிபுரம் பட்டு சால்வை', category: 'clothes' as const, priceInr: 4500, relBonus: 36 },
  { id: 'gift_watch', name: 'Designer Wrist Watch', tamilName: 'கைக்கடிகாரம்', category: 'gadget' as const, priceInr: 6800, relBonus: 42 },
  { id: 'gift_phone', name: 'Flagship Smartphone', tamilName: 'புதிய ஸ்மார்ட்போன்', category: 'gadget' as const, priceInr: 49999, relBonus: 65 },
  { id: 'groc_coffee', name: 'Degree Coffee Pack', tamilName: 'டிகிரி காபி தூள்', category: 'grocery' as const, priceInr: 280, relBonus: 6 },
];

export const COMPANION_DEFS = [
  {
    id: 'film_priya',
    name: 'Priya Sundar',
    tamilName: 'பிரியா சுந்தர்',
    roleLabel: 'Cinematographer · Adult Companion',
    district: 'Kollywood Film Set',
    x: -300,
    z: 195,
    favoriteGift: 'Jasmine Garland',
    dateLineEn: 'Let us cruise along Marina Beach and grab filter coffee at Spice Darbar!',
    dateLineTa: 'மெரீனா பீச் பக்கம் போயிட்டு ஸ்பைஸ் தர்பார்ல காபி குடிக்கலாமா?',
    fastReactEn: 'Whoa slow down! Vekama poi enna panna pora, saava poriya?!',
    fastReactTa: 'மெதுவா ஓட்டுப்பா! வேகமா போய் என்ன பண்ணப் போற, சாவப் போறியா?!',
  },
  {
    id: 'divya_student',
    name: 'Divya',
    tamilName: 'திவ்யா',
    roleLabel: 'EV Engineer · Adult Companion',
    district: 'Kaveri Tech Park',
    x: 192,
    z: -160,
    favoriteGift: 'Grand Sweet Box',
    dateLineEn: 'Take me for a sunset ride over AMPERE Spire or dinner at Marina Grand!',
    dateLineTa: 'ஆம்பியர் ஸ்பையர் மேல பறந்துட்டு மெரீனா கிராண்ட்ல டின்னர் சாப்பிடலாமா?',
    fastReactEn: 'Hey careful! My heart is racing faster than your thrusters!',
    fastReactTa: 'பார்த்து ஓட்டுங்க! பயமா இருக்கு, கொஞ்சம் வேகம் குறையுங்க!',
  },
  {
    id: 'tourist_maya',
    name: 'Maya',
    tamilName: 'மாயா',
    roleLabel: 'Travel Photographer · Adult Companion',
    district: 'Marina Beach',
    x: 444,
    z: 274,
    favoriteGift: 'Kanchipuram Silk Shawl',
    dateLineEn: 'Let us visit Srirangam Temple bells and stay at Coastal Heritage Lodge!',
    dateLineTa: 'ஸ்ரீரங்கம் கோவில் போயிட்டு கடற்கரை விடுதியில தங்கலாமா?',
    fastReactEn: 'Easy on the pedal! We want photos, not a crash!',
    fastReactTa: 'அய்யோ மெதுவா போங்க! புகைப்படம் எடுக்க வந்தோம், விபத்து ஆகிடாம பாருங்க!',
  },
];

export const VEHICLE_SPECS = [
  {
    id: 'aether_s9',
    name: 'Aether S9 Flying Car',
    tamilName: 'ஏதர் S9 பறக்கும் கார்',
    fuelType: 'petrol' as const,
    tankCapacityL: 60,
    idleBurnPerSec: 0.008,
    driveBurnPerSec: 0.14,
    topSpeedKmh: 240,
    canFly: true,
  },
  {
    id: 'tn_sedan',
    name: 'City Sedan (Petrol)',
    tamilName: 'சிட்டி செடான் கார்',
    fuelType: 'petrol' as const,
    tankCapacityL: 45,
    idleBurnPerSec: 0.006,
    driveBurnPerSec: 0.11,
    topSpeedKmh: 185,
    canFly: true,
  },
  {
    id: 'tn_auto',
    name: 'TN-45 Auto-Rickshaw',
    tamilName: 'TN-45 ஆட்டோ',
    fuelType: 'petrol' as const,
    tankCapacityL: 12,
    idleBurnPerSec: 0.003,
    driveBurnPerSec: 0.055,
    topSpeedKmh: 75,
    canFly: false,
  },
  {
    id: 'tn_suv',
    name: 'Highway SUV (Diesel)',
    tamilName: 'நெடுஞ்சாலை SUV',
    fuelType: 'diesel' as const,
    tankCapacityL: 70,
    idleBurnPerSec: 0.009,
    driveBurnPerSec: 0.16,
    topSpeedKmh: 195,
    canFly: true,
  },
  {
    id: 'tn_truck',
    name: 'Goods Lorry (Diesel)',
    tamilName: 'சரக்கு லாரி',
    fuelType: 'diesel' as const,
    tankCapacityL: 140,
    idleBurnPerSec: 0.015,
    driveBurnPerSec: 0.28,
    topSpeedKmh: 120,
    canFly: false,
  },
  {
    id: 'tn_bus',
    name: 'Town Bus 45B (Diesel)',
    tamilName: 'நகரப் பேருந்து 45B',
    fuelType: 'diesel' as const,
    tankCapacityL: 180,
    idleBurnPerSec: 0.018,
    driveBurnPerSec: 0.34,
    topSpeedKmh: 105,
    canFly: false,
  },
];

export const JOBS_CATALOG: JobDef[] = [
  {
    id: 'job_taxi',
    title: 'Taxi Driver',
    tamilTitle: 'டாக்ஸி ஓட்டுநர் பணி',
    category: 'legal',
    payInr: 450,
    tipBonusInr: 180,
    pickupName: 'Central Bus Station',
    pickupX: -170,
    pickupZ: 448,
    dropoffName: 'Marina Grand Hotel',
    dropoffX: -180,
    dropoffZ: 202,
    wantedRisk: 0,
    musicSlot: 'taxi_ride',
    description: 'Pick up a passenger from Central Bus Station and drop safely at Marina Grand Hotel.',
    durationSec: 120,
    providerName: 'Raju (Taxi Stand)',
    providerRole: 'Fleet Dispatcher',
    cooldownSec: 25,
    requiredVehicleType: 'car',
  },
  {
    id: 'job_auto',
    title: 'Auto-Rickshaw Driver',
    tamilTitle: 'ஆட்டோ சவாரி',
    category: 'legal',
    payInr: 280,
    tipBonusInr: 120,
    pickupName: 'Midtown Bazaar Auto Stand',
    pickupX: 28,
    pickupZ: 88,
    dropoffName: 'AMPERE Central Station',
    dropoffX: 185,
    dropoffZ: 445,
    wantedRisk: 0,
    musicSlot: 'taxi_ride',
    description: 'Short city meter ride from Midtown Bazaar to the Railway Station entrance.',
    durationSec: 110,
    providerName: 'Selvam (Auto Stand)',
    providerRole: 'Auto Union Lead',
    cooldownSec: 20,
    requiredVehicleType: 'any',
  },
  {
    id: 'job_food',
    title: 'Food Delivery',
    tamilTitle: 'உணவு டெலிவரி',
    category: 'legal',
    payInr: 360,
    tipBonusInr: 160,
    pickupName: 'Spice Darbar Kitchen',
    pickupX: 60,
    pickupZ: 202,
    dropoffName: 'Kaveri Tech Park',
    dropoffX: 180,
    dropoffZ: -158,
    wantedRisk: 0,
    musicSlot: 'taxi_ride',
    description: 'Deliver hot tiffin meals from Spice Darbar to Kaveri Tech Park while fresh.',
    durationSec: 105,
    providerName: 'Chef Moorthy',
    providerRole: 'Kitchen Manager',
    cooldownSec: 20,
    requiredVehicleType: 'any',
  },
  {
    id: 'job_parcel',
    title: 'Parcel Delivery',
    tamilTitle: 'பார்சல் டெலிவரி',
    category: 'legal',
    payInr: 420,
    tipBonusInr: 150,
    pickupName: 'Midtown Courier Hub',
    pickupX: -52,
    pickupZ: 118,
    dropoffName: 'Central Mall Entrance',
    dropoffX: -120,
    dropoffZ: -64,
    wantedRisk: 0,
    musicSlot: 'taxi_ride',
    description: 'Pick up sealed parcels and hand them over promptly at Central Mall reception.',
    durationSec: 115,
    providerName: 'Kavitha',
    providerRole: 'Courier Supervisor',
    cooldownSec: 25,
    requiredVehicleType: 'any',
  },
  {
    id: 'job_passenger',
    title: 'Passenger Pickup',
    tamilTitle: 'பயணிகள் அழைத்துச் செல்லல்',
    category: 'legal',
    payInr: 520,
    tipBonusInr: 200,
    pickupName: 'AMPERE Railway Station',
    pickupX: 185,
    pickupZ: 448,
    dropoffName: 'Marina Beach Lighthouse',
    dropoffX: 448,
    dropoffZ: 280,
    wantedRisk: 0,
    musicSlot: 'taxi_ride',
    description: 'Greet arriving train travellers and drive them smoothly to Marina Beach.',
    durationSec: 130,
    providerName: 'Anbu',
    providerRole: 'Station Marshal',
    cooldownSec: 30,
    requiredVehicleType: 'car',
  },
  {
    id: 'job_goods',
    title: 'Goods Transportation',
    tamilTitle: 'சரக்கு போக்குவரத்து',
    category: 'legal',
    payInr: 860,
    tipBonusInr: 280,
    pickupName: 'Coastal Fish Market Dock',
    pickupX: 300,
    pickupZ: 300,
    dropoffName: 'Ponmalai Wholesale Yard',
    dropoffX: 300,
    dropoffZ: 180,
    wantedRisk: 0,
    musicSlot: 'construction_work',
    description: 'Haul packed ice crates and market supplies from the dock to the wholesale depot.',
    durationSec: 120,
    providerName: 'Mariselvi',
    providerRole: 'Market Coordinator',
    cooldownSec: 35,
    requiredVehicleType: 'any',
  },
  {
    id: 'job_construction',
    title: 'Construction Worker',
    tamilTitle: 'கட்டுமானப் பணி',
    category: 'legal',
    payInr: 950,
    tipBonusInr: 250,
    pickupName: 'Ponmalai Wholesale Yard',
    pickupX: 300,
    pickupZ: 180,
    dropoffName: 'High-Rise Construction Zone',
    dropoffX: 60,
    dropoffZ: -164,
    wantedRisk: 0,
    musicSlot: 'construction_work',
    description: 'Haul steel brackets and cement bags to the tower crane site for daily wages.',
    durationSec: 130,
    providerName: 'Velu (Site Foreman)',
    providerRole: 'Site Foreman',
    cooldownSec: 30,
    requiredVehicleType: 'any',
  },
  {
    id: 'job_shop',
    title: 'Shop Assistant',
    tamilTitle: 'கடை உதவியாளர் பணி',
    category: 'legal',
    payInr: 340,
    tipBonusInr: 110,
    pickupName: 'Midtown Provision Store',
    pickupX: 46,
    pickupZ: 44,
    dropoffName: 'West Residency Market',
    dropoffX: -120,
    dropoffZ: 182,
    wantedRisk: 0,
    musicSlot: 'taxi_ride',
    description: 'Restock groceries and deliver neighborhood home orders on foot or by vehicle.',
    durationSec: 115,
    providerName: 'Lakshmi Amma',
    providerRole: 'Shop Owner',
    cooldownSec: 20,
    requiredVehicleType: 'any',
  },
  {
    id: 'job_mechanic',
    title: 'Mechanic',
    tamilTitle: 'மெக்கானிக் பணி',
    category: 'legal',
    payInr: 680,
    tipBonusInr: 220,
    pickupName: 'Midtown Energy Station',
    pickupX: 60,
    pickupZ: 60,
    dropoffName: 'Road Incident · 108 Zone',
    dropoffX: -232,
    dropoffZ: 28,
    wantedRisk: 0,
    musicSlot: 'construction_work',
    description: 'Bring spare parts and emergency tools from Midtown Bunk to assist stalled vehicles.',
    durationSec: 115,
    providerName: 'Kumar (Mechanic)',
    providerRole: 'Workshop Lead',
    cooldownSec: 30,
    requiredVehicleType: 'any',
  },
  {
    id: 'job_bus',
    title: 'Bus Driver',
    tamilTitle: 'பேருந்து ஓட்டுநர் பணி',
    category: 'legal',
    payInr: 780,
    tipBonusInr: 260,
    pickupName: 'Central Bus Station',
    pickupX: -170,
    pickupZ: 448,
    dropoffName: 'Kaveri Tech Park Stop',
    dropoffX: 180,
    dropoffZ: -158,
    wantedRisk: 0,
    musicSlot: 'taxi_ride',
    description: 'Operate Route 45B express passenger run across the city corridor.',
    durationSec: 145,
    providerName: 'Murugesan (Depot)',
    providerRole: 'Bus Depot Officer',
    cooldownSec: 40,
    requiredVehicleType: 'any',
  },
  {
    id: 'job_body_rent',
    title: 'Stunt / Body-Rental Gig (High Risk)',
    tamilTitle: 'ஸ்டண்ட் / பாடி-ரெண்ட் வேலை',
    category: 'risky',
    payInr: 3400,
    tipBonusInr: 900,
    pickupName: 'Kollywood Film Set',
    pickupX: -300,
    pickupZ: 185,
    dropoffName: 'Marina Beach Lighthouse',
    dropoffX: 448,
    dropoffZ: 280,
    wantedRisk: 1,
    musicSlot: 'katti_pudi_job',
    description: 'High-paying stunt stand-in & VIP bodyguard contract. Watch out for police speed cameras!',
    durationSec: 100,
    providerName: 'Studio Director',
    providerRole: 'Film Production',
    cooldownSec: 60,
  },
  {
    id: 'job_smuggling',
    title: 'Underground Midnight Courier',
    tamilTitle: 'ரகசிய இரவுப் பயணம் (ஆபத்து)',
    category: 'underground',
    payInr: 7500,
    tipBonusInr: 2500,
    pickupName: 'Coastal Fish Market Dock',
    pickupX: 300,
    pickupZ: 300,
    dropoffName: 'West Residency Back Alley',
    dropoffX: -305,
    dropoffZ: 442,
    wantedRisk: 2,
    musicSlot: 'underground_run',
    description: 'Shady high-risk smuggling delivery. Triggers police attention — drive fast and stay clean!',
    durationSec: 95,
    providerName: 'Shadow Broker',
    providerRole: 'Underground Contact',
    cooldownSec: 90,
  },
  {
    id: 'job_street_race',
    title: 'Illegal Harbor Street Sprint',
    tamilTitle: 'ரகசிய வீதிப் பந்தயம்',
    category: 'underground',
    payInr: 9200,
    tipBonusInr: 3000,
    pickupName: 'South Boulevard Gate',
    pickupX: 0,
    pickupZ: 300,
    dropoffName: 'AMPERE Central Station',
    dropoffX: 185,
    dropoffZ: 445,
    wantedRisk: 3,
    musicSlot: 'underground_run',
    description: 'High-stakes underground speed sprint. Triggers Wanted Stars and Singam alert if spotted!',
    durationSec: 85,
    providerName: 'Harbor Crew',
    providerRole: 'Street Racer',
    cooldownSec: 90,
  },
];

export const REACTION_LIBRARY = {
  overspeed: {
    speaker: 'Citizen / Passenger',
    tanglish: 'Vekama poi enna panna pora, saava poriya?!',
    tamil: 'வேகமா போய் என்ன பண்ணப் போற, சாவப் போறியா?!',
  },
  nearMiss: {
    speaker: 'Pedestrian',
    tanglish: 'Aiyyo paathu oottu pa! Kannu enna pinnadiya irukku?',
    tamil: 'அய்யோ பார்த்து ஓட்டுப்பா! கொஞ்சம் பிரேக் போடு!',
  },
  honk: {
    speaker: 'Auto Driver',
    tanglish: 'Oru nimisham thambi, side vidren!',
    tamil: 'ஒரு நிமிஷம் தம்பி, வழி விடுறேன்!',
  },
  redLight: {
    speaker: 'Traffic Police',
    tanglish: 'Red light jump pannadha! Fine poduvom!',
    tamil: 'சிவப்பு விளக்கை மீறாதே! அபராதம் விதிக்கப்படும்!',
  },
  singam: {
    speaker: 'Singam Special Officer',
    tanglish: 'Vandiya niruthu! Inga irundhu thappikka mudiyadhu!',
    tamil: 'வண்டியை நிறுத்து! இனி தப்பிக்க முடியாது — சிங்கம் களத்துல!',
  },
  rallyPanic: {
    speaker: 'Public Announcement',
    tanglish: 'Aiyyo oodunga! Vazhi vidunga — Ambulance varudhu!',
    tamil: 'அமைதியாக விலகிச் செல்லுங்கள் — 108 ஆம்புலன்ஸ் வருகிறது!',
  },
  temple: {
    speaker: 'Temple Bell',
    tanglish: 'Om Namo Narayanaya · Manasu amaidhiyaagudhu.',
    tamil: 'ஓம் நமோ நாராயணாய · மனம் அமைதியாகிறது.',
  },
  romance: {
    speaker: 'Companion',
    tanglish: 'Unkooda travel panradhu romba azhaga irukku!',
    tamil: 'உன்கூட பயணம் பண்றது ரொம்ப அழகா இருக்கு!',
  },
};

export const DEFAULT_SHOPPING_ITEMS = [
  { id: 'shop_1', label: 'Jasmine Garland (மல்லிகை பூ)', done: false },
  { id: 'shop_2', label: 'Filter Coffee Powder', done: false },
  { id: 'shop_3', label: 'Fresh Vegetables (Palavara)', done: false },
  { id: 'shop_4', label: 'Festive Sweet Box', done: true },
];

export const PUBLIC_EVENT_THEMES: PublicEventThemeDef[] = [
  {
    id: 'tvk',
    partyTag: 'TVK-INSPIRED · FICTIONAL',
    titleEn: 'Civic Youth & Green Mobility Rally',
    titleTa: 'இளைஞர் & பசுமைப் போக்குவரத்து மாநாடு (கற்பனை)',
    bannerColor: '#7f1d1d',
    accentColor: '#facc15',
    bannerHex: 0x7f1d1d,
    accentHex: 0xfacc15,
    cameoNoteEn: 'Fictional star-speaker cameo inspired by public cinema-to-civic rallies (simulated event).',
    cameoNoteTa: 'இது முழுக்க கற்பனை நிகழ்ச்சி மட்டுமே. உண்மையான செய்தி அல்ல.',
    speechEn: 'Friends! Together we build clean roads, safe skies, and opportunities for every student in AMPERE city.',
    speechTa: 'நண்பர்களே! சுத்தமான சாலைகளும், பாதுகாப்பான வானமும், அனைவருக்கும் சம வாய்ப்பும் நமது ஆம்பியர் நகரத்தின் இலக்கு!',
  },
  {
    id: 'dmk',
    partyTag: 'DMK-INSPIRED · FICTIONAL',
    titleEn: 'Metro Transit & Heritage Summit',
    titleTa: 'போக்குவரத்து & பண்பாட்டு வளர்ச்சி மாநாடு (கற்பனை)',
    bannerColor: '#18181b',
    accentColor: '#dc2626',
    bannerHex: 0x18181b,
    accentHex: 0xdc2626,
    cameoNoteEn: 'Fictional public announcement event celebrating transit & Tamil heritage (simulated).',
    cameoNoteTa: 'கற்பனை பொது அறிவிப்பு நிகழ்வு — தமிழ் பண்பாடு & போக்குவரத்து வளர்ச்சி.',
    speechEn: 'Welcome citizens! Our fictional bus terminus and rail corridor now connect every neighbourhood across the coast.',
    speechTa: 'வணக்கம் மக்களே! புதிய பேருந்து மற்றும் ரயில் நிலையங்கள் நகரின் அனைத்துப் பகுதிகளையும் இணைக்கின்றன.',
  },
  {
    id: 'bjp',
    partyTag: 'BJP-INSPIRED · FICTIONAL',
    titleEn: 'National Tech & Global Summit',
    titleTa: 'தொழில்நுட்பம் & உலகளாவிய உச்சி மாநாடு (கற்பனை)',
    bannerColor: '#c2410c',
    accentColor: '#16a34a',
    bannerHex: 0xc2410c,
    accentHex: 0x16a34a,
    cameoNoteEn: 'Fictionalized international summit cameo featuring parody banners inspired by global leaders (NOT real news).',
    cameoNoteTa: 'கற்பனை உலகளாவிய உச்சி மாநாடு (உண்மையான செய்தி அல்ல).',
    speechEn: 'Vanakkam to our guests! Today AMPERE celebrates electric aviation, clean energy, and global friendship.',
    speechTa: 'விருந்தினர்களுக்கு வணக்கம்! மின்சார பறக்கும் கார்கள் மற்றும் பசுமை ஆற்றலைக் கொண்டாடும் கற்பனை மாநாடு இது.',
  },
  {
    id: 'aiadmk',
    partyTag: 'AIADMK-INSPIRED · FICTIONAL',
    titleEn: 'Welfare & Safe Streets Public Meet',
    titleTa: 'மக்கள் நலன் & சாலை பாதுகாப்பு பொதுக்கூட்டம் (கற்பனை)',
    bannerColor: '#14532d',
    accentColor: '#f8fafc',
    bannerHex: 0x14532d,
    accentHex: 0xf8fafc,
    cameoNoteEn: 'Fictional civic welfare announcement banner (simulated event for gameplay only).',
    cameoNoteTa: 'விளையாட்டுக்கான கற்பனை பொதுக்கூட்டம் மட்டுமே.',
    speechEn: 'Thank you for gathering peacefully! Please follow traffic police diversion cones when exiting the south plaza.',
    speechTa: 'அமைதியாகக் கூடிய அனைவருக்கும் நன்றி! வெளியே செல்லும்போது காவலர்களின் வழித்தடத்தைப் பின்பற்றுங்கள்.',
  },
  {
    id: 'ntk',
    partyTag: 'NTK-INSPIRED · FICTIONAL',
    titleEn: 'Tamil Soil & Heritage Maanaadu',
    titleTa: 'மண் & மொழி பாதுகாப்பு மாநாடு (கற்பனை)',
    bannerColor: '#991b1b',
    accentColor: '#f59e0b',
    bannerHex: 0x991b1b,
    accentHex: 0xf59e0b,
    cameoNoteEn: 'Fictional rally stage with Seeman & Saattai audio slots (/assets/audio/rallies/ntk_seeman.mp3, ntk_saattai.mp3).',
    cameoNoteTa: 'விளையாட்டுக்கான கற்பனை மாநாடு மட்டுமே (Seeman & Saattai ஆடியோ ஸ்லாட்கள்).',
    speechEn: 'Protect our rivers, paddy fields, and Tamil heritage! Listen carefully to the crowd echo!',
    speechTa: 'நமது ஆறுகளையும், வயலூர் போன்ற நெல் வயல்களையும், தமிழ் மரபையும் பாதுகாப்போம்!',
  },
];

export const NPC_SCHEDULE_LABELS: Record<string, { morning: string; afternoon: string; evening: string; night: string }> = {
  shopkeeper: { morning: 'Opening Stall', afternoon: 'Peak Bazaar Hours', evening: 'Evening Rush', night: 'Closing Shutter' },
  veg_vendor: { morning: 'Fresh Stock Arriving', afternoon: 'Shade Break & Sales', evening: 'Discount Market Hour', night: 'Packing Crates' },
  fish_vendor: { morning: 'Morning Boat Catch', afternoon: 'Ice Crate Sales', evening: 'Late Catch Specials', night: 'Cleaning Baskets' },
  fruit_vendor: { morning: 'Arranging Mangoes', afternoon: 'Serving Customers', evening: 'Festival Garlands', night: 'Wrapping Produce' },
  flower_vendor: { morning: 'Stringing Jasmine', afternoon: 'Temple Prep', evening: 'Evening Puja Rush', night: 'Closing Cart' },
  wholesale: { morning: 'Unloading Lorries', afternoon: 'Wholesale Orders', evening: 'Stock Tally', night: 'Night Dispatch' },
  priest: { morning: 'Morning Puja', afternoon: 'Midday Rest', evening: 'Evening Deeparadhana', night: 'Shrine Closing' },
  police: { morning: 'Checkpoint Duty', afternoon: 'Patrol Sweep', evening: 'Traffic Diversion', night: 'Night Watch' },
  traffic_police: { morning: 'School Rush Signal', afternoon: 'Junction Patrol', evening: 'Peak Hour Guide', night: 'Shift Handover' },
  doctor: { morning: 'OPD Rounds', afternoon: 'Emergency Desk', evening: 'Ward Review', night: 'On-Call Triage' },
  film_crew: { morning: 'Camera Setup', afternoon: 'Outdoor Shoot', evening: 'Golden Hour Take', night: 'Lighting Pack-Up' },
  businessman: { morning: 'Morning Commute', afternoon: 'Tech Pitch Meetings', evening: 'Filter Coffee Break', night: 'Heading Home' },
  musician: { morning: 'Wedding Muhurtham', afternoon: 'Rehearsal', evening: 'Reception Concert', night: 'Packing Instruments' },
  default: { morning: 'Morning Routine', afternoon: 'Out in the City', evening: 'Evening Stroll', night: 'Resting Near Home' },
};

export function getScheduleLabel(role: string, timeOfDay: number, lang: AppLanguage): string {
  const entry = NPC_SCHEDULE_LABELS[role] ?? NPC_SCHEDULE_LABELS.default;
  const label =
    timeOfDay >= 5 && timeOfDay < 12
      ? entry.morning
      : timeOfDay >= 12 && timeOfDay < 17
        ? entry.afternoon
        : timeOfDay >= 17 && timeOfDay < 21
          ? entry.evening
          : entry.night;
  if (lang === 'ta') {
    if (timeOfDay >= 5 && timeOfDay < 12) return `காலை · ${label}`;
    if (timeOfDay >= 12 && timeOfDay < 17) return `மதியம் · ${label}`;
    if (timeOfDay >= 17 && timeOfDay < 21) return `மாலை · ${label}`;
    return `இரவு · ${label}`;
  }
  return label;
}

export const WORLD_TRANSIT_MARKERS = [
  { id: 'marriage_hall', name: 'AMPERE Kalyana Mandapam', tamilName: 'திருமண மண்டபம்', x: -305, z: 468, kind: 'marriage_hall' as const },
  { id: 'bus_station', name: 'Central Bus Station (CMBT)', tamilName: 'மத்திய பேருந்து நிலையம்', x: -170, z: 470, kind: 'bus' as const },
  { id: 'rail_station', name: 'AMPERE Central Railway Station', tamilName: 'ஆம்பியர் ரயில் நிலையம்', x: 185, z: 470, kind: 'rail' as const },
  { id: 'event_ground', name: 'Public Event Ground (Fictional)', tamilName: 'பொதுக்கூட்ட மைதானம் (கற்பனை)', x: 0, z: 476, kind: 'event' as const },
  { id: 'police_checkpoint', name: 'Traffic Checkpoint', tamilName: 'காவல் சோதனைச் சாவடி', x: -240, z: 195, kind: 'police' as const },
  { id: 'accident_scene', name: 'Road Incident · 108 Ambulance', tamilName: 'சாலை விபத்து உதவி (108)', x: -240, z: 22, kind: 'ambulance' as const },
  { id: 'vayalur_district', name: 'Vayalur Paddy & Murugan Temple', tamilName: 'வயலூர் முருகன் கோவில்', x: -340, z: -290, kind: 'vayalur' as const },
  { id: 'alagar_kovil', name: 'Alagar Kovil (Mala Ritual)', tamilName: 'அழகர் கோவில் (மாலை அணிய)', x: -425, z: -85, kind: 'temple' as const },
  { id: 'concert_arena', name: 'AMPERE Live Concert Arena', tamilName: 'இசை கச்சேரி மைதானம்', x: 385, z: -290, kind: 'concert' as const },
  { id: 'ipl_stadium', name: 'Chepauk IPL Cricket Stadium', tamilName: 'ஐபிஎல் கிரிக்கெட் மைதானம்', x: 420, z: 85, kind: 'stadium' as const },
  { id: 'st_marys_church', name: 'St. Marys Cathedral', tamilName: 'புனித மேரி தேவாலயம்', x: -85, z: 392, kind: 'church' as const },
  { id: 'grand_mosque', name: 'Jamia Crescent Mosque', tamilName: 'மசூதி', x: 92, z: 392, kind: 'mosque' as const },
];

export interface GpsDestinationItem {
  id: string;
  label: string;
  tamilLabel: string;
  category: string;
  x: number;
  z: number;
}

export const GPS_DESTINATIONS: GpsDestinationItem[] = [
  { id: 'home_midtown', label: 'T. Nagar Terrace Home', tamilLabel: 'தி. நகர் மாடி வீடு', category: 'House', x: -48, z: 145 },
  { id: 'vayalur_district', label: 'Vayalur District & Murugan Temple', tamilLabel: 'வயலூர் மாவட்டம் & கோவில்', category: 'District', x: -340, z: -290 },
  { id: 'alagar_kovil', label: 'Alagar Kovil (Wear Black Mala)', tamilLabel: 'அழகர் கோவில் (மாலை அணிய)', category: 'Temple', x: -425, z: -85 },
  { id: 'concert_arena', label: 'Live Concert Arena (Adhi/Anirudh)', tamilLabel: 'இசை கச்சேரி அரங்கம்', category: 'Concert', x: 385, z: -290 },
  { id: 'ipl_stadium', label: 'IPL Cricket Stadium (Dhoni/Virat)', tamilLabel: 'ஐபிஎல் கிரிக்கெட் மைதானம்', category: 'Stadium', x: 420, z: 85 },
  { id: 'st_marys_church', label: 'St. Marys Cathedral', tamilLabel: 'புனித மேரி தேவாலயம்', category: 'Church', x: -85, z: 392 },
  { id: 'grand_mosque', label: 'Jamia Crescent Mosque', tamilLabel: 'ஜாமியா மசூதி', category: 'Mosque', x: 92, z: 392 },
  { id: 'marriage_hall', label: 'AMPERE Kalyana Mandapam', tamilLabel: 'திருமண மண்டபம்', category: 'Wedding Hall', x: -305, z: 468 },
  { id: 'bus_station', label: 'Central Bus Station', tamilLabel: 'மத்திய பேருந்து நிலையம்', category: 'Transit', x: -170, z: 470 },
  { id: 'rail_station', label: 'AMPERE Railway Station', tamilLabel: 'ரயில் நிலையம்', category: 'Transit', x: 185, z: 470 },
  { id: 'event_ground', label: 'Public Event Ground (Fictional)', tamilLabel: 'பொதுக்கூட்ட மைதானம்', category: 'Event', x: 0, z: 476 },
  { id: 'marina_hotel', label: 'Marina Grand Hotel', tamilLabel: 'மெரீனா கிராண்ட் ஹோட்டல்', category: 'Hotel', x: -180, z: 202 },
  { id: 'heritage_inn', label: 'Coastal Heritage Inn', tamilLabel: 'கடற்கரை பாரம்பரிய விடுதி', category: 'Hotel', x: 426, z: 292 },
  { id: 'spice_darbar', label: 'Spice Darbar Restaurant', tamilLabel: 'ஸ்பைஸ் தர்பார் உணவகம்', category: 'Restaurant', x: 60, z: 202 },
  { id: 'madras_oven', label: 'Madras Oven Bakery', tamilLabel: 'மெட்ராஸ் ஓவன் பேக்கரி', category: 'Restaurant', x: 60, z: 320 },
  { id: 'central_mall', label: 'Central Mall', tamilLabel: 'சென்ட்ரல் மால்', category: 'Shopping', x: -278, z: -60 },
  { id: 'apollo_hospital', label: 'Apollo Care Hospital', tamilLabel: 'அப்பல்லோ மருத்துவமனை', category: 'Hospital', x: -278, z: 60 },
  { id: 'horizon_bank', label: 'State Horizon Bank', tamilLabel: 'ஹொரைசன் வங்கி', category: 'Bank', x: -60, z: 320 },
  { id: 'tn_secretariat', label: 'TN Secretariat & Police HQ', tamilLabel: 'தலைமை செயலகம் / காவல்', category: 'Police', x: 278, z: -60 },
  { id: 'kaveri_tech', label: 'Kaveri Tech Park', tamilLabel: 'காவேரி டெக் பார்க்', category: 'Office', x: 180, z: -158 },
  { id: 'kollywood_set', label: 'Kollywood Film Studio', tamilLabel: 'திரைப்பட ஸ்டுடியோ', category: 'Film', x: -300, z: 185 },
  { id: 'palavara_market', label: 'Palavara Santhai Market', tamilLabel: 'பலாவரா சந்தை', category: 'Market', x: 180, z: 300 },
  { id: 'ponmalai_market', label: 'Ponmalai Wholesale Market', tamilLabel: 'பொன்மலை மொத்த சந்தை', category: 'Market', x: 300, z: 180 },
  { id: 'fish_market', label: 'Coastal Fish Market', tamilLabel: 'மீன் சந்தை', category: 'Market', x: 300, z: 300 },
  { id: 'srirangam', label: 'Srirangam Temple', tamilLabel: 'ஸ்ரீரங்கம் கோவில்', category: 'Temple', x: -120, z: -490 },
  { id: 'thiruvanaikaval', label: 'Thiruvanaikaval Temple', tamilLabel: 'திருவானைக்காவல் கோவில்', category: 'Temple', x: 120, z: -478 },
  { id: 'rameswaram', label: 'Rameswaram Temple', tamilLabel: 'ராமேஸ்வரம் கோவில்', category: 'Temple', x: 645, z: 60 },
  { id: 'sabarimala', label: 'Sabarimala Sannidhanam', tamilLabel: 'சபரிமலை சந்நிதானம்', category: 'Temple', x: -570, z: 0 },
  { id: 'pamba_bus_base', label: 'Pamba Bus Base (Walk Start)', tamilLabel: 'பம்பா பேருந்து நிலையம்', category: 'Temple', x: -398, z: 34 },
  { id: 'pamba_ganapathy', label: 'Pamba Ganapathy Temple', tamilLabel: 'பம்பா கணபதி கோவில்', category: 'Temple', x: -410, z: -28 },
  { id: 'saramkuthi', label: 'Saramkuthi (Trail)', tamilLabel: 'சரம்குத்தி', category: 'Temple', x: -516, z: -11 },
  { id: 'mgm_college', label: 'MGM College Campus', tamilLabel: 'எம்.ஜி.எம் கல்லூரி', category: 'Office', x: -300, z: -300 },
  { id: 'old_preventorium', label: 'Old Preventorium', tamilLabel: 'பழைய நலவாழ்வு மையம்', category: 'Hospital', x: -60, z: -300 },
  { id: 'reid_hospital', label: 'Reid Hospital (Old Wing)', tamilLabel: 'ரீட் பழைய மருத்துவமனை', category: 'Hospital', x: 180, z: -300 },
  { id: 'skyview_building_1', label: 'Skyview Commercial Tower', tamilLabel: 'ஸ்கைவியூ டவர்', category: 'Office', x: 300, z: -300 },
  { id: 'heritage_building_2', label: 'Kaveri Residency', tamilLabel: 'காவேரி குடியிருப்பு', category: 'Hotel', x: -300, z: 300 },
  { id: 'childrens_playground', label: "Children's Playground", tamilLabel: 'குழந்தைகள் விளையாட்டு மையம்', category: 'Shopping', x: -180, z: 300 },
  { id: 'marina_beach', label: 'Marina Beach', tamilLabel: 'மெரீனா கடற்கரை', category: 'Beach', x: 465, z: 300 },
  { id: 'police_checkpoint', label: 'Traffic Checkpoint', tamilLabel: 'சோதனைச் சாவடி', category: 'Police', x: -240, z: 195 },
  { id: 'accident_scene', label: 'Road Incident (108 Rescue)', tamilLabel: '108 ஆம்புலன்ஸ் உதவி', category: 'Emergency', x: -240, z: 22 },
];

export const VIDEO_CHANNEL_LIST = [
  { id: 'cinema', title: 'AMPERE CINEMA: "Vaanam Express" Teaser', tamilTitle: 'தமிழ் திரைப்படம்: "வானம் எக்ஸ்பிரஸ்"', bg: '#1e1038', accent: '#f59e0b' },
  { id: 'ev_ad', title: 'Aether S9 Flying Car · Zero Emission', tamilTitle: 'ஏதர் S9 பறக்கும் கார் · புதிய அறிமுகம்', bg: '#0b2238', accent: '#38bdf8' },
  { id: 'festival', title: 'Grand Temple & Wedding Season Fair', tamilTitle: 'திருவிழா & திருமண சிறப்பு கண்காட்சி', bg: '#3b1014', accent: '#fbbf24' },
  { id: 'sports', title: 'Chennai Coastal Cricket Cup · Live!', tamilTitle: 'சென்னை கிரிக்கெட் கோப்பை · நேரலை', bg: '#0b2e1e', accent: '#34d399' },
  { id: 'tourism', title: 'Visit Srirangam · Pamban · Marina', tamilTitle: 'தமிழ்நாடு சுற்றுலா · வருக வருக!', bg: '#2c1810', accent: '#fb923c' },
  { id: 'safety', title: 'Public Safety: Slow Near Crosswalks', tamilTitle: 'சாலை பாதுகாப்பு: மெதுவாகப் பயணியுங்கள்', bg: '#172033', accent: '#60a5fa' },
];
