export type VastuRuleType = 'do' | 'dont' | 'tip' | 'correction';

export interface VastuRuleEntrySeed {
  entry_key: string;
  zone: string;
  element: string;
  category: string;
  sub_topic: string;
  rule_type: VastuRuleType;
  title_hi: string;
  title_en: string;
  rule_hi: string;
  rule_en: string;
  why_hi: string;
  why_en: string;
  correction_hi: string;
  correction_en: string;
  best_direction_hi: string;
  best_direction_en: string;
  avoid_note_hi: string;
  avoid_note_en: string;
  tags: string[];
  cooldown_days: number;
  is_verified: number;
}

interface ZoneSpec {
  code: string;
  subZones: string;
  element: string;
  elementHi: string;
  nameHi: string;
  nameEn: string;
  energyHi: string;
  energyEn: string;
  colorsHi: string;
  colorsEn: string;
  metalHi: string;
  metalEn: string;
  fixHi: string;
  fixEn: string;
  avoidHi: string;
  avoidEn: string;
}

const CORE_ZONES: ZoneSpec[] = [
  {
    code: 'N',
    subZones: 'N / NNW',
    element: 'Water',
    elementHi: 'जल',
    nameHi: 'उत्तर दिशा',
    nameEn: 'North Zone',
    energyHi: 'अवसर, स्पष्ट प्रवाह और प्रगतिशील सोच',
    energyEn: 'clarity of opportunities and smooth inflow',
    colorsHi: 'हल्का नीला, सफेद या पेस्टल हरा',
    colorsEn: 'soft blue, off-white, or gentle green',
    metalHi: 'चाँदी या स्टेनलेस स्टील के हल्के स्पर्श',
    metalEn: 'subtle silver or brushed steel accents',
    fixHi: 'किराए के घर में हल्का नीला रनर, सफेद पर्दा और साफ रोशनी लगाएँ',
    fixEn: 'Use a light blue runner, airy white curtains, and bright neutral lighting',
    avoidHi: 'गहरा लाल रंग, भारी कबाड़ या सूखे पौधे यहाँ न रखें',
    avoidEn: 'Avoid heavy clutter, harsh red paint, or dead plants in this zone',
  },
  {
    code: 'NE',
    subZones: 'NE / NNE',
    element: 'Water',
    elementHi: 'जल',
    nameHi: 'ईशान कोण (उत्तर-पूर्व)',
    nameEn: 'Northeast (Ishaan)',
    energyHi: 'मानसिक शांति, प्रातः ऊर्जा और स्वच्छता',
    energyEn: 'mental clarity, morning freshness, and calm focus',
    colorsHi: 'सफेद, क्रीम, हल्का पीला या आसमानी',
    colorsEn: 'white, ivory, pale yellow, or sky tint',
    metalHi: 'ताँबा या पीतल के छोटे स्वच्छ पात्र',
    metalEn: 'small clean copper or brass vessels',
    fixHi: 'हल्की सफेद रोशनी, साफ कोना और छोटा जल-पात्र रखें',
    fixEn: 'Add crisp white light, clear floor space, and a clean water bowl',
    avoidHi: 'भारी अलमारी, बंद अंधेरा और गीला कचरा ईशान में न रखें',
    avoidEn: 'Avoid tall heavy storage, dim corners, or damp waste bins here',
  },
  {
    code: 'E',
    subZones: 'E / ENE',
    element: 'Air',
    elementHi: 'वायु',
    nameHi: 'पूर्व दिशा',
    nameEn: 'East Zone',
    energyHi: 'प्रातः प्रकाश, सामाजिक संपर्क और नई शुरुआत',
    energyEn: 'fresh daylight, warmth in dialogue, and new beginnings',
    colorsHi: 'हल्का हरा, क्रीम या सुनहरा सफेद',
    colorsEn: 'soft green, cream, or warm ivory',
    metalHi: 'पीतल या ताँबे का हल्का सजावटी स्पर्श',
    metalEn: 'light brass or warm copper trims',
    fixHi: 'सुबह की धूप आने दें, पर्दे हल्के रखें और हरा पौधा लगाएँ',
    fixEn: 'Invite morning light with sheer curtains and one healthy leafy plant',
    avoidHi: 'टूटा सामान, बहुत गहरा रंग या मोटे अंधेरे पर्दे न लगाएँ',
    avoidEn: 'Avoid blocked windows, dark blackout panels, or broken items',
  },
  {
    code: 'SE',
    subZones: 'SE / ESE',
    element: 'Fire',
    elementHi: 'अग्नि',
    nameHi: 'आग्नेय कोण (दक्षिण-पूर्व)',
    nameEn: 'Southeast (Agneya)',
    energyHi: 'उत्साह, कार्य-ऊर्जा और पाचन-संतुलन',
    energyEn: 'active warmth, kitchen rhythm, and crisp momentum',
    colorsHi: 'हल्का नारंगी, पीच, गुलाबी या क्रीम',
    colorsEn: 'soft peach, warm terracotta, blush, or cream',
    metalHi: 'ताँबा और मैट गोल्ड फिनिश',
    metalEn: 'copper and matte warm brass',
    fixHi: 'हल्की गर्म रोशनी, कोरल/पीच एक्सेसरी और सूखी स्वच्छता रखें',
    fixEn: 'Add warm lighting, a subtle peach mat, and dry cleanliness',
    avoidHi: 'पानी के खुले बर्तन, नीला-काला रंग और गीली नमी न बढ़ाएँ',
    avoidEn: 'Avoid excessive blue/black tones or open damp water drums here',
  },
  {
    code: 'S',
    subZones: 'S / SSE',
    element: 'Fire',
    elementHi: 'अग्नि',
    nameHi: 'दक्षिण दिशा',
    nameEn: 'South Zone',
    energyHi: 'स्थिरता, आत्मबल और विश्राम की सुरक्षा',
    energyEn: 'steady grounding, composure, and calm confidence',
    colorsHi: 'गर्म बेज, हल्का कोरल, मिट्टी या टेराकोटा',
    colorsEn: 'warm beige, soft coral, sand, or muted terracotta',
    metalHi: 'ताँबा या ब्रॉन्ज के मजबूत हैंडल/फ्रेम',
    metalEn: 'warm bronze or copper frames',
    fixHi: 'हल्का टेराकोटा/बेज कुशन, भारी लकड़ी का संतुलन और गर्म दीपक लगाएँ',
    fixEn: 'Add warm sand/terracotta textiles, solid wood accents, and warm evening lighting',
    avoidHi: 'अधिक पानी वाले चित्र, खुला बड़ा शीशा या नीला फर्श न रखें',
    avoidEn: 'Avoid large mirrors, water fountains, or cold blue rugs here',
  },
  {
    code: 'SW',
    subZones: 'SW / SSW',
    element: 'Earth',
    elementHi: 'पृथ्वी',
    nameHi: 'नैऋत्य कोण (दक्षिण-पश्चिम)',
    nameEn: 'Southwest (Nairutya)',
    energyHi: 'स्थायित्व, पारिवारिक भरोसा और कौशल मजबूती',
    energyEn: 'stability, family anchoring, and long-term grounding',
    colorsHi: 'बेज, क्रीम पीला, मिट्टी या हल्का भूरा',
    colorsEn: 'beige, muted ochre, cream yellow, or warm taupe',
    metalHi: 'पीतल और भारी प्राकृतिक पत्थर/सिरेमिक',
    metalEn: 'solid brass, stoneware, or matte ceramic',
    fixHi: 'भारी फर्नीचर संतुलन, मिट्टी रंग का गलीचा और पारिवारिक मुस्कान वाली तस्वीर लगाएँ',
    fixEn: 'Anchor with an earthy rug, solid furniture, and framed happy family photos',
    avoidHi: 'नीला-हरा रंग, खुला पानी, या हल्का खालीपन यहाँ न छोड़ें',
    avoidEn: 'Avoid bright green/blue dominance, water features, or unsteady clutter',
  },
  {
    code: 'W',
    subZones: 'W / WSW',
    element: 'Space',
    elementHi: 'आकाश',
    nameHi: 'पश्चिम दिशा',
    nameEn: 'West Zone',
    energyHi: 'संतुलित प्राप्ति, परिपक्वता और संध्या शांति',
    energyEn: 'fulfillment of effort, measured calm, and tidy closure',
    colorsHi: 'सफेद, सिल्वर-ग्रे, क्रीम या हल्का सुनहरा',
    colorsEn: 'off-white, soft silver-grey, cream, or pale gold',
    metalHi: 'स्टील, सफेद धातु या पीतल के स्वच्छ फ्रेम',
    metalEn: 'brushed steel, pale metal, or clean brass accents',
    fixHi: 'हल्का सफेद/ग्रे पर्दा, व्यवस्थित बंद कैबिनेट और सौम्य शाम की रोशनी रखें',
    fixEn: 'Use pale grey/ivory curtains, closed neat cabinets, and gentle evening lighting',
    avoidHi: 'बहुत चमकीला लाल रंग, टूटी घड़ियाँ या उलझे बिजली के तार न रखें',
    avoidEn: 'Avoid loud red tones, stopped clocks, or tangled cables here',
  },
  {
    code: 'NW',
    subZones: 'NW / WNW',
    element: 'Air',
    elementHi: 'वायु',
    nameHi: 'वायव्य कोण (उत्तर-पश्चिम)',
    nameEn: 'Northwest (Vayavya)',
    energyHi: 'सहायता, आवागमन और सहज संवाद',
    energyEn: 'supportive connections, movement, and airy balance',
    colorsHi: 'सफेद, हल्का ग्रे, क्रीम या सिल्वर टोन',
    colorsEn: 'crisp white, light grey, cream, or pale silver',
    metalHi: 'स्टील, एल्युमिनियम या चाँदी जैसी चमक',
    metalEn: 'clean steel, subtle aluminum, or silver accents',
    fixHi: 'खिड़की से हवा का प्रवाह बनाएँ, हल्के सफेद पर्दे और विंड-चाइम (हल्की धातु) लगाएँ',
    fixEn: 'Keep air flowing freely with light curtains and a soft metallic wind chime',
    avoidHi: 'अति भारी गोदाम, गहरे पीले-लाल रंग और बंद घुटन न रखें',
    avoidEn: 'Avoid heavy stagnant storage, heavy dark ochre walls, or blocked airflow',
  },
  {
    code: 'BRAHMASTHAN',
    subZones: 'Center Core',
    element: 'Space',
    elementHi: 'आकाश',
    nameHi: 'ब्रह्मस्थान (केंद्र भाग)',
    nameEn: 'Brahmasthan (Center)',
    energyHi: 'संपूर्ण घर का श्वास-केंद्र, खुलापन और समरसता',
    energyEn: 'the home’s open breathing heart and overall harmony',
    colorsHi: 'शुद्ध सफेद, आइवरी या हल्का क्रीम',
    colorsEn: 'pure white, warm ivory, or airy cream',
    metalHi: 'न्यूनतम धातु — मुख्यतः खुलापन व प्राकृतिक रोशनी',
    metalEn: 'minimal weight — prioritize open air and natural light',
    fixHi: 'बीच से भारी टेबल/कालीन हटाकर उज्ज्वल और खुला रखें',
    fixEn: 'Clear heavy center items and brighten with soft ceiling light',
    avoidHi: 'भारी पिलर, जूते, बंद कबाड़ या सीधी तेज छाया केंद्र में न रखें',
    avoidEn: 'Avoid bulky tables, shoe piles, heavy boxes, or dark clutter in the center',
  },
];

interface ZoneAspect {
  key: string;
  hi: string;
  en: string;
  focusHi: string;
  focusEn: string;
}

const ZONE_ASPECTS: ZoneAspect[] = [
  { key: 'color', hi: 'रंग संतुलन', en: 'Color Palette', focusHi: 'दीवार, कुशन या पर्दे के हल्के रंग', focusEn: 'wall paint, cushions, or curtain hues' },
  { key: 'metal', hi: 'धातु एवं फिनिश', en: 'Metal & Trim', focusHi: 'हैंडल, फ्रेम, दीया या छोटे पात्र', focusEn: 'hardware, frames, lamps, or small trays' },
  { key: 'element', hi: 'पंचतत्व सामंजस्य', en: 'Element Balance', focusHi: 'तत्व के अनुरूप सामग्री का चयन', focusEn: 'material choices aligned with the zone element' },
  { key: 'clutter', hi: 'कबाड़ मुक्त स्वच्छता', en: 'Clutter Hygiene', focusHi: 'पुराने अखबार, खाली डिब्बे व बंद कोने', focusEn: 'old papers, empty boxes, and crowded corners' },
  { key: 'lighting', hi: 'प्रकाश व्यवस्था', en: 'Lighting Quality', focusHi: 'प्राकृतिक धूप व शाम की सौम्य रोशनी', focusEn: 'daylight flow and warm-neutral evening bulbs' },
  { key: 'mirror', hi: 'दर्पण नियम', en: 'Mirror Placement', focusHi: 'परावर्तन की दिशा और शीशे की स्वच्छता', focusEn: 'reflection angle and spotless mirror height' },
  { key: 'clock', hi: 'घड़ी एवं समय', en: 'Clock Placement', focusHi: 'चलती हुई साफ घड़ी की सही ऊँचाई', focusEn: 'working clock height and clean quiet dial' },
  { key: 'water', hi: 'जल एवं नमी', en: 'Water & Dampness', focusHi: 'लीकेज, सीलन या सजावटी जल-पात्र', focusEn: 'leaks, damp walls, or small decor water bowls' },
  { key: 'storage', hi: 'भारी सामान संतुलन', en: 'Heavy Storage', focusHi: 'अलमारी, बक्से और फर्नीचर का भार', focusEn: 'wardrobes, trunks, and shelf weight distribution' },
  { key: 'airflow', hi: 'वायु एवं ताज़गी', en: 'Ventilation Flow', focusHi: 'खिड़की, क्रॉस-वेंटिलेशन और सुगंध', focusEn: 'windows, cross-breeze, and fresh gentle scent' },
];

interface RoomSpec {
  code: string;
  zone: string;
  element: string;
  nameHi: string;
  nameEn: string;
  bestDirHi: string;
  bestDirEn: string;
  fixHi: string;
  fixEn: string;
  avoidHi: string;
  avoidEn: string;
}

const ROOMS: RoomSpec[] = [
  {
    code: 'ENTRANCE',
    zone: 'N',
    element: 'Air',
    nameHi: 'मुख्य प्रवेश द्वार',
    nameEn: 'Main Entrance',
    bestDirHi: 'उत्तर, पूर्व या ईशान मुख',
    bestDirEn: 'North, East, or Northeast facing',
    fixHi: 'किराए के लिए: उज्ज्वल नाम-पट्टी, पीतल/कपड़े का तोरण, साफ पायदान और गर्म लाइट',
    fixEn: 'Rental fix: crisp nameplate, clean neutral mat, simple door toran, warm bulb',
    avoidHi: 'द्वार के ठीक सामने कूड़ेदान, उलटे जूते या चटकती पपड़ी न रहने दें',
    avoidEn: 'Never block the doorway with trash bins, scattered shoes, or peeling paint',
  },
  {
    code: 'LIVING',
    zone: 'NE',
    element: 'Air',
    nameHi: 'बैठक कक्ष (लिविंग रूम)',
    nameEn: 'Living Room',
    bestDirHi: 'उत्तर, पूर्व या उत्तर-पूर्व क्षेत्र',
    bestDirEn: 'North, East, or Northeast sector',
    fixHi: 'हल्के सोफा कवर, हवादार लेआउट और शांत प्रकृति-चित्र से खुलापन लाएँ',
    fixEn: 'Use airy slipcovers, open seating paths, and calm nature art for easy flow',
    avoidHi: 'बहुत भारी काला फर्नीचर या उदास/युद्ध वाले चित्र बीच में न टांगें',
    avoidEn: 'Avoid overly heavy dark sofas or tense, gloomy wall artwork',
  },
  {
    code: 'KITCHEN_STOVE',
    zone: 'SE',
    element: 'Fire',
    nameHi: 'रसोई एवं चूल्हा',
    nameEn: 'Kitchen & Stove',
    bestDirHi: 'आग्नेय (दक्षिण-पूर्व), पूर्व मुख खाना बनाना',
    bestDirEn: 'Southeast zone; cook facing East',
    fixHi: 'चूल्हे व सिंक के बीच साफ लकड़ी का बोर्ड या हरा पौधा रखें',
    fixEn: 'Place a wooden chopping board or tiny herb between stove and sink',
    avoidHi: 'गैस बर्नर के ठीक नीचे/ऊपर पानी की टंकी या टूटे बर्तन न रखें',
    avoidEn: 'Do not keep dripping taps beside burners or cracked utensils on shelves',
  },
  {
    code: 'KITCHEN_WATER',
    zone: 'NE',
    element: 'Water',
    nameHi: 'रसोई सिंक एवं जल क्षेत्र',
    nameEn: 'Kitchen Sink & Water',
    bestDirHi: 'दक्षिण-पूर्व रसोई के अपने उत्तर-पूर्व (ईशान) कोने में सिंक व पेयजल',
    bestDirEn: 'Sink & drinking water in the kitchen’s own NE sub-corner',
    fixHi: 'लीक नल तुरंत ठीक कराएँ, साफ सूखा काउंटर और ढके हुए मसाला-डिब्बे रखें',
    fixEn: 'Stop dripping taps promptly; keep the counter dry with sealed spice jars',
    avoidHi: 'रात भर झूठे बर्तन सिंक में और खुला कचरा डस्टबिन न छोड़ें',
    avoidEn: 'Avoid leaving unwashed dishes overnight or open waste bins in the kitchen',
  },
  {
    code: 'MASTER_BED',
    zone: 'SW',
    element: 'Earth',
    nameHi: 'मुख्य शयनकक्ष',
    nameEn: 'Master Bedroom',
    bestDirHi: 'दक्षिण-पश्चिम क्षेत्र, सिर दक्षिण की ओर',
    bestDirEn: 'Southwest zone; sleep with head to South',
    fixHi: 'हल्के बेज/मिट्टी रंग की चादर, पलंग के नीचे खाली जगह और शीशा पर्दे से ढकें',
    fixEn: 'Use calm earthy bedding, clear under-bed space, and cover opposing mirrors at night',
    avoidHi: 'सिर के ऊपर भारी बीम, चमकती टीवी स्क्रीन या अस्ताव्यस्त कपड़े न रखें',
    avoidEn: 'Avoid sleeping under clutter shelves, glowing screens, or messy piles',
  },
  {
    code: 'KIDS_BED',
    zone: 'W',
    element: 'Space',
    nameHi: 'बच्चों का कक्ष',
    nameEn: 'Kids Bedroom',
    bestDirHi: 'पश्चिम या उत्तर-पश्चिम, अध्ययन पूर्व/उत्तर मुख',
    bestDirEn: 'West or Northwest; study desk facing East/North',
    fixHi: 'पुस्तक रैक व्यवस्थित रखें, हल्की हरी/आसमानी टोन और चमकदार स्टडी लैंप जोड़ें',
    fixEn: 'Keep bookshelves neat, choose soft sage or sky tones, and use a clear desk lamp',
    avoidHi: 'पलंग के पास वीडियो-गेम तारों का गुच्छा या अंधेरा कोना न रहने दें',
    avoidEn: 'Avoid tangled gadget cords beside the pillow or overly loud wall stickers',
  },
  {
    code: 'GUEST_BED',
    zone: 'NW',
    element: 'Air',
    nameHi: 'अतिथि कक्ष',
    nameEn: 'Guest Bedroom',
    bestDirHi: 'वायव्य (उत्तर-पश्चिम) क्षेत्र',
    bestDirEn: 'Northwest sector for warm hospitality',
    fixHi: 'सफेद/क्रीम ताज़ी चादर, पर्याप्त रोशनी और हल्का खुशबूदार कमरा तैयार रखें',
    fixEn: 'Keep crisp ivory linens, soft warm bulbs, and good cross-ventilation',
    avoidHi: 'अतिथि कक्ष को पुराने टूटे फर्नीचर के स्टोर की तरह न भरें',
    avoidEn: 'Never treat the guest room as a dumping spot for unused boxes',
  },
  {
    code: 'MANDIR',
    zone: 'NE',
    element: 'Water',
    nameHi: 'पूजा कक्ष / मंदिर',
    nameEn: 'Mandir & Pooja Area',
    bestDirHi: 'ईशान (उत्तर-पूर्व) या पूर्व दिशा',
    bestDirEn: 'Northeast or East wall for serene focus',
    fixHi: 'साफ लकड़ी की चौकी, ताज़े फूल, छोटा पीतल का दीया और हल्का पीला/सफेद कपड़ा',
    fixEn: 'Keep a tidy wooden shelf, clean brass lamp, fresh cloth, and daily gentle wiping',
    avoidHi: 'खंडित मूर्तियाँ, सूखे बासी फूल, दवाइयाँ या कचरा मंदिर के पास न रखें',
    avoidEn: 'Keep wilted flowers, cluttered bills, medicines, or damaged items away',
  },
  {
    code: 'STUDY',
    zone: 'E',
    element: 'Air',
    nameHi: 'अध्ययन कक्ष एवं मेज़',
    nameEn: 'Study Room & Desk',
    bestDirHi: 'पूर्व या उत्तर मुख बैठकर पढ़ाई',
    bestDirEn: 'Sit facing East or North with solid wall behind',
    fixHi: 'मेज़ पर केवल वर्तमान किताब रखें, बायीं ओर रोशनी और छोटा हरा पौधा सजाएँ',
    fixEn: 'Keep only active books on the desk, good left-side light, and one small plant',
    avoidHi: 'पीठ के ठीक पीछे खुली खिड़की/दरवाज़ा और सिर पर भारी झुकाव न हो',
    avoidEn: 'Avoid sitting with your back directly to an open doorway or messy stacks',
  },
  {
    code: 'OFFICE_CASH',
    zone: 'SW',
    element: 'Earth',
    nameHi: 'गृह कार्यालय एवं तिजोरी',
    nameEn: 'Home Office & Cash Locker',
    bestDirHi: 'तिजोरी दक्षिण-पश्चिम में उत्तर मुख खुले',
    bestDirEn: 'Locker anchored SW, opening toward North',
    fixHi: 'साफ लेज़र, पीले/बेज फ़ोल्डर, सीधी केबल व्यवस्था और स्थिर कुर्सी उपयोग करें',
    fixEn: 'Maintain tidy ledgers, neat cable trays, solid chair backing, and bright light',
    avoidHi: 'खुले बिल, टूटे पेन, फटी रसीदें या अस्तव्यस्त डेस्क यहाँ न छोड़ें',
    avoidEn: 'Do not leave unpaid slips, broken pens, or dusty paper heaps on the desk',
  },
  {
    code: 'BATHROOM',
    zone: 'NW',
    element: 'Water',
    nameHi: 'स्नानघर एवं शौचालय',
    nameEn: 'Bathroom & Toilet',
    bestDirHi: 'वायव्य या पश्चिम दिशा',
    bestDirEn: 'Northwest or West side away from center',
    fixHi: 'दरवाज़ा हमेशा बंद रखें, समुद्री नमक की कटोरी व एग्जॉस्ट फैन चलाएँ',
    fixEn: 'Keep door shut, run exhaust fan, place dry sea-salt bowl weekly',
    avoidHi: 'गीला फर्श, बदबू, खुला टॉयलेट ढक्कन या टपकता नल न छोड़ें',
    avoidEn: 'Always close lids, stop dripping faucets, and prevent stale dampness',
  },
  {
    code: 'STAIRCASE',
    zone: 'S',
    element: 'Earth',
    nameHi: 'सीढ़ियाँ एवं मार्ग',
    nameEn: 'Staircase & Passage',
    bestDirHi: 'दक्षिण, पश्चिम या दक्षिण-पश्चिम क्षेत्र',
    bestDirEn: 'South, West, or Southwest edge of home',
    fixHi: 'तेज़ सुरक्षित रोशनी, साफ रेलिंग और हल्का गर्म रंग हर सीढ़ी को सुरक्षित बनाएगा',
    fixEn: 'Use bright step lighting, sturdy clean rails, and pale warm wall paint',
    avoidHi: 'सीढ़ियों के नीचे पूजाघर, पानी की टंकी या बिखरा कबाड़ न रखें',
    avoidEn: 'Avoid cluttered junk piles, leaking water tanks, or dark steps underneath',
  },
  {
    code: 'BALCONY',
    zone: 'N',
    element: 'Air',
    nameHi: 'बालकनी एवं छत',
    nameEn: 'Balcony & Terrace',
    bestDirHi: 'उत्तर, पूर्व या ईशान खुली बालकनी',
    bestDirEn: 'Open airy North, East, or Northeast side',
    fixHi: 'तुलसी/मनी प्लांट के स्वच्छ गमले, हल्की कुर्सियाँ और साफ पानी निकासी रखें',
    fixEn: 'Maintain trimmed green planters, light seating, and unobstructed rain drainage',
    avoidHi: 'सूखे मुरझाए पौधे, टूटी कुर्सियाँ या पुराने कबाड़ के बोरे न जमा करें',
    avoidEn: 'Clear dead plants, broken chairs, rusting buckets, or dust-covered cartons',
  },
  {
    code: 'DINING',
    zone: 'W',
    element: 'Space',
    nameHi: 'भोजन कक्ष (डाइनिंग)',
    nameEn: 'Dining Area',
    bestDirHi: 'पश्चिम या पूर्व क्षेत्र में साफ मेज़',
    bestDirEn: 'West or East sector with calm warm lighting',
    fixHi: 'मेज़ पर ताज़ा फल टोकरी, गर्म प्रकाश और आरामदायक कुर्सियों का घेरा रखें',
    fixEn: 'Place a fresh fruit bowl, warm pendant light, and clean table linens',
    avoidHi: 'भोजन के समय टीवी का शोर, दवाइयों का ढेर या गंदे बर्तन मेज़ पर न रहें',
    avoidEn: 'Keep bills, keys, and pill bottles off the dining surface during meals',
  },
  {
    code: 'WATER_TANK',
    zone: 'SW',
    element: 'Earth',
    nameHi: 'भूमिगत एवं छत टंकी',
    nameEn: 'Water Tanks & Utilities',
    bestDirHi: 'छत की टंकी SW/W; भूमिगत टंकी NE/N',
    bestDirEn: 'Overhead tank SW/W; underground water N/NE',
    fixHi: 'किराए के घर में टंकी की नियमित सफाई, ढक्कन जाँच और पाइप लीक मरम्मत कराएँ',
    fixEn: 'Focus on tight lids, seasonal cleaning, and zero leaking overflow pipes',
    avoidHi: 'खोखला ढक्कन, काई, या ब्रह्मस्थान के ठीक ऊपर भारी टंकी से बचें',
    avoidEn: 'Avoid moss buildup, loose covers, or overflowing stale puddles',
  },
  {
    code: 'STORE',
    zone: 'SW',
    element: 'Earth',
    nameHi: 'भंडार कक्ष (स्टोर रूम)',
    nameEn: 'Store Room',
    bestDirHi: 'दक्षिण-पश्चिम या पश्चिम का बंद कोना',
    bestDirEn: 'Southwest or West enclosed storage area',
    fixHi: 'लेबल लगे साफ डिब्बे, ऊँचाई पर हल्की वस्तुएँ और नियमित तिमाही छंटाई करें',
    fixEn: 'Use labeled clear bins, heavy boxes low, and purge unused items quarterly',
    avoidHi: 'बिना काम की टूटी मशीनें, फटे कपड़े या सीलन भरे डिब्बे जमा न करें',
    avoidEn: 'Discard broken electronics, damp cartons, and expired household items',
  },
];

const ROOM_ASPECTS: ZoneAspect[] = [
  { key: 'placement', hi: 'सही दिशा व स्थान', en: 'Optimal Placement', focusHi: 'कक्ष और मुख्य वस्तु की दिशा', focusEn: 'primary orientation and floor zone' },
  { key: 'furniture', hi: 'फर्नीचर संतुलन', en: 'Furniture Flow', focusHi: 'आवागमन मार्ग और भार संतुलन', focusEn: 'walking clearance and balanced mass' },
  { key: 'color', hi: 'दीवार व कपड़ों के रंग', en: 'Colors & Textiles', focusHi: 'दीवार, पर्दे और कुशन संयोजन', focusEn: 'walls, curtains, and soft upholstery' },
  { key: 'light', hi: 'रोशनी व हवा', en: 'Light & Airflow', focusHi: 'ताज़ी वायु और नेचुरल लाइट', focusEn: 'fresh air exchange and layered lighting' },
  { key: 'mirror', hi: 'दर्पण एवं शीशे', en: 'Mirror Hygiene', focusHi: 'शीशे की दिशा व स्वच्छता', focusEn: 'mirror angle, height, and clean glass' },
  { key: 'clutter', hi: 'दैनिक व्यवस्था', en: 'Clutter Reset', focusHi: 'सतह और कोनों को साफ रखना', focusEn: 'flat surfaces, corners, and under-unit space' },
  { key: 'rental_fix', hi: 'किराया-अनुकूल उपाय', en: 'Rental-Friendly Fix', focusHi: 'बिना ड्रिल या तोड़-फोड़ सुधार', focusEn: 'no-drill, zero-demolition adjustment' },
  { key: 'energy_hygiene', hi: 'ऊर्जा व स्वच्छता', en: 'Sensory Freshness', focusHi: 'सुगंध, नमी नियंत्रण व ध्वनि शांति', focusEn: 'gentle scent, dryness, and calm acoustics' },
  { key: 'safety', hi: 'सुरक्षा एवं रखरखाव', en: 'Maintenance Care', focusHi: 'तार, नल, कब्जे व टूटी वस्तुएँ', focusEn: 'wires, faucets, hinges, and cracked items' },
  { key: 'daily_habit', hi: 'दैनिक 2-मिनट नियम', en: '2-Minute Daily Habit', focusHi: 'सुबह-शाम की सरल देखभाल', focusEn: 'quick morning and evening reset habit' },
];

interface HabitFamily {
  key: string;
  zone: string;
  element: string;
  nameHi: string;
  nameEn: string;
  bestDirHi: string;
  bestDirEn: string;
  coreHi: string;
  coreEn: string;
  fixHi: string;
  fixEn: string;
  avoidHi: string;
  avoidEn: string;
}

const HABIT_FAMILIES: HabitFamily[] = [
  {
    key: 'morning_light',
    zone: 'E',
    element: 'Air',
    nameHi: 'प्रातः जागरण एवं प्रकाश नियम',
    nameEn: 'Morning Waking & Sunlight',
    bestDirHi: 'पूर्व या उत्तर की खिड़की खोलना',
    bestDirEn: 'Open East or North windows early',
    coreHi: 'सुबह उठते ही कम से कम 15 मिनट ताज़ी हवा और प्राकृतिक रोशनी आने दें',
    coreEn: 'Let fresh air and gentle daylight enter rooms for 15 minutes every morning',
    fixHi: 'किराए के अंधेरे कमरे में सुबह तेज सफेद ट्यूबलाइट व खुला पंखा चलाकर हवा बदलें',
    fixEn: 'In shaded rentals, switch on bright neutral light and air out with a brief fan run',
    avoidHi: 'दोपहर तक मोटे पर्दे बंद रखकर सीलन और भारीपन न बढ़ाएँ',
    avoidEn: 'Avoid keeping curtains tightly sealed all morning long',
  },
  {
    key: 'entrance_care',
    zone: 'N',
    element: 'Water',
    nameHi: 'प्रवेश द्वार प्रातः स्वच्छता',
    nameEn: 'Entrance Daily Care',
    bestDirHi: 'उत्तर / पूर्व मुख्य द्वार',
    bestDirEn: 'Main threshold & entry foyer',
    coreHi: 'मुख्य चौखट को साफ कपड़े से पोंछें और पायदान झाड़कर सीधा रखें',
    coreEn: 'Wipe the threshold clean each morning and straighten the welcome mat',
    fixHi: 'एक छोटा हल्का पीतल/ताँबे का सजावटी कटोरा साफ पानी से भरकर प्रवेश किनारे रखें',
    fixEn: 'Place a neat brass bowl of clean water with a floating petal beside the entry',
    avoidHi: 'प्रवेश द्वार के पास बासी कचरा या आवाज करने वाले कब्जे न छोड़ें',
    avoidEn: 'Do not leave squeaky hinges or trash bags waiting by the front door',
  },
  {
    key: 'sleep_direction',
    zone: 'SW',
    element: 'Earth',
    nameHi: 'शयन दिशा एवं बिस्तर नियम',
    nameEn: 'Sleeping Direction & Bedding',
    bestDirHi: 'सिर दक्षिण या पूर्व दिशा में',
    bestDirEn: 'Head toward South or East while resting',
    coreHi: 'सोते समय सिर दक्षिण या पूर्व रखें और तकिये के पास फोन चार्ज न करें',
    coreEn: 'Keep your head pointing South or East and charge phones away from the pillow',
    fixHi: 'यदि पलंग न मुड़ सके तो शांत बेज चादर, मंद रोशनी और साफ सिरहाना उपयोग करें',
    fixEn: 'If the bed frame is fixed, ground the room with warm beige linens and dim lighting',
    avoidHi: 'पलंग के नीचे पुराने जूते, जंक या टूटे इलेक्ट्रॉनिक्स कभी न भरें',
    avoidEn: 'Never pack old shoes, sharp tools, or clutter boxes directly beneath the bed',
  },
  {
    key: 'dining_rules',
    zone: 'W',
    element: 'Space',
    nameHi: 'भोजन एवं रसोई शिष्टाचार',
    nameEn: 'Eating Direction & Hygiene',
    bestDirHi: 'पूर्व या उत्तर मुख होकर भोजन',
    bestDirEn: 'Eat calmly facing East or North',
    coreHi: 'साफ मेज़ पर शांत मन से पूर्व या उत्तर मुख होकर भोजन ग्रहण करें',
    coreEn: 'Eat meals calmly at a clear table facing East or North without screen haste',
    fixHi: 'छोटी मेज़ पर बस साफ प्लेसमैट, पानी का गिलास और ताज़ी रोशनी का संतुलन रखें',
    fixEn: 'Set a tidy placemat, clean water glass, and warm lamp on compact tables',
    avoidHi: 'जूठे बर्तन रात भर सिंक में छोड़ना और बिस्तर पर बैठकर भोजन करना टालें',
    avoidEn: 'Avoid eating habitually on the bed or leaving dirty plates overnight',
  },
  {
    key: 'work_desk',
    zone: 'E',
    element: 'Air',
    nameHi: 'कार्य एवं अध्ययन दिशा नियम',
    nameEn: 'Work & Study Posture',
    bestDirHi: 'उत्तर या पूर्व मुख बैठना',
    bestDirEn: 'Face North or East with solid backrest',
    coreHi: 'काम करते समय मेज़ साफ रखें और पीछे ठोस दीवार का सहारा पाएँ',
    coreEn: 'Work facing North or East with a clear desktop and supportive solid wall behind',
    fixHi: 'यदि पीठ के पीछे दरवाज़ा हो तो हल्की हाई-बैक कुर्सी और छोटा पौधा बगल में रखें',
    fixEn: 'Use a higher-back chair and neat desk tray if your back faces a walkway',
    avoidHi: 'पुराने बिल, टूटे चार्जर और कॉफी कप मेज़ पर जमा न होने दें',
    avoidEn: 'Clear empty mugs, frayed cables, and loose paper stacks every evening',
  },
  {
    key: 'mirror_rules',
    zone: 'N',
    element: 'Water',
    nameHi: 'दर्पण एवं परावर्तन नियम',
    nameEn: 'Mirror Placement Habits',
    bestDirHi: 'उत्तर या पूर्व की दीवार पर स्वच्छ दर्पण',
    bestDirEn: 'Hang spotless mirrors on North or East walls',
    coreHi: 'दर्पण हमेशा साफ, दाग-रहित और सीधी ऊँचाई पर रखें ताकि पूरी छवि दिखे',
    coreEn: 'Keep mirrors spotless, uncracked, and hung straight at natural eye height',
    fixHi: 'यदि शीशा पलंग के ठीक सामने हो तो रात में हल्का सूती पर्दा उस पर डाल दें',
    fixEn: 'Cover a bed-facing mirror at night with a soft sliding curtain or scarf',
    avoidHi: 'टूटे, धुंधले या मुख्य द्वार के ठीक विपरीत लगे शीशों से बचें',
    avoidEn: 'Replace cracked glass and avoid positioning mirrors directly opposite entry doors',
  },
  {
    key: 'electronics_hygiene',
    zone: 'SE',
    element: 'Fire',
    nameHi: 'इलेक्ट्रॉनिक्स एवं तार प्रबंधन',
    nameEn: 'Electronics & Cable Hygiene',
    bestDirHi: 'उपकरण SE या सुरक्षित कोने में',
    bestDirEn: 'Cluster heat gadgets neatly in SE/West spots',
    coreHi: 'चार्जर, राउटर और तारों को केबल-बॉक्स में व्यवस्थित रखें व रात में बंद करें',
    coreEn: 'Bundle cables inside tidy clips and switch off idle standby chargers overnight',
    fixHi: 'सस्ता चिपकने वाला केबल क्लिप किराए की दीवार पर बिना निशान साफ व्यवस्था देता है',
    fixEn: 'Use removable adhesive cable clips for spotless zero-damage cord routing',
    avoidHi: 'सिरहाने के नीचे पावर-बोर्ड और पानी के पास खुले एक्सटेंशन तार न रखें',
    avoidEn: 'Keep overloaded power strips away from beds, damp sinks, and curtains',
  },
  {
    key: 'salt_camphor_diya',
    zone: 'NW',
    element: 'Air',
    nameHi: 'नमक, कपूर एवं दीप स्वच्छता',
    nameEn: 'Salt, Camphor & Diya Rituals',
    bestDirHi: 'बाथरूम के वायव्य कोने में नमक; प्रवेश/मंदिर में संध्या दीप',
    bestDirEn: 'Sea salt in NW/West bath corners; gentle diya at entry or mandir',
    coreHi: 'शाम को प्रवेश या मंदिर में शांत घी/तिल दीप जलाएँ और सप्ताह में एक दिन कपूर से हवा ताज़ा करें',
    coreEn: 'Light a calm evening diya at the entry/mandir and freshen air weekly with mild camphor',
    fixHi: 'काँच की छोटी सूखी कटोरी में समुद्री नमक वायव्य/पश्चिम स्नानघर कोने में रखकर हर हफ्ते बदलें (ईशान में नहीं)',
    fixEn: 'Set a tiny dry glass bowl of sea salt in NW/West bath corners and refresh weekly (never in NE)',
    avoidHi: 'गीले बंद कोनों में बिना निगरानी जलती लौ या तीखा रासायनिक धुआँ न रखें',
    avoidEn: 'Never leave flames unattended near curtains or overuse harsh synthetic sprays',
  },
  {
    key: 'footwear_care',
    zone: 'W',
    element: 'Earth',
    nameHi: 'जूते-चप्पल एवं रैक अनुशासन',
    nameEn: 'Footwear & Rack Rules',
    bestDirHi: 'बंद रैक पश्चिम या दक्षिण-पश्चिम किनारे',
    bestDirEn: 'Closed shoe cabinet toward West or South edge',
    coreHi: 'जूते-चप्पल हमेशा बंद रैक में सीधे और साफ करके रखें',
    coreEn: 'Store daily footwear upright and clean inside a closed, breathable rack',
    fixHi: 'पतला वर्टिकल शू कैबिनेट किराए के संकरे गलियारे में तुरंत शांति लाता है',
    fixEn: 'A slim closed vertical shoe cabinet instantly calms narrow entry hallways',
    avoidHi: 'दरवाज़े के ठीक सामने बिखरे या उलटे पड़े जूते ऊर्जा में उलझन लाते हैं',
    avoidEn: 'Avoid leaving dusty or upturned shoes blocking the main doorway path',
  },
  {
    key: 'plants_tulsi',
    zone: 'E',
    element: 'Air',
    nameHi: 'पौधे एवं तुलसी देखभाल',
    nameEn: 'Indoor Plants & Tulsi Care',
    bestDirHi: 'पूर्व, उत्तर या ईशान में हरे पौधे',
    bestDirEn: 'Healthy greenery along East, North, or balcony',
    coreHi: 'ताज़े हरे पौधे रखें, सूखी पत्तियाँ रोज़ हटाएँ और समय पर हल्का जल दें',
    coreEn: 'Keep vibrant green plants, trim dry leaves weekly, and water consistently',
    fixHi: 'कम धूप वाले घर में साफ पोथोस, स्नेक प्लांट या ताज़ी हर्ब बाउल चुनें',
    fixEn: 'In low-light flats, pick clean pothos, jade, or healthy tabletop greens',
    avoidHi: 'सूखे मुरझाए पौधे या काँटेदार कैक्टस बैठक व प्रवेश के पास न रखें',
    avoidEn: 'Remove dead stems and keep thorny cacti away from sleeping or entry zones',
  },
  {
    key: 'art_clocks',
    zone: 'N',
    element: 'Space',
    nameHi: 'चित्रकला एवं घड़ी नियम',
    nameEn: 'Wall Art & Clock Harmony',
    bestDirHi: 'चलती घड़ी उत्तर या पूर्व दीवार पर',
    bestDirEn: 'Working clocks on North or East walls',
    coreHi: 'उत्साहवर्धक, शांत प्रकृति या प्रगति दर्शाने वाले चित्र चुनें व घड़ी चलती रखें',
    coreEn: 'Choose uplifting nature or serene abstract art and keep every clock running',
    fixHi: 'बिना कील के कमांड स्ट्रिप्स से हल्के फ्रेम आसानी से सही ऊँचाई पर लगाएँ',
    fixEn: 'Hang light calming prints damage-free using removable picture strips',
    avoidHi: 'बंद घड़ी, अकेलेपन, सूखे जंगल या तूफान वाले चित्र दीवार पर न सजाएँ',
    avoidEn: 'Avoid stopped clocks, stormy ship prints, or sad desolate imagery',
  },
  {
    key: 'declutter_air',
    zone: 'BRAHMASTHAN',
    element: 'Space',
    nameHi: 'कबाड़ छंटाई एवं वायु प्रवाह',
    nameEn: 'Declutter & Airflow Reset',
    bestDirHi: 'पूरा घर — विशेषकर केंद्र और कोने',
    bestDirEn: 'Whole home, center hall, and corners',
    coreHi: 'हर रविवार 15 मिनट निकालकर टूटी, बेकार और न उपयोग होने वाली चीज़ें हटाएँ',
    coreEn: 'Spend 15 minutes every Sunday clearing broken, expired, or unused items',
    fixHi: 'एक “दान/पुनर्उपयोग” टोकरी दरवाज़े के पास रखकर सामान जमा होने से रोकें',
    fixEn: 'Keep one small donation basket in a closet so excess items leave steadily',
    avoidHi: 'टूटे काँच, फटे पुराने कपड़े या महीनों से बंद गत्ते के डिब्बे जमा न करें',
    avoidEn: 'Stop holding cracked cups, dead batteries, or damp empty cartons',
  },
  {
    key: 'evening_calm',
    zone: 'W',
    element: 'Space',
    nameHi: 'संध्या विश्राम एवं प्रकाश नियम',
    nameEn: 'Evening Wind-Down Rules',
    bestDirHi: 'हल्की गर्म रोशनी पूरे घर में',
    bestDirEn: 'Shift rooms to soft warm light at dusk',
    coreHi: 'सूर्यास्त के बाद प्रवेश व बैठक में सौम्य गर्म रोशनी रखें और घर को व्यवस्थित करें',
    coreEn: 'Turn on gentle warm lamps at dusk and do a calm 5-minute room tidy',
    fixHi: 'स्मार्ट प्लग या गर्म एलईडी लैंप से किराए के घर में संध्या शांति तुरंत मिलती है',
    fixEn: 'One warm LED floor lamp or plug-in sconce transforms evening ambience instantly',
    avoidHi: 'सोते समय प्रवेश द्वार को पूरी तरह अंधेरा या घर में तेज़ नीली लाइट न छोड़ें',
    avoidEn: 'Avoid leaving harsh blue-white overhead bulbs blazing right before sleep',
  },
];

const HABIT_CONTEXTS: Array<{ key: string; hi: string; en: string }> = [
  { key: 'weekday', hi: 'दैनिक कार्यदिवस', en: 'Weekday Routine' },
  { key: 'weekend', hi: 'सप्ताहांत रखरखाव', en: 'Weekend Reset' },
  { key: 'small_flat', hi: 'छोटा अपार्टमेंट', en: 'Compact Apartment' },
  { key: 'rental_home', hi: 'किराए का घर', en: 'Rental Home' },
  { key: 'family_home', hi: 'परिवार गृह', en: 'Family Home' },
  { key: 'wfh', hi: 'वर्क फ्रॉम होम', en: 'Home Workspace' },
  { key: 'monsoon', hi: 'नमी व वर्षा ऋतु', en: 'Humid & Rainy Days' },
  { key: 'summer', hi: 'ग्रीष्म एवं तेज़ धूप', en: 'Warm Summer Days' },
  { key: 'festive', hi: 'त्यौहार एवं अतिथि तैयारी', en: 'Festive & Hosting Prep' },
  { key: 'night_reset', hi: 'रात्रि पूर्व स्वच्छता', en: 'Before-Sleep Reset' },
];

const RULE_TYPE_LABELS: Record<VastuRuleType, { hi: string; en: string }> = {
  do: { hi: 'क्या करें', en: 'Do' },
  dont: { hi: 'क्या न करें', en: "Don't" },
  tip: { hi: 'सरल सुझाव', en: 'Practical Tip' },
  correction: { hi: 'बिना तोड़-फोड़ सुधार', en: 'Zero-Demolition Fix' },
};

const ALL_RULE_TYPES: VastuRuleType[] = ['do', 'dont', 'tip', 'correction'];

export function buildVastuCatalog(): VastuRuleEntrySeed[] {
  const entries: VastuRuleEntrySeed[] = [];

  // -------------------------------------------------------------------------
  // PILLAR 1: 16-Zone & 8-Direction Rules (9 × 10 × 4 = 360 unique entries)
  // -------------------------------------------------------------------------
  for (const z of CORE_ZONES) {
    for (const asp of ZONE_ASPECTS) {
      for (const rt of ALL_RULE_TYPES) {
        const lbl = RULE_TYPE_LABELS[rt];
        let ruleHi = '';
        let ruleEn = '';
        let whyHi = '';
        let whyEn = '';
        let corrHi = z.fixHi;
        let corrEn = z.fixEn;

        const zSubZonesHi = z.subZones === 'Center Core' ? 'केंद्र भाग' : z.subZones;
        if (rt === 'do') {
          ruleHi = `${z.nameHi} (${zSubZonesHi}) में ${asp.focusHi} हेतु ${asp.key === 'color' ? z.colorsHi : asp.key === 'metal' ? z.metalHi : 'स्वच्छ, हल्का और व्यवस्थित संतुलन'} अपनाएँ।`;
          ruleEn = `In the ${z.nameEn} (${z.subZones}), keep ${asp.focusEn} aligned with ${asp.key === 'color' ? z.colorsEn : asp.key === 'metal' ? z.metalEn : 'clean, balanced order'}.`;
          whyHi = `${z.nameHi} (${asp.hi}): ${z.elementHi} तत्व प्रधान इस क्षेत्र से ${z.energyHi} को सहज बल मिलता है।`;
          whyEn = `${z.nameEn} (${asp.en}): this ${z.element}-element zone naturally nurtures ${z.energyEn}.`;
        } else if (rt === 'dont') {
          ruleHi = `${z.nameHi} में ${asp.hi} की अनदेखी न करें — ${z.avoidHi}।`;
          ruleEn = `In the ${z.nameEn}, avoid neglecting ${asp.en.toLowerCase()} — ${z.avoidEn.toLowerCase()}.`;
          whyHi = `${z.nameHi} में असंतुलित ${asp.focusHi} इस क्षेत्र की ${z.energyHi} में भारीपन लाते हैं।`;
          whyEn = `In the ${z.nameEn}, imbalanced ${asp.focusEn} dampens this sector’s ${z.energyEn}.`;
        } else if (rt === 'tip') {
          ruleHi = `${z.nameHi} को तरोताज़ा रखने हेतु सप्ताह में एक बार ${asp.focusHi} की 5-मिनट जाँच करें।`;
          ruleEn = `Refresh the ${z.nameEn} with a quick 5-minute weekly check on ${asp.focusEn}.`;
          whyHi = `${z.nameHi} में ${asp.hi} की नियमित देखभाल से बिना खर्च ${z.elementHi} तत्व संतुलित रहता है।`;
          whyEn = `Weekly ${asp.en.toLowerCase()} upkeep in the ${z.nameEn} sustains harmonious ${z.element} energy at zero cost.`;
        } else {
          ruleHi = `यदि ${z.nameHi} में ${asp.hi} सही न हो सके, तो ${z.fixHi}।`;
          ruleEn = `If your ${z.nameEn} cannot be rebuilt for ${asp.en.toLowerCase()}, ${z.fixEn.toLowerCase()}.`;
          whyHi = `${z.nameHi} (${asp.hi}): किराए के घर में बिना तोड़-फोड़ सुधार तुरंत संतुलन देते हैं।`;
          whyEn = `For ${z.nameEn} (${asp.en}), rental-safe zero-demolition shifts restore visual and sensory balance immediately.`;
        }
        const isSouthSectorMirror = asp.key === 'mirror' && ['S', 'SE', 'SW'].includes(z.code);
        const effFixHi = isSouthSectorMirror
          ? `${z.nameHi} में बड़े दर्पण से बचें; यदि पहले से लगा हो तो रात्रि में हल्के बेज/गर्म पर्दे से ढक दें`
          : z.fixHi;
        const effFixEn = isSouthSectorMirror
          ? `Avoid large mirrors in the ${z.nameEn}; if fixed in place, cover gently with a warm beige cloth or sliding drape`
          : z.fixEn;
        corrHi = `${z.nameHi} · ${asp.hi} (${lbl.hi}): ${effFixHi}`;
        corrEn = `${z.nameEn} · ${asp.en} (${lbl.en}): ${effFixEn}`;

        entries.push({
          entry_key: `VS_ZONE_${z.code}_${asp.key.toUpperCase()}_${rt.toUpperCase()}`,
          zone: z.code,
          element: z.element,
          category: 'zone_direction',
          sub_topic: `${z.code.toLowerCase()}_${asp.key}`,
          rule_type: rt,
          title_hi: `${z.nameHi} · ${asp.hi} (${lbl.hi})`,
          title_en: `${z.nameEn} · ${asp.en} (${lbl.en})`,
          rule_hi: rt === 'correction' && isSouthSectorMirror ? `${effFixHi}।` : ruleHi,
          rule_en: rt === 'correction' && isSouthSectorMirror ? `${effFixEn}.` : ruleEn,
          why_hi: whyHi,
          why_en: whyEn,
          correction_hi: corrHi,
          correction_en: corrEn,
          best_direction_hi: z.code === 'BRAHMASTHAN' ? z.nameHi : `${z.nameHi} (${zSubZonesHi})`,
          best_direction_en: z.code === 'BRAHMASTHAN' ? z.nameEn : `${z.nameEn} (${z.subZones})`,
          avoid_note_hi: `${z.nameHi} (${asp.hi}): ${z.avoidHi}`,
          avoid_note_en: `${z.nameEn} (${asp.en}): ${z.avoidEn}`,
          tags: ['vastu', 'zone_direction', `zone_${z.code.toLowerCase()}`, z.element.toLowerCase(), asp.key, rt],
          cooldown_days: 60,
          is_verified: 1,
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // PILLAR 2: Room-by-Room Placement & Zero-Demolition Fixes (16 × 10 × 4 = 640)
  // -------------------------------------------------------------------------
  for (const room of ROOMS) {
    for (const asp of ROOM_ASPECTS) {
      for (const rt of ALL_RULE_TYPES) {
        const lbl = RULE_TYPE_LABELS[rt];
        let ruleHi = '';
        let ruleEn = '';
        let whyHi = '';
        let whyEn = '';

        if (rt === 'do') {
          const cleanVerbEn = /\bclean\b/i.test(asp.focusEn) ? 'neat and aligned' : 'clean and aligned';
          ruleHi = `${room.nameHi} में ${asp.hi}: ${asp.focusHi} को ${room.bestDirHi} के अनुरूप व्यवस्थित व स्वच्छ रखें।`;
          ruleEn = `${room.nameEn} ${asp.en.toLowerCase()}: keep ${asp.focusEn} ${cleanVerbEn} with ${room.bestDirEn.toLowerCase()}.`;
          whyHi = `${room.nameHi} में सही ${asp.focusHi} आराम, कार्यक्षमता और सकारात्मक प्रवाह बढ़ाता है।`;
          whyEn = `Thoughtful ${asp.focusEn} in the ${room.nameEn} improves comfort, calm focus, and easy daily movement.`;
        } else if (rt === 'dont') {
          ruleHi = `${room.nameHi} में ${asp.hi} से जुड़ा बड़ा दोष: ${room.avoidHi}।`;
          ruleEn = `${room.nameEn} mistake to avoid (${asp.en.toLowerCase()}): ${room.avoidEn}.`;
          whyHi = `${room.nameHi} (${asp.hi}) की छोटी लापरवाही से भारीपन, नमी या उलझन बढ़ती है।`;
          whyEn = `Recurring ${asp.en.toLowerCase()} oversights in the ${room.nameEn} create visual clutter, dampness, or restlessness.`;
        } else if (rt === 'tip') {
          ruleHi = `${room.nameHi} के लिए ${asp.hi} सुझाव: ${room.fixHi} — इसे मासिक रूप से जाँचें।`;
          ruleEn = `${room.nameEn} ${asp.en.toLowerCase()} tip: ${room.fixEn.toLowerCase()} and check monthly.`;
          whyHi = `${room.nameHi} में ${asp.hi} की संतुलित देखभाल बड़े बदलावों से अधिक प्रभावी व किफायती होती है।`;
          whyEn = `Consistent low-cost ${asp.en.toLowerCase()} upkeep in the ${room.nameEn} outperforms costly structural changes.`;
        } else {
          ruleHi = `${room.nameHi} (${asp.hi}) हेतु बिना तोड़-फोड़ उपाय: ${room.fixHi}।`;
          ruleEn = `Zero-demolition ${room.nameEn} fix (${asp.en.toLowerCase()}): ${room.fixEn}.`;
          whyHi = `${room.nameHi} में बिना दीवार तोड़े ${asp.hi}, प्रकाश और व्यवस्था से संतुलन सहजता से सुधरता है।`;
          whyEn = `Light, color, and ${asp.en.toLowerCase()} shifts gently harmonize a fixed ${room.nameEn}.`;
        }

        entries.push({
          entry_key: `VS_ROOM_${room.code}_${asp.key.toUpperCase()}_${rt.toUpperCase()}`,
          zone: room.zone,
          element: room.element,
          category: 'room_placement',
          sub_topic: `${room.code.toLowerCase()}_${asp.key}`,
          rule_type: rt,
          title_hi: `${room.nameHi} · ${asp.hi} (${lbl.hi})`,
          title_en: `${room.nameEn} · ${asp.en} (${lbl.en})`,
          rule_hi: ruleHi,
          rule_en: ruleEn,
          why_hi: whyHi,
          why_en: whyEn,
          correction_hi: `${room.nameHi} · ${asp.hi} (${lbl.hi}): ${room.fixHi}`,
          correction_en: `${room.nameEn} · ${asp.en} (${lbl.en}): ${room.fixEn}`,
          best_direction_hi: room.bestDirHi,
          best_direction_en: room.bestDirEn,
          avoid_note_hi: `${room.nameHi} (${asp.hi}): ${room.avoidHi}`,
          avoid_note_en: `${room.nameEn} (${asp.en}): ${room.avoidEn}`,
          tags: ['vastu', 'room_placement', `room_${room.code.toLowerCase()}`, `zone_${room.zone.toLowerCase()}`, room.element.toLowerCase(), asp.key, rt],
          cooldown_days: 60,
          is_verified: 1,
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // PILLAR 3: Daily Life Vastu Habits (13 × 10 × 4 = 520 unique entries)
  // -------------------------------------------------------------------------
  for (const hab of HABIT_FAMILIES) {
    for (const ctx of HABIT_CONTEXTS) {
      for (const rt of ALL_RULE_TYPES) {
        const lbl = RULE_TYPE_LABELS[rt];
        let ruleHi = '';
        let ruleEn = '';
        let whyHi = '';
        let whyEn = '';

        if (rt === 'do') {
          ruleHi = `${ctx.hi} में ${hab.coreHi}।`;
          ruleEn = `For ${ctx.en.toLowerCase()}: ${hab.coreEn}.`;
          whyHi = `${ctx.hi} में ${hab.nameHi} घर में हल्कापन, स्वच्छता और सहज सामंजस्य बनाए रखता है।`;
          whyEn = `In a ${ctx.en.toLowerCase()}, ${hab.nameEn.toLowerCase()} preserves crisp air, visual calm, and welcoming flow.`;
        } else if (rt === 'dont') {
          ruleHi = `${ctx.hi} के दौरान ध्यान रखें: ${hab.avoidHi}।`;
          ruleEn = `During ${ctx.en.toLowerCase()}: ${hab.avoidEn}.`;
          whyHi = `${ctx.hi} की छोटी चूक (${hab.nameHi}) धीरे-धीरे ताज़गी और मन की शांति घटाती है।`;
          whyEn = `Unchecked ${hab.nameEn.toLowerCase()} friction during ${ctx.en.toLowerCase()} gradually dulls freshness and ease.`;
        } else if (rt === 'tip') {
          ruleHi = `${ctx.hi} ट्रिक: केवल 2 मिनट में ${hab.nameHi} की छोटी जाँच अपनी दिनचर्या से जोड़ें।`;
          ruleEn = `${ctx.en} habit cue: attach a calm 2-minute ${hab.nameEn.toLowerCase()} check to your routine.`;
          whyHi = `${ctx.hi} हेतु ${hab.nameHi} की निरंतर छोटी आदत बिना खर्च वातावरण सँवारती है।`;
          whyEn = `Micro-habits around ${hab.nameEn.toLowerCase()} refresh ${ctx.en.toLowerCase()} living with zero cost or renovation.`;
        } else {
          ruleHi = `${ctx.hi} हेतु सरल सुधार: ${hab.fixHi}।`;
          ruleEn = `Zero-demolition ${ctx.en.toLowerCase()} fix: ${hab.fixEn}.`;
          whyHi = `${ctx.hi} में ${hab.nameHi} का व्यावहारिक संतुलन किराए के घर में भी तुरंत असर दिखाता है।`;
          whyEn = `Practical, removable ${hab.nameEn.toLowerCase()} adjustments work effortlessly in ${ctx.en.toLowerCase()} settings.`;
        }

        entries.push({
          entry_key: `VS_HABIT_${hab.key.toUpperCase()}_${ctx.key.toUpperCase()}_${rt.toUpperCase()}`,
          zone: hab.zone,
          element: hab.element,
          category: 'daily_life_habits',
          sub_topic: `${hab.key}_${ctx.key}`,
          rule_type: rt,
          title_hi: `${hab.nameHi} · ${ctx.hi} (${lbl.hi})`,
          title_en: `${hab.nameEn} · ${ctx.en} (${lbl.en})`,
          rule_hi: ruleHi,
          rule_en: ruleEn,
          why_hi: whyHi,
          why_en: whyEn,
          correction_hi: `${ctx.hi} · ${hab.nameHi} (${lbl.hi}): ${hab.fixHi}`,
          correction_en: `${ctx.en} · ${hab.nameEn} (${lbl.en}): ${hab.fixEn}`,
          best_direction_hi: hab.bestDirHi,
          best_direction_en: hab.bestDirEn,
          avoid_note_hi: `${ctx.hi} (${hab.nameHi}): ${hab.avoidHi}`,
          avoid_note_en: `${ctx.en} (${hab.nameEn}): ${hab.avoidEn}`,
          tags: ['vastu', 'daily_life_habits', hab.key, ctx.key, `zone_${hab.zone.toLowerCase()}`, hab.element.toLowerCase(), rt],
          cooldown_days: 60,
          is_verified: 1,
        });
      }
    }
  }

  return entries;
}
