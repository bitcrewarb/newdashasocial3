import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import defaultGaneshPortrait from '../assets/images/vedic_ganesh_centerpiece_1797644754800.jpg';
import hanumanPortrait from '../assets/images/deity_hanuman_ji_1797657950082.jpg';
import laxmiPortrait from '../assets/images/deity_laxmi_mata_1797657950327.jpg';
import vishnuPortrait from '../assets/images/deity_vishnu_ji_1797657951869.jpg';
import brahmaPortrait from '../assets/images/deity_brahma_ji_1797657951945.jpg';
import sheraWaliPortrait from '../assets/images/deity_shera_wali_mata_1797657954276.jpg';
import vastuCompassArt from '../assets/images/vastu_art_compass_1797770914935.jpg';
import vastuWaterUrliArt from '../assets/images/vastu_art_water_urli_1797770914259.jpg';
import vastuBrassDiyaArt from '../assets/images/vastu_art_brass_diya_1797770918136.jpg';
import vastuEntranceArt from '../assets/images/vastu_art_entrance_1797770916461.jpg';
import vastuHomeGridArt from '../assets/images/vastu_art_home_grid_1797770916442.jpg';
import vastuTulsiArt from '../assets/images/vastu_art_tulsi_plant_1797770917986.jpg';
import cosmicTempleBackdrop from '../assets/images/vedic_broadcast_stage_bg_1797646330862.jpg';
import lightTempleBackdrop from '../assets/images/vedic_light_temple_stage_bg_1797657954077.jpg';
import marbleLotusDawnBackdrop from '../assets/images/bg_marble_lotus_dawn_1797683918202.jpg';
import sandstoneMandirArchBackdrop from '../assets/images/bg_sandstone_mandir_arch_1797683917371.jpg';
import rosePalaceCourtyardBackdrop from '../assets/images/bg_rose_palace_courtyard_1797683919561.jpg';
import emeraldGardenPavilionBackdrop from '../assets/images/bg_emerald_garden_pavilion_1797683919852.jpg';
import cosmicTempleLegacyBackdrop from '../assets/images/vedic_cosmic_temple_bg_1797644756025.jpg';
import celestialBackdrop from '../assets/images/vedic_celestial_backdrop_1797568323160.jpg';
import crimsonVelvetSanctumBackdrop from '../assets/images/bg_crimson_velvet_sanctum_1797683919726.jpg';
import himalayanTwilightCosmosBackdrop from '../assets/images/bg_himalayan_twilight_cosmos_1797683919995.jpg';
import rashiChakraWheelImg from '../assets/images/vedic_rashi_chakra_wheel_1797648442050.jpg';
import goldFoilBannerImg from '../assets/images/vedic_gold_foil_banner_1797648441837.jpg';
import glowingBrassDiyaImg from '../assets/images/vedic_gold_diya_lamp_1797646330958.jpg';
import emblemMesh from '../assets/images/zodiac_3d_mesh_1797648442404.jpg';
import emblemVrishabh from '../assets/images/zodiac_3d_vrishabh_1797648442945.jpg';
import emblemMithun from '../assets/images/zodiac_3d_mithun_1797648467132.jpg';
import emblemKark from '../assets/images/zodiac_3d_kark_1797648443562.jpg';
import emblemSingh from '../assets/images/zodiac_3d_singh_1797648467927.jpg';
import emblemKanya from '../assets/images/zodiac_3d_kanya_1797648466933.jpg';
import emblemTula from '../assets/images/zodiac_3d_tula_1797648468307.jpg';
import emblemVrishchik from '../assets/images/zodiac_3d_vrishchik_1797648470323.jpg';
import emblemDhanu from '../assets/images/zodiac_3d_dhanu_1797648472752.jpg';
import emblemMakar from '../assets/images/zodiac_3d_makar_1797648496846.jpg';
import emblemKumbh from '../assets/images/zodiac_3d_kumbh_1797648499319.jpg';
import emblemMeen from '../assets/images/zodiac_3d_meen_1797648498445.jpg';
import emblemPanchang from '../assets/images/zodiac_3d_panchang_1797648500423.jpg';
import emblemNumerologyRing from '../assets/images/zodiac_3d_numerology_ring_1797648499336.jpg';
import {
  buildBroadcastBackdropDecorSvg,
  buildBroadcastDeityCenterpieceSvg,
  getBroadcastStageGeometry,
  getBroadcastThreeSignSlots,
} from '../shared/broadcastReelComposer';
import {
  AnimationPresetId,
  BackdropSceneKey,
  BroadcastDeityKey,
  buildTemplateDecorSvg,
  buildTemplateFrameSvg,
  buildTemplateParticlesSvg,
  buildTemplateSlideSvg,
  isBroadcastTemplate,
  LayoutValidationReport,
  resolveAnimationPreset,
  resolveTemplateBackdropKey,
  resolveVideoTemplate,
  VideoTemplateId,
} from '../shared/videoDesignSystem';
import type { PreviewSlideSpec } from '../types/studio';
import {
  MASTER_PALM_ASPECT_HEIGHT,
  MASTER_PALM_ASPECT_WIDTH,
  PALM_MASTER_BACK_PREFIX,
  PALM_MASTER_OPEN_PREFIX,
} from '../shared/palmAnatomyMap';
import {
  buildPalmOverlayElements,
  PalmDiagramRenderSpec,
  resolveDefaultPalmDiagramForTemplate,
} from '../shared/palmDiagramSvg';
import { SvgVectorLayer } from './SvgVectorLayer';

const BROADCAST_EMBLEM_MAP: Record<string, string> = {
  mesh: emblemMesh,
  vrishabh: emblemVrishabh,
  mithun: emblemMithun,
  kark: emblemKark,
  singh: emblemSingh,
  kanya: emblemKanya,
  tula: emblemTula,
  vrishchik: emblemVrishchik,
  dhanu: emblemDhanu,
  makar: emblemMakar,
  kumbh: emblemKumbh,
  meen: emblemMeen,
  panchang: emblemPanchang,
  daily: emblemPanchang,
};

const DEITY_PORTRAIT_MAP: Partial<Record<BroadcastDeityKey, string>> = {
  ganesh: defaultGaneshPortrait,
  laxmi: laxmiPortrait,
  hanuman: hanumanPortrait,
  vishnu: vishnuPortrait,
  brahma: brahmaPortrait,
  shera_wali: sheraWaliPortrait,
};

const VASTU_CENTERPIECE_MAP: Record<string, string> = {
  ganesh: vastuCompassArt,
  laxmi: vastuWaterUrliArt,
  hanuman: vastuBrassDiyaArt,
  vishnu: vastuEntranceArt,
  brahma: vastuHomeGridArt,
  shera_wali: vastuTulsiArt,
};

const EXPANSION_BACKDROP_GLOB = import.meta.glob<string>(
  [
    '../assets/images/rf_*.jpg',
    '../assets/images/pn_*.jpg',
    '../assets/images/nm_*.jpg',
    '../assets/images/du_*.jpg',
    '../assets/images/vs_*.jpg',
    '../assets/images/pm_*.jpg',
  ],
  { eager: true, import: 'default' }
);

function resolveExpansionBackdrop(prefix: string, fallback: string): string {
  const entry = Object.entries(EXPANSION_BACKDROP_GLOB).find(([filePath]) =>
    filePath.includes(`/${prefix}_`)
  );
  return entry ? entry[1] : fallback;
}

const PALM_MASTER_GLOB = import.meta.glob<string>(
  '../assets/images/palm_master_*.(jpg|jpeg|png)',
  { eager: true, import: 'default' }
);

function resolvePalmMasterImage(prefix: string): string | null {
  const entry = Object.entries(PALM_MASTER_GLOB).find(([filePath]) =>
    filePath.includes(`/${prefix}_`)
  );
  return entry ? entry[1] : null;
}

const BACKDROP_SCENE_MAP: Record<BackdropSceneKey, string> = {
  light_temple_stage: lightTempleBackdrop,
  marble_lotus_dawn: marbleLotusDawnBackdrop,
  sandstone_mandir_arch: sandstoneMandirArchBackdrop,
  rose_palace_courtyard: rosePalaceCourtyardBackdrop,
  emerald_garden_pavilion: emeraldGardenPavilionBackdrop,
  broadcast_stage: cosmicTempleBackdrop,
  cosmic_temple: cosmicTempleLegacyBackdrop,
  celestial_backdrop: celestialBackdrop,
  crimson_velvet_sanctum: crimsonVelvetSanctumBackdrop,
  himalayan_twilight_cosmos: himalayanTwilightCosmosBackdrop,
  // 12 Rashifal exclusive sacred backdrops
  rf_lt_surya_dawn: resolveExpansionBackdrop('rf_lt_surya_dawn', lightTempleBackdrop),
  rf_lt_pearl_dome: resolveExpansionBackdrop('rf_lt_pearl_dome', lightTempleBackdrop),
  rf_lt_amber_lotus: resolveExpansionBackdrop('rf_lt_amber_lotus', lightTempleBackdrop),
  rf_lt_jade_horizon: resolveExpansionBackdrop('rf_lt_jade_horizon', lightTempleBackdrop),
  rf_lt_rose_aurora: resolveExpansionBackdrop('rf_lt_rose_aurora', lightTempleBackdrop),
  rf_lt_champagne_sky: resolveExpansionBackdrop('rf_lt_champagne_sky', lightTempleBackdrop),
  rf_dk_navagraha_dome: resolveExpansionBackdrop('rf_dk_navagraha_dome', cosmicTempleBackdrop),
  rf_dk_royal_indigo: resolveExpansionBackdrop('rf_dk_royal_indigo', cosmicTempleBackdrop),
  rf_dk_crimson_eclipse: resolveExpansionBackdrop('rf_dk_crimson_eclipse', cosmicTempleBackdrop),
  rf_dk_emerald_cosmos: resolveExpansionBackdrop('rf_dk_emerald_cosmos', cosmicTempleBackdrop),
  rf_dk_obsidian_astrolabe: resolveExpansionBackdrop('rf_dk_obsidian_astrolabe', cosmicTempleBackdrop),
  rf_dk_amethyst_nebula: resolveExpansionBackdrop('rf_dk_amethyst_nebula', cosmicTempleBackdrop),
  // 12 Panchang exclusive sacred backdrops
  pn_lt_ganga_sunrise: resolveExpansionBackdrop('pn_lt_ganga_sunrise', lightTempleBackdrop),
  pn_lt_brahma_muhurat: resolveExpansionBackdrop('pn_lt_brahma_muhurat', lightTempleBackdrop),
  pn_lt_shukla_marble: resolveExpansionBackdrop('pn_lt_shukla_marble', lightTempleBackdrop),
  pn_lt_sandal_courtyard: resolveExpansionBackdrop('pn_lt_sandal_courtyard', lightTempleBackdrop),
  pn_lt_tulsi_morning: resolveExpansionBackdrop('pn_lt_tulsi_morning', lightTempleBackdrop),
  pn_lt_kalash_ivory: resolveExpansionBackdrop('pn_lt_kalash_ivory', lightTempleBackdrop),
  pn_dk_aarti_ghat: resolveExpansionBackdrop('pn_dk_aarti_ghat', cosmicTempleBackdrop),
  pn_dk_purnima_night: resolveExpansionBackdrop('pn_dk_purnima_night', cosmicTempleBackdrop),
  pn_dk_sanctum_diya: resolveExpansionBackdrop('pn_dk_sanctum_diya', cosmicTempleBackdrop),
  pn_dk_vedic_bells: resolveExpansionBackdrop('pn_dk_vedic_bells', cosmicTempleBackdrop),
  pn_dk_copper_sandhya: resolveExpansionBackdrop('pn_dk_copper_sandhya', cosmicTempleBackdrop),
  pn_dk_midnight_lotus: resolveExpansionBackdrop('pn_dk_midnight_lotus', cosmicTempleBackdrop),
  // 12 Numerology exclusive sacred backdrops
  nm_lt_yantra_ivory: resolveExpansionBackdrop('nm_lt_yantra_ivory', lightTempleBackdrop),
  nm_lt_jade_marble: resolveExpansionBackdrop('nm_lt_jade_marble', lightTempleBackdrop),
  nm_lt_quartz_grid: resolveExpansionBackdrop('nm_lt_quartz_grid', lightTempleBackdrop),
  nm_lt_golden_ratio: resolveExpansionBackdrop('nm_lt_golden_ratio', lightTempleBackdrop),
  nm_lt_pearl_crystal: resolveExpansionBackdrop('nm_lt_pearl_crystal', lightTempleBackdrop),
  nm_lt_alabaster_sun: resolveExpansionBackdrop('nm_lt_alabaster_sun', lightTempleBackdrop),
  nm_dk_obsidian_yantra: resolveExpansionBackdrop('nm_dk_obsidian_yantra', cosmicTempleBackdrop),
  nm_dk_emerald_vault: resolveExpansionBackdrop('nm_dk_emerald_vault', cosmicTempleBackdrop),
  nm_dk_amethyst_grid: resolveExpansionBackdrop('nm_dk_amethyst_grid', cosmicTempleBackdrop),
  nm_dk_sapphire_prism: resolveExpansionBackdrop('nm_dk_sapphire_prism', cosmicTempleBackdrop),
  nm_dk_bronze_temple: resolveExpansionBackdrop('nm_dk_bronze_temple', cosmicTempleBackdrop),
  nm_dk_garnet_silk: resolveExpansionBackdrop('nm_dk_garnet_silk', cosmicTempleBackdrop),
  // 24 Dosh & Upay exclusive sacred backdrops
  du_lt_havan_ivory: resolveExpansionBackdrop('du_lt_havan_ivory', lightTempleBackdrop),
  du_lt_copper_sanctum: resolveExpansionBackdrop('du_lt_copper_sanctum', lightTempleBackdrop),
  du_lt_saffron_marble: resolveExpansionBackdrop('du_lt_saffron_marble', lightTempleBackdrop),
  du_lt_rudraksha_silk: resolveExpansionBackdrop('du_lt_rudraksha_silk', lightTempleBackdrop),
  du_lt_sandal_courtyard: resolveExpansionBackdrop('du_lt_sandal_courtyard', lightTempleBackdrop),
  du_lt_navagraha_pearl: resolveExpansionBackdrop('du_lt_navagraha_pearl', lightTempleBackdrop),
  du_lt_amber_brass: resolveExpansionBackdrop('du_lt_amber_brass', lightTempleBackdrop),
  du_lt_lotus_mist: resolveExpansionBackdrop('du_lt_lotus_mist', lightTempleBackdrop),
  du_lt_jade_sanctum: resolveExpansionBackdrop('du_lt_jade_sanctum', lightTempleBackdrop),
  du_lt_quartz_altar: resolveExpansionBackdrop('du_lt_quartz_altar', lightTempleBackdrop),
  du_lt_turmeric_dawn: resolveExpansionBackdrop('du_lt_turmeric_dawn', lightTempleBackdrop),
  du_lt_camphor_glow: resolveExpansionBackdrop('du_lt_camphor_glow', lightTempleBackdrop),
  du_dk_havan_ember: resolveExpansionBackdrop('du_dk_havan_ember', cosmicTempleBackdrop),
  du_dk_shani_indigo: resolveExpansionBackdrop('du_dk_shani_indigo', cosmicTempleBackdrop),
  du_dk_navagraha_bronze: resolveExpansionBackdrop('du_dk_navagraha_bronze', cosmicTempleBackdrop),
  du_dk_eclipse_obsidian: resolveExpansionBackdrop('du_dk_eclipse_obsidian', cosmicTempleBackdrop),
  du_dk_mangal_garnet: resolveExpansionBackdrop('du_dk_mangal_garnet', cosmicTempleBackdrop),
  du_dk_rahu_emerald: resolveExpansionBackdrop('du_dk_rahu_emerald', cosmicTempleBackdrop),
  du_dk_amethyst_yantra: resolveExpansionBackdrop('du_dk_amethyst_yantra', cosmicTempleBackdrop),
  du_dk_diya_sanctum: resolveExpansionBackdrop('du_dk_diya_sanctum', cosmicTempleBackdrop),
  du_dk_kalash_twilight: resolveExpansionBackdrop('du_dk_kalash_twilight', cosmicTempleBackdrop),
  du_dk_ketu_smoky: resolveExpansionBackdrop('du_dk_ketu_smoky', cosmicTempleBackdrop),
  du_dk_guru_amber: resolveExpansionBackdrop('du_dk_guru_amber', cosmicTempleBackdrop),
  du_dk_pitra_moonlight: resolveExpansionBackdrop('du_dk_pitra_moonlight', cosmicTempleBackdrop),
  // 24 Vastu exclusive architectural backdrops
  vs_lt_courtyard_sun: resolveExpansionBackdrop('vs_lt_courtyard_sun', lightTempleBackdrop),
  vs_lt_ishaan_water: resolveExpansionBackdrop('vs_lt_ishaan_water', lightTempleBackdrop),
  vs_lt_sandstone_arch: resolveExpansionBackdrop('vs_lt_sandstone_arch', lightTempleBackdrop),
  vs_lt_sage_veranda: resolveExpansionBackdrop('vs_lt_sage_veranda', lightTempleBackdrop),
  vs_lt_brahmasthan_dome: resolveExpansionBackdrop('vs_lt_brahmasthan_dome', lightTempleBackdrop),
  vs_lt_terracotta_dawn: resolveExpansionBackdrop('vs_lt_terracotta_dawn', lightTempleBackdrop),
  vs_lt_bamboo_breeze: resolveExpansionBackdrop('vs_lt_bamboo_breeze', lightTempleBackdrop),
  vs_lt_alabaster_hall: resolveExpansionBackdrop('vs_lt_alabaster_hall', lightTempleBackdrop),
  vs_lt_brass_foyer: resolveExpansionBackdrop('vs_lt_brass_foyer', lightTempleBackdrop),
  vs_lt_tulsi_balcony: resolveExpansionBackdrop('vs_lt_tulsi_balcony', lightTempleBackdrop),
  vs_lt_lotus_plaster: resolveExpansionBackdrop('vs_lt_lotus_plaster', lightTempleBackdrop),
  vs_lt_champagne_grid: resolveExpansionBackdrop('vs_lt_champagne_grid', lightTempleBackdrop),
  vs_dk_indigo_compass: resolveExpansionBackdrop('vs_dk_indigo_compass', cosmicTempleBackdrop),
  vs_dk_slate_courtyard: resolveExpansionBackdrop('vs_dk_slate_courtyard', cosmicTempleBackdrop),
  vs_dk_emerald_atrium: resolveExpansionBackdrop('vs_dk_emerald_atrium', cosmicTempleBackdrop),
  vs_dk_walnut_sanctuary: resolveExpansionBackdrop('vs_dk_walnut_sanctuary', cosmicTempleBackdrop),
  vs_dk_copper_terracotta: resolveExpansionBackdrop('vs_dk_copper_terracotta', cosmicTempleBackdrop),
  vs_dk_obsidian_brass: resolveExpansionBackdrop('vs_dk_obsidian_brass', cosmicTempleBackdrop),
  vs_dk_midnight_bamboo: resolveExpansionBackdrop('vs_dk_midnight_bamboo', cosmicTempleBackdrop),
  vs_dk_bronze_arch: resolveExpansionBackdrop('vs_dk_bronze_arch', cosmicTempleBackdrop),
  vs_dk_sapphire_water: resolveExpansionBackdrop('vs_dk_sapphire_water', cosmicTempleBackdrop),
  vs_dk_charcoal_plaster: resolveExpansionBackdrop('vs_dk_charcoal_plaster', cosmicTempleBackdrop),
  vs_dk_amethyst_courtyard: resolveExpansionBackdrop('vs_dk_amethyst_courtyard', cosmicTempleBackdrop),
  vs_dk_garnet_hearth: resolveExpansionBackdrop('vs_dk_garnet_hearth', cosmicTempleBackdrop),
  // 24 Palmistry & Hand Secrets exclusive parchment/manuscript backdrops
  pm_lt_ivory_parchment: resolveExpansionBackdrop('pm_lt_ivory_parchment', lightTempleBackdrop),
  pm_lt_sandal_gold: resolveExpansionBackdrop('pm_lt_sandal_gold', lightTempleBackdrop),
  pm_lt_rose_quartz: resolveExpansionBackdrop('pm_lt_rose_quartz', lightTempleBackdrop),
  pm_lt_sage_manuscript: resolveExpansionBackdrop('pm_lt_sage_manuscript', lightTempleBackdrop),
  pm_lt_champagne_silk: resolveExpansionBackdrop('pm_lt_champagne_silk', lightTempleBackdrop),
  pm_lt_pearl_astrolabe: resolveExpansionBackdrop('pm_lt_pearl_astrolabe', lightTempleBackdrop),
  pm_lt_alabaster_lotus: resolveExpansionBackdrop('pm_lt_alabaster_lotus', lightTempleBackdrop),
  pm_lt_ochre_temple: resolveExpansionBackdrop('pm_lt_ochre_temple', lightTempleBackdrop),
  pm_lt_jade_parchment: resolveExpansionBackdrop('pm_lt_jade_parchment', lightTempleBackdrop),
  pm_lt_amber_linen: resolveExpansionBackdrop('pm_lt_amber_linen', lightTempleBackdrop),
  pm_lt_linen_sun: resolveExpansionBackdrop('pm_lt_linen_sun', lightTempleBackdrop),
  pm_lt_marble_gold: resolveExpansionBackdrop('pm_lt_marble_gold', lightTempleBackdrop),
  pm_dk_obsidian_gold: resolveExpansionBackdrop('pm_dk_obsidian_gold', cosmicTempleBackdrop),
  pm_dk_midnight_indigo: resolveExpansionBackdrop('pm_dk_midnight_indigo', cosmicTempleBackdrop),
  pm_dk_emerald_velvet: resolveExpansionBackdrop('pm_dk_emerald_velvet', cosmicTempleBackdrop),
  pm_dk_crimson_manuscript: resolveExpansionBackdrop('pm_dk_crimson_manuscript', cosmicTempleBackdrop),
  pm_dk_bronze_sanctum: resolveExpansionBackdrop('pm_dk_bronze_sanctum', cosmicTempleBackdrop),
  pm_dk_amethyst_cosmos: resolveExpansionBackdrop('pm_dk_amethyst_cosmos', cosmicTempleBackdrop),
  pm_dk_sapphire_ink: resolveExpansionBackdrop('pm_dk_sapphire_ink', cosmicTempleBackdrop),
  pm_dk_garnet_vault: resolveExpansionBackdrop('pm_dk_garnet_vault', cosmicTempleBackdrop),
  pm_dk_charcoal_brass: resolveExpansionBackdrop('pm_dk_charcoal_brass', cosmicTempleBackdrop),
  pm_dk_teal_chamber: resolveExpansionBackdrop('pm_dk_teal_chamber', cosmicTempleBackdrop),
  pm_dk_plum_velvet: resolveExpansionBackdrop('pm_dk_plum_velvet', cosmicTempleBackdrop),
  pm_dk_copper_night: resolveExpansionBackdrop('pm_dk_copper_night', cosmicTempleBackdrop),
};

function buildDoshPreviewEmblemDataUrl(isNum: boolean): string {
  const colors = ['#FFD670', '#F2F5FF', '#FF7A66', '#6EE7B7', '#FDE047', '#E5E7EB', '#93C5FD', '#C4B5FD'];
  const dots = colors
    .map((fill, idx) => {
      const a = ((idx * 45 - 90) * Math.PI) / 180;
      const cx = (80 + Math.cos(a) * 56).toFixed(1);
      const cy = (80 + Math.sin(a) * 56).toFixed(1);
      return `<circle cx="${cx}" cy="${cy}" r="${idx % 2 === 0 ? 6.5 : 5.4}" fill="${fill}" stroke="#FFF6CE" stroke-width="1.4"/>`;
    })
    .join('');
  const glyph = isNum ? '९' : 'ॐ';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
    <defs>
      <radialGradient id="c" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stop-color="#4B1B24"/>
        <stop offset="100%" stop-color="#1E080D"/>
      </radialGradient>
    </defs>
    <circle cx="80" cy="80" r="76" fill="url(#c)" stroke="#E5B95C" stroke-width="3"/>
    <circle cx="80" cy="80" r="56" fill="none" stroke="#FFE28F" stroke-opacity="0.48" stroke-width="1.5" stroke-dasharray="4 4"/>
    <polygon points="80,34 118,104 42,104" fill="none" stroke="#FFE59D" stroke-opacity="0.72" stroke-width="2"/>
    <polygon points="80,126 118,56 42,56" fill="none" stroke="#FFE59D" stroke-opacity="0.72" stroke-width="2"/>
    ${dots}
    <circle cx="80" cy="80" r="24" fill="#2A0B10" stroke="#FFF2BE" stroke-width="2.4"/>
    <text x="80" y="90" text-anchor="middle" fill="#FFE799" font-family="serif" font-weight="bold" font-size="${isNum ? 26 : 28}">${glyph}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildVastuPreviewEmblemDataUrl(zoneKey: string): string {
  const dirToken = zoneKey.replace(/^vastu-/, '').toUpperCase();
  const dirs = [
    { id: 'N', label: 'N', angle: -90 },
    { id: 'NE', label: 'NE', angle: -45 },
    { id: 'E', label: 'E', angle: 0 },
    { id: 'SE', label: 'SE', angle: 45 },
    { id: 'S', label: 'S', angle: 90 },
    { id: 'SW', label: 'SW', angle: 135 },
    { id: 'W', label: 'W', angle: 180 },
    { id: 'NW', label: 'NW', angle: -135 },
  ];
  const activeAngle = dirs.find((d) => dirToken === d.id)?.angle ?? null;
  const spokes = dirs
    .map((d) => {
      const a = (d.angle * Math.PI) / 180;
      const active = dirToken === d.id;
      const x1 = (80 + Math.cos(a) * 18).toFixed(1);
      const y1 = (80 + Math.sin(a) * 18).toFixed(1);
      const x2 = (80 + Math.cos(a) * 50).toFixed(1);
      const y2 = (80 + Math.sin(a) * 50).toFixed(1);
      const tx = (80 + Math.cos(a) * 63).toFixed(1);
      const ty = (80 + Math.sin(a) * 63 + 4.5).toFixed(1);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${active ? '#FFE994' : '#E0B860'}" stroke-opacity="${active ? '1' : '0.45'}" stroke-width="${active ? '3.4' : '1.4'}" stroke-linecap="round"/>
      ${active ? `<circle cx="${(80 + Math.cos(a) * 46).toFixed(1)}" cy="${(80 + Math.sin(a) * 46).toFixed(1)}" r="6.5" fill="#FFE68C" stroke="#FFF9E0" stroke-width="1.5"/>` : ''}
      <text x="${tx}" y="${ty}" text-anchor="middle" fill="${active ? '#FFF6CE' : '#D9BE80'}" font-family="serif" font-weight="${active ? 'bold' : 'normal'}" font-size="${active ? '12.5' : '10'}">${d.label}</text>`;
    })
    .join('');
  const needle =
    activeAngle !== null
      ? `<g transform="translate(80 80) rotate(${activeAngle + 90})"><polygon points="0,-40 7,-13 0,-19 -7,-13" fill="#FFE794" stroke="#FFF8DC" stroke-width="1.2"/></g>`
      : `<circle cx="80" cy="80" r="14" fill="#FFE68C" fill-opacity="0.35" stroke="#FFF2BE" stroke-width="2"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
    <defs>
      <radialGradient id="v" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stop-color="#193A43"/>
        <stop offset="100%" stop-color="#0B1E24"/>
      </radialGradient>
    </defs>
    <circle cx="80" cy="80" r="76" fill="url(#v)" stroke="#E5B95C" stroke-width="3"/>
    <rect x="46" y="46" width="68" height="68" fill="none" stroke="#FFE28F" stroke-opacity="0.38" stroke-width="1.4" transform="rotate(45 80 80)"/>
    <rect x="46" y="46" width="68" height="68" fill="none" stroke="#FFE28F" stroke-opacity="0.52" stroke-width="1.4"/>
    <circle cx="80" cy="80" r="50" fill="none" stroke="#F0CC76" stroke-opacity="0.45" stroke-width="1.4"/>
    ${spokes}
    <circle cx="80" cy="80" r="16" fill="#0E252D" stroke="#FFF0B8" stroke-width="2"/>
    ${needle}
    <circle cx="80" cy="80" r="4.5" fill="#FFF4C8"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildPalmistryPreviewEmblemDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
    <defs>
      <radialGradient id="pmBg" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stop-color="#2D2216"/>
        <stop offset="100%" stop-color="#140D07"/>
      </radialGradient>
    </defs>
    <circle cx="80" cy="80" r="76" fill="url(#pmBg)" stroke="#E5B95C" stroke-width="3"/>
    <circle cx="80" cy="80" r="62" fill="none" stroke="#FFE28F" stroke-opacity="0.34" stroke-width="1.2" stroke-dasharray="4 4"/>
    <g fill="none" stroke="#FFE498" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M 55 112 L 55 76 Q 55 58 60 44 Q 62 38 66 44 L 66 72 L 68 35 Q 70 29 74 35 L 75 70 L 79 31 Q 81 25 85 31 L 85 70 L 90 38 Q 92 33 96 39 L 95 76 Q 103 68 109 73 Q 112 77 104 90 L 98 112 Z" fill="#E5B95C" fill-opacity="0.14"/>
      <path d="M 60 80 Q 75 84 86 105" stroke="#FFCE5C" stroke-width="2.2"/>
      <path d="M 60 76 Q 76 74 91 84" stroke="#7AE582" stroke-width="2"/>
      <path d="M 92 70 Q 78 65 63 68" stroke="#FF85A1" stroke-width="2"/>
    </g>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function resolvePreviewEmblemSrc(emblemKey?: string): string {
  const key = (emblemKey || '').trim().toLowerCase();
  if (key.startsWith('mulank-')) return emblemNumerologyRing;
  if (key.startsWith('dosh-')) {
    const isNum = key.includes('num') || key.includes('mulank') || key.includes('bhagyank') || key.includes('missing');
    return buildDoshPreviewEmblemDataUrl(isNum);
  }
  if (key.startsWith('vastu-')) {
    return buildVastuPreviewEmblemDataUrl(key);
  }
  if (key.startsWith('palm-') || key === 'palmistry') {
    return buildPalmistryPreviewEmblemDataUrl();
  }
  return BROADCAST_EMBLEM_MAP[key] || emblemPanchang;
}

const PalmSpecimenPanel: React.FC<{
  spec: PalmDiagramRenderSpec;
  side: 'right' | 'left';
  accentColor: string;
  cornerTag?: string;
}> = ({ spec, side, accentColor, cornerTag }) => {
  const W = MASTER_PALM_ASPECT_WIDTH;
  const H = MASTER_PALM_ASPECT_HEIGHT;
  const resolved = useMemo(() => buildPalmOverlayElements(spec, W, H, side), [spec, side, W, H]);
  const prefix = resolved.surface === 'back' ? PALM_MASTER_BACK_PREFIX : PALM_MASTER_OPEN_PREFIX;
  const masterSrc = resolvePalmMasterImage(prefix);
  const vx = (resolved.crop.x * W).toFixed(1);
  const vy = (resolved.crop.y * H).toFixed(1);
  const vw = (resolved.crop.w * W).toFixed(1);
  const vh = (resolved.crop.h * H).toFixed(1);

  return (
    <div
      className="relative w-full h-full rounded-xl overflow-hidden shadow-lg"
      style={{
        backgroundColor: '#120D09',
        border: `1.5px solid ${accentColor}AA`,
      }}
    >
      <svg
        viewBox={`${vx} ${vy} ${vw} ${vh}`}
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
      >
        {masterSrc ? (
          <image
            href={masterSrc}
            x="0"
            y="0"
            width={W}
            height={H}
            transform={side === 'left' ? `translate(${W},0) scale(-1,1)` : undefined}
          />
        ) : (
          <g transform={side === 'left' ? `translate(${W},0) scale(-1,1)` : undefined}>
            {/* Elegant warm parchment palm silhouette when photographic backplate is absent */}
            <path
              d="M 320 1140 L 600 1140 C 670 1020 715 880 725 720 C 735 580 755 420 750 320 C 755 240 750 180 735 155 C 720 180 700 240 690 330 C 685 350 665 350 660 330 C 650 220 640 140 615 105 C 590 140 580 220 570 310 C 565 330 545 330 540 310 C 530 180 520 90 495 65 C 470 90 460 180 450 320 C 445 345 425 345 420 320 C 410 200 400 130 375 105 C 350 135 335 220 325 370 C 310 440 260 490 230 490 C 195 440 160 380 150 340 C 140 370 155 450 185 530 C 215 620 235 750 260 900 C 280 1020 300 1100 320 1140 Z"
              fill="#1C140E"
              stroke="#D4AF37"
              strokeWidth="2.5"
              strokeOpacity="0.45"
            />
          </g>
        )}
        <g dangerouslySetInnerHTML={{ __html: resolved.overlayElementsSvg }} />
      </svg>
      {(cornerTag || spec.zoomMode === 'closeup') && (
        <span
          className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase"
          style={{
            backgroundColor: 'rgba(16,10,6,0.88)',
            color: '#FFF6DE',
            border: `1px solid ${accentColor}`,
          }}
        >
          {cornerTag || (spec.isHindi ? 'सूक्ष्म दर्शन' : 'ZOOM SPOT')}
        </span>
      )}
    </div>
  );
};

interface LiveVideoPreviewProps {
  templateId: VideoTemplateId;
  animationPresetId: AnimationPresetId;
  format: 'vertical' | 'landscape' | 'square';
  slides: PreviewSlideSpec[];
  layoutValidations?: LayoutValidationReport[];
  footerRight?: string;
  activeSlideIndex?: number;
  onSlideIndexChange?: (idx: number) => void;
  compact?: boolean;
  hideControls?: boolean;
  presenterEnabled?: boolean;
  presenterImageUrl?: string | null;
  enableMotion?: boolean;
  enableParticles?: boolean;
}

const STAGE_LABELS: Record<string, string> = {
  opening: 'Opening',
  main: 'Main Content',
  info: 'Info Cards',
  closing: 'Closing',
};

export const LiveVideoPreview: React.FC<LiveVideoPreviewProps> = ({
  templateId,
  animationPresetId,
  format,
  slides,
  layoutValidations,
  footerRight = 'Vedic Panchang Studio',
  activeSlideIndex,
  onSlideIndexChange,
  compact = false,
  hideControls = false,
  presenterEnabled = true,
  presenterImageUrl,
  enableMotion = false,
  enableParticles = true,
}) => {
  const [internalIndex, setInternalIndex] = useState(0);
  const [playing, setPlaying] = useState(!compact);
  const [revealKey, setRevealKey] = useState(0);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [presenterImageUrl]);

  const slideIndex = activeSlideIndex !== undefined ? activeSlideIndex : internalIndex;
  const setSlideIndex = (next: number) => {
    const safe = slides.length > 0 ? ((next % slides.length) + slides.length) % slides.length : 0;
    if (onSlideIndexChange) onSlideIndexChange(safe);
    else setInternalIndex(safe);
    setRevealKey((k) => k + 1);
  };

  const template = resolveVideoTemplate(templateId);
  const animPreset = resolveAnimationPreset(animationPresetId);
  const isBroadcast = isBroadcastTemplate(template);
  const isLightTheme = template.colors.isLightTheme;

  const dims = useMemo(() => {
    if (format === 'landscape') return { width: 1920, height: 1080 };
    if (format === 'square') return { width: 1080, height: 1080 };
    return { width: 1080, height: 1920 };
  }, [format]);

  const broadcastGeom = useMemo(() => {
    const geom = getBroadcastStageGeometry(dims.width, dims.height);
    return {
      isVertical: geom.isVertical,
      isWide: geom.isWide,
      wheelCx: geom.wheelCx,
      wheelCy: geom.wheelCy,
      spriteSize: geom.spriteSize,
      anchorBox: geom.centerpieceBox,
      diyaBox: geom.diyaBox,
      emblemBox: geom.emblemBox,
      goldFoilBox: geom.goldFoilBox,
      subscribePillBox: geom.subscribePillBox,
    };
  }, [dims]);

  const activeSlide = slides[slideIndex] || slides[0];
  const activeValidation = layoutValidations?.[slideIndex];
  const slideVariant = activeSlide?.broadcastMeta?.slideVariant || 'single';
  const isTripleHookOrClosing = slideVariant === 'hook_3rashi' || slideVariant === 'closing_3rashi';
  const threeSignSlots = useMemo(() => {
    const sv = activeSlide?.broadcastMeta?.slideVariant;
    if (sv !== 'hook_3rashi' && sv !== 'closing_3rashi') return null;
    return getBroadcastThreeSignSlots(dims.width, dims.height, sv);
  }, [dims.width, dims.height, activeSlide?.broadcastMeta?.slideVariant]);

  useEffect(() => {
    setRevealKey((k) => k + 1);
  }, [templateId, animationPresetId, slideIndex, format]);

  useEffect(() => {
    if (!playing || compact || slides.length <= 1) return;
    const ms = Math.max(2400, Math.round((activeSlide?.durationSec || 4) * 1000));
    const timer = window.setTimeout(() => {
      setSlideIndex(slideIndex + 1);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [playing, compact, slideIndex, slides.length, activeSlide?.durationSec]);

  // Layer 1: Backdrop base gradient + glow (Ken Burns target)
  const backdropSvg = useMemo(() => {
    const c = template.colors;
    if (isBroadcast) {
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.width} ${dims.height}">
          ${buildBroadcastBackdropDecorSvg(dims.width, dims.height, template)}
        </svg>
      `;
    }
    const cx1 = Math.round(dims.width * 0.84);
    const cy1 = Math.round(dims.height * 0.16);
    const cx2 = Math.round(dims.width * 0.16);
    const cy2 = Math.round(dims.height * 0.84);
    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.width} ${dims.height}">
        <defs>
          <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${c.bgPrimary}"/>
            <stop offset="52%" stop-color="${c.bgSecondary}"/>
            <stop offset="100%" stop-color="${c.bgTertiary}"/>
          </linearGradient>
          <radialGradient id="accentGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="${c.accent}" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="${c.accent}" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="${dims.width}" height="${dims.height}" fill="url(#bgGrad)"/>
        <circle cx="${cx1}" cy="${cy1}" r="${Math.round(dims.width * 0.36)}" fill="url(#accentGlow)" opacity="0.24"/>
        <circle cx="${cx2}" cy="${cy2}" r="${Math.round(dims.width * 0.4)}" fill="url(#accentGlow)" opacity="0.16"/>
      </svg>
    `;
  }, [template, dims, isBroadcast]);

  // Layer 2: Rotating mandala / celestial zodiac wheel sprite
  const decorSvg = useMemo(() => {
    if (isBroadcast) {
      return buildTemplateDecorSvg(broadcastGeom.spriteSize, broadcastGeom.spriteSize, template, { isSprite: true });
    }
    return buildTemplateDecorSvg(dims.width, dims.height, template);
  }, [dims, template, isBroadcast, broadcastGeom.spriteSize]);

  // Layer 3: Ornamental border frame
  const frameSvg = useMemo(
    () => buildTemplateFrameSvg(dims.width, dims.height, template),
    [dims, template]
  );

  // Layer 4: Particle sheet (disabled by default)
  const particlesSvg = useMemo(
    () => (enableParticles && animPreset.enableParticles ? buildTemplateParticlesSvg(dims.width, dims.height, template) : ''),
    [dims, template, enableParticles, animPreset.enableParticles]
  );

  // Layer 5: Foreground slide content (fully transparent background, zero duplicate decor/frame)
  const foregroundSvg = useMemo(() => {
    if (!activeSlide) return '';
    return buildTemplateSlideSvg({
      width: dims.width,
      height: dims.height,
      template,
      slide: activeSlide,
      footerLeft: 'dashamarg.com',
      footerRight,
      slideIndex: slideIndex + 1,
      totalSlides: slides.length,
      fullyTransparent: true,
      omitDecorAndBorder: true,
      useRasterAssets: isBroadcast,
    }).svg;
  }, [dims, template, activeSlide, footerRight, slideIndex, slides.length, isBroadcast]);

  const spinDurationSec =
    animPreset.mandalaRotationDegPerSec > 0 ? Math.round(360 / animPreset.mandalaRotationDegPerSec) : 0;
  const particleDurationSec =
    animPreset.particleSpeedPxPerSec > 0
      ? Math.max(8, Math.round(dims.height / animPreset.particleSpeedPxPerSec))
      : 18;
  const kenBurnsDurSec = animPreset.id === 'dynamic' ? 7 : animPreset.id === 'minimal' ? 18 : 11;
  const sweepDurSec = animPreset.id === 'dynamic' ? 3.8 : 6.2;

  const aspectClass =
    format === 'landscape'
      ? 'aspect-video w-full'
      : format === 'square'
        ? 'aspect-square w-full max-w-[440px] mx-auto'
        : compact
          ? 'aspect-[9/16] w-full'
          : 'aspect-[9/16] w-full max-w-[330px] mx-auto';

  const stageVars = {
    '--dm-kb-dur': `${kenBurnsDurSec}s`,
    '--dm-spin-dur': `${spinDurationSec || 120}s`,
    '--dm-part-dur': `${particleDurationSec}s`,
    '--dm-sweep-dur': `${sweepDurSec}s`,
    '--dm-rev-dur': `${animPreset.revealDurationMs}ms`,
    '--dm-lift': `${animPreset.revealLiftPx}px`,
    '--dm-ease': animPreset.easingCss,
  } as React.CSSProperties;

  const isVastuVisual =
    template.id.startsWith('vs_') ||
    Boolean(activeSlide?.broadcastMeta?.emblemKey?.startsWith('vastu-'));
  const isPalmistryVisual =
    template.id.startsWith('pm_') ||
    activeSlide?.broadcastMeta?.contentType === 'palmistry' ||
    Boolean(activeSlide?.broadcastMeta?.palmDiagram) ||
    Boolean(activeSlide?.broadcastMeta?.emblemKey?.startsWith('palm-'));

  const effectivePalmSpec = useMemo<PalmDiagramRenderSpec | null>(() => {
    if (!isPalmistryVisual) return null;
    if (activeSlide?.broadcastMeta?.palmDiagram) {
      return activeSlide.broadcastMeta.palmDiagram;
    }
    const isHi = /[\u0900-\u097F]/.test(
      `${activeSlide?.headline || ''} ${activeSlide?.bodyText || ''} ${activeSlide?.broadcastMeta?.emblemCaption || ''}`
    );
    return resolveDefaultPalmDiagramForTemplate(template.id, isHi);
  }, [isPalmistryVisual, activeSlide, template.id]);

  const mappedDeityPhoto = isPalmistryVisual
    ? null
    : isVastuVisual
      ? (VASTU_CENTERPIECE_MAP[template.deityKey] || vastuCompassArt)
      : (DEITY_PORTRAIT_MAP[template.deityKey] || null);
  const sculptedDeitySvg = useMemo(() => {
    if (!isBroadcast || mappedDeityPhoto || isPalmistryVisual) return '';
    return buildBroadcastDeityCenterpieceSvg(
      template.deityKey,
      broadcastGeom.anchorBox.boxW,
      broadcastGeom.anchorBox.boxH,
      template.colors
    );
  }, [isBroadcast, mappedDeityPhoto, isPalmistryVisual, template.deityKey, template.colors, broadcastGeom.anchorBox.boxW, broadcastGeom.anchorBox.boxH]);

  const effectivePresenterSrc = isPalmistryVisual
    ? null
    : isVastuVisual
      ? mappedDeityPhoto
      : (!imgError && presenterImageUrl ? presenterImageUrl : mappedDeityPhoto);
  const tc = template.colors;

  return (
    <div className="space-y-3">
      <div
        style={{
          ...stageVars,
          background: `linear-gradient(135deg, ${tc.bgPrimary} 0%, ${tc.bgSecondary} 52%, ${tc.bgTertiary} 100%)`,
        }}
        className={`relative overflow-hidden rounded-xl border border-[#C6A45B]/30 shadow-xl ${aspectClass} ${
          !playing ? 'dm-paused' : ''
        }`}
      >
        {/* 1. Backdrop (Ken Burns disabled by default) */}
        <div className={`absolute inset-0 ${enableMotion && !isBroadcast && animPreset.kenBurnsZoomMax > 1.02 ? 'dm-anim-kenburns' : ''}`}>
          {isBroadcast && (
            <>
              <img
                src={BACKDROP_SCENE_MAP[resolveTemplateBackdropKey(template)]}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center"
                style={{
                  opacity: isLightTheme ? 0.78 : template.id === 'vedic_broadcast_reel' ? 1 : 0.72,
                }}
              />
              {isLightTheme && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `linear-gradient(180deg, ${tc.bgPrimary}48 0%, ${tc.bgSecondary}28 50%, ${tc.bgTertiary}52 100%)`,
                  }}
                />
              )}
              {!isLightTheme && template.id !== 'vedic_broadcast_reel' && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `linear-gradient(180deg, ${tc.bgPrimary}75 0%, ${tc.bgSecondary}56 50%, ${tc.bgTertiary}84 100%)`,
                  }}
                />
              )}
            </>
          )}
          <div className="absolute inset-0">
            <SvgVectorLayer svg={backdropSvg} />
          </div>
        </div>

        {/* 2. Sacred Mandala / Rotating Engraved Gold Zodiac Wheel Layer (suppressed for Palmistry) */}
        {isBroadcast && !isPalmistryVisual ? (
          <div
            className={`absolute pointer-events-none ${spinDurationSec > 0 ? 'dm-anim-spin' : ''}`}
            style={{
              left: `${((broadcastGeom.wheelCx - broadcastGeom.spriteSize / 2) / dims.width) * 100}%`,
              top: `${((broadcastGeom.wheelCy - broadcastGeom.spriteSize / 2) / dims.height) * 100}%`,
              width: `${(broadcastGeom.spriteSize / dims.width) * 100}%`,
              height: `${(broadcastGeom.spriteSize / dims.height) * 100}%`,
              ...(isLightTheme
                ? {
                    WebkitMaskImage:
                      'radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,1) 76%, rgba(0,0,0,0) 99%)',
                    maskImage:
                      'radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,1) 76%, rgba(0,0,0,0) 99%)',
                    mixBlendMode: 'multiply' as const,
                    opacity: 0.82,
                    filter: 'invert(1) sepia(1) saturate(2.1) hue-rotate(4deg) brightness(0.92) contrast(1.18)',
                  }
                : {
                    WebkitMaskImage:
                      'radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,1) 76%, rgba(0,0,0,0) 99%)',
                    maskImage:
                      'radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,1) 76%, rgba(0,0,0,0) 99%)',
                    mixBlendMode: 'screen' as const,
                    opacity: 0.96,
                    filter: 'saturate(1.16) brightness(1.10)',
                  }),
            }}
          >
            <img
              src={rashiChakraWheelImg}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
        ) : (
          <div
            className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
              spinDurationSec > 0 ? 'dm-anim-spin' : ''
            }`}
            style={{ opacity: isPalmistryVisual ? 0.35 : 1 }}
          >
            <SvgVectorLayer svg={decorSvg} />
          </div>
        )}

        {/* 2B. Calibrated Palmistry Specimen Stage OR Divine Deity Centerpiece Layer */}
        {isBroadcast && isPalmistryVisual && effectivePalmSpec ? (
          <div
            className="absolute pointer-events-none"
            style={{
              left: `${(broadcastGeom.anchorBox.x / dims.width) * 100}%`,
              top: `${(broadcastGeom.anchorBox.y / dims.height) * 100}%`,
              width: `${(broadcastGeom.anchorBox.boxW / dims.width) * 100}%`,
              height: `${(broadcastGeom.anchorBox.boxH / dims.height) * 100}%`,
            }}
          >
            {effectivePalmSpec.handSide === 'dual' ? (
              <div className="w-full h-full grid grid-cols-2 gap-1.5">
                <PalmSpecimenPanel
                  spec={{ ...effectivePalmSpec, hideLabel: true }}
                  side="left"
                  accentColor={tc.accent}
                  cornerTag={effectivePalmSpec.isHindi ? 'बायाँ' : 'LEFT'}
                />
                <PalmSpecimenPanel
                  spec={{ ...effectivePalmSpec, hideLabel: true }}
                  side="right"
                  accentColor={tc.accent}
                  cornerTag={effectivePalmSpec.isHindi ? 'दायाँ' : 'RIGHT'}
                />
              </div>
            ) : (
              <PalmSpecimenPanel
                spec={effectivePalmSpec}
                side={effectivePalmSpec.handSide === 'left' ? 'left' : 'right'}
                accentColor={tc.accent}
              />
            )}
          </div>
        ) : isBroadcast && presenterEnabled && !isPalmistryVisual ? (
          <div
            className="absolute pointer-events-none overflow-hidden"
            style={{
              left: `${(broadcastGeom.anchorBox.x / dims.width) * 100}%`,
              top: `${(broadcastGeom.anchorBox.y / dims.height) * 100}%`,
              width: `${(broadcastGeom.anchorBox.boxW / dims.width) * 100}%`,
              height: `${(broadcastGeom.anchorBox.boxH / dims.height) * 100}%`,
              ...(!imgError && presenterImageUrl
                ? {}
                : {
                    WebkitMaskImage:
                      'linear-gradient(to bottom, rgba(0,0,0,1) 92%, rgba(0,0,0,0) 100%)',
                    maskImage:
                      'linear-gradient(to bottom, rgba(0,0,0,1) 92%, rgba(0,0,0,0) 100%)',
                  }),
            }}
          >
            {effectivePresenterSrc ? (
              <img
                src={effectivePresenterSrc}
                alt={`${template.deityName} centerpiece`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-contain object-bottom"
              />
            ) : sculptedDeitySvg ? (
              <SvgVectorLayer svg={sculptedDeitySvg} className="w-full h-full block" />
            ) : null}
          </div>
        ) : null}

        {/* 3. Ambient Floating Particles Layer */}
        {enableParticles && animPreset.enableParticles && particlesSvg && (
          <div
            className="absolute left-0 right-0 top-0 h-[200%] pointer-events-none dm-anim-particles"
            style={{ opacity: animPreset.particleOpacity }}
          >
            <SvgVectorLayer svg={particlesSvg} className="w-full h-full block" />
          </div>
        )}

        {/* 4. Golden Light Sweep Layer */}
        {animPreset.enableLightSweep && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="h-full w-1/3 bg-gradient-to-r from-transparent via-[#F6E299]/20 to-transparent dm-anim-sweep" />
          </div>
        )}

        {/* 5. Ornamental Border Frame */}
        <div className="absolute inset-0 pointer-events-none">
          <SvgVectorLayer svg={frameSvg} />
        </div>

        {/* 5B. Raster 24K Gold Foil Plaque & 3D Sculpted Zodiac/Surya/Mulank Emblem (sits cleanly beneath foreground SVG overlays) */}
        {isBroadcast && broadcastGeom.goldFoilBox && !isTripleHookOrClosing && (
          <div
            className="absolute pointer-events-none overflow-hidden rounded-[14px] transition-opacity duration-300"
            style={{
              left: `${((broadcastGeom.goldFoilBox.x + 2) / dims.width) * 100}%`,
              top: `${((broadcastGeom.goldFoilBox.y + 2) / dims.height) * 100}%`,
              width: `${((broadcastGeom.goldFoilBox.boxW - 4) / dims.width) * 100}%`,
              height: `${((broadcastGeom.goldFoilBox.boxH - 4) / dims.height) * 100}%`,
            }}
          >
            <img
              src={goldFoilBannerImg}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-x-[1.66] scale-y-[2.85] brightness-105 saturate-110"
            />
          </div>
        )}
        {isBroadcast && !isTripleHookOrClosing && (
          <div
            className="absolute pointer-events-none transition-opacity duration-300"
            style={{
              left: `${(broadcastGeom.emblemBox.x / dims.width) * 100}%`,
              top: `${(broadcastGeom.emblemBox.y / dims.height) * 100}%`,
              width: `${(broadcastGeom.emblemBox.boxW / dims.width) * 100}%`,
              height: `${(broadcastGeom.emblemBox.boxH / dims.height) * 100}%`,
              mixBlendMode: 'screen',
              opacity: 1,
              WebkitMaskImage:
                'radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,1) 86%, rgba(0,0,0,0) 100%)',
              maskImage:
                'radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,1) 86%, rgba(0,0,0,0) 100%)',
            }}
          >
            <img
              src={resolvePreviewEmblemSrc(activeSlide?.broadcastMeta?.emblemKey || activeSlide?.signOrNumber)}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
        )}

        {/* 6. Crisp Devanagari Typography & Cards Layer */}
        {foregroundSvg && (
          <div
            key={revealKey}
            className={`absolute inset-0 ${isBroadcast ? '' : `dm-anim-reveal ${animPreset.heroPulseIntensity > 0.35 ? 'dm-anim-pulse' : ''}`}`}
          >
            <SvgVectorLayer svg={foregroundSvg} />
          </div>
        )}

        {/* 6A. 3-Rashi Symmetrical 3D Medallions Layer (composited above ornate card fill inside bezel rings) */}
        {isBroadcast && isTripleHookOrClosing && threeSignSlots && (
          <>
            {(activeSlide?.broadcastMeta?.multiSigns || []).slice(0, 3).map((ms, mIdx) => {
              const slot = threeSignSlots.cards[mIdx];
              if (!slot) return null;
              return (
                <div
                  key={`${ms.slug}-${mIdx}`}
                  className="absolute pointer-events-none transition-opacity duration-300"
                  style={{
                    left: `${(slot.emblemBox.x / dims.width) * 100}%`,
                    top: `${(slot.emblemBox.y / dims.height) * 100}%`,
                    width: `${(slot.emblemBox.boxW / dims.width) * 100}%`,
                    height: `${(slot.emblemBox.boxH / dims.height) * 100}%`,
                    mixBlendMode: 'screen',
                    WebkitMaskImage:
                      'radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,1) 84%, rgba(0,0,0,0) 100%)',
                    maskImage:
                      'radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,1) 84%, rgba(0,0,0,0) 100%)',
                  }}
                >
                  <img
                    src={resolvePreviewEmblemSrc(ms.slug)}
                    alt={ms.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
              );
            })}
          </>
        )}

        {/* 6B. Glowing Antique Brass Diya Oil Lamp + Live Flicker Halo inside Remedy Card (suppressed for Palmistry) */}
        {isBroadcast && broadcastGeom.diyaBox && !isTripleHookOrClosing && !isPalmistryVisual && (
          <>
            <div
              className="absolute pointer-events-none"
              style={{
                left: `${(broadcastGeom.diyaBox.x / dims.width) * 100}%`,
                top: `${(broadcastGeom.diyaBox.y / dims.height) * 100}%`,
                width: `${(broadcastGeom.diyaBox.boxW / dims.width) * 100}%`,
                height: `${(broadcastGeom.diyaBox.boxH / dims.height) * 100}%`,
                mixBlendMode: 'screen',
                WebkitMaskImage:
                  'radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,1) 80%, rgba(0,0,0,0) 100%)',
                maskImage:
                  'radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,1) 80%, rgba(0,0,0,0) 100%)',
              }}
            >
              <img
                src={glowingBrassDiyaImg}
                alt="Glowing brass diya"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div
              className="absolute pointer-events-none rounded-full dm-anim-diya-flicker"
              style={{
                left: `${((broadcastGeom.diyaBox.x + broadcastGeom.diyaBox.boxW * 0.08) / dims.width) * 100}%`,
                top: `${((broadcastGeom.diyaBox.y - broadcastGeom.diyaBox.boxH * 0.14) / dims.height) * 100}%`,
                width: `${((broadcastGeom.diyaBox.boxW * 0.84) / dims.width) * 100}%`,
                height: `${((broadcastGeom.diyaBox.boxH * 0.84) / dims.height) * 100}%`,
                background:
                  'radial-gradient(circle at 50% 50%, rgba(255,244,196,0.56) 0%, rgba(255,186,62,0.28) 38%, rgba(242,123,29,0) 72%)',
                mixBlendMode: 'screen',
              }}
            />
          </>
        )}

        {/* 6C. Live Subscribe CTA Glow Pulse */}
        {isBroadcast && activeSlide?.broadcastMeta?.showSubscribeCta !== false && (
          <div
            className="absolute pointer-events-none rounded-[18px] border-2 border-[#FFE9A3]/90 dm-anim-cta-pulse"
            style={{
              left: `${((broadcastGeom.subscribePillBox.x - 8) / dims.width) * 100}%`,
              top: `${((broadcastGeom.subscribePillBox.y - 8) / dims.height) * 100}%`,
              width: `${((broadcastGeom.subscribePillBox.w + 16) / dims.width) * 100}%`,
              height: `${((broadcastGeom.subscribePillBox.h + 16) / dims.height) * 100}%`,
              boxShadow: '0 0 18px rgba(255,94,78,0.68), inset 0 0 10px rgba(255,233,163,0.4)',
            }}
          />
        )}
      </div>

      {!hideControls && (
        <div className="space-y-2.5">
          {/* Frame Stage Switcher */}
          {slides.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 justify-center">
              {slides.map((s, idx) => {
                const sv = s.broadcastMeta?.slideVariant;
                const label =
                  sv === 'hook_3rashi'
                    ? 'Hook + 3 Signs'
                    : sv === 'rashi_spot'
                      ? s.broadcastMeta?.emblemCaption || s.signOrNumber?.toUpperCase() || `Sign ${idx}`
                      : sv === 'closing_3rashi'
                        ? 'Summary + CTA'
                        : (s.stage && STAGE_LABELS[s.stage]) || `Slide ${idx + 1}`;
                const active = idx === slideIndex;
                return (
                  <button
                    key={`${s.stage || 'slide'}-${idx}`}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setSlideIndex(idx);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors border ${
                      active
                        ? 'bg-[#C6A45B] text-[#0B1020] border-[#C6A45B]'
                        : 'bg-[#0B1020] text-[#C9BFA9] border-[#C6A45B]/20 hover:border-[#C6A45B]/45'
                    }`}
                  >
                    {idx + 1}. {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Playback + Layout Integrity Readout */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0B1020] border border-[#C6A45B]/15 text-xs">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSlideIndex(slideIndex - 1)}
                className="p-1.5 rounded bg-[#101629] hover:bg-[#182544] border border-[#C6A45B]/20 text-[#F4EBDD]"
                title="Previous frame"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#101629] hover:bg-[#182544] border border-[#C6A45B]/25 text-[#F4EBDD] font-medium whitespace-nowrap"
              >
                {playing ? <Pause className="h-3.5 w-3.5 text-[#C6A45B]" /> : <Play className="h-3.5 w-3.5 text-[#C6A45B]" />}
                <span>{playing ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSlideIndex(slideIndex + 1)}
                className="p-1.5 rounded bg-[#101629] hover:bg-[#182544] border border-[#C6A45B]/20 text-[#F4EBDD]"
                title="Next frame"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSlideIndex(0);
                  setPlaying(true);
                }}
                className="p-1.5 rounded bg-[#101629] hover:bg-[#182544] border border-[#C6A45B]/20 text-[#C9BFA9]"
                title="Restart sequence"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
              {activeValidation ? (
                activeValidation.valid ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Layout Valid · Safe Margins OK
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {activeValidation.warnings[0] || 'Layout adjusted'}
                  </span>
                )
              ) : (
                <span className="text-[#8D877B]">
                  {template.name} · {animPreset.name}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
