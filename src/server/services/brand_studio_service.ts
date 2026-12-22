import crypto from 'crypto';
import type { AppDb } from '../db/app_db';
import {
  BrandDesignPreset,
  BrandIdentity,
  BrandReadinessResult,
  resolveBrandIdentity,
  selectStarterDesignTemplateIds,
  validateBrandReadiness,
} from '../../shared/brandIsolation';
import { KeptLordKey } from '../../shared/templateRotation';
import { TEMPLATE_LIST, resolveVideoTemplate } from '../../shared/videoDesignSystem';
import { resolveBrandExpansionSlug } from '../db/brandExpansionSeed';
import { normalizeText } from '../engines/uniqueness_engine';

export interface BrandDesignItem {
  designKey: string;
  brandGroupId: number;
  templateId: string;
  displayName: string;
  deityKey: string;
  isLightTheme: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BrandHookItem {
  id: number;
  phraseKey: string;
  brandGroupId: number;
  language: 'hi' | 'en';
  category: string;
  sentiment: 'positive' | 'neutral' | 'cautious';
  text: string;
  cooldownDays: number;
  isActive: boolean;
  createdAt: string;
}

export interface BrandReadinessSummary {
  brandGroupId: number;
  activeDesignCount: number;
  totalDesignCount: number;
  activeHookCountTotal: number;
  activeHookCountHi: number;
  activeHookCountEn: number;
  hookCountOpening: number;
  hookCount3Rashi: number;
  readiness: BrandReadinessResult;
}

export type StarterHookPack =
  | 'rashifal'
  | 'panchang'
  | 'numerology'
  | 'both'
  | 'rashifal_3rashi'
  | 'opening_hooks'
  | 'all_starters';

const NUMEROLOGY_STARTER_HOOKS: Array<{
  key: string;
  language: 'hi' | 'en';
  sentiment: 'positive' | 'neutral' | 'cautious';
  text: string;
}> = [
  // Hindi (30)
  { key: 'NUM_HI_01', language: 'hi', sentiment: 'positive', text: 'आज का सार्वभौमिक अंक और आपका मूलांक मिलकर धन व कार्य में नया अवसर खोल रहे हैं — जानिए सही दिशा!' },
  { key: 'NUM_HI_02', language: 'hi', sentiment: 'neutral', text: 'अंक ज्योतिष गणना के अनुसार आज का दिन मूलांक 1 से 9 के लिए निर्णय और संवाद की स्पष्ट परीक्षा लेगा।' },
  { key: 'NUM_HI_03', language: 'hi', sentiment: 'positive', text: 'अपने मूलांक के स्वामी ग्रह की आज की चाल समझें और जानें कौन सा समय आपके लिए सबसे शुभ है।' },
  { key: 'NUM_HI_04', language: 'hi', sentiment: 'cautious', text: 'अंक ऊर्जा चेतावनी: आज भावनाओं में बहकर आर्थिक निर्णय न लें, पहले अपने मूलांक का सामंजस्य जांचें।' },
  { key: 'NUM_HI_05', language: 'hi', sentiment: 'positive', text: 'आज यूनिवर्सल डे नंबर के प्रभाव से कुछ विशेष मूलांकों के रुके हुए कार्य अचानक गति पकड़ सकते हैं।' },
  { key: 'NUM_HI_06', language: 'hi', sentiment: 'neutral', text: 'सूर्य, चंद्र, गुरु और शनि से जुड़े आपके मूलांक का आज का शुद्ध अंक विश्लेषण और व्यावहारिक उपाय जानिए।' },
  { key: 'NUM_HI_07', language: 'hi', sentiment: 'positive', text: 'मूलांक और भाग्यांक का शुभ योग आज करियर, साझेदारी और नई शुरुआत में मजबूत सहयोग दे रहा है।' },
  { key: 'NUM_HI_08', language: 'hi', sentiment: 'neutral', text: 'आज का शुभ अंक और अनुकूल रंग चुनकर दिन की शुरुआत करने से मानसिक एकाग्रता कई गुना बढ़ सकती है।' },
  { key: 'NUM_HI_09', language: 'hi', sentiment: 'cautious', text: 'यदि आज आपका घर्षण सूचकांक ऊंचा है, तो विवाद के बजाय शांत योजना पर ध्यान देना ही सबसे बड़ा उपाय है।' },
  { key: 'NUM_HI_10', language: 'hi', sentiment: 'positive', text: 'ग्रह मैत्री सारणी के आधार पर आज का अंक संकेत बताता है कि निरंतर प्रयास करने वालों को लाभ अवश्य मिलेगा।' },
  { key: 'NUM_HI_11', language: 'hi', sentiment: 'positive', text: 'आज की अंक-ऊर्जा व्यापारिक सौदों और रचनात्मक योजनाओं के लिए विशेष रूप से अनुकूल दिखाई दे रही है।' },
  { key: 'NUM_HI_12', language: 'hi', sentiment: 'neutral', text: 'जानिए आपके जन्म की तारीख से जुड़ा मूलांक आज रिश्तों, कामकाज और स्वास्थ्य पर क्या प्रभाव डाल रहा है।' },
  { key: 'NUM_HI_13', language: 'hi', sentiment: 'cautious', text: 'अंक संतुलन सलाह: आज किसी भी दस्तावेज़ पर हस्ताक्षर या बड़े खर्च से पहले दो बार जांच अवश्य करें।' },
  { key: 'NUM_HI_14', language: 'hi', sentiment: 'positive', text: 'मंगल और गुरु के अंक-तालमेल से आज नेतृत्व, साहस और निर्णय क्षमता में स्पष्ट निखार आ सकता है।' },
  { key: 'NUM_HI_15', language: 'hi', sentiment: 'neutral', text: 'आज का अंक फल स्पष्ट करता है कि सही समय पर बोला गया शांत शब्द बड़े अवरोध को भी अवसर में बदल सकता है।' },
  { key: 'NUM_HI_16', language: 'hi', sentiment: 'positive', text: 'बुध और शुक्र की अंक-दृष्टि आज संवाद, शिक्षा और कला से जुड़े जातकों को विशेष पहचान दिला सकती है।' },
  { key: 'NUM_HI_17', language: 'hi', sentiment: 'neutral', text: 'दैनिक अंक ज्योतिष विश्लेषण: आज किस मूलांक को धैर्य रखना है और किसे पहल करनी है, पूरा विवरण देखें।' },
  { key: 'NUM_HI_18', language: 'hi', sentiment: 'cautious', text: 'आज राहु-केतु प्रभावित अंकों के लिए जल्दबाजी और अनावश्यक बहस से बचना ही दिन को सफल बनाएगा।' },
  { key: 'NUM_HI_19', language: 'hi', sentiment: 'positive', text: 'शुभ अंक के सहयोग से आज पुराने मित्र या सहकर्मी से लाभकारी समाचार प्राप्त होने का संकेत बन रहा है।' },
  { key: 'NUM_HI_20', language: 'hi', sentiment: 'neutral', text: 'अपने मूलांक की दैनिक सामंजस्य प्रतिशत के अनुसार आज अपने प्रमुख कार्यों की प्राथमिकता तय करें।' },
  { key: 'NUM_HI_21', language: 'hi', sentiment: 'positive', text: 'अंक शास्त्र के अनुसार आज का दिन अनुशासित दिनचर्या और आर्थिक बचत की नई योजना के लिए अत्यंत श्रेष्ठ है।' },
  { key: 'NUM_HI_22', language: 'hi', sentiment: 'neutral', text: 'चंद्र प्रभावित मूलांकों के लिए आज आत्मचिंतन, परिवार के साथ समय और संतुलित निर्णय विशेष फलदायी होंगे।' },
  { key: 'NUM_HI_23', language: 'hi', sentiment: 'cautious', text: 'आज के अंक-योग संकेत देते हैं कि अधूरे काम पूरे किए बिना नया जोखिम लेना तनाव बढ़ा सकता है।' },
  { key: 'NUM_HI_24', language: 'hi', sentiment: 'positive', text: 'शनि के अनुशासित अंक प्रभाव से आज कठिन परिश्रम करने वालों को स्थायी सम्मान और प्रगति मिलेगी।' },
  { key: 'NUM_HI_25', language: 'hi', sentiment: 'neutral', text: 'वैदिक अंकगणित और ग्रह मैत्री के आधार पर आज के पूरे दिन का संतुलन और शुभ रंग यहां जानें।' },
  { key: 'NUM_HI_26', language: 'hi', sentiment: 'positive', text: 'आज की तारीख का योग आपके भीतर छिपी नेतृत्व क्षमता और रचनात्मक ऊर्जा को जगाने का अवसर लाया है।' },
  { key: 'NUM_HI_27', language: 'hi', sentiment: 'cautious', text: 'अंक सावधानी: आज मीठी बातों या जल्द लाभ वाले प्रस्तावों की वास्तविकता परखकर ही कदम बढ़ाएं।' },
  { key: 'NUM_HI_28', language: 'hi', sentiment: 'neutral', text: 'मूलांक 1 से 9 का आज का पूरा सार — जानें करियर, धन, संबंध और आज की एक सरल अंक-सावधानी।' },
  { key: 'NUM_HI_29', language: 'hi', sentiment: 'positive', text: 'सकारात्मक अंक कंपन के साथ आज का दिन अटके हुए भुगतान और जरूरी बातचीत को आगे बढ़ाने के लिए उत्तम है।' },
  { key: 'NUM_HI_30', language: 'hi', sentiment: 'neutral', text: 'प्रतिदिन बदलते सार्वभौमिक अंक के साथ अपने मूलांक का तालमेल बिठाकर जीवन में स्पष्टता और शांति लाएं।' },

  // English (30)
  { key: 'NUM_EN_01', language: 'en', sentiment: 'positive', text: 'Today’s Universal Day Number aligns cleanly with your Mulank — discover where career and money momentum build.' },
  { key: 'NUM_EN_02', language: 'en', sentiment: 'neutral', text: 'According to Vedic planetary numerology, today’s date tests clarity, pacing, and disciplined choices across Mulanks 1–9.' },
  { key: 'NUM_EN_03', language: 'en', sentiment: 'positive', text: 'Check how today’s ruling planet harmony boosts your Mulank’s lucky color, lucky digit, and priority decisions.' },
  { key: 'NUM_EN_04', language: 'en', sentiment: 'cautious', text: 'Numerology alert: avoid reactive spending today until you verify your Mulank harmony and friction index.' },
  { key: 'NUM_EN_05', language: 'en', sentiment: 'positive', text: 'Under today’s Universal Day vibration, stalled proposals for aligned Mulank numbers can gain sudden traction.' },
  { key: 'NUM_EN_06', language: 'en', sentiment: 'neutral', text: 'Explore the 9x9 Vedic planetary harmony matrix for your Mulank with practical focus areas for today.' },
  { key: 'NUM_EN_07', language: 'en', sentiment: 'positive', text: 'A supportive Mulank and Universal Day alignment rewards decisive leadership and thoughtful outreach today.' },
  { key: 'NUM_EN_08', language: 'en', sentiment: 'neutral', text: 'Start your schedule with today’s lucky color and number cues to keep conversations structured and calm.' },
  { key: 'NUM_EN_09', language: 'en', sentiment: 'cautious', text: 'Higher friction numbers today call for calm verification, shorter meetings, and zero rushed promises.' },
  { key: 'NUM_EN_10', language: 'en', sentiment: 'positive', text: 'Planetary digit friendship scores highlight steady execution and smart budgeting as today’s winning formula.' },
  { key: 'NUM_EN_11', language: 'en', sentiment: 'positive', text: 'Today’s numerology frequency strongly supports creative pitches, learning, and constructive partnerships.' },
  { key: 'NUM_EN_12', language: 'en', sentiment: 'neutral', text: 'See how your birth-number Mulank interacts with today’s Universal Day across work, finance, and wellness.' },
  { key: 'NUM_EN_13', language: 'en', sentiment: 'cautious', text: 'Number balance reminder: double-check numbers, invoices, and travel timing before committing today.' },
  { key: 'NUM_EN_14', language: 'en', sentiment: 'positive', text: 'Solar and Jupiterian number alignment brings crisp confidence and clear problem-solving for focused natives.' },
  { key: 'NUM_EN_15', language: 'en', sentiment: 'neutral', text: 'Measured pacing outperforms haste under today’s date vibration — align your top task with your peak harmony.' },
  { key: 'NUM_EN_16', language: 'en', sentiment: 'positive', text: 'Mercury and Venus digit harmonics favor clear communication, client follow-ups, and tasteful creativity.' },
  { key: 'NUM_EN_17', language: 'en', sentiment: 'neutral', text: 'Daily Mulank briefing: see which birth numbers should push forward today and which benefit from quiet review.' },
  { key: 'NUM_EN_18', language: 'en', sentiment: 'cautious', text: 'Rahu and Ketu number influences today advise stepping back from unnecessary friction and keeping plans simple.' },
  { key: 'NUM_EN_19', language: 'en', sentiment: 'positive', text: 'Harmonious digit resonance signals encouraging feedback from mentors, colleagues, or pending clients today.' },
  { key: 'NUM_EN_20', language: 'en', sentiment: 'neutral', text: 'Use today’s Mulank harmony percentage to decide when to negotiate and when to organize quietly.' },
  { key: 'NUM_EN_21', language: 'en', sentiment: 'positive', text: 'Vedic numerology guidance points to steady financial planning and clearing delayed responsibilities today.' },
  { key: 'NUM_EN_22', language: 'en', sentiment: 'neutral', text: 'Lunar-ruled numbers gain clarity today through peaceful dialogue, mindful pacing, and consistent routines.' },
  { key: 'NUM_EN_23', language: 'en', sentiment: 'cautious', text: 'Today’s number matrix warns against overcommitting bandwidth before closing yesterday’s unfinished work.' },
  { key: 'NUM_EN_24', language: 'en', sentiment: 'positive', text: 'Saturn-aligned number discipline rewards patient builders with tangible, long-lasting progress today.' },
  { key: 'NUM_EN_25', language: 'en', sentiment: 'neutral', text: 'Grounded in deterministic Vedic numerology, here is your complete daily focus, lucky cue, and caution.' },
  { key: 'NUM_EN_26', language: 'en', sentiment: 'positive', text: 'Today’s Universal Day opens a clear window for leadership, skill growth, and confident decision-making.' },
  { key: 'NUM_EN_27', language: 'en', sentiment: 'cautious', text: 'Look past surface urgency today — verify terms and trust structured facts over speculative shortcuts.' },
  { key: 'NUM_EN_28', language: 'en', sentiment: 'neutral', text: 'Mulank 1–9 daily summary: career outlook, money discipline, relationships, and one key numeric caution.' },
  { key: 'NUM_EN_29', language: 'en', sentiment: 'positive', text: 'Clean planetary digit flow today supports clearing stuck payments and structuring high-priority goals.' },
  { key: 'NUM_EN_30', language: 'en', sentiment: 'neutral', text: 'Aligning your daily rhythm with your Mulank and Universal Day brings steadier clarity and calmer outcomes.' },
];

export async function getBrandIdentityForGroup(db: AppDb, brandGroupId?: number | null): Promise<BrandIdentity> {
  if (!brandGroupId) {
    return resolveBrandIdentity(null);
  }
  const row = await db.get<{
    name: string;
    brand_wordmark?: string;
    handle_label?: string;
    website_label?: string;
    cta_tagline?: string;
    cta_subscribe_label?: string;
    cta_subscribe_sub?: string;
    hashtag_base?: string;
  }>(
    `SELECT name, brand_wordmark, handle_label, website_label, cta_tagline, cta_subscribe_label, cta_subscribe_sub, hashtag_base
     FROM brand_groups WHERE id = ?`,
    brandGroupId
  );
  if (!row) {
    return resolveBrandIdentity(null);
  }
  return resolveBrandIdentity({
    name: row.name,
    brandWordmark: row.brand_wordmark,
    handleLabel: row.handle_label,
    websiteLabel: row.website_label,
    ctaTagline: row.cta_tagline,
    ctaSubscribeLabel: row.cta_subscribe_label,
    ctaSubscribeSub: row.cta_subscribe_sub,
    hashtagBase: row.hashtag_base,
  });
}

async function assertBrandExists(db: AppDb, brandGroupId: number): Promise<{
  id: number;
  name: string;
  language_scope: 'hi' | 'en' | 'common';
  include_videos: number;
  include_carousels: number;
  include_images: number;
}> {
  const row = await db.get<{
    id: number;
    name: string;
    language_scope: 'hi' | 'en' | 'common';
    include_videos: number;
    include_carousels: number;
    include_images: number;
  }>(
    `SELECT id, name, language_scope, include_videos, include_carousels, include_images
     FROM brand_groups WHERE id = ?`,
    brandGroupId
  );
  if (!row) {
    throw new Error(`Brand ID ${brandGroupId} not found.`);
  }
  return row;
}

export async function listBrandDesigns(db: AppDb, brandGroupId: number): Promise<BrandDesignItem[]> {
  const rows = await db.all<{
    design_key: string;
    brand_group_id: number;
    template_id: string;
    display_name: string;
    deity_key: string;
    is_light_theme: number;
    is_active: number;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT design_key, brand_group_id, template_id, display_name, deity_key, is_light_theme, is_active, created_at, updated_at
     FROM brand_designs
     WHERE brand_group_id = ?
     ORDER BY is_active DESC, deity_key ASC, is_light_theme DESC, design_key ASC`,
    brandGroupId
  );

  return rows.map((r) => ({
    designKey: r.design_key,
    brandGroupId: r.brand_group_id,
    templateId: r.template_id,
    displayName: r.display_name,
    deityKey: r.deity_key,
    isLightTheme: Boolean(r.is_light_theme),
    isActive: Boolean(r.is_active),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function getAllowedTemplateIdsForBrand(db: AppDb, brandGroupId: number): Promise<string[]> {
  const rows = await db.all<{ template_id: string }>(
    `SELECT template_id FROM brand_designs WHERE brand_group_id = ? AND is_active = 1 ORDER BY design_key ASC`,
    brandGroupId
  );
  return Array.from(new Set(rows.map((r) => r.template_id)));
}

export async function addBrandDesign(
  db: AppDb,
  brandGroupId: number,
  params: { templateId: string; displayName?: string }
): Promise<BrandDesignItem> {
  const brand = await assertBrandExists(db, brandGroupId);
  const tpl = resolveVideoTemplate(params.templateId);
  const designKey = `b${brandGroupId}:${tpl.id}`;
  const displayName = (params.displayName || '').trim() || `${tpl.name} (${brand.name})`;

  await db.run(
    `INSERT INTO brand_designs (design_key, brand_group_id, template_id, display_name, deity_key, is_light_theme, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)
     ON CONFLICT(design_key) DO UPDATE SET
       is_active = 1,
       display_name = excluded.display_name,
       updated_at = datetime('now')`,
    designKey,
    brandGroupId,
    tpl.id,
    displayName,
    tpl.deityKey,
    tpl.colors.isLightTheme ? 1 : 0
  );

  return (await listBrandDesigns(db, brandGroupId)).find((d) => d.designKey === designKey)!;
}

export async function importBrandDesignPack(
  db: AppDb,
  brandGroupId: number,
  preset: BrandDesignPreset,
  lordKey?: KeptLordKey | 'all' | null
): Promise<{ added: number; totalActive: number }> {
  const brand = await assertBrandExists(db, brandGroupId);
  const brandRow = await db.get<{ content_types_json: string | null }>(
    `SELECT content_types_json FROM brand_groups WHERE id = ?`,
    brandGroupId
  );
  const expansionSlug = resolveBrandExpansionSlug(brand.name, brandRow?.content_types_json);
  const templateIds = selectStarterDesignTemplateIds(preset, lordKey, expansionSlug);
  const templateMap = new Map(TEMPLATE_LIST.map((t) => [t.id, t]));

  let added = 0;
  await db.transaction(async (tx) => {
    for (const tplId of templateIds) {
      const tpl = templateMap.get(tplId);
      if (!tpl) continue;
      const key = `b${brandGroupId}:${tpl.id}`;
      const existing = await tx.get<{ is_active: number }>(
        `SELECT is_active FROM brand_designs WHERE design_key = ?`,
        key
      );
      await tx.run(
        `INSERT INTO brand_designs (design_key, brand_group_id, template_id, display_name, deity_key, is_light_theme, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)
         ON CONFLICT(design_key) DO UPDATE SET is_active = 1, updated_at = datetime('now')`,
        key,
        brandGroupId,
        tpl.id,
        `${tpl.name} (${brand.name})`,
        tpl.deityKey,
        tpl.colors.isLightTheme ? 1 : 0
      );
      if (!existing || !existing.is_active) added++;
    }
  });

  const totalActive = (await getAllowedTemplateIdsForBrand(db, brandGroupId)).length;
  return { added, totalActive };
}

export async function updateBrandDesign(
  db: AppDb,
  brandGroupId: number,
  designKey: string,
  patch: { displayName?: string; isActive?: boolean }
): Promise<BrandDesignItem> {
  const existing = await db.get<{ display_name: string; is_active: number }>(
    `SELECT * FROM brand_designs WHERE design_key = ? AND brand_group_id = ?`,
    designKey,
    brandGroupId
  );
  if (!existing) {
    throw new Error('Brand design not found.');
  }
  const nextName = patch.displayName ? patch.displayName.trim().slice(0, 120) : existing.display_name;
  const nextActive = patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : existing.is_active;

  await db.run(
    `UPDATE brand_designs
     SET display_name = ?, is_active = ?, updated_at = datetime('now')
     WHERE design_key = ? AND brand_group_id = ?`,
    nextName,
    nextActive,
    designKey,
    brandGroupId
  );

  return (await listBrandDesigns(db, brandGroupId)).find((d) => d.designKey === designKey)!;
}

export async function deleteBrandDesign(db: AppDb, brandGroupId: number, designKey: string): Promise<void> {
  await db.run(`DELETE FROM brand_designs WHERE design_key = ? AND brand_group_id = ?`, designKey, brandGroupId);
}

export async function clearBrandDesigns(db: AppDb, brandGroupId: number): Promise<number> {
  const info = await db.run(`DELETE FROM brand_designs WHERE brand_group_id = ?`, brandGroupId);
  return info.changes;
}

export async function listBrandHooks(
  db: AppDb,
  brandGroupId: number,
  filters?: { language?: 'hi' | 'en'; category?: 'hook' | 'reel_hook_3rashi' | 'opening_hook'; search?: string; limit?: number }
): Promise<BrandHookItem[]> {
  const where: string[] = [`brand_group_id = ?`, `category IN ('hook', 'reel_hook_3rashi', 'opening_hook')`];
  const args: Array<string | number> = [brandGroupId];

  if (filters?.language) {
    where.push(`language = ?`);
    args.push(filters.language);
  }
  if (filters?.category) {
    where.push(`category = ?`);
    args.push(filters.category);
  }
  if (filters?.search && filters.search.trim()) {
    where.push(`text LIKE ?`);
    args.push(`%${filters.search.trim()}%`);
  }

  const limit = Math.max(1, Math.min(5000, filters?.limit ?? 2500));
  const rows = await db.all<{
    id: number;
    phrase_key: string;
    brand_group_id: number;
    language: 'hi' | 'en';
    category: string;
    sentiment: 'positive' | 'neutral' | 'cautious';
    text: string;
    cooldown_days: number;
    is_active: number;
    created_at: string;
  }>(
    `SELECT id, phrase_key, brand_group_id, language, category, sentiment, text, cooldown_days, is_active, created_at
     FROM phrases
     WHERE ${where.join(' AND ')}
     ORDER BY is_active DESC, id DESC
     LIMIT ?`,
    ...args,
    limit
  );

  return rows.map((r) => ({
    id: r.id,
    phraseKey: r.phrase_key,
    brandGroupId: r.brand_group_id,
    language: r.language,
    category: r.category,
    sentiment: r.sentiment,
    text: r.text,
    cooldownDays: r.cooldown_days,
    isActive: Boolean(r.is_active),
    createdAt: r.created_at,
  }));
}

export async function createBrandHook(
  db: AppDb,
  brandGroupId: number,
  params: {
    text: string;
    language: 'hi' | 'en';
    category?: 'hook' | 'opening_hook' | 'reel_hook_3rashi';
    sentiment?: 'positive' | 'neutral' | 'cautious';
    cooldownDays?: number;
  }
): Promise<BrandHookItem> {
  await assertBrandExists(db, brandGroupId);
  const cleanText = params.text.trim();
  if (!cleanText || cleanText.length < 6) {
    throw new Error('Hook text must be at least 6 characters.');
  }
  const category =
    params.category === 'reel_hook_3rashi'
      ? 'reel_hook_3rashi'
      : params.category === 'opening_hook'
        ? 'opening_hook'
        : 'hook';
  const sentiment = params.sentiment || 'neutral';
  const cooldownDays = Math.max(1, Math.min(90, Math.round(params.cooldownDays ?? 14)));
  const norm = normalizeText(cleanText);

  const existing = await db.all<{ id: number; text: string }>(
    `SELECT id, text FROM phrases
     WHERE brand_group_id = ? AND language = ? AND category = ?`,
    brandGroupId,
    params.language,
    category
  );
  const dup = existing.find((e) => normalizeText(e.text) === norm);
  if (dup) {
    await db.run(`UPDATE phrases SET is_active = 1 WHERE id = ? AND brand_group_id = ?`, dup.id, brandGroupId);
    return (await listBrandHooks(db, brandGroupId, { limit: 5000 })).find((h) => h.id === dup.id)!;
  }

  const phraseKey = `B${brandGroupId}_${category.toUpperCase()}_${params.language.toUpperCase()}_${crypto
    .randomBytes(4)
    .toString('hex')}`;

  const info = await db.run(
    `INSERT INTO phrases (
       phrase_key, language, category, sentiment, planet, house, text, tags, cooldown_days, brand_group_id, is_active
     ) VALUES (?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, 1)`,
    phraseKey,
    params.language,
    category,
    sentiment,
    cleanText,
    JSON.stringify([`brand_${brandGroupId}`]),
    cooldownDays,
    brandGroupId
  );

  return (await listBrandHooks(db, brandGroupId, { limit: 1000 })).find((h) => h.id === Number(info.lastInsertRowid))!;
}

export async function bulkImportBrandHooks(
  db: AppDb,
  brandGroupId: number,
  params: {
    lines: string[];
    language: 'hi' | 'en';
    category?: 'hook' | 'reel_hook_3rashi';
    sentiment?: 'positive' | 'neutral' | 'cautious';
    cooldownDays?: number;
  }
): Promise<{ added: number; skippedDuplicates: number }> {
  await assertBrandExists(db, brandGroupId);
  const category = params.category === 'reel_hook_3rashi' ? 'reel_hook_3rashi' : 'hook';
  const sentiment = params.sentiment || 'neutral';
  const cooldownDays = Math.max(1, Math.min(90, Math.round(params.cooldownDays ?? 14)));

  const existing = await db.all<{ text: string }>(
    `SELECT text FROM phrases WHERE brand_group_id = ? AND language = ? AND category = ?`,
    brandGroupId,
    params.language,
    category
  );
  const seen = new Set(existing.map((e) => normalizeText(e.text)));

  let added = 0;
  let skippedDuplicates = 0;
  await db.transaction(async (tx) => {
    for (const raw of params.lines) {
      const clean = raw.trim();
      if (clean.length < 6) continue;
      const norm = normalizeText(clean);
      if (!norm || seen.has(norm)) {
        skippedDuplicates++;
        continue;
      }
      seen.add(norm);
      const phraseKey = `B${brandGroupId}_${category.toUpperCase()}_${params.language.toUpperCase()}_${crypto
        .randomBytes(4)
        .toString('hex')}`;
      await tx.run(
        `INSERT INTO phrases (
           phrase_key, language, category, sentiment, planet, house, text, tags, cooldown_days, brand_group_id, is_active
         ) VALUES (?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, 1)`,
        phraseKey,
        params.language,
        category,
        sentiment,
        clean,
        JSON.stringify([`brand_${brandGroupId}`]),
        cooldownDays,
        brandGroupId
      );
      added++;
    }
  });

  return { added, skippedDuplicates };
}

export async function importStarterHooksForBrand(
  db: AppDb,
  brandGroupId: number,
  pack: StarterHookPack
): Promise<{ added: number; totalActive: number }> {
  const brand = await assertBrandExists(db, brandGroupId);
  const identity = await getBrandIdentityForGroup(db, brandGroupId);

  const include3Rashi = pack === 'rashifal' || pack === 'rashifal_3rashi' || pack === 'both' || pack === 'all_starters';
  const includeOpening = pack === 'panchang' || pack === 'opening_hooks' || pack === 'both' || pack === 'all_starters';
  const includeNumerology = pack === 'numerology' || pack === 'all_starters';

  const cats: string[] = [];
  if (include3Rashi) cats.push('reel_hook_3rashi');
  if (includeOpening) cats.push('hook');

  const starters =
    cats.length > 0
      ? await db.all<{
          phrase_key: string;
          language: 'hi' | 'en';
          category: string;
          sentiment: 'positive' | 'neutral' | 'cautious';
          planet: string | null;
          house: number | null;
          text: string;
          tags: string;
          cooldown_days: number;
        }>(
          `SELECT phrase_key, language, category, sentiment, planet, house, text, tags, cooldown_days
           FROM phrases
           WHERE brand_group_id IS NULL
             AND is_active = 1
             AND category IN (${cats.map(() => '?').join(',')})
             AND phrase_key NOT LIKE 'RASHIFAL_%'
           ORDER BY id ASC`,
          ...cats
        )
      : [];

  const existing = await db.all<{ language: string; category: string; text: string }>(
    `SELECT language, category, text FROM phrases WHERE brand_group_id = ?`,
    brandGroupId
  );
  const existingSet = new Set(existing.map((e) => `${e.language}::${e.category}::${normalizeText(e.text)}`));

  const insertSql = `INSERT OR IGNORE INTO phrases (
     phrase_key, language, category, sentiment, planet, house, text, tags, cooldown_days, brand_group_id, is_active
   ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`;

  const personalizeStarterText = (rawText: string): string => {
    const wordmark = identity.brandWordmark || brand.name;
    return rawText
      .replace(/Dashamarg Vedic Insights/gi, wordmark)
      .replace(/दशमार्ग वैदिक स्टूडियो/g, wordmark)
      .replace(/\bDashamarg\b/gi, wordmark)
      .replace(/दशमार्ग/g, wordmark);
  };

  let added = 0;
  await db.transaction(async (tx) => {
    for (const s of starters) {
      const text = s.category === 'hook' ? personalizeStarterText(s.text) : s.text;
      const fp = `${s.language}::${s.category}::${normalizeText(text)}`;
      if (existingSet.has(fp)) continue;
      existingSet.add(fp);
      const key = `B${brandGroupId}_${s.phrase_key}`;
      const info = await tx.run(
        insertSql,
        key,
        s.language,
        s.category,
        s.sentiment,
        s.planet,
        s.house,
        text,
        s.tags,
        s.cooldown_days,
        brandGroupId
      );
      if (info.changes > 0) added++;
    }

    if (includeNumerology) {
      for (const n of NUMEROLOGY_STARTER_HOOKS) {
        const fp = `${n.language}::hook::${normalizeText(n.text)}`;
        if (existingSet.has(fp)) continue;
        existingSet.add(fp);
        const key = `B${brandGroupId}_${n.key}`;
        const info = await tx.run(
          insertSql,
          key,
          n.language,
          'hook',
          n.sentiment,
          null,
          null,
          n.text,
          JSON.stringify(['numerology', `brand_${brandGroupId}`]),
          14,
          brandGroupId
        );
        if (info.changes > 0) added++;
      }
    }
  });

  const totalActive =
    (
      await db.get<{ c: number }>(
        `SELECT COUNT(*) AS c FROM phrases
         WHERE brand_group_id = ? AND is_active = 1 AND category IN ('hook', 'reel_hook_3rashi', 'opening_hook')`,
        brandGroupId
      )
    )?.c ?? 0;

  return { added, totalActive };
}

export async function updateBrandHook(
  db: AppDb,
  brandGroupId: number,
  hookId: number,
  patch: { text?: string; isActive?: boolean }
): Promise<BrandHookItem> {
  const existing = await db.get<{ id: number; text: string; is_active: number }>(
    `SELECT id, text, is_active FROM phrases WHERE id = ? AND brand_group_id = ?`,
    hookId,
    brandGroupId
  );
  if (!existing) {
    throw new Error('Brand hook not found.');
  }
  const nextText = patch.text !== undefined ? patch.text.trim() : existing.text;
  if (nextText.length < 6) {
    throw new Error('Hook text must be at least 6 characters.');
  }
  const nextActive = patch.isActive !== undefined ? (patch.isActive ? 1 : 0) : existing.is_active;
  await db.run(
    `UPDATE phrases SET text = ?, is_active = ? WHERE id = ? AND brand_group_id = ?`,
    nextText,
    nextActive,
    hookId,
    brandGroupId
  );
  return (await listBrandHooks(db, brandGroupId, { limit: 1000 })).find((h) => h.id === hookId)!;
}

export async function deleteBrandHook(db: AppDb, brandGroupId: number, hookId: number): Promise<void> {
  await db.run(`DELETE FROM phrases WHERE id = ? AND brand_group_id = ?`, hookId, brandGroupId);
}

export async function clearBrandHooks(db: AppDb, brandGroupId: number): Promise<number> {
  const info = await db.run(
    `DELETE FROM phrases WHERE brand_group_id = ? AND category IN ('hook', 'reel_hook_3rashi', 'opening_hook')`,
    brandGroupId
  );
  return info.changes;
}

export async function getBrandReadinessSummary(db: AppDb, brandGroupId: number): Promise<BrandReadinessSummary> {
  const brand = await assertBrandExists(db, brandGroupId);
  const designCounts = await db.get<{ total: number; active: number | null }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active
     FROM brand_designs WHERE brand_group_id = ?`,
    brandGroupId
  );

  const hookCounts = await db.get<{
    total_active: number | null;
    active_hi: number | null;
    active_en: number | null;
    active_opening: number | null;
    active_3rashi: number | null;
  }>(
    `SELECT SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS total_active,
            SUM(CASE WHEN is_active = 1 AND language = 'hi' THEN 1 ELSE 0 END) AS active_hi,
            SUM(CASE WHEN is_active = 1 AND language = 'en' THEN 1 ELSE 0 END) AS active_en,
            SUM(CASE WHEN is_active = 1 AND category IN ('hook', 'opening_hook') THEN 1 ELSE 0 END) AS active_opening,
            SUM(CASE WHEN is_active = 1 AND category = 'reel_hook_3rashi' THEN 1 ELSE 0 END) AS active_3rashi
     FROM phrases
     WHERE brand_group_id = ? AND category IN ('hook', 'reel_hook_3rashi', 'opening_hook')`,
    brandGroupId
  );

  const activeDesignCount = Number(designCounts?.active || 0);
  const totalDesignCount = Number(designCounts?.total || 0);
  const activeHookCountTotal = Number(hookCounts?.total_active || 0);
  const activeHookCountHi = Number(hookCounts?.active_hi || 0);
  const activeHookCountEn = Number(hookCounts?.active_en || 0);
  const hookCountOpening = Number(hookCounts?.active_opening || 0);
  const hookCount3Rashi = Number(hookCounts?.active_3rashi || 0);

  const readiness = validateBrandReadiness({
    brandName: brand.name,
    activeDesignCount,
    activeHookCountHi,
    activeHookCountEn,
    languageScope: brand.language_scope,
    includeVideos: Boolean(brand.include_videos),
    includeCarousels: Boolean(brand.include_carousels),
    includeImages: Boolean(brand.include_images),
  });

  return {
    brandGroupId,
    activeDesignCount,
    totalDesignCount,
    activeHookCountTotal,
    activeHookCountHi,
    activeHookCountEn,
    hookCountOpening,
    hookCount3Rashi,
    readiness,
  };
}
