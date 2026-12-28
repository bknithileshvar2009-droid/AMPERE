import { AppLanguage, EventThemeId, NpcRole } from './types';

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
    priceCr: 1200,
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
    priceCr: 1500,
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
        name: 'Classic Solo Room',
        tamilName: 'தனி அறை (கிளாசிக்)',
        ratePerNight: 45,
        capacity: '1 Guest · Calm Stay',
        features: ['Wi-Fi', 'AC', 'Filter Coffee Kettle', 'Full Hull Valet Check'],
      },
      {
        id: 'mg_exec',
        name: 'Executive Harbour Suite',
        tamilName: 'எக்ஸிகியூட்டிவ் சூட்',
        ratePerNight: 95,
        capacity: '1–2 Guests · Balcony',
        features: ['Skyline View', 'Breakfast Buffet', '60L Complimentary Fuel', 'Quiet Lounge'],
      },
    ],
    roomServiceMenu: [
      { id: 'rs_coffee', name: 'Brass Filter Coffee', tamilName: 'பில்டர் காபி', priceCr: 12, integrityBonus: 15 },
      { id: 'rs_dosa', name: 'Ghee Roast Dosa', tamilName: 'நெய் ரோஸ்ட் தோசை', priceCr: 28, integrityBonus: 30 },
      { id: 'rs_meals', name: 'Grand South Veg Thali', tamilName: 'தென்னிந்திய சைவ சாப்பாடு', priceCr: 45, integrityBonus: 55 },
    ],
  },
  {
    id: 'heritage_inn',
    name: 'Coastal Heritage Inn',
    tamilName: 'கடற்கரை பாரம்பரிய விடுதி',
    district: 'Marina Beach · TN',
    x: 426,
    z: 292,
    rating: '4.5 ★',
    rooms: [
      {
        id: 'hi_breeze',
        name: 'Sea Breeze Room',
        tamilName: 'கடற்காற்று அறை',
        ratePerNight: 35,
        capacity: '1 Guest · Courtyard',
        features: ['Balcony Swing', 'Morning Tea', 'Beach Walkway Access'],
      },
      {
        id: 'hi_family',
        name: 'Courtyard Family Suite',
        tamilName: 'குடும்ப அறை',
        ratePerNight: 75,
        capacity: 'Up to 3 Guests',
        features: ['Teak Beds', 'Complimentary Idli Tiffin', '40L Fuel Voucher'],
      },
    ],
    roomServiceMenu: [
      { id: 'rs_chai', name: 'Ginger Masala Chai', tamilName: 'இஞ்சி டீ', priceCr: 10, integrityBonus: 12 },
      { id: 'rs_pongal', name: 'Ven Pongal & Vada', tamilName: 'வெண் பொங்கல் & வடை', priceCr: 25, integrityBonus: 28 },
    ],
  },
];

export const RESTAURANT_LISTINGS: RestaurantListingDef[] = [
  {
    id: 'spice_darbar',
    name: 'Spice Darbar',
    tamilName: 'ஸ்பைஸ் தர்பார்',
    cuisine: 'South Indian Traditional',
    district: 'Midtown Market',
    x: 60,
    z: 202,
    dishes: [
      { id: 'sd_coffee', name: 'Degree Filter Coffee', tamilName: 'டிகிரி காபி', priceCr: 15, integrityBonus: 18 },
      { id: 'sd_idli', name: 'Sambar Idli Combo', tamilName: 'சாம்பார் இட்லி', priceCr: 22, integrityBonus: 28 },
      { id: 'sd_thali', name: 'Banana Leaf Royal Meal', tamilName: 'வாழை இலை விருந்து', priceCr: 40, integrityBonus: 50 },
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
      { id: 'mo_puff', name: 'Hot Veg Puff & Chai', tamilName: 'பஃப்ஸ் & டீ', priceCr: 14, integrityBonus: 16 },
      { id: 'mo_cake', name: 'Plum Cake Slice', tamilName: 'ப்ளம் கேக்', priceCr: 20, integrityBonus: 22 },
      { id: 'mo_box', name: 'Festive Sweet Box', tamilName: 'இனிப்பு பெட்டி', priceCr: 35, integrityBonus: 35 },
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
      { id: 'tk_meter', name: 'Meter Tea', tamilName: 'மீட்டர் டீ', priceCr: 8, integrityBonus: 12 },
      { id: 'tk_bajji', name: 'Hot Bajji Plate', tamilName: 'சுடச்சுட பஜ்ஜி', priceCr: 12, integrityBonus: 16 },
    ],
  },
  {
    id: 'saravana_express',
    name: 'Bazaar Tiffin House',
    tamilName: 'பஜார் டிபன் சென்டர்',
    cuisine: 'Tiffin & Meals',
    district: 'Midtown Market',
    x: -18,
    z: 86,
    dishes: [
      { id: 'bh_masala', name: 'Masala Dosa', tamilName: 'மசாலா தோசை', priceCr: 24, integrityBonus: 30 },
      { id: 'bh_parotta', name: 'Madurai Parotta & Salna', tamilName: 'பரோட்டா சால்னா', priceCr: 28, integrityBonus: 34 },
    ],
  },
];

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
  { id: 'sabarimala', label: 'Sabarimala Hills', tamilLabel: 'சபரிமலை', category: 'Temple', x: -570, z: 0 },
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
