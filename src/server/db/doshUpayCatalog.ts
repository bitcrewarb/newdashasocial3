export interface DoshUpayEntrySeed {
  entry_key: string;
  discipline: 'astrology' | 'numerology';
  category: string;
  sub_topic: string;
  severity_label: 'mild' | 'moderate' | 'focused';
  planet_or_number: string;
  name_hi: string;
  name_en: string;
  summary_hi: string;
  summary_en: string;
  symptom_hi: string;
  symptom_en: string;
  remedy_1_hi: string;
  remedy_1_en: string;
  remedy_2_hi: string;
  remedy_2_en: string;
  mantra_hi: string;
  mantra_en: string;
  best_day_hi: string;
  best_day_en: string;
  caution_hi: string;
  caution_en: string;
  tags: string[];
  cooldown_days: number;
  is_verified: number;
}

interface AstroFamilySpec {
  slug: string;
  category: string;
  planet: string;
  severity: 'mild' | 'moderate' | 'focused';
  nameHi: string;
  nameEn: string;
  mantraHi: string;
  mantraEn: string;
  dayHi: string;
  dayEn: string;
  cautionHi: string;
  cautionEn: string;
  contexts: Array<{ key: string; hi: string; en: string; symptomHi: string; symptomEn: string }>;
}

const ASTRO_TRADITIONS: Array<{
  key: string;
  labelHi: string;
  labelEn: string;
  r1Hi: string;
  r1En: string;
  r2Hi: string;
  r2En: string;
}> = [
  {
    key: 'japa',
    labelHi: 'मंत्र जप क्रम',
    labelEn: 'Mantra Japa Path',
    r1Hi: 'प्रातः शांत मन से 108 बार इष्ट मंत्र जप करें',
    r1En: 'Chant the presiding mantra 108 times calmly at dawn',
    r2Hi: 'सप्ताह में एक दिन 11 मिनट मौन ध्यान का अभ्यास रखें',
    r2En: 'Practice 11 minutes of quiet breath awareness once a week',
  },
  {
    key: 'daan',
    labelHi: 'दान एवं सेवा',
    labelEn: 'Charitable Seva Path',
    r1Hi: 'निर्धारित दिवस पर अन्न, वस्त्र या जल का सात्त्विक दान करें',
    r1En: 'Offer pure food, cloth, or drinking water on the ruling weekday',
    r2Hi: 'वृद्धों, विद्यार्थियों या पशु-पक्षियों की निःस्वार्थ सेवा करें',
    r2En: 'Perform quiet selfless service for elders, students, or birds',
  },
  {
    key: 'vrat',
    labelHi: 'उपवास एवं संयम',
    labelEn: 'Fasting & Discipline Path',
    r1Hi: 'संबंधित वार पर हल्का सात्त्विक आहार और मधुर वाणी रखें',
    r1En: 'Keep light sattvic meals and calm speech on the ruling weekday',
    r2Hi: 'संध्या समय दीप जलाकर आभार और संकल्प का स्मरण करें',
    r2En: 'Light a lamp at dusk with gratitude and a steady personal vow',
  },
  {
    key: 'stotra',
    labelHi: 'स्तोत्र एवं पाठ',
    labelEn: 'Sacred Stotra Path',
    r1Hi: 'प्रातः या संध्या समय नियमित रूप से संबंधित स्तोत्र का पाठ करें',
    r1En: 'Recite the traditional protective stotra steadily at dawn or dusk',
    r2Hi: 'जप-पाठ के पश्चात परिवारजनों के साथ शांति प्रार्थना करें',
    r2En: 'Close the recitation with a calm prayer for family harmony',
  },
  {
    key: 'sattvic',
    labelHi: 'दैनिक जीवनचर्या',
    labelEn: 'Daily Sattvic Routine',
    r1Hi: 'दैनिक कार्य में क्रोध, आवेग और कटु शब्दों से सजग संयम रखें',
    r1En: 'Practice mindful restraint from anger, haste, and harsh speech',
    r2Hi: 'नियमित दिनचर्या और बड़ों के सम्मान से मन में स्थिरता बढ़ाएँ',
    r2En: 'Build steadiness through regular sleep and respect for elders',
  },
];

const ASTRO_FAMILIES: AstroFamilySpec[] = [
  {
    slug: 'mangal_dosh',
    category: 'mangal_dosh',
    planet: 'Mangal (Mars)',
    severity: 'moderate',
    nameHi: 'मंगल दोष',
    nameEn: 'Mangal Dosha',
    mantraHi: 'ॐ अं अंगारकाय नमः',
    mantraEn: 'Om Am Angarakaya Namah',
    dayHi: 'मंगलवार',
    dayEn: 'Tuesday',
    cautionHi: 'यह पारंपरिक वैदिक ज्योतिष मार्गदर्शन है; विवाह निर्णय कुंडली मिलान और आपसी समझ से करें।',
    cautionEn: 'Traditional Vedic guidance only; make marriage decisions with full chart study and mutual understanding.',
    contexts: [
      { key: 'lagna', hi: 'प्रथम भाव (लग्न)', en: '1st House (Lagna)', symptomHi: 'शीघ्र निर्णय और स्वभाव में अतिरिक्त उत्साह', symptomEn: 'Quick reactions and high fiery drive' },
      { key: 'dwitiya', hi: 'द्वितीय भाव (वाणी)', en: '2nd House (Speech)', symptomHi: 'वाणी में तीव्रता और पारिवारिक संवाद में गर्माहट', symptomEn: 'Blunt speech and heated family dialogue' },
      { key: 'chaturtha', hi: 'चतुर्थ भाव (सुख)', en: '4th House (Peace)', symptomHi: 'मन की शांति और भावनात्मक संतुलन में उतार-चढ़ाव', symptomEn: 'Fluctuations in emotional ease and calm' },
      { key: 'saptama', hi: 'सप्तम भाव (विवाह)', en: '7th House (Partnership)', symptomHi: 'साझेदारी व दांपत्य में अपेक्षाओं का टकराव', symptomEn: 'Clashing expectations in close partnerships' },
      { key: 'ashtama', hi: 'अष्टम भाव (धैर्य)', en: '8th House (Depth)', symptomHi: 'संयुक्त संसाधनों और धैर्य की परीक्षा', symptomEn: 'Tests of patience and shared responsibilities' },
      { key: 'dwadasa', hi: 'द्वादश भाव (व्यय)', en: '12th House (Rest)', symptomHi: 'नींद में बेचैनी और अनावश्यक खर्च की प्रवृत्ति', symptomEn: 'Restless sleep and impulsive spending' },
      { key: 'anshik', hi: 'आंशिक मंगल योग', en: 'Partial Mangal Yoga', symptomHi: 'सामान्य जीवन में कभी-कभी जल्दबाजी के क्षण', symptomEn: 'Occasional impatience during busy phases' },
      { key: 'uchcha', hi: 'उच्च राशि मंगल प्रभाव', en: 'Exalted Mars Modulation', symptomHi: 'ऊर्जा अधिक होने से कार्यभार पर तनाव', symptomEn: 'Excess ambition creating pressure on ties' },
      { key: 'neecha', hi: 'नीच भंग मंगल संतुलन', en: 'Debilitated Mars Balance', symptomHi: 'दबे क्रोध या आत्मविश्वास में संकोच', symptomEn: 'Bottled frustration or hesitant assertion' },
      { key: 'chandra_kundli', hi: 'चंद्र कुंडली मंगल स्थिति', en: 'Moon Chart Mars Placement', symptomHi: 'भावनात्मक प्रतिक्रिया में तीव्रता', symptomEn: 'Heightened emotional sensitivity in debate' },
      { key: 'shukra_kundli', hi: 'शुक्र से मंगल योग', en: 'Venus-Axis Mars Balance', symptomHi: 'प्रेम व सामंजस्य में अधीरता', symptomEn: 'Impatience in harmony and affection' },
      { key: 'dasha_phase', hi: 'मंगल महादशा/अंतर्दशा', en: 'Mars Dasha / Antardasha', symptomHi: 'सक्रियता अधिक होने से सहनशक्ति की परीक्षा', symptomEn: 'High energy requiring calm self-pacing' },
    ],
  },
  {
    slug: 'kaal_sarp',
    category: 'kaal_sarp',
    planet: 'Rahu-Ketu Axis',
    severity: 'focused',
    nameHi: 'कालसर्प योग',
    nameEn: 'Kaal Sarp Yoga',
    mantraHi: 'ॐ नमः शिवाय',
    mantraEn: 'Om Namah Shivaya',
    dayHi: 'सोमवार एवं शनिवार',
    dayEn: 'Monday & Saturday',
    cautionHi: 'शास्त्रों में इसे जीवन-दिशा सिखाने वाला राहु-केतु अक्ष माना गया है; भय के स्थान पर धैर्य और सेवा चुनें।',
    cautionEn: 'Viewed traditionally as a karmic Rahu-Ketu axis for discipline; choose patience and service over fear.',
    contexts: [
      { key: 'anant', hi: 'अनंत कालसर्प', en: 'Anant Kaal Sarp', symptomHi: 'पहचान और आत्मविश्वास निर्माण में क्रमिक गति', symptomEn: 'Gradual building of self-trust and clarity' },
      { key: 'kulik', hi: 'कुलिक कालसर्प', en: 'Kulik Kaal Sarp', symptomHi: 'बचत और वाणी नियंत्रण पर विशेष ध्यान की आवश्यकता', symptomEn: 'Focus needed on savings and measured words' },
      { key: 'vasuki', hi: 'वासुकि कालसर्प', en: 'Vasuki Kaal Sarp', symptomHi: 'परिश्रम का फल देर से परंतु स्थायी मिलना', symptomEn: 'Delayed yet durable rewards from steady effort' },
      { key: 'shankhpal', hi: 'शंखपाल कालसर्प', en: 'Shankhpal Kaal Sarp', symptomHi: 'मन की स्थिरता और योजनाओं में बदलाव', symptomEn: 'Changing plans requiring calm mental focus' },
      { key: 'padma', hi: 'पद्म कालसर्प', en: 'Padma Kaal Sarp', symptomHi: 'शिक्षा व रचनात्मक कार्यों में एकाग्रता की परीक्षा', symptomEn: 'Concentration tests in learning and creativity' },
      { key: 'mahapadma', hi: 'महापद्म कालसर्प', en: 'Mahapadma Kaal Sarp', symptomHi: 'प्रतिस्पर्धा और स्वास्थ्य अनुशासन की सीख', symptomEn: 'Lessons in steady routine and composure' },
      { key: 'takshak', hi: 'तक्षक कालसर्प', en: 'Takshak Kaal Sarp', symptomHi: 'साझेदारी में पारदर्शिता रखने का संकेत', symptomEn: 'Cue for full transparency in partnerships' },
      { key: 'karkotak', hi: 'कर्कोटक कालसर्प', en: 'Karkotak Kaal Sarp', symptomHi: 'धैर्य के साथ बड़े बदलाव स्वीकारने की प्रवृत्ति', symptomEn: 'Navigating sudden shifts with calm patience' },
      { key: 'shankhchud', hi: 'शंखचूड़ कालसर्प', en: 'Shankhchud Kaal Sarp', symptomHi: 'आस्था और कर्तव्य में संतुलन साधने का पाठ', symptomEn: 'Balancing belief, duty, and realistic plans' },
      { key: 'ghatak', hi: 'घातक कालसर्प', en: 'Ghatak Kaal Sarp', symptomHi: 'करियर में वरिष्ठों से शांत संवाद की आवश्यकता', symptomEn: 'Need for composed communication with seniors' },
      { key: 'vishdhar', hi: 'विषधर कालसर्प', en: 'Vishdhar Kaal Sarp', symptomHi: 'आय और निर्णयों में निरंतरता बनाए रखने की चुनौती', symptomEn: 'Keeping consistency in income and decisions' },
      { key: 'sheshnag', hi: 'शेषनाग कालसर्प', en: 'Sheshnag Kaal Sarp', symptomHi: 'अत्यधिक सोच से बचकर सरल कार्ययोजना अपनाना', symptomEn: 'Avoiding overthinking through simple steps' },
    ],
  },
  {
    slug: 'pitra_dosh',
    category: 'pitra_dosh',
    planet: 'Surya-Shani-Rahu',
    severity: 'focused',
    nameHi: 'पितृ दोष',
    nameEn: 'Pitra Dosha',
    mantraHi: 'ॐ पितृदेवताभ्यो नमः',
    mantraEn: 'Om Pitru Devatabhyo Namah',
    dayHi: 'अमावस्या एवं रविवार',
    dayEn: 'Amavasya & Sunday',
    cautionHi: 'पितृ सम्मान, कृतज्ञता और दान पर आधारित परंपरागत उपाय केवल शांति व सद्भाव के लिए हैं।',
    cautionEn: 'Traditional ancestral-gratitude practices cultivate peace and goodwill; never driven by fear.',
    contexts: [
      { key: 'surya_rahu', hi: 'सूर्य-राहु युति', en: 'Sun-Rahu Conjunction', symptomHi: 'पिता या मार्गदर्शक से वैचारिक मतभेद', symptomEn: 'Differing views with mentors or elders' },
      { key: 'surya_ketu', hi: 'सूर्य-केतु युति', en: 'Sun-Ketu Conjunction', symptomHi: 'प्रयासों के श्रेय में विलंब का अनुभव', symptomEn: 'Delayed recognition despite sincere effort' },
      { key: 'surya_shani', hi: 'सूर्य-शनि दृष्टि योग', en: 'Sun-Saturn Aspect', symptomHi: 'अनुशासन और आत्म-अभिव्यक्ति में संतुलन', symptomEn: 'Balancing discipline with confident voice' },
      { key: 'navama_rahu', hi: 'नवम भाव राहु प्रभाव', en: '9th House Rahu Influence', symptomHi: 'भाग्य की गति धीमी परंतु कर्म प्रधान', symptomEn: 'Slower luck demanding patient self-effort' },
      { key: 'navama_shani', hi: 'नवम भाव शनि प्रभाव', en: '9th House Saturn Influence', symptomHi: 'धार्मिक व पारिवारिक परंपराओं में जिम्मेदारी', symptomEn: 'Responsibility toward family traditions' },
      { key: 'chandra_rahu', hi: 'चंद्र-राहु वंश स्मरण', en: 'Moon-Rahu Lineage Note', symptomHi: 'मातृ पक्ष से भावनात्मक संवेदनशीलता', symptomEn: 'Emotional sensitivity regarding family roots' },
      { key: 'dashama_ketu', hi: 'दशम भाव केतु प्रभाव', en: '10th House Ketu Influence', symptomHi: 'कार्यक्षेत्र में दिशा स्पष्ट करने की आवश्यकता', symptomEn: 'Seeking clear purpose in career service' },
      { key: 'amavasya_janma', hi: 'अमावस्या जन्म योग', en: 'Amavasya Birth Alignment', symptomHi: 'अंतर्मुखी चिंतन और कर्तव्य बोध अधिक', symptomEn: 'Deep introspection and strong duty awareness' },
      { key: 'guru_rahu_anc', hi: 'गुरु-राहु परंपरा संतुलन', en: 'Jupiter-Rahu Heritage Balance', symptomHi: 'परिवार के अनुभवों से सीखने की प्रवृत्ति', symptomEn: 'Learning gently from ancestral wisdom' },
      { key: 'dvitiya_shani', hi: 'द्वितीय भाव शनि प्रभाव', en: '2nd House Saturn Influence', symptomHi: 'पारिवारिक एकता में धैर्य और विनम्रता की सीख', symptomEn: 'Humility and patience in family unity' },
      { key: 'panchama_rahu', hi: 'पंचम भाव राहु प्रभाव', en: '5th House Rahu Influence', symptomHi: 'संतान व शिक्षा के लिए नियमित मार्गदर्शन', symptomEn: 'Consistent nurturing in education and youth' },
      { key: 'shradh_paksha', hi: 'पितृपक्ष वार्षिक शुद्धि', en: 'Annual Pitru Paksha Observance', symptomHi: 'कृतज्ञता व पूर्वजों के स्मरण का शुभ काल', symptomEn: 'Dedicated season for gratitude and charity' },
    ],
  },
  {
    slug: 'shani_sade_sati',
    category: 'shani_dosh',
    planet: 'Shani (Saturn)',
    severity: 'moderate',
    nameHi: 'शनि साढ़ेसाती व ढैय्या',
    nameEn: 'Shani Sade Sati & Dhaiya',
    mantraHi: 'ॐ शं शनैश्चराय नमः',
    mantraEn: 'Om Sham Shanaishcharaya Namah',
    dayHi: 'शनिवार',
    dayEn: 'Saturday',
    cautionHi: 'शनि न्याय और परिश्रम के कारक हैं; साढ़ेसाती को आत्म-सुधार और धैर्य निर्माण का समय मानें।',
    cautionEn: 'Saturn governs patience and fair effort; treat Sade Sati as a period of steady self-mastery.',
    contexts: [
      { key: 'pratham_charan', hi: 'प्रथम चरण (उदय)', en: 'Rising Phase (1st Charan)', symptomHi: 'व्यय प्रबंधन और नई जिम्मेदारियों का आगमन', symptomEn: 'New responsibilities and expense awareness' },
      { key: 'dwitiya_charan', hi: 'द्वितीय चरण (शिखर)', en: 'Peak Phase (2nd Charan)', symptomHi: 'परिश्रम अधिक और मानसिक धैर्य की परीक्षा', symptomEn: 'Heavy workload testing mental steadiness' },
      { key: 'tritiya_charan', hi: 'तृतीय चरण (अस्त)', en: 'Setting Phase (3rd Charan)', symptomHi: 'पिछले प्रयासों के परिपक्व परिणाम का समय', symptomEn: 'Maturing lessons and gradual relief' },
      { key: 'kantaka_shani', hi: 'कंटक शनि (चतुर्थ)', en: 'Kantaka Shani (4th)', symptomHi: 'आराम से अधिक कर्तव्य पर ध्यान देना आवश्यक', symptomEn: 'Prioritizing steady duty over comfort' },
      { key: 'ashtama_dhaiya', hi: 'अष्टम ढैय्या (शनि)', en: 'Ashtama Dhaiya (8th)', symptomHi: 'धीमे और सोचे-समझे निर्णय लेना श्रेष्ठ', symptomEn: 'Favors slow, carefully verified decisions' },
      { key: 'saptama_shani', hi: 'सप्तम शनि गोचर', en: '7th House Saturn Transit', symptomHi: 'साझेदारी में ईमानदारी और स्पष्ट वादे जरूरी', symptomEn: 'Honest boundaries in all partnerships' },
      { key: 'janma_shani', hi: 'जन्म राशि शनि गोचर', en: 'Natal Moon Saturn Transit', symptomHi: 'अनुशासित दिनचर्या और संयम से प्रगति', symptomEn: 'Progress built through disciplined habits' },
      { key: 'vakri_shani', hi: 'वक्री शनि प्रभाव', en: 'Retrograde Saturn Phase', symptomHi: 'अधूरे कार्यों की समीक्षा और सुधार का समय', symptomEn: 'Reviewing and finishing delayed commitments' },
      { key: 'makar_shani', hi: 'शनि-मकर दायित्व योग', en: 'Capricorn Saturn Discipline', symptomHi: 'करियर में दीर्घकालिक नींव रखने का काल', symptomEn: 'Laying durable foundations in work' },
      { key: 'kumbh_shani', hi: 'शनि-कुंभ सेवा योग', en: 'Aquarius Saturn Seva', symptomHi: 'सामूहिक कार्य और न्यायप्रिय व्यवहार का पाठ', symptomEn: 'Lessons in fairness and community service' },
      { key: 'meen_shani', hi: 'शनि-मीन करुणा योग', en: 'Pisces Saturn Mindfulness', symptomHi: 'आत्म-चिंतन और विनम्रता से शांति मिलना', symptomEn: 'Finding calm in reflection and humility' },
      { key: 'shani_dasha', hi: 'शनि महादशा संतुलन', en: 'Saturn Mahadasha Balance', symptomHi: 'निरंतर परिश्रम से स्थायी सफलता का मार्ग', symptomEn: 'Durable growth through persistent integrity' },
    ],
  },
  {
    slug: 'guru_chandal',
    category: 'guru_chandal',
    planet: 'Guru-Rahu',
    severity: 'moderate',
    nameHi: 'गुरु-चांडाल योग',
    nameEn: 'Guru Chandal Yoga',
    mantraHi: 'ॐ बृं बृहस्पतये नमः',
    mantraEn: 'Om Brim Brihaspataye Namah',
    dayHi: 'गुरुवार',
    dayEn: 'Thursday',
    cautionHi: 'गुरु ज्ञान के प्रतीक हैं; भ्रम या शॉर्टकट से बचकर सत्यनिष्ठ मार्गदर्शन चुनें।',
    cautionEn: 'Jupiter symbolizes wisdom; avoid shortcuts and rely on grounded, ethical counsel.',
    contexts: [
      { key: 'lagna', hi: 'लग्न में गुरु-राहु', en: '1st House Guru-Rahu', symptomHi: 'विचारों में तीव्रता व निर्णय में पुनर्विचार', symptomEn: 'Restless ideas needing calm filtering' },
      { key: 'dvitiya', hi: 'द्वितीय भाव गुरु-राहु', en: '2nd House Guru-Rahu', symptomHi: 'वित्तीय योजनाओं में यथार्थवादी समीक्षा जरूरी', symptomEn: 'Keep financial choices grounded and verified' },
      { key: 'chaturtha', hi: 'चतुर्थ भाव गुरु-राहु', en: '4th House Guru-Rahu', symptomHi: 'मन में अतिरिक्त अपेक्षाओं से हल्की थकान', symptomEn: 'Mental fatigue from over-expectation' },
      { key: 'panchama', hi: 'पंचम भाव गुरु-राहु', en: '5th House Guru-Rahu', symptomHi: 'पढ़ाई व शोध में एकाग्रता साधने की जरूरत', symptomEn: 'Need steady structure in study and planning' },
      { key: 'saptama', hi: 'सप्तम भाव गुरु-राहु', en: '7th House Guru-Rahu', symptomHi: 'परामर्श और समझौतों में परख कर निर्णय लें', symptomEn: 'Verify advice carefully in partnerships' },
      { key: 'navama', hi: 'नवम भाव गुरु-राहु', en: '9th House Guru-Rahu', symptomHi: 'गुरुजनों के वचनों का धैर्य से चिंतन करें', symptomEn: 'Reflect patiently on teachings and ethics' },
      { key: 'dashama', hi: 'दशम भाव गुरु-राहु', en: '10th House Guru-Rahu', symptomHi: 'करियर में त्वरित लाभ की अपेक्षा से बचें', symptomEn: 'Prefer steady merit over quick leaps' },
      { key: 'ekadasha', hi: 'एकादश भाव गुरु-राहु', en: '11th House Guru-Rahu', symptomHi: 'मित्रों की सलाह पर विवेकपूर्ण निर्णय रखें', symptomEn: 'Use discernment with peer advice' },
      { key: 'guru_ketu', hi: 'गुरु-केतु सूक्ष्म ज्ञान योग', en: 'Jupiter-Ketu Insight Balance', symptomHi: 'आध्यात्मिक रुचि व व्यावहारिकता का संतुलन', symptomEn: 'Balancing spiritual ideals with daily duty' },
      { key: 'transit_axis', hi: 'गोचर गुरु-राहु काल', en: 'Transit Jupiter-Rahu Window', symptomHi: 'अल्पकालिक भ्रम से बचने के लिए लेखन सहायक', symptomEn: 'Written planning reduces temporary confusion' },
      { key: 'dasha_guru', hi: 'गुरु-राहु अंतर्दशा', en: 'Jupiter-Rahu Antardasha', symptomHi: 'उच्च आदर्शों के साथ समयबद्धता निभाएँ', symptomEn: 'Pair noble goals with realistic timelines' },
      { key: 'neecha_guru', hi: 'निर्बल बृहस्पति संतुलन', en: 'Weakened Jupiter Support', symptomHi: 'अनुभवी सलाहकार और अध्ययन से लाभ', symptomEn: 'Gains clarity via mentors and structured reading' },
    ],
  },
  {
    slug: 'grahan_dosh',
    category: 'grahan_dosh',
    planet: 'Surya/Chandra-Rahu',
    severity: 'moderate',
    nameHi: 'ग्रहण दोष',
    nameEn: 'Grahan Dosha',
    mantraHi: 'ॐ घृणि सूर्याय नमः',
    mantraEn: 'Om Ghrini Suryaya Namah',
    dayHi: 'रविवार एवं सोमवार',
    dayEn: 'Sunday & Monday',
    cautionHi: 'ग्रहण योग को भावनात्मक स्पष्टता और आत्म-अवलोकन के अभ्यास से संतुलित करें।',
    cautionEn: 'Balance eclipse alignments through steady sleep, calm reflection, and mindful breathing.',
    contexts: [
      { key: 'surya_rahu_1', hi: 'सूर्य-राहु लग्न योग', en: 'Sun-Rahu 1st House', symptomHi: 'आत्मविश्वास को अहंकार से मुक्त रखने का पाठ', symptomEn: 'Keeping confidence free from ego friction' },
      { key: 'surya_ketu_1', hi: 'सूर्य-केतु लग्न योग', en: 'Sun-Ketu 1st House', symptomHi: 'लक्ष्य स्पष्ट होने पर भी संकोच की भावना', symptomEn: 'Hesitation despite clear inner purpose' },
      { key: 'chandra_rahu_1', hi: 'चंद्र-राहु मन संतुलन', en: 'Moon-Rahu Emotional Balance', symptomHi: 'अत्यधिक कल्पना और रात्रि में विचार-प्रवाह', symptomEn: 'Racing thoughts and vivid night-time worry' },
      { key: 'chandra_ketu_1', hi: 'चंद्र-केतु संवेदना योग', en: 'Moon-Ketu Sensitivity Balance', symptomHi: 'अचानक विरक्ति और एकांत की इच्छा', symptomEn: 'Sudden detachment and craving quiet solitude' },
      { key: 'surya_grahan_4', hi: 'चतुर्थ भाव सूर्य ग्रहण योग', en: '4th House Solar Eclipse Yoga', symptomHi: 'मन की प्रसन्नता हेतु नियमित सूर्य-दर्शन', symptomEn: 'Morning sunlight helps lift inner sluggishness' },
      { key: 'chandra_grahan_4', hi: 'चतुर्थ भाव चंद्र ग्रहण योग', en: '4th House Lunar Eclipse Yoga', symptomHi: 'भावनात्मक सुरक्षा और शांत दिनचर्या की जरूरत', symptomEn: 'Steady routine supports emotional grounding' },
      { key: 'surya_grahan_7', hi: 'सप्तम भाव सूर्य ग्रहण योग', en: '7th House Solar Eclipse Yoga', symptomHi: 'संवाद में अहं टकराव से सजग दूरी रखें', symptomEn: 'Step back from ego clashes in partnership' },
      { key: 'chandra_grahan_7', hi: 'सप्तम भाव चंद्र ग्रहण योग', en: '7th House Lunar Eclipse Yoga', symptomHi: 'अपेक्षाओं को स्पष्ट और सरल शब्दों में कहें', symptomEn: 'State expectations clearly and gently' },
      { key: 'surya_grahan_10', hi: 'दशम भाव सूर्य ग्रहण योग', en: '10th House Solar Eclipse Yoga', symptomHi: 'कार्यस्थल पर पारदर्शी और धैर्यपूर्ण नीति', symptomEn: 'Transparent patience earns workplace trust' },
      { key: 'chandra_grahan_10', hi: 'दशम भाव चंद्र ग्रहण योग', en: '10th House Lunar Eclipse Yoga', symptomHi: 'काम में भावनात्मक निर्णय से बचें', symptomEn: 'Avoid purely mood-driven work shifts' },
      { key: 'surya_dasha_gr', hi: 'सूर्य-राहु दशा चक्र', en: 'Sun-Rahu Dasha Cycle', symptomHi: 'नेतृत्व के अवसरों में विनम्रता बनाए रखें', symptomEn: 'Practice humility in visible leadership' },
      { key: 'chandra_dasha_gr', hi: 'चंद्र-राहु दशा चक्र', en: 'Moon-Rahu Dasha Cycle', symptomHi: 'प्राणायाम और जल-दान से मानसिक शांति', symptomEn: 'Breathwork and water seva restore steadiness' },
    ],
  },
  {
    slug: 'vish_dosh',
    category: 'vish_dosh',
    planet: 'Chandra-Shani',
    severity: 'mild',
    nameHi: 'विष योग (चंद्र-शनि)',
    nameEn: 'Vish Yoga (Moon-Saturn)',
    mantraHi: 'ॐ सोमाय नमः',
    mantraEn: 'Om Somaya Namah',
    dayHi: 'सोमवार',
    dayEn: 'Monday',
    cautionHi: 'चंद्र-शनि युति को गंभीरता और धैर्य की शक्ति समझें; नियमित संवाद व ध्यान लाभकारी होते हैं।',
    cautionEn: 'View Moon-Saturn as quiet emotional depth; supportive conversation and meditation ease heaviness.',
    contexts: [
      { key: 'lagna', hi: 'लग्न चंद्र-शनि', en: '1st House Moon-Saturn', symptomHi: 'गंभीर स्वभाव और अधिक उत्तरदायित्व की भावना', symptomEn: 'Serious temperament with heavy sense of duty' },
      { key: 'dwitiya', hi: 'द्वितीय भाव चंद्र-शनि', en: '2nd House Moon-Saturn', symptomHi: 'भावनाएँ व्यक्त करने में संकोच', symptomEn: 'Reserved emotional expression with loved ones' },
      { key: 'chaturtha', hi: 'चतुर्थ भाव चंद्र-शनि', en: '4th House Moon-Saturn', symptomHi: 'मन में कभी-कभी सूनेपन या थकान का भाव', symptomEn: 'Periodic low mood or emotional fatigue' },
      { key: 'panchama', hi: 'पंचम भाव चंद्र-शनि', en: '5th House Moon-Saturn', symptomHi: 'आनंद और सहज रचनात्मकता में संकोच', symptomEn: 'Difficulty relaxing into creative joy' },
      { key: 'saptama', hi: 'सप्तम भाव चंद्र-शनि', en: '7th House Moon-Saturn', symptomHi: 'संबंधों में धीरे-धीरे विश्वास बनना', symptomEn: 'Trust builds slowly and steadily in bonds' },
      { key: 'ashtama', hi: 'अष्टम भाव चंद्र-शनि', en: '8th House Moon-Saturn', symptomHi: 'अनावश्यक आशंका से बचने हेतु ध्यान जरूरी', symptomEn: 'Mindfulness quiets unnecessary worry' },
      { key: 'dashama', hi: 'दशम भाव चंद्र-शनि', en: '10th House Moon-Saturn', symptomHi: 'कार्यभार को संतुलित करना आवश्यक', symptomEn: 'Schedule real rest alongside steady work' },
      { key: 'dwadasa', hi: 'द्वादश भाव चंद्र-शनि', en: '12th House Moon-Saturn', symptomHi: 'रात में गहरी नींद के लिए शांत संध्या नियम', symptomEn: 'Calm evening wind-down improves deep rest' },
      { key: 'punarphoo', hi: 'पुनर्फू योग संतुलन', en: 'Punarphoo Delay Balance', symptomHi: 'निर्णयों में थोड़ा विलंब परंतु पक्का परिणाम', symptomEn: 'Brief pauses before final reliable outcomes' },
      { key: 'mutual_aspect', hi: 'परस्पर दृष्टि योग', en: 'Mutual Aspect Balance', symptomHi: 'तर्क और भावना के बीच संतुलन साधें', symptomEn: 'Balance practical logic with gentle warmth' },
      { key: 'chandra_shani_d', hi: 'चंद्र-शनि अंतर्दशा', en: 'Moon-Saturn Antardasha', symptomHi: 'छोटी सफलताओं को स्वीकारें व प्रसन्न रहें', symptomEn: 'Acknowledge small daily wins with warmth' },
      { key: 'makar_moon', hi: 'मकर-कुंभ चंद्र स्थिति', en: 'Capricorn/Aquarius Moon Note', symptomHi: 'कठोर आत्म-आलोचना कम करें', symptomEn: 'Soften harsh self-criticism and overwork' },
    ],
  },
  {
    slug: 'angarak_dosh',
    category: 'angarak_dosh',
    planet: 'Mangal-Rahu',
    severity: 'focused',
    nameHi: 'अंगारक योग',
    nameEn: 'Angarak Yoga',
    mantraHi: 'ॐ हं हनुमते नमः',
    mantraEn: 'Om Ham Hanumate Namah',
    dayHi: 'मंगलवार',
    dayEn: 'Tuesday',
    cautionHi: 'यह ऊर्जा की तीव्रता का सूचक है; नियमित व्यायाम, शीतल श्वास और शांत निर्णय इसे शुभ शक्ति बनाते हैं।',
    cautionEn: 'Signals intense drive; regular exercise, cooling breathwork, and patient timing channel it positively.',
    contexts: [
      { key: 'lagna', hi: 'लग्न अंगारक योग', en: '1st House Angarak', symptomHi: 'त्वरित क्रोध या अत्यधिक प्रतिस्पर्धा भाव', symptomEn: 'Sudden spikes of impatience or rivalry' },
      { key: 'dvitiya', hi: 'द्वितीय भाव अंगारक', en: '2nd House Angarak', symptomHi: 'चर्चा में कठोर शब्दों से बचाव जरूरी', symptomEn: 'Pause before speaking during tension' },
      { key: 'tritiya', hi: 'तृतीय भाव अंगारक', en: '3rd House Angarak', symptomHi: 'साहस अधिक परंतु योजनाबद्ध कदम रखें', symptomEn: 'High courage paired best with calm planning' },
      { key: 'chaturtha', hi: 'चतुर्थ भाव अंगारक', en: '4th House Angarak', symptomHi: 'मन में जल्दबाजी को शांत करने का अभ्यास', symptomEn: 'Soothing mental urgency with calm breath' },
      { key: 'panchama', hi: 'पंचम भाव अंगारक', en: '5th House Angarak', symptomHi: 'जोखिम भरे त्वरित दांव से सावधानी रखें', symptomEn: 'Avoid impulsive speculative risks' },
      { key: 'shashtha', hi: 'षष्ठ भाव अंगारक', en: '6th House Angarak', symptomHi: 'विवादों से ऊपर उठकर समाधान खोजें', symptomEn: 'Choose constructive solutions over debate' },
      { key: 'saptama', hi: 'सप्तम भाव अंगारक', en: '7th House Angarak', symptomHi: 'साझेदारी में सुनने की कला बढ़ाएँ', symptomEn: 'Active listening cools partnership friction' },
      { key: 'ashtama', hi: 'अष्टम भाव अंगारक', en: '8th House Angarak', symptomHi: 'यात्रा व कार्य में अतिरिक्त सजगता रखें', symptomEn: 'Practice extra calm vigilance in travel' },
      { key: 'dashama', hi: 'दशम भाव अंगारक', en: '10th House Angarak', symptomHi: 'नेतृत्व ऊर्जा को सेवा और अनुशासन में ढालें', symptomEn: 'Channel fierce ambition into fair leadership' },
      { key: 'ekadasha', hi: 'एकादश भाव अंगारक', en: '11th House Angarak', symptomHi: 'लाभ हेतु धैर्य व पारदर्शिता बनाए रखें', symptomEn: 'Keep long-term gains steady and ethical' },
      { key: 'mangal_ketu', hi: 'मंगल-केतु तीव्र योग', en: 'Mars-Ketu Precision Yoga', symptomHi: 'शोध व तकनीक में एकाग्र शक्ति', symptomEn: 'Focused grit suited for disciplined craft' },
      { key: 'dasha_angarak', hi: 'मंगल-राहु दशा प्रभाव', en: 'Mars-Rahu Dasha Window', symptomHi: 'शीतल जल-दान और हनुमान चालीसा पाठ शुभ', symptomEn: 'Water charity and calm devotion restore balance' },
    ],
  },
  {
    slug: 'kemdrum_dosh',
    category: 'kemdrum_dosh',
    planet: 'Chandra (Moon)',
    severity: 'mild',
    nameHi: 'केमद्रुम योग',
    nameEn: 'Kemdrum Yoga',
    mantraHi: 'ॐ चंद्रमसे नमः',
    mantraEn: 'Om Chandramase Namah',
    dayHi: 'सोमवार एवं पूर्णिमा',
    dayEn: 'Monday & Purnima',
    cautionHi: 'कई शुभ ग्रह दृष्टियाँ केमद्रुम भंग करती हैं; आत्मीयता, दान और नियमित ध्यान से मन संबलित रहता है।',
    cautionEn: 'Many benefic aspects cancel Kemdrum; community kindness and steady mindfulness bring warmth.',
    contexts: [
      { key: 'swakshetra', hi: 'स्वराशि चंद्र स्थिति', en: 'Own-Sign Moon Variant', symptomHi: 'आत्मनिर्भर चिंतन परंतु कभी अकेलापन', symptomEn: 'Self-reliant thought with moments of solitude' },
      { key: 'shukla_paksha', hi: 'शुक्ल पक्ष केमद्रुम', en: 'Waxing Moon Variant', symptomHi: 'मनोबल अच्छा, मित्र-संवाद से ऊर्जा वृद्धि', symptomEn: 'Strong hope brightened by trusted company' },
      { key: 'krishna_paksha', hi: 'कृष्ण पक्ष केमद्रुम', en: 'Waning Moon Variant', symptomHi: 'अंतर्मुखी संवेदनशीलता और आराम की जरूरत', symptomEn: 'Reflective sensitivity needing restorative rest' },
      { key: 'bhang_guru', hi: 'गुरु दृष्टि भंग योग', en: 'Jupiter-Aspected Cancellation', symptomHi: 'मार्गदर्शक मिलने पर शीघ्र मानसिक स्थिरता', symptomEn: 'Guidance quickly lifts mood and clarity' },
      { key: 'bhang_kendra', hi: 'केंद्र ग्रह संबल', en: 'Kendra Support Variant', symptomHi: 'कार्यशीलता के साथ भावनात्मक संतुलन', symptomEn: 'Active duty anchors emotional steadiness' },
      { key: 'dwitiya_moon', hi: 'द्वितीय भाव अकेला चंद्र', en: '2nd House Isolated Moon', symptomHi: 'बचत और पारिवारिक स्नेह में निरंतरता', symptomEn: 'Nurture steady savings and family warmth' },
      { key: 'chaturtha_moon', hi: 'चतुर्थ भाव अकेला चंद्र', en: '4th House Isolated Moon', symptomHi: 'ध्यान और संगीत से अंतर्मन प्रसन्न', symptomEn: 'Quiet music and breath ease inner restlessness' },
      { key: 'shashtha_moon', hi: 'षष्ठ भाव अकेला चंद्र', en: '6th House Isolated Moon', symptomHi: 'दैनिक सेवा से मानसिक हल्कापन', symptomEn: 'Helpful routine clears mental heaviness' },
      { key: 'ashtama_moon', hi: 'अष्टम भाव अकेला चंद्र', en: '8th House Isolated Moon', symptomHi: 'अज्ञात चिंता को लेखन से शांत करें', symptomEn: 'Journaling calmly diffuses vague worries' },
      { key: 'dwadasa_moon', hi: 'द्वादश भाव अकेला चंद्र', en: '12th House Isolated Moon', symptomHi: 'ध्यान व दान से नींद व शांति में सुधार', symptomEn: 'Charity and evening calm enhance sleep' },
      { key: 'navama_moon', hi: 'नवम भाव अकेला चंद्र', en: '9th House Isolated Moon', symptomHi: 'सत्संग व स्वाध्याय से विश्वास बढ़ना', symptomEn: 'Sacred reading strengthens quiet optimism' },
      { key: 'purnima_upay', hi: 'पूर्णिमा शीतल साधना', en: 'Full Moon Calming Ritual', symptomHi: 'मासिक पूर्णिमा स्मरण से भावनात्मक नवचेतना', symptomEn: 'Monthly Purnima reflection renews calm' },
    ],
  },
  {
    slug: 'daridra_shakata',
    category: 'wealth_yoga_balance',
    planet: 'Guru-Chandra',
    severity: 'mild',
    nameHi: 'शकट व धन-स्थिरता योग',
    nameEn: 'Shakata & Wealth Stability Balance',
    mantraHi: 'ॐ श्रीं ह्रीं क्लीं महालक्ष्म्यै नमः',
    mantraEn: 'Om Shreem Hreem Kleem Mahalakshmyai Namah',
    dayHi: 'शुक्रवार एवं गुरुवार',
    dayEn: 'Friday & Thursday',
    cautionHi: 'धन-वृद्धि के लिए वैदिक उपाय केवल अनुशासन और कृतज्ञता देते हैं; आर्थिक निर्णय विवेक व बजट से लें।',
    cautionEn: 'Traditional practices support discipline and gratitude; pair with sound budgeting and planning.',
    contexts: [
      { key: 'shakata_6', hi: 'षष्ठ-अष्टम शकट योग', en: '6-8 Shakata Wheel Yoga', symptomHi: 'आय में चक्रीय उतार-चढ़ाव का अनुभव', symptomEn: 'Cyclical ups and downs in cash flow' },
      { key: 'dhana_lord_weak', hi: 'द्वितीयेश बलहीन स्थिति', en: '2nd Lord Support Balance', symptomHi: 'बचत में निरंतरता बनाए रखने की सीख', symptomEn: 'Consistent small savings build durability' },
      { key: 'labh_lord_delay', hi: 'एकादशेश विलंब योग', en: '11th Lord Delay Balance', symptomHi: 'परिश्रम का लाभ धीरे-धीरे संचित होना', symptomEn: 'Earnings accumulate slowly over patience' },
      { key: 'dwadasa_vyaya', hi: 'अधिक व्यय संतुलन', en: '12th House Expense Balance', symptomHi: 'अनियोजित खर्च पर शांत अंकुश जरूरी', symptomEn: 'Calm budgeting curbs unplanned spending' },
      { key: 'daridra_bhang', hi: 'दरिद्र योग परिहार', en: 'Scarcity Mindset Balance', symptomHi: 'दीर्घकालिक कौशल निर्माण से स्थिरता', symptomEn: 'Skill growth steadies long-term security' },
      { key: 'shukra_bal', hi: 'शुक्र बल संवर्धन', en: 'Venus Prosperity Alignment', symptomHi: 'स्वच्छता और विनम्रता से सौभाग्य वृद्धि', symptomEn: 'Cleanliness and grace foster goodwill' },
      { key: 'guru_bal', hi: 'गुरु धन-विवेक योग', en: 'Jupiter Financial Wisdom', symptomHi: 'ज्ञान और ईमानदारी से स्थायी समृद्धि', symptomEn: 'Integrity and learning sustain prosperity' },
      { key: 'budh_trade', hi: 'बुध व्यापार-लेखा योग', en: 'Mercury Ledger Discipline', symptomHi: 'हिसाब-किताब व स्पष्ट अनुबंध से लाभ', symptomEn: 'Clear bookkeeping prevents avoidable loss' },
      { key: 'shani_steady', hi: 'शनि क्रमिक संचय योग', en: 'Saturn Steady Accumulation', symptomHi: 'नियमित बचत आदत से मजबूत आधार', symptomEn: 'Automated steady saving builds strength' },
      { key: 'mangal_imp', hi: 'आवेगी निवेश संयम', en: 'Impulsive Risk Restraint', symptomHi: 'जल्दबाजी के सौदों से दूर रहने की सलाह', symptomEn: 'Wait calmly before major commitments' },
      { key: 'lakshmi_narayan', hi: 'लक्ष्मी-नारायण कृपा साधना', en: 'Lakshmi-Narayan Gratitude', symptomHi: 'परिवार में आभार और दान की परंपरा', symptomEn: 'Gratitude and sharing invite steady harmony' },
      { key: 'kuber_sankalp', hi: 'ऋण-मुक्ति संकल्प क्रम', en: 'Debt-Clarity Discipline', symptomHi: 'क्रमिक भुगतान और सादगी से निश्चिंतता', symptomEn: 'Stepwise repayment brings quiet relief' },
    ],
  },
  {
    slug: 'gandmool',
    category: 'gandmool_shanti',
    planet: 'Budh-Ketu Nakshatra',
    severity: 'moderate',
    nameHi: 'गंडमूल नक्षत्र शांति',
    nameEn: 'Gandmool Nakshatra Shanti',
    mantraHi: 'ॐ केतवे नमः',
    mantraEn: 'Om Ketave Namah',
    dayHi: 'बुधवार एवं शनिवार',
    dayEn: 'Wednesday & Saturday',
    cautionHi: 'गंडमूल नक्षत्र तीव्र बुद्धि और विशिष्ट सामर्थ्य भी देते हैं; शांति पाठ केवल शुभ संतुलन के लिए है।',
    cautionEn: 'Gandmool stars also confer sharp talent; shanti rituals simply encourage balanced growth.',
    contexts: [
      { key: 'ashwini_1', hi: 'अश्विनी प्रथम चरण', en: 'Ashwini Pada 1', symptomHi: 'तीव्र गति और नई शुरुआत का उत्साह', symptomEn: 'Swift energy eager for fresh starts' },
      { key: 'ashwini_4', hi: 'अश्विनी चतुर्थ चरण', en: 'Ashwini Pada 4', symptomHi: 'संवेदनशील ऊर्जा को धैर्य की दिशा दें', symptomEn: 'Pair eager spirit with gentle pacing' },
      { key: 'ashlesha_1', hi: 'आश्लेषा प्रथम चरण', en: 'Ashlesha Pada 1', symptomHi: 'गहरी परख शक्ति और भावनात्मक समझ', symptomEn: 'Keen intuition needing clear boundaries' },
      { key: 'ashlesha_4', hi: 'आश्लेषा चतुर्थ चरण', en: 'Ashlesha Pada 4', symptomHi: 'विचारों में मधुरता और भरोसा बढ़ाएँ', symptomEn: 'Nurture open trust and gentle words' },
      { key: 'magha_1', hi: 'मघा प्रथम चरण', en: 'Magha Pada 1', symptomHi: 'गरिमा और पूर्वजों के सम्मान की भावना', symptomEn: 'Strong pride rooted in family heritage' },
      { key: 'magha_4', hi: 'मघा चतुर्थ चरण', en: 'Magha Pada 4', symptomHi: 'नेतृत्व के साथ विनम्र सेवा का संतुलन', symptomEn: 'Blend leadership with humble service' },
      { key: 'jyeshtha_1', hi: 'ज्येष्ठा प्रथम चरण', en: 'Jyeshtha Pada 1', symptomHi: 'रक्षात्मक स्वभाव और गंभीर उत्तरदायित्व', symptomEn: 'Protective instincts carrying heavy duty' },
      { key: 'jyeshtha_4', hi: 'ज्येष्ठा चतुर्थ चरण', en: 'Jyeshtha Pada 4', symptomHi: 'अहं से परे सहानुभूति का अभ्यास करें', symptomEn: 'Choose empathy over rigid control' },
      { key: 'mula_1', hi: 'मूल प्रथम चरण', en: 'Mula Pada 1', symptomHi: 'सत्य खोजने की गहरी प्रवृत्ति', symptomEn: 'Deep drive to examine root truths' },
      { key: 'mula_4', hi: 'मूल चतुर्थ चरण', en: 'Mula Pada 4', symptomHi: 'धैर्यपूर्वक परिवर्तन स्वीकारना शुभ', symptomEn: 'Accept gradual change with inner calm' },
      { key: 'revati_1', hi: 'रेवती प्रथम चरण', en: 'Revati Pada 1', symptomHi: 'करुणामय हृदय और कल्पनाशीलता', symptomEn: 'Gentle compassion and vivid imagination' },
      { key: 'revati_4', hi: 'रेवती चतुर्थ चरण', en: 'Revati Pada 4', symptomHi: 'व्यावहारिक सीमाएँ रखकर शांति बढ़ाएँ', symptomEn: 'Healthy boundaries protect inner peace' },
    ],
  },
  {
    slug: 'rahu_dasha',
    category: 'rahu_ketu_upay',
    planet: 'Rahu',
    severity: 'moderate',
    nameHi: 'राहु दशा संतुलन',
    nameEn: 'Rahu Dasha Balancing',
    mantraHi: 'ॐ रां राहवे नमः',
    mantraEn: 'Om Ram Rahave Namah',
    dayHi: 'शनिवार एवं बुधवार',
    dayEn: 'Saturday & Wednesday',
    cautionHi: 'राहु महत्वाकांक्षा और नवीनता भी लाता है; पारदर्शिता, नींद और सरल दिनचर्या से यह शुभ बनता है।',
    cautionEn: 'Rahu sparks innovation as well as restlessness; honesty and regular sleep turn it constructive.',
    contexts: [
      { key: 'rahu_lagna', hi: 'लग्न राहु प्रभाव', en: '1st House Rahu', symptomHi: 'तेज विचार परंतु आत्म-संदेह से दूरी जरूरी', symptomEn: 'Fast mind needing grounded self-clarity' },
      { key: 'rahu_2', hi: 'द्वितीय भाव राहु', en: '2nd House Rahu', symptomHi: 'अल्पकालिक प्रलोभनों से बचत सुरक्षित रखें', symptomEn: 'Guard savings from flashy impulse buys' },
      { key: 'rahu_3', hi: 'तृतीय भाव राहु', en: '3rd House Rahu', symptomHi: 'संवाद कौशल को सत्यनिष्ठा के साथ जोड़ें', symptomEn: 'Use bold communication truthfully' },
      { key: 'rahu_4', hi: 'चतुर्थ भाव राहु', en: '4th House Rahu', symptomHi: 'मन को बार-बार भटकने से रोकें', symptomEn: 'Reduce mental clutter via daily quiet' },
      { key: 'rahu_5', hi: 'पंचम भाव राहु', en: '5th House Rahu', symptomHi: 'शिक्षा व सृजन में शॉर्टकट से बचें', symptomEn: 'Master fundamentals before scaling' },
      { key: 'rahu_6', hi: 'षष्ठ भाव राहु', en: '6th House Rahu', symptomHi: 'विरोधियों पर ध्यान की बजाय कर्म साधें', symptomEn: 'Focus energy on work rather than rivalry' },
      { key: 'rahu_7', hi: 'सप्तम भाव राहु', en: '7th House Rahu', symptomHi: 'रिश्तों में भ्रम मिटाकर स्पष्ट बात करें', symptomEn: 'Replace assumptions with honest dialogue' },
      { key: 'rahu_8', hi: 'अष्टम भाव राहु', en: '8th House Rahu', symptomHi: 'गोपनीय तनाव कम करने हेतु नियमित प्रार्थना', symptomEn: 'Release silent anxiety with calm prayer' },
      { key: 'rahu_9', hi: 'नवम भाव राहु', en: '9th House Rahu', symptomHi: 'श्रद्धा और तर्क का शांत संगम बनाएँ', symptomEn: 'Keep faith grounded in thoughtful ethics' },
      { key: 'rahu_10', hi: 'दशम भाव राहु', en: '10th House Rahu', symptomHi: 'बड़े अवसरों में नैतिक मानक न छोड़ें', symptomEn: 'Maintain strict integrity in big growth' },
      { key: 'rahu_11', hi: 'एकादश भाव राहु', en: '11th House Rahu', symptomHi: 'सही मित्र-मंडल और अनुशासित लक्ष्य चुनें', symptomEn: 'Choose trustworthy peers and clear goals' },
      { key: 'rahu_12', hi: 'द्वादश भाव राहु', en: '12th House Rahu', symptomHi: 'रात में स्क्रीन कम कर शांत विश्राम लें', symptomEn: 'Limit late screens for serene sleep' },
    ],
  },
  {
    slug: 'ketu_dasha',
    category: 'rahu_ketu_upay',
    planet: 'Ketu',
    severity: 'mild',
    nameHi: 'केतु दशा संतुलन',
    nameEn: 'Ketu Dasha Balancing',
    mantraHi: 'ॐ स्रां स्रीं स्रौं सः केतवे नमः',
    mantraEn: 'Om Sram Sreem Sraum Sah Ketave Namah',
    dayHi: 'मंगलवार एवं गुरुवार',
    dayEn: 'Tuesday & Thursday',
    cautionHi: 'केतु अंतर्ज्ञान और वैराग्य देता है; सांसारिक कर्तव्यों से जुड़े रहते हुए साधना करें।',
    cautionEn: 'Ketu deepens intuition; pair quiet reflection with steady engagement in daily duties.',
    contexts: [
      { key: 'ketu_lagna', hi: 'लग्न केतु प्रभाव', en: '1st House Ketu', symptomHi: 'अंतर्मुखता के बीच स्पष्ट आत्म-अभिव्यक्ति', symptomEn: 'Share inner thoughts gently with loved ones' },
      { key: 'ketu_2', hi: 'द्वितीय भाव केतु', en: '2nd House Ketu', symptomHi: 'वाणी में सरलता और बचत पर सजग ध्यान', symptomEn: 'Keep speech gentle and finances organized' },
      { key: 'ketu_3', hi: 'तृतीय भाव केतु', en: '3rd House Ketu', symptomHi: 'साहस को नियमित अभ्यास से निखारें', symptomEn: 'Channel quiet focus into steady craft' },
      { key: 'ketu_4', hi: 'चतुर्थ भाव केतु', en: '4th House Ketu', symptomHi: 'मन की शांति हेतु ध्यान और आभार', symptomEn: 'Cultivate contentment through daily thanks' },
      { key: 'ketu_5', hi: 'पंचम भाव केतु', en: '5th House Ketu', symptomHi: 'निर्णयों में अधिक संदेह से मुक्ति पाएँ', symptomEn: 'Act on calm logic after brief reflection' },
      { key: 'ketu_6', hi: 'षष्ठ भाव केतु', en: '6th House Ketu', symptomHi: 'सेवा और अनुशासन से बाधाएँ हल्की हों', symptomEn: 'Service and routine resolve small obstacles' },
      { key: 'ketu_7', hi: 'सप्तम भाव केतु', en: '7th House Ketu', symptomHi: 'साझेदारी में उपस्थिति और संवेदनशीलता रखें', symptomEn: 'Stay emotionally present with partners' },
      { key: 'ketu_8', hi: 'अष्टम भाव केतु', en: '8th House Ketu', symptomHi: 'शोध और साधना में गहरी एकाग्रता', symptomEn: 'Channel depth into study and calm breath' },
      { key: 'ketu_9', hi: 'नवम भाव केतु', en: '9th House Ketu', symptomHi: 'तीर्थ स्मरण और विनम्र स्वाध्याय से बल', symptomEn: 'Sacred learning nourishes steady faith' },
      { key: 'ketu_10', hi: 'दशम भाव केतु', en: '10th House Ketu', symptomHi: 'परिणाम की चिंता छोड़ कर्म पर ध्यान दें', symptomEn: 'Do steady work without anxious attachment' },
      { key: 'ketu_11', hi: 'एकादश भाव केतु', en: '11th House Ketu', symptomHi: 'सीमित पर सच्चे सहयोगियों का महत्व समझें', symptomEn: 'Value few sincere ties over wide crowds' },
      { key: 'ketu_12', hi: 'द्वादश भाव केतु', en: '12th House Ketu', symptomHi: 'मोक्षभाव की शांति को सेवा में लगाएँ', symptomEn: 'Express spiritual calm through helpful deeds' },
    ],
  },
  {
    slug: 'graha_shanti',
    category: 'graha_shanti',
    planet: 'Navagraha',
    severity: 'mild',
    nameHi: 'नवग्रह बल संवर्धन',
    nameEn: 'Navagraha Balance Upay',
    mantraHi: 'ॐ नवग्रहेभ्यो नमः',
    mantraEn: 'Om Navagrahebhyo Namah',
    dayHi: 'संबंधित ग्रह का वार',
    dayEn: 'Ruling Weekday',
    cautionHi: 'ग्रह-शांति के सरल सात्त्विक उपाय बिना रत्न के भी शुभ माने गए हैं; कोई रत्न बिना विद्वान परामर्श न पहनें।',
    cautionEn: 'Simple sattvic remedies need no gemstones; never wear gems without qualified consultation.',
    contexts: [
      { key: 'surya_weak', hi: 'निर्बल सूर्य संबल', en: 'Weak Sun Support', symptomHi: 'ऊर्जा और आत्मविश्वास में हल्की कमी', symptomEn: 'Low morning vitality or hesitant leadership' },
      { key: 'surya_ast', hi: 'अस्त सूर्य बल', en: 'Afflicted Sun Clarity', symptomHi: 'पहचान और नियमितता में सुधार की जरूरत', symptomEn: 'Need steadier dawn routine and focus' },
      { key: 'chandra_weak', hi: 'निर्बल चंद्र संबल', en: 'Weak Moon Support', symptomHi: 'भावुकता और एकाग्रता में उतार-चढ़ाव', symptomEn: 'Mood swings calling for soothing habits' },
      { key: 'mangal_weak', hi: 'निर्बल मंगल बल', en: 'Weak Mars Vitality', symptomHi: 'कार्य आरंभ में आलस्य या संकोच', symptomEn: 'Hesitation starting demanding projects' },
      { key: 'budh_weak', hi: 'निर्बल बुध संबल', en: 'Weak Mercury Clarity', symptomHi: 'संवाद व निर्णय में उलझन का अनुभव', symptomEn: 'Scattered focus in speech or paperwork' },
      { key: 'budh_ast', hi: 'अस्त बुध संतुलन', en: 'Combust Mercury Ease', symptomHi: 'विचारों को लिखकर व्यवस्थित करने की सीख', symptomEn: 'Written notes bring sharp mental clarity' },
      { key: 'guru_weak', hi: 'निर्बल गुरु संबल', en: 'Weak Jupiter Support', symptomHi: 'सही मार्गदर्शन व धैर्य की खोज', symptomEn: 'Seeking steady wisdom and long-term hope' },
      { key: 'shukra_weak', hi: 'निर्बल शुक्र संबल', en: 'Weak Venus Harmony', symptomHi: 'संबंधों में सौम्यता और कलात्मक शांति', symptomEn: 'Restoring gentleness, art, and comfort' },
      { key: 'shukra_ast', hi: 'अस्त शुक्र संतुलन', en: 'Combust Venus Ease', symptomHi: 'आभार और सौंदर्यबोध से प्रसन्नता', symptomEn: 'Gratitude rekindles warmth and grace' },
      { key: 'shani_weak', hi: 'निर्बल शनि संबल', en: 'Weak Saturn Steadiness', symptomHi: 'अनुशासन और समय प्रबंधन में सुधार', symptomEn: 'Strengthening follow-through and timing' },
      { key: 'navagraha_dasha', hi: 'महादशा संधि काल', en: 'Dasha Transition Ease', symptomHi: 'ग्रह-दशा परिवर्तन में धैर्य और प्रार्थना', symptomEn: 'Ease life transitions with steady prayer' },
      { key: 'retro_balance', hi: 'वक्री ग्रह सामंजस्य', en: 'Retrograde Planet Ease', symptomHi: 'पुराने अनुभवों से सीखकर आगे बढ़ना', symptomEn: 'Refining unfinished lessons with calm' },
    ],
  },
  {
    slug: 'papakartari_badhaka',
    category: 'papakartari_badhaka',
    planet: 'Dusthana & Badhaka',
    severity: 'moderate',
    nameHi: 'पापकर्तरी एवं बाधक शांति',
    nameEn: 'Papakartari & Badhaka Balance',
    mantraHi: 'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्। उर्वारुकमिव बन्धनान् मृत्योर्मुक्षीय मामृतात्॥',
    mantraEn: 'Om Tryambakam Yajamahe Sugandhim Pushtivardhanam. Urvarukamiva Bandhanan Mrityormukshiya Maamritat.',
    dayHi: 'सोमवार एवं गुरुवार',
    dayEn: 'Monday & Thursday',
    cautionHi: 'बाधक व त्रिक भावों की शांति धैर्य, क्षमा और सात्त्विक संकल्प से सहज रूप में फलित होती है।',
    cautionEn: 'Traditional mitigation for tough houses works best alongside patience, forgiveness, and clarity.',
    contexts: [
      { key: 'kartari_lagna', hi: 'लग्न पापकर्तरी योग', en: '1st House Papakartari', symptomHi: 'निर्णयों पर बाहरी दबाव महसूस होना', symptomEn: 'Feeling boxed in by external pressures' },
      { key: 'kartari_2', hi: 'द्वितीय भाव पापकर्तरी', en: '2nd House Papakartari', symptomHi: 'धन व पारिवारिक संवाद में सावधानी जरूरी', symptomEn: 'Keep words and budgets carefully guarded' },
      { key: 'kartari_4', hi: 'चतुर्थ भाव पापकर्तरी', en: '4th House Papakartari', symptomHi: 'मानसिक सुकून हेतु दैनिक मौन आवश्यक', symptomEn: 'Daily quiet protects inner peace' },
      { key: 'kartari_7', hi: 'सप्तम भाव पापकर्तरी', en: '7th House Papakartari', symptomHi: 'साझेदारी में तीसरे पक्ष के भ्रम से बचें', symptomEn: 'Shield partnerships from outside gossip' },
      { key: 'kartari_10', hi: 'दशम भाव पापकर्तरी', en: '10th House Papakartari', symptomHi: 'करियर में धैर्य और साक्ष्य आधारित कार्य', symptomEn: 'Document steady effort calmly at work' },
      { key: 'badhaka_char', hi: 'चर लग्न बाधक (एकादश)', en: 'Movable Ascendant Badhaka', symptomHi: 'त्वरित परिणाम की चाह में संयम रखें', symptomEn: 'Slow steady pacing softens goal delays' },
      { key: 'badhaka_sthir', hi: 'स्थिर लग्न बाधक (नवम)', en: 'Fixed Ascendant Badhaka', symptomHi: 'लचीले दृष्टिकोण से बाधाएँ आसान होंगी', symptomEn: 'Flexibility eases stubborn obstacles' },
      { key: 'badhaka_dwisw', hi: 'द्विस्वभाव बाधक (सप्तम)', en: 'Dual Ascendant Badhaka', symptomHi: 'साझेदारी में स्पष्ट अपेक्षाएँ रखें', symptomEn: 'Clear expectations dissolve friction' },
      { key: 'shashtha_viparit', hi: 'षष्ठ भाव संतुलन', en: '6th House Obstacle Ease', symptomHi: 'दैनिक सेवा और स्वास्थ्य अनुशासन सहायक', symptomEn: 'Routine care eases everyday hurdles' },
      { key: 'ashtama_viparit', hi: 'अष्टम भाव शांति', en: '8th House Calm Balance', symptomHi: 'अनपेक्षित बदलावों में आध्यात्मिक संबल', symptomEn: 'Faith steadies unexpected life turns' },
      { key: 'dwadasa_viparit', hi: 'द्वादश भाव शांति', en: '12th House Rest Balance', symptomHi: 'दान व क्षमा से मानसिक बोझ हल्का', symptomEn: 'Forgiveness and charity lighten burden' },
      { key: 'chandra_badhak', hi: 'गोचर बाधक चंद्र शुद्धि', en: 'Transit Badhaka Moon Ease', symptomHi: 'अल्पकालिक अवरोधों में शांत प्रतीक्षा', symptomEn: 'Wait calmly through brief transit dips' },
    ],
  },
];

// =========================================================================
// NUMEROLOGY DOSH & UPAY DATA (STRICTLY NUMEROLOGY — 600 UNIQUE ENTRIES)
// =========================================================================

const NUM_PLANETS: Record<number, { planetHi: string; planetEn: string; dayHi: string; dayEn: string; mantraHi: string; mantraEn: string }> = {
  1: { planetHi: 'सूर्य (1)', planetEn: 'Sun (1)', dayHi: 'रविवार', dayEn: 'Sunday', mantraHi: 'ॐ घृणि सूर्याय नमः', mantraEn: 'Om Ghrini Suryaya Namah' },
  2: { planetHi: 'चंद्र (2)', planetEn: 'Moon (2)', dayHi: 'सोमवार', dayEn: 'Monday', mantraHi: 'ॐ सोमाय नमः', mantraEn: 'Om Somaya Namah' },
  3: { planetHi: 'बृहस्पति (3)', planetEn: 'Jupiter (3)', dayHi: 'गुरुवार', dayEn: 'Thursday', mantraHi: 'ॐ बृं बृहस्पतये नमः', mantraEn: 'Om Brim Brihaspataye Namah' },
  4: { planetHi: 'राहु (4)', planetEn: 'Rahu (4)', dayHi: 'शनिवार', dayEn: 'Saturday', mantraHi: 'ॐ रां राहवे नमः', mantraEn: 'Om Ram Rahave Namah' },
  5: { planetHi: 'बुध (5)', planetEn: 'Mercury (5)', dayHi: 'बुधवार', dayEn: 'Wednesday', mantraHi: 'ॐ बुं बुधाय नमः', mantraEn: 'Om Bum Budhaya Namah' },
  6: { planetHi: 'शुक्र (6)', planetEn: 'Venus (6)', dayHi: 'शुक्रवार', dayEn: 'Friday', mantraHi: 'ॐ शुं शुक्राय नमः', mantraEn: 'Om Shum Shukraya Namah' },
  7: { planetHi: 'केतु (7)', planetEn: 'Ketu (7)', dayHi: 'मंगलवार', dayEn: 'Tuesday', mantraHi: 'ॐ केतवे नमः', mantraEn: 'Om Ketave Namah' },
  8: { planetHi: 'शनि (8)', planetEn: 'Saturn (8)', dayHi: 'शनिवार', dayEn: 'Saturday', mantraHi: 'ॐ शं शनैश्चराय नमः', mantraEn: 'Om Sham Shanaishcharaya Namah' },
  9: { planetHi: 'मंगल (9)', planetEn: 'Mars (9)', dayHi: 'मंगलवार', dayEn: 'Tuesday', mantraHi: 'ॐ अं अंगारकाय नमः', mantraEn: 'Om Am Angarakaya Namah' },
};

const NUM_MISSING_TRAITS: Record<number, { hi: string; en: string; remHi: string; remEn: string }> = {
  1: { hi: 'आत्मविश्वास व पहल शक्ति', en: 'Self-confidence & initiative', remHi: 'सूर्योदय पर ताम्र पात्र से जल अर्पण और स्वयं निर्णय अभ्यास', remEn: 'Offer morning water to the Sun and practice small independent decisions' },
  2: { hi: 'भावनात्मक सामंजस्य व संवेदनशीलता', en: 'Emotional harmony & empathy', remHi: 'सोमवार को श्वेत वस्तु दान और शांत सुनने का अभ्यास', remEn: 'Offer white charity on Mondays and practice empathetic listening' },
  3: { hi: 'रचनात्मकता, ज्ञान व स्पष्ट वाणी', en: 'Creativity, wisdom & expression', remHi: 'गुरुवार को हल्दी/पीले फल का दान और नियमित स्वाध्याय', remEn: 'Share yellow fruit/turmeric on Thursdays and read daily for 15 minutes' },
  4: { hi: 'अनुशासन, योजना व स्थिरता', en: 'Discipline, planning & structure', remHi: 'दैनिक लिखित कार्यसूची और शनिवार को स्वच्छता व सेवा', remEn: 'Use a written daily checklist and honor steady Saturday service' },
  5: { hi: 'संतुलन, लचीलापन व संवाद', en: 'Balance, adaptability & dialogue', remHi: 'बुधवार को हरी वस्तु दान और नियमित प्राणायाम', remEn: 'Offer green grains on Wednesdays and practice balanced breathwork' },
  6: { hi: 'आत्मीयता, सौंदर्यबोध व समर्पण', en: 'Warmth, aesthetics & family grace', remHi: 'शुक्रवार को आभार अभ्यास और साफ-सुथरे हल्के वस्त्र', remEn: 'Wear clean light attire and offer sincere thanks every Friday' },
  7: { hi: 'अंतर्ज्ञान, विश्लेषण व धैर्य', en: 'Intuition, research & reflection', remHi: 'प्रतिदिन 10 मिनट मौन ध्यान और आध्यात्मिक पाठ', remEn: 'Spend 10 quiet minutes daily in reflection and sacred reading' },
  8: { hi: 'धन-प्रबंधन, न्याय व परिश्रम', en: 'Financial stewardship & justice', remHi: 'शनिवार को जरूरतमंद की सहायता और मासिक बजट समीक्षा', remEn: 'Help someone in need on Saturdays and review budgets monthly' },
  9: { hi: 'साहस, करुणा व पूर्णता', en: 'Courage, compassion & completion', remHi: 'मंगलवार को हनुमान चालीसा पाठ और अधूरे कार्य पूरे करें', remEn: 'Recite Hanuman Chalisa on Tuesdays and finish pending tasks' },
};

const NUM_LIFE_AREAS: Array<{ key: string; hi: string; en: string }> = [
  { key: 'career', hi: 'करियर एवं नेतृत्व', en: 'Career & Leadership' },
  { key: 'finance', hi: 'धन एवं बचत', en: 'Finance & Savings' },
  { key: 'relationships', hi: 'संबंध एवं संवाद', en: 'Bonds & Dialogue' },
  { key: 'focus', hi: 'एकाग्रता एवं निर्णय', en: 'Focus & Decisions' },
  { key: 'confidence', hi: 'आत्मबल एवं अभिव्यक्ति', en: 'Confidence & Voice' },
  { key: 'discipline', hi: 'दिनचर्या एवं समय', en: 'Routine & Timing' },
  { key: 'learning', hi: 'शिक्षा एवं कौशल', en: 'Study & Skills' },
  { key: 'peace', hi: 'मनःशांति एवं संतुलन', en: 'Calm & Equilibrium' },
  { key: 'growth', hi: 'दीर्घकालिक उन्नति', en: 'Long-Term Growth' },
  { key: 'harmony', hi: 'सामाजिक सामंजस्य', en: 'Social Harmony' },
];

const KARMIC_COMPOUNDS: Array<{ num: string; root: number; hi: string; en: string; lessonHi: string; lessonEn: string }> = [
  { num: '13/4', root: 4, hi: 'कर्मिक संख्या 13/4', en: 'Karmic Debt 13/4', lessonHi: 'शॉर्टकट छोड़ परिश्रम व निरंतरता से सफलता', lessonEn: 'Trade shortcuts for patient, structured effort' },
  { num: '14/5', root: 5, hi: 'कर्मिक संख्या 14/5', en: 'Karmic Debt 14/5', lessonHi: 'स्वतंत्रता और आत्म-संयम का मधुर संतुलन', lessonEn: 'Balance freedom with calm moderation' },
  { num: '16/7', root: 7, hi: 'कर्मिक संख्या 16/7', en: 'Karmic Debt 16/7', lessonHi: 'अहं से परे विनम्रता व आत्म-जागृति', lessonEn: 'Humility and inner clarity beyond ego' },
  { num: '19/1', root: 1, hi: 'कर्मिक संख्या 19/1', en: 'Karmic Debt 19/1', lessonHi: 'स्वावलंबन के साथ दूसरों का सहयोग स्वीकारना', lessonEn: 'Blend independence with gracious teamwork' },
  { num: '26/8', root: 8, hi: 'यौगिक संख्या 26/8', en: 'Compound 26/8', lessonHi: 'साझेदारी और धन-प्रबंधन में पारदर्शिता', lessonEn: 'Keep clear ethics in partnerships and money' },
  { num: '28/1', root: 1, hi: 'यौगिक संख्या 28/1', en: 'Compound 28/1', lessonHi: 'धैर्य के साथ नए विश्वास व अनुबंध निर्माण', lessonEn: 'Build durable agreements with patient trust' },
  { num: '29/2', root: 2, hi: 'यौगिक संख्या 29/2', en: 'Compound 29/2', lessonHi: 'अत्यधिक भावनात्मक संवेदनशीलता को स्थिर करना', lessonEn: 'Ground deep sensitivity in calm verification' },
  { num: '18/9', root: 9, hi: 'यौगिक संख्या 18/9', en: 'Compound 18/9', lessonHi: 'संघर्ष ऊर्जा को सेवा और करुणा में ढालना', lessonEn: 'Transform intense drive into selfless service' },
  { num: '11/2', root: 2, hi: 'मास्टर संख्या 11/2', en: 'Master Vibration 11/2', lessonHi: 'तीव्र अंतर्ज्ञान को शांत व्यावहारिकता से जोड़ें', lessonEn: 'Anchor vivid intuition in steady routines' },
  { num: '22/4', root: 4, hi: 'मास्टर संख्या 22/4', en: 'Master Vibration 22/4', lessonHi: 'बड़े सपनों को छोटे दैनिक कदमों में बाँटें', lessonEn: 'Break grand visions into calm daily steps' },
];

interface FamilyPracticeSpec {
  daanHi: string;
  daanEn: string;
  stotraHi: string;
  stotraEn: string;
  vratHi: string;
  vratEn: string;
  sevaHi: string;
  sevaEn: string;
  altMantraHi: string;
  altMantraEn: string;
  japaNoteHi: string;
  japaNoteEn: string;
}

const ASTRO_FAMILY_PRACTICES: Record<string, FamilyPracticeSpec> = {
  mangal_dosh: {
    daanHi: 'मंगलवार को लाल मसूर, गुड़ और ताम्र सामग्री का सात्त्विक दान',
    daanEn: 'Offer red lentils, jaggery, and clean copper items on Tuesday',
    stotraHi: 'मंगल ऋणमोचन स्तोत्र एवं सुंदरकांड/हनुमान चालीसा पाठ',
    stotraEn: 'Recite Rinmochak Mangal Stotra and Hanuman Chalisa',
    vratHi: 'मंगलवार को नमक-रहित सात्त्विक अल्पाहार और मधुर संवाद व्रत',
    vratEn: 'Observe a light low-salt sattvic fast with gentle speech on Tuesday',
    sevaHi: 'बंदरों/पक्षियों को गुड़-चना अर्पण और बड़े-भाई या वरिष्ठों का सम्मान',
    sevaEn: 'Feed roasted gram with jaggery to birds and honor elder siblings',
    altMantraHi: 'ॐ क्रां क्रीं क्रौं सः भौमाय नमः',
    altMantraEn: 'Om Kram Kreem Kroum Sah Bhaumaya Namah',
    japaNoteHi: 'प्रातः लाल आसन पर बैठकर शांत स्वर में 108 बार',
    japaNoteEn: '108 calm repetitions at dawn facing silence with steady breath',
  },
  kaal_sarp: {
    daanHi: 'सोमवार/शनिवार को काले तिल, उड़द, कच्चा दूध और जौ का दान',
    daanEn: 'Donate black sesame, urad dal, milk, or barley on Mon/Sat',
    stotraHi: 'शिव पंचाक्षर स्तोत्र, महामृत्युंजय एवं नाग स्तोत्र पाठ',
    stotraEn: 'Recite Shiva Panchakshara, Mahamrityunjaya, or Naga Stotra',
    vratHi: 'सोमवार प्रदोष या नागपंचमी पर फलहार व सात्त्विक संयम',
    vratEn: 'Keep fruit-based sattvic restraint on Mondays and Pradosh',
    sevaHi: 'शिवलिंग पर जल-बेलपत्र अर्पण और बहते जल में जौ अर्पित कर प्रार्थना',
    sevaEn: 'Offer pure water and bilva leaves to Shiva with calm gratitude',
    altMantraHi: 'ॐ रां राहवे नमः · ॐ केतवे नमः',
    altMantraEn: 'Om Ram Rahave Namah · Om Ketave Namah',
    japaNoteHi: 'संध्या काल में रुद्राक्ष माला से एकाग्र 108 जप',
    japaNoteEn: '108 steady repetitions on Rudraksha beads at dusk',
  },
  pitra_dosh: {
    daanHi: 'अमावस्या को अन्न, तिल, जल, वस्त्र और पीपल के नीचे दीपदान',
    daanEn: 'Offer grains, sesame, water, and cloth on Amavasya',
    stotraHi: 'पितृ स्तोत्र, भगवद्गीता का सप्तम अध्याय व गायत्री पाठ',
    stotraEn: 'Recite Pitru Stotra, Gita Chapter 7, and Gayatri Mantra',
    vratHi: 'अमावस्या एवं रविवार को तामसिक आहार से दूरी और शांत स्मरण',
    vratEn: 'Keep calm sattvic meals and quiet remembrance on Amavasya',
    sevaHi: 'गाय, कौए व निर्धनों को भोजन एवं माता-पिता के चरण-वंदन की सेवा',
    sevaEn: 'Feed cows, crows, and the needy while honoring living elders',
    altMantraHi: 'ॐ श्री सर्व पितृ देवताभ्यो नमो नमः',
    altMantraEn: 'Om Shri Sarva Pitru Devatabhyo Namo Namah',
    japaNoteHi: 'सूर्योदय पर तांबे के लोटे से जल व तिल अर्पित कर स्मरण',
    japaNoteEn: 'Dawn water offering with a quiet pinch of sesame and thanks',
  },
  shani_sade_sati: {
    daanHi: 'शनिवार को सरसों का तेल, काला कंबल, उड़द और जूते-चप्पल का दान',
    daanEn: 'Donate mustard oil, warm blankets, black lentils, or footwear on Saturday',
    stotraHi: 'दशरथ कृत शनि स्तोत्र एवं हनुमान अष्टक का संध्या पाठ',
    stotraEn: 'Recite Dasharatha Shani Stotra and Hanuman Ashtak at dusk',
    vratHi: 'शनिवार को सादा सात्त्विक भोजन और सत्यनिष्ठ समय-पालन व्रत',
    vratEn: 'Eat simple sattvic meals and honor punctuality every Saturday',
    sevaHi: 'पीपल के पास तिल-तेल का दीप और श्रमिकों व वृद्धों की विनम्र सहायता',
    sevaEn: 'Light a sesame-oil lamp beneath a peepal tree and aid laborers',
    altMantraHi: 'ॐ प्रां प्रीं प्रौं सः शनैश्चराय नमः',
    altMantraEn: 'Om Pram Preem Proum Sah Shanaishcharaya Namah',
    japaNoteHi: 'संध्या के बाद नीले/साधारण आसन पर 108 धीमे जप',
    japaNoteEn: '108 slow, grounded repetitions after sunset on Saturdays',
  },
  guru_chandal: {
    daanHi: 'गुरुवार को चना दाल, हल्दी, पीले फल और धर्मग्रंथ/पुस्तक दान',
    daanEn: 'Share chana dal, turmeric, yellow fruit, and study books on Thursday',
    stotraHi: 'विष्णु सहस्रनाम, गुरु स्तोत्र एवं दक्षिणामूर्ति स्तोत्र पाठ',
    stotraEn: 'Recite Vishnu Sahasranama or Guru Dakshinamurthy Stotra',
    vratHi: 'गुरुवार को पीला सात्त्विक आहार और असत्य व शॉर्टकट से संयम',
    vratEn: 'Observe yellow sattvic fare and avoid shortcuts on Thursday',
    sevaHi: 'शिक्षकों, आचार्यों का सम्मान और विद्यार्थियों को कॉपी-पेन दान',
    sevaEn: 'Honor teachers and gift notebooks or pens to students',
    altMantraHi: 'ॐ ग्रां ग्रीं ग्रौं सः गुरवे नमः',
    altMantraEn: 'Om Gram Greem Groum Sah Gurave Namah',
    japaNoteHi: 'प्रातः केसर/चंदन तिलक के साथ 108 बार स्पष्ट उच्चारण',
    japaNoteEn: '108 clear repetitions at morning study time with calm mind',
  },
  grahan_dosh: {
    daanHi: 'रविवार को गेहूँ-गुड़ व सोमवार को चावल-दूध-शक्कर का दान',
    daanEn: 'Offer wheat & jaggery (Sun) or rice & milk (Mon) in charity',
    stotraHi: 'आदित्य हृदय स्तोत्र एवं शिव चालीसा का प्रातः-संध्या पाठ',
    stotraEn: 'Recite Aditya Hridaya Stotra and Shiva Chalisa daily',
    vratHi: 'पूर्णिमा-अमावस्या पर हल्का आहार, शीघ्र शयन व प्राणायाम नियम',
    vratEn: 'Keep light meals, early rest, and breathwork on Purnima/Amavasya',
    sevaHi: 'प्याऊ या पक्षियों के लिए स्वच्छ जल की व्यवस्था और माता-पिता की सेवा',
    sevaEn: 'Provide clean drinking water for travelers and birds',
    altMantraHi: 'ॐ आदित्याय विद्महे प्रभाकराय धीमहि',
    altMantraEn: 'Om Adityaya Vidmahe Prabhakaraya Dhimahi',
    japaNoteHi: 'प्रातः कोमल धूप में 21 या 108 बार शांत नाद के साथ',
    japaNoteEn: '21 or 108 unhurried repetitions in soft morning sunlight',
  },
  vish_dosh: {
    daanHi: 'सोमवार को सफेद वस्त्र, मिश्री, दही और साबुत चावल का दान',
    daanEn: 'Donate white rice, curd, mishri, or soft white cloth on Monday',
    stotraHi: 'चंद्रशेखर अष्टक, लिंगाष्टक एवं शिव तांडव/चालीसा पाठ',
    stotraEn: 'Recite Chandrashekhar Ashtakam or Shiva Lingashtakam',
    vratHi: 'सोमवार को शीतल सात्त्विक भोजन और रात्रि में मौन-विश्राम',
    vratEn: 'Choose soothing sattvic food and quiet evening wind-down Monday',
    sevaHi: 'शिव अभिषेक, बुजुर्गों से स्नेहपूर्ण संवाद और श्वेत पुष्प अर्पण',
    sevaEn: 'Offer cool water on Shiva, listen kindly to elders, share white flowers',
    altMantraHi: 'ॐ श्रां श्रीं श्रौं सः चंद्रमसे नमः',
    altMantraEn: 'Om Shram Shreem Shroum Sah Chandramase Namah',
    japaNoteHi: 'संध्या समय शांत मन से 108 बार शीतल श्वास के साथ',
    japaNoteEn: '108 gentle repetitions at twilight paired with slow exhalation',
  },
  angarak_dosh: {
    daanHi: 'मंगलवार को लाल वस्त्र, सतनाजा और मीठी बूंदी का प्रसाद वितरण',
    daanEn: 'Share seven-grain mix, sweet boondi, or red cloth on Tuesday',
    stotraHi: 'हनुमान बाहुक, संकटमोचन अष्टक एवं बजरंग बाण/चालीसा पाठ',
    stotraEn: 'Recite Sankatmochan Ashtak and calm Hanuman Chalisa',
    vratHi: 'मंगलवार को क्रोध-त्याग संकल्प, सादा भोजन और शीतल जल सेवन',
    vratEn: 'Observe anger-free speech, simple meals, and hydration on Tuesday',
    sevaHi: 'रक्तदान या असहाय जनों को शीतल जल-शर्बत सेवा में योगदान',
    sevaEn: 'Support water distribution or practical community aid safely',
    altMantraHi: 'ॐ हं हनुमते रुद्रात्मकाय हुं फट्',
    altMantraEn: 'Om Ham Hanumate Rudratmakaya Hum Phat',
    japaNoteHi: '108 बार स्थिर गति में जप और उसके बाद 2 मिनट शीतली श्वास',
    japaNoteEn: '108 steady repetitions followed by 2 minutes of cooling breath',
  },
  kemdrum_dosh: {
    daanHi: 'सोमवार/पूर्णिमा को दूध, सफेद तिल, चाँदी-सम श्वेत फल व मिठाई दान',
    daanEn: 'Share milk, white sesame, or white fruits on Monday and Purnima',
    stotraHi: 'अन्नपूर्णा स्तोत्र, दुर्गा सप्तश्लोकी व चंद्र कवच पाठ',
    stotraEn: 'Recite Annapurna Stotra or Devi Saptashloki for inner warmth',
    vratHi: 'पूर्णिमा पर संध्या दीप, हल्का आहार और आभार-डायरी लेखन',
    vratEn: 'Keep gentle Purnima lamp lighting, light food, and gratitude notes',
    sevaHi: 'अनाथ/वृद्धाश्रम में भोजन सहयोग और शंख/बेलपत्र से पूजा',
    sevaEn: 'Contribute meals at shelters and offer gentle family prayer',
    altMantraHi: 'ॐ ऐं क्लीं सोमाय नमः',
    altMantraEn: 'Om Aim Kleem Somaya Namah',
    japaNoteHi: 'रात्रि में चंद्रमा को देखकर शांत 27 या 108 बार स्मरण',
    japaNoteEn: '27 or 108 serene repetitions under calm evening sky',
  },
  daridra_shakata: {
    daanHi: 'शुक्रवार को खीर/मिश्री, पीला अनाज व स्वच्छ वस्त्र का दान',
    daanEn: 'Share kheer, rock sugar, yellow grain, or clean cloth on Friday',
    stotraHi: 'कनकधारा स्तोत्र, श्री सूक्त एवं नारायण कवच का पाठ',
    stotraEn: 'Recite Kanakadhara Stotra or Shri Suktam with gratitude',
    vratHi: 'शुक्रवार को अपव्यय संयम, साफ़-सुथरी दिनचर्या और आभार प्रार्थना',
    vratEn: 'Practice mindful spending restraint and clean living on Friday',
    sevaHi: 'मातृशक्ति एवं कन्याओं का सम्मान तथा जरूरतमंद छात्रों की मदद',
    sevaEn: 'Honor women and elders; aid deserving students quietly',
    altMantraHi: 'ॐ नमो भगवते वासुदेवाय',
    altMantraEn: 'Om Namo Bhagavate Vasudevaya',
    japaNoteHi: 'संध्या समय घी के दीप के पास एकाग्र 108 बार',
    japaNoteEn: '108 focused repetitions beside a small ghee lamp at dusk',
  },
  gandmool: {
    daanHi: 'जन्म-नक्षत्र दिवस पर सात अनाज, काला-हरा वस्त्र और तुलसी जल दान',
    daanEn: 'Donate seven grains, green/dark cloth, and pure water on birth star day',
    stotraHi: 'गणपति अथर्वशीर्ष, विष्णु स्तोत्र एवं महामृत्युंजय स्मरण',
    stotraEn: 'Recite Ganapati Atharvashirsha and Mahamrityunjaya Mantra',
    vratHi: 'बुधवार/शनिवार को सादा भोजन और व्यसनों व कटुता से दूरी',
    vratEn: 'Keep simple meals and kind speech on Wednesdays and Saturdays',
    sevaHi: 'गाय को हरा चारा, पक्षियों को बाजरा और नक्षत्र-वृक्ष का संरक्षण',
    sevaEn: 'Feed green fodder to cows, millet to birds, and nurture trees',
    altMantraHi: 'ॐ गं गणपतये नमः',
    altMantraEn: 'Om Gam Ganapataye Namah',
    japaNoteHi: 'प्रातः शुद्ध होकर शांत मन से 108 बार उच्चारण',
    japaNoteEn: '108 clean, unhurried repetitions right after morning bath',
  },
  rahu_dasha: {
    daanHi: 'शनिवार/बुधवार को जौ, नारियल, कंबल और नीले-काले वस्त्र का दान',
    daanEn: 'Donate barley, coconut, warm woolens, or dark cloth on Wed/Sat',
    stotraHi: 'दुर्गा चालीसा, राहु कवच एवं कालभैरव अष्टक का पाठ',
    stotraEn: 'Recite Durga Chalisa or Kalabhairav Ashtakam mindfully',
    vratHi: 'बुधवार को भ्रामक बातचीत व देर रात स्क्रीन से संयम',
    vratEn: 'Avoid gossip and late-night screen overuse on Wednesdays',
    sevaHi: 'स्वच्छता कर्मियों का सम्मान और पक्षियों के लिए सात अनाज रखना',
    sevaEn: 'Respect sanitation workers and place mixed grains for birds',
    altMantraHi: 'ॐ भ्रां भ्रीं भ्रौं सः राहवे नमः',
    altMantraEn: 'Om Bhram Bhreem Bhroum Sah Rahave Namah',
    japaNoteHi: 'सूर्यास्त के बाद एकांत में धीमी लय से 108 जप',
    japaNoteEn: '108 measured repetitions quietly after sunset',
  },
  ketu_dasha: {
    daanHi: 'मंगलवार/गुरुवार को तिल, दोरंगा कंबल, केला और अन्न का दान',
    daanEn: 'Offer sesame, two-toned blanket, bananas, or grains on Tue/Thu',
    stotraHi: 'गणेश स्तोत्र, केतु कवच व दत्तात्रेय स्मरण पाठ',
    stotraEn: 'Recite Sankata Nashana Ganesha Stotra and Dattatreya verse',
    vratHi: 'मंगलवार को सरल आहार, मौन चिंतन और अनावश्यक चिंता त्याग',
    vratEn: 'Observe light meals, brief silence, and non-attachment Tuesday',
    sevaHi: 'आवारा श्वानों को रोटी-दूध और वृद्ध साधकों को आवश्यक वस्तु देना',
    sevaEn: 'Feed gentle street dogs and assist elderly seekers respectfully',
    altMantraHi: 'ॐ गं गणपतये विघ्ननाशकाय नमः',
    altMantraEn: 'Om Gam Ganapataye Vighnanashakaya Namah',
    japaNoteHi: 'ब्रह्ममुहूर्त या प्रातः शांत श्वास के साथ 108 बार',
    japaNoteEn: '108 reflective repetitions during early morning stillness',
  },
  graha_shanti: {
    daanHi: 'संबंधित वार पर ग्रह के प्रिय रंग अनुसार अन्न, फल व जल का दान',
    daanEn: 'Offer planet-aligned grain, seasonal fruit, or water on its weekday',
    stotraHi: 'नवग्रह स्तोत्र (वेदव्यास कृत) व प्रातः संक्षिप्त शांति पाठ',
    stotraEn: 'Recite Veda Vyasa Navagraha Stotra and short peace invocation',
    vratHi: 'नियत वार पर हल्का सात्त्विक भोजन और एक बुरी आदत से संयम',
    vratEn: 'Keep light sattvic meals and pause one draining habit weekly',
    sevaHi: 'सूर्योदय सम्मान, तुलसी सेवा और परिवार के बड़ों का आशीर्वाद',
    sevaEn: 'Greet sunrise, care for sacred plants, and seek elders’ blessings',
    altMantraHi: 'ॐ सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः',
    altMantraEn: 'Om Sarve Bhavantu Sukhinah Sarve Santu Niramayah',
    japaNoteHi: 'नियमित दिनचर्या के साथ प्रतिदिन एक ही समय पर 108 जप',
    japaNoteEn: '108 consistent repetitions at the same calm hour daily',
  },
  papakartari_badhaka: {
    daanHi: 'सोमवार/गुरुवार को गुड़-चना, पीला-सफेद अन्न व दीपदान',
    daanEn: 'Offer jaggery, chickpea, pale grains, and a quiet oil lamp Mon/Thu',
    stotraHi: 'राम रक्षा स्तोत्र, दुर्गा कवच एवं विष्णु प्रार्थना पाठ',
    stotraEn: 'Recite Ram Raksha Stotra or Devi Kavach with steady faith',
    vratHi: 'गुरुवार को सात्त्विक आहार, क्षमा भाव और व्यर्थ बहस से संयम',
    vratEn: 'Keep sattvic food, forgiveness, and zero idle arguments Thursday',
    sevaHi: 'निर्धन रोगी की भोजन-सहायता और परिवार में आभार-संवाद',
    sevaEn: 'Offer meal support to recovering families and speak kindly at home',
    altMantraHi: 'ॐ श्रीं ह्रीं क्लीं कृष्णाय गोविंदाय नमः',
    altMantraEn: 'Om Shreem Hreem Kleem Krishnaya Govindaya Namah',
    japaNoteHi: 'संध्या आरती के साथ 54 या 108 बार एकाग्र उच्चारण',
    japaNoteEn: '54 or 108 steady repetitions after evening lamp lighting',
  },
};

const NUM_AREA_PRACTICES: Record<string, { hi: string; en: string }> = {
  career: { hi: 'सुबह पहले 20 मिनट प्राथमिकताएँ लिखकर कार्य प्रारंभ करें', en: 'Open each workday by writing top 3 calm priorities' },
  finance: { hi: 'सप्ताह में एक बार आय-व्यय की शांत समीक्षा और छोटी बचत करें', en: 'Do one calm weekly expense review and steady micro-saving' },
  relationships: { hi: 'महत्वपूर्ण चर्चा में बोलने से पहले 10 सेकंड शांत सुनें', en: 'Pause 10 seconds to listen deeply during tense talks' },
  focus: { hi: 'एक समय पर एक कार्य के 25 मिनट के शांत सत्र रखें', en: 'Use calm 25-minute single-task blocks with notes' },
  confidence: { hi: 'प्रतिदिन 3 पूर्ण हुए छोटे कार्यों का आभार सहित लेखन करें', en: 'Record 3 completed small wins daily to reinforce self-trust' },
  discipline: { hi: 'सोने और जागने का समय लगभग स्थिर रखकर दिनचर्या साधें', en: 'Keep sleep and wake windows steady within 30 minutes' },
  learning: { hi: 'रोज़ 15 मिनट निष्पक्ष स्वाध्याय या कौशल-अभ्यास के लिए सुरक्षित करें', en: 'Protect 15 distraction-free minutes daily for core study' },
  peace: { hi: 'संध्या में 10 धीमी नाड़ी-शोधन श्वास लेकर मन को हल्का करें', en: 'Take 10 slow alternate-nostril breaths each evening' },
  growth: { hi: 'मासिक लक्ष्य को 4 साप्ताहिक छोटे मापने योग्य कदमों में बाँटें', en: 'Break monthly ambitions into 4 calm weekly checkpoints' },
  harmony: { hi: 'प्रतिदिन एक व्यक्ति के प्रति सच्ची सराहना या धन्यवाद व्यक्त करें', en: 'Offer one sincere word of appreciation daily' },
};

const NUM_EXTRA_REMEDY_BY_DIGIT: Record<number, { hi: string; en: string; altMantraHi: string; altMantraEn: string }> = {
  1: { hi: 'ताम्र पात्र से सूर्योदय जल अर्पण और पिता/गुरु का सम्मान', en: 'Offer sunrise water in copper and honor mentors', altMantraHi: 'ॐ आदित्याय नमः', altMantraEn: 'Om Adityaya Namah' },
  2: { hi: 'सोमवार को दूध-चावल सेवा और शांत भावनात्मक लेखन', en: 'Offer milk-rice on Mondays and journal calmly', altMantraHi: 'ॐ नमः शिवाय', altMantraEn: 'Om Namah Shivaya' },
  3: { hi: 'गुरुवार को केसर/हल्दी तिलक और ज्ञान-पुस्तक दान', en: 'Apply a light turmeric tilak and gift books Thursday', altMantraHi: 'ॐ नमो भगवते वासुदेवाय', altMantraEn: 'Om Namo Bhagavate Vasudevaya' },
  4: { hi: 'शनिवार को सादगीपूर्ण स्वच्छता और कार्य-नोटबुक संभालना', en: 'Keep clean notebooks and honor steady Saturday order', altMantraHi: 'ॐ दुर्गायै नमः', altMantraEn: 'Om Durgayai Namah' },
  5: { hi: 'बुधवार को हरा साग/मूंग दान और 5 मिनट संतुलित श्वास', en: 'Share green moong Wednesday and practice even breathing', altMantraHi: 'ॐ श्री गणपतये नमः', altMantraEn: 'Om Shri Ganapataye Namah' },
  6: { hi: 'शुक्रवार को हल्के स्वच्छ वस्त्र और परिवार हेतु आभार प्रार्थना', en: 'Wear clean soft attire and share gratitude Friday', altMantraHi: 'ॐ श्री महालक्ष्म्यै नमः', altMantraEn: 'Om Shri Mahalakshmyai Namah' },
  7: { hi: 'मंगलवार को 10 मिनट मौन ध्यान और पक्षियों को दाना', en: 'Sit 10 minutes in calm silence and feed birds Tuesday', altMantraHi: 'ॐ महादेवाय नमः', altMantraEn: 'Om Mahadevaya Namah' },
  8: { hi: 'शनिवार को श्रमिक/वृद्ध सेवा और ऋण-बजट अनुशासन', en: 'Assist workers or elders and maintain fair budgets Sat', altMantraHi: 'ॐ हनुमते नमः', altMantraEn: 'Om Hanumate Namah' },
  9: { hi: 'मंगलवार को लाल मसूर/गुड़ दान और अधूरा काम पूर्ण करना', en: 'Share red lentils/jaggery Tue and close one open task', altMantraHi: 'ॐ श्री रामाय नमः', altMantraEn: 'Om Shri Ramaya Namah' },
};

export function buildDoshUpayCatalog(): DoshUpayEntrySeed[] {
  const entries: DoshUpayEntrySeed[] = [];

  // -------------------------------------------------------------------------
  // PART 1: 900 ASTROLOGY DOSH & UPAY ENTRIES (15 families × 12 contexts × 5 paths)
  // -------------------------------------------------------------------------
  for (const fam of ASTRO_FAMILIES) {
    const fp = ASTRO_FAMILY_PRACTICES[fam.slug] ?? ASTRO_FAMILY_PRACTICES.graha_shanti;
    for (let ci = 0; ci < fam.contexts.length; ci += 1) {
      const ctx = fam.contexts[ci];
      for (let ti = 0; ti < ASTRO_TRADITIONS.length; ti += 1) {
        const trad = ASTRO_TRADITIONS[ti];
        const entryKey = `DU_AST_${fam.slug.toUpperCase()}_${ctx.key.toUpperCase()}_${trad.key.toUpperCase()}`;
        let r1Hi = '';
        let r1En = '';
        let r2Hi = '';
        let r2En = '';
        let mantraHi = fam.mantraHi;
        let mantraEn = fam.mantraEn;

        const pathLensHi: Record<string, string> = {
          japa: 'ध्वनि व श्वास के माध्यम से',
          daan: 'विनम्र दान और सेवा द्वारा',
          vrat: 'सात्त्विक संयम व उपवास क्रम से',
          stotra: 'पारंपरिक स्तोत्र पाठ के सहारे',
          sattvic: 'दैनिक आचरण व धैर्य द्वारा',
        };
        const pathLensEn: Record<string, string> = {
          japa: 'best steadied via calm mantra rhythm',
          daan: 'softened through quiet charitable giving',
          vrat: 'balanced with light weekday restraint',
          stotra: 'anchored by steady sacred recitation',
          sattvic: 'eased through mindful daily conduct',
        };
        const cautionTagHi: Record<string, string> = {
          japa: 'जप सदैव शांत भाव और स्पष्ट उच्चारण से करें।',
          daan: 'दान निष्काम और अपनी सामर्थ्य के अनुरूप ही करें।',
          vrat: 'उपवास अपनी स्वास्थ्य क्षमता देखकर हल्का रखें।',
          stotra: 'पाठ नियमित समय पर एकाग्र मन से करना पर्याप्त है।',
          sattvic: 'छोटे दैनिक संयम बड़े आडंबर से अधिक शुभ होते हैं।',
        };
        const cautionTagEn: Record<string, string> = {
          japa: 'Keep chanting unhurried and comfortable.',
          daan: 'Give modestly according to your own means.',
          vrat: 'Keep any fast gentle and suited to your health.',
          stotra: 'Consistency matters more than recitation length.',
          sattvic: 'Small daily habits outweigh elaborate rituals.',
        };

        const isLunarGrahan = fam.slug === 'grahan_dosh' && ctx.key.startsWith('chandra_');
        const effectiveMantraHi = isLunarGrahan ? 'ॐ सोमाय नमः' : fam.mantraHi;
        const effectiveMantraEn = isLunarGrahan ? 'Om Somaya Namah' : fam.mantraEn;
        const effectiveAltMantraHi = isLunarGrahan ? 'ॐ श्रां श्रीं श्रौं सः चंद्रमसे नमः' : fp.altMantraHi;
        const effectiveAltMantraEn = isLunarGrahan ? 'Om Shram Shreem Shroum Sah Chandramase Namah' : fp.altMantraEn;

        if (trad.key === 'japa') {
          r1Hi = `${ctx.hi} हेतु: ${fp.japaNoteHi} — "${effectiveMantraHi}"`;
          r1En = `For ${ctx.en}: ${fp.japaNoteEn} — "${effectiveMantraEn}"`;
          r2Hi = `${fam.dayHi} को ${ctx.hi} (${ctx.symptomHi}) शांत रखने हेतु 11 मिनट मौन ध्यान`;
          r2En = `Hold 11 min quiet breath awareness on ${fam.dayEn} to ease ${ctx.en}`;
          mantraHi = effectiveMantraHi;
          mantraEn = effectiveMantraEn;
        } else if (trad.key === 'daan') {
          r1Hi = `${fp.daanHi} (${ctx.hi} की सौम्य शांति हेतु)`;
          r1En = `${fp.daanEn} (tailored for ${ctx.en})`;
          r2Hi = `${ctx.hi} के लिए: ${fp.sevaHi}`;
          r2En = `For ${ctx.en}: ${fp.sevaEn}`;
          mantraHi = effectiveAltMantraHi;
          mantraEn = effectiveAltMantraEn;
        } else if (trad.key === 'vrat') {
          r1Hi = `${fp.vratHi} (${ctx.hi} संतुलन संकल्प)`;
          r1En = `${fp.vratEn} (${ctx.en} discipline vow)`;
          r2Hi = `${fam.dayHi} संध्या में दीप जलाकर ${ctx.hi} — ${ctx.symptomHi} हेतु शांत प्रार्थना`;
          r2En = `Light a lamp at dusk on ${fam.dayEn} with a calm intention for ${ctx.en}`;
          mantraHi = effectiveMantraHi;
          mantraEn = effectiveMantraEn;
        } else if (trad.key === 'stotra') {
          r1Hi = `${fp.stotraHi} (${ctx.hi} में स्थिरता हेतु)`;
          r1En = `${fp.stotraEn} (for steadiness in ${ctx.en})`;
          r2Hi = `${ctx.hi} पाठ उपरांत "${effectiveAltMantraHi}" का 27 बार शांत स्मरण`;
          r2En = `After ${ctx.en} recitation, close with 27 calm repetitions of "${effectiveAltMantraEn}"`;
          mantraHi = effectiveAltMantraHi;
          mantraEn = effectiveAltMantraEn;
        } else {
          r1Hi = `${ctx.hi}: ${ctx.symptomHi} में संयम रखकर ${fp.vratHi}`;
          r1En = `${ctx.en}: pause impulsive reactions; ${fp.vratEn}`;
          r2Hi = `${ctx.hi} में सहज संतुलन हेतु: ${fp.sevaHi}`;
          r2En = `To ground ${ctx.en}: ${fp.sevaEn}`;
          mantraHi = ci % 2 === 0 ? effectiveMantraHi : effectiveAltMantraHi;
          mantraEn = ci % 2 === 0 ? effectiveMantraEn : effectiveAltMantraEn;
        }

        entries.push({
          entry_key: entryKey,
          discipline: 'astrology',
          category: fam.category,
          sub_topic: `${ctx.key}_${trad.key}`,
          severity_label: fam.severity,
          planet_or_number: fam.planet,
          name_hi: `${fam.nameHi} · ${ctx.hi} (${trad.labelHi})`,
          name_en: `${fam.nameEn} · ${ctx.en} (${trad.labelEn})`,
          summary_hi: `${ctx.hi} के संदर्भ में ${fam.nameHi} का प्रभाव धैर्य, सात्त्विक अनुशासन और ${trad.labelHi} (${pathLensHi[trad.key]}) से सहज रूप से संतुलित किया जाता है।`,
          summary_en: `For ${fam.nameEn} in ${ctx.en}, traditional Jyotish recommends gentle balance through patience and the ${trad.labelEn} (${pathLensEn[trad.key]}).`,
          symptom_hi: `${ctx.hi} में: ${ctx.symptomHi} — ${pathLensHi[trad.key]} संतुलन सहायक`,
          symptom_en: `In ${ctx.en}: ${ctx.symptomEn} — ${pathLensEn[trad.key]}`,
          remedy_1_hi: r1Hi,
          remedy_1_en: r1En,
          remedy_2_hi: r2Hi,
          remedy_2_en: r2En,
          mantra_hi: mantraHi,
          mantra_en: mantraEn,
          best_day_hi: fam.dayHi,
          best_day_en: fam.dayEn,
          caution_hi: `${fam.cautionHi} ${cautionTagHi[trad.key]}`,
          caution_en: `${fam.cautionEn} ${cautionTagEn[trad.key]}`,
          tags: ['astrology', 'dosh_upay', fam.category, ctx.key, trad.key],
          cooldown_days: 60,
          is_verified: 1,
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // PART 2: 600 NUMEROLOGY DOSH & UPAY ENTRIES (Zero Vastu terms)
  // -------------------------------------------------------------------------

  // 2A. Missing Numbers in Lo-Shu Grid (9 × 10 × 2 = 180)
  const missModes = [
    { key: 'daily', hi: 'दैनिक अभ्यास', en: 'Daily Practice' },
    { key: 'vibration', hi: 'अंक संतुलन', en: 'Vibration Harmony' },
  ];
  for (let n = 1; n <= 9; n += 1) {
    const p = NUM_PLANETS[n];
    const t = NUM_MISSING_TRAITS[n];
    const ex = NUM_EXTRA_REMEDY_BY_DIGIT[n];
    for (const area of NUM_LIFE_AREAS) {
      const ap = NUM_AREA_PRACTICES[area.key];
      for (const m of missModes) {
        const isDaily = m.key === 'daily';
        entries.push({
          entry_key: `DU_NUM_MISS_${n}_${area.key.toUpperCase()}_${m.key.toUpperCase()}`,
          discipline: 'numerology',
          category: 'missing_number',
          sub_topic: `missing_${n}_${area.key}_${m.key}`,
          severity_label: 'mild',
          planet_or_number: `Missing ${n} (${p.planetEn})`,
          name_hi: `लुप्त अंक ${n} · ${area.hi} (${m.hi})`,
          name_en: `Missing Number ${n} · ${area.en} (${m.en})`,
          summary_hi: `लो-शू ग्रिड में अंक ${n} न होने पर ${area.hi} (${m.hi}) में ${t.hi} को सचेत अभ्यास से मजबूत किया जाता है।`,
          summary_en: `When number ${n} is absent in the Lo-Shu grid, ${m.en.toLowerCase()} remedies cultivate ${t.en} for ${area.en}.`,
          symptom_hi: `${area.hi} (${m.hi}) में ${t.hi} की कमी का हल्का अनुभव`,
          symptom_en: `Subtle gap in ${t.en} within ${area.en} (${m.en})`,
          remedy_1_hi: isDaily
            ? `लुप्त अंक ${n} (${area.hi}): ${t.remHi}`
            : `अंक ${n} स्पंदन संतुलन (${area.hi}): ${ex.hi}`,
          remedy_1_en: isDaily
            ? `Missing ${n} (${area.en}): ${t.remEn}`
            : `Number ${n} harmony (${area.en}): ${ex.en}`,
          remedy_2_hi: isDaily
            ? `${area.hi} में ${p.planetHi} संबल हेतु: ${ap.hi}`
            : `${area.hi} की दैनिक लय हेतु: ${ap.hi} — ${p.dayHi} समीक्षा सहित`,
          remedy_2_en: isDaily
            ? `Build ${p.planetEn} support for ${area.en}: ${ap.en}`
            : `Anchor ${area.en} cadence (${m.en}): ${ap.en}, reviewed each ${p.dayEn}`,
          mantra_hi: isDaily ? p.mantraHi : ex.altMantraHi,
          mantra_en: isDaily ? p.mantraEn : ex.altMantraEn,
          best_day_hi: p.dayHi,
          best_day_en: p.dayEn,
          caution_hi: `अंक ${n} (${p.planetHi}) का अभाव कमी नहीं, बल्कि ${area.hi} में नई शक्ति सीखने का अवसर है।`,
          caution_en: `Missing ${n} (${p.planetEn}) is a growth opportunity for ${area.en}, never a permanent flaw.`,
          tags: ['numerology', 'dosh_upay', 'missing_number', `num_${n}`, area.key],
          cooldown_days: 60,
          is_verified: 1,
        });
      }
    }
  }

  // 2B. Repeating / Excess Numbers (9 × 10 = 90)
  for (let n = 1; n <= 9; n += 1) {
    const p = NUM_PLANETS[n];
    const t = NUM_MISSING_TRAITS[n];
    const ex = NUM_EXTRA_REMEDY_BY_DIGIT[n];
    for (const area of NUM_LIFE_AREAS) {
      const ap = NUM_AREA_PRACTICES[area.key];
      entries.push({
        entry_key: `DU_NUM_REPEAT_${n}_${area.key.toUpperCase()}`,
        discipline: 'numerology',
        category: 'repeating_number',
        sub_topic: `repeat_${n}_${area.key}`,
        severity_label: 'moderate',
        planet_or_number: `Excess ${n} (${p.planetEn})`,
        name_hi: `अधिक आवृत्ति अंक ${n} · ${area.hi}`,
        name_en: `Repeating Number ${n} · ${area.en}`,
        summary_hi: `जन्म-ग्रिड में अंक ${n} की अधिक पुनरावृत्ति होने पर ${area.hi} में संतुलन और संयम की आवश्यकता रहती है।`,
        summary_en: `Multiple occurrences of ${n} amplify ${p.planetEn} drive; calm pacing balances ${area.en}.`,
        symptom_hi: `${area.hi} में अंक ${n} (${t.hi}) का अतिरेक या जल्दबाजी`,
        symptom_en: `Over-intensified #${n} (${t.en}) affecting ${area.en}`,
        remedy_1_hi: `${area.hi} हेतु ${p.dayHi} को ${ex.hi} कर अतिरिक्त ${p.planetHi} ऊर्जा शांत रखें`,
        remedy_1_en: `For ${area.en}, calm excess ${p.planetEn} (${n}) drive on ${p.dayEn}: ${ex.en}`,
        remedy_2_hi: `अंक ${n} संयम (${area.hi}): ${ap.hi}`,
        remedy_2_en: `Ground repeating ${n} in ${area.en}: ${ap.en}`,
        mantra_hi: ex.altMantraHi,
        mantra_en: ex.altMantraEn,
        best_day_hi: p.dayHi,
        best_day_en: p.dayEn,
        caution_hi: `दोहराया गया अंक ${n} ${area.hi} में विशेष प्रतिभा देता है; धीमी गति इसे स्थिर शक्ति बनाती है।`,
        caution_en: `Repeating ${n} gives sharp focus in ${area.en} when balanced with patience and rest.`,
        tags: ['numerology', 'dosh_upay', 'repeating_number', `num_${n}`, area.key],
        cooldown_days: 60,
        is_verified: 1,
      });
    }
  }

  // 2C. Mulank–Bhagyank Friction Pairs (9 × 10 = 90)
  for (let m = 1; m <= 9; m += 1) {
    const p = NUM_PLANETS[m];
    const exM = NUM_EXTRA_REMEDY_BY_DIGIT[m];
    const frictionOffsets = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
    for (let i = 0; i < 10; i += 1) {
      const b = i < 9 ? ((m + frictionOffsets[i] - 1) % 9) + 1 : m;
      const pB = NUM_PLANETS[b];
      const area = NUM_LIFE_AREAS[i];
      const ap = NUM_AREA_PRACTICES[area.key];
      const labelHi = i === 9 ? `मूलांक ${m} - भाग्यांक ${b} (समान ऊर्जा अतिरेक)` : `मूलांक ${m} - भाग्यांक ${b} सामंजस्य`;
      const labelEn = i === 9 ? `Mulank ${m} - Bhagyank ${b} (Double Energy)` : `Mulank ${m} - Bhagyank ${b} Harmony`;
      entries.push({
        entry_key: `DU_NUM_PAIR_${m}_${b}_${area.key.toUpperCase()}`,
        discipline: 'numerology',
        category: 'mulank_bhagyank_pair',
        sub_topic: `pair_${m}_${b}_${area.key}`,
        severity_label: i % 2 === 0 ? 'moderate' : 'mild',
        planet_or_number: `M${m}-B${b}`,
        name_hi: `${labelHi} · ${area.hi}`,
        name_en: `${labelEn} · ${area.en}`,
        summary_hi: `मूलांक ${m} और भाग्यांक ${b} के बीच ${area.hi} में सहज तालमेल के लिए दोनों ग्रह-प्रवृत्तियों का संतुलन श्रेष्ठ रहता है।`,
        summary_en: `Aligning Driver ${m} and Conductor ${b} brings smoother rhythm across ${area.en}.`,
        symptom_hi: `मूलांक ${m}-भाग्यांक ${b}: ${area.hi} में आंतरिक इच्छा और बाहरी गति का अंतर`,
        symptom_en: `Driver ${m}/Conductor ${b}: subtle tug between instinct and destiny in ${area.en}`,
        remedy_1_hi: `मूलांक ${m}-भाग्यांक ${b} (${area.hi}): ${p.dayHi} और ${pB.dayHi} पर ${p.planetHi}–${pB.planetHi} तालमेल: ${exM.hi}`,
        remedy_1_en: `M${m}-B${b} (${area.en}): bridge ${p.planetEn} & ${pB.planetEn} on ${p.dayEn}/${pB.dayEn}: ${exM.en}`,
        remedy_2_hi: `मूलांक ${m}-भाग्यांक ${b} ${area.hi} संतुलन: ${ap.hi}`,
        remedy_2_en: `Harmonize M${m}-B${b} in ${area.en}: ${ap.en}`,
        mantra_hi: i % 2 === 0 ? p.mantraHi : pB.mantraHi,
        mantra_en: i % 2 === 0 ? p.mantraEn : pB.mantraEn,
        best_day_hi: `${p.dayHi} / ${pB.dayHi}`,
        best_day_en: `${p.dayEn} / ${pB.dayEn}`,
        caution_hi: `मूलांक ${m}–भाग्यांक ${b} की जोड़ी अशुभ नहीं होती; ${area.hi} में समन्वय इसकी शक्ति है।`,
        caution_en: `No Driver ${m}–Conductor ${b} pair is flawed; conscious balance unlocks strength in ${area.en}.`,
        tags: ['numerology', 'dosh_upay', 'mulank_bhagyank_pair', 'mulank_bhagyank', `m_${m}`, `b_${b}`],
        cooldown_days: 60,
        is_verified: 1,
      });
    }
  }

  // 2D. Karmic Debt & Compound Numbers (10 × 6 = 60)
  for (const kc of KARMIC_COMPOUNDS) {
    const p = NUM_PLANETS[kc.root];
    const ex = NUM_EXTRA_REMEDY_BY_DIGIT[kc.root];
    for (let i = 0; i < 6; i += 1) {
      const area = NUM_LIFE_AREAS[i];
      const ap = NUM_AREA_PRACTICES[area.key];
      entries.push({
        entry_key: `DU_NUM_KARMIC_${kc.num.replace('/', '_')}_${area.key.toUpperCase()}`,
        discipline: 'numerology',
        category: 'karmic_compound',
        sub_topic: `karmic_${kc.num.replace('/', '_')}_${area.key}`,
        severity_label: 'focused',
        planet_or_number: kc.num,
        name_hi: `${kc.hi} · ${area.hi}`,
        name_en: `${kc.en} · ${area.en}`,
        summary_hi: `${kc.hi} का संदेश ${area.hi} में "${kc.lessonHi}" का अनुशासन सिखाना है।`,
        summary_en: `${kc.en} invites one focused lesson in ${area.en}: ${kc.lessonEn}.`,
        symptom_hi: `${kc.num}: ${area.hi} में "${kc.lessonHi}" की सीख बार-बार आना`,
        symptom_en: `${kc.num}: recurring lessons in ${area.en} until steady balance matures`,
        remedy_1_hi: `${kc.num} (${area.hi}): ${kc.lessonHi} को ${p.dayHi} के संकल्प से साधें`,
        remedy_1_en: `${kc.num} (${area.en}): practice "${kc.lessonEn}" with a ${p.dayEn} vow`,
        remedy_2_hi: `${kc.num} हेतु ${ap.hi} एवं ${ex.hi}`,
        remedy_2_en: `For ${kc.num} in ${area.en}: ${ap.en}; also ${ex.en.toLowerCase()}`,
        mantra_hi: i % 2 === 0 ? p.mantraHi : ex.altMantraHi,
        mantra_en: i % 2 === 0 ? p.mantraEn : ex.altMantraEn,
        best_day_hi: p.dayHi,
        best_day_en: p.dayEn,
        caution_hi: `${kc.hi} भय के लिए नहीं, बल्कि ${area.hi} में आत्म-परिष्कार और परिपक्वता के लिए होती है।`,
        caution_en: `${kc.en} guides maturity in ${area.en}, never punishment or fear.`,
        tags: ['numerology', 'dosh_upay', 'karmic_compound', 'karmic_number', `compound_${kc.num.replace('/', '_')}`],
        cooldown_days: 60,
        is_verified: 1,
      });
    }
  }

  // 2E. Name & Signature Vibration Imbalance (9 × 10 = 90)
  for (let n = 1; n <= 9; n += 1) {
    const p = NUM_PLANETS[n];
    const ex = NUM_EXTRA_REMEDY_BY_DIGIT[n];
    for (const area of NUM_LIFE_AREAS) {
      const ap = NUM_AREA_PRACTICES[area.key];
      entries.push({
        entry_key: `DU_NUM_NAME_${n}_${area.key.toUpperCase()}`,
        discipline: 'numerology',
        category: 'name_signature_balance',
        sub_topic: `name_${n}_${area.key}`,
        severity_label: 'mild',
        planet_or_number: `Name Vibration ${n}`,
        name_hi: `नामांक ${n} असंतुलन · ${area.hi}`,
        name_en: `Name Vibration ${n} Balance · ${area.en}`,
        summary_hi: `यदि नामांक ${n} आपके मूलांक से सामंजस्य नहीं रखता, तो ${area.hi} में सरल वर्तनी-ध्यान और सात्त्विक अभ्यास सहायक होते हैं।`,
        summary_en: `When Name Number ${n} creates subtle friction in ${area.en}, calm affirmation and signature review support harmony.`,
        symptom_hi: `नामांक ${n}: ${area.hi} में प्रयास के बावजूद पहचान मिलने में विलंब`,
        symptom_en: `Name ${n}: delayed visibility despite steady work in ${area.en}`,
        remedy_1_hi: `नामांक ${n} (${area.hi}) हेतु स्पष्ट, ऊपर उठते हस्ताक्षर और ${ex.hi}`,
        remedy_1_en: `Name ${n} (${area.en}): keep signature clear & rising; ${ex.en}`,
        remedy_2_hi: `नामांक ${n} ${area.hi} क्रम: ${ap.hi}`,
        remedy_2_en: `Align Name ${n} for ${area.en}: ${ap.en}`,
        mantra_hi: p.mantraHi,
        mantra_en: p.mantraEn,
        best_day_hi: p.dayHi,
        best_day_en: p.dayEn,
        caution_hi: `नामांक ${n} हेतु कानूनी नाम बदलने से पहले शांत समीक्षा करें; ${area.hi} में नियमितता पहले साधें।`,
        caution_en: `Before editing legal spelling for Name ${n}, ground ${area.en} with steady clarity first.`,
        tags: ['numerology', 'dosh_upay', 'name_signature_balance', 'name_vibration', `num_${n}`, area.key],
        cooldown_days: 60,
        is_verified: 1,
      });
    }
  }

  // 2F. Personal Year & Daily Vibration Friction (9 × 10 = 90)
  for (let py = 1; py <= 9; py += 1) {
    const p = NUM_PLANETS[py];
    const ex = NUM_EXTRA_REMEDY_BY_DIGIT[py];
    for (const area of NUM_LIFE_AREAS) {
      const ap = NUM_AREA_PRACTICES[area.key];
      entries.push({
        entry_key: `DU_NUM_PYEAR_${py}_${area.key.toUpperCase()}`,
        discipline: 'numerology',
        category: 'personal_year_balance',
        sub_topic: `py_${py}_${area.key}`,
        severity_label: 'mild',
        planet_or_number: `Personal Year ${py}`,
        name_hi: `व्यक्तिगत वर्ष ${py} संतुलन · ${area.hi}`,
        name_en: `Personal Year ${py} Balance · ${area.en}`,
        summary_hi: `व्यक्तिगत वर्ष ${py} के चक्र में ${area.hi} के लिए ${p.planetHi} के अनुरूप शांत रणनीति अपनाना सर्वोत्तम रहता है।`,
        summary_en: `During Personal Year ${py}, pacing ${area.en} with ${p.planetEn}'s natural rhythm eases friction.`,
        symptom_hi: `वर्ष ${py}: ${area.hi} में समय से पहले या बहुत धीमी प्रतिक्रिया की चुनौती`,
        symptom_en: `Personal Year ${py}: timing mismatch in ${area.en} when pushing against the cycle`,
        remedy_1_hi: `वर्ष ${py} (${area.hi}) समीक्षा: प्रत्येक ${p.dayHi} को ${ap.hi}`,
        remedy_1_en: `Year ${py} (${area.en}) cadence: each ${p.dayEn}, ${ap.en.toLowerCase()}`,
        remedy_2_hi: `वर्ष ${py} संबल: ${ex.hi} — ${area.hi} में 90-दिवस लक्ष्य योजना सहित`,
        remedy_2_en: `Year ${py} support: ${ex.en} paired with calm 90-day ${area.en} goals`,
        mantra_hi: ex.altMantraHi,
        mantra_en: ex.altMantraEn,
        best_day_hi: p.dayHi,
        best_day_en: p.dayEn,
        caution_hi: `व्यक्तिगत वर्ष ${py} का अपना शुभ उद्देश्य होता है; ${area.hi} में प्रवाह के साथ चलना सरल उपाय है।`,
        caution_en: `Personal Year ${py} carries its own gift; flowing gently steadies ${area.en}.`,
        tags: ['numerology', 'dosh_upay', 'personal_year_balance', 'personal_year', `py_${py}`, area.key],
        cooldown_days: 60,
        is_verified: 1,
      });
    }
  }

  return entries;
}
