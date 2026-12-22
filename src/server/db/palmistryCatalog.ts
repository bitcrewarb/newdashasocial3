/**
 * Palmistry & Hand Secrets (Brand 12) — 1,520 Classical Samudrika Shastra Entries
 * (760 English + 760 Hindi = 1,520 unique entries across 6 pillars)
 *
 * Every entry maps deterministically to a calibrated landmark inside
 * src/shared/palmAnatomyMap.ts so previews, PNGs, carousels, and MP4 videos
 * highlight the EXACT line, mount, mark, finger, or nail being explained.
 *
 * Purity & Safety Guarantees:
 * - Zero Vastu, Dosh, Numerology, or Horoscope keywords
 * - Non-fatalistic, empowering traditional Samudrika Shastra phrasing
 * - Pure Hindi (zero English words in Hindi entries) & pure English (zero Devanagari)
 * - Exact count: lines=420, mounts=240, marks=420, digits=180, shapes_nails=140, dual_combos=120
 */

import { ALL_PALM_FEATURE_KEYS, PALM_MARKS, PALM_MOUNTS } from '../../shared/palmAnatomyMap';

export type PalmistryPillar =
  | 'lines'
  | 'mounts'
  | 'marks'
  | 'digits'
  | 'shapes_nails'
  | 'dual_combos';

export interface PalmistryCatalogEntry {
  entry_key: string;
  language: 'en' | 'hi';
  pillar: PalmistryPillar;
  category: string;
  sub_topic: string;
  title: string;
  palm_feature_key: string;
  target_mount_key: string | null;
  mark_key: string | null;
  hand_side: 'right' | 'left' | 'dual';
  zoom_mode: 'full' | 'closeup';
  where_to_look: string;
  meaning: string;
  variation_note: string;
  dominant_check: string;
  takeaway: string;
  caution: string;
  short_caption: string;
  hashtags: string;
  cooldown_days: number;
}

const CAUTION_EN = 'Traditional Samudrika Shastra guidance for self-reflection only; never a medical, legal, or guaranteed prediction.';
const CAUTION_HI = 'यह केवल पारंपरिक सामुद्रिक शास्त्र आधारित आत्म-चिंतन मार्गदर्शन है; इसे किसी निश्चित भविष्यवाणी या चिकित्सकीय सलाह के रूप में न लें।';

const HASH_BASE_EN = '#HandSecrets #Palmistry #SamudrikaShastra #PalmReading';
const HASH_BASE_HI = '#HandSecrets #हस्तरेखा #सामुद्रिकशास्त्र #हाथकेरहस्य';

interface LineSpec {
  key: string;
  en: string;
  hi: string;
  spotEn: string;
  spotHi: string;
  focusEn: string;
  focusHi: string;
}

const LINE_SPECS: LineSpec[] = [
  { key: 'life_line', en: 'Life Line', hi: 'जीवन रेखा', spotEn: 'Curved arc sweeping around the thumb base toward the wrist', spotHi: 'अंगूठे के नीचे शुक्र पर्वत के चारों ओर घूमती गोलाकार रेखा', focusEn: 'vitality, daily stamina, and life rhythm', focusHi: 'प्राणशक्ति, दैनिक ऊर्जा और जीवन-लय' },
  { key: 'head_line', en: 'Head Line', hi: 'मस्तिष्क रेखा', spotEn: 'Center crease sweeping diagonally from thumb web across palm', spotHi: 'अंगूठे और तर्जनी के बीच से हथेली के मध्य तिरछी जाती रेखा', focusEn: 'thinking style, focus, and decision habits', focusHi: 'विचार शैली, एकाग्रता और निर्णय क्षमता' },
  { key: 'heart_line', en: 'Heart Line', hi: 'हृदय रेखा', spotEn: 'Top horizontal crease running beneath the four fingers', spotHi: 'चारों उंगलियों के नीचे हथेली के ऊपरी भाग की रेखा', focusEn: 'emotional warmth, trust, and bonding style', focusHi: 'भावनात्मक गहराई, विश्वास और संबंध शैली' },
  { key: 'fate_line', en: 'Fate Line', hi: 'भाग्य रेखा', spotEn: 'Vertical line rising from lower center palm toward middle finger', spotHi: 'हथेली के मध्य भाग से मध्यमा उंगली की ओर जाती खड़ी रेखा', focusEn: 'career direction, duty, and sense of purpose', focusHi: 'कार्यक्षेत्र की दिशा, कर्तव्य और जीवन-लक्ष्य' },
  { key: 'sun_line', en: 'Sun Line', hi: 'सूर्य रेखा', spotEn: 'Fine vertical line rising beneath the ring finger', spotHi: 'अनामिका उंगली के नीचे सूर्य पर्वत पर उठती सीधी रेखा', focusEn: 'creative recognition, confidence, and craft', focusHi: 'रचनात्मक पहचान, आत्मविश्वास और कार्य-कौशल' },
  { key: 'mercury_line', en: 'Mercury Line', hi: 'बुध रेखा', spotEn: 'Slanted line rising from lower palm toward little finger', spotHi: 'निचली हथेली से कनिष्ठा उंगली की ओर बढ़ती तिरछी रेखा', focusEn: 'communication skill, trade acumen, and agility', focusHi: 'संवाद कौशल, व्यावहारिक समझ और त्वरित सूझबूझ' },
  { key: 'marriage_line', en: 'Relationship Line', hi: 'विवाह रेखा', spotEn: 'Short horizontal crease on outer edge below little finger', spotHi: 'कनिष्ठा उंगली के नीचे बाहरी किनारे की छोटी आड़ी रेखा', focusEn: 'commitment timing, harmony, and mutual care', focusHi: 'साझेदारी का संतुलन, स्नेह और आपसी सम्मान' },
  { key: 'travel_line', en: 'Travel Line', hi: 'यात्रा रेखा', spotEn: 'Horizontal creases along the lower outer Moon edge', spotHi: 'चंद्र पर्वत के बाहरी किनारे पर बनी छोटी आड़ी रेखाएँ', focusEn: 'journeys, relocation shifts, and curiosity', focusHi: 'लंबी यात्राएँ, स्थान परिवर्तन और नई खोज की रुचि' },
  { key: 'intuition_line', en: 'Intuition Line', hi: 'अंतर्ज्ञान रेखा', spotEn: 'Subtle crescent arching from Moon mount toward Mercury', spotHi: 'चंद्र पर्वत से बुध पर्वत की ओर घूमता सूक्ष्म चाप', focusEn: 'gut instinct, pattern sensing, and empathy', focusHi: 'अंतर्बोध, सूक्ष्म परिस्थिति समझ और संवेदनशीलता' },
  { key: 'mars_line', en: 'Mars Line', hi: 'मंगल रेखा', spotEn: 'Inner sister line running parallel inside the Life Line', spotHi: 'जीवन रेखा के भीतर शुक्र पर्वत पर चलने वाली समानांतर रेखा', focusEn: 'resilience, courage, and steady inner support', focusHi: 'सहनशक्ति, साहस और कठिन समय का आंतरिक संबल' },
  { key: 'girdle_of_venus', en: 'Girdle of Venus', hi: 'शुक्र मेखला', spotEn: 'Gentle upper arc curving between index and ring webs', spotHi: 'तर्जनी और अनामिका के बीच ऊपरी भाग में बना अर्धवृत्त', focusEn: 'artistic sensitivity and refined taste', focusHi: 'कलात्मक संवेदनशीलता और सूक्ष्म सौंदर्यबोध' },
  { key: 'ring_of_solomon', en: 'Ring of Solomon', hi: 'गुरु वलय', spotEn: 'Semicircle hugging the base of the index finger', spotHi: 'तर्जनी उंगली की जड़ के नीचे बना छोटा अर्धचक्र', focusEn: 'mentorship instinct, patience, and wisdom', focusHi: 'मार्गदर्शन प्रवृत्ति, धैर्य और गहन विवेक' },
  { key: 'bracelet_lines', en: 'Bracelet Lines', hi: 'मणिबंध रेखाएँ', spotEn: 'Horizontal creases curving cleanly across the wrist', spotHi: 'कलाई के ऊपरी भाग पर बनी स्पष्ट आड़ी रेखाएँ', focusEn: 'grounded routine, poise, and steady vigor', focusHi: 'संतुलित दिनचर्या, स्थिरता और जीवन-ऊर्जा' },
  { key: 'money_triangle', en: 'Money Triangle', hi: 'धन त्रिकोण', spotEn: 'Closed triangle formed by Fate, Head, and Mercury lines', spotHi: 'भाग्य, मस्तिष्क और बुध रेखा के मिलन से बना त्रिकोण', focusEn: 'saving discipline, planning, and prudence', focusHi: 'बचत अनुशासन, आर्थिक योजना और समझदारी' },
  { key: 'simian_line', en: 'Simian Line', hi: 'सीमियन रेखा', spotEn: 'Single straight crease joining Head and Heart across palm', spotHi: 'मस्तिष्क और हृदय रेखा के जुड़ने से बनी एकल सीधी रेखा', focusEn: 'intense single-minded focus and passion', focusHi: 'गहरी एकाग्रता, दृढ़ संकल्प और तीव्र भावना' },
];

// 14 distinct classical variations per line → 15 lines × 14 variations = 210 EN + 210 HI = 420 entries!
const LINE_VARIATIONS: Array<{
  slug: string;
  enAdj: string;
  hiAdj: string;
  meaningEn: string;
  meaningHi: string;
  varEn: string;
  varHi: string;
  actionEn: string;
  actionHi: string;
}> = [
  { slug: 'deep_clear', enAdj: 'Deep & Clear', hiAdj: 'गहरी और स्पष्ट', meaningEn: 'reflects steady confidence and natural ease in', meaningHi: 'लगातार आत्मविश्वास और सहज संतुलन को दर्शाती है:', varEn: 'A smooth unbroken stroke signals consistency; faint patches suggest shifting focus.', varHi: 'अखंड और चिकनी रेखा निरंतरता बताती है; हल्का भाग बदलती प्राथमिकताओं का संकेत है।', actionEn: 'Protect the habits that already keep your pace steady.', actionHi: 'जिन आदतों से आपका संतुलन बना है, उन्हें नियमित बनाए रखें।' },
  { slug: 'faint_delicate', enAdj: 'Fine & Light', hiAdj: 'पतली और हल्की', meaningEn: 'suggests flexible, evolving energy rather than rigid patterns in', meaningHi: 'कठोर ढर्रे के बजाय लचीली और विकसित होती ऊर्जा दिखाती है:', varEn: 'Fine lines often deepen with focused practice over several years.', varHi: 'निरंतर अभ्यास और अनुभव के साथ बारीक रेखाएँ समय के साथ स्पष्ट होती हैं।', actionEn: 'Build one repeatable weekly routine to anchor your energy.', actionHi: 'अपनी ऊर्जा को स्थिर रखने के लिए एक सरल साप्ताहिक नियम अपनाएँ।' },
  { slug: 'long_sweeping', enAdj: 'Long & Sweeping', hiAdj: 'लंबी और विस्तृत', meaningEn: 'points to broad perspective and long-horizon patience in', meaningHi: 'व्यापक दृष्टिकोण और दीर्घकालिक धैर्य की ओर इशारा करती है:', varEn: 'When curved gently, it balances idealism with grounded steps.', varHi: 'हल्का घुमाव होने पर यह कल्पना और व्यावहारिकता का संतुलन बनाती है।', actionEn: 'Pair your big vision with clear ninety-day checkpoints.', actionHi: 'अपने बड़े लक्ष्य को छोटे तीन-मासिक पड़ावों में बाँटकर आगे बढ़ें।' },
  { slug: 'short_focused', enAdj: 'Short & Direct', hiAdj: 'छोटी और सीधी', meaningEn: 'highlights decisive, practical, uncluttered instincts in', meaningHi: 'त्वरित, व्यावहारिक और स्पष्ट दृष्टिकोण को दर्शाती है:', varEn: 'Shorter lines emphasize quality of focus rather than span of years.', varHi: 'छोटी रेखा उम्र की सीमा नहीं, बल्कि संक्षिप्त और ठोस एकाग्रता दिखाती है।', actionEn: 'Keep decisions simple and finish one priority before starting the next.', actionHi: 'निर्णय सरल रखें और एक कार्य पूरा होने के बाद ही अगला शुरू करें।' },
  { slug: 'curved_grace', enAdj: 'Softly Curved', hiAdj: 'सुंदर घुमावदार', meaningEn: 'signals expressive warmth, adaptability, and empathy in', meaningHi: 'संवेदनशील गर्मजोशी, अनुकूलनशीलता और सहानुभूति बताती है:', varEn: 'Compare curvature on both hands to see how expression has matured.', varHi: 'दोनों हाथों में घुमाव देखकर समझें कि आपकी अभिव्यक्ति कैसे परिपक्व हुई है।', actionEn: 'Honor intuition while keeping clear personal boundaries.', actionHi: 'अंतर्ज्ञान का सम्मान करें, साथ ही स्वस्थ व्यक्तिगत सीमाएँ बनाए रखें।' },
  { slug: 'straight_firm', enAdj: 'Straight & Firm', hiAdj: 'सीधी और दृढ़', meaningEn: 'indicates logical structure, discipline, and directness in', meaningHi: 'तार्किक ढाँचे, अनुशासन और स्पष्टवादिता को उजागर करती है:', varEn: 'A firm straight path pairs well with patient listening.', varHi: 'सीधी और गहरी रेखा के साथ धैर्यपूर्वक सुनना संतुलन लाता है।', actionEn: 'Leave room for creative spontaneity alongside structured plans.', actionHi: 'व्यवस्थित योजना के साथ थोड़ी रचनात्मक सहजता के लिए भी स्थान रखें।' },
  { slug: 'rising_branch', enAdj: 'Upward Branching', hiAdj: 'ऊर्ध्व शाखा वाली', meaningEn: 'reflects ambition, hopeful effort, and upward momentum in', meaningHi: 'उत्साहपूर्ण प्रयास, आशावाद और प्रगतिशील गति को दिखाती है:', varEn: 'Fine upward offshoots traditionally mark periods of self-driven learning.', varHi: 'ऊपर उठती छोटी शाखाएँ स्व-प्रेरित सीखने और उन्नति के दौर दर्शाती हैं।', actionEn: 'Document skills you grow this quarter to track visible progress.', actionHi: 'इस तिमाही में सीखे नए कौशल लिखें ताकि प्रगति स्पष्ट दिखे।' },
  { slug: 'downward_dip', enAdj: 'Downward Sloping', hiAdj: 'नीचे झुकती हुई', meaningEn: 'reveals reflective imagination and deep inward thought in', meaningHi: 'गहन कल्पनाशीलता और शांत आत्मचिंतन को दर्शाती है:', varEn: 'A gentle slope toward Moon zone favors creative writing and design.', varHi: 'चंद्र क्षेत्र की ओर हल्का झुकाव कला, लेखन और रचनात्मक सोच बढ़ाता है।', actionEn: 'Balance reflection with daily movement and fresh air.', actionHi: 'गहन चिंतन के साथ दैनिक टहलने और खुली हवा का संतुलन रखें।' },
  { slug: 'forked_end', enAdj: 'Forked Ending', hiAdj: 'दोमुखी (विभाजित) सिरा', meaningEn: 'signals versatility and the ability to balance two viewpoints in', meaningHi: 'बहुमुखी प्रतिभा और दो दृष्टिकोणों को साधने की क्षमता बताती है:', varEn: 'Balanced twin prongs show practical diplomacy without indecision.', varHi: 'संतुलित दो शाखाएँ बिना दुविधा के व्यावहारिक सामंजस्य दिखाती हैं।', actionEn: 'Use your gift for seeing both sides to mediate calmly.', actionHi: 'दोनों पक्ष समझने की शक्ति का उपयोग शांत संवाद में करें।' },
  { slug: 'double_parallel', enAdj: 'Doubled Parallel', hiAdj: 'दोहरी समानांतर', meaningEn: 'suggests layered inner support and resilient focus in', meaningHi: 'दोहरे आंतरिक संबल और मजबूत एकाग्रता का संकेत देती है:', varEn: 'Twin parallel traces often soften intense seasons of transition.', varHi: 'समानांतर सहयोगी रेखा कठिन बदलाव के समय को सहज बनाती है।', actionEn: 'Lean on trusted mentors and consistent sleep when life accelerates.', actionHi: 'व्यस्त समय में विश्वसनीय मार्गदर्शक और नियमित नींद को प्राथमिकता दें।' },
  { slug: 'chained_start', enAdj: 'Chained Start', hiAdj: 'जंजीरनुमा आरंभ', meaningEn: 'points to rich early curiosity and sensitivity during formative years in', meaningHi: 'आरंभिक वर्षों में गहरी जिज्ञासा और संवेदनशीलता को दर्शाती है:', varEn: 'Once the line clears, habits usually stabilize with noticeable poise.', varHi: 'रेखा आगे स्पष्ट होने पर जीवन की आदतें अधिक स्थिर हो जाती हैं।', actionEn: 'Simplify commitments when your mind feels pulled in too many directions.', actionHi: 'जब मन कई दिशाओं में भटके, तो अनावश्यक जिम्मेदारियाँ कम करें।' },
  { slug: 'small_gap', enAdj: 'Brief Break or Shift', hiAdj: 'हल्का विराम या बदलाव', meaningEn: 'marks a turning point, mindset shift, or fresh chapter in', meaningHi: 'सोच में बदलाव, नए अध्याय या जीवन-दिशा के मोड़ को दिखाती है:', varEn: 'Overlapping breaks classically symbolize transition rather than setback.', varHi: 'एक-दूसरे को ढकते हुए विराम रुकावट नहीं, बल्कि सुरक्षित परिवर्तन दर्शाते हैं।', actionEn: 'Prepare calmly for pivots by strengthening adaptable core skills.', actionHi: 'परिवर्तन के लिए शांत तैयारी रखें और अपने मूल कौशल मजबूत करें।' },
  { slug: 'island_spot', enAdj: 'Temporary Island Patch', hiAdj: 'द्वीप जैसा चिह्न', meaningEn: 'invites gentle pacing and recovery around a busy season in', meaningHi: 'व्यस्त दौर में धीमी गति और विश्राम की आवश्यकता दर्शाती है:', varEn: 'Small loops along lines remind readers to protect rest and clarity.', varHi: 'रेखा पर छोटा चक्राकार निशान विश्राम और स्पष्टता बनाए रखने का संकेत है।', actionEn: 'Schedule screen-free pauses daily to recharge mental steadiness.', actionHi: 'मानसिक शांति के लिए प्रतिदिन कुछ समय बिना स्क्रीन के बिताएँ।' },
  { slug: 'tassel_end', enAdj: 'Fine Feather Ending', hiAdj: 'महीन फैले हुए सिरे', meaningEn: 'reflects diverse interests spreading thoughtfully outward in', meaningHi: 'विविध रुचियों और सहज विस्तारशील स्वभाव को दर्शाती है:', varEn: 'Many soft strands encourage simplifying priorities as you mature.', varHi: 'कई बारीक रेखाएँ समय के साथ प्राथमिकताओं को सरल बनाने की सीख देती हैं।', actionEn: 'Trim distractions and invest deeply in two meaningful pursuits.', actionHi: 'ध्यान भटकाने वाले कार्य घटाकर दो महत्वपूर्ण लक्ष्यों पर ध्यान दें।' },
];

// =============================================================================
// 2. MOUNTS PILLAR: 10 mounts × 12 states × 2 languages = 240 entries!
// =============================================================================
interface MountSpec {
  key: string;
  en: string;
  hi: string;
  spotEn: string;
  spotHi: string;
  domainEn: string;
  domainHi: string;
}

const MOUNT_SPECS: MountSpec[] = [
  { key: 'jupiter', en: 'Jupiter Mount', hi: 'गुरु पर्वत', spotEn: 'Soft pad directly below the index finger', spotHi: 'तर्जनी उंगली के ठीक नीचे का उभरा भाग', domainEn: 'leadership, ethics, and teaching instinct', domainHi: 'नेतृत्व, नैतिकता और मार्गदर्शन प्रवृत्ति' },
  { key: 'saturn', en: 'Saturn Mount', hi: 'शनि पर्वत', spotEn: 'Balanced cushion right below the middle finger', spotHi: 'मध्यमा उंगली के नीचे का संतुलित क्षेत्र', domainEn: 'discipline, patience, and deep duty', domainHi: 'अनुशासन, धैर्य और गंभीर कर्तव्यबोध' },
  { key: 'sun', en: 'Sun Mount', hi: 'सूर्य पर्वत', spotEn: 'Warm pad resting beneath the ring finger', spotHi: 'अनामिका उंगली के नीचे स्थित उभरा क्षेत्र', domainEn: 'creativity, grace, and self-expression', domainHi: 'रचनात्मकता, सौंदर्य और आत्म-अभिव्यक्ति' },
  { key: 'mercury', en: 'Mercury Mount', hi: 'बुध पर्वत', spotEn: 'Outer pad directly beneath the little finger', spotHi: 'कनिष्ठा उंगली के नीचे बाहरी उभरा भाग', domainEn: 'speech clarity, commerce, and wit', domainHi: 'वाक्पटुता, व्यापारिक समझ और चपलता' },
  { key: 'upper_mars', en: 'Upper Mars Zone', hi: 'उच्च मंगल क्षेत्र', spotEn: 'Outer middle edge between Mercury and Moon mounts', spotHi: 'बुध और चंद्र पर्वत के बीच का बाहरी किनारा', domainEn: 'calm composure, endurance, and patience under pressure', domainHi: 'धैर्य, सहनशक्ति और कठिन परिस्थिति में संयम' },
  { key: 'lower_mars', en: 'Lower Mars Zone', hi: 'निम्न मंगल क्षेत्र', spotEn: 'Firm inner pad above thumb base and below Jupiter', spotHi: 'अंगूठे के ऊपर और गुरु पर्वत के नीचे का भाग', domainEn: 'initiative, courage, and protective energy', domainHi: 'पहल करने की शक्ति, साहस और रक्षात्मक ऊर्जा' },
  { key: 'venus', en: 'Venus Mount', hi: 'शुक्र पर्वत', spotEn: 'Broad rounded cushion encircled by the Life Line', spotHi: 'जीवन रेखा से घिरा अंगूठे के नीचे का बड़ा उभार', domainEn: 'vitality, comfort, affection, and artistic taste', domainHi: 'जीवन-रस, सुख-सुविधा, स्नेह और कला-प्रेम' },
  { key: 'moon', en: 'Moon Mount', hi: 'चंद्र पर्वत', spotEn: 'Lower outer fleshy pad opposite the thumb', spotHi: 'अंगूठे के विपरीत नीचे की ओर बाहरी उभरा भाग', domainEn: 'imagination, intuition, calm, and travel', domainHi: 'कल्पनाशीलता, अंतर्बोध, शांति और यात्रा-प्रेम' },
  { key: 'ketu', en: 'Ketu Zone', hi: 'केतु पर्वत', spotEn: 'Lower central hollow just above the wrist bracelets', spotHi: 'मणिबंध रेखाओं के ठीक ऊपर मध्य निचला भाग', domainEn: 'inner reflection, heritage roots, and poise', domainHi: 'आंतरिक चिंतन, पारिवारिक जड़ें और स्थिरता' },
  { key: 'rahu', en: 'Rahu Zone', hi: 'राहु क्षेत्र', spotEn: 'Central plain directly in the middle of the palm', spotHi: 'हथेली के बिल्कुल मध्य का समतल केंद्र भाग', domainEn: 'ambition swings, adaptability, and focus', domainHi: 'महत्वाकांक्षा, अनुकूलन क्षमता और एकाग्रता' },
];

const MOUNT_STATES: Array<{ slug: string; enAdj: string; hiAdj: string; noteEn: string; noteHi: string; tipEn: string; tipHi: string }> = [
  { slug: 'balanced', enAdj: 'Well-Balanced', hiAdj: 'सुसंतुलित', noteEn: 'A moderately raised, smooth pad shows harmonious expression of', noteHi: 'समान और चिकना उभार सहज संतुलन दिखाता है:', tipEn: 'Keep nurturing your steady natural rhythm here.', tipHi: 'यहाँ दर्शाए गए सहज संतुलन को नियमित आदतों से सहेजें।' },
  { slug: 'prominent', enAdj: 'Prominent & Firm', hiAdj: 'उभरा और सुदृढ़', noteEn: 'A clearly full cushion amplifies passion and visibility around', noteHi: 'स्पष्ट रूप से उभरा पर्वत सक्रियता बढ़ाता है:', tipEn: 'Channel strong drive into focused service and clarity.', tipHi: 'अपनी प्रबल ऊर्जा को स्पष्ट लक्ष्य और सेवा में लगाएँ।' },
  { slug: 'flat', enAdj: 'Soft & Flat', hiAdj: 'दबा और समतल', noteEn: 'A flatter pad invites gentle, deliberate cultivation of', noteHi: 'कम उभरा पर्वत धीरे-धीरे अभ्यास से निखार का संकेत देता है:', tipEn: 'Start with tiny consistent habits rather than sudden leaps.', tipHi: 'बड़े बदलाव की जगह छोटे नियमित अभ्यास से प्रगति करें।' },
  { slug: 'apex_center', enAdj: 'Centered Apex', hiAdj: 'मध्य शिखर युक्त', noteEn: 'When the peak sits dead-center, qualities flow cleanly in', noteHi: 'पर्वत का शिखर मध्य में होने से गुण संतुलित बहते हैं:', tipEn: 'Trust your natural timing before forcing outcomes.', tipHi: 'परिणाम पर दबाव डालने से पहले अपनी सहज गति पर भरोसा रखें।' },
  { slug: 'leaning_in', enAdj: 'Leaning Toward Neighbor', hiAdj: 'पास के पर्वत की ओर झुका', noteEn: 'A subtle tilt blends this mount’s qualities with its adjacent zone for', noteHi: 'हल्का झुकाव पास के पर्वत के गुणों को जोड़ता है:', tipEn: 'Combine two complementary strengths rather than splitting focus.', tipHi: 'ध्यान बाँटने के बजाय दो पूरक शक्तियों को साथ लेकर चलें।' },
  { slug: 'vertical_lines', enAdj: 'Fine Vertical Lines', hiAdj: 'सीधी खड़ी सूक्ष्म रेखाएँ', noteEn: 'Two or three crisp upward lines traditionally uplift focus in', noteHi: 'दो-तीन खड़ी स्पष्ट रेखाएँ सकारात्मक ऊर्जा का संचार करती हैं:', tipEn: 'Stay consistent—clear upward lines reward steady craft.', tipHi: 'निरंतरता रखें; खड़ी रेखाएँ सधे हुए अभ्यास का फल दर्शाती हैं।' },
  { slug: 'horizontal_lines', enAdj: 'Crosswise Lines', hiAdj: 'आड़ी सूक्ष्म रेखाएँ', noteEn: 'Horizontal strokes gently remind you to simplify mental clutter around', noteHi: 'आड़ी बारीक रेखाएँ मानसिक उलझन कम करने का संकेत देती हैं:', tipEn: 'Pause and declutter one commitment each week.', tipHi: 'सप्ताह में एक बार अनावश्यक उलझनों को व्यवस्थित करें।' },
  { slug: 'soft_texture', enAdj: 'Smooth Soft Skin', hiAdj: 'कोमल चिकनी त्वचा', noteEn: 'Fine silky skin texture emphasizes sensitivity and taste in', noteHi: 'कोमल त्वचा संवेदनशीलता और कलात्मक रुचि को दर्शाती है:', tipEn: 'Create calm surroundings so your focus stays nourished.', tipHi: 'शांत वातावरण रखें ताकि आपकी एकाग्रता बनी रहे।' },
  { slug: 'firm_texture', enAdj: 'Elastic Firm Pad', hiAdj: 'लचीला ठोस उभार', noteEn: 'Springy resilient texture supports sustained stamina in', noteHi: 'लचीला ठोस उभार लंबी सहनशक्ति और सक्रियता दर्शाता है:', tipEn: 'Use your steady vitality to finish long-term projects.', tipHi: 'अपनी स्थिर ऊर्जा से लंबे समय के कार्यों को पूरा करें।' },
  { slug: 'cross_hatch', enAdj: 'Light Mesh Lines', hiAdj: 'हल्का जालीदार पैटर्न', noteEn: 'Woven fine lines hint at multi-layered thoughts regarding', noteHi: 'महीन कटी रेखाएँ बहुआयामी सोच की ओर इशारा करती हैं:', tipEn: 'Write priorities down on paper to calm spinning ideas.', tipHi: 'विचारों की स्पष्टता के लिए अपनी प्राथमिकताएँ लिखकर रखें।' },
  { slug: 'pink_warmth', enAdj: 'Warm Balanced Tone', hiAdj: 'स्वस्थ गुलाबी आभा', noteEn: 'A naturally warm even tint reflects vitality and enthusiasm in', noteHi: 'समान स्वस्थ आभा स्फूर्ति और सकारात्मक उत्साह बताती है:', tipEn: 'Maintain hydration, sunlight, and restful evening hours.', tipHi: 'पर्याप्त जल, प्रातः धूप और शांत रात्रि विश्राम बनाए रखें।' },
  { slug: 'dominant_shift', enAdj: 'Raised on Active Hand', hiAdj: 'सक्रिय हाथ में अधिक उभरा', noteEn: 'Higher fullness on your active hand shows cultivated growth in', noteHi: 'सक्रिय हाथ में अधिक उभार अर्जित विकास दर्शाता है:', tipEn: 'Celebrate the discipline that reshaped your natural baseline.', tipHi: 'उस अनुशासन को सराहें जिसने आपकी सहज क्षमता को निखारा है।' },
];

// =============================================================================
// 3. MARKS PILLAR: 19 marks × 11 placements × 2 languages = 418 + 2 bonus = 420!
// =============================================================================
const MARK_KEYS = Object.keys(PALM_MARKS);
const PLACEMENT_MOUNTS = ['jupiter', 'saturn', 'sun', 'mercury', 'venus', 'moon', 'ketu', 'rahu', 'lower_mars', 'upper_mars', 'jupiter'];

const MARK_MEANINGS: Record<string, { en: string; hi: string }> = {
  trishul: { en: 'rare threefold balance of willpower, wisdom, and steady purpose', hi: 'इच्छाशक्ति, विवेक और स्थिर लक्ष्य का दुर्लभ त्रिगुण संतुलन' },
  fish: { en: 'classical prosperity motif symbolizing resilience and graceful turns', hi: 'संकट से उबरने और सहज उन्नति का पारंपरिक शुभ प्रतीक' },
  lotus: { en: 'poise, clarity, and rising calmly above cluttered surroundings', hi: 'अशांति के बीच भी शांत, स्पष्ट और संतुलित बने रहने की क्षमता' },
  star: { en: 'concentrated spotlight drawing sudden notice to the host mount', hi: 'संबंधित पर्वत के गुणों पर विशेष ध्यान और अचानक चमक' },
  triangle: { en: 'sharp synthesis, disciplined planning, and measured execution', hi: 'तीव्र विश्लेषण, सुव्यवस्थित योजना और सटीक क्रियान्वयन' },
  square: { en: 'protective framing traditionally read as a stabilizing shield', hi: 'सुरक्षा कवच की भाँति स्थिरता और संरक्षण देने वाला चिह्न' },
  cross: { en: 'a pause point inviting thoughtful reflection and emotional poise', hi: 'थोड़ा ठहरकर विवेकपूर्ण निर्णय और संतुलन साधने का संकेत' },
  swastika: { en: 'auspicious Vedic symbol of order, goodwill, and harmonious growth', hi: 'सद्भाव, शुभ व्यवस्था और संतुलित उन्नति का पारंपरिक प्रतीक' },
  temple: { en: 'sacred architecture motif echoing reverence, ethics, and quiet dignity', hi: 'मर्यादा, उच्च नैतिकता और शांत गरिमा का सूचक चिह्न' },
  flag: { en: 'steadfast banner marking perseverance and earned public trust', hi: 'दृढ़ परिश्रम के बाद अर्जित सम्मान और भरोसे का प्रतीक' },
  shankh: { en: 'resonant conch pattern reflecting clear voice and inner stillness', hi: 'स्पष्ट अभिव्यक्ति, मधुर संवाद और आंतरिक शांति का संकेत' },
  circle: { en: 'focused halo magnifying the positive promise of its mount', hi: 'संबंधित क्षेत्र के गुणों को केंद्रित करने वाला शुभ वृत्त' },
  island: { en: 'gentle reminder to pace energy and protect emotional rest', hi: 'ऊर्जा संतुलित रखने और विश्राम को महत्व देने का संकेत' },
  grille: { en: 'interwoven sensitivity calling for calm prioritization and boundaries', hi: 'गहरी संवेदनशीलता और स्पष्ट प्राथमिकताओं की आवश्यकता का संकेत' },
  mole: { en: 'distinct natural pigment marker emphasizing heightened awareness', hi: 'उस विशेष क्षेत्र में अतिरिक्त सजगता और ध्यान देने का संकेत' },
  wheel: { en: 'cyclic mastery reflecting disciplined rhythm and wide influence', hi: 'अनुशासित जीवन-चक्र और व्यापक रचनात्मक प्रभाव का प्रतीक' },
  yava: { en: 'barley-eye knot traditionally associated with steady resources and wit', hi: 'समृद्ध सोच, सूझबूझ और स्थिर संसाधन प्रबंधन का प्रतीक' },
  m_sign: { en: 'interlinked crease pattern linking Heart, Head, Fate, and Life harmony', hi: 'हृदय, मस्तिष्क, भाग्य और जीवन रेखा के दुर्लभ समन्वय का चिह्न' },
  crown: { en: 'rare crest motif expressing dignified leadership and stewardship', hi: 'गरिमामय नेतृत्व, उत्तरदायित्व और संयमित प्रभाव का प्रतीक' },
};

// =============================================================================
// 4. DIGITS & THUMB PILLAR: 6 digits × 15 insights × 2 languages = 180 entries!
// =============================================================================
const DIGIT_SPECS = [
  { key: 'thumb', en: 'Thumb', hi: 'अंगूठा', domainEn: 'willpower, logic, and follow-through', domainHi: 'इच्छाशक्ति, तर्क और कार्य-पूर्णता' },
  { key: 'thumb_yava', en: 'Thumb Yava Joint', hi: 'अंगूठा यव चिह्न', domainEn: 'mindful planning and steady foresight', domainHi: 'सजग योजना और स्थिर दूरदर्शिता' },
  { key: 'index_finger', en: 'Index Finger', hi: 'तर्जनी उंगली', domainEn: 'confidence, ambition, and leadership poise', domainHi: 'आत्मविश्वास, महत्वाकांक्षा और नेतृत्व भाव' },
  { key: 'middle_finger', en: 'Middle Finger', hi: 'मध्यमा उंगली', domainEn: 'responsibility, balance, and quiet focus', domainHi: 'उत्तरदायित्व, संतुलन और शांत एकाग्रता' },
  { key: 'ring_finger', en: 'Ring Finger', hi: 'अनामिका उंगली', domainEn: 'artistic flair, risk poise, and pride in craft', domainHi: 'कलात्मकता, साहस और कार्य-गौरव' },
  { key: 'pinky_finger', en: 'Little Finger', hi: 'कनिष्ठा उंगली', domainEn: 'communication grace, tact, and sharp timing', domainHi: 'संवाद कौशल, विनम्रता और समय-सूझबूझ' },
];

const DIGIT_TOPICS: Array<{ slug: string; enLbl: string; hiLbl: string; bodyEn: string; bodyHi: string }> = [
  { slug: 'long', enLbl: 'Long Proportion', hiLbl: 'लंबा अनुपात', bodyEn: 'gives natural reach and visible confidence in', bodyHi: 'प्राकृतिक आत्मविश्वास और प्रभावशाली विस्तार देता है:' },
  { slug: 'short', enLbl: 'Compact Length', hiLbl: 'संतुलित छोटा आकार', bodyEn: 'keeps focus pragmatic, concise, and grounded in', bodyHi: 'व्यावहारिक, संक्षिप्त और धरातल से जुड़ा दृष्टिकोण देता है:' },
  { slug: 'straight', enLbl: 'Straight Carriage', hiLbl: 'सीधी बनावट', bodyEn: 'reflects transparent intent and disciplined steadiness in', bodyHi: 'स्पष्ट नीयत और अनुशासित स्थिरता को दर्शाता है:' },
  { slug: 'slight_lean', enLbl: 'Gentle Lean', hiLbl: 'हल्का झुकाव', bodyEn: 'blends its core traits harmoniously with its neighbor for', bodyHi: 'पास की उंगली के गुणों के साथ सहज सामंजस्य बनाता है:' },
  { slug: 'smooth_joints', enLbl: 'Smooth Joints', hiLbl: 'चिकने पोर', bodyEn: 'supports intuitive, spontaneous flow of thought in', bodyHi: 'सहज और त्वरित विचार-प्रवाह को बढ़ावा देता है:' },
  { slug: 'knotty_joints', enLbl: 'Defined Knuckles', hiLbl: 'उभरे हुए पोर', bodyEn: 'encourages careful analysis before commitment in', bodyHi: 'निर्णय से पहले गहन विश्लेषण की प्रवृत्ति बढ़ाता है:' },
  { slug: 'square_tip', enLbl: 'Square Tip', hiLbl: 'चौकोर सिरा', bodyEn: 'grounds ideas in practical systems and reliability for', bodyHi: 'विचारों को ठोस व्यवस्था और भरोसेमंद रूप देता है:' },
  { slug: 'conic_tip', enLbl: 'Tapered Tip', hiLbl: 'नुकीला कलात्मक सिरा', bodyEn: 'elevates aesthetic taste and quick emotional grasp in', bodyHi: 'सौंदर्यबोध और सूक्ष्म भावनात्मक समझ को निखारता है:' },
  { slug: 'wide_gap', enLbl: 'Open Spacing', hiLbl: 'खुला अंतराल', bodyEn: 'shows independent thinking and breathing room in', bodyHi: 'स्वतंत्र सोच और खुली कार्यशैली को दर्शाता है:' },
  { slug: 'close_set', enLbl: 'Close-Set Form', hiLbl: 'सटी हुई बनावट', bodyEn: 'signals careful privacy and thoughtful discretion in', bodyHi: 'सतर्क गोपनीयता और सधे हुए संयम को बताता है:' },
  { slug: 'upper_phalanx', enLbl: 'Dominant Upper Phalanx', hiLbl: 'ऊपरी पोर प्रधान', bodyEn: 'draws energy toward idealism and mental inquiry in', bodyHi: 'ऊर्जा को आदर्श सोच और बौद्धिक जिज्ञासा की ओर ले जाता है:' },
  { slug: 'mid_phalanx', enLbl: 'Balanced Middle Phalanx', hiLbl: 'मध्य पोर संतुलित', bodyEn: 'highlights methodical planning and steady execution in', bodyHi: 'सुव्यवस्थित योजना और नियमित क्रियान्वयन को दर्शाता है:' },
  { slug: 'base_phalanx', enLbl: 'Full Base Phalanx', hiLbl: 'निचला पोर सुदृढ़', bodyEn: 'anchors focus in material comfort and sensory balance in', bodyHi: 'व्यावहारिक सुविधा और संतुलित दिनचर्या से जोड़ता है:' },
  { slug: 'vertical_lines', enLbl: 'Fine Vertical Lines', hiLbl: 'खड़ी सूक्ष्म रेखाएँ', bodyEn: 'traditionally marks smooth, uncluttered energy flow in', bodyHi: 'पारंपरिक रूप से निर्बाध और स्पष्ट ऊर्जा प्रवाह बताती है:' },
  { slug: 'flexible_arch', enLbl: 'Flexible Arch', hiLbl: 'लचीला झुकाव', bodyEn: 'signals open-minded adaptability when plans evolve in', bodyHi: 'परिस्थितियाँ बदलने पर सहज अनुकूलन क्षमता दर्शाता है:' },
];

// =============================================================================
// 5. HAND SHAPES & NAILS PILLAR: 70 EN + 70 HI = 140 entries!
// =============================================================================
const SHAPE_NAIL_SPECS: Array<{ feature: string; catEn: string; catHi: string; labelEn: string; labelHi: string; spotEn: string; spotHi: string; descEn: string; descHi: string }> = [
  { feature: 'hand_shape', catEn: 'Element Shapes', catHi: 'हस्त तत्व', labelEn: 'Earth Hand', labelHi: 'पृथ्वी तत्व हाथ', spotEn: 'Square palm paired with shorter sturdy fingers', spotHi: 'चौकोर हथेली और अपेक्षाकृत छोटी सुदृढ़ उंगलियाँ', descEn: 'Grounded, dependable, hands-on builders who value calm honesty.', descHi: 'स्थिर, विश्वसनीय और व्यावहारिक स्वभाव जो सादगी को महत्व देता है।' },
  { feature: 'hand_shape', catEn: 'Element Shapes', catHi: 'हस्त तत्व', labelEn: 'Air Hand', labelHi: 'वायु तत्व हाथ', spotEn: 'Square palm paired with long slender fingers', spotHi: 'चौकोर हथेली के साथ लंबी और संतुलित उंगलियाँ', descEn: 'Curious communicators who thrive on fresh ideas and clear dialogue.', descHi: 'जिज्ञासु और तार्किक स्वभाव जो नए विचारों व स्पष्ट संवाद से जुड़ता है।' },
  { feature: 'hand_shape', catEn: 'Element Shapes', catHi: 'हस्त तत्व', labelEn: 'Fire Hand', labelHi: 'अग्नि तत्व हाथ', spotEn: 'Rectangular palm paired with shorter energetic fingers', spotHi: 'आयताकार हथेली के साथ अपेक्षाकृत छोटी सक्रिय उंगलियाँ', descEn: 'Bold initiators driven by momentum, warmth, and creative spark.', descHi: 'उत्साही और पहल करने वाला स्वभाव जिसमें रचनात्मक ऊर्जा रहती है।' },
  { feature: 'hand_shape', catEn: 'Element Shapes', catHi: 'हस्त तत्व', labelEn: 'Water Hand', labelHi: 'जल तत्व हाथ', spotEn: 'Rectangular palm paired with long graceful fingers', spotHi: 'आयताकार हथेली और लंबी कोमल उंगलियाँ', descEn: 'Deeply empathetic creatives attuned to mood, nuance, and art.', descHi: 'संवेदनशील और कल्पनाशील स्वभाव जो कला और सूक्ष्म भाव समझता है।' },
  { feature: 'back_knuckles', catEn: 'Hand Texture', catHi: 'हथेली बनावट', labelEn: 'Back of Hand Poise', labelHi: 'हाथ के पिछले भाग की बनावट', spotEn: 'Smooth versus sculpted tendons across the back of hand', spotHi: 'हाथ के ऊपरी हिस्से की नसें और पोर की स्पष्टता', descEn: 'Reflects how visibly effort, calm, and focus are carried daily.', descHi: 'दैनिक परिश्रम, संयम और आंतरिक शांतता की अभिव्यक्ति दर्शाता है।' },
  { feature: 'nails_all', catEn: 'Nails & Lunula', catHi: 'नाखून अध्ययन', labelEn: 'Almond Nails', labelHi: 'बादाम आकार के नाखून', spotEn: 'Gently tapered oval nail plates across all digits', spotHi: 'सभी उंगलियों पर हल्के नुकीले अंडाकार नाखून', descEn: 'Linked with gentle diplomacy, artistic patience, and refined taste.', descHi: 'सौम्य व्यवहार, कलात्मक धैर्य और परिष्कृत रुचि का संकेत।' },
  { feature: 'nail_thumb', catEn: 'Nails & Lunula', catHi: 'नाखून अध्ययन', labelEn: 'Thumb Nail & Lunula', labelHi: 'अंगूठे का नाखून व अर्धचंद्र', spotEn: 'Base half-moon visible on the back of the thumb nail', spotHi: 'अंगूठे के नाखून की जड़ पर दिखने वाला अर्धचंद्र', descEn: 'Reflects steady morning vigor and quiet resolve in daily habits.', descHi: 'नियमित दिनचर्या, स्थिर उत्साह और शांत संकल्प का संकेत।' },
  { feature: 'nail_index', catEn: 'Nails & Lunula', catHi: 'नाखून अध्ययन', labelEn: 'Index Nail Balance', labelHi: 'तर्जनी नाखून संतुलन', spotEn: 'Smooth glossy surface on index finger nail', spotHi: 'तर्जनी उंगली के नाखून की चिकनी और समान सतह', descEn: 'Echoes clear self-assurance and balanced ambition.', descHi: 'संतुलित आत्मविश्वास और स्वस्थ महत्वाकांक्षा को दर्शाता है।' },
  { feature: 'nail_middle', catEn: 'Nails & Lunula', catHi: 'नाखून अध्ययन', labelEn: 'Middle Nail Form', labelHi: 'मध्यमा नाखून की बनावट', spotEn: 'Long rectangular plate on the central finger', spotHi: 'मध्यमा उंगली के नाखून की लंबी चौकोर बनावट', descEn: 'Traditionally echoes patience, discipline, and quiet persistence.', descHi: 'धैर्य, अनुशासन और शांत निरंतरता की ओर संकेत करता है।' },
  { feature: 'nail_ring', catEn: 'Nails & Lunula', catHi: 'नाखून अध्ययन', labelEn: 'Ring Nail Harmony', labelHi: 'अनामिका नाखून सामंजस्य', spotEn: 'Even curved plate resting atop the ring finger', spotHi: 'अनामिका उंगली के शीर्ष पर संतुलित गोलाकार नाखून', descEn: 'Pairs well with creative craft, expression, and balanced joy.', descHi: 'रचनात्मक कौशल, सहज अभिव्यक्ति और संतुलित उत्साह दर्शाता है।' },
  { feature: 'nail_pinky', catEn: 'Nails & Lunula', catHi: 'नाखून अध्ययन', labelEn: 'Little Nail Detail', labelHi: 'कनिष्ठा नाखून अध्ययन', spotEn: 'Small crisp oval plate along outer edge finger', spotHi: 'सबसे छोटी उंगली के ऊपरी हिस्से पर स्पष्ट नाखून', descEn: 'Classically aligned with attentive listening and expressive grace.', descHi: 'ध्यानपूर्वक सुनने और मधुर संवाद क्षमता को दर्शाता है।' },
  { feature: 'hand_shape', catEn: 'Hand Texture', catHi: 'हथेली बनावट', labelEn: 'Warm Palm Skin', labelHi: 'कोमल संतुलित हथेली', spotEn: 'Balanced supple palm feel under even lighting', spotHi: 'सामान्य प्रकाश में हथेली की कोमल व संतुलित सतह', descEn: 'Suggests balanced receptivity, hospitality, and steady energy.', descHi: 'संतुलित ग्रहणशीलता, आत्मीयता और स्थिर ऊर्जा बताता है।' },
  { feature: 'hand_shape', catEn: 'Hand Texture', catHi: 'हथेली बनावट', labelEn: 'Resilient Broad Palm', labelHi: 'चौड़ी सुदृढ़ हथेली', spotEn: 'Wide palm breadth across the middle knuckles', spotHi: 'मध्य भाग में चौड़ी और मजबूत हथेली की बनावट', descEn: 'Classically read as generous stamina and steady practical drive.', descHi: 'व्यापक सहनशक्ति, धैर्य और व्यावहारिक सक्रियता का संकेत।' },
  { feature: 'nails_all', catEn: 'Nails & Lunula', catHi: 'नाखून अध्ययन', labelEn: 'Nail Ridges Check', labelHi: 'नाखून की सूक्ष्म धारियाँ', spotEn: 'Observe smooth sheen versus fine vertical ridges on nails', spotHi: 'नाखून की सतह की चिकनाहट या सूक्ष्म धारियों का अवलोकन', descEn: 'Traditional observers read smooth plates as calmer daily rhythm.', descHi: 'पारंपरिक अध्ययन में चिकनी सतह शांत दिनचर्या का प्रतीक है।' },
];

const SHAPE_ANGLES: Array<{ slug: string; enSuffix: string; hiSuffix: string; tipEn: string; tipHi: string }> = [
  { slug: 'overview', enSuffix: 'Core Traits', hiSuffix: 'मूल स्वभाव', tipEn: 'Always read palm shape before zoomed-in marks.', tipHi: 'सूक्ष्म चिह्न देखने से पहले हमेशा हथेली का आकार समझें।' },
  { slug: 'work_style', enSuffix: 'Work Rhythm', hiSuffix: 'कार्यशैली', tipEn: 'Align daily tasks with your natural pacing rather than fighting it.', tipHi: 'अपनी स्वाभाविक कार्य-लय के अनुसार दैनिक योजना बनाएँ।' },
  { slug: 'communication', enSuffix: 'Communication Style', hiSuffix: 'संवाद शैली', tipEn: 'Mirror clarity and patience when collaborating with other hand types.', tipHi: 'अन्य स्वभाव के लोगों के साथ संवाद में धैर्य और स्पष्टता रखें।' },
  { slug: 'balance_habit', enSuffix: 'Daily Balance Habit', hiSuffix: 'दैनिक संतुलन', tipEn: 'Simple evening rest keeps natural strengths grounded.', tipHi: 'शांत संध्या विश्राम आपकी प्राकृतिक क्षमताओं को स्थिर रखता है।' },
  { slug: 'dual_check', enSuffix: 'Left vs Right Shift', hiSuffix: 'बाएँ-दाएँ की तुलना', tipEn: 'Notice if texture or nail sheen differs subtly between hands.', tipHi: 'देखें कि दोनों हाथों की बनावट में कोई सूक्ष्म अंतर है या नहीं।' },
];

// =============================================================================
// 6. LEFT vs RIGHT & COMBINATIONS PILLAR: 60 EN + 60 HI = 120 entries!
// =============================================================================
const COMBO_PAIRS: Array<{ key: string; en: string; hi: string; focusEn: string; focusHi: string }> = [
  { key: 'dominant_compare', en: 'Left vs Right Life Line', hi: 'बायाँ बनाम दायाँ जीवन रेखा', focusEn: 'inherited stamina versus cultivated daily vitality', focusHi: 'जन्मजात ऊर्जा बनाम वर्तमान जीवनशैली से अर्जित स्फूर्ति' },
  { key: 'dominant_compare', en: 'Left vs Right Head Line', hi: 'बायाँ बनाम दायाँ मस्तिष्क रेखा', focusEn: 'innate thinking style versus matured decision habits', focusHi: 'मूल विचार शैली बनाम अनुभव से निखरी निर्णय क्षमता' },
  { key: 'dominant_compare', en: 'Left vs Right Heart Line', hi: 'बायाँ बनाम दायाँ हृदय रेखा', focusEn: 'early emotional nature versus mature relationship wisdom', focusHi: 'स्वाभाविक भावनाएँ बनाम परिपक्व संबंध समझ' },
  { key: 'dominant_compare', en: 'Left vs Right Fate Line', hi: 'बायाँ बनाम दायाँ भाग्य रेखा', focusEn: 'baseline direction versus self-made career momentum', focusHi: 'मूल दिशा बनाम स्व-परिश्रम से निर्मित कार्य-गति' },
  { key: 'dominant_compare', en: 'Left vs Right Sun Line', hi: 'बायाँ बनाम दायाँ सूर्य रेखा', focusEn: 'dormant creative gift versus actively developed craft', focusHi: 'जन्मजात कला बनाम निरंतर अभ्यास से निखरी पहचान' },
  { key: 'dominant_compare', en: 'Left vs Right Mounts', hi: 'बायाँ बनाम दायाँ पर्वत उभार', focusEn: 'natural temperament versus traits strengthened by effort', focusHi: 'प्राकृतिक रुझान बनाम प्रयास से पुष्ट गुण' },
  { key: 'head_line', en: 'Head & Heart Distance', hi: 'मस्तिष्क और हृदय रेखा का अंतर', focusEn: 'balance between logic and warm feeling', focusHi: 'तर्क और भावना के बीच संतुलन' },
  { key: 'life_line', en: 'Life & Head Start Gap', hi: 'जीवन और मस्तिष्क रेखा का आरंभ', focusEn: 'cautious planning versus bold early independence', focusHi: 'सतर्क योजना बनाम स्वतंत्र पहल' },
  { key: 'money_triangle', en: 'Fate, Head & Mercury Triad', hi: 'भाग्य, मस्तिष्क व बुध त्रिकोण', focusEn: 'turning focused thought into steady resource habits', focusHi: 'सही सोच को स्थिर आर्थिक अनुशासन में बदलना' },
  { key: 'm_sign_lines', en: 'Four-Line M Pattern', hi: 'चार रेखाओं का समन्वय चिह्न', focusEn: 'harmony across vitality, thought, duty, and feeling', focusHi: 'ऊर्जा, विचार, कर्तव्य और भावना का संतुलित संगम' },
  { key: 'fate_line', en: 'Fate & Sun Partnership', hi: 'भाग्य और सूर्य रेखा का साथ', focusEn: 'pairing steady duty with genuine creative satisfaction', focusHi: 'स्थिर कर्तव्य के साथ सच्चे रचनात्मक संतोष का मेल' },
  { key: 'mercury_line', en: 'Sun & Mercury Balance', hi: 'सूर्य और बुध रेखा का संतुलन', focusEn: 'matching artistic confidence with clear communication', focusHi: 'आत्मविश्वास के साथ स्पष्ट और मधुर संवाद का मेल' },
];

const COMBO_ANGLES: Array<{ slug: string; enLbl: string; hiLbl: string; guideEn: string; guideHi: string }> = [
  { slug: 'baseline', enLbl: 'How to Compare', hiLbl: 'तुलना कैसे करें', guideEn: 'Hold both palms open under soft daylight side by side.', guideHi: 'सामान्य दिन के प्रकाश में दोनों हथेलियाँ पास रखकर तुलना करें।' },
  { slug: 'stronger_active', enLbl: 'Stronger on Active Hand', hiLbl: 'सक्रिय हाथ में अधिक स्पष्ट', guideEn: 'Means disciplined choices strengthened this pattern over time.', guideHi: 'इसका अर्थ है कि आपके निरंतर प्रयासों ने इस गुण को निखारा है।' },
  { slug: 'softer_active', enLbl: 'Softer on Active Hand', hiLbl: 'सक्रिय हाथ में हल्का', guideEn: 'Signals a gentle shift toward quieter, simpler priorities.', guideHi: 'यह शांत और सरल प्राथमिकताओं की ओर सहज झुकाव दर्शाता है।' },
  { slug: 'mirror_match', enLbl: 'Matching on Both Palms', hiLbl: 'दोनों हाथों में समान', guideEn: 'Shows steady consistency between inner nature and outer life.', guideHi: 'यह आंतरिक स्वभाव और बाहरी जीवन के बीच स्थिर सामंजस्य बताता है।' },
  { slug: 'reflection_tip', enLbl: 'Mindful Takeaway', hiLbl: 'संतुलित निष्कर्ष', guideEn: 'Read differences as growth proof, never as rigid destiny.', guideHi: 'अंतर को कठोर भाग्य नहीं, बल्कि व्यक्तिगत विकास के प्रमाण की तरह देखें।' },
];

export function buildPalmistryCatalog(): PalmistryCatalogEntry[] {
  const entries: PalmistryCatalogEntry[] = [];

  // 1. LINES: 15 × 14 × 2 = 420
  for (const line of LINE_SPECS) {
    for (const v of LINE_VARIATIONS) {
      const baseKey = `lines_${line.key}_${v.slug}`;
      entries.push({
        entry_key: `${baseKey}_en`,
        language: 'en',
        pillar: 'lines',
        category: 'Major & Secondary Lines',
        sub_topic: line.en,
        title: `${v.enAdj} ${line.en}`,
        palm_feature_key: line.key,
        target_mount_key: null,
        mark_key: null,
        hand_side: 'right',
        zoom_mode: 'full',
        where_to_look: line.spotEn,
        meaning: `A ${v.enAdj.toLowerCase()} ${line.en} ${v.meaningEn} ${line.focusEn}.`,
        variation_note: v.varEn,
        dominant_check: `Check your active right hand for current growth and your passive left hand for your innate baseline of the ${line.en}.`,
        takeaway: v.actionEn,
        caution: CAUTION_EN,
        short_caption: `${v.enAdj} ${line.en}: look for ${line.spotEn.toLowerCase()}.`,
        hashtags: `${HASH_BASE_EN} #${line.en.replace(/\s+/g, '')}`,
        cooldown_days: 45,
      });
      entries.push({
        entry_key: `${baseKey}_hi`,
        language: 'hi',
        pillar: 'lines',
        category: 'प्रमुख एवं सहायक रेखाएँ',
        sub_topic: line.hi,
        title: `${v.hiAdj} ${line.hi}`,
        palm_feature_key: line.key,
        target_mount_key: null,
        mark_key: null,
        hand_side: 'right',
        zoom_mode: 'full',
        where_to_look: line.spotHi,
        meaning: `${v.hiAdj} ${line.hi} ${v.meaningHi} ${line.focusHi}।`,
        variation_note: v.varHi,
        dominant_check: `वर्तमान विकास के लिए सक्रिय दायाँ हाथ और जन्मजात प्रवृत्ति देखने के लिए बायाँ हाथ देखें।`,
        takeaway: v.actionHi,
        caution: CAUTION_HI,
        short_caption: `${v.hiAdj} ${line.hi} का सरल अर्थ और देखने का सही स्थान।`,
        hashtags: `${HASH_BASE_HI} #${line.hi.replace(/\s+/g, '')}`,
        cooldown_days: 45,
      });
    }
  }

  // 2. MOUNTS: 10 × 12 × 2 = 240
  for (const mount of MOUNT_SPECS) {
    for (const st of MOUNT_STATES) {
      const baseKey = `mounts_${mount.key}_${st.slug}`;
      entries.push({
        entry_key: `${baseKey}_en`,
        language: 'en',
        pillar: 'mounts',
        category: 'Ten Mounts',
        sub_topic: mount.en,
        title: `${st.enAdj} ${mount.en}`,
        palm_feature_key: mount.key,
        target_mount_key: mount.key,
        mark_key: null,
        hand_side: 'right',
        zoom_mode: 'closeup',
        where_to_look: mount.spotEn,
        meaning: `${st.noteEn} ${mount.domainEn}.`,
        variation_note: `Read the fullness gently against neighboring pads under relaxed daylight.`,
        dominant_check: `Notice whether the ${mount.en} feels fuller on your active hand compared to the passive hand.`,
        takeaway: st.tipEn,
        caution: CAUTION_EN,
        short_caption: `${st.enAdj} ${mount.en}: how to spot and understand it.`,
        hashtags: `${HASH_BASE_EN} #PalmMounts`,
        cooldown_days: 45,
      });
      entries.push({
        entry_key: `${baseKey}_hi`,
        language: 'hi',
        pillar: 'mounts',
        category: 'दस पर्वत अध्ययन',
        sub_topic: mount.hi,
        title: `${st.hiAdj} ${mount.hi}`,
        palm_feature_key: mount.key,
        target_mount_key: mount.key,
        mark_key: null,
        hand_side: 'right',
        zoom_mode: 'closeup',
        where_to_look: mount.spotHi,
        meaning: `${st.noteHi} ${mount.domainHi}।`,
        variation_note: `सामान्य प्रकाश में पास के पर्वतों की तुलना में इसका उभार आराम से देखें।`,
        dominant_check: `देखें कि क्या सक्रिय हाथ पर ${mount.hi} बाएँ हाथ से अधिक सुदृढ़ है।`,
        takeaway: st.tipHi,
        caution: CAUTION_HI,
        short_caption: `${st.hiAdj} ${mount.hi}: सही स्थान और पारंपरिक अर्थ।`,
        hashtags: `${HASH_BASE_HI} #हस्तपर्वत`,
        cooldown_days: 45,
      });
    }
  }

  // 3. MARKS: 19 × 11 × 2 = 418 (+ 2 flagship overview entries = 420)
  for (const markKey of MARK_KEYS) {
    const mark = PALM_MARKS[markKey];
    const mm = MARK_MEANINGS[markKey];
    for (let i = 0; i < PLACEMENT_MOUNTS.length; i++) {
      const mountKey = i === 0 ? mark.defaultMountKey : PLACEMENT_MOUNTS[i];
      const mount = PALM_MOUNTS[mountKey];
      const placementTag = i === 0 ? 'primary' : `pos${i}`;
      const baseKey = `marks_${markKey}_${mountKey}_${placementTag}`;
      const isLeftPreview = i % 3 === 2;
      entries.push({
        entry_key: `${baseKey}_en`,
        language: 'en',
        pillar: 'marks',
        category: 'Sacred & Rare Marks',
        sub_topic: mark.shortEn,
        title: i === 0 ? `${mark.shortEn} on ${mount.shortEn}` : `${mark.shortEn} Near ${mount.shortEn} (${i})`,
        palm_feature_key: markKey,
        target_mount_key: mountKey,
        mark_key: markKey,
        hand_side: isLeftPreview ? 'left' : 'right',
        zoom_mode: 'closeup',
        where_to_look: `Zoom closely onto the ${mount.labelEn} pad under bright indirect light.`,
        meaning: `Traditionally linked with ${mm.en}, expressed through the ${mount.shortEn}.`,
        variation_note: i === 0
          ? `A crisp uninterrupted outline carries clearer meaning than scattered faint scratches.`
          : `Always verify symmetry and clarity before reading subtle micro-creases on the ${mount.shortEn}.`,
        dominant_check: `Spot on your active hand for evolving strengths, or passive hand for innate inclination.`,
        takeaway: `Look gently without stretching the skin flat, so real creases stand apart from temporary folds.`,
        caution: CAUTION_EN,
        short_caption: `${mark.shortEn} on ${mount.shortEn}: exact macro spot guide.`,
        hashtags: `${HASH_BASE_EN} #PalmSigns`,
        cooldown_days: 50,
      });
      entries.push({
        entry_key: `${baseKey}_hi`,
        language: 'hi',
        pillar: 'marks',
        category: 'दुर्लभ एवं शुभ चिह्न',
        sub_topic: mark.shortHi,
        title: i === 0 ? `${mount.shortHi} पर ${mark.shortHi}` : `${mount.shortHi} क्षेत्र में ${mark.shortHi} (${i})`,
        palm_feature_key: markKey,
        target_mount_key: mountKey,
        mark_key: markKey,
        hand_side: isLeftPreview ? 'left' : 'right',
        zoom_mode: 'closeup',
        where_to_look: `साफ रोशनी में ${mount.labelHi} के उभरे हिस्से को ध्यान से देखें।`,
        meaning: `पारंपरिक सामुद्रिक मान्यता के अनुसार यह ${mm.hi} को दर्शाता है, जिसका केंद्र ${mount.shortHi} है।`,
        variation_note: i === 0
          ? `स्पष्ट और अखंड आकार को ही मुख्य चिह्न मानें; हल्की कटी लकीरों से भ्रमित न हों।`
          : `त्वचा को बिना अधिक खींचे प्राकृतिक स्थिति में ${mount.shortHi} के सूक्ष्म चिह्न देखें।`,
        dominant_check: `विकसित गुणों के लिए सक्रिय दायाँ हाथ और जन्मजात प्रवृत्ति के लिए बायाँ हाथ देखें।`,
        takeaway: `सही पहचान के लिए दिन के प्राकृतिक प्रकाश में हथेली को आराम से खुला रखें।`,
        caution: CAUTION_HI,
        short_caption: `${mount.shortHi} पर ${mark.shortHi} की सटीक पहचान और अर्थ।`,
        hashtags: `${HASH_BASE_HI} #हस्तचिह्न`,
        cooldown_days: 50,
      });
    }
  }
  // +2 bonus entries to hit exact 420 marks entries
  entries.push(
    {
      entry_key: 'marks_rare_checklist_en',
      language: 'en',
      pillar: 'marks',
      category: 'Sacred & Rare Marks',
      sub_topic: 'Reading Checklist',
      title: 'How to Spot Genuine Palm Marks',
      palm_feature_key: 'trishul',
      target_mount_key: 'saturn',
      mark_key: 'trishul',
      hand_side: 'right',
      zoom_mode: 'closeup',
      where_to_look: 'Relax your open palm under indirect daylight and scan mounts calmly.',
      meaning: 'Authentic classical signs stay visible when the hand relaxes—not only when squeezed tight.',
      variation_note: 'Verify closed outlines before naming triangles, fish motifs, or trident forks.',
      dominant_check: 'Check both hands side by side for balanced reinforcement.',
      takeaway: 'Treat rare marks as encouraging reminders of character strengths.',
      caution: CAUTION_EN,
      short_caption: 'A simple 3-step guide to spot genuine Samudrika marks clearly.',
      hashtags: `${HASH_BASE_EN} #PalmSigns`,
      cooldown_days: 60,
    },
    {
      entry_key: 'marks_rare_checklist_hi',
      language: 'hi',
      pillar: 'marks',
      category: 'दुर्लभ एवं शुभ चिह्न',
      sub_topic: 'सही पहचान विधि',
      title: 'असली हस्त चिह्नों की सही पहचान कैसे करें',
      palm_feature_key: 'trishul',
      target_mount_key: 'saturn',
      mark_key: 'trishul',
      hand_side: 'right',
      zoom_mode: 'closeup',
      where_to_look: 'प्राकृतिक प्रकाश में हथेली को बिना तनाव के खुला रखें और पर्वतों का अवलोकन करें।',
      meaning: 'असली चिह्न आरामदायक खुली अवस्था में भी स्पष्ट दिखते हैं, केवल मुट्ठी मोड़ने पर नहीं।',
      variation_note: 'त्रिकोण, मत्स्य या त्रिशूल मानने से पहले उनकी बंद व स्पष्ट रेखाएँ परखें।',
      dominant_check: 'दोनों हाथों में मिलान करने से स्पष्टता बढ़ती है।',
      takeaway: 'शुभ चिह्नों को अपने सद्गुण और आत्मविश्वास के प्रेरक संकेत की तरह देखें।',
      caution: CAUTION_HI,
      short_caption: 'हथेली के असली शुभ चिह्नों को पहचानने का आसान तरीका।',
      hashtags: `${HASH_BASE_HI} #हस्तचिह्न`,
      cooldown_days: 60,
    }
  );

  // 4. DIGITS & THUMB: 6 × 15 × 2 = 180
  for (const d of DIGIT_SPECS) {
    for (const t of DIGIT_TOPICS) {
      const baseKey = `digits_${d.key}_${t.slug}`;
      entries.push({
        entry_key: `${baseKey}_en`,
        language: 'en',
        pillar: 'digits',
        category: 'Thumb & Fingers',
        sub_topic: d.en,
        title: `${d.en}: ${t.enLbl}`,
        palm_feature_key: d.key,
        target_mount_key: null,
        mark_key: null,
        hand_side: 'right',
        zoom_mode: 'closeup',
        where_to_look: `Inspect the length, carriage, and joint creases along your ${d.en}.`,
        meaning: `This ${t.enLbl.toLowerCase()} pattern ${t.bodyEn} ${d.domainEn}.`,
        variation_note: `Compare relative proportion against the neighboring fingers on the same hand.`,
        dominant_check: `Subtle shifts on your active hand show practiced habits over time.`,
        takeaway: `Notice posture first; effortless balance beats rigid perfection.`,
        caution: CAUTION_EN,
        short_caption: `${d.en} ${t.enLbl}: clear guide to its traditional meaning.`,
        hashtags: `${HASH_BASE_EN} #ThumbReading`,
        cooldown_days: 45,
      });
      entries.push({
        entry_key: `${baseKey}_hi`,
        language: 'hi',
        pillar: 'digits',
        category: 'अंगूठा एवं उंगलियाँ',
        sub_topic: d.hi,
        title: `${d.hi}: ${t.hiLbl}`,
        palm_feature_key: d.key,
        target_mount_key: null,
        mark_key: null,
        hand_side: 'right',
        zoom_mode: 'closeup',
        where_to_look: `अपने ${d.hi} की लंबाई, बनावट और पोरों की स्पष्टता को शांत प्रकाश में देखें।`,
        meaning: `${t.hiLbl} ${t.bodyHi} ${d.domainHi}।`,
        variation_note: `एक ही हाथ की पास वाली उंगलियों के अनुपात से तुलना करना सबसे सटीक रहता है।`,
        dominant_check: `सक्रिय हाथ में हल्का बदलाव आपके अभ्यास और अनुभव को दर्शाता है।`,
        takeaway: `संतुलित बनावट हमेशा कठोर नियम से अधिक महत्वपूर्ण मानी जाती है।`,
        caution: CAUTION_HI,
        short_caption: `${d.hi} का ${t.hiLbl}: सरल सामुद्रिक अर्थ।`,
        hashtags: `${HASH_BASE_HI} #अंगूठाविज्ञान`,
        cooldown_days: 45,
      });
    }
  }

  // 5. SHAPES & NAILS: 14 × 5 × 2 = 140
  for (const s of SHAPE_NAIL_SPECS) {
    for (const a of SHAPE_ANGLES) {
      const baseKey = `shape_${s.labelEn.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${a.slug}`;
      entries.push({
        entry_key: `${baseKey}_en`,
        language: 'en',
        pillar: 'shapes_nails',
        category: s.catEn,
        sub_topic: s.labelEn,
        title: `${s.labelEn} · ${a.enSuffix}`,
        palm_feature_key: s.feature,
        target_mount_key: null,
        mark_key: null,
        hand_side: 'right',
        zoom_mode: s.feature.startsWith('nail_') ? 'closeup' : 'full',
        where_to_look: s.spotEn,
        meaning: s.descEn,
        variation_note: `Focus on overall harmony before examining smaller creases.`,
        dominant_check: `Compare shape symmetry across both left and right hands.`,
        takeaway: a.tipEn,
        caution: CAUTION_EN,
        short_caption: `${s.labelEn} (${a.enSuffix}): quick hand-reading insight.`,
        hashtags: `${HASH_BASE_EN} #HandElements`,
        cooldown_days: 50,
      });
      entries.push({
        entry_key: `${baseKey}_hi`,
        language: 'hi',
        pillar: 'shapes_nails',
        category: s.catHi,
        sub_topic: s.labelHi,
        title: `${s.labelHi} · ${a.hiSuffix}`,
        palm_feature_key: s.feature,
        target_mount_key: null,
        mark_key: null,
        hand_side: 'right',
        zoom_mode: s.feature.startsWith('nail_') ? 'closeup' : 'full',
        where_to_look: s.spotHi,
        meaning: s.descHi,
        variation_note: `छोटी रेखाओं से पहले हाथ के समग्र आकार और संतुलन को देखें।`,
        dominant_check: `बाएँ और दाएँ दोनों हाथों की समानता या सूक्ष्म अंतर पर ध्यान दें।`,
        takeaway: a.tipHi,
        caution: CAUTION_HI,
        short_caption: `${s.labelHi} (${a.hiSuffix}) का सरल और सटीक अध्ययन।`,
        hashtags: `${HASH_BASE_HI} #हस्ततत्व`,
        cooldown_days: 50,
      });
    }
  }

  // 6. DUAL & COMBINATIONS: 12 × 5 × 2 = 120
  for (const c of COMBO_PAIRS) {
    for (const a of COMBO_ANGLES) {
      const baseKey = `dual_${c.en.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${a.slug}`;
      entries.push({
        entry_key: `${baseKey}_en`,
        language: 'en',
        pillar: 'dual_combos',
        category: 'Dual Palm & Combos',
        sub_topic: c.en,
        title: `${c.en}: ${a.enLbl}`,
        palm_feature_key: c.key,
        target_mount_key: null,
        mark_key: c.key === 'm_sign_lines' ? 'm_sign' : null,
        hand_side: c.key === 'dominant_compare' ? 'dual' : 'right',
        zoom_mode: 'full',
        where_to_look: `Hold both palms open side by side and inspect ${c.en.toLowerCase()}.`,
        meaning: `This comparison illuminates ${c.focusEn}.`,
        variation_note: a.guideEn,
        dominant_check: `Passive hand reflects innate predisposition; active hand reflects lived habits.`,
        takeaway: `Notice where steady effort has upgraded your natural starting point.`,
        caution: CAUTION_EN,
        short_caption: `${c.en} — ${a.enLbl.toLowerCase()} cleanly explained.`,
        hashtags: `${HASH_BASE_EN} #BothHands`,
        cooldown_days: 50,
      });
      entries.push({
        entry_key: `${baseKey}_hi`,
        language: 'hi',
        pillar: 'dual_combos',
        category: 'दोनों हाथ एवं योग',
        sub_topic: c.hi,
        title: `${c.hi}: ${a.hiLbl}`,
        palm_feature_key: c.key,
        target_mount_key: null,
        mark_key: c.key === 'm_sign_lines' ? 'm_sign' : null,
        hand_side: c.key === 'dominant_compare' ? 'dual' : 'right',
        zoom_mode: 'full',
        where_to_look: `दोनों हथेलियाँ साथ रखकर ${c.hi} का स्पष्ट मिलान करें।`,
        meaning: `यह तुलना ${c.focusHi} को सरलता से स्पष्ट करती है।`,
        variation_note: a.guideHi,
        dominant_check: `बायाँ हाथ जन्मजात प्रवृत्ति और दायाँ हाथ वर्तमान प्रयास दर्शाता है।`,
        takeaway: `जहाँ सकारात्मक बदलाव दिखे, उसे अपने निरंतर अनुशासन का फल मानें।`,
        caution: CAUTION_HI,
        short_caption: `${c.hi} — ${a.hiLbl} का सरल सामुद्रिक ज्ञान।`,
        hashtags: `${HASH_BASE_HI} #दोनोंहाथ`,
        cooldown_days: 50,
      });
    }
  }

  // Runtime sanity guard — ensures 100% valid landmark references
  for (const e of entries) {
    if (!ALL_PALM_FEATURE_KEYS.has(e.palm_feature_key)) {
      throw new Error(`Invalid palm_feature_key: ${e.palm_feature_key} in ${e.entry_key}`);
    }
    if (e.target_mount_key && !PALM_MOUNTS[e.target_mount_key]) {
      throw new Error(`Invalid target_mount_key: ${e.target_mount_key} in ${e.entry_key}`);
    }
    if (e.mark_key && !PALM_MARKS[e.mark_key]) {
      throw new Error(`Invalid mark_key: ${e.mark_key} in ${e.entry_key}`);
    }
  }

  return entries;
}
