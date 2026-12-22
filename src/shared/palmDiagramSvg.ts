/**
 * Shared Deterministic SVG Vector Overlay Engine for Palmistry & Hand Secrets.
 *
 * Generates crisp vector highlights (glowing palm lines, pulsing mount ellipses,
 * classical Samudrika marks, finger/nail callouts, leader lines, and bilingual labels)
 * in the exact normalized coordinate space of the master hand photos (896 x 1200).
 *
 * Consumed by BOTH:
 *   1. Backend sharp renderer (image_engine.ts / social_carousel_composer.ts / video_engine.ts)
 *   2. Frontend React preview (LiveVideoPreview.tsx)
 */

import {
  MASTER_PALM_ASPECT_HEIGHT,
  MASTER_PALM_ASPECT_WIDTH,
  PALM_DIGITS,
  PALM_LINES,
  PALM_MARKS,
  PALM_MOUNTS,
  PALM_SHAPE_ZONES,
  computePalmFocusCrop,
  mirrorEllipse,
  mirrorPoint,
  resolvePalmSurfaceForFeature,
  type NormPoint,
  type PalmCropBox,
  type PalmHandSide,
  type PalmMarkDef,
  type PalmViewSurface,
  type PalmZoomMode,
} from './palmAnatomyMap';

export interface PalmDiagramRenderSpec {
  palmFeatureKey: string;
  targetMountKey?: string | null;
  markKey?: string | null;
  handSide?: PalmHandSide;
  zoomMode?: PalmZoomMode;
  isHindi?: boolean;
  labelOverride?: string;
  accentColorOverride?: string;
  showSecondaryGuides?: boolean;
  hideLabel?: boolean;
  /** Optional explicit slide hint: 'overview' | 'closeup' | 'meaning' | 'dual' */
  viewMode?: 'overview' | 'closeup' | 'meaning' | 'dual';
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toPx(pt: NormPoint, w: number, h: number): { x: number; y: number } {
  return { x: pt.x * w, y: pt.y * h };
}

/** Smooth Catmull-Rom-like quadratic Bezier path through polyline points */
function smoothPolylinePath(pts: Array<{ x: number; y: number }>, closed = false): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  if (closed) d += ' Z';
  return d;
}

/** Vector symbol paths rendered inside local [-1..1] box centered at (0,0) */
function renderMarkSymbolInner(type: PalmMarkDef['symbolType'], color: string, sw: number): string {
  const s = sw.toFixed(2);
  switch (type) {
    case 'trishul':
      return `<g stroke="${color}" stroke-width="${s}" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <line x1="0" y1="-0.92" x2="0" y2="0.92"/>
        <path d="M -0.62 -0.62 Q -0.64 0.16 0 0.16 Q 0.64 0.16 0.62 -0.62"/>
        <path d="M -0.22 -0.68 L 0 -0.96 L 0.22 -0.68"/>
        <path d="M -0.78 -0.44 L -0.62 -0.72 L -0.46 -0.44"/>
        <path d="M 0.46 -0.44 L 0.62 -0.72 L 0.78 -0.44"/>
        <line x1="-0.28" y1="0.46" x2="0.28" y2="0.46"/>
      </g>`;
    case 'fish':
      return `<g stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.16" stroke-linecap="round" stroke-linejoin="round">
        <path d="M -0.72 0 Q -0.10 -0.64 0.50 0 Q -0.10 0.64 -0.72 0 Z"/>
        <path d="M 0.48 0 L 0.88 -0.42 L 0.76 0 L 0.88 0.42 Z"/>
        <circle cx="-0.36" cy="-0.08" r="0.08" fill="${color}" stroke="none"/>
      </g>`;
    case 'lotus':
      return `<g stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.16" stroke-linecap="round" stroke-linejoin="round">
        <path d="M 0 -0.82 Q -0.26 -0.20 0 0.42 Q 0.26 -0.20 0 -0.82 Z"/>
        <path d="M -0.58 -0.32 Q -0.58 0.24 0 0.42 Q -0.16 -0.10 -0.58 -0.32 Z"/>
        <path d="M 0.58 -0.32 Q 0.58 0.24 0 0.42 Q 0.16 -0.10 0.58 -0.32 Z"/>
        <path d="M -0.78 0.22 Q -0.38 0.56 0 0.42 Q 0.38 0.56 0.78 0.22"/>
        <line x1="0" y1="0.42" x2="0" y2="0.88"/>
      </g>`;
    case 'star':
      return `<g stroke="${color}" stroke-width="${s}" stroke-linecap="round">
        <line x1="0" y1="-0.86" x2="0" y2="0.86"/>
        <line x1="-0.86" y1="0" x2="0.86" y2="0"/>
        <line x1="-0.62" y1="-0.62" x2="0.62" y2="0.62"/>
        <line x1="0.62" y1="-0.62" x2="-0.62" y2="0.62"/>
        <circle cx="0" cy="0" r="0.14" fill="${color}" stroke="none"/>
      </g>`;
    case 'triangle':
      return `<polygon points="0,-0.80 0.80,0.64 -0.80,0.64" stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.14" stroke-linejoin="round"/>`;
    case 'square':
      return `<rect x="-0.68" y="-0.68" width="1.36" height="1.36" rx="0.06" stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.12"/>`;
    case 'cross':
      return `<g stroke="${color}" stroke-width="${(sw * 1.15).toFixed(2)}" stroke-linecap="round">
        <line x1="-0.66" y1="-0.66" x2="0.66" y2="0.66"/>
        <line x1="0.66" y1="-0.66" x2="-0.66" y2="0.66"/>
      </g>`;
    case 'swastika':
      return `<g stroke="${color}" stroke-width="${s}" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <line x1="-0.62" y1="0" x2="0.62" y2="0"/>
        <line x1="0" y1="-0.62" x2="0" y2="0.62"/>
        <polyline points="0,-0.62 0.62,-0.62"/>
        <polyline points="0.62,0 0.62,0.62"/>
        <polyline points="0,0.62 -0.62,0.62"/>
        <polyline points="-0.62,0 -0.62,-0.62"/>
        <circle cx="0.30" cy="-0.30" r="0.07" fill="${color}" stroke="none"/>
        <circle cx="0.30" cy="0.30" r="0.07" fill="${color}" stroke="none"/>
        <circle cx="-0.30" cy="0.30" r="0.07" fill="${color}" stroke="none"/>
        <circle cx="-0.30" cy="-0.30" r="0.07" fill="${color}" stroke="none"/>
      </g>`;
    case 'temple':
      return `<g stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.14" stroke-linejoin="round">
        <polygon points="0,-0.86 0.66,-0.16 -0.66,-0.16"/>
        <rect x="-0.54" y="-0.16" width="1.08" height="0.86"/>
        <path d="M -0.18 0.70 L -0.18 0.30 Q 0 0.14 0.18 0.30 L 0.18 0.70" fill="none"/>
        <line x1="0" y1="-0.98" x2="0" y2="-0.82"/>
      </g>`;
    case 'flag':
      return `<g stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.18" stroke-linejoin="round" stroke-linecap="round">
        <line x1="-0.48" y1="-0.82" x2="-0.48" y2="0.86"/>
        <polygon points="-0.48,-0.78 0.72,-0.34 -0.48,0.10"/>
      </g>`;
    case 'shankh':
      return `<g stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.14" stroke-linecap="round">
        <path d="M 0 -0.84 C 0.56 -0.50 0.64 0.12 0.24 0.58 C 0.04 0.80 -0.18 0.86 -0.34 0.68 C -0.66 0.28 -0.56 -0.46 0 -0.84 Z"/>
        <path d="M -0.26 -0.22 Q 0.04 -0.02 0.26 -0.22" fill="none"/>
        <path d="M -0.32 0.16 Q 0.04 0.34 0.28 0.14" fill="none"/>
      </g>`;
    case 'circle':
      return `<g stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.12">
        <circle cx="0" cy="0" r="0.68"/>
        <circle cx="0" cy="0" r="0.12" fill="${color}" stroke="none"/>
      </g>`;
    case 'island':
      return `<path d="M -0.84 0 Q 0 -0.58 0.84 0 Q 0 0.58 -0.84 0 Z" stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.16"/>`;
    case 'grille':
      return `<g stroke="${color}" stroke-width="${(sw * 0.85).toFixed(2)}" stroke-linecap="round">
        <line x1="-0.66" y1="-0.46" x2="0.66" y2="-0.46"/>
        <line x1="-0.66" y1="0" x2="0.66" y2="0"/>
        <line x1="-0.66" y1="0.46" x2="0.66" y2="0.46"/>
        <line x1="-0.46" y1="-0.66" x2="-0.46" y2="0.66"/>
        <line x1="0" y1="-0.66" x2="0" y2="0.66"/>
        <line x1="0.46" y1="-0.66" x2="0.46" y2="0.66"/>
      </g>`;
    case 'mole':
      return `<g>
        <circle cx="0" cy="0" r="0.62" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="${s}"/>
        <circle cx="0" cy="0" r="0.30" fill="#2A160C" stroke="${color}" stroke-width="${(sw * 0.6).toFixed(2)}"/>
      </g>`;
    case 'wheel':
      return `<g stroke="${color}" stroke-width="${(sw * 0.85).toFixed(2)}" fill="none">
        <circle cx="0" cy="0" r="0.72"/>
        <circle cx="0" cy="0" r="0.22" fill="${color}" fill-opacity="0.3"/>
        <line x1="0" y1="-0.72" x2="0" y2="0.72"/>
        <line x1="-0.72" y1="0" x2="0.72" y2="0"/>
        <line x1="-0.51" y1="-0.51" x2="0.51" y2="0.51"/>
        <line x1="0.51" y1="-0.51" x2="-0.51" y2="0.51"/>
      </g>`;
    case 'yava':
      return `<g stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.16">
        <path d="M -0.88 0 Q 0 -0.56 0.88 0 Q 0 0.56 -0.88 0 Z"/>
        <circle cx="0" cy="0" r="0.14" fill="${color}" stroke="none"/>
      </g>`;
    case 'm_sign':
      return `<polyline points="-0.74,0.62 -0.52,-0.58 0,0.16 0.52,-0.58 0.74,0.62" stroke="${color}" stroke-width="${(sw * 1.25).toFixed(2)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'crown':
      return `<g stroke="${color}" stroke-width="${s}" fill="${color}" fill-opacity="0.18" stroke-linejoin="round">
        <polygon points="-0.74,0.52 -0.82,-0.32 -0.32,0.06 0,-0.62 0.32,0.06 0.82,-0.32 0.74,0.52"/>
        <line x1="-0.74" y1="0.72" x2="0.74" y2="0.72"/>
      </g>`;
  }
}

export interface ResolvedPalmOverlay {
  surface: PalmViewSurface;
  handSide: 'right' | 'left';
  crop: PalmCropBox;
  labelText: string;
  accentColor: string;
  overlayElementsSvg: string;
}

export function buildPalmOverlayElements(
  spec: PalmDiagramRenderSpec,
  width = MASTER_PALM_ASPECT_WIDTH,
  height = MASTER_PALM_ASPECT_HEIGHT,
  handSideOverride?: 'right' | 'left'
): ResolvedPalmOverlay {
  const handSide: 'right' | 'left' = handSideOverride || (spec.handSide === 'left' ? 'left' : 'right');
  const zoomMode: PalmZoomMode = spec.zoomMode || 'full';
  const surface = resolvePalmSurfaceForFeature(spec.palmFeatureKey);
  const crop = computePalmFocusCrop({
    featureKey: spec.palmFeatureKey,
    targetMountKey: spec.targetMountKey,
    markKey: spec.markKey,
    handSide,
    zoomMode,
  });

  const isHi = Boolean(spec.isHindi);
  const line = PALM_LINES[spec.palmFeatureKey];
  const mount = (spec.targetMountKey && PALM_MOUNTS[spec.targetMountKey]) || PALM_MOUNTS[spec.palmFeatureKey];
  const digit = PALM_DIGITS[spec.palmFeatureKey];
  const shape = PALM_SHAPE_ZONES[spec.palmFeatureKey];
  const mark = (spec.markKey && PALM_MARKS[spec.markKey]) || PALM_MARKS[spec.palmFeatureKey];

  const baseSw = Math.max(4, width * 0.0082) * (zoomMode === 'closeup' ? 0.8 : 1.0);
  const pieces: string[] = [];

  // Optional subtle ghost reference lines so viewers immediately orient themselves on the palm
  if (spec.showSecondaryGuides !== false && surface === 'open') {
    for (const guideKey of ['life_line', 'head_line', 'heart_line']) {
      if (guideKey === spec.palmFeatureKey) continue;
      const g = PALM_LINES[guideKey];
      const pts = g.points.map((p) => toPx(mirrorPoint(p, handSide), width, height));
      pieces.push(
        `<path d="${smoothPolylinePath(pts)}" fill="none" stroke="rgba(255,235,190,0.22)" stroke-width="${(baseSw * 0.48).toFixed(1)}" stroke-linecap="round" stroke-dasharray="10 8"/>`
      );
    }
  }

  let accentColor = spec.accentColorOverride || '#F5C451';
  let labelText = spec.labelOverride || '';
  let anchorNorm: NormPoint = { x: 0.5, y: 0.52 };

  // 1. Mount highlight (spotlight ring + gentle translucent aura)
  if (mount) {
    const e = mirrorEllipse(mount.ellipse, handSide);
    const cx = e.cx * width;
    const cy = e.cy * height;
    const rx = e.rx * width;
    const ry = e.ry * height;
    accentColor = spec.accentColorOverride || mount.accentColor;
    if (!labelText) labelText = isHi ? mount.shortHi : mount.shortEn;
    anchorNorm = { x: e.cx, y: e.cy };

    pieces.push(
      `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(rx * 1.18).toFixed(1)}" ry="${(ry * 1.18).toFixed(1)}" fill="${accentColor}" fill-opacity="0.16" stroke="none"/>`,
      `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${accentColor}" fill-opacity="0.24" stroke="${accentColor}" stroke-width="${(baseSw * 0.85).toFixed(1)}" stroke-dasharray="12 6"/>`,
      `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(rx * 0.96).toFixed(1)}" ry="${(ry * 0.96).toFixed(1)}" fill="none" stroke="#FFFFFF" stroke-opacity="0.62" stroke-width="${(baseSw * 0.30).toFixed(1)}"/>`
    );
  }

  // 2. Line highlight (multi-pass glowing curve + start/end nodes)
  if (line) {
    const pts = line.points.map((p) => toPx(mirrorPoint(p, handSide), width, height));
    const d = smoothPolylinePath(pts, Boolean(line.closed));
    const wScale = line.strokeWidthScale || 1.0;
    accentColor = spec.accentColorOverride || line.strokeColor;
    labelText = spec.labelOverride || (isHi ? line.shortHi : line.shortEn);
    anchorNorm = mirrorPoint(line.labelAnchor, handSide);
    const dashAttr = line.dashed ? ' stroke-dasharray="18 11"' : '';

    pieces.push(
      // Wide outer soft glow
      `<path d="${d}" fill="${line.closed ? accentColor : 'none'}" fill-opacity="${line.closed ? '0.18' : '0'}" stroke="${line.glowColor}" stroke-opacity="0.34" stroke-width="${(baseSw * 3.4 * wScale).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}/>`,
      // Dark contrast backing for ultra readability on bright ivory skin
      `<path d="${d}" fill="none" stroke="rgba(18,12,8,0.58)" stroke-width="${(baseSw * 1.95 * wScale).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}/>`,
      // Crisp colored primary stroke
      `<path d="${d}" fill="none" stroke="${accentColor}" stroke-width="${(baseSw * 1.25 * wScale).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}/>`,
      // Bright inner sheen core
      `<path d="${d}" fill="none" stroke="#FFFFFF" stroke-opacity="0.82" stroke-width="${(baseSw * 0.38 * wScale).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}/>`
    );
    // Crisp anchor dots at endpoints
    const first = pts[0];
    const last = pts[pts.length - 1];
    pieces.push(
      `<circle cx="${first.x.toFixed(1)}" cy="${first.y.toFixed(1)}" r="${(baseSw * 1.05).toFixed(1)}" fill="${accentColor}" stroke="#FFFFFF" stroke-width="${(baseSw * 0.38).toFixed(1)}"/>`,
      `<circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="${(baseSw * 0.90).toFixed(1)}" fill="#FFFFFF" stroke="${accentColor}" stroke-width="${(baseSw * 0.40).toFixed(1)}"/>`
    );
  }

  // 3. Digit / Finger / Thumb / Nail highlight
  if (digit) {
    accentColor = spec.accentColorOverride || digit.accentColor;
    labelText = spec.labelOverride || (isHi ? digit.shortHi : digit.shortEn);
    anchorNorm = mirrorPoint(digit.labelAnchor, handSide);

    if (digit.nail) {
      const nailsToDraw =
        digit.key === 'nails_all'
          ? [
              { cx: 0.218, cy: 0.412, rx: 0.024, ry: 0.028 },
              { cx: 0.373, cy: 0.178, rx: 0.031, ry: 0.028 },
              { cx: 0.504, cy: 0.138, rx: 0.031, ry: 0.028 },
              { cx: 0.618, cy: 0.184, rx: 0.030, ry: 0.027 },
              { cx: 0.742, cy: 0.294, rx: 0.024, ry: 0.025 },
            ]
          : [digit.nail];
      for (const n of nailsToDraw) {
        const me = mirrorEllipse(n, handSide);
        pieces.push(
          `<ellipse cx="${(me.cx * width).toFixed(1)}" cy="${(me.cy * height).toFixed(1)}" rx="${(me.rx * width * 1.24).toFixed(1)}" ry="${(me.ry * height * 1.20).toFixed(1)}" fill="${accentColor}" fill-opacity="0.18" stroke="${accentColor}" stroke-width="${(baseSw * 0.9).toFixed(1)}"/>`
        );
      }
    } else {
      const tip = toPx(mirrorPoint(digit.tip, handSide), width, height);
      const mid = toPx(mirrorPoint(digit.mid, handSide), width, height);
      const base = toPx(mirrorPoint(digit.base, handSide), width, height);
      pieces.push(
        `<line x1="${tip.x.toFixed(1)}" y1="${tip.y.toFixed(1)}" x2="${base.x.toFixed(1)}" y2="${base.y.toFixed(1)}" stroke="${accentColor}" stroke-opacity="0.30" stroke-width="${(baseSw * 8.0).toFixed(1)}" stroke-linecap="round"/>`,
        `<line x1="${tip.x.toFixed(1)}" y1="${tip.y.toFixed(1)}" x2="${base.x.toFixed(1)}" y2="${base.y.toFixed(1)}" stroke="${accentColor}" stroke-width="${(baseSw * 1.05).toFixed(1)}" stroke-linecap="round" stroke-dasharray="10 7"/>`,
        `<circle cx="${tip.x.toFixed(1)}" cy="${tip.y.toFixed(1)}" r="${(baseSw * 1.15).toFixed(1)}" fill="${accentColor}" stroke="#FFFFFF" stroke-width="${(baseSw * 0.35).toFixed(1)}"/>`,
        `<circle cx="${mid.x.toFixed(1)}" cy="${mid.y.toFixed(1)}" r="${(baseSw * 1.0).toFixed(1)}" fill="#FFFFFF" stroke="${accentColor}" stroke-width="${(baseSw * 0.45).toFixed(1)}"/>`,
        `<circle cx="${base.x.toFixed(1)}" cy="${base.y.toFixed(1)}" r="${(baseSw * 1.05).toFixed(1)}" fill="${accentColor}" stroke="#FFFFFF" stroke-width="${(baseSw * 0.35).toFixed(1)}"/>`
      );
      if (digit.key === 'thumb_yava') {
        pieces.push(
          `<ellipse cx="${mid.x.toFixed(1)}" cy="${mid.y.toFixed(1)}" rx="${(width * 0.044).toFixed(1)}" ry="${(height * 0.020).toFixed(1)}" fill="${accentColor}" fill-opacity="0.22" stroke="${accentColor}" stroke-width="${(baseSw * 0.95).toFixed(1)}"/>`
        );
      }
    }
  }

  // 4. Hand shape / zone highlight
  if (shape) {
    const e = mirrorEllipse(shape.zone, handSide);
    accentColor = spec.accentColorOverride || shape.accentColor;
    if (!labelText) labelText = isHi ? shape.shortHi : shape.shortEn;
    anchorNorm = { x: e.cx, y: e.cy };
    pieces.push(
      `<ellipse cx="${(e.cx * width).toFixed(1)}" cy="${(e.cy * height).toFixed(1)}" rx="${(e.rx * width).toFixed(1)}" ry="${(e.ry * height).toFixed(1)}" fill="${accentColor}" fill-opacity="0.12" stroke="${accentColor}" stroke-width="${(baseSw * 0.85).toFixed(1)}" stroke-dasharray="14 9"/>`
    );
  }

  // 5. Crisp special vector mark drawn centered on its target mount!
  if (mark) {
    const targetMount =
      (spec.targetMountKey && PALM_MOUNTS[spec.targetMountKey]) ||
      PALM_MOUNTS[mark.defaultMountKey] ||
      PALM_MOUNTS.rahu;
    const me = mirrorEllipse(targetMount.ellipse, handSide);
    const mcx = me.cx * width;
    const mcy = me.cy * height;
    const radius = (mark.recommendedSize || 0.042) * width * (zoomMode === 'closeup' ? 0.92 : 1.0);
    accentColor = spec.accentColorOverride || mark.color;
    labelText = spec.labelOverride || (isHi ? mark.shortHi : mark.shortEn);
    anchorNorm = { x: me.cx, y: me.cy };

    pieces.push(
      // Soft halo disk under symbol for razor-sharp contrast over palm skin
      `<circle cx="${mcx.toFixed(1)}" cy="${mcy.toFixed(1)}" r="${(radius * 1.48).toFixed(1)}" fill="rgba(16,10,6,0.62)" stroke="${accentColor}" stroke-opacity="0.88" stroke-width="${(baseSw * 0.55).toFixed(1)}"/>`,
      `<circle cx="${mcx.toFixed(1)}" cy="${mcy.toFixed(1)}" r="${(radius * 1.72).toFixed(1)}" fill="none" stroke="${accentColor}" stroke-opacity="0.42" stroke-width="${(baseSw * 0.35).toFixed(1)}" stroke-dasharray="8 6"/>`,
      `<g transform="translate(${mcx.toFixed(1)}, ${mcy.toFixed(1)}) scale(${radius.toFixed(1)})">${renderMarkSymbolInner(mark.symbolType, accentColor, 0.16)}</g>`
    );
  }

  // 6. Clean smart-positioned leader callout badge (kept strictly inside active crop box!)
  if (labelText && !spec.hideLabel) {
    const ax = anchorNorm.x * width;
    const ay = anchorNorm.y * height;
    const cropCenterX = (crop.x + crop.w / 2) * width;
    const cropLeft = crop.x * width;
    const cropRight = (crop.x + crop.w) * width;
    const cropTop = crop.y * height;
    const cropBottom = (crop.y + crop.h) * height;
    const fontScale = zoomMode === 'closeup' ? crop.w : 1.0;

    const placeRight = ax < cropCenterX;
    const pillW = Math.min(crop.w * width * 0.58, Math.max(width * 0.24 * fontScale, labelText.length * width * 0.0175 * fontScale + width * 0.055 * fontScale));
    const pillH = Math.max(30, height * 0.044 * fontScale);

    const hOffset = mark ? width * 0.155 * fontScale : width * 0.085 * fontScale;
    const vShift = mark ? -height * 0.095 * fontScale : -height * 0.045 * fontScale;
    let bx = placeRight ? ax + hOffset : ax - hOffset - pillW;
    let by = ay - pillH * 0.5 + vShift;
    const padX = width * 0.025 * fontScale;
    const padY = height * 0.028 * fontScale;
    if (bx < cropLeft + padX) bx = cropLeft + padX;
    if (bx + pillW > cropRight - padX) bx = cropRight - padX - pillW;
    if (by < cropTop + padY) by = cropTop + padY;
    if (by + pillH > cropBottom - padY) by = cropBottom - padY - pillH;

    const lineEndX = placeRight ? bx : bx + pillW;
    const lineEndY = by + pillH / 2;
    const fontSize = Math.max(16, Math.round(height * 0.0225 * fontScale));
    const dotAnchorX = mark ? (placeRight ? ax + (mark.recommendedSize || 0.042) * width * 1.48 * 0.72 : ax - (mark.recommendedSize || 0.042) * width * 1.48 * 0.72) : ax;
    const dotAnchorY = mark ? ay - (mark.recommendedSize || 0.042) * width * 1.48 * 0.55 : ay;

    pieces.push(
      `<line x1="${dotAnchorX.toFixed(1)}" y1="${dotAnchorY.toFixed(1)}" x2="${lineEndX.toFixed(1)}" y2="${lineEndY.toFixed(1)}" stroke="rgba(16,10,6,0.72)" stroke-width="${(baseSw * 0.92).toFixed(1)}" stroke-linecap="round"/>`,
      `<line x1="${dotAnchorX.toFixed(1)}" y1="${dotAnchorY.toFixed(1)}" x2="${lineEndX.toFixed(1)}" y2="${lineEndY.toFixed(1)}" stroke="${accentColor}" stroke-width="${(baseSw * 0.48).toFixed(1)}" stroke-linecap="round"/>`,
      `<circle cx="${dotAnchorX.toFixed(1)}" cy="${dotAnchorY.toFixed(1)}" r="${(baseSw * 0.65).toFixed(1)}" fill="${accentColor}" stroke="#FFFFFF" stroke-width="${(baseSw * 0.25).toFixed(1)}"/>`,
      `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="rgba(16,11,8,0.88)" stroke="${accentColor}" stroke-width="${(baseSw * 0.42).toFixed(1)}"/>`,
      `<text x="${(bx + pillW / 2).toFixed(1)}" y="${(by + pillH / 2 + fontSize * 0.34).toFixed(1)}" text-anchor="middle" font-family="Noto Sans Devanagari, DejaVu Sans, Inter, sans-serif" font-weight="700" font-size="${fontSize}" fill="#FFF6DE">${escapeXml(labelText)}</text>`
    );
  }

  return {
    surface,
    handSide,
    crop,
    labelText,
    accentColor,
    overlayElementsSvg: pieces.join('\n'),
  };
}

/**
 * Generates a standalone SVG overlay matching the exact master hand photo dimensions.
 * Setting crop=true uses viewBox mapped directly to the closeup focus box.
 */
export function buildPalmOverlaySvg(
  spec: PalmDiagramRenderSpec,
  width = MASTER_PALM_ASPECT_WIDTH,
  height = MASTER_PALM_ASPECT_HEIGHT,
  handSideOverride?: 'right' | 'left'
): string {
  const resolved = buildPalmOverlayElements(spec, width, height, handSideOverride);
  const { crop } = resolved;
  const vx = (crop.x * width).toFixed(1);
  const vy = (crop.y * height).toFixed(1);
  const vw = (crop.w * width).toFixed(1);
  const vh = (crop.h * height).toFixed(1);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${vx} ${vy} ${vw} ${vh}">${resolved.overlayElementsSvg}</svg>`;
}

const DEFAULT_TEMPLATE_DIAGRAM_CYCLE: Array<{
  feature: string;
  mount?: string | null;
  mark?: string | null;
  zoom?: 'full' | 'closeup';
  side?: 'right' | 'left' | 'dual';
}> = [
  { feature: 'life_line', zoom: 'full', side: 'right' },
  { feature: 'jupiter', mount: 'jupiter', zoom: 'closeup', side: 'right' },
  { feature: 'trishul', mount: 'saturn', mark: 'trishul', zoom: 'closeup', side: 'right' },
  { feature: 'dominant_compare', zoom: 'full', side: 'dual' },
  { feature: 'thumb_yava', zoom: 'closeup', side: 'right' },
  { feature: 'nails_all', zoom: 'full', side: 'right' },
];

export function resolveDefaultPalmDiagramForTemplate(
  templateId: string,
  isHindi = false
): PalmDiagramRenderSpec {
  const numMatch = String(templateId || '').match(/(\d+)$/);
  const num = numMatch ? parseInt(numMatch[1], 10) : 0;
  const pick = DEFAULT_TEMPLATE_DIAGRAM_CYCLE[Math.abs(num) % DEFAULT_TEMPLATE_DIAGRAM_CYCLE.length];
  return {
    palmFeatureKey: pick.feature,
    targetMountKey: pick.mount || null,
    markKey: pick.mark || null,
    handSide: pick.side || 'right',
    zoomMode: pick.zoom || 'full',
    isHindi,
    viewMode: pick.side === 'dual' ? 'dual' : pick.zoom === 'closeup' ? 'closeup' : 'overview',
  };
}

