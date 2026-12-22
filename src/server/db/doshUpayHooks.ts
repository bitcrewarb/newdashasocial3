export interface DoshUpayHookSeed {
  phrase_key: string;
  language: 'hi' | 'en';
  category: 'opening_hook';
  sentiment: 'neutral' | 'positive' | 'cautious';
  text: string;
  tags: string[];
  cooldown_days: number;
}

const HI_SUBJECTS: string[] = [
  'मंगल दोष', 'कालसर्प योग', 'पितृ दोष', 'शनि साढ़ेसाती', 'शनि ढैय्या',
  'गुरु-चांडाल योग', 'ग्रहण दोष', 'विष योग', 'अंगारक योग', 'केमद्रुम योग',
  'शकट योग', 'गंडमूल नक्षत्र', 'राहु महादशा', 'केतु अंतर्दशा', 'निर्बल सूर्य',
  'निर्बल चंद्रमा', 'कमजोर बुध', 'निर्बल बृहस्पति', 'अस्त शुक्र', 'वक्री शनि',
  'पापकर्तरी योग', 'बाधक ग्रह प्रभाव', 'दरिद्र योग परिहार', 'महादशा संधि काल', 'नवग्रह असंतुलन',
  'लुप्त अंक 1', 'लुप्त अंक 2', 'लुप्त अंक 3', 'लुप्त अंक 4', 'लुप्त अंक 5',
  'लुप्त अंक 6', 'लुप्त अंक 7', 'लुप्त अंक 8', 'लुप्त अंक 9', 'दोहरा अंक 1',
  'दोहरा अंक 4', 'दोहरा अंक 7', 'दोहरा अंक 8', 'कर्मिक संख्या 13/4', 'कर्मिक संख्या 14/5',
  'कर्मिक संख्या 16/7', 'कर्मिक संख्या 19/1', 'यौगिक संख्या 26/8', 'यौगिक संख्या 28/1', 'मास्टर संख्या 11/2',
  'मास्टर संख्या 22/4', 'मूलांक-भाग्यांक टकराव', 'नामांक असंतुलन', 'व्यक्तिगत वर्ष चक्र', 'हस्ताक्षर ऊर्जा दोष',
]; // 50 distinct Astrology + Numerology subjects (ZERO Vastu)

const HI_FRAMES: string[] = [
  'क्या आपकी कुंडली या जन्मांक में {S} है? जानिए सबसे शांत और सरल वैदिक उपाय।',
  '{S} से डरना बंद करें — समझिए इसका असली अर्थ और सटीक समाधान।',
  'बहुत कम लोग जानते हैं {S} को संतुलित करने का यह सात्त्विक नियम।',
  '{S}: मिथक बनाम शास्त्रसम्मत सच — आज की इस रील में पूरा स्पष्ट उत्तर।',
  'अगर बार-बार मेहनत के बाद भी रुकावट आए, तो {S} का यह संकेत जरूर जांचें।',
  'सिर्फ 5 मिनट की इस दैनिक साधना से {S} की तीव्रता को सौम्य बनाएँ।',
  'रत्न नहीं, सिर्फ सही नियम! जानिए {S} के लिए घर से होने वाले सरल उपाय।',
  'क्या {S} सचमुच प्रगति रोकता है? सुनिए क्लासिकल ज्योतिष का शांत दृष्टिकोण।',
  '{S} का नाम सुनकर घबराएँ नहीं — इसे अपनी शक्ति बनाने की सही विधि जानें।',
  'इस सप्ताह {S} से प्रभावित लोग यह एक सात्त्विक आदत जरूर अपनाएँ।',
  'अपनी जन्मतिथि या कुंडली मिलाएँ — {S} में सबसे पहले कौन-सा मंत्र जपें?',
  '{S} के लिए कौन-सा दिन और कौन-सा दान सबसे शुभ माना गया है?',
  'आपकी मेहनत पूरी है, बस {S} का यह एक सरल संतुलन अभी बाकी है।',
  '{S} को लेकर सबसे बड़ी गलतफहमी आज शांत और स्पष्ट शब्दों में जानें।',
  'सेव कर लें! {S} के लिए दो प्रामाणिक और बिना खर्च वाले दैनिक उपाय।',
  'क्या आप जानते हैं {S} कब अपने आप कमजोर और शांत होने लगता है?',
  '{S} में सबसे बड़ी गलती क्या होती है जिससे उपाय का फल धीमा पड़ जाता है?',
  'ध्यान, मंत्र और दान — {S} संतुलन का यह त्रिसूत्री नियम हर साधक के लिए।',
  '{S} के दौरान मन को शांत रखने के लिए आज से अपनाएँ यह वैदिक संकल्प।',
  'बिना किसी भय के समझिए {S} का सही संदेश और अगले 21 दिनों की कार्ययोजना।',
]; // 20 distinct Hindi frames -> 50 × 20 = 1,000 UNIQUE HI HOOKS

const EN_SUBJECTS: string[] = [
  'Mangal Dosha', 'Kaal Sarp Yoga', 'Pitra Dosha', 'Shani Sade Sati', 'Shani Dhaiya',
  'Guru Chandal Yoga', 'Grahan Dosha', 'Vish Yoga', 'Angarak Yoga', 'Kemdrum Yoga',
  'Shakata Yoga', 'Gandmool Nakshatra', 'Rahu Mahadasha', 'Ketu Antardasha', 'Weak Sun',
  'Weak Moon', 'Combust Mercury', 'Weak Jupiter', 'Combust Venus', 'Retrograde Saturn',
  'Papakartari Yoga', 'Badhaka House Effect', 'Wealth Delay Yoga', 'Dasha Transition Phase', 'Navagraha Imbalance',
  'Missing Number 1', 'Missing Number 2', 'Missing Number 3', 'Missing Number 4', 'Missing Number 5',
  'Missing Number 6', 'Missing Number 7', 'Missing Number 8', 'Missing Number 9', 'Repeating Number 1',
  'Repeating Number 4', 'Repeating Number 7', 'Repeating Number 8', 'Karmic Debt 13/4', 'Karmic Debt 14/5',
  'Karmic Debt 16/7', 'Karmic Debt 19/1', 'Compound Number 26/8', 'Compound Number 28/1', 'Master Number 11/2',
  'Master Number 22/4', 'Mulank-Bhagyank Friction', 'Name Number Imbalance', 'Personal Year Cycle', 'Signature Vibration',
]; // 50 distinct Astrology + Numerology subjects (ZERO Vastu)

const EN_FRAMES: string[] = [
  'Have {S} in your chart or birth date? Here is the calmest traditional remedy.',
  'Stop fearing {S} — learn what it truly teaches and how to balance it.',
  'Most people overlook this simple sattvic habit for easing {S}.',
  '{S}: Myth vs classical Vedic truth — explained clearly in under a minute.',
  'If steady effort still feels slowed down, check this quiet sign of {S}.',
  'Soften the intensity of {S} with this gentle 5-minute daily discipline.',
  'No expensive gemstones needed: try these grounded remedies for {S}.',
  'Does {S} really block progress? Hear the balanced classical perspective.',
  'Before worrying about {S}, learn how patience turns it into strength.',
  'One simple weekly seva practice to harmonize {S} starting this week.',
  'Check your chart or birth numbers — which mantra works best for {S}?',
  'The ruling weekday and charitable practice traditionally paired with {S}.',
  'Your effort is solid; this quiet balance for {S} may be the missing link.',
  'The single biggest misconception about {S} cleared up in plain English.',
  'Save this guide: two timeless, zero-cost remedies for {S}.',
  'When does {S} naturally soften? Notice these classical signs of balance.',
  'Avoid this common mistake that weakens your daily remedy for {S}.',
  'Mantra, charity, and discipline — a calm three-step reset for {S}.',
  'Feeling stretched during {S}? Anchor your mind with this sacred vow.',
  'Understand {S} without fear and start a calm 21-day balance routine today.',
]; // 20 distinct English frames -> 50 × 20 = 1,000 UNIQUE EN HOOKS

const SUBJECT_CATEGORY_TAGS: string[][] = [
  // 0..24 Astrology
  ['mangal_dosh'],
  ['kaal_sarp'],
  ['pitra_dosh'],
  ['shani_dosh'],
  ['shani_dosh'],
  ['guru_chandal'],
  ['grahan_dosh'],
  ['vish_dosh'],
  ['angarak_dosh'],
  ['kemdrum_dosh'],
  ['wealth_yoga_balance'],
  ['gandmool_shanti'],
  ['rahu_ketu_upay'],
  ['rahu_ketu_upay'],
  ['graha_shanti'],
  ['graha_shanti'],
  ['graha_shanti'],
  ['graha_shanti'],
  ['graha_shanti'],
  ['graha_shanti', 'shani_dosh'],
  ['papakartari_badhaka'],
  ['papakartari_badhaka'],
  ['wealth_yoga_balance'],
  ['graha_shanti'],
  ['graha_shanti'],
  // 25..49 Numerology
  ['missing_number', 'num_1'],
  ['missing_number', 'num_2'],
  ['missing_number', 'num_3'],
  ['missing_number', 'num_4'],
  ['missing_number', 'num_5'],
  ['missing_number', 'num_6'],
  ['missing_number', 'num_7'],
  ['missing_number', 'num_8'],
  ['missing_number', 'num_9'],
  ['repeating_number', 'num_1'],
  ['repeating_number', 'num_4'],
  ['repeating_number', 'num_7'],
  ['repeating_number', 'num_8'],
  ['karmic_compound', 'compound_13_4'],
  ['karmic_compound', 'compound_14_5'],
  ['karmic_compound', 'compound_16_7'],
  ['karmic_compound', 'compound_19_1'],
  ['karmic_compound', 'compound_26_8'],
  ['karmic_compound', 'compound_28_1'],
  ['karmic_compound', 'compound_11_2'],
  ['karmic_compound', 'compound_22_4'],
  ['mulank_bhagyank_pair'],
  ['name_signature_balance'],
  ['personal_year_balance'],
  ['name_signature_balance'],
];

export function buildDoshUpayHooks(): DoshUpayHookSeed[] {
  const hooks: DoshUpayHookSeed[] = [];

  for (let si = 0; si < HI_SUBJECTS.length; si += 1) {
    const subj = HI_SUBJECTS[si];
    const discipline = si < 25 ? 'astrology' : 'numerology';
    const catTags = SUBJECT_CATEGORY_TAGS[si] ?? [discipline];
    for (let fi = 0; fi < HI_FRAMES.length; fi += 1) {
      const idx = si * HI_FRAMES.length + fi + 1;
      hooks.push({
        phrase_key: `DU_HOOK_HI_${String(idx).padStart(4, '0')}`,
        language: 'hi',
        category: 'opening_hook',
        sentiment: fi % 3 === 0 ? 'positive' : fi % 3 === 1 ? 'neutral' : 'cautious',
        text: HI_FRAMES[fi].replace('{S}', subj),
        tags: ['dosh_upay', discipline, ...catTags, `du_subj_${si + 1}`, 'hook'],
        cooldown_days: 90,
      });
    }
  }

  for (let si = 0; si < EN_SUBJECTS.length; si += 1) {
    const subj = EN_SUBJECTS[si];
    const discipline = si < 25 ? 'astrology' : 'numerology';
    const catTags = SUBJECT_CATEGORY_TAGS[si] ?? [discipline];
    for (let fi = 0; fi < EN_FRAMES.length; fi += 1) {
      const idx = si * EN_FRAMES.length + fi + 1;
      hooks.push({
        phrase_key: `DU_HOOK_EN_${String(idx).padStart(4, '0')}`,
        language: 'en',
        category: 'opening_hook',
        sentiment: fi % 3 === 0 ? 'positive' : fi % 3 === 1 ? 'neutral' : 'cautious',
        text: EN_FRAMES[fi].replace('{S}', subj),
        tags: ['dosh_upay', discipline, ...catTags, `du_subj_${si + 1}`, 'hook'],
        cooldown_days: 90,
      });
    }
  }

  return hooks;
}
