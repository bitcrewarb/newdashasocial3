/**
 * Single Master Calibrated Anatomical Map for Palmistry & Hand Secrets (Brand 12).
 *
 * All normalized coordinates (0..1) were measured DIRECTLY off the calibrated
 * orthographic grids of:
 *   - Right Open Palm:  palm_master_open_right_1797772462172.jpg (896 x 1200)
 *   - Right Back Hand:  palm_master_back_hand_1797772463439.jpg  (896 x 1200)
 *
 * Left-hand views mathematically mirror the right-hand master via x' = 1 - x.
 * Both React live preview (LiveVideoPreview.tsx) and backend sharp/SVG renders
 * consume this exact file — guaranteeing zero drift across preview, PNG, carousel, and MP4.
 */

export const MASTER_PALM_ASPECT_WIDTH = 896;
export const MASTER_PALM_ASPECT_HEIGHT = 1200;

export const PALM_MASTER_OPEN_PREFIX = 'palm_master_open_right';
export const PALM_MASTER_BACK_PREFIX = 'palm_master_back_hand';

export type PalmHandSide = 'right' | 'left' | 'dual';
export type PalmViewSurface = 'open' | 'back';
export type PalmZoomMode = 'full' | 'closeup';

export interface NormPoint {
  x: number;
  y: number;
}

export interface NormEllipse {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface PalmLineDef {
  key: string;
  labelEn: string;
  labelHi: string;
  shortEn: string;
  shortHi: string;
  surface: 'open';
  points: NormPoint[];
  strokeColor: string;
  glowColor: string;
  closed?: boolean;
  dashed?: boolean;
  strokeWidthScale?: number;
  labelAnchor: NormPoint;
}

export interface PalmMountDef {
  key: string;
  labelEn: string;
  labelHi: string;
  shortEn: string;
  shortHi: string;
  surface: 'open';
  ellipse: NormEllipse;
  accentColor: string;
  labelAnchor: NormPoint;
}

export interface PalmDigitDef {
  key: string;
  labelEn: string;
  labelHi: string;
  shortEn: string;
  shortHi: string;
  surface: 'open' | 'back';
  tip: NormPoint;
  mid: NormPoint;
  base: NormPoint;
  nail?: NormEllipse;
  accentColor: string;
  labelAnchor: NormPoint;
}

export interface PalmMarkDef {
  key: string;
  labelEn: string;
  labelHi: string;
  shortEn: string;
  shortHi: string;
  defaultMountKey: string;
  /** SVG path snippet normalized to [-1..1] square centered at (0,0) */
  symbolType:
    | 'trishul'
    | 'fish'
    | 'lotus'
    | 'star'
    | 'triangle'
    | 'square'
    | 'cross'
    | 'swastika'
    | 'temple'
    | 'flag'
    | 'shankh'
    | 'circle'
    | 'island'
    | 'grille'
    | 'mole'
    | 'wheel'
    | 'yava'
    | 'm_sign'
    | 'crown';
  color: string;
  recommendedSize?: number;
}

export interface PalmShapeZoneDef {
  key: string;
  labelEn: string;
  labelHi: string;
  shortEn: string;
  shortHi: string;
  surface: 'open' | 'back';
  zone: NormEllipse;
  accentColor: string;
  labelAnchor: NormPoint;
}

export function mirrorX(x: number): number {
  return Number((1 - x).toFixed(4));
}

export function mirrorPoint(pt: NormPoint, handSide: 'right' | 'left'): NormPoint {
  return handSide === 'left' ? { x: mirrorX(pt.x), y: pt.y } : pt;
}

export function mirrorEllipse(e: NormEllipse, handSide: 'right' | 'left'): NormEllipse {
  return handSide === 'left' ? { cx: mirrorX(e.cx), cy: e.cy, rx: e.rx, ry: e.ry } : e;
}

// =============================================================================
// 1. MAJOR & SECONDARY PALM LINES (calibrated from grid_open.png)
// =============================================================================
export const PALM_LINES: Record<string, PalmLineDef> = {
  life_line: {
    key: 'life_line',
    labelEn: 'Life Line (Jeevan Rekha)',
    labelHi: 'जीवन रेखा',
    shortEn: 'Life Line',
    shortHi: 'जीवन रेखा',
    surface: 'open',
    points: [
      { x: 0.324, y: 0.502 },
      { x: 0.365, y: 0.535 },
      { x: 0.405, y: 0.592 },
      { x: 0.434, y: 0.665 },
      { x: 0.448, y: 0.742 },
      { x: 0.452, y: 0.816 },
    ],
    strokeColor: '#F5B041',
    glowColor: '#FFE08A',
    strokeWidthScale: 1.15,
    labelAnchor: { x: 0.320, y: 0.655 },
  },
  head_line: {
    key: 'head_line',
    labelEn: 'Head Line (Mastishk Rekha)',
    labelHi: 'मस्तिष्क रेखा',
    shortEn: 'Head Line',
    shortHi: 'मस्तिष्क रेखा',
    surface: 'open',
    points: [
      { x: 0.326, y: 0.504 },
      { x: 0.408, y: 0.526 },
      { x: 0.488, y: 0.576 },
      { x: 0.562, y: 0.628 },
      { x: 0.640, y: 0.680 },
    ],
    strokeColor: '#5DADE2',
    glowColor: '#A9DCF7',
    strokeWidthScale: 1.1,
    labelAnchor: { x: 0.515, y: 0.602 },
  },
  heart_line: {
    key: 'heart_line',
    labelEn: 'Heart Line (Hriday Rekha)',
    labelHi: 'हृदय रेखा',
    shortEn: 'Heart Line',
    shortHi: 'हृदय रेखा',
    surface: 'open',
    points: [
      { x: 0.710, y: 0.512 },
      { x: 0.638, y: 0.496 },
      { x: 0.558, y: 0.478 },
      { x: 0.476, y: 0.462 },
      { x: 0.398, y: 0.448 },
    ],
    strokeColor: '#EC7063',
    glowColor: '#F9B7AF',
    strokeWidthScale: 1.15,
    labelAnchor: { x: 0.565, y: 0.442 },
  },
  fate_line: {
    key: 'fate_line',
    labelEn: 'Fate Line (Bhagya Rekha)',
    labelHi: 'भाग्य रेखा',
    shortEn: 'Fate Line',
    shortHi: 'भाग्य रेखा',
    surface: 'open',
    points: [
      { x: 0.498, y: 0.788 },
      { x: 0.500, y: 0.682 },
      { x: 0.502, y: 0.585 },
      { x: 0.500, y: 0.502 },
      { x: 0.496, y: 0.432 },
    ],
    strokeColor: '#F7DC6F',
    glowColor: '#FFF3B0',
    strokeWidthScale: 1.05,
    labelAnchor: { x: 0.502, y: 0.720 },
  },
  sun_line: {
    key: 'sun_line',
    labelEn: 'Sun Line (Surya Rekha)',
    labelHi: 'सूर्य रेखा',
    shortEn: 'Sun Line',
    shortHi: 'सूर्य रेखा',
    surface: 'open',
    points: [
      { x: 0.598, y: 0.642 },
      { x: 0.604, y: 0.562 },
      { x: 0.608, y: 0.492 },
      { x: 0.610, y: 0.432 },
    ],
    strokeColor: '#FFA726',
    glowColor: '#FFD68A',
    strokeWidthScale: 1.0,
    labelAnchor: { x: 0.625, y: 0.535 },
  },
  mercury_line: {
    key: 'mercury_line',
    labelEn: 'Mercury Line (Budh Rekha)',
    labelHi: 'बुध रेखा',
    shortEn: 'Mercury Line',
    shortHi: 'बुध रेखा',
    surface: 'open',
    points: [
      { x: 0.525, y: 0.760 },
      { x: 0.582, y: 0.674 },
      { x: 0.640, y: 0.588 },
      { x: 0.688, y: 0.508 },
    ],
    strokeColor: '#58D68D',
    glowColor: '#A9EFC6',
    strokeWidthScale: 0.95,
    labelAnchor: { x: 0.640, y: 0.625 },
  },
  marriage_line: {
    key: 'marriage_line',
    labelEn: 'Relationship Line (Vivah Rekha)',
    labelHi: 'विवाह रेखा',
    shortEn: 'Vivah Line',
    shortHi: 'विवाह रेखा',
    surface: 'open',
    points: [
      { x: 0.678, y: 0.478 },
      { x: 0.728, y: 0.474 },
    ],
    strokeColor: '#F1948A',
    glowColor: '#FAD0CB',
    strokeWidthScale: 1.15,
    labelAnchor: { x: 0.705, y: 0.452 },
  },
  children_line: {
    key: 'children_line',
    labelEn: 'Santan Lines',
    labelHi: 'संतान रेखाएँ',
    shortEn: 'Santan Lines',
    shortHi: 'संतान रेखाएँ',
    surface: 'open',
    points: [
      { x: 0.702, y: 0.452 },
      { x: 0.702, y: 0.474 },
    ],
    strokeColor: '#F48FB1',
    glowColor: '#FCE4EC',
    strokeWidthScale: 1.15,
    labelAnchor: { x: 0.702, y: 0.440 },
  },
  travel_line: {
    key: 'travel_line',
    labelEn: 'Travel Line (Yatra Rekha)',
    labelHi: 'यात्रा रेखा',
    shortEn: 'Travel Line',
    shortHi: 'यात्रा रेखा',
    surface: 'open',
    points: [
      { x: 0.662, y: 0.725 },
      { x: 0.720, y: 0.722 },
    ],
    strokeColor: '#76D7C4',
    glowColor: '#C4F0E7',
    strokeWidthScale: 1.1,
    labelAnchor: { x: 0.665, y: 0.752 },
  },
  intuition_line: {
    key: 'intuition_line',
    labelEn: 'Intuition Line (Antargyan Rekha)',
    labelHi: 'अंतर्ज्ञान रेखा',
    shortEn: 'Intuition Line',
    shortHi: 'अंतर्ज्ञान रेखा',
    surface: 'open',
    points: [
      { x: 0.678, y: 0.728 },
      { x: 0.705, y: 0.648 },
      { x: 0.712, y: 0.572 },
      { x: 0.700, y: 0.502 },
    ],
    strokeColor: '#BB8FCE',
    glowColor: '#E1CBF0',
    strokeWidthScale: 0.95,
    dashed: true,
    labelAnchor: { x: 0.680, y: 0.618 },
  },
  mars_line: {
    key: 'mars_line',
    labelEn: 'Mars Line (Mangal Rekha)',
    labelHi: 'मंगल रेखा',
    shortEn: 'Mars Line',
    shortHi: 'मंगल रेखा',
    surface: 'open',
    points: [
      { x: 0.312, y: 0.542 },
      { x: 0.358, y: 0.594 },
      { x: 0.398, y: 0.662 },
      { x: 0.414, y: 0.738 },
    ],
    strokeColor: '#E57373',
    glowColor: '#FFCDD2',
    strokeWidthScale: 1.0,
    labelAnchor: { x: 0.340, y: 0.638 },
  },
  girdle_of_venus: {
    key: 'girdle_of_venus',
    labelEn: 'Girdle of Venus (Shukra Mekhala)',
    labelHi: 'शुक्र मेखला',
    shortEn: 'Venus Girdle',
    shortHi: 'शुक्र मेखला',
    surface: 'open',
    points: [
      { x: 0.448, y: 0.422 },
      { x: 0.505, y: 0.446 },
      { x: 0.565, y: 0.448 },
      { x: 0.628, y: 0.430 },
    ],
    strokeColor: '#F06292',
    glowColor: '#F8BBD0',
    strokeWidthScale: 0.95,
    labelAnchor: { x: 0.535, y: 0.420 },
  },
  ring_of_solomon: {
    key: 'ring_of_solomon',
    labelEn: 'Ring of Solomon (Guru Valaya)',
    labelHi: 'गुरु वलय',
    shortEn: 'Guru Ring',
    shortHi: 'गुरु वलय',
    surface: 'open',
    points: [
      { x: 0.342, y: 0.416 },
      { x: 0.382, y: 0.438 },
      { x: 0.426, y: 0.416 },
    ],
    strokeColor: '#FFD54F',
    glowColor: '#FFF3C4',
    strokeWidthScale: 1.05,
    labelAnchor: { x: 0.382, y: 0.410 },
  },
  bracelet_lines: {
    key: 'bracelet_lines',
    labelEn: 'Bracelet Lines (Manibandha Rekha)',
    labelHi: 'मणिबंध रेखाएँ',
    shortEn: 'Manibandha',
    shortHi: 'मणिबंध रेखा',
    surface: 'open',
    points: [
      { x: 0.346, y: 0.802 },
      { x: 0.430, y: 0.816 },
      { x: 0.515, y: 0.822 },
      { x: 0.600, y: 0.820 },
      { x: 0.662, y: 0.816 },
    ],
    strokeColor: '#D4AC0D',
    glowColor: '#F9E79F',
    strokeWidthScale: 1.05,
    labelAnchor: { x: 0.505, y: 0.848 },
  },
  money_triangle: {
    key: 'money_triangle',
    labelEn: 'Money Triangle (Dhan Trikon)',
    labelHi: 'धन त्रिकोण',
    shortEn: 'Money Triangle',
    shortHi: 'धन त्रिकोण',
    surface: 'open',
    points: [
      { x: 0.502, y: 0.562 },
      { x: 0.582, y: 0.614 },
      { x: 0.530, y: 0.678 },
    ],
    closed: true,
    strokeColor: '#F4D03F',
    glowColor: '#FFF3A8',
    strokeWidthScale: 1.15,
    labelAnchor: { x: 0.538, y: 0.618 },
  },
  simian_line: {
    key: 'simian_line',
    labelEn: 'Simian Line (Single Transverse Crease)',
    labelHi: 'सीमियन रेखा',
    shortEn: 'Simian Line',
    shortHi: 'सीमियन रेखा',
    surface: 'open',
    points: [
      { x: 0.326, y: 0.502 },
      { x: 0.455, y: 0.498 },
      { x: 0.585, y: 0.496 },
      { x: 0.710, y: 0.496 },
    ],
    strokeColor: '#FF8A65',
    glowColor: '#FFCCBC',
    strokeWidthScale: 1.25,
    labelAnchor: { x: 0.515, y: 0.470 },
  },
  m_sign_lines: {
    key: 'm_sign_lines',
    labelEn: 'Letter M Formation',
    labelHi: 'हथेली पर M चिह्न',
    shortEn: 'Letter M',
    shortHi: 'M चिह्न',
    surface: 'open',
    points: [
      { x: 0.398, y: 0.448 },
      { x: 0.498, y: 0.482 },
      { x: 0.498, y: 0.560 },
      { x: 0.405, y: 0.592 },
      { x: 0.448, y: 0.742 },
    ],
    strokeColor: '#F7DC6F',
    glowColor: '#FFF5B8',
    strokeWidthScale: 1.15,
    labelAnchor: { x: 0.478, y: 0.558 },
  },
};

// =============================================================================
// 2. 10 CLASSICAL SAMUDRIKA MOUNTS (calibrated from grid_open.png)
// =============================================================================
export const PALM_MOUNTS: Record<string, PalmMountDef> = {
  jupiter: {
    key: 'jupiter',
    labelEn: 'Mount of Jupiter (Guru Parvat)',
    labelHi: 'गुरु पर्वत',
    shortEn: 'Jupiter Mount',
    shortHi: 'गुरु पर्वत',
    surface: 'open',
    ellipse: { cx: 0.382, cy: 0.452, rx: 0.054, ry: 0.042 },
    accentColor: '#F5B041',
    labelAnchor: { x: 0.382, y: 0.452 },
  },
  saturn: {
    key: 'saturn',
    labelEn: 'Mount of Saturn (Shani Parvat)',
    labelHi: 'शनि पर्वत',
    shortEn: 'Saturn Mount',
    shortHi: 'शनि पर्वत',
    surface: 'open',
    ellipse: { cx: 0.498, cy: 0.448, rx: 0.050, ry: 0.038 },
    accentColor: '#85929E',
    labelAnchor: { x: 0.498, y: 0.448 },
  },
  sun: {
    key: 'sun',
    labelEn: 'Mount of Sun (Surya Parvat)',
    labelHi: 'सूर्य पर्वत',
    shortEn: 'Sun Mount',
    shortHi: 'सूर्य पर्वत',
    surface: 'open',
    ellipse: { cx: 0.608, cy: 0.458, rx: 0.046, ry: 0.038 },
    accentColor: '#FF9800',
    labelAnchor: { x: 0.608, y: 0.458 },
  },
  mercury: {
    key: 'mercury',
    labelEn: 'Mount of Mercury (Budh Parvat)',
    labelHi: 'बुध पर्वत',
    shortEn: 'Mercury Mount',
    shortHi: 'बुध पर्वत',
    surface: 'open',
    ellipse: { cx: 0.690, cy: 0.494, rx: 0.042, ry: 0.038 },
    accentColor: '#52BE80',
    labelAnchor: { x: 0.690, y: 0.494 },
  },
  upper_mars: {
    key: 'upper_mars',
    labelEn: 'Upper Mars (Uccha Mangal)',
    labelHi: 'उच्च मंगल क्षेत्र',
    shortEn: 'Upper Mars',
    shortHi: 'उच्च मंगल',
    surface: 'open',
    ellipse: { cx: 0.674, cy: 0.580, rx: 0.048, ry: 0.050 },
    accentColor: '#E74C3C',
    labelAnchor: { x: 0.674, y: 0.580 },
  },
  lower_mars: {
    key: 'lower_mars',
    labelEn: 'Lower Mars (Nimna Mangal)',
    labelHi: 'निम्न मंगल क्षेत्र',
    shortEn: 'Lower Mars',
    shortHi: 'निम्न मंगल',
    surface: 'open',
    ellipse: { cx: 0.356, cy: 0.562, rx: 0.042, ry: 0.045 },
    accentColor: '#EC7063',
    labelAnchor: { x: 0.356, y: 0.562 },
  },
  venus: {
    key: 'venus',
    labelEn: 'Mount of Venus (Shukra Parvat)',
    labelHi: 'शुक्र पर्वत',
    shortEn: 'Venus Mount',
    shortHi: 'शुक्र पर्वत',
    surface: 'open',
    ellipse: { cx: 0.326, cy: 0.690, rx: 0.088, ry: 0.100 },
    accentColor: '#F48FB1',
    labelAnchor: { x: 0.326, y: 0.690 },
  },
  moon: {
    key: 'moon',
    labelEn: 'Mount of Moon (Chandra Parvat)',
    labelHi: 'चंद्र पर्वत',
    shortEn: 'Moon Mount',
    shortHi: 'चंद्र पर्वत',
    surface: 'open',
    ellipse: { cx: 0.634, cy: 0.715, rx: 0.080, ry: 0.098 },
    accentColor: '#AED6F1',
    labelAnchor: { x: 0.634, y: 0.715 },
  },
  ketu: {
    key: 'ketu',
    labelEn: 'Mount of Ketu (Ketu Kshetra)',
    labelHi: 'केतु पर्वत',
    shortEn: 'Ketu Zone',
    shortHi: 'केतु पर्वत',
    surface: 'open',
    ellipse: { cx: 0.500, cy: 0.768, rx: 0.052, ry: 0.042 },
    accentColor: '#D7BDE2',
    labelAnchor: { x: 0.500, y: 0.768 },
  },
  rahu: {
    key: 'rahu',
    labelEn: 'Mount of Rahu (Rahu Kshetra)',
    labelHi: 'राहु क्षेत्र',
    shortEn: 'Rahu Zone',
    shortHi: 'राहु क्षेत्र',
    surface: 'open',
    ellipse: { cx: 0.502, cy: 0.600, rx: 0.068, ry: 0.060 },
    accentColor: '#A9CCE3',
    labelAnchor: { x: 0.502, y: 0.600 },
  },
};

// =============================================================================
// 3. FINGERS, THUMB & NAILS (open & back calibrated)
// =============================================================================
export const PALM_DIGITS: Record<string, PalmDigitDef> = {
  thumb: {
    key: 'thumb',
    labelEn: 'Thumb (Angushtha)',
    labelHi: 'अंगूठा',
    shortEn: 'Thumb',
    shortHi: 'अंगूठा',
    surface: 'open',
    tip: { x: 0.172, y: 0.376 },
    mid: { x: 0.205, y: 0.505 },
    base: { x: 0.228, y: 0.625 },
    accentColor: '#F5B041',
    labelAnchor: { x: 0.195, y: 0.440 },
  },
  thumb_yava: {
    key: 'thumb_yava',
    labelEn: 'Thumb Yava Joint (Wheat Sign)',
    labelHi: 'अंगूठे का यव चिह्न',
    shortEn: 'Thumb Yava',
    shortHi: 'अंगूठा यव',
    surface: 'open',
    tip: { x: 0.180, y: 0.455 },
    mid: { x: 0.205, y: 0.505 },
    base: { x: 0.224, y: 0.548 },
    accentColor: '#F7DC6F',
    labelAnchor: { x: 0.205, y: 0.505 },
  },
  index_finger: {
    key: 'index_finger',
    labelEn: 'Index Finger (Tarjani)',
    labelHi: 'तर्जनी उंगली',
    shortEn: 'Index Finger',
    shortHi: 'तर्जनी',
    surface: 'open',
    tip: { x: 0.382, y: 0.112 },
    mid: { x: 0.376, y: 0.242 },
    base: { x: 0.382, y: 0.398 },
    accentColor: '#F5B041',
    labelAnchor: { x: 0.380, y: 0.240 },
  },
  middle_finger: {
    key: 'middle_finger',
    labelEn: 'Middle Finger (Madhyama)',
    labelHi: 'मध्यमा उंगली',
    shortEn: 'Middle Finger',
    shortHi: 'मध्यमा',
    surface: 'open',
    tip: { x: 0.508, y: 0.072 },
    mid: { x: 0.505, y: 0.205 },
    base: { x: 0.502, y: 0.392 },
    accentColor: '#ABB2B9',
    labelAnchor: { x: 0.505, y: 0.215 },
  },
  ring_finger: {
    key: 'ring_finger',
    labelEn: 'Ring Finger (Anamika)',
    labelHi: 'अनामिका उंगली',
    shortEn: 'Ring Finger',
    shortHi: 'अनामिका',
    surface: 'open',
    tip: { x: 0.622, y: 0.120 },
    mid: { x: 0.618, y: 0.252 },
    base: { x: 0.610, y: 0.405 },
    accentColor: '#FFA726',
    labelAnchor: { x: 0.618, y: 0.252 },
  },
  pinky_finger: {
    key: 'pinky_finger',
    labelEn: 'Little Finger (Kanishtha)',
    labelHi: 'कनिष्ठा उंगली',
    shortEn: 'Little Finger',
    shortHi: 'कनिष्ठा',
    surface: 'open',
    tip: { x: 0.735, y: 0.228 },
    mid: { x: 0.728, y: 0.340 },
    base: { x: 0.708, y: 0.455 },
    accentColor: '#58D68D',
    labelAnchor: { x: 0.726, y: 0.340 },
  },
  nails_all: {
    key: 'nails_all',
    labelEn: 'Nails & Lunula (Nakha Vigyan)',
    labelHi: 'नाखून एवं अर्धचंद्र',
    shortEn: 'Nails',
    shortHi: 'नाखून',
    surface: 'back',
    tip: { x: 0.504, y: 0.138 },
    mid: { x: 0.504, y: 0.175 },
    base: { x: 0.504, y: 0.212 },
    nail: { cx: 0.504, cy: 0.138, rx: 0.031, ry: 0.028 },
    accentColor: '#F5CBA7',
    labelAnchor: { x: 0.504, y: 0.165 },
  },
  nail_thumb: {
    key: 'nail_thumb',
    labelEn: 'Thumb Nail (Angushtha Nakha)',
    labelHi: 'अंगूठे का नाखून',
    shortEn: 'Thumb Nail',
    shortHi: 'अंगूठा नाखून',
    surface: 'back',
    tip: { x: 0.218, y: 0.412 },
    mid: { x: 0.222, y: 0.432 },
    base: { x: 0.225, y: 0.452 },
    nail: { cx: 0.218, cy: 0.412, rx: 0.024, ry: 0.028 },
    accentColor: '#F5CBA7',
    labelAnchor: { x: 0.220, y: 0.412 },
  },
  nail_index: {
    key: 'nail_index',
    labelEn: 'Index Finger Nail',
    labelHi: 'तर्जनी का नाखून',
    shortEn: 'Index Nail',
    shortHi: 'तर्जनी नाखून',
    surface: 'back',
    tip: { x: 0.373, y: 0.178 },
    mid: { x: 0.373, y: 0.198 },
    base: { x: 0.373, y: 0.216 },
    nail: { cx: 0.373, cy: 0.178, rx: 0.031, ry: 0.028 },
    accentColor: '#F5CBA7',
    labelAnchor: { x: 0.373, y: 0.178 },
  },
  nail_middle: {
    key: 'nail_middle',
    labelEn: 'Middle Finger Nail',
    labelHi: 'मध्यमा का नाखून',
    shortEn: 'Middle Nail',
    shortHi: 'मध्यमा नाखून',
    surface: 'back',
    tip: { x: 0.504, y: 0.138 },
    mid: { x: 0.504, y: 0.158 },
    base: { x: 0.504, y: 0.176 },
    nail: { cx: 0.504, cy: 0.138, rx: 0.031, ry: 0.028 },
    accentColor: '#F5CBA7',
    labelAnchor: { x: 0.504, y: 0.138 },
  },
  nail_ring: {
    key: 'nail_ring',
    labelEn: 'Ring Finger Nail',
    labelHi: 'अनामिका का नाखून',
    shortEn: 'Ring Nail',
    shortHi: 'अनामिका नाखून',
    surface: 'back',
    tip: { x: 0.618, y: 0.184 },
    mid: { x: 0.618, y: 0.204 },
    base: { x: 0.618, y: 0.220 },
    nail: { cx: 0.618, cy: 0.184, rx: 0.030, ry: 0.027 },
    accentColor: '#F5CBA7',
    labelAnchor: { x: 0.618, y: 0.184 },
  },
  nail_pinky: {
    key: 'nail_pinky',
    labelEn: 'Little Finger Nail',
    labelHi: 'कनिष्ठा का नाखून',
    shortEn: 'Little Nail',
    shortHi: 'कनिष्ठा नाखून',
    surface: 'back',
    tip: { x: 0.742, y: 0.294 },
    mid: { x: 0.742, y: 0.312 },
    base: { x: 0.742, y: 0.328 },
    nail: { cx: 0.742, cy: 0.294, rx: 0.024, ry: 0.025 },
    accentColor: '#F5CBA7',
    labelAnchor: { x: 0.742, y: 0.294 },
  },
};

// =============================================================================
// 4. HAND SHAPE & SURFACE ZONES
// =============================================================================
export const PALM_SHAPE_ZONES: Record<string, PalmShapeZoneDef> = {
  hand_shape: {
    key: 'hand_shape',
    labelEn: 'Palm Shape & Element Type',
    labelHi: 'हथेली का आकार एवं तत्व',
    shortEn: 'Hand Element',
    shortHi: 'हस्त तत्व',
    surface: 'open',
    zone: { cx: 0.502, cy: 0.600, rx: 0.220, ry: 0.210 },
    accentColor: '#F5CBA7',
    labelAnchor: { x: 0.502, y: 0.600 },
  },
  back_knuckles: {
    key: 'back_knuckles',
    labelEn: 'Back of Hand & Knuckles',
    labelHi: 'हथेली का पिछला भाग एवं पोर',
    shortEn: 'Knuckles',
    shortHi: 'हाथ के पोर',
    surface: 'back',
    zone: { cx: 0.505, cy: 0.545, rx: 0.195, ry: 0.115 },
    accentColor: '#E8C589',
    labelAnchor: { x: 0.505, y: 0.545 },
  },
  dominant_compare: {
    key: 'dominant_compare',
    labelEn: 'Left vs Right Hand Comparison',
    labelHi: 'बाएँ और दाएँ हाथ की तुलना',
    shortEn: 'Both Hands',
    shortHi: 'दोनों हाथ',
    surface: 'open',
    zone: { cx: 0.502, cy: 0.580, rx: 0.210, ry: 0.200 },
    accentColor: '#F7DC6F',
    labelAnchor: { x: 0.502, y: 0.580 },
  },
};

// =============================================================================
// 5. 19 SPECIAL VECTOR MARKS (placed deterministically on any mount)
// =============================================================================
export const PALM_MARKS: Record<string, PalmMarkDef> = {
  trishul: {
    key: 'trishul',
    labelEn: 'Trishul (Trident) Sign',
    labelHi: 'त्रिशूल चिह्न',
    shortEn: 'Trishul',
    shortHi: 'त्रिशूल',
    defaultMountKey: 'saturn',
    symbolType: 'trishul',
    color: '#FFE082',
    recommendedSize: 0.044,
  },
  fish: {
    key: 'fish',
    labelEn: 'Matsya (Fish) Sign',
    labelHi: 'मत्स्य (मछली) चिह्न',
    shortEn: 'Fish Sign',
    shortHi: 'मत्स्य चिह्न',
    defaultMountKey: 'ketu',
    symbolType: 'fish',
    color: '#80DEEA',
    recommendedSize: 0.044,
  },
  lotus: {
    key: 'lotus',
    labelEn: 'Kamal (Lotus) Sign',
    labelHi: 'कमल चिह्न',
    shortEn: 'Lotus Sign',
    shortHi: 'कमल चिह्न',
    defaultMountKey: 'jupiter',
    symbolType: 'lotus',
    color: '#F48FB1',
    recommendedSize: 0.042,
  },
  star: {
    key: 'star',
    labelEn: 'Star (Nakshatra) Sign',
    labelHi: 'तारा (नक्षत्र) चिह्न',
    shortEn: 'Star Sign',
    shortHi: 'तारा चिह्न',
    defaultMountKey: 'sun',
    symbolType: 'star',
    color: '#FFD54F',
    recommendedSize: 0.036,
  },
  triangle: {
    key: 'triangle',
    labelEn: 'Triangle (Trikon) Sign',
    labelHi: 'त्रिकोण चिह्न',
    shortEn: 'Triangle',
    shortHi: 'त्रिकोण',
    defaultMountKey: 'rahu',
    symbolType: 'triangle',
    color: '#AED581',
    recommendedSize: 0.040,
  },
  square: {
    key: 'square',
    labelEn: 'Square (Chatushkon) Sign',
    labelHi: 'चतुर्भुज (वर्ग) चिह्न',
    shortEn: 'Square Sign',
    shortHi: 'वर्ग चिह्न',
    defaultMountKey: 'jupiter',
    symbolType: 'square',
    color: '#81D4FA',
    recommendedSize: 0.038,
  },
  cross: {
    key: 'cross',
    labelEn: 'Cross (X) Sign',
    labelHi: 'क्रॉस (X) चिह्न',
    shortEn: 'Cross Sign',
    shortHi: 'क्रॉस चिह्न',
    defaultMountKey: 'jupiter',
    symbolType: 'cross',
    color: '#FFAB91',
    recommendedSize: 0.036,
  },
  swastika: {
    key: 'swastika',
    labelEn: 'Swastika Sign',
    labelHi: 'स्वस्तिक चिह्न',
    shortEn: 'Swastika',
    shortHi: 'स्वस्तिक',
    defaultMountKey: 'jupiter',
    symbolType: 'swastika',
    color: '#FFD54F',
    recommendedSize: 0.038,
  },
  temple: {
    key: 'temple',
    labelEn: 'Temple (Mandir) Sign',
    labelHi: 'मंदिर चिह्न',
    shortEn: 'Temple Sign',
    shortHi: 'मंदिर चिह्न',
    defaultMountKey: 'jupiter',
    symbolType: 'temple',
    color: '#FFE082',
    recommendedSize: 0.044,
  },
  flag: {
    key: 'flag',
    labelEn: 'Flag (Dhwaja) Sign',
    labelHi: 'ध्वज चिह्न',
    shortEn: 'Flag Sign',
    shortHi: 'ध्वज चिह्न',
    defaultMountKey: 'sun',
    symbolType: 'flag',
    color: '#FFB74D',
    recommendedSize: 0.042,
  },
  shankh: {
    key: 'shankh',
    labelEn: 'Conch (Shankh) Sign',
    labelHi: 'शंख चिह्न',
    shortEn: 'Shankh Sign',
    shortHi: 'शंख चिह्न',
    defaultMountKey: 'moon',
    symbolType: 'shankh',
    color: '#E0F7FA',
    recommendedSize: 0.040,
  },
  circle: {
    key: 'circle',
    labelEn: 'Circle (Vritt) Sign',
    labelHi: 'वृत्त (गोला) चिह्न',
    shortEn: 'Circle Sign',
    shortHi: 'वृत्त चिह्न',
    defaultMountKey: 'sun',
    symbolType: 'circle',
    color: '#FFE082',
    recommendedSize: 0.034,
  },
  island: {
    key: 'island',
    labelEn: 'Island (Dweep) Sign',
    labelHi: 'द्वीप चिह्न',
    shortEn: 'Island Sign',
    shortHi: 'द्वीप चिह्न',
    defaultMountKey: 'rahu',
    symbolType: 'island',
    color: '#FFAB91',
    recommendedSize: 0.042,
  },
  grille: {
    key: 'grille',
    labelEn: 'Grille (Jaal) Sign',
    labelHi: 'जाल चिह्न',
    shortEn: 'Grille Sign',
    shortHi: 'जाल चिह्न',
    defaultMountKey: 'venus',
    symbolType: 'grille',
    color: '#CE93D8',
    recommendedSize: 0.044,
  },
  mole: {
    key: 'mole',
    labelEn: 'Mole (Til) Sign',
    labelHi: 'तिल चिह्न',
    shortEn: 'Mole Sign',
    shortHi: 'तिल चिह्न',
    defaultMountKey: 'jupiter',
    symbolType: 'mole',
    color: '#F5B041',
    recommendedSize: 0.026,
  },
  wheel: {
    key: 'wheel',
    labelEn: 'Chakra (Wheel) Sign',
    labelHi: 'चक्र चिह्न',
    shortEn: 'Chakra Sign',
    shortHi: 'चक्र चिह्न',
    defaultMountKey: 'venus',
    symbolType: 'wheel',
    color: '#FFF176',
    recommendedSize: 0.040,
  },
  yava: {
    key: 'yava',
    labelEn: 'Yava (Barley Eye) Sign',
    labelHi: 'यव चिह्न',
    shortEn: 'Yava Sign',
    shortHi: 'यव चिह्न',
    defaultMountKey: 'lower_mars',
    symbolType: 'yava',
    color: '#FFE082',
    recommendedSize: 0.042,
  },
  m_sign: {
    key: 'm_sign',
    labelEn: 'Letter M Sign',
    labelHi: 'M चिह्न',
    shortEn: 'Letter M',
    shortHi: 'M चिह्न',
    defaultMountKey: 'rahu',
    symbolType: 'm_sign',
    color: '#F7DC6F',
    recommendedSize: 0.056,
  },
  crown: {
    key: 'crown',
    labelEn: 'Crown / Kalash Sign',
    labelHi: 'कलश / मुकुट चिह्न',
    shortEn: 'Kalash Sign',
    shortHi: 'कलश चिह्न',
    defaultMountKey: 'sun',
    symbolType: 'crown',
    color: '#FFD54F',
    recommendedSize: 0.040,
  },
};

export const ALL_PALM_FEATURE_KEYS = new Set<string>([
  ...Object.keys(PALM_LINES),
  ...Object.keys(PALM_MOUNTS),
  ...Object.keys(PALM_DIGITS),
  ...Object.keys(PALM_SHAPE_ZONES),
  ...Object.keys(PALM_MARKS),
]);

export function resolvePalmSurfaceForFeature(featureKey: string): PalmViewSurface {
  const digit = PALM_DIGITS[featureKey];
  if (digit) return digit.surface;
  const shape = PALM_SHAPE_ZONES[featureKey];
  if (shape) return shape.surface;
  return 'open';
}

export interface PalmCropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Computes a clean closeup crop box in normalized [0..1] coordinates, keeping
 * aspect ratio matching MASTER_PALM_ASPECT_WIDTH / MASTER_PALM_ASPECT_HEIGHT
 * and guaranteed inside [0..1] bounds.
 */
export function computePalmFocusCrop(params: {
  featureKey: string;
  targetMountKey?: string | null;
  markKey?: string | null;
  handSide: 'right' | 'left';
  zoomMode: PalmZoomMode;
}): PalmCropBox {
  if (params.zoomMode === 'full') {
    return { x: 0, y: 0, w: 1, h: 1 };
  }

  let cx = 0.5;
  let cy = 0.55;
  let span = 0.56; // ~1.78x closeup zoom

  const line = PALM_LINES[params.featureKey];
  const mount = (params.targetMountKey && PALM_MOUNTS[params.targetMountKey]) || PALM_MOUNTS[params.featureKey];
  const digit = PALM_DIGITS[params.featureKey];
  const shape = PALM_SHAPE_ZONES[params.featureKey];

  if (params.markKey && mount) {
    cx = mount.ellipse.cx;
    cy = mount.ellipse.cy;
    span = 0.46; // ~2.17x crisp macro spotlight for tiny marks!
  } else if (mount) {
    cx = mount.ellipse.cx;
    cy = mount.ellipse.cy;
    span = Math.max(0.46, Math.min(0.64, Math.max(mount.ellipse.rx, mount.ellipse.ry) * 5.2));
  } else if (line) {
    const xs = line.points.map((p) => p.x);
    const ys = line.points.map((p) => p.y);
    cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const dx = Math.max(...xs) - Math.min(...xs);
    const dy = Math.max(...ys) - Math.min(...ys);
    span = Math.max(0.48, Math.min(0.76, Math.max(dx, dy) * 1.55));
  } else if (digit) {
    if (digit.nail) {
      cx = digit.nail.cx;
      cy = digit.nail.cy + 0.04;
      span = 0.48;
    } else {
      cx = (digit.tip.x + digit.base.x) / 2;
      cy = (digit.tip.y + digit.base.y) / 2;
      span = 0.56;
    }
  } else if (shape) {
    cx = shape.zone.cx;
    cy = shape.zone.cy;
    span = 0.78;
  }

  const mirroredCx = params.handSide === 'left' ? mirrorX(cx) : cx;
  const w = Math.max(0.44, Math.min(0.88, span));
  const h = w; // preserves exact 896:1200 aspect ratio since normalized coords match canvas aspect!
  let x = mirroredCx - w / 2;
  let y = cy - h / 2;
  if (x < 0) x = 0;
  if (y < 0) y = 0;
  if (x + w > 1) x = 1 - w;
  if (y + h > 1) y = 1 - h;

  return {
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    w: Number(w.toFixed(4)),
    h: Number(h.toFixed(4)),
  };
}
