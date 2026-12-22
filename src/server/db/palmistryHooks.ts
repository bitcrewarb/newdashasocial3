/**
 * Palmistry & Hand Secrets (Brand 12) — 2,000 Unique Topic-Tagged Bilingual Hooks
 * (1,000 English + 1,000 Hindi = 2,000 unique opening hooks)
 *
 * Every hook carries strict `pillar&feature` tags so videos and carousels open
 * with a hook matched directly to the highlighted palm point on screen.
 */

export interface PalmistryHook {
  language: 'en' | 'hi';
  text: string;
  tag: string;
  pillar: string;
}

const HOOK_TOPICS: Array<{
  pillar: string;
  tag: string;
  en: string;
  hi: string;
}> = [
  { pillar: 'lines', tag: 'life_line', en: 'your Life Line', hi: 'आपकी जीवन रेखा' },
  { pillar: 'lines', tag: 'head_line', en: 'your Head Line', hi: 'आपकी मस्तिष्क रेखा' },
  { pillar: 'lines', tag: 'heart_line', en: 'your Heart Line', hi: 'आपकी हृदय रेखा' },
  { pillar: 'lines', tag: 'fate_line', en: 'your Fate Line', hi: 'आपकी भाग्य रेखा' },
  { pillar: 'lines', tag: 'sun_line', en: 'your Sun Line', hi: 'आपकी सूर्य रेखा' },
  { pillar: 'lines', tag: 'mercury_line', en: 'your Mercury Line', hi: 'आपकी बुध रेखा' },
  { pillar: 'lines', tag: 'marriage_line', en: 'your Relationship Line', hi: 'आपकी विवाह रेखा' },
  { pillar: 'lines', tag: 'travel_line', en: 'your Travel Line', hi: 'आपकी यात्रा रेखा' },
  { pillar: 'lines', tag: 'intuition_line', en: 'your Intuition Line', hi: 'आपकी अंतर्ज्ञान रेखा' },
  { pillar: 'lines', tag: 'mars_line', en: 'your Mars Line', hi: 'आपकी मंगल रेखा' },
  { pillar: 'lines', tag: 'girdle_of_venus', en: 'the Girdle of Venus', hi: 'शुक्र मेखला' },
  { pillar: 'lines', tag: 'ring_of_solomon', en: 'the Ring of Solomon', hi: 'गुरु वलय' },
  { pillar: 'lines', tag: 'bracelet_lines', en: 'your Wrist Bracelets', hi: 'आपकी मणिबंध रेखाएँ' },
  { pillar: 'lines', tag: 'money_triangle', en: 'your Money Triangle', hi: 'धन त्रिकोण' },
  { pillar: 'lines', tag: 'simian_line', en: 'a Simian Line', hi: 'सीमियन रेखा' },
  { pillar: 'mounts', tag: 'jupiter', en: 'the Jupiter Mount', hi: 'गुरु पर्वत' },
  { pillar: 'mounts', tag: 'saturn', en: 'the Saturn Mount', hi: 'शनि पर्वत' },
  { pillar: 'mounts', tag: 'sun', en: 'the Sun Mount', hi: 'सूर्य पर्वत' },
  { pillar: 'mounts', tag: 'mercury', en: 'the Mercury Mount', hi: 'बुध पर्वत' },
  { pillar: 'mounts', tag: 'venus', en: 'the Venus Mount', hi: 'शुक्र पर्वत' },
  { pillar: 'mounts', tag: 'moon', en: 'the Moon Mount', hi: 'चंद्र पर्वत' },
  { pillar: 'mounts', tag: 'ketu', en: 'the Ketu Zone', hi: 'केतु पर्वत' },
  { pillar: 'mounts', tag: 'rahu', en: 'the Rahu Zone', hi: 'राहु क्षेत्र' },
  { pillar: 'mounts', tag: 'upper_mars', en: 'Upper Mars', hi: 'उच्च मंगल क्षेत्र' },
  { pillar: 'mounts', tag: 'lower_mars', en: 'Lower Mars', hi: 'निम्न मंगल क्षेत्र' },
  { pillar: 'marks', tag: 'trishul', en: 'a Trishul sign', hi: 'त्रिशूल चिह्न' },
  { pillar: 'marks', tag: 'fish', en: 'a Fish sign', hi: 'मत्स्य चिह्न' },
  { pillar: 'marks', tag: 'lotus', en: 'a Lotus sign', hi: 'कमल चिह्न' },
  { pillar: 'marks', tag: 'star', en: 'a Star sign', hi: 'तारा चिह्न' },
  { pillar: 'marks', tag: 'triangle', en: 'a Triangle sign', hi: 'त्रिकोण चिह्न' },
  { pillar: 'marks', tag: 'square', en: 'a Square sign', hi: 'वर्ग चिह्न' },
  { pillar: 'marks', tag: 'cross', en: 'a Cross sign', hi: 'क्रॉस चिह्न' },
  { pillar: 'marks', tag: 'swastika', en: 'a Swastika sign', hi: 'स्वस्तिक चिह्न' },
  { pillar: 'marks', tag: 'temple', en: 'a Temple sign', hi: 'मंदिर चिह्न' },
  { pillar: 'marks', tag: 'flag', en: 'a Flag sign', hi: 'ध्वज चिह्न' },
  { pillar: 'marks', tag: 'shankh', en: 'a Shankh sign', hi: 'शंख चिह्न' },
  { pillar: 'marks', tag: 'wheel', en: 'a Chakra sign', hi: 'चक्र चिह्न' },
  { pillar: 'marks', tag: 'yava', en: 'a Yava sign', hi: 'यव चिह्न' },
  { pillar: 'marks', tag: 'm_sign', en: 'the Letter M pattern', hi: 'हथेली का समन्वय चिह्न' },
  { pillar: 'marks', tag: 'crown', en: 'a Crown sign', hi: 'कलश चिह्न' },
  { pillar: 'digits', tag: 'thumb', en: 'your Thumb shape', hi: 'आपके अंगूठे की बनावट' },
  { pillar: 'digits', tag: 'thumb_yava', en: 'your Thumb Yava joint', hi: 'अंगूठे का यव चिह्न' },
  { pillar: 'digits', tag: 'index_finger', en: 'your Index Finger', hi: 'आपकी तर्जनी उंगली' },
  { pillar: 'digits', tag: 'middle_finger', en: 'your Middle Finger', hi: 'आपकी मध्यमा उंगली' },
  { pillar: 'digits', tag: 'ring_finger', en: 'your Ring Finger', hi: 'आपकी अनामिका उंगली' },
  { pillar: 'digits', tag: 'pinky_finger', en: 'your Little Finger', hi: 'आपकी कनिष्ठा उंगली' },
  { pillar: 'shapes_nails', tag: 'hand_shape', en: 'your Palm Shape', hi: 'आपकी हथेली का आकार' },
  { pillar: 'shapes_nails', tag: 'nails_all', en: 'your Nail Shape', hi: 'आपके नाखून की बनावट' },
  { pillar: 'shapes_nails', tag: 'back_knuckles', en: 'the back of your hand', hi: 'आपके हाथ के पोर' },
  { pillar: 'dual_combos', tag: 'dominant_compare', en: 'both palms side by side', hi: 'दोनों हाथों का मिलान' },
];

// 20 unique templates × 50 topics = 1,000 EN + 1,000 HI = 2,000 unique hooks!
const EN_FRAMES: string[] = [
  'Open your palm and look closely at {T}.',
  'Most beginners overlook this exact clue in {T}.',
  'Have you ever zoomed in on {T} under daylight?',
  'Check right here on {T} before you skip this.',
  'Here is the real Samudrika meaning behind {T}.',
  'Stop guessing—look at the exact spot for {T}.',
  'What does a clear shape in {T} actually reveal?',
  'Notice this subtle detail hiding around {T}.',
  'Before comparing both hands, examine {T} first.',
  'This quiet marker on {T} surprises almost everyone.',
  'Take five seconds to spot {T} on your right palm.',
  'Why classic palm readers always inspect {T} carefully.',
  'Look directly at the highlighted zone for {T}.',
  'One tiny shift in {T} changes how readers interpret it.',
  'Do not confuse temporary folds with true clues on {T}.',
  'Read {T} calmly—here is what tradition truly teaches.',
  'Check whether {T} looks sharper on your active hand.',
  'Spotting {T} takes ten seconds once you know where.',
  'Here is the calm, practical guide to reading {T}.',
  'Save this palm map so you always recognize {T}.',
];

const HI_FRAMES: string[] = [
  'अपनी हथेली खोलें और ध्यान से देखें {T}।',
  'अधिकांश लोग {T} का यह सूक्ष्म संकेत अनदेखा कर देते हैं।',
  'क्या आपने कभी साफ रोशनी में {T} को करीब से देखा है?',
  'आगे बढ़ने से पहले ठीक इस जगह {T} की जाँच करें।',
  'जानिए {T} के पीछे का वास्तविक सामुद्रिक शास्त्र अर्थ।',
  'अंदाज़ा लगाना छोड़ें—सही स्थान पर देखें {T}।',
  'स्पष्ट {T} असल में किस स्वभाव की ओर इशारा करती है?',
  'हथेली पर {T} के पास छिपा यह शांत संकेत देखें।',
  'दोनों हाथों की तुलना से पहले सबसे पहले {T} को परखें।',
  'अपनी दाईं हथेली पर पाँच सेकंड में पहचानें {T}।',
  'पारंपरिक हस्तरेखा अध्ययन में {T} को खास क्यों माना जाता है?',
  'सीधे इस चिह्नित हिस्से पर देखिए {T}।',
  '{T} की हल्की सी बनावट भी इसके अर्थ को गहरा करती है।',
  'अस्थायी सिकुड़न और असली {T} में अंतर पहचानना सीखें।',
  'शांत मन से समझें कि शास्त्र {T} के बारे में क्या कहते हैं।',
  'जाँचें कि क्या सक्रिय हाथ पर {T} अधिक स्पष्ट दिखती है।',
  'सही जगह जानने पर {T} पहचानना बहुत सरल हो जाता है।',
  'बिना किसी डर के समझें {T} का सही और व्यावहारिक अर्थ।',
  'इस हस्त मानचित्र को सहेज लें ताकि {T} हमेशा पहचान सकें।',
  'आज जानिए {T} से जुड़ा सबसे सटीक पारंपरिक रहस्य।',
];

export function buildPalmistryHooks(): PalmistryHook[] {
  const hooks: PalmistryHook[] = [];
  for (const topic of HOOK_TOPICS) {
    const tag = `${topic.pillar}&${topic.tag}`;
    for (let i = 0; i < EN_FRAMES.length; i++) {
      hooks.push({
        language: 'en',
        text: EN_FRAMES[i].replace('{T}', topic.en),
        tag,
        pillar: topic.pillar,
      });
      hooks.push({
        language: 'hi',
        text: HI_FRAMES[i].replace('{T}', topic.hi),
        tag,
        pillar: topic.pillar,
      });
    }
  }
  return hooks;
}
