import type { BackdropSceneKey } from './expandedVideoTemplates';

export type DoshVastuExpansionSlug = 'dosh_upay' | 'vastu';
export type DoshVastuTemplateId = `du_${string}` | `vs_${string}`;

type DeityKey = 'ganesh' | 'laxmi' | 'hanuman' | 'vishnu' | 'brahma' | 'shera_wali';
type FrameStyle =
  | 'temple_toran'
  | 'nakshatra_chakra'
  | 'sacred_yantra'
  | 'surya_chandra'
  | 'navagraha_stars'
  | 'editorial_luxe';

interface DeityMeta {
  key: DeityKey;
  shortName: string;
  title: string;
  hindiShort: string;
  hindiName: string;
}

const DEITIES: DeityMeta[] = [
  { key: 'ganesh', shortName: 'Ganesh', title: 'Lord Ganesh Ji', hindiShort: 'गणेश', hindiName: 'श्री गणेश जी' },
  { key: 'laxmi', shortName: 'Mahalaxmi', title: 'Goddess Lakshmi Mata', hindiShort: 'महालक्ष्मी', hindiName: 'माँ महालक्ष्मी' },
  { key: 'hanuman', shortName: 'Hanuman', title: 'Lord Hanuman Ji', hindiShort: 'हनुमान', hindiName: 'श्री हनुमान जी' },
  { key: 'vishnu', shortName: 'Narayan', title: 'Lord Vishnu Ji', hindiShort: 'नारायण', hindiName: 'श्री विष्णु जी' },
  { key: 'brahma', shortName: 'Brahma', title: 'Lord Brahma Ji', hindiShort: 'ब्रह्मा', hindiName: 'श्री ब्रह्मा जी' },
  { key: 'shera_wali', shortName: 'Shera Wali', title: 'Shera Wali Mata', hindiShort: 'शेरा वाली', hindiName: 'शेरा वाली माता' },
];

const VASTU_CENTERPIECES: Record<DeityKey, Omit<DeityMeta, 'key'>> = {
  ganesh: { shortName: 'Compass', title: 'Vastu Compass Rose', hindiShort: 'दिशा चक्र', hindiName: 'वास्तु दिशा चक्र' },
  laxmi: { shortName: 'Water Urli', title: 'Lotus Water Urli', hindiShort: 'जल उरली', hindiName: 'कमल जल उरली' },
  hanuman: { shortName: 'Brass Diya', title: 'Brass Diya & Kalash', hindiShort: 'दीप कलश', hindiName: 'पीतल दीप एवं कलश' },
  vishnu: { shortName: 'Entrance', title: 'Sandstone Entrance Arch', hindiShort: 'प्रवेश द्वार', hindiName: 'मुख्य प्रवेश द्वार' },
  brahma: { shortName: 'Courtyard', title: 'Courtyard Grid Model', hindiShort: 'प्रांगण ग्रिड', hindiName: 'प्रांगण वास्तु ग्रिड' },
  shera_wali: { shortName: 'Tulsi', title: 'Sacred Tulsi Planter', hindiShort: 'तुलसी कुंड', hindiName: 'पवित्र तुलसी कुंड' },
};

function getPackVisualMeta(slug: DoshVastuExpansionSlug, deity: DeityMeta): DeityMeta {
  if (slug === 'vastu') {
    return { key: deity.key, ...VASTU_CENTERPIECES[deity.key] };
  }
  return deity;
}

interface BackdropMeta {
  key: BackdropSceneKey;
  label: string;
  hindiLabel: string;
  isLightTheme: boolean;
}

interface PaletteStyle {
  slug: string;
  label: string;
  hindiLabel: string;
  frameStyle: FrameStyle;
  cardRadius: number;
  borderWidth: number;
  feeling: string;
  bgPrimary: string;
  bgSecondary: string;
  bgTertiary: string;
  surfaceCard: string;
  surfaceCardOpacity: number;
  surfaceInfoCard: string;
  borderPrimary: string;
  borderSecondary: string;
  accent: string;
  accentHighlight: string;
  accentMuted: string;
  textHeading: string;
  textBody: string;
  textMuted: string;
  numberBadgeBg: string;
  numberBadgeText: string;
  badgeBg: string;
  badgeText: string;
  particlePrimary: string;
  particleSecondary: string;
  subtitleText: string;
  subtitleOutline: string;
  subtitleBoxBg: string;
  isLightTheme: boolean;
}

interface ExpansionPackConfig {
  slug: DoshVastuExpansionSlug;
  prefix: 'du' | 'vs';
  brandLabel: string;
  brandHindi: string;
  backdrops: BackdropMeta[]; // 12 light + 12 dark = 24
  lightStyles: PaletteStyle[]; // 2 curated light styles -> 12 * 6 * 2 = 144
  darkStyles: PaletteStyle[]; // 2 curated dark styles -> 12 * 6 * 2 = 144
  flagshipLight: PaletteStyle; // 6 flagship light -> 150 light total
  flagshipDark: PaletteStyle; // 6 flagship dark -> 150 dark total
}

/**
 * 24 Dosh & Upay + 24 Vastu exclusive backdrops -> 300 designs each (150L + 150D, 50/deity).
 * Formula: 24 backdrops × 6 deities × 2 styles = 288 + 12 signature flagship editions = 300 per brand.
 */
const DOSH_VASTU_PACKS: ExpansionPackConfig[] = [
  // =========================================================================
  // BRAND 10: DOSH & UPAY — Sacred Navagraha & Remedy Sanctum (24 backdrops)
  // =========================================================================
  {
    slug: 'dosh_upay',
    prefix: 'du',
    brandLabel: 'Dosh & Upay',
    brandHindi: 'दोष एवं उपाय',
    backdrops: [
      { key: 'du_lt_havan_ivory', label: 'Havan Ivory', hindiLabel: 'हवन आइवरी', isLightTheme: true },
      { key: 'du_lt_copper_sanctum', label: 'Copper Sanctum', hindiLabel: 'ताम्र गर्भगृह', isLightTheme: true },
      { key: 'du_lt_saffron_marble', label: 'Saffron Marble', hindiLabel: 'केसर संगमरमर', isLightTheme: true },
      { key: 'du_lt_rudraksha_silk', label: 'Rudraksha Silk', hindiLabel: 'रुद्राक्ष रेशम', isLightTheme: true },
      { key: 'du_lt_sandal_courtyard', label: 'Sandal Courtyard', hindiLabel: 'चंदन प्रांगण', isLightTheme: true },
      { key: 'du_lt_navagraha_pearl', label: 'Navagraha Pearl', hindiLabel: 'नवग्रह मोती', isLightTheme: true },
      { key: 'du_lt_amber_brass', label: 'Amber Brass', hindiLabel: 'अम्बर पीतल', isLightTheme: true },
      { key: 'du_lt_lotus_mist', label: 'Lotus Mist', hindiLabel: 'कमल धुंध', isLightTheme: true },
      { key: 'du_lt_jade_sanctum', label: 'Jade Sanctum', hindiLabel: 'पन्ना गर्भ', isLightTheme: true },
      { key: 'du_lt_quartz_altar', label: 'Quartz Altar', hindiLabel: 'स्फटिक वेदी', isLightTheme: true },
      { key: 'du_lt_turmeric_dawn', label: 'Turmeric Dawn', hindiLabel: 'हरिद्रा प्रभात', isLightTheme: true },
      { key: 'du_lt_camphor_glow', label: 'Camphor Glow', hindiLabel: 'कपूर आभा', isLightTheme: true },
      { key: 'du_dk_havan_ember', label: 'Havan Ember', hindiLabel: 'हवन अंगार', isLightTheme: false },
      { key: 'du_dk_shani_indigo', label: 'Shani Indigo', hindiLabel: 'शनि नील', isLightTheme: false },
      { key: 'du_dk_navagraha_bronze', label: 'Navagraha Bronze', hindiLabel: 'नवग्रह कांस्य', isLightTheme: false },
      { key: 'du_dk_eclipse_obsidian', label: 'Eclipse Obsidian', hindiLabel: 'ग्रहण कृष्ण', isLightTheme: false },
      { key: 'du_dk_mangal_garnet', label: 'Mangal Garnet', hindiLabel: 'मंगल माणिक', isLightTheme: false },
      { key: 'du_dk_rahu_emerald', label: 'Rahu Emerald', hindiLabel: 'राहु पन्ना', isLightTheme: false },
      { key: 'du_dk_amethyst_yantra', label: 'Amethyst Yantra', hindiLabel: 'जमुनी यंत्र', isLightTheme: false },
      { key: 'du_dk_diya_sanctum', label: 'Diya Sanctum', hindiLabel: 'दीप गर्भगृह', isLightTheme: false },
      { key: 'du_dk_kalash_twilight', label: 'Kalash Twilight', hindiLabel: 'कलश संध्या', isLightTheme: false },
      { key: 'du_dk_ketu_smoky', label: 'Ketu Smoky', hindiLabel: 'केतु धूम्र', isLightTheme: false },
      { key: 'du_dk_guru_amber', label: 'Guru Amber', hindiLabel: 'गुरु अम्बर', isLightTheme: false },
      { key: 'du_dk_pitra_moonlight', label: 'Pitra Moonlight', hindiLabel: 'पितृ चंद्र', isLightTheme: false },
    ],
    lightStyles: [
      {
        slug: 'havan_gold',
        label: 'Havan Gold',
        hindiLabel: 'हवन स्वर्ण',
        frameStyle: 'temple_toran',
        cardRadius: 20,
        borderWidth: 2.2,
        feeling: 'Purifying, calm, classical Vedic remedy authority',
        bgPrimary: '#FAF3E6', bgSecondary: '#FFFDF8', bgTertiary: '#EFE0C4',
        surfaceCard: '#FFFDF9', surfaceCardOpacity: 0.95, surfaceInfoCard: '#FAF0DC',
        borderPrimary: '#B86E22', borderSecondary: '#7D4612',
        accent: '#BE6E1C', accentHighlight: '#F5D37E', accentMuted: '#8B5924',
        textHeading: '#34160A', textBody: '#25140C', textMuted: '#6A3A1B',
        numberBadgeBg: '#7E2B14', numberBadgeText: '#FFF4D2',
        badgeBg: '#8F3116', badgeText: '#FFF7DF',
        particlePrimary: '#FFE59E', particleSecondary: '#E3A43B',
        subtitleText: '#FFF9EC', subtitleOutline: '#2A1208', subtitleBoxBg: '#2A1208',
        isLightTheme: true,
      },
      {
        slug: 'copper_ivory',
        label: 'Copper Ivory',
        hindiLabel: 'ताम्र आइवरी',
        frameStyle: 'navagraha_stars',
        cardRadius: 22,
        borderWidth: 2.0,
        feeling: 'Grounding, reassuring, non-fearful planetary guidance',
        bgPrimary: '#F7EFE8', bgSecondary: '#FFFCFA', bgTertiary: '#EAD8C9',
        surfaceCard: '#FFFDFA', surfaceCardOpacity: 0.95, surfaceInfoCard: '#F5EAE0',
        borderPrimary: '#9E4D2B', borderSecondary: '#682D16',
        accent: '#A9522C', accentHighlight: '#EBC28E', accentMuted: '#7C4830',
        textHeading: '#2E1410', textBody: '#241310', textMuted: '#663424',
        numberBadgeBg: '#6E261A', numberBadgeText: '#FFF2DE',
        badgeBg: '#7E2B1E', badgeText: '#FFF5E4',
        particlePrimary: '#FFDDB8', particleSecondary: '#D88D56',
        subtitleText: '#FFF8F2', subtitleOutline: '#240E0C', subtitleBoxBg: '#240E0C',
        isLightTheme: true,
      },
    ],
    darkStyles: [
      {
        slug: 'navagraha_obsidian',
        label: 'Navagraha Obsidian',
        hindiLabel: 'नवग्रह कृष्ण',
        frameStyle: 'navagraha_stars',
        cardRadius: 20,
        borderWidth: 2.2,
        feeling: 'Reverent, focused, authoritative remedy broadcast',
        bgPrimary: '#0E0B14', bgSecondary: '#1B1426', bgTertiary: '#2A1F3B',
        surfaceCard: '#14101D', surfaceCardOpacity: 0.90, surfaceInfoCard: '#1F182C',
        borderPrimary: '#E3B452', borderSecondary: '#8F6B24',
        accent: '#F0C562', accentHighlight: '#FFF0B8', accentMuted: '#B89E68',
        textHeading: '#FFF3CE', textBody: '#F4F1FA', textMuted: '#C9BBD8',
        numberBadgeBg: '#5C221A', numberBadgeText: '#FFEFA8',
        badgeBg: '#7D2E1D', badgeText: '#FFF6D8',
        particlePrimary: '#FFE7A3', particleSecondary: '#D89E54',
        subtitleText: '#FFFDF5', subtitleOutline: '#0A0710', subtitleBoxBg: '#0A0710',
        isLightTheme: false,
      },
      {
        slug: 'shani_bronze',
        label: 'Shani Bronze',
        hindiLabel: 'शनि कांस्य',
        frameStyle: 'sacred_yantra',
        cardRadius: 18,
        borderWidth: 2.1,
        feeling: 'Protective, serene, deep indigo sanctuary contrast',
        bgPrimary: '#0A1224', bgSecondary: '#13203D', bgTertiary: '#1F3159',
        surfaceCard: '#0E1830', surfaceCardOpacity: 0.90, surfaceInfoCard: '#172546',
        borderPrimary: '#DFB158', borderSecondary: '#8A6724',
        accent: '#EDBF63', accentHighlight: '#FFF0BC', accentMuted: '#AE9D72',
        textHeading: '#FFF4D4', textBody: '#F0F4FC', textMuted: '#B9C8E4',
        numberBadgeBg: '#1C305E', numberBadgeText: '#FFF0B2',
        badgeBg: '#6B2F1D', badgeText: '#FFF6DC',
        particlePrimary: '#FFE6A8', particleSecondary: '#98B8F2',
        subtitleText: '#FFFDF5', subtitleOutline: '#070D1B', subtitleBoxBg: '#070D1B',
        isLightTheme: false,
      },
    ],
    flagshipLight: {
      slug: 'sankalp_ivory',
      label: 'Sankalp Ivory',
      hindiLabel: 'संकल्प आइवरी',
      frameStyle: 'editorial_luxe',
      cardRadius: 22,
      borderWidth: 2.3,
      feeling: 'Flagship serene ivory sanctum with antique brass framing',
      bgPrimary: '#FBF5EA', bgSecondary: '#FFFDF9', bgTertiary: '#F0E2C8',
      surfaceCard: '#FFFDF9', surfaceCardOpacity: 0.96, surfaceInfoCard: '#F9EFDC',
      borderPrimary: '#B87A1E', borderSecondary: '#7E5110',
      accent: '#C4811E', accentHighlight: '#F7D782', accentMuted: '#8B6224',
      textHeading: '#2F1508', textBody: '#22130B', textMuted: '#653D18',
      numberBadgeBg: '#7A2512', numberBadgeText: '#FFF5D2',
      badgeBg: '#8A2B14', badgeText: '#FFF7DE',
      particlePrimary: '#FFEBA8', particleSecondary: '#E6AF48',
      subtitleText: '#FFF9EC', subtitleOutline: '#261107', subtitleBoxBg: '#261107',
      isLightTheme: true,
    },
    flagshipDark: {
      slug: 'mahashanti_gold',
      label: 'Mahashanti Gold',
      hindiLabel: 'महाशांति स्वर्ण',
      frameStyle: 'temple_toran',
      cardRadius: 22,
      borderWidth: 2.4,
      feeling: 'Flagship temple-ember darkness with luminous gold clarity',
      bgPrimary: '#1A0B0A', bgSecondary: '#2D1412', bgTertiary: '#421F1B',
      surfaceCard: '#220F0E', surfaceCardOpacity: 0.90, surfaceInfoCard: '#321714',
      borderPrimary: '#EBB852', borderSecondary: '#966D20',
      accent: '#F5C968', accentHighlight: '#FFF2C4', accentMuted: '#C99E58',
      textHeading: '#FFF3CE', textBody: '#FAF2EC', textMuted: '#DFC0B4',
      numberBadgeBg: '#6A2116', numberBadgeText: '#FFF1B8',
      badgeBg: '#92301A', badgeText: '#FFF7DE',
      particlePrimary: '#FFE59B', particleSecondary: '#F2A14E',
      subtitleText: '#FFF9EE', subtitleOutline: '#140807', subtitleBoxBg: '#140807',
      isLightTheme: false,
    },
  },

  // =========================================================================
  // BRAND 11: VASTU & DAILY LIFE RULES — Architectural Harmony (24 backdrops)
  // =========================================================================
  {
    slug: 'vastu',
    prefix: 'vs',
    brandLabel: 'Vastu & Rules',
    brandHindi: 'वास्तु एवं नियम',
    backdrops: [
      { key: 'vs_lt_courtyard_sun', label: 'Courtyard Sun', hindiLabel: 'आँगन सूर्य', isLightTheme: true },
      { key: 'vs_lt_ishaan_water', label: 'Ishaan Water', hindiLabel: 'ईशान जल', isLightTheme: true },
      { key: 'vs_lt_sandstone_arch', label: 'Sandstone Arch', hindiLabel: 'बलुआ तोरण', isLightTheme: true },
      { key: 'vs_lt_sage_veranda', label: 'Sage Veranda', hindiLabel: 'हरित बरामदा', isLightTheme: true },
      { key: 'vs_lt_brahmasthan_dome', label: 'Brahmasthan Dome', hindiLabel: 'ब्रह्मस्थान गुंबद', isLightTheme: true },
      { key: 'vs_lt_terracotta_dawn', label: 'Terracotta Dawn', hindiLabel: 'टेराकोटा प्रभात', isLightTheme: true },
      { key: 'vs_lt_bamboo_breeze', label: 'Bamboo Breeze', hindiLabel: 'वेणु पवन', isLightTheme: true },
      { key: 'vs_lt_alabaster_hall', label: 'Alabaster Hall', hindiLabel: 'श्वेत मंडप', isLightTheme: true },
      { key: 'vs_lt_brass_foyer', label: 'Brass Foyer', hindiLabel: 'पीतल द्वार', isLightTheme: true },
      { key: 'vs_lt_tulsi_balcony', label: 'Tulsi Balcony', hindiLabel: 'तुलसी आलिंद', isLightTheme: true },
      { key: 'vs_lt_lotus_plaster', label: 'Lotus Plaster', hindiLabel: 'कमल भित्ति', isLightTheme: true },
      { key: 'vs_lt_champagne_grid', label: 'Champagne Grid', hindiLabel: 'स्वर्ण मंडल', isLightTheme: true },
      { key: 'vs_dk_indigo_compass', label: 'Indigo Compass', hindiLabel: 'नील दिशाचक्र', isLightTheme: false },
      { key: 'vs_dk_slate_courtyard', label: 'Slate Courtyard', hindiLabel: 'स्लेट प्रांगण', isLightTheme: false },
      { key: 'vs_dk_emerald_atrium', label: 'Emerald Atrium', hindiLabel: 'पन्ना अलिंद', isLightTheme: false },
      { key: 'vs_dk_walnut_sanctuary', label: 'Walnut Sanctuary', hindiLabel: 'काष्ठ गर्भ', isLightTheme: false },
      { key: 'vs_dk_copper_terracotta', label: 'Copper Terracotta', hindiLabel: 'ताम्र भित्ति', isLightTheme: false },
      { key: 'vs_dk_obsidian_brass', label: 'Obsidian Brass', hindiLabel: 'कृष्ण पीतल', isLightTheme: false },
      { key: 'vs_dk_midnight_bamboo', label: 'Midnight Bamboo', hindiLabel: 'निशा वेणु', isLightTheme: false },
      { key: 'vs_dk_bronze_arch', label: 'Bronze Arch', hindiLabel: 'कांस्य तोरण', isLightTheme: false },
      { key: 'vs_dk_sapphire_water', label: 'Sapphire Water', hindiLabel: 'नीलम जल', isLightTheme: false },
      { key: 'vs_dk_charcoal_plaster', label: 'Charcoal Plaster', hindiLabel: 'धूम्र भित्ति', isLightTheme: false },
      { key: 'vs_dk_amethyst_courtyard', label: 'Amethyst Courtyard', hindiLabel: 'जमुनी आँगन', isLightTheme: false },
      { key: 'vs_dk_garnet_hearth', label: 'Garnet Hearth', hindiLabel: 'आग्नेय गृह', isLightTheme: false },
    ],
    lightStyles: [
      {
        slug: 'courtyard_sage',
        label: 'Courtyard Sage',
        hindiLabel: 'प्रांगण हरित',
        frameStyle: 'editorial_luxe',
        cardRadius: 18,
        borderWidth: 2.0,
        feeling: 'Airy, architectural, balanced modern Vastu sanctuary',
        bgPrimary: '#F3F5EE', bgSecondary: '#FCFDF9', bgTertiary: '#E2E8D8',
        surfaceCard: '#FEFFFC', surfaceCardOpacity: 0.95, surfaceInfoCard: '#EAEFE3',
        borderPrimary: '#3A6B52', borderSecondary: '#234635',
        accent: '#3B6E54', accentHighlight: '#C9A44C', accentMuted: '#547362',
        textHeading: '#142A20', textBody: '#18241E', textMuted: '#3B5749',
        numberBadgeBg: '#22503A', numberBadgeText: '#F8FBF5',
        badgeBg: '#265941', badgeText: '#FFF8E2',
        particlePrimary: '#E3F2E5', particleSecondary: '#D8B968',
        subtitleText: '#F6FBF5', subtitleOutline: '#10241B', subtitleBoxBg: '#10241B',
        isLightTheme: true,
      },
      {
        slug: 'terracotta_linen',
        label: 'Terracotta Linen',
        hindiLabel: 'टेराकोटा पट',
        frameStyle: 'sacred_yantra',
        cardRadius: 20,
        borderWidth: 2.1,
        feeling: 'Warm earthen harmony inspired by classical Indian homes',
        bgPrimary: '#F8F1E8', bgSecondary: '#FFFDF9', bgTertiary: '#EBDCCB',
        surfaceCard: '#FFFEFB', surfaceCardOpacity: 0.95, surfaceInfoCard: '#F4E8DA',
        borderPrimary: '#A45B32', borderSecondary: '#6B361B',
        accent: '#AD5E32', accentHighlight: '#E7BC78', accentMuted: '#825238',
        textHeading: '#301910', textBody: '#241610', textMuted: '#683E29',
        numberBadgeBg: '#7A3B1E', numberBadgeText: '#FFF4E2',
        badgeBg: '#8A4221', badgeText: '#FFF6E6',
        particlePrimary: '#FFE1C4', particleSecondary: '#D99352',
        subtitleText: '#FFF9F2', subtitleOutline: '#26120A', subtitleBoxBg: '#26120A',
        isLightTheme: true,
      },
    ],
    darkStyles: [
      {
        slug: 'compass_slate',
        label: 'Compass Slate',
        hindiLabel: 'दिशा स्लेट',
        frameStyle: 'sacred_yantra',
        cardRadius: 18,
        borderWidth: 2.1,
        feeling: 'Precision blueprint elegance for 8-direction Vastu guides',
        bgPrimary: '#0E1722', bgSecondary: '#162434', bgTertiary: '#21344A',
        surfaceCard: '#121E2C', surfaceCardOpacity: 0.90, surfaceInfoCard: '#1A2B3F',
        borderPrimary: '#D9B15E', borderSecondary: '#86692A',
        accent: '#E8C16A', accentHighlight: '#FFF0C2', accentMuted: '#A89A78',
        textHeading: '#FFF4D8', textBody: '#EFF4FA', textMuted: '#B8C9DA',
        numberBadgeBg: '#1D3852', numberBadgeText: '#FFF0B8',
        badgeBg: '#244A5C', badgeText: '#FFF6DC',
        particlePrimary: '#FFE9AF', particleSecondary: '#8CC4D6',
        subtitleText: '#F8FBFF', subtitleOutline: '#091019', subtitleBoxBg: '#091019',
        isLightTheme: false,
      },
      {
        slug: 'atrium_emerald',
        label: 'Atrium Emerald',
        hindiLabel: 'पन्ना अलिंद',
        frameStyle: 'editorial_luxe',
        cardRadius: 20,
        borderWidth: 2.2,
        feeling: 'Calm biophilic luxury grounded in natural wood and brass',
        bgPrimary: '#0A1A16', bgSecondary: '#122923', bgTertiary: '#1D3D34',
        surfaceCard: '#0D211C', surfaceCardOpacity: 0.90, surfaceInfoCard: '#15322A',
        borderPrimary: '#DAB460', borderSecondary: '#85692A',
        accent: '#E8C46E', accentHighlight: '#FFF1C4', accentMuted: '#A6AD98',
        textHeading: '#FFF5DA', textBody: '#EEF6F3', textMuted: '#B4CEC5',
        numberBadgeBg: '#1A4539', numberBadgeText: '#FFF1BE',
        badgeBg: '#205445', badgeText: '#FFF7DF',
        particlePrimary: '#DBF5EA', particleSecondary: '#ECC872',
        subtitleText: '#F6FFFC', subtitleOutline: '#061310', subtitleBoxBg: '#061310',
        isLightTheme: false,
      },
    ],
    flagshipLight: {
      slug: 'brahmasthan_pearl',
      label: 'Brahmasthan Pearl',
      hindiLabel: 'ब्रह्मस्थान मोती',
      frameStyle: 'nakshatra_chakra',
      cardRadius: 20,
      borderWidth: 2.2,
      feeling: 'Flagship serene architectural pearl with refined antique brass',
      bgPrimary: '#F7F4EE', bgSecondary: '#FFFEFC', bgTertiary: '#EAE3D6',
      surfaceCard: '#FFFFFD', surfaceCardOpacity: 0.96, surfaceInfoCard: '#F2ECE1',
      borderPrimary: '#9E772E', borderSecondary: '#694D19',
      accent: '#A98132', accentHighlight: '#ECD28E', accentMuted: '#7B6D52',
      textHeading: '#241F15', textBody: '#1E1B15', textMuted: '#5C503C',
      numberBadgeBg: '#46371A', numberBadgeText: '#FFF5D8',
      badgeBg: '#57431F', badgeText: '#FFF8E2',
      particlePrimary: '#FFF0C6', particleSecondary: '#D8B66A',
      subtitleText: '#FFFDF7', subtitleOutline: '#1A160F', subtitleBoxBg: '#1A160F',
      isLightTheme: true,
    },
    flagshipDark: {
      slug: 'haveli_bronze',
      label: 'Haveli Bronze',
      hindiLabel: 'हवेली कांस्य',
      frameStyle: 'temple_toran',
      cardRadius: 20,
      borderWidth: 2.3,
      feeling: 'Flagship contemporary haveli bronze with crisp warm ivory text',
      bgPrimary: '#14110E', bgSecondary: '#231D18', bgTertiary: '#352B22',
      surfaceCard: '#1B1612', surfaceCardOpacity: 0.90, surfaceInfoCard: '#28201A',
      borderPrimary: '#E2B660', borderSecondary: '#8B6B2C',
      accent: '#F0C76E', accentHighlight: '#FFF1C6', accentMuted: '#B8A07A',
      textHeading: '#FFF4D8', textBody: '#F7F3EC', textMuted: '#D2C5B0',
      numberBadgeBg: '#4C361C', numberBadgeText: '#FFF2C0',
      badgeBg: '#6B4822', badgeText: '#FFF7E0',
      particlePrimary: '#FFEAB2', particleSecondary: '#D9A758',
      subtitleText: '#FFFDF5', subtitleOutline: '#0F0C09', subtitleBoxBg: '#0F0C09',
      isLightTheme: false,
    },
  },
];

export function isDoshVastuTemplateId(id?: string | null): boolean {
  if (!id) return false;
  return id.startsWith('du_') || id.startsWith('vs_');
}

export function getDoshVastuTemplateIdsBySlug(slug: DoshVastuExpansionSlug): string[] {
  const pack = DOSH_VASTU_PACKS.find((p) => p.slug === slug);
  if (!pack) return [];
  const ids: string[] = [];
  for (const backdrop of pack.backdrops) {
    const styles = backdrop.isLightTheme ? pack.lightStyles : pack.darkStyles;
    for (const deity of DEITIES) {
      for (const st of styles) {
        ids.push(`${pack.prefix}_${backdrop.key.slice(6)}_${deity.key}_${st.slug}`);
      }
    }
  }
  const lightBackdrops = pack.backdrops.filter((b) => b.isLightTheme);
  const darkBackdrops = pack.backdrops.filter((b) => !b.isLightTheme);
  DEITIES.forEach((deity, idx) => {
    const lb = lightBackdrops[idx % lightBackdrops.length];
    const db = darkBackdrops[idx % darkBackdrops.length];
    ids.push(`${pack.prefix}_sig_lt_${deity.key}_${lb.key.slice(6)}`);
    ids.push(`${pack.prefix}_sig_dk_${deity.key}_${db.key.slice(6)}`);
  });
  return ids;
}

export function buildDoshVastuExpansionTemplates<TTypography, TTemplate>(
  typography: TTypography,
  startCode = 973
): Record<string, TTemplate> {
  const result: Record<string, unknown> = {};
  let codeNum = startCode;

  for (const pack of DOSH_VASTU_PACKS) {
    // 1. 24 backdrops × 6 deities × 2 curated styles = 288 templates per brand
    for (const backdrop of pack.backdrops) {
      const styles = backdrop.isLightTheme ? pack.lightStyles : pack.darkStyles;
      const bdShort = backdrop.key.slice(6); // strip 'du_lt_' / 'vs_dk_'
      for (const deity of DEITIES) {
        const visual = getPackVisualMeta(pack.slug, deity);
        for (const st of styles) {
          const id = `${pack.prefix}_${bdShort}_${deity.key}_${st.slug}`;
          const code = String(codeNum).padStart(4, '0');
          const name = `${visual.shortName} ${backdrop.label} · ${st.label}`;
          const hindiName = `${visual.hindiShort} ${backdrop.hindiLabel} · ${st.hindiLabel}`;
          result[id] = {
            id,
            code,
            name,
            hindiName,
            tagline: `${pack.brandLabel} · ${visual.title} · ${backdrop.label}`,
            description: `${pack.brandLabel} exclusive design pairing ${visual.title} with the ${backdrop.label} architectural backdrop and ${st.label} (${backdrop.isLightTheme ? 'Light' : 'Dark'}) typography system.`,
            feeling: st.feeling,
            layoutVariant: 'broadcast_astro_reel',
            legacyThemeName: name,
            deityKey: deity.key,
            deityName: visual.title,
            deityHindiName: visual.hindiName,
            defaultFrameStyle: st.frameStyle,
            backdropKey: backdrop.key,
            colors: {
              bgPrimary: st.bgPrimary,
              bgSecondary: st.bgSecondary,
              bgTertiary: st.bgTertiary,
              surfaceCard: st.surfaceCard,
              surfaceCardOpacity: st.surfaceCardOpacity,
              surfaceInfoCard: st.surfaceInfoCard,
              borderPrimary: st.borderPrimary,
              borderSecondary: st.borderSecondary,
              accent: st.accent,
              accentHighlight: st.accentHighlight,
              accentMuted: st.accentMuted,
              textHeading: st.textHeading,
              textBody: st.textBody,
              textMuted: st.textMuted,
              numberBadgeBg: st.numberBadgeBg,
              numberBadgeText: st.numberBadgeText,
              badgeBg: st.badgeBg,
              badgeText: st.badgeText,
              particlePrimary: st.particlePrimary,
              particleSecondary: st.particleSecondary,
              subtitleText: st.subtitleText,
              subtitleOutline: st.subtitleOutline,
              subtitleBoxBg: st.subtitleBoxBg,
              isLightTheme: st.isLightTheme,
            },
            typography,
            cardRadius: st.cardRadius,
            borderWidth: st.borderWidth,
            decorStyle: 'broadcast_zodiac_chakra',
          };
          codeNum += 1;
        }
      }
    }

    // 2. 12 Signature Flagship editions per brand (6 light + 6 dark, 2 per deity)
    const lightBackdrops = pack.backdrops.filter((b) => b.isLightTheme);
    const darkBackdrops = pack.backdrops.filter((b) => !b.isLightTheme);
    DEITIES.forEach((deity, idx) => {
      const visual = getPackVisualMeta(pack.slug, deity);
      const pairs = [
        { mode: 'lt', bd: lightBackdrops[idx % lightBackdrops.length], st: pack.flagshipLight },
        { mode: 'dk', bd: darkBackdrops[idx % darkBackdrops.length], st: pack.flagshipDark },
      ];
      for (const p of pairs) {
        const bdShort = p.bd.key.slice(6);
        const id = `${pack.prefix}_sig_${p.mode}_${deity.key}_${bdShort}`;
        const code = String(codeNum).padStart(4, '0');
        const name = `${visual.shortName} ${p.st.label} (${p.bd.label})`;
        const hindiName = `${visual.hindiShort} ${p.st.hindiLabel} (${p.bd.hindiLabel})`;
        result[id] = {
          id,
          code,
          name,
          hindiName,
          tagline: `${pack.brandLabel} Signature · ${visual.title}`,
          description: `${pack.brandLabel} flagship ${p.st.isLightTheme ? 'light' : 'dark'} edition combining ${visual.title} over ${p.bd.label} with editorial architectural framing.`,
          feeling: p.st.feeling,
          layoutVariant: 'broadcast_astro_reel',
          legacyThemeName: name,
          deityKey: deity.key,
          deityName: visual.title,
          deityHindiName: visual.hindiName,
          defaultFrameStyle: p.st.frameStyle,
          backdropKey: p.bd.key,
          colors: {
            bgPrimary: p.st.bgPrimary,
            bgSecondary: p.st.bgSecondary,
            bgTertiary: p.st.bgTertiary,
            surfaceCard: p.st.surfaceCard,
            surfaceCardOpacity: p.st.surfaceCardOpacity,
            surfaceInfoCard: p.st.surfaceInfoCard,
            borderPrimary: p.st.borderPrimary,
            borderSecondary: p.st.borderSecondary,
            accent: p.st.accent,
            accentHighlight: p.st.accentHighlight,
            accentMuted: p.st.accentMuted,
            textHeading: p.st.textHeading,
            textBody: p.st.textBody,
            textMuted: p.st.textMuted,
            numberBadgeBg: p.st.numberBadgeBg,
            numberBadgeText: p.st.numberBadgeText,
            badgeBg: p.st.badgeBg,
            badgeText: p.st.badgeText,
            particlePrimary: p.st.particlePrimary,
            particleSecondary: p.st.particleSecondary,
            subtitleText: p.st.subtitleText,
            subtitleOutline: p.st.subtitleOutline,
            subtitleBoxBg: p.st.subtitleBoxBg,
            isLightTheme: p.st.isLightTheme,
          },
          typography,
          cardRadius: p.st.cardRadius,
          borderWidth: p.st.borderWidth,
          decorStyle: 'broadcast_zodiac_chakra',
        };
        codeNum += 1;
      }
    });
  }

  return result as Record<string, TTemplate>;
}
