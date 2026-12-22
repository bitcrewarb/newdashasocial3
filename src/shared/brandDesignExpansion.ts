import type { BackdropSceneKey } from './expandedVideoTemplates';
import {
  buildDoshVastuExpansionTemplates,
  getDoshVastuTemplateIdsBySlug,
  isDoshVastuTemplateId,
  type DoshVastuExpansionSlug,
  type DoshVastuTemplateId,
} from './brandDesignExpansionDoshVastu';
import {
  buildPalmistryExpansionTemplates,
  getPalmistryTemplateIds,
  isPalmistryTemplateId,
  type PalmistryTemplateId,
} from './brandDesignExpansionPalmistry';

export type BrandExpansionSlug = 'rashifal' | 'panchang' | 'numerology' | DoshVastuExpansionSlug | 'palmistry';
export type BrandExpansionTemplateId =
  | `rf_${string}`
  | `pn_${string}`
  | `nm_${string}`
  | DoshVastuTemplateId
  | PalmistryTemplateId;

type DeityKey = 'ganesh' | 'laxmi' | 'hanuman' | 'vishnu' | 'brahma' | 'shera_wali';
type FrameStyle =
  | 'temple_toran'
  | 'nakshatra_chakra'
  | 'sacred_yantra'
  | 'surya_chandra'
  | 'navagraha_stars'
  | 'editorial_luxe';

interface BrandDeityMeta {
  key: DeityKey;
  shortName: string;
  title: string;
  hindiShort: string;
  hindiName: string;
}

const BRAND_DEITIES: BrandDeityMeta[] = [
  { key: 'ganesh', shortName: 'Ganesh', title: 'Lord Ganesh Ji', hindiShort: 'गणेश', hindiName: 'श्री गणेश जी' },
  { key: 'laxmi', shortName: 'Mahalaxmi', title: 'Goddess Lakshmi Mata', hindiShort: 'महालक्ष्मी', hindiName: 'माँ महालक्ष्मी' },
  { key: 'hanuman', shortName: 'Hanuman', title: 'Lord Hanuman Ji', hindiShort: 'हनुमान', hindiName: 'श्री हनुमान जी' },
  { key: 'vishnu', shortName: 'Narayan', title: 'Lord Vishnu Ji', hindiShort: 'नारायण', hindiName: 'श्री विष्णु जी' },
  { key: 'brahma', shortName: 'Brahma', title: 'Lord Brahma Ji', hindiShort: 'ब्रह्मा', hindiName: 'श्री ब्रह्मा जी' },
  { key: 'shera_wali', shortName: 'Shera Wali', title: 'Shera Wali Mata', hindiShort: 'शेरा वाली', hindiName: 'शेरा वाली माता' },
];

interface BrandBackdropMeta {
  key: BackdropSceneKey;
  label: string;
  hindiLabel: string;
  isLightTheme: boolean;
}

interface BrandPaletteStyle {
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

interface BrandPackConfig {
  slug: BrandExpansionSlug;
  prefix: 'rf' | 'pn' | 'nm';
  brandLabel: string;
  brandHindi: string;
  backdrops: BrandBackdropMeta[]; // 6 light + 6 dark = 12
  lightStyles: BrandPaletteStyle[]; // 4 curated light styles
  darkStyles: BrandPaletteStyle[]; // 4 curated dark styles
  flagshipLight: BrandPaletteStyle;
  flagshipDark: BrandPaletteStyle;
}

const BRAND_PACKS: BrandPackConfig[] = [
  // =========================================================================
  // 1. RASHIFAL — Celestial Zodiac & Navagraha (12 backdrops -> 300 designs)
  // =========================================================================
  {
    slug: 'rashifal',
    prefix: 'rf',
    brandLabel: 'Rashifal',
    brandHindi: 'राशिफल',
    backdrops: [
      { key: 'rf_lt_surya_dawn', label: 'Surya Dawn', hindiLabel: 'सूर्य प्रभात', isLightTheme: true },
      { key: 'rf_lt_pearl_dome', label: 'Pearl Observatory', hindiLabel: 'मोती वेधशाला', isLightTheme: true },
      { key: 'rf_lt_amber_lotus', label: 'Amber Lotus', hindiLabel: 'अम्बर कमल', isLightTheme: true },
      { key: 'rf_lt_jade_horizon', label: 'Jade Horizon', hindiLabel: 'हरित क्षितिज', isLightTheme: true },
      { key: 'rf_lt_rose_aurora', label: 'Rose Aurora', hindiLabel: 'गुलाबी ऊषा', isLightTheme: true },
      { key: 'rf_lt_champagne_sky', label: 'Champagne Sky', hindiLabel: 'शैम्पेन नभ', isLightTheme: true },
      { key: 'rf_dk_navagraha_dome', label: 'Navagraha Dome', hindiLabel: 'नवग्रह गुंबद', isLightTheme: false },
      { key: 'rf_dk_royal_indigo', label: 'Royal Indigo', hindiLabel: 'राजसी नील', isLightTheme: false },
      { key: 'rf_dk_crimson_eclipse', label: 'Crimson Eclipse', hindiLabel: 'सिंदूर ग्रहण', isLightTheme: false },
      { key: 'rf_dk_emerald_cosmos', label: 'Emerald Cosmos', hindiLabel: 'पन्ना ब्रह्मांड', isLightTheme: false },
      { key: 'rf_dk_obsidian_astrolabe', label: 'Obsidian Astrolabe', hindiLabel: 'कृष्ण यंत्र', isLightTheme: false },
      { key: 'rf_dk_amethyst_nebula', label: 'Amethyst Nebula', hindiLabel: 'जमुनी निहारिका', isLightTheme: false },
    ],
    lightStyles: [
      {
        slug: 'solar_gold',
        label: 'Solar Gold',
        hindiLabel: 'सूर्य स्वर्ण',
        frameStyle: 'surya_chandra',
        cardRadius: 20,
        borderWidth: 2.3,
        feeling: 'Warm, uplifting, auspicious daily zodiac clarity',
        bgPrimary: '#FAF3E3', bgSecondary: '#FFFDF7', bgTertiary: '#EFDFC0',
        surfaceCard: '#FFFDF8', surfaceCardOpacity: 0.94, surfaceInfoCard: '#FBF0D9',
        borderPrimary: '#C68A24', borderSecondary: '#8B5912',
        accent: '#C98A1C', accentHighlight: '#F7D57E', accentMuted: '#8F641D',
        textHeading: '#34150E', textBody: '#241410', textMuted: '#6D3E1C',
        numberBadgeBg: '#7A2018', numberBadgeText: '#FFF4CE',
        badgeBg: '#8A2A14', badgeText: '#FFF6D8',
        particlePrimary: '#FFE7A3', particleSecondary: '#E7B043',
        subtitleText: '#FFF9EC', subtitleOutline: '#2B140C', subtitleBoxBg: '#2B140C',
        isLightTheme: true,
      },
      {
        slug: 'sindoor_ivory',
        label: 'Sindoor Ivory',
        hindiLabel: 'सिंदूर आइवरी',
        frameStyle: 'temple_toran',
        cardRadius: 22,
        borderWidth: 2.1,
        feeling: 'Devotional, radiant, high-contrast Hindi readability',
        bgPrimary: '#FCF4EE', bgSecondary: '#FFFCFA', bgTertiary: '#F4DFD0',
        surfaceCard: '#FFFDFA', surfaceCardOpacity: 0.95, surfaceInfoCard: '#FBECE2',
        borderPrimary: '#B84B24', borderSecondary: '#7E2B14',
        accent: '#C2531E', accentHighlight: '#F7C986', accentMuted: '#8E3E1D',
        textHeading: '#3D1214', textBody: '#281212', textMuted: '#782F22',
        numberBadgeBg: '#8E1D24', numberBadgeText: '#FFF2DC',
        badgeBg: '#A62D1C', badgeText: '#FFF5E0',
        particlePrimary: '#FFD7B2', particleSecondary: '#E89B4D',
        subtitleText: '#FFF8F0', subtitleOutline: '#320F12', subtitleBoxBg: '#320F12',
        isLightTheme: true,
      },
      {
        slug: 'teal_pearl',
        label: 'Teal Pearl',
        hindiLabel: 'नील-मोती',
        frameStyle: 'nakshatra_chakra',
        cardRadius: 18,
        borderWidth: 2.0,
        feeling: 'Calm, sharp, analytical sidereal precision',
        bgPrimary: '#F0F6F5', bgSecondary: '#FAFEFD', bgTertiary: '#DCEBE8',
        surfaceCard: '#FCFFFE', surfaceCardOpacity: 0.95, surfaceInfoCard: '#E6F2F0',
        borderPrimary: '#1E6B68', borderSecondary: '#144947',
        accent: '#1F736E', accentHighlight: '#D4A848', accentMuted: '#3E6B68',
        textHeading: '#102F33', textBody: '#16282B', textMuted: '#375B60',
        numberBadgeBg: '#135252', numberBadgeText: '#F4F9F7',
        badgeBg: '#165F5B', badgeText: '#FFF6DB',
        particlePrimary: '#D8F5EE', particleSecondary: '#E8C56E',
        subtitleText: '#F4FCFB', subtitleOutline: '#0D292D', subtitleBoxBg: '#0D292D',
        isLightTheme: true,
      },
      {
        slug: 'royal_plum_cream',
        label: 'Plum Cream',
        hindiLabel: 'राजसी जामुनी',
        frameStyle: 'navagraha_stars',
        cardRadius: 20,
        borderWidth: 2.2,
        feeling: 'Regal, mystical, luxury editorial zodiac look',
        bgPrimary: '#F7F1F6', bgSecondary: '#FFFDFD', bgTertiary: '#EADCE8',
        surfaceCard: '#FFFCFE', surfaceCardOpacity: 0.94, surfaceInfoCard: '#F4E9F3',
        borderPrimary: '#7B346E', borderSecondary: '#4E1C47',
        accent: '#B58326', accentHighlight: '#F0D07B', accentMuted: '#7A4E73',
        textHeading: '#2F112E', textBody: '#251324', textMuted: '#633560',
        numberBadgeBg: '#5C1E57', numberBadgeText: '#FFF2D6',
        badgeBg: '#6B2464', badgeText: '#FFF5DA',
        particlePrimary: '#F4DCF2', particleSecondary: '#EFC969',
        subtitleText: '#FDF7FD', subtitleOutline: '#240C24', subtitleBoxBg: '#240C24',
        isLightTheme: true,
      },
    ],
    darkStyles: [
      {
        slug: 'sapphire_gold',
        label: 'Sapphire Gold',
        hindiLabel: 'नीलम स्वर्ण',
        frameStyle: 'navagraha_stars',
        cardRadius: 20,
        borderWidth: 2.2,
        feeling: 'Cinematic midnight astrology broadcast',
        bgPrimary: '#091128', bgSecondary: '#111E42', bgTertiary: '#1B2B5C',
        surfaceCard: '#0E1938', surfaceCardOpacity: 0.88, surfaceInfoCard: '#14234B',
        borderPrimary: '#E3B652', borderSecondary: '#8F6A20',
        accent: '#F0C562', accentHighlight: '#FFF0B8', accentMuted: '#B89B54',
        textHeading: '#FFF4D2', textBody: '#F2F5FC', textMuted: '#B7C6E6',
        numberBadgeBg: '#1D336E', numberBadgeText: '#FFEFA8',
        badgeBg: '#8A2B26', badgeText: '#FFF6D8',
        particlePrimary: '#FFEBA8', particleSecondary: '#8AB8FF',
        subtitleText: '#FFFDF5', subtitleOutline: '#070D20', subtitleBoxBg: '#070D20',
        isLightTheme: false,
      },
      {
        slug: 'crimson_amber',
        label: 'Crimson Amber',
        hindiLabel: 'सिंदूर अम्बर',
        frameStyle: 'temple_toran',
        cardRadius: 22,
        borderWidth: 2.3,
        feeling: 'Bold, devotional, high-energy forecast reel',
        bgPrimary: '#1F080D', bgSecondary: '#340F17', bgTertiary: '#4D1822',
        surfaceCard: '#290B12', surfaceCardOpacity: 0.89, surfaceInfoCard: '#3A111B',
        borderPrimary: '#E9B957', borderSecondary: '#9D6D22',
        accent: '#F3C766', accentHighlight: '#FFF1C2', accentMuted: '#C79B50',
        textHeading: '#FFF1CB', textBody: '#FBF1EC', textMuted: '#E5BFBA',
        numberBadgeBg: '#6B1826', numberBadgeText: '#FFEFA8',
        badgeBg: '#A62328', badgeText: '#FFF5D8',
        particlePrimary: '#FFDC8B', particleSecondary: '#FF9E6E',
        subtitleText: '#FFF8EC', subtitleOutline: '#1A050A', subtitleBoxBg: '#1A050A',
        isLightTheme: false,
      },
      {
        slug: 'emerald_star',
        label: 'Emerald Star',
        hindiLabel: 'पन्ना नक्षत्र',
        frameStyle: 'nakshatra_chakra',
        cardRadius: 18,
        borderWidth: 2.1,
        feeling: 'Prosperous, luminous, balanced cosmic luxury',
        bgPrimary: '#061D1C', bgSecondary: '#0C2E2B', bgTertiary: '#14443F',
        surfaceCard: '#082422', surfaceCardOpacity: 0.89, surfaceInfoCard: '#0F3532',
        borderPrimary: '#DFB658', borderSecondary: '#866927',
        accent: '#ECC667', accentHighlight: '#FFF1C4', accentMuted: '#9FB3A2',
        textHeading: '#FFF5D6', textBody: '#EEF7F4', textMuted: '#B3D3CB',
        numberBadgeBg: '#134A45', numberBadgeText: '#FFF0B8',
        badgeBg: '#196159', badgeText: '#FFF5D6',
        particlePrimary: '#D9FFEC', particleSecondary: '#F6CC6B',
        subtitleText: '#F6FFFC', subtitleOutline: '#051716', subtitleBoxBg: '#051716',
        isLightTheme: false,
      },
      {
        slug: 'obsidian_violet',
        label: 'Obsidian Violet',
        hindiLabel: 'कृष्ण जमुनी',
        frameStyle: 'surya_chandra',
        cardRadius: 20,
        borderWidth: 2.2,
        feeling: 'Mystical deep-space zodiac authority',
        bgPrimary: '#110A22', bgSecondary: '#1E133A', bgTertiary: '#2F1F56',
        surfaceCard: '#170E2E', surfaceCardOpacity: 0.89, surfaceInfoCard: '#231642',
        borderPrimary: '#E3B95F', borderSecondary: '#8B6828',
        accent: '#EFC970', accentHighlight: '#FFF0C2', accentMuted: '#B8A4CF',
        textHeading: '#FFF3D4', textBody: '#F4F0FA', textMuted: '#C9BBE0',
        numberBadgeBg: '#3D2470', numberBadgeText: '#FFF1BD',
        badgeBg: '#5B2B8A', badgeText: '#FFF5D8',
        particlePrimary: '#EAD2FF', particleSecondary: '#F5C968',
        subtitleText: '#FCF9FF', subtitleOutline: '#0D081B', subtitleBoxBg: '#0D081B',
        isLightTheme: false,
      },
    ],
    flagshipLight: {
      slug: 'maharaja_pearl',
      label: 'Maharaja Pearl',
      hindiLabel: 'महाराजा मोती',
      frameStyle: 'editorial_luxe',
      cardRadius: 24,
      borderWidth: 2.5,
      feeling: 'Signature flagship light zodiac edition',
      bgPrimary: '#FCF7EC', bgSecondary: '#FFFFFF', bgTertiary: '#F0E1C6',
      surfaceCard: '#FFFDF9', surfaceCardOpacity: 0.96, surfaceInfoCard: '#F9EEDB',
      borderPrimary: '#BA8422', borderSecondary: '#7A5212',
      accent: '#C48A1E', accentHighlight: '#FCE097', accentMuted: '#8B6627',
      textHeading: '#2C1210', textBody: '#201311', textMuted: '#684122',
      numberBadgeBg: '#6B1A20', numberBadgeText: '#FFF4CE',
      badgeBg: '#7E1E26', badgeText: '#FFF6D8',
      particlePrimary: '#FFE7A3', particleSecondary: '#E7B043',
      subtitleText: '#FFF9EC', subtitleOutline: '#24100E', subtitleBoxBg: '#24100E',
      isLightTheme: true,
    },
    flagshipDark: {
      slug: 'sovereign_cosmos',
      label: 'Sovereign Cosmos',
      hindiLabel: 'सम्राट ब्रह्मांड',
      frameStyle: 'editorial_luxe',
      cardRadius: 24,
      borderWidth: 2.5,
      feeling: 'Signature flagship dark zodiac edition',
      bgPrimary: '#080C1C', bgSecondary: '#111A38', bgTertiary: '#1D2952',
      surfaceCard: '#0C142E', surfaceCardOpacity: 0.90, surfaceInfoCard: '#142044',
      borderPrimary: '#ECC05C', borderSecondary: '#946F22',
      accent: '#F5CD6B', accentHighlight: '#FFF2C6', accentMuted: '#C4A55E',
      textHeading: '#FFF5D6', textBody: '#F4F6FC', textMuted: '#BDCBE8',
      numberBadgeBg: '#213670', numberBadgeText: '#FFF2BD',
      badgeBg: '#912A22', badgeText: '#FFF7DA',
      particlePrimary: '#FFEBA8', particleSecondary: '#95BFFF',
      subtitleText: '#FFFDF5', subtitleOutline: '#060917', subtitleBoxBg: '#060917',
      isLightTheme: false,
    },
  },

  // =========================================================================
  // 2. PANCHANG — Temple Muhurat, Tithi & Sacred Dawn (12 backdrops -> 300)
  // =========================================================================
  {
    slug: 'panchang',
    prefix: 'pn',
    brandLabel: 'Panchang',
    brandHindi: 'पंचांग',
    backdrops: [
      { key: 'pn_lt_ganga_sunrise', label: 'Ganga Sunrise', hindiLabel: 'गंगा सूर्योदय', isLightTheme: true },
      { key: 'pn_lt_brahma_muhurat', label: 'Brahma Muhurat', hindiLabel: 'ब्रह्म मुहूर्त', isLightTheme: true },
      { key: 'pn_lt_shukla_marble', label: 'Shukla Marble', hindiLabel: 'शुक्ल संगमरमर', isLightTheme: true },
      { key: 'pn_lt_sandal_courtyard', label: 'Sandal Courtyard', hindiLabel: 'चंदन प्रांगण', isLightTheme: true },
      { key: 'pn_lt_tulsi_morning', label: 'Tulsi Morning', hindiLabel: 'तुलसी प्रभात', isLightTheme: true },
      { key: 'pn_lt_kalash_ivory', label: 'Kalash Ivory', hindiLabel: 'कलश आइवरी', isLightTheme: true },
      { key: 'pn_dk_aarti_ghat', label: 'Aarti Ghat', hindiLabel: 'आरती घाट', isLightTheme: false },
      { key: 'pn_dk_purnima_night', label: 'Purnima Night', hindiLabel: 'पूर्णिमा रात्रि', isLightTheme: false },
      { key: 'pn_dk_sanctum_diya', label: 'Sanctum Diya', hindiLabel: 'गर्भगृह दीप', isLightTheme: false },
      { key: 'pn_dk_vedic_bells', label: 'Vedic Bells', hindiLabel: 'वैदिक घंटियाँ', isLightTheme: false },
      { key: 'pn_dk_copper_sandhya', label: 'Copper Sandhya', hindiLabel: 'ताम्र संध्या', isLightTheme: false },
      { key: 'pn_dk_midnight_lotus', label: 'Midnight Lotus', hindiLabel: 'निशीथ कमल', isLightTheme: false },
    ],
    lightStyles: [
      {
        slug: 'kesar_sandal',
        label: 'Kesar Sandal',
        hindiLabel: 'केसर चंदन',
        frameStyle: 'temple_toran',
        cardRadius: 20,
        borderWidth: 2.2,
        feeling: 'Authentic morning temple almanac warmth',
        bgPrimary: '#FBF3E5', bgSecondary: '#FFFDF8', bgTertiary: '#F1DFC2',
        surfaceCard: '#FFFDF8', surfaceCardOpacity: 0.95, surfaceInfoCard: '#F9ECDA',
        borderPrimary: '#C07222', borderSecondary: '#814512',
        accent: '#C46C18', accentHighlight: '#F7CD7C', accentMuted: '#8D5925',
        textHeading: '#3A190B', textBody: '#27150E', textMuted: '#6E3E1F',
        numberBadgeBg: '#8A3B12', numberBadgeText: '#FFF3D4',
        badgeBg: '#9F4510', badgeText: '#FFF6DB',
        particlePrimary: '#FFE29C', particleSecondary: '#F0A44B',
        subtitleText: '#FFF9EC', subtitleOutline: '#2C1309', subtitleBoxBg: '#2C1309',
        isLightTheme: true,
      },
      {
        slug: 'copper_cream',
        label: 'Copper Cream',
        hindiLabel: 'ताम्र क्रीम',
        frameStyle: 'surya_chandra',
        cardRadius: 18,
        borderWidth: 2.1,
        feeling: 'Timeless Vedic copper-plate manuscript grace',
        bgPrimary: '#F8EFE8', bgSecondary: '#FFFCFA', bgTertiary: '#EBD7C7',
        surfaceCard: '#FFFCFA', surfaceCardOpacity: 0.95, surfaceInfoCard: '#F5E7DC',
        borderPrimary: '#A5572F', borderSecondary: '#6F3518',
        accent: '#AD5A2C', accentHighlight: '#EBC287', accentMuted: '#7F4D34',
        textHeading: '#35170D', textBody: '#26140E', textMuted: '#6B3D28',
        numberBadgeBg: '#7A341A', numberBadgeText: '#FFF2DC',
        badgeBg: '#8C3C1E', badgeText: '#FFF5E0',
        particlePrimary: '#FFD7B5', particleSecondary: '#D9935D',
        subtitleText: '#FFF7F0', subtitleOutline: '#2A120A', subtitleBoxBg: '#2A120A',
        isLightTheme: true,
      },
      {
        slug: 'tulsi_ivory',
        label: 'Tulsi Ivory',
        hindiLabel: 'तुलसी आइवरी',
        frameStyle: 'nakshatra_chakra',
        cardRadius: 20,
        borderWidth: 2.0,
        feeling: 'Fresh morning sanctum purity and peace',
        bgPrimary: '#F3F7F1', bgSecondary: '#FCFEFB', bgTertiary: '#E0EBDD',
        surfaceCard: '#FDFFFC', surfaceCardOpacity: 0.95, surfaceInfoCard: '#EBF3E8',
        borderPrimary: '#356B3D', borderSecondary: '#204927',
        accent: '#B58325', accentHighlight: '#EDD07E', accentMuted: '#4A6E4E',
        textHeading: '#172E1C', textBody: '#1B281D', textMuted: '#3E5E43',
        numberBadgeBg: '#24582D', numberBadgeText: '#F5FBF4',
        badgeBg: '#2B6836', badgeText: '#FFF6D8',
        particlePrimary: '#DDF5DA', particleSecondary: '#E7C66C',
        subtitleText: '#F6FCF5', subtitleOutline: '#122616', subtitleBoxBg: '#122616',
        isLightTheme: true,
      },
      {
        slug: 'shukla_silver',
        label: 'Shukla Silver',
        hindiLabel: 'शुक्ल रजत',
        frameStyle: 'sacred_yantra',
        cardRadius: 18,
        borderWidth: 2.0,
        feeling: 'Luminous lunar-tithi serenity and crisp tables',
        bgPrimary: '#F2F4F8', bgSecondary: '#FCFDFE', bgTertiary: '#DEE4EF',
        surfaceCard: '#FEFEFF', surfaceCardOpacity: 0.96, surfaceInfoCard: '#E8EDF5',
        borderPrimary: '#3B5482', borderSecondary: '#243558',
        accent: '#B0842A', accentHighlight: '#F0D388', accentMuted: '#51658B',
        textHeading: '#142038', textBody: '#1A2334', textMuted: '#415273',
        numberBadgeBg: '#233B69', numberBadgeText: '#F4F7FC',
        badgeBg: '#2C4980', badgeText: '#FFF6DB',
        particlePrimary: '#DCE8FF', particleSecondary: '#ECC970',
        subtitleText: '#F6F9FF', subtitleOutline: '#0F1A2E', subtitleBoxBg: '#0F1A2E',
        isLightTheme: true,
      },
    ],
    darkStyles: [
      {
        slug: 'deepam_bronze',
        label: 'Deepam Bronze',
        hindiLabel: 'दीपम कांस्य',
        frameStyle: 'temple_toran',
        cardRadius: 20,
        borderWidth: 2.2,
        feeling: 'Warm evening aarti lantern glow',
        bgPrimary: '#1A1109', bgSecondary: '#2D1D10', bgTertiary: '#452D18',
        surfaceCard: '#23160C', surfaceCardOpacity: 0.90, surfaceInfoCard: '#332112',
        borderPrimary: '#E3AD4C', borderSecondary: '#8E601A',
        accent: '#F0BF60', accentHighlight: '#FFF0C0', accentMuted: '#C79F5B',
        textHeading: '#FFF2CD', textBody: '#FAF2E6', textMuted: '#DEC49C',
        numberBadgeBg: '#6B3E16', numberBadgeText: '#FFF1BF',
        badgeBg: '#8A4E16', badgeText: '#FFF5D6',
        particlePrimary: '#FFDF92', particleSecondary: '#F2A44D',
        subtitleText: '#FFF8EB', subtitleOutline: '#140C06', subtitleBoxBg: '#140C06',
        isLightTheme: false,
      },
      {
        slug: 'purnima_indigo',
        label: 'Purnima Indigo',
        hindiLabel: 'पूर्णिमा नील',
        frameStyle: 'surya_chandra',
        cardRadius: 22,
        borderWidth: 2.1,
        feeling: 'Sacred full-moon calm over still waters',
        bgPrimary: '#081224', bgSecondary: '#10203E', bgTertiary: '#1A3059',
        surfaceCard: '#0C1A32', surfaceCardOpacity: 0.89, surfaceInfoCard: '#142647',
        borderPrimary: '#D8C089', borderSecondary: '#7F6C42',
        accent: '#EAD296', accentHighlight: '#FFF5D4', accentMuted: '#A7B8D4',
        textHeading: '#FFF6DB', textBody: '#F1F5FC', textMuted: '#B8C8E3',
        numberBadgeBg: '#1C3666', numberBadgeText: '#FFF3CC',
        badgeBg: '#254782', badgeText: '#FFF6DE',
        particlePrimary: '#DCEBFF', particleSecondary: '#F2DA96',
        subtitleText: '#F5F9FF', subtitleOutline: '#060D1B', subtitleBoxBg: '#060D1B',
        isLightTheme: false,
      },
      {
        slug: 'sandhya_garnet',
        label: 'Sandhya Garnet',
        hindiLabel: 'संध्या ताम्र',
        frameStyle: 'nakshatra_chakra',
        cardRadius: 20,
        borderWidth: 2.2,
        feeling: 'Twilight dusk sanctity for evening panchang',
        bgPrimary: '#1D0C14', bgSecondary: '#311522', bgTertiary: '#4A2133',
        surfaceCard: '#26101B', surfaceCardOpacity: 0.89, surfaceInfoCard: '#381828',
        borderPrimary: '#E3B063', borderSecondary: '#8E622A',
        accent: '#EFC273', accentHighlight: '#FFF1C8', accentMuted: '#C9A29E',
        textHeading: '#FFF1CE', textBody: '#FAF0F0', textMuted: '#E0C0C4',
        numberBadgeBg: '#5C1E33', numberBadgeText: '#FFF0C2',
        badgeBg: '#7A243C', badgeText: '#FFF5D8',
        particlePrimary: '#FFDCAA', particleSecondary: '#F2A388',
        subtitleText: '#FFF6F4', subtitleOutline: '#17090F', subtitleBoxBg: '#17090F',
        isLightTheme: false,
      },
      {
        slug: 'bell_charcoal',
        label: 'Bell Charcoal',
        hindiLabel: 'घंटा श्याम',
        frameStyle: 'sacred_yantra',
        cardRadius: 18,
        borderWidth: 2.1,
        feeling: 'Heritage temple stone with crisp antique brass',
        bgPrimary: '#0B1618', bgSecondary: '#142629', bgTertiary: '#1F3A3E',
        surfaceCard: '#0F1E20', surfaceCardOpacity: 0.90, surfaceInfoCard: '#182F32',
        borderPrimary: '#D9AE59', borderSecondary: '#816327',
        accent: '#E7C16B', accentHighlight: '#FFF0C4', accentMuted: '#9FB5B4',
        textHeading: '#FFF3D4', textBody: '#EFF6F5', textMuted: '#B6CECD',
        numberBadgeBg: '#1B3D42', numberBadgeText: '#FFF0BD',
        badgeBg: '#235057', badgeText: '#FFF5D8',
        particlePrimary: '#E3F7F4', particleSecondary: '#F0CA70',
        subtitleText: '#F5FCFB', subtitleOutline: '#081112', subtitleBoxBg: '#081112',
        isLightTheme: false,
      },
    ],
    flagshipLight: {
      slug: 'abhijit_ivory',
      label: 'Abhijit Ivory',
      hindiLabel: 'अभिजीत आइवरी',
      frameStyle: 'editorial_luxe',
      cardRadius: 24,
      borderWidth: 2.5,
      feeling: 'Signature flagship light panchang muhurat edition',
      bgPrimary: '#FBF6EC', bgSecondary: '#FFFFFF', bgTertiary: '#EEE0C4',
      surfaceCard: '#FFFDF9', surfaceCardOpacity: 0.96, surfaceInfoCard: '#F8EED8',
      borderPrimary: '#B87822', borderSecondary: '#764912',
      accent: '#BD791C', accentHighlight: '#F7D784', accentMuted: '#8B6229',
      textHeading: '#2F150C', textBody: '#22140F', textMuted: '#693E20',
      numberBadgeBg: '#7A3512', numberBadgeText: '#FFF3D4',
      badgeBg: '#8F3E14', badgeText: '#FFF6D8',
      particlePrimary: '#FFE4A0', particleSecondary: '#E7AD42',
      subtitleText: '#FFF9EC', subtitleOutline: '#26110A', subtitleBoxBg: '#26110A',
      isLightTheme: true,
    },
    flagshipDark: {
      slug: 'kashi_twilight',
      label: 'Kashi Twilight',
      hindiLabel: 'काशी गोधूलि',
      frameStyle: 'editorial_luxe',
      cardRadius: 24,
      borderWidth: 2.5,
      feeling: 'Signature flagship dark panchang sandhya edition',
      bgPrimary: '#0E0B1A', bgSecondary: '#1B152E', bgTertiary: '#2A2145',
      surfaceCard: '#141024', surfaceCardOpacity: 0.90, surfaceInfoCard: '#1F1936',
      borderPrimary: '#E8B854', borderSecondary: '#90681D',
      accent: '#F4C968', accentHighlight: '#FFF2C4', accentMuted: '#BDA68A',
      textHeading: '#FFF3D2', textBody: '#F8F3EC', textMuted: '#CEC1C9',
      numberBadgeBg: '#3D274E', numberBadgeText: '#FFF1BD',
      badgeBg: '#8E441A', badgeText: '#FFF6DA',
      particlePrimary: '#FFE39D', particleSecondary: '#F29F5E',
      subtitleText: '#FFF9F0', subtitleOutline: '#0A0814', subtitleBoxBg: '#0A0814',
      isLightTheme: false,
    },
  },

  // =========================================================================
  // 3. NUMEROLOGY — Sacred Yantra & Luxury Minimal (12 backdrops -> 300)
  // =========================================================================
  {
    slug: 'numerology',
    prefix: 'nm',
    brandLabel: 'Numerology',
    brandHindi: 'अंकशास्त्र',
    backdrops: [
      { key: 'nm_lt_yantra_ivory', label: 'Yantra Ivory', hindiLabel: 'यंत्र आइवरी', isLightTheme: true },
      { key: 'nm_lt_jade_marble', label: 'Jade Marble', hindiLabel: 'जेड संगमरमर', isLightTheme: true },
      { key: 'nm_lt_quartz_grid', label: 'Quartz Grid', hindiLabel: 'क्वार्ट्ज ग्रिड', isLightTheme: true },
      { key: 'nm_lt_golden_ratio', label: 'Golden Ratio', hindiLabel: 'स्वर्ण अनुपात', isLightTheme: true },
      { key: 'nm_lt_pearl_crystal', label: 'Pearl Crystal', hindiLabel: 'मोती स्फटिक', isLightTheme: true },
      { key: 'nm_lt_alabaster_sun', label: 'Alabaster Sun', hindiLabel: 'अलाबास्टर सूर्य', isLightTheme: true },
      { key: 'nm_dk_obsidian_yantra', label: 'Obsidian Yantra', hindiLabel: 'कृष्ण यंत्र', isLightTheme: false },
      { key: 'nm_dk_emerald_vault', label: 'Emerald Vault', hindiLabel: 'पन्ना कक्ष', isLightTheme: false },
      { key: 'nm_dk_amethyst_grid', label: 'Amethyst Grid', hindiLabel: 'जमुनी ग्रिड', isLightTheme: false },
      { key: 'nm_dk_sapphire_prism', label: 'Sapphire Prism', hindiLabel: 'नीलम प्रिज्म', isLightTheme: false },
      { key: 'nm_dk_bronze_temple', label: 'Bronze Temple', hindiLabel: 'कांस्य मंदिर', isLightTheme: false },
      { key: 'nm_dk_garnet_silk', label: 'Garnet Silk', hindiLabel: 'गार्नेट रेशम', isLightTheme: false },
    ],
    lightStyles: [
      {
        slug: 'atelier_gold',
        label: 'Atelier Gold',
        hindiLabel: 'स्वर्ण रेखा',
        frameStyle: 'sacred_yantra',
        cardRadius: 16,
        borderWidth: 2.0,
        feeling: 'Crisp minimalist numerology clarity with gold precision',
        bgPrimary: '#F9F6F0', bgSecondary: '#FFFFFF', bgTertiary: '#ECE5D8',
        surfaceCard: '#FFFDFB', surfaceCardOpacity: 0.96, surfaceInfoCard: '#F4EFE5',
        borderPrimary: '#AE8434', borderSecondary: '#73541B',
        accent: '#B5842A', accentHighlight: '#F0D48A', accentMuted: '#7F6A42',
        textHeading: '#1F1B15', textBody: '#24201A', textMuted: '#5C5242',
        numberBadgeBg: '#2C2318', numberBadgeText: '#FCE7A8',
        badgeBg: '#3D2F1E', badgeText: '#FFF4D2',
        particlePrimary: '#FFF0C2', particleSecondary: '#DFB660',
        subtitleText: '#FFFCF4', subtitleOutline: '#1A1610', subtitleBoxBg: '#1A1610',
        isLightTheme: true,
      },
      {
        slug: 'jade_luxe',
        label: 'Jade Luxe',
        hindiLabel: 'हरित ऐश्वर्य',
        frameStyle: 'editorial_luxe',
        cardRadius: 18,
        borderWidth: 2.0,
        feeling: 'Abundance, harmony, sharp lucky-number presentation',
        bgPrimary: '#F1F6F3', bgSecondary: '#FCFEFD', bgTertiary: '#DCE8E1',
        surfaceCard: '#FDFFFE', surfaceCardOpacity: 0.95, surfaceInfoCard: '#E6F0EA',
        borderPrimary: '#1F6351', borderSecondary: '#144236',
        accent: '#B0852C', accentHighlight: '#EED286', accentMuted: '#406B5E',
        textHeading: '#102B24', textBody: '#162823', textMuted: '#3B5E53',
        numberBadgeBg: '#164E3F', numberBadgeText: '#F6FBF8',
        badgeBg: '#1B5E4D', badgeText: '#FFF5D8',
        particlePrimary: '#D8F5E7', particleSecondary: '#E7C56E',
        subtitleText: '#F5FCFA', subtitleOutline: '#0D241E', subtitleBoxBg: '#0D241E',
        isLightTheme: true,
      },
      {
        slug: 'quartz_rose',
        label: 'Quartz Rose',
        hindiLabel: 'क्वार्ट्ज गुलाब',
        frameStyle: 'nakshatra_chakra',
        cardRadius: 20,
        borderWidth: 1.9,
        feeling: 'Refined Venusian balance and graceful pastel contrast',
        bgPrimary: '#FAF2F2', bgSecondary: '#FFFCFC', bgTertiary: '#EEDDDD',
        surfaceCard: '#FFFDFA', surfaceCardOpacity: 0.95, surfaceInfoCard: '#F6EAEA',
        borderPrimary: '#944353', borderSecondary: '#632835',
        accent: '#B88435', accentHighlight: '#F0CFA0', accentMuted: '#82555E',
        textHeading: '#33141C', textBody: '#28151A', textMuted: '#6A3D48',
        numberBadgeBg: '#73293A', numberBadgeText: '#FFF3E0',
        badgeBg: '#853244', badgeText: '#FFF5E2',
        particlePrimary: '#FCE0E2', particleSecondary: '#ECC37A',
        subtitleText: '#FFF8F8', subtitleOutline: '#291016', subtitleBoxBg: '#291016',
        isLightTheme: true,
      },
      {
        slug: 'amethyst_pearl',
        label: 'Amethyst Pearl',
        hindiLabel: 'जमुनी मोती',
        frameStyle: 'navagraha_stars',
        cardRadius: 18,
        borderWidth: 2.0,
        feeling: 'Intuitive clarity for Mulank & Bhagyank insights',
        bgPrimary: '#F5F2F9', bgSecondary: '#FDFCFF', bgTertiary: '#E5DDF0',
        surfaceCard: '#FEFDFF', surfaceCardOpacity: 0.95, surfaceInfoCard: '#EFEAF6',
        borderPrimary: '#5D3C85', borderSecondary: '#3E245E',
        accent: '#B2852E', accentHighlight: '#F0D388', accentMuted: '#654F80',
        textHeading: '#211333', textBody: '#20162B', textMuted: '#503C6B',
        numberBadgeBg: '#46266E', numberBadgeText: '#F8F2FF',
        badgeBg: '#533080', badgeText: '#FFF5DB',
        particlePrimary: '#EADDFC', particleSecondary: '#EBC870',
        subtitleText: '#FBF8FF', subtitleOutline: '#1A0F28', subtitleBoxBg: '#1A0F28',
        isLightTheme: true,
      },
    ],
    darkStyles: [
      {
        slug: 'obsidian_gold',
        label: 'Obsidian Gold',
        hindiLabel: 'कृष्ण स्वर्ण',
        frameStyle: 'sacred_yantra',
        cardRadius: 16,
        borderWidth: 2.1,
        feeling: 'Ultra-luxury black & 24k gold numerology signature',
        bgPrimary: '#0A0A0C', bgSecondary: '#151519', bgTertiary: '#24232A',
        surfaceCard: '#111115', surfaceCardOpacity: 0.91, surfaceInfoCard: '#1B1A20',
        borderPrimary: '#E3B858', borderSecondary: '#8B6922',
        accent: '#F0C768', accentHighlight: '#FFF2C6', accentMuted: '#B8A67E',
        textHeading: '#FFF3D1', textBody: '#F4F2EC', textMuted: '#C9C1AF',
        numberBadgeBg: '#2C2518', numberBadgeText: '#FFEFA8',
        badgeBg: '#7A5918', badgeText: '#FFF6D8',
        particlePrimary: '#FFEBA8', particleSecondary: '#E0C070',
        subtitleText: '#FFFDF5', subtitleOutline: '#070708', subtitleBoxBg: '#070708',
        isLightTheme: false,
      },
      {
        slug: 'imperial_emerald',
        label: 'Imperial Emerald',
        hindiLabel: 'शाही पन्ना',
        frameStyle: 'editorial_luxe',
        cardRadius: 18,
        borderWidth: 2.1,
        feeling: 'Wealth vibration & executive minimal prestige',
        bgPrimary: '#061A16', bgSecondary: '#0C2B24', bgTertiary: '#153F35',
        surfaceCard: '#09221C', surfaceCardOpacity: 0.90, surfaceInfoCard: '#10322A',
        borderPrimary: '#DFB656', borderSecondary: '#866722',
        accent: '#EDC66A', accentHighlight: '#FFF1C4', accentMuted: '#9FB5AA',
        textHeading: '#FFF5D6', textBody: '#EEF7F4', textMuted: '#B2D1C6',
        numberBadgeBg: '#114438', numberBadgeText: '#FFF0B8',
        badgeBg: '#185A4A', badgeText: '#FFF5D6',
        particlePrimary: '#D9FFED', particleSecondary: '#F2CC6E',
        subtitleText: '#F5FFFC', subtitleOutline: '#041411', subtitleBoxBg: '#041411',
        isLightTheme: false,
      },
      {
        slug: 'amethyst_crystal',
        label: 'Amethyst Crystal',
        hindiLabel: 'जमुनी स्फटिक',
        frameStyle: 'navagraha_stars',
        cardRadius: 20,
        borderWidth: 2.2,
        feeling: 'High-intuition sacred matrix aesthetic',
        bgPrimary: '#130B24', bgSecondary: '#21143B', bgTertiary: '#321F59',
        surfaceCard: '#190F2E', surfaceCardOpacity: 0.90, surfaceInfoCard: '#251742',
        borderPrimary: '#E3B962', borderSecondary: '#8C6826',
        accent: '#F0CA74', accentHighlight: '#FFF1C4', accentMuted: '#BFA9DB',
        textHeading: '#FFF3D4', textBody: '#F4F0FA', textMuted: '#CCBEE0',
        numberBadgeBg: '#3D226E', numberBadgeText: '#FFF0BD',
        badgeBg: '#5C2C91', badgeText: '#FFF5D8',
        particlePrimary: '#ECD6FF', particleSecondary: '#F5CA68',
        subtitleText: '#FCF9FF', subtitleOutline: '#0E081B', subtitleBoxBg: '#0E081B',
        isLightTheme: false,
      },
      {
        slug: 'sapphire_garnet',
        label: 'Sapphire Velvet',
        hindiLabel: 'नीलम मखमल',
        frameStyle: 'nakshatra_chakra',
        cardRadius: 18,
        borderWidth: 2.1,
        feeling: 'Refined night sapphire & silver-gold clarity',
        bgPrimary: '#081020', bgSecondary: '#111F3B', bgTertiary: '#1B2E56',
        surfaceCard: '#0D182F', surfaceCardOpacity: 0.90, surfaceInfoCard: '#152545',
        borderPrimary: '#DEC074', borderSecondary: '#836C36',
        accent: '#EED184', accentHighlight: '#FFF4CE', accentMuted: '#A8B9D6',
        textHeading: '#FFF5D8', textBody: '#F2F5FC', textMuted: '#B8C9E5',
        numberBadgeBg: '#1C3361', numberBadgeText: '#FFF1C4',
        badgeBg: '#274480', badgeText: '#FFF6DE',
        particlePrimary: '#DCEAFF', particleSecondary: '#F5D682',
        subtitleText: '#F6FAFF', subtitleOutline: '#060C18', subtitleBoxBg: '#060C18',
        isLightTheme: false,
      },
    ],
    flagshipLight: {
      slug: 'sankhya_marble',
      label: 'Sankhya Marble',
      hindiLabel: 'संख्या संगमरमर',
      frameStyle: 'editorial_luxe',
      cardRadius: 22,
      borderWidth: 2.4,
      feeling: 'Signature flagship light numerology edition',
      bgPrimary: '#FAF7F1', bgSecondary: '#FFFFFF', bgTertiary: '#ECE4D5',
      surfaceCard: '#FFFDFB', surfaceCardOpacity: 0.96, surfaceInfoCard: '#F5EFE3',
      borderPrimary: '#B38228', borderSecondary: '#735012',
      accent: '#BC8722', accentHighlight: '#F6D98B', accentMuted: '#84673A',
      textHeading: '#1D1812', textBody: '#221D16', textMuted: '#5B503F',
      numberBadgeBg: '#2B2216', numberBadgeText: '#FFEFA8',
      badgeBg: '#3D2F1C', badgeText: '#FFF5D6',
      particlePrimary: '#FFF0C2', particleSecondary: '#E4B85A',
      subtitleText: '#FFFCF4', subtitleOutline: '#17130E', subtitleBoxBg: '#17130E',
      isLightTheme: true,
    },
    flagshipDark: {
      slug: 'sankhya_obsidian',
      label: 'Sankhya Obsidian',
      hindiLabel: 'संख्या कृष्ण',
      frameStyle: 'editorial_luxe',
      cardRadius: 22,
      borderWidth: 2.4,
      feeling: 'Signature flagship dark numerology edition',
      bgPrimary: '#08080B', bgSecondary: '#13131A', bgTertiary: '#21202B',
      surfaceCard: '#0F0F15', surfaceCardOpacity: 0.92, surfaceInfoCard: '#191822',
      borderPrimary: '#EAC05C', borderSecondary: '#926E22',
      accent: '#F5CF6E', accentHighlight: '#FFF3C9', accentMuted: '#C2B086',
      textHeading: '#FFF5D4', textBody: '#F5F2EC', textMuted: '#CCC3B0',
      numberBadgeBg: '#2B2416', numberBadgeText: '#FFF2BA',
      badgeBg: '#855F16', badgeText: '#FFF7DB',
      particlePrimary: '#FFEEB0', particleSecondary: '#E6C26E',
      subtitleText: '#FFFDF5', subtitleOutline: '#060608', subtitleBoxBg: '#060608',
      isLightTheme: false,
    },
  },
];

export function isBrandExpansionTemplateId(id?: string | null): boolean {
  if (!id) return false;
  return (
    id.startsWith('rf_') ||
    id.startsWith('pn_') ||
    id.startsWith('nm_') ||
    isDoshVastuTemplateId(id) ||
    isPalmistryTemplateId(id)
  );
}

export function getBrandExpansionTemplateIdsBySlug(slug: BrandExpansionSlug): string[] {
  if (slug === 'palmistry') {
    return getPalmistryTemplateIds();
  }
  if (slug === 'dosh_upay' || slug === 'vastu') {
    return getDoshVastuTemplateIdsBySlug(slug);
  }
  const pack = BRAND_PACKS.find((p) => p.slug === slug);
  if (!pack) return [];
  const ids: string[] = [];
  for (const backdrop of pack.backdrops) {
    const styles = backdrop.isLightTheme ? pack.lightStyles : pack.darkStyles;
    for (const deity of BRAND_DEITIES) {
      for (const st of styles) {
        ids.push(`${pack.prefix}_${backdrop.key.slice(6)}_${deity.key}_${st.slug}`);
      }
    }
  }
  const lightBackdrops = pack.backdrops.filter((b) => b.isLightTheme);
  const darkBackdrops = pack.backdrops.filter((b) => !b.isLightTheme);
  BRAND_DEITIES.forEach((deity, idx) => {
    const lb = lightBackdrops[idx % lightBackdrops.length];
    const db = darkBackdrops[idx % darkBackdrops.length];
    ids.push(`${pack.prefix}_sig_lt_${deity.key}_${lb.key.slice(6)}`);
    ids.push(`${pack.prefix}_sig_dk_${deity.key}_${db.key.slice(6)}`);
  });
  return ids;
}

export function computeHexContrastRatio(hexA: string, hexB: string): number {
  const lum = (hex: string): number => {
    const clean = hex.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const r = parseInt(full.slice(0, 2), 16) / 255;
    const g = parseInt(full.slice(2, 4), 16) / 255;
    const b = parseInt(full.slice(4, 6), 16) / 255;
    const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  };
  const l1 = lum(hexA);
  const l2 = lum(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

/**
 * Builds 900 brand-exclusive designs (300 Rashifal + 300 Panchang + 300 Numerology).
 * Each brand uses its own 12 brand-new sacred backdrops (6 light + 6 dark), 6 deities,
 * 4 curated WCAG-verified palette/frame presets (288), plus 12 signature flagship editions (300 total).
 */
export function buildBrandExpansionTemplates<TTypography, TTemplate>(
  typography: TTypography,
  startCode = 73
): Record<string, TTemplate> {
  const result: Record<string, unknown> = {};
  let codeNum = startCode;

  for (const pack of BRAND_PACKS) {
    // 1. 12 backdrops × 6 deities × 4 curated styles = 288 templates per brand
    for (const backdrop of pack.backdrops) {
      const styles = backdrop.isLightTheme ? pack.lightStyles : pack.darkStyles;
      const bdShort = backdrop.key.slice(6); // strip 'rf_lt_' / 'pn_dk_' / 'nm_lt_'
      for (const deity of BRAND_DEITIES) {
        for (const st of styles) {
          const id = `${pack.prefix}_${bdShort}_${deity.key}_${st.slug}`;
          const code = String(codeNum).padStart(3, '0');
          const name = `${deity.shortName} ${backdrop.label} · ${st.label}`;
          const hindiName = `${deity.hindiShort} ${backdrop.hindiLabel} · ${st.hindiLabel}`;
          result[id] = {
            id,
            code,
            name,
            hindiName,
            tagline: `${pack.brandLabel} · ${deity.title} · ${backdrop.label}`,
            description: `${pack.brandLabel} exclusive broadcast design pairing ${deity.title} with the ${backdrop.label} sacred backdrop and ${st.label} (${backdrop.isLightTheme ? 'Light' : 'Dark'}) typography system.`,
            feeling: st.feeling,
            layoutVariant: 'broadcast_astro_reel',
            legacyThemeName: name,
            deityKey: deity.key,
            deityName: deity.title,
            deityHindiName: deity.hindiName,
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
    BRAND_DEITIES.forEach((deity, idx) => {
      const pairs = [
        { mode: 'lt', bd: lightBackdrops[idx % lightBackdrops.length], st: pack.flagshipLight },
        { mode: 'dk', bd: darkBackdrops[idx % darkBackdrops.length], st: pack.flagshipDark },
      ];
      for (const p of pairs) {
        const bdShort = p.bd.key.slice(6);
        const id = `${pack.prefix}_sig_${p.mode}_${deity.key}_${bdShort}`;
        const code = String(codeNum).padStart(3, '0');
        const name = `${deity.shortName} ${p.st.label} (${p.bd.label})`;
        const hindiName = `${deity.hindiShort} ${p.st.hindiLabel} (${p.bd.hindiLabel})`;
        result[id] = {
          id,
          code,
          name,
          hindiName,
          tagline: `${pack.brandLabel} Signature · ${deity.title}`,
          description: `${pack.brandLabel} flagship ${p.st.isLightTheme ? 'light' : 'dark'} edition combining ${deity.title} over ${p.bd.label} with editorial temple gold framing.`,
          feeling: p.st.feeling,
          layoutVariant: 'broadcast_astro_reel',
          legacyThemeName: name,
          deityKey: deity.key,
          deityName: deity.title,
          deityHindiName: deity.hindiName,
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

  const doshVastu = buildDoshVastuExpansionTemplates<TTypography, TTemplate>(typography, codeNum);
  const doshVastuCount = Object.keys(doshVastu).length;
  const palmistry = buildPalmistryExpansionTemplates<TTypography, TTemplate>(typography, codeNum + doshVastuCount);
  return { ...result, ...doshVastu, ...palmistry } as Record<string, TTemplate>;
}
