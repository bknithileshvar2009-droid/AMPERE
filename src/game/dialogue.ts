import { NpcDialogueChoice, NpcProfile } from './types';

export interface NpcMemory {
  greeted?: boolean;
  bargainedPrice?: number;
  boughtCount?: number;
  blessed?: boolean;
  lampLit?: boolean;
  askedDirections?: boolean;
}

export interface DialogueOutcome {
  reply: string;
  tamilLine: string;
  creditDelta: number;
  integrityDelta: number;
  friendshipDelta: number;
  banner?: string;
  memoryPatch: Partial<NpcMemory>;
  sound: 'greet' | 'bell' | 'checkpoint';
}

const MARKET_BASE_PRICES: Record<string, { item: string; tamilItem: string; price: number }> = {
  fish_vendor: { item: 'Fresh Seer Fish Basket', tamilItem: 'வஞ்சிரம் மீன்', price: 65 },
  veg_vendor: { item: 'Organic Vegetable Bundle', tamilItem: 'காய்கறி கூடை', price: 35 },
  fruit_vendor: { item: 'Madurai Mango Crate', tamilItem: 'மாம்பழம்', price: 45 },
  flower_vendor: { item: 'Jasmine & Marigold Garland', tamilItem: 'மல்லிகை & சாமந்தி மாலை', price: 25 },
  wholesale: { item: 'Bulk Onion & Spice Sack', tamilItem: 'வெங்காயம் மூட்டை', price: 90 },
};

export function getChoicesForNpc(profile: NpcProfile, memory: NpcMemory): NpcDialogueChoice[] {
  if (profile.role === 'assistance') {
    return [
      { id: 'greet', label: 'Greet Warmly', sublabel: 'வணக்கம்', tone: 'neutral' },
      { id: 'support', label: 'Share Warm Meal', sublabel: '-20 CR · Goodwill', tone: 'support' },
      { id: 'directions', label: 'Ask Local Info', sublabel: 'வழி கேளுங்கள்', tone: 'info' },
    ];
  }

  if (
    profile.role === 'fish_vendor' ||
    profile.role === 'veg_vendor' ||
    profile.role === 'fruit_vendor' ||
    profile.role === 'flower_vendor' ||
    profile.role === 'wholesale'
  ) {
    const info = MARKET_BASE_PRICES[profile.role];
    const price = memory.bargainedPrice ?? info.price;
    return [
      { id: 'greet', label: 'Vanakkam', sublabel: 'வணக்கம்', tone: 'neutral' },
      {
        id: 'bargain',
        label: memory.bargainedPrice ? `Bargained (${price} CR)` : `Bargain Price`,
        sublabel: 'விலை குறைக்கவா?',
        tone: 'bargain',
      },
      {
        id: 'buy',
        label: `Buy ${info.item}`,
        sublabel: `-${price} CR`,
        tone: 'buy',
      },
      { id: 'directions', label: 'Market Info', sublabel: 'தகவல்', tone: 'info' },
    ];
  }

  if (profile.role === 'priest') {
    return [
      { id: 'blessing', label: 'Receive Blessing', sublabel: 'ஆசிர்வாதம்', tone: 'temple' },
      { id: 'lamp', label: 'Light Oil Lamp', sublabel: '-10 CR · தீபம்', tone: 'temple' },
      { id: 'prasad', label: 'Take Prasad', sublabel: 'பிரசாதம் (+20% Hull)', tone: 'buy' },
      { id: 'history', label: 'Temple History', sublabel: 'வரலாறு', tone: 'info' },
    ];
  }

  if (profile.role === 'musician' || profile.role === 'volunteer' || profile.role === 'pilgrim') {
    return [
      { id: 'greet', label: 'Vanakkam', sublabel: 'வணக்கம்', tone: 'neutral' },
      { id: 'directions', label: 'Ask Directions', sublabel: 'வழி கேளுங்கள்', tone: 'info' },
      { id: 'network', label: 'Offer Respects', sublabel: '+15 Friendship', tone: 'temple' },
    ];
  }

  return [
    { id: 'greet', label: 'Greet', sublabel: 'வணக்கம்', tone: 'neutral' },
    { id: 'temple_route', label: 'Ask Srirangam Route', sublabel: 'கோவில் வழி', tone: 'info' },
    { id: 'save_contact', label: 'Save Contact', sublabel: 'எண் சேமிக்க', tone: 'buy' },
    { id: 'invite_outing', label: 'Invite to Outing', sublabel: 'சந்திப்பு அழைப்பு', tone: 'support' },
  ];
}

export function resolveDialogueChoice(
  profile: NpcProfile,
  choiceId: string,
  memory: NpcMemory,
  credits: number
): DialogueOutcome {
  if (choiceId === 'greet') {
    return {
      reply: memory.greeted
        ? `${profile.name}: "Happy to see you again! Welcome back to ${profile.district}."`
        : `${profile.name}: "${profile.greeting}"`,
      tamilLine: memory.greeted ? 'மீண்டும் சந்தித்ததில் மகிழ்ச்சி!' : 'வணக்கம்! நலமா இருக்கீங்களா?',
      creditDelta: 0,
      integrityDelta: 0,
      friendshipDelta: 10,
      memoryPatch: { greeted: true },
      sound: 'greet',
    };
  }

  if (choiceId === 'support') {
    if (credits < 20) {
      return {
        reply: `${profile.name}: "Your kind words already brighten my day. Safe travels!"`,
        tamilLine: 'உங்கள் அன்பான வார்த்தைகளே போதும்.',
        creditDelta: 0,
        integrityDelta: 0,
        friendshipDelta: 10,
        memoryPatch: { greeted: true },
        sound: 'greet',
      };
    }
    return {
      reply: `${profile.name}: "Thank you for the warm meal and kindness. Blessings on your journey."`,
      tamilLine: 'உணவு அளித்ததற்கு மிக்க நன்றி!',
      creditDelta: -20,
      integrityDelta: 0,
      friendshipDelta: 30,
      banner: 'Shared a Warm Meal · +Goodwill',
      memoryPatch: { greeted: true },
      sound: 'checkpoint',
    };
  }

  if (choiceId === 'bargain') {
    const info = MARKET_BASE_PRICES[profile.role] ?? { item: 'Goods', tamilItem: 'பொருள்', price: 40 };
    if (memory.bargainedPrice) {
      return {
        reply: `${profile.name}: "Remember, I already gave you my special friend rate of ${memory.bargainedPrice} CR!"`,
        tamilLine: `ஏற்கனவே ${memory.bargainedPrice} CR சிறப்பு விலை கொடுத்திருக்கிறேன்!`,
        creditDelta: 0,
        integrityDelta: 0,
        friendshipDelta: 4,
        memoryPatch: {},
        sound: 'greet',
      };
    }
    const discountPrice = Math.max(15, Math.round(info.price * 0.78));
    return {
      reply: `${profile.name}: "Alright friend, just for you — ${info.item} at ${discountPrice} CR instead of ${info.price} CR!"`,
      tamilLine: `உங்களுக்காக மட்டும் ${discountPrice} CR-க்கு தருகிறேன்!`,
      creditDelta: 0,
      integrityDelta: 0,
      friendshipDelta: 12,
      banner: `Negotiated Price · ${discountPrice} CR`,
      memoryPatch: { bargainedPrice: discountPrice, greeted: true },
      sound: 'checkpoint',
    };
  }

  if (choiceId === 'buy') {
    const info = MARKET_BASE_PRICES[profile.role] ?? { item: 'Goods', tamilItem: 'பொருள்', price: 40 };
    const price = memory.bargainedPrice ?? info.price;
    if (credits < price) {
      return {
        reply: `${profile.name}: "You'll need ${price} CR for this fresh ${info.item}. Come back anytime!"`,
        tamilLine: `${price} CR தேவைப்படும். எப்போது வேண்டுமானாலும் வாருங்கள்!`,
        creditDelta: 0,
        integrityDelta: 0,
        friendshipDelta: 2,
        memoryPatch: {},
        sound: 'greet',
      };
    }
    const prevCount = memory.boughtCount ?? 0;
    return {
      reply: `${profile.name}: "Here is your fresh ${info.item}! ${prevCount > 0 ? 'Always great serving a regular customer!' : 'Thank you for supporting local vendors!'}"`,
      tamilLine: `${info.tamilItem} தயார்! வாங்கியதற்கு நன்றி.`,
      creditDelta: -price,
      integrityDelta: 18,
      friendshipDelta: 18,
      banner: `Bought ${info.item} · +18% Morale`,
      memoryPatch: { boughtCount: prevCount + 1, greeted: true },
      sound: 'checkpoint',
    };
  }

  if (choiceId === 'blessing') {
    return {
      reply: `${profile.name}: "May peace, clarity and safe flights guide your path. ${memory.blessed ? 'Welcome back for darshan!' : 'Om Namah Shivaya · Om Namo Narayanaya.'}"`,
      tamilLine: 'நலம் வளம் பெற ஆசிகள்! உங்கள் பயணம் இனிதாகட்டும்.',
      creditDelta: 0,
      integrityDelta: 12,
      friendshipDelta: 22,
      banner: 'Received Temple Blessing · +Peace',
      memoryPatch: { blessed: true, greeted: true },
      sound: 'bell',
    };
  }

  if (choiceId === 'lamp') {
    if (credits < 10) {
      return {
        reply: `${profile.name}: "Even a quiet prayer from the heart lights the sacred lamp."`,
        tamilLine: 'மனதார பிரார்த்தனை செய்வதே தீபம் ஏற்றுவது போன்றது.',
        creditDelta: 0,
        integrityDelta: 8,
        friendshipDelta: 10,
        memoryPatch: { lampLit: true },
        sound: 'bell',
      };
    }
    return {
      reply: `${profile.name}: "Your oil lamp now burns warmly before the mandapam."`,
      tamilLine: 'உங்கள் பெயரில் தீபம் ஏற்றப்பட்டது.',
      creditDelta: -10,
      integrityDelta: 20,
      friendshipDelta: 25,
      banner: 'Oil Lamp Lit · +20% Integrity',
      memoryPatch: { lampLit: true, greeted: true },
      sound: 'bell',
    };
  }

  if (choiceId === 'prasad') {
    return {
      reply: `${profile.name}: "Please accept this sacred prasad and vibhuti. Drive mindfully through the temple zone."`,
      tamilLine: 'இந்த பிரசாதத்தை பெற்றுக் கொள்ளுங்கள்.',
      creditDelta: 0,
      integrityDelta: 20,
      friendshipDelta: 16,
      banner: 'Received Prasad · +20% Integrity',
      memoryPatch: { blessed: true },
      sound: 'bell',
    };
  }

  if (choiceId === 'history') {
    return {
      reply: `${profile.name}: "${profile.tip}"`,
      tamilLine: 'இந்த திருத்தலம் பழமையான திராவிடக் கலைச் சிறப்பு கொண்டது.',
      creditDelta: 0,
      integrityDelta: 0,
      friendshipDelta: 8,
      memoryPatch: { askedDirections: true },
      sound: 'greet',
    };
  }

  if (choiceId === 'temple_route') {
    return {
      reply: `${profile.name}: "Go straight on this road, turn right at the next junction, and follow the north avenue to Srirangam Gopuram! Need any other help?"`,
      tamilLine: 'இந்தச் சாலையில் நேராகச் சென்று அடுத்த சந்திப்பில் வலதுபுறம் திரும்புங்கள். உங்களுக்கு வேறு ஏதாவது உதவி வேண்டுமா?',
      creditDelta: 0,
      integrityDelta: 0,
      friendshipDelta: 10,
      memoryPatch: { askedDirections: true, greeted: true },
      sound: 'greet',
    };
  }

  if (choiceId === 'save_contact') {
    return {
      reply: `${profile.name}: "Sure! I saved my number on your AMPERE phone. Call or message me anytime!"`,
      tamilLine: 'கண்டிப்பாக! என் எண்ணை உங்கள் போனில் சேமித்துக் கொள்ளுங்கள். எப்போது வேண்டுமானாலும் அழைக்கலாம்!',
      creditDelta: 0,
      integrityDelta: 0,
      friendshipDelta: 14,
      banner: `Saved ${profile.name} to Phone Contacts`,
      memoryPatch: { greeted: true },
      sound: 'checkpoint',
    };
  }

  if (choiceId === 'invite_outing') {
    return {
      reply: `${profile.name}: "I'd love to catch up at Central Mall or Spice Darbar! Sending a meetup pin to your phone now."`,
      tamilLine: 'மகிழ்ச்சி! சென்ட்ரல் மால் அல்லது ஸ்பைஸ் தர்பாரில் சந்திக்கலாம்!',
      creditDelta: 0,
      integrityDelta: 0,
      friendshipDelta: 20,
      banner: `Outing Planned with ${profile.name}`,
      memoryPatch: { greeted: true },
      sound: 'checkpoint',
    };
  }

  if (choiceId === 'network') {
    const isTemple = profile.role === 'musician' || profile.role === 'volunteer' || profile.role === 'pilgrim';
    return {
      reply: isTemple
        ? `${profile.name}: "Thank you! Music and devotion bring the whole community together."`
        : `${profile.name}: "Great connecting with you! Here's a local business referral (+25 CR)."`,
      tamilLine: isTemple ? 'நன்றி! அனைவரும் ஒற்றுமையாக இருப்போம்.' : 'உங்களைச் சந்தித்ததில் பெருமை!',
      creditDelta: isTemple ? 0 : 25,
      integrityDelta: 0,
      friendshipDelta: 18,
      memoryPatch: { greeted: true },
      sound: 'checkpoint',
    };
  }

  // directions / market info — pick varied Tamil lines by role
  const roleTamilDirections: Partial<Record<string, string>> = {
    police: 'வணக்கம்! இந்தப் பகுதியில் வேக வரம்பைப் பின்பற்றுங்கள். வேறு உதவி வேண்டுமா?',
    traffic_police: 'சிக்னலில் இடது பக்கம் திரும்பி நேராகச் செல்லுங்கள். பாதுகாப்பாக ஓட்டுங்கள்!',
    doctor: 'அப்பல்லோ மருத்துவமனை 24 மணி நேரமும் திறந்திருக்கிறது. ஆம்புலன்ஸுக்கு வழி விடுங்கள்.',
    shopkeeper: 'வணக்கம்! எங்கே செல்ல வேண்டும்? அருகிலுள்ள கடைகளும் சந்தையும் இதே வீதியில் உள்ளன.',
    restaurant: 'சூடான ஃபில்டர் காபியும் தோசையும் தயார்! உள்ளே வந்து அமருங்கள்.',
    student: 'காவேரி டெக் பார்க் இந்தச் சாலை வழியாகப் போனால் 5 நிமிடம்தான்!',
    teacher: 'நமது பாரம்பரியக் கோவில்களையும் நூலகத்தையும் கட்டாயம் பார்வையிடுங்கள்.',
    film_crew: 'மெரீனா கடற்கரையில் எங்கள் படப்பிடிப்பு நடக்கிறது — வந்து பாருங்கள்!',
    tourist: 'இந்த நகரமும் கோவில் கோபுரங்களும் மிகவும் அழகாக இருக்கின்றன!',
    delivery: 'மத்திய பேருந்து நிலையமும் ரயில் நிலையமும் தெற்குப் பகுதியில் உள்ளன.',
  };

  return {
    reply: `${profile.name}: "${profile.tip}"`,
    tamilLine: roleTamilDirections[profile.role] ?? 'வணக்கம்! எங்கே செல்ல வேண்டும்? எப்போது வேண்டுமானாலும் கேளுங்கள்.',
    creditDelta: 0,
    integrityDelta: 0,
    friendshipDelta: 6,
    memoryPatch: { askedDirections: true },
    sound: 'greet',
  };
}

export function formatMemoryNote(memory: NpcMemory): string | null {
  const tags: string[] = [];
  if (memory.blessed) tags.push('Blessed');
  if (memory.lampLit) tags.push('Lamp Lit');
  if (memory.bargainedPrice) tags.push(`Rate ${memory.bargainedPrice} CR`);
  if (memory.boughtCount && memory.boughtCount > 0) tags.push(`Bought ${memory.boughtCount}x`);
  if (tags.length === 0 && memory.greeted) tags.push('Met Before');
  return tags.length > 0 ? tags.join(' · ') : null;
}
