export interface VastuHookSeed {
  phrase_key: string;
  language: 'hi' | 'en';
  category: 'opening_hook';
  sentiment: 'neutral' | 'positive' | 'cautious';
  text: string;
  tags: string[];
  cooldown_days: number;
}

interface VastuSubjectSpec {
  hi: string;
  en: string;
  category: 'zone_direction' | 'room_placement' | 'daily_life_habits';
  matchTag: string;
  zoneTag: string;
}

const VASTU_SUBJECTS: VastuSubjectSpec[] = [
  // 9 Core Zones (0..8)
  { hi: 'उत्तर दिशा', en: 'the North Zone', category: 'zone_direction', matchTag: 'zone_n', zoneTag: 'zone_n' },
  { hi: 'ईशान कोण (उत्तर-पूर्व)', en: 'the Northeast Corner', category: 'zone_direction', matchTag: 'zone_ne', zoneTag: 'zone_ne' },
  { hi: 'पूर्व दिशा', en: 'the East Zone', category: 'zone_direction', matchTag: 'zone_e', zoneTag: 'zone_e' },
  { hi: 'आग्नेय कोण (दक्षिण-पूर्व)', en: 'the Southeast Corner', category: 'zone_direction', matchTag: 'zone_se', zoneTag: 'zone_se' },
  { hi: 'दक्षिण दिशा', en: 'the South Zone', category: 'zone_direction', matchTag: 'zone_s', zoneTag: 'zone_s' },
  { hi: 'नैऋत्य कोण (दक्षिण-पश्चिम)', en: 'the Southwest Corner', category: 'zone_direction', matchTag: 'zone_sw', zoneTag: 'zone_sw' },
  { hi: 'पश्चिम दिशा', en: 'the West Zone', category: 'zone_direction', matchTag: 'zone_w', zoneTag: 'zone_w' },
  { hi: 'वायव्य कोण (उत्तर-पश्चिम)', en: 'the Northwest Corner', category: 'zone_direction', matchTag: 'zone_nw', zoneTag: 'zone_nw' },
  { hi: 'ब्रह्मस्थान (घर का केंद्र)', en: 'the Center Brahmasthan', category: 'zone_direction', matchTag: 'zone_brahmasthan', zoneTag: 'zone_brahmasthan' },
  // 16 Rooms & Spaces (9..24)
  { hi: 'मुख्य प्रवेश द्वार', en: 'your Main Entrance', category: 'room_placement', matchTag: 'room_entrance', zoneTag: 'zone_n' },
  { hi: 'बैठक कक्ष (लिविंग रूम)', en: 'your Living Room', category: 'room_placement', matchTag: 'room_living', zoneTag: 'zone_ne' },
  { hi: 'रसोई और चूल्हा', en: 'your Kitchen Stove Zone', category: 'room_placement', matchTag: 'room_kitchen_stove', zoneTag: 'zone_se' },
  { hi: 'रसोई सिंक व जल स्थान', en: 'your Kitchen Sink Setup', category: 'room_placement', matchTag: 'room_kitchen_water', zoneTag: 'zone_ne' },
  { hi: 'मुख्य शयनकक्ष', en: 'your Master Bedroom', category: 'room_placement', matchTag: 'room_master_bed', zoneTag: 'zone_sw' },
  { hi: 'बच्चों का कमरा', en: 'the Kids Bedroom', category: 'room_placement', matchTag: 'room_kids_bed', zoneTag: 'zone_w' },
  { hi: 'अतिथि कक्ष', en: 'the Guest Room', category: 'room_placement', matchTag: 'room_guest_bed', zoneTag: 'zone_nw' },
  { hi: 'घर का मंदिर व पूजा स्थल', en: 'your Home Mandir', category: 'room_placement', matchTag: 'room_mandir', zoneTag: 'zone_ne' },
  { hi: 'अध्ययन कक्ष और मेज़', en: 'your Study Desk', category: 'room_placement', matchTag: 'room_study', zoneTag: 'zone_e' },
  { hi: 'गृह कार्यालय व तिजोरी', en: 'your Home Office & Locker', category: 'room_placement', matchTag: 'room_office_cash', zoneTag: 'zone_sw' },
  { hi: 'बाथरूम और शौचालय', en: 'the Bathroom & Toilet', category: 'room_placement', matchTag: 'room_bathroom', zoneTag: 'zone_nw' },
  { hi: 'सीढ़ियों और गलियारे', en: 'your Staircase & Hallway', category: 'room_placement', matchTag: 'room_staircase', zoneTag: 'zone_s' },
  { hi: 'बालकनी और छत', en: 'your Balcony & Terrace', category: 'room_placement', matchTag: 'room_balcony', zoneTag: 'zone_n' },
  { hi: 'भोजन कक्ष (डाइनिंग)', en: 'your Dining Area', category: 'room_placement', matchTag: 'room_dining', zoneTag: 'zone_w' },
  { hi: 'पानी की टंकी व यूटिलिटी', en: 'your Water Tank Setup', category: 'room_placement', matchTag: 'room_water_tank', zoneTag: 'zone_sw' },
  { hi: 'स्टोर रूम व अलमारी', en: 'your Store Room', category: 'room_placement', matchTag: 'room_store', zoneTag: 'zone_sw' },
  // 13 Daily Habits + 12 Extra Targeted Daily Scenarios (25..49)
  { hi: 'सुबह की धूप और खिड़की नियम', en: 'Morning Light & Airflow', category: 'daily_life_habits', matchTag: 'morning_light', zoneTag: 'zone_e' },
  { hi: 'प्रवेश चौखट स्वच्छता', en: 'Threshold Daily Cleaning', category: 'daily_life_habits', matchTag: 'entrance_care', zoneTag: 'zone_n' },
  { hi: 'सोने की दिशा का नियम', en: 'Sleeping Direction Rules', category: 'daily_life_habits', matchTag: 'sleep_direction', zoneTag: 'zone_sw' },
  { hi: 'भोजन करते समय दिशा', en: 'Mindful Dining Direction', category: 'daily_life_habits', matchTag: 'dining_rules', zoneTag: 'zone_w' },
  { hi: 'काम करने की मेज़ का नियम', en: 'Work Desk Orientation', category: 'daily_life_habits', matchTag: 'work_desk', zoneTag: 'zone_e' },
  { hi: 'दर्पण लगाने का सही नियम', en: 'Mirror Placement Habits', category: 'daily_life_habits', matchTag: 'mirror_rules', zoneTag: 'zone_n' },
  { hi: 'बिजली के तार व उपकरण', en: 'Cables & Electronics Hygiene', category: 'daily_life_habits', matchTag: 'electronics_hygiene', zoneTag: 'zone_se' },
  { hi: 'समुद्री नमक व कपूर स्वच्छता', en: 'Salt & Camphor Freshness', category: 'daily_life_habits', matchTag: 'salt_camphor_diya', zoneTag: 'zone_ne' },
  { hi: 'जूते-चप्पल रखने का नियम', en: 'Footwear Rack Discipline', category: 'daily_life_habits', matchTag: 'footwear_care', zoneTag: 'zone_w' },
  { hi: 'घर के पौधे व तुलसी देखभाल', en: 'Indoor Plants & Tulsi', category: 'daily_life_habits', matchTag: 'plants_tulsi', zoneTag: 'zone_e' },
  { hi: 'दीवार के चित्र व घड़ी नियम', en: 'Wall Art & Clock Rules', category: 'daily_life_habits', matchTag: 'art_clocks', zoneTag: 'zone_n' },
  { hi: 'सप्ताह में 15 मिनट कबाड़ छंटाई', en: 'Weekly Declutter Hygiene', category: 'daily_life_habits', matchTag: 'declutter_air', zoneTag: 'zone_brahmasthan' },
  { hi: 'शाम की सौम्य रोशनी नियम', en: 'Evening Warm Lighting', category: 'daily_life_habits', matchTag: 'evening_calm', zoneTag: 'zone_w' },
  { hi: 'किराए के घर का वास्तु', en: 'Rental Home Vastu Tips', category: 'daily_life_habits', matchTag: 'rental_home', zoneTag: 'zone_brahmasthan' },
  { hi: 'छोटे फ्लैट में खुलापन', en: 'Small Apartment Airflow', category: 'daily_life_habits', matchTag: 'small_flat', zoneTag: 'zone_ne' },
  { hi: 'संध्या दीपक स्वच्छता', en: 'Evening Lamp Harmony', category: 'daily_life_habits', matchTag: 'salt_camphor_diya', zoneTag: 'zone_e' },
  { hi: 'वर्षा ऋतु की नमी रोकथाम', en: 'Rainy Season Dampness Control', category: 'daily_life_habits', matchTag: 'monsoon', zoneTag: 'zone_nw' },
  { hi: 'गर्मियों में ठंडा व हल्का घर', en: 'Summer Light & Cooling Flow', category: 'daily_life_habits', matchTag: 'summer', zoneTag: 'zone_n' },
  { hi: 'त्यौहार पर प्रवेश सजावट', en: 'Festive Entryway Prep', category: 'daily_life_habits', matchTag: 'festive', zoneTag: 'zone_n' },
  { hi: 'रात को सोने से पूर्व स्वच्छता', en: 'Night-Time Room Reset', category: 'daily_life_habits', matchTag: 'night_reset', zoneTag: 'zone_sw' },
  { hi: 'रसोई में सूखी स्वच्छता', en: 'Dry Clean Kitchen Habit', category: 'daily_life_habits', matchTag: 'dining_rules', zoneTag: 'zone_se' },
  { hi: 'बंद घड़ी और टूटे शीशे', en: 'Stopped Clocks & Cracked Glass', category: 'daily_life_habits', matchTag: 'art_clocks', zoneTag: 'zone_w' },
  { hi: 'पलंग के नीचे खाली जगह', en: 'Clear Space Under Beds', category: 'daily_life_habits', matchTag: 'sleep_direction', zoneTag: 'zone_sw' },
  { hi: 'बाथरूम दरवाज़ा बंद रखने की आदत', en: 'Keeping Bathroom Doors Closed', category: 'daily_life_habits', matchTag: 'salt_camphor_diya', zoneTag: 'zone_nw' },
  { hi: 'घर के केंद्र का खुलापन', en: 'Keeping the Home Core Open', category: 'daily_life_habits', matchTag: 'declutter_air', zoneTag: 'zone_brahmasthan' },
]; // 50 distinct Vastu subjects × 20 frames = 1,000 HI + 1,000 EN = 2,000 UNIQUE HOOKS

const HI_FRAMES: string[] = [
  '{S} में बस एक छोटा सुधार करें — बिना तोड़-फोड़ घर हल्का और संतुलित महसूस होगा।',
  'क्या आप रोज़ {S} में यह आम वास्तु गलती कर रहे हैं? आज ही जाँचें।',
  'किराए के घर के लिए {S} का सबसे सरल और व्यावहारिक वास्तु नियम।',
  'सेव कर लें! {S} को संतुलित करने के 2 मिनट के आसान घरेलू उपाय।',
  'तोड़-फोड़ की जरूरत नहीं — जानिए {S} की ऊर्जा ताज़ा रखने की सही विधि।',
  '{S} का यह एक छोटा बदलाव आपके पूरे कमरे का माहौल शांत बना सकता है।',
  'बहुत कम लोग ध्यान देते हैं {S} से जुड़े इस उपयोगी वास्तु सिद्धांत पर।',
  'अगर घर में भारीपन लगे, तो सबसे पहले {S} की यह एक चीज़ जाँच लें।',
  '{S}: क्या करें और क्या न करें — सीधी और सरल भाषा में पूरा नियम।',
  'हवा, रोशनी और सही स्थान — {S} के लिए तीन सबसे असरदार वास्तु सूत्र।',
  'सिर्फ एक रंग या रोशनी बदलकर {S} को कैसे बनाएँ अधिक सुखद और खुला?',
  '{S} के पास कौन-सी 2 चीज़ें भूलकर भी नहीं रखनी चाहिए?',
  'सच्चा वास्तु भय नहीं सिखाता — जानिए {S} के पीछे का सरल व्यावहारिक तर्क।',
  'हर रविवार बस 5 मिनट {S} पर दें और महसूस करें तुरंत साफ-सुथरी ताज़गी।',
  'छोटे फ्लैट में रहते हैं? जानिए {S} को बिना खर्च संतुलित करने का तरीका।',
  '{S} की सही दिशा और दैनिक देखभाल का सबसे आसान चेकलिस्ट।',
  'अधिकतर घरों में {S} की यही छोटी चूक नमी और उलझन बढ़ाती है।',
  'अपने परिवार के आराम के लिए आज से अपनाएँ {S} का यह सात्त्विक नियम।',
  'दीवार तोड़े बिना {S} की कमी को कैसे दूर करें? पूरा आसान उपाय।',
  'घर में शांत ऊर्जा चाहते हैं तो आज ही {S} की व्यवस्था एक बार देखें।',
];

const EN_FRAMES: string[] = [
  'Try one small tweak in {S} — zero demolition, instant calm and fresh flow.',
  'Are you making this common everyday mistake in {S}? Check in 10 seconds.',
  'The easiest rental-friendly Vastu rule for balancing {S} today.',
  'Save this checklist: a 2-minute practical Vastu reset for {S}.',
  'No walls broken — see how to refresh the balance of {S} effortlessly.',
  'One tiny shift in {S} can make your entire room feel lighter and calmer.',
  'Most homes overlook this simple, practical Vastu principle for {S}.',
  'If your home feels heavy or cluttered, check {S} first with this rule.',
  "{S}: clear Do's and Don'ts explained simply in under a minute.",
  'Light, airflow, and smart placement — the three core Vastu cues for {S}.',
  'How one warm lamp or soft color tune-up transforms {S} right away.',
  'Two everyday items you should never leave piled around {S}.',
  'Practical Vastu is about comfort, not fear — learn the simple logic of {S}.',
  'Give {S} just 5 calm minutes this weekend and feel the space open up.',
  'Living in a compact apartment? Here is a zero-cost way to balance {S}.',
  'The simplest placement and upkeep checklist for {S}.',
  'This tiny oversight around {S} quietly adds dampness or clutter to a room.',
  'A gentle daily habit to make {S} feel cleaner, brighter, and more welcoming.',
  'No remodeling needed: fix {S} easily with renter-safe adjustments.',
  'Want calmer household energy? Take one quick look at {S} tonight.',
];

export function buildVastuHooks(): VastuHookSeed[] {
  const hooks: VastuHookSeed[] = [];

  for (let si = 0; si < VASTU_SUBJECTS.length; si += 1) {
    const subj = VASTU_SUBJECTS[si];
    for (let fi = 0; fi < HI_FRAMES.length; fi += 1) {
      const idx = si * HI_FRAMES.length + fi + 1;
      hooks.push({
        phrase_key: `VS_HOOK_HI_${String(idx).padStart(4, '0')}`,
        language: 'hi',
        category: 'opening_hook',
        sentiment: fi % 3 === 0 ? 'positive' : fi % 3 === 1 ? 'neutral' : 'cautious',
        text: HI_FRAMES[fi].replace('{S}', subj.hi),
        tags: ['vastu', subj.category, subj.matchTag, subj.zoneTag, `vs_subj_${si + 1}`, 'hook'],
        cooldown_days: 90,
      });
    }
  }

  for (let si = 0; si < VASTU_SUBJECTS.length; si += 1) {
    const subj = VASTU_SUBJECTS[si];
    for (let fi = 0; fi < EN_FRAMES.length; fi += 1) {
      const idx = si * EN_FRAMES.length + fi + 1;
      hooks.push({
        phrase_key: `VS_HOOK_EN_${String(idx).padStart(4, '0')}`,
        language: 'en',
        category: 'opening_hook',
        sentiment: fi % 3 === 0 ? 'positive' : fi % 3 === 1 ? 'neutral' : 'cautious',
        text: (() => {
          const raw = EN_FRAMES[fi].replace('{S}', subj.en);
          return raw.charAt(0).toUpperCase() + raw.slice(1);
        })(),
        tags: ['vastu', subj.category, subj.matchTag, subj.zoneTag, `vs_subj_${si + 1}`, 'hook'],
        cooldown_days: 90,
      });
    }
  }

  return hooks;
}
