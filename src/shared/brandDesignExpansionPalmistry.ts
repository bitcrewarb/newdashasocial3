import type { BackdropSceneKey } from './expandedVideoTemplates';

export type PalmistryTemplateId = `pm_${string}`;

type DeitySlotKey = 'ganesh' | 'laxmi' | 'hanuman' | 'vishnu' | 'brahma' | 'shera_wali';
type FrameStyle =
  | 'temple_toran'
  | 'nakshatra_chakra'
  | 'sacred_yantra'
  | 'surya_chandra'
  | 'navagraha_stars'
  | 'editorial_luxe';

export type PalmistryCenterpieceMode =
  | 'lines_map'
  | 'mounts_map'
  | 'sacred_marks'
  | 'dual_palm'
  | 'thumb_fingers'
  | 'hand_elements';

interface CenterpieceMeta {
  key: DeitySlotKey;
  mode: PalmistryCenterpieceMode;
  shortName: string;
  title: string;
  hindiShort: string;
  hindiName: string;
}

/**
 * 6 Palmistry centerpiece modes mapped cleanly onto the 6 visual slots (50 designs each = 300 total).
 * ZERO Hindu lord portraits — every Palmistry design uses calibrated palm / Samudrika visuals!
 */
export const PALMISTRY_CENTERPIECES: CenterpieceMeta[] = [
  { key: 'ganesh', mode: 'lines_map', shortName: 'Lines Map', title: 'Major Palm Lines Diagram', hindiShort: 'रेखा मानचित्र', hindiName: 'प्रमुख हस्त रेखा मानचित्र' },
  { key: 'laxmi', mode: 'mounts_map', shortName: 'Mounts Map', title: 'Ten Mounts Spotlight', hindiShort: 'पर्वत चक्र', hindiName: 'दस पर्वत मानचित्र' },
  { key: 'hanuman', mode: 'sacred_marks', shortName: 'Sacred Marks', title: 'Macro Sign Spotlight', hindiShort: 'शुभ चिह्न', hindiName: 'सूक्ष्म हस्त चिह्न दर्शन' },
  { key: 'vishnu', mode: 'dual_palm', shortName: 'Dual Palm', title: 'Left & Right Hand View', hindiShort: 'दोनों हाथ', hindiName: 'बायाँ एवं दायाँ हाथ तुलना' },
  { key: 'brahma', mode: 'thumb_fingers', shortName: 'Thumb & Fingers', title: 'Digits & Yava Guide', hindiShort: 'अंगूठा व उंगलियाँ', hindiName: 'अंगूठा एवं उंगली अध्ययन' },
  { key: 'shera_wali', mode: 'hand_elements', shortName: 'Hand Elements', title: 'Palm Shape & Nails Guide', hindiShort: 'हस्त तत्व', hindiName: 'हथेली आकार एवं नाखून' },
];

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

const PALMISTRY_BACKDROPS: BackdropMeta[] = [
  { key: 'pm_lt_ivory_parchment', label: 'Ivory Parchment', hindiLabel: 'हाथीदाँत पत्र', isLightTheme: true },
  { key: 'pm_lt_sandal_gold', label: 'Sandal Gold', hindiLabel: 'चंदन स्वर्ण', isLightTheme: true },
  { key: 'pm_lt_rose_quartz', label: 'Rose Quartz', hindiLabel: 'गुलाबी स्फटिक', isLightTheme: true },
  { key: 'pm_lt_sage_manuscript', label: 'Sage Manuscript', hindiLabel: 'हरित ग्रंथ', isLightTheme: true },
  { key: 'pm_lt_champagne_silk', label: 'Champagne Silk', hindiLabel: 'स्वर्ण रेशम', isLightTheme: true },
  { key: 'pm_lt_pearl_astrolabe', label: 'Pearl Manuscript', hindiLabel: 'मोती पत्र', isLightTheme: true },
  { key: 'pm_lt_alabaster_lotus', label: 'Alabaster Lotus', hindiLabel: 'श्वेत कमल', isLightTheme: true },
  { key: 'pm_lt_ochre_temple', label: 'Ochre Cream', hindiLabel: 'गेरुआ आइवरी', isLightTheme: true },
  { key: 'pm_lt_jade_parchment', label: 'Jade Parchment', hindiLabel: 'हरित पर्ण', isLightTheme: true },
  { key: 'pm_lt_amber_linen', label: 'Amber Linen', hindiLabel: 'अम्बर वस्त्र', isLightTheme: true },
  { key: 'pm_lt_linen_sun', label: 'Linen Sun', hindiLabel: 'प्रभात वस्त्र', isLightTheme: true },
  { key: 'pm_lt_marble_gold', label: 'Marble Gold', hindiLabel: 'संगमरमर स्वर्ण', isLightTheme: true },
  { key: 'pm_dk_obsidian_gold', label: 'Obsidian Gold', hindiLabel: 'कृष्ण स्वर्ण', isLightTheme: false },
  { key: 'pm_dk_midnight_indigo', label: 'Midnight Indigo', hindiLabel: 'रात्रि नील', isLightTheme: false },
  { key: 'pm_dk_emerald_velvet', label: 'Emerald Velvet', hindiLabel: 'पन्ना मखमल', isLightTheme: false },
  { key: 'pm_dk_crimson_manuscript', label: 'Crimson Lacquer', hindiLabel: 'सिंदूरी लाह', isLightTheme: false },
  { key: 'pm_dk_bronze_sanctum', label: 'Bronze Obsidian', hindiLabel: 'कांस्य कृष्ण', isLightTheme: false },
  { key: 'pm_dk_amethyst_cosmos', label: 'Amethyst Stone', hindiLabel: 'जमुनी पाषाण', isLightTheme: false },
  { key: 'pm_dk_sapphire_ink', label: 'Sapphire Ink', hindiLabel: 'नीलम स्याही', isLightTheme: false },
  { key: 'pm_dk_garnet_vault', label: 'Garnet Vault', hindiLabel: 'ताम्र कक्ष', isLightTheme: false },
  { key: 'pm_dk_charcoal_brass', label: 'Charcoal Brass', hindiLabel: 'धूम्र पीतल', isLightTheme: false },
  { key: 'pm_dk_teal_chamber', label: 'Teal Chamber', hindiLabel: 'मयूर कक्ष', isLightTheme: false },
  { key: 'pm_dk_plum_velvet', label: 'Plum Velvet', hindiLabel: 'बैंगनी मखमल', isLightTheme: false },
  { key: 'pm_dk_copper_night', label: 'Copper Night', hindiLabel: 'ताम्र निशा', isLightTheme: false },
];

const LIGHT_STYLES: PaletteStyle[] = [
  {
    slug: 'parchment_ink',
    label: 'Parchment Ink',
    hindiLabel: 'ग्रंथ स्याही',
    frameStyle: 'editorial_luxe',
    cardRadius: 20,
    borderWidth: 2.1,
    feeling: 'Refined classical manuscript authority for Samudrika line study',
    bgPrimary: '#F7F1E5', bgSecondary: '#FFFDF8', bgTertiary: '#EAE0CC',
    surfaceCard: '#FFFDF9', surfaceCardOpacity: 0.95, surfaceInfoCard: '#F4ECDD',
    borderPrimary: '#9E6F2D', borderSecondary: '#664516',
    accent: '#A6752B', accentHighlight: '#F0CF7A', accentMuted: '#7B5C2F',
    textHeading: '#26180C', textBody: '#1F150C', textMuted: '#5C4328',
    numberBadgeBg: '#5A3818', numberBadgeText: '#FFF6DE',
    badgeBg: '#6B421A', badgeText: '#FFF8E6',
    particlePrimary: '#F7E1AC', particleSecondary: '#CFA150',
    subtitleText: '#FFF9EC', subtitleOutline: '#1E1208', subtitleBoxBg: '#1E1208',
    isLightTheme: true,
  },
  {
    slug: 'ivory_bronze',
    label: 'Ivory Bronze',
    hindiLabel: 'आइवरी कांस्य',
    frameStyle: 'sacred_yantra',
    cardRadius: 18,
    borderWidth: 2.0,
    feeling: 'Warm museum-grade gallery contrast framing the ivory palm',
    bgPrimary: '#F4EFE8', bgSecondary: '#FEFCF9', bgTertiary: '#E5DBD0',
    surfaceCard: '#FFFEFC', surfaceCardOpacity: 0.95, surfaceInfoCard: '#F0E8DE',
    borderPrimary: '#865D3B', borderSecondary: '#583A22',
    accent: '#91633D', accentHighlight: '#E3C399', accentMuted: '#6E523B',
    textHeading: '#221712', textBody: '#1D1510', textMuted: '#574031',
    numberBadgeBg: '#523421', numberBadgeText: '#FFF5E8',
    badgeBg: '#633F28', badgeText: '#FFF7EC',
    particlePrimary: '#F5DFC2', particleSecondary: '#C59A6E',
    subtitleText: '#FFF8F0', subtitleOutline: '#1D120C', subtitleBoxBg: '#1D120C',
    isLightTheme: true,
  },
];

const DARK_STYLES: PaletteStyle[] = [
  {
    slug: 'obsidian_gold',
    label: 'Obsidian Gold',
    hindiLabel: 'कृष्ण स्वर्ण',
    frameStyle: 'editorial_luxe',
    cardRadius: 20,
    borderWidth: 2.1,
    feeling: 'Signature luminous palm spotlight over pure matte charcoal',
    bgPrimary: '#0B0B0D', bgSecondary: '#16161B', bgTertiary: '#24232C',
    surfaceCard: '#121216', surfaceCardOpacity: 0.92, surfaceInfoCard: '#1C1B22',
    borderPrimary: '#E3B95E', borderSecondary: '#8B6D28',
    accent: '#F2C96B', accentHighlight: '#FFF2C6', accentMuted: '#B8A274',
    textHeading: '#FFF5DA', textBody: '#F4F2EE', textMuted: '#C9C0AF',
    numberBadgeBg: '#4A3616', numberBadgeText: '#FFF2BD',
    badgeBg: '#62471C', badgeText: '#FFF7E0',
    particlePrimary: '#FFEAB2', particleSecondary: '#D8AB54',
    subtitleText: '#FFFDF6', subtitleOutline: '#09090B', subtitleBoxBg: '#09090B',
    isLightTheme: false,
  },
  {
    slug: 'indigo_manuscript',
    label: 'Indigo Manuscript',
    hindiLabel: 'नील ग्रंथ',
    frameStyle: 'sacred_yantra',
    cardRadius: 18,
    borderWidth: 2.1,
    feeling: 'Deep scholarly midnight indigo elevating golden vector creases',
    bgPrimary: '#0A101E', bgSecondary: '#131D34', bgTertiary: '#1E2D4E',
    surfaceCard: '#0E1629', surfaceCardOpacity: 0.92, surfaceInfoCard: '#17233D',
    borderPrimary: '#DAB464', borderSecondary: '#85692B',
    accent: '#ECC570', accentHighlight: '#FFF1C8', accentMuted: '#A89F80',
    textHeading: '#FFF4D8', textBody: '#EEF2FA', textMuted: '#B8C5DD',
    numberBadgeBg: '#1D2F57', numberBadgeText: '#FFF1BA',
    badgeBg: '#2A416E', badgeText: '#FFF7E2',
    particlePrimary: '#FFE8B0', particleSecondary: '#9CB8EB',
    subtitleText: '#FFFDF6', subtitleOutline: '#060B15', subtitleBoxBg: '#060B15',
    isLightTheme: false,
  },
];

const FLAGSHIP_LIGHT: PaletteStyle = {
  slug: 'samudrika_ivory',
  label: 'Samudrika Ivory',
  hindiLabel: 'सामुद्रिक आइवरी',
  frameStyle: 'editorial_luxe',
  cardRadius: 22,
  borderWidth: 2.2,
  feeling: 'Flagship serene ivory monograph pairing antique gold and crisp lines',
  bgPrimary: '#F8F2E7', bgSecondary: '#FFFDF8', bgTertiary: '#ECE1CE',
  surfaceCard: '#FFFDF9', surfaceCardOpacity: 0.96, surfaceInfoCard: '#F5ECDC',
  borderPrimary: '#A87424', borderSecondary: '#6F4A14',
  accent: '#B57D26', accentHighlight: '#F4D47E', accentMuted: '#825D26',
  textHeading: '#27170A', textBody: '#1E140B', textMuted: '#5D401F',
  numberBadgeBg: '#623A14', numberBadgeText: '#FFF6D8',
  badgeBg: '#734417', badgeText: '#FFF8E2',
  particlePrimary: '#FFEAA8', particleSecondary: '#DCA94C',
  subtitleText: '#FFF9EC', subtitleOutline: '#1E1107', subtitleBoxBg: '#1E1107',
  isLightTheme: true,
};

const FLAGSHIP_DARK: PaletteStyle = {
  slug: 'atelier_black_gold',
  label: 'Atelier Black Gold',
  hindiLabel: 'स्वर्ण श्यामल',
  frameStyle: 'editorial_luxe',
  cardRadius: 22,
  borderWidth: 2.3,
  feeling: 'Flagship dark studio spotlight with razor-sharp illuminated palm lines',
  bgPrimary: '#08080A', bgSecondary: '#141317', bgTertiary: '#211F26',
  surfaceCard: '#100F13', surfaceCardOpacity: 0.92, surfaceInfoCard: '#19171E',
  borderPrimary: '#E8BC5A', borderSecondary: '#917024',
  accent: '#F5CB6E', accentHighlight: '#FFF3CC', accentMuted: '#C2A872',
  textHeading: '#FFF6DC', textBody: '#F6F3EC', textMuted: '#CFC4AE',
  numberBadgeBg: '#4C3614', numberBadgeText: '#FFF2C0',
  badgeBg: '#6E4C1B', badgeText: '#FFF8E4',
  particlePrimary: '#FFEBAA', particleSecondary: '#E5B252',
  subtitleText: '#FFFDF6', subtitleOutline: '#060608', subtitleBoxBg: '#060608',
  isLightTheme: false,
};

export function isPalmistryTemplateId(id?: string | null): boolean {
  if (!id) return false;
  return id.startsWith('pm_');
}

export function getPalmistryTemplateIds(): string[] {
  const ids: string[] = [];
  for (const backdrop of PALMISTRY_BACKDROPS) {
    const styles = backdrop.isLightTheme ? LIGHT_STYLES : DARK_STYLES;
    for (const cp of PALMISTRY_CENTERPIECES) {
      for (const st of styles) {
        ids.push(`pm_${backdrop.key.slice(6)}_${cp.key}_${st.slug}`);
      }
    }
  }
  const lightBds = PALMISTRY_BACKDROPS.filter((b) => b.isLightTheme);
  const darkBds = PALMISTRY_BACKDROPS.filter((b) => !b.isLightTheme);
  PALMISTRY_CENTERPIECES.forEach((cp, idx) => {
    const lb = lightBds[idx % lightBds.length];
    const db = darkBds[idx % darkBds.length];
    ids.push(`pm_sig_lt_${cp.key}_${lb.key.slice(6)}`);
    ids.push(`pm_sig_dk_${cp.key}_${db.key.slice(6)}`);
  });
  return ids;
}

export function buildPalmistryExpansionTemplates<TTypography, TTemplate>(
  typography: TTypography,
  startCode = 1573
): Record<string, TTemplate> {
  const result: Record<string, unknown> = {};
  let codeNum = startCode;

  for (const backdrop of PALMISTRY_BACKDROPS) {
    const styles = backdrop.isLightTheme ? LIGHT_STYLES : DARK_STYLES;
    const bdShort = backdrop.key.slice(6);
    for (const cp of PALMISTRY_CENTERPIECES) {
      for (const st of styles) {
        const id = `pm_${bdShort}_${cp.key}_${st.slug}`;
        const code = String(codeNum).padStart(4, '0');
        const name = `${cp.shortName} ${backdrop.label} · ${st.label}`;
        const hindiName = `${cp.hindiShort} ${backdrop.hindiLabel} · ${st.hindiLabel}`;
        result[id] = {
          id,
          code,
          name,
          hindiName,
          tagline: `Palmistry & Hand Secrets · ${cp.title} · ${backdrop.label}`,
          description: `Palmistry exclusive design pairing ${cp.title} over the ${backdrop.label} backdrop with ${st.label} (${backdrop.isLightTheme ? 'Light' : 'Dark'}) typography.`,
          feeling: st.feeling,
          layoutVariant: 'broadcast_astro_reel',
          legacyThemeName: name,
          deityKey: cp.key,
          deityName: cp.title,
          deityHindiName: cp.hindiName,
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

  const lightBds = PALMISTRY_BACKDROPS.filter((b) => b.isLightTheme);
  const darkBds = PALMISTRY_BACKDROPS.filter((b) => !b.isLightTheme);
  PALMISTRY_CENTERPIECES.forEach((cp, idx) => {
    const pairs = [
      { mode: 'lt', bd: lightBds[idx % lightBds.length], st: FLAGSHIP_LIGHT },
      { mode: 'dk', bd: darkBds[idx % darkBds.length], st: FLAGSHIP_DARK },
    ];
    for (const p of pairs) {
      const bdShort = p.bd.key.slice(6);
      const id = `pm_sig_${p.mode}_${cp.key}_${bdShort}`;
      const code = String(codeNum).padStart(4, '0');
      const name = `${cp.shortName} ${p.st.label} (${p.bd.label})`;
      const hindiName = `${cp.hindiShort} ${p.st.hindiLabel} (${p.bd.hindiLabel})`;
      result[id] = {
        id,
        code,
        name,
        hindiName,
        tagline: `Palmistry Signature · ${cp.title}`,
        description: `Palmistry flagship ${p.st.isLightTheme ? 'light' : 'dark'} edition combining ${cp.title} with the ${p.bd.label} backdrop.`,
        feeling: p.st.feeling,
        layoutVariant: 'broadcast_astro_reel',
        legacyThemeName: name,
        deityKey: cp.key,
        deityName: cp.title,
        deityHindiName: cp.hindiName,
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

  return result as Record<string, TTemplate>;
}
