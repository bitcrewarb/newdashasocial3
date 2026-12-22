export const DEFAULT_VIDEO_FPS = 24;

export interface ActiveInterval {
  start: number;
  end: number;
}

export interface VideoFilterPlanSlide {
  path: string;
  duration: number;
  slideVariant?: string | null;
}

export interface VideoFilterPlanInput {
  width: number;
  height: number;
  fps: number;
  isBroadcastReel: boolean;
  animateBackdrop: boolean;
  kenBurnsStep: number;
  kenBurnsZoomMax: number;
  backdropPath: string;
  slides: VideoFilterPlanSlide[];
  decorPath?: string | null;
  decorRotationDegPerSec?: number;
  decorCenterOffsetX?: number | null;
  decorCenterOffsetY?: number;
  presenterLayerPath?: string | null;
  particlePath?: string | null;
  particleSpeedPxPerSec?: number;
  particleSwayPx?: number;
  particleOpacity?: number;
  particlesOverForeground?: boolean;
  framePath?: string | null;
  glintPath?: string | null;
  lightSweepSpeedPxPerSec?: number;
  logoPath?: string | null;
  watermarkOverlayX?: string;
  watermarkOverlayY?: string;
  watermarkOpacity?: number;
  diyaLayerPath?: string | null;
  diyaGlowPath?: string | null;
  diyaGlowX?: number;
  diyaGlowY?: number;
  ctaPulsePath?: string | null;
  ctaPulseX?: number;
  ctaPulseY?: number;
  assPath?: string | null;
  voicePath?: string | null;
  bgmPath?: string | null;
  srtPath?: string | null;
  transitionDurationSec?: number;
}

export interface VideoFilterPlanResult {
  inputArgs: string[];
  filterParts: string[];
  videoMapLabel: string;
  audioMapLabel: string | null;
  srtInputIdx: number | null;
  exactTotalDur: number;
  totalFrames: number;
  slideFrameCounts: number[];
}

export function shouldShowDiyaOnSlide(slideVariant?: string | null): boolean {
  const variant = slideVariant || 'single';
  return variant !== 'hook_3rashi' && variant !== 'closing_3rashi';
}

export function computeParticleOverlayOpacity(
  presetOpacity: number,
  particlesOverForeground: boolean
): number {
  const clamped = Math.max(0.05, Math.min(1, presetOpacity));
  if (!particlesOverForeground) {
    return Number(clamped.toFixed(2));
  }
  // Choice B floats particles across cards, so soften slightly to preserve Devanagari legibility.
  return Number(Math.min(0.55, Math.max(0.18, clamped * 0.62)).toFixed(2));
}

export function buildStaticLoopFilter(frameCount: number, fps: number): string {
  const safeFrames = Math.max(1, Math.round(frameCount));
  const safeFps = Math.max(1, Math.round(fps));
  return `loop=loop=${safeFrames - 1}:size=1:start=0,setpts=N/(${safeFps}*TB)`;
}

export function buildDiyaActiveIntervals(
  slides: Array<{ slideVariant?: string | null }>,
  slideFrameCounts: number[],
  fps: number
): ActiveInterval[] {
  const intervals: ActiveInterval[] = [];
  let cursor = 0;
  for (let i = 0; i < slides.length; i++) {
    const dur = (slideFrameCounts[i] || 0) / fps;
    if (dur > 0 && shouldShowDiyaOnSlide(slides[i]?.slideVariant)) {
      const prev = intervals[intervals.length - 1];
      if (prev && Math.abs(prev.end - cursor) < 0.005) {
        prev.end = cursor + dur;
      } else {
        intervals.push({ start: cursor, end: cursor + dur });
      }
    }
    cursor += dur;
  }
  return intervals;
}

export function buildFfmpegEnableExpr(intervals: ActiveInterval[]): string {
  if (intervals.length === 0) return '';
  return intervals.map((iv) => `between(t,${iv.start.toFixed(3)},${iv.end.toFixed(3)})`).join('+');
}

/**
 * Builds single-decode FFmpeg input arguments and filter_complex graph.
 * Static PNG layers are decoded once (`-i file.png`) and converted (`scale`, `format=rgba`,
 * static `colorchannelmixer`) BEFORE looping in memory, avoiding repeated `-loop 1` PNG decoding.
 */
export function buildVideoFilterPlan(input: VideoFilterPlanInput): VideoFilterPlanResult {
  const {
    width,
    height,
    fps,
    isBroadcastReel,
    animateBackdrop,
    kenBurnsStep,
    kenBurnsZoomMax,
    backdropPath,
    slides,
    decorPath,
    decorRotationDegPerSec = 0,
    decorCenterOffsetX = null,
    decorCenterOffsetY = 0,
    presenterLayerPath,
    particlePath,
    particleSpeedPxPerSec = 40,
    particleSwayPx = 12,
    particleOpacity = 0.72,
    particlesOverForeground = false,
    framePath,
    glintPath,
    lightSweepSpeedPxPerSec = 260,
    logoPath,
    watermarkOverlayX = 'W-w-28',
    watermarkOverlayY = '28',
    watermarkOpacity = 0.85,
    diyaLayerPath,
    diyaGlowPath,
    diyaGlowX = 0,
    diyaGlowY = 0,
    ctaPulsePath,
    ctaPulseX = 0,
    ctaPulseY = 0,
    assPath,
    voicePath,
    bgmPath,
    srtPath,
    transitionDurationSec = 0.35,
  } = input;

  const slideFrameCounts = slides.map((sf) => Math.max(1, Math.round(sf.duration * fps)));
  const totalFrames = Math.max(fps, slideFrameCounts.reduce((sum, f) => sum + f, 0));
  const exactTotalDur = Number((totalFrames / fps).toFixed(3));
  const fullLoop = buildStaticLoopFilter(totalFrames, fps);

  const inputArgs: string[] = ['-y', '-framerate', String(fps), '-i', backdropPath];

  const fgStartIdx = 1;
  for (let i = 0; i < slides.length; i++) {
    inputArgs.push('-framerate', String(fps), '-i', slides[i].path);
  }

  let nextInputIdx = fgStartIdx + slides.length;

  const decorInputIdx = decorPath ? nextInputIdx++ : null;
  if (decorPath) inputArgs.push('-framerate', String(fps), '-i', decorPath);

  const presenterInputIdx = presenterLayerPath ? nextInputIdx++ : null;
  if (presenterLayerPath) inputArgs.push('-framerate', String(fps), '-i', presenterLayerPath);

  const particleInputIdx = particlePath ? nextInputIdx++ : null;
  if (particlePath) inputArgs.push('-framerate', String(fps), '-i', particlePath);

  const frameInputIdx = framePath ? nextInputIdx++ : null;
  if (framePath) inputArgs.push('-framerate', String(fps), '-i', framePath);

  const glintInputIdx = glintPath ? nextInputIdx++ : null;
  if (glintPath) inputArgs.push('-framerate', String(fps), '-i', glintPath);

  const logoInputIdx = logoPath ? nextInputIdx++ : null;
  if (logoPath) inputArgs.push('-framerate', String(fps), '-i', logoPath);

  const diyaInputIdx = diyaLayerPath ? nextInputIdx++ : null;
  if (diyaLayerPath) inputArgs.push('-framerate', String(fps), '-i', diyaLayerPath);

  const diyaGlowInputIdx = diyaGlowPath ? nextInputIdx++ : null;
  if (diyaGlowPath) inputArgs.push('-framerate', String(fps), '-i', diyaGlowPath);

  const ctaPulseInputIdx = ctaPulsePath ? nextInputIdx++ : null;
  if (ctaPulsePath) inputArgs.push('-framerate', String(fps), '-i', ctaPulsePath);

  const voiceInputIdx = voicePath ? nextInputIdx++ : null;
  if (voicePath) inputArgs.push('-i', voicePath);

  const bgmInputIdx = bgmPath ? nextInputIdx++ : null;
  if (bgmPath) inputArgs.push('-i', bgmPath);

  const srtInputIdx = srtPath ? nextInputIdx++ : null;
  if (srtPath) inputArgs.push('-i', srtPath);

  const filterParts: string[] = [];

  if (animateBackdrop) {
    filterParts.push(
      `[0:v]scale=${width}:${height}:flags=lanczos,setsar=1,zoompan=z='min(zoom+${kenBurnsStep.toFixed(5)},${kenBurnsZoomMax.toFixed(3)})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=${width}x${height}:fps=${fps},trim=end_frame=${totalFrames},setpts=PTS-STARTPTS,format=yuv420p[bg0]`
    );
  } else {
    filterParts.push(
      `[0:v]scale=${width}:${height}:flags=lanczos,setsar=1,format=yuv420p,${fullLoop}[bg0]`
    );
  }

  let currentVideoLabel = '[bg0]';

  // Rotating sacred geometry / zodiac ring behind presenter & cards
  if (decorInputIdx !== null) {
    const radPerSec = ((decorRotationDegPerSec * Math.PI) / 180).toFixed(4);
    const xExpr = decorCenterOffsetX !== null ? String(decorCenterOffsetX) : '(W-w)/2';
    filterParts.push(
      `[${decorInputIdx}:v]format=rgba,${fullLoop},rotate=a='t*${radPerSec}':ow=iw:oh=ih:c=none[rot];${currentVideoLabel}[rot]overlay=x='${xExpr}':y='${decorCenterOffsetY}':eof_action=pass[vdec]`
    );
    currentVideoLabel = '[vdec]';
  }

  // Optional unmerged presenter layer (used only when slides are not pre-composited)
  if (presenterInputIdx !== null) {
    filterParts.push(
      `[${presenterInputIdx}:v]format=rgba,${fullLoop}[pr];${currentVideoLabel}[pr]overlay=0:0:eof_action=pass[vpr]`
    );
    currentVideoLabel = '[vpr]';
  }

  const pushParticlesOverlay = () => {
    if (particleInputIdx === null) return;
    const pSpeed = Math.max(8, particleSpeedPxPerSec);
    const pOpacity = computeParticleOverlayOpacity(particleOpacity, particlesOverForeground).toFixed(2);
    // Apply format=rgba and colorchannelmixer ONCE before loop so pixel math runs 1x per video.
    filterParts.push(
      `[${particleInputIdx}:v]format=rgba,colorchannelmixer=aa=${pOpacity},${fullLoop}[pt];${currentVideoLabel}[pt]overlay=x='round(sin(t*0.75)*${particleSwayPx})':y='-mod(t*${pSpeed},${height})':eof_action=pass[vp]`
    );
    currentVideoLabel = '[vp]';
  };

  // Choice A (particles behind cards) vs Choice B (particles subtly over merged presenter+card+diya)
  if (!particlesOverForeground) {
    pushParticlesOverlay();
  }

  const fgLabels: string[] = [];
  for (let i = 0; i < slides.length; i++) {
    const idx = fgStartIdx + i;
    const slideFrames = slideFrameCounts[i];
    const dur = slideFrames / fps;
    const fades: string[] = [];
    if (!isBroadcastReel && slides.length > 1) {
      if (i > 0) fades.push(`fade=t=in:st=0:d=${transitionDurationSec.toFixed(2)}:alpha=1`);
      if (i < slides.length - 1) {
        fades.push(
          `fade=t=out:st=${Math.max(0.2, dur - transitionDurationSec).toFixed(2)}:d=${transitionDurationSec.toFixed(2)}:alpha=1`
        );
      }
    }
    const fadeChain = fades.length > 0 ? `,${fades.join(',')}` : '';
    filterParts.push(
      `[${idx}:v]format=rgba,${buildStaticLoopFilter(slideFrames, fps)}${fadeChain}[fg${i}]`
    );
    fgLabels.push(`[fg${i}]`);
  }

  if (fgLabels.length > 1) {
    filterParts.push(`${fgLabels.join('')}concat=n=${fgLabels.length}:v=1:a=0,format=rgba[fgall]`);
  } else {
    filterParts.push(`${fgLabels[0]}format=rgba[fgall]`);
  }
  filterParts.push(`${currentVideoLabel}[fgall]overlay=0:0:eof_action=pass[vfg]`);
  currentVideoLabel = '[vfg]';

  const diyaActiveIntervals = buildDiyaActiveIntervals(slides, slideFrameCounts, fps);
  const diyaEnableExpr = buildFfmpegEnableExpr(diyaActiveIntervals);

  // Optional unmerged static diya lamp (skipped when already pre-composited into slide PNGs)
  if (diyaInputIdx !== null && diyaEnableExpr) {
    filterParts.push(
      `[${diyaInputIdx}:v]format=rgba,${fullLoop}[dy];${currentVideoLabel}[dy]overlay=0:0:eof_action=pass:enable='${diyaEnableExpr}'[vdy]`
    );
    currentVideoLabel = '[vdy]';
  }

  // Choice B: float particles subtly over the merged presenter + card + diya layer
  if (particlesOverForeground) {
    pushParticlesOverlay();
  }

  // Organic flickering Diya flame halo over the wick (tiny sprite)
  if (diyaGlowInputIdx !== null && diyaEnableExpr) {
    filterParts.push(
      `[${diyaGlowInputIdx}:v]format=rgba,${fullLoop},geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*(0.52+0.28*sin(2*PI*T*2.2)+0.16*cos(2*PI*T*3.9))'[dyg];${currentVideoLabel}[dyg]overlay=${diyaGlowX}:${diyaGlowY}:eof_action=pass:enable='${diyaEnableExpr}'[vdyg]`
    );
    currentVideoLabel = '[vdyg]';
  }

  // Pulsing golden-crimson Subscribe CTA border (tiny sprite)
  if (ctaPulseInputIdx !== null && slides.length > 0) {
    filterParts.push(
      `[${ctaPulseInputIdx}:v]format=rgba,${fullLoop},geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*(0.45+0.55*pow(sin(PI*T*1.6),2))'[ctap];${currentVideoLabel}[ctap]overlay=${ctaPulseX}:${ctaPulseY}:eof_action=pass[vcta]`
    );
    currentVideoLabel = '[vcta]';
  }

  // Template Frame + Optional Rail Light Sweeps (non-broadcast templates)
  if (frameInputIdx !== null) {
    filterParts.push(
      `[${frameInputIdx}:v]format=rgba,${fullLoop}[fr];${currentVideoLabel}[fr]overlay=0:0:eof_action=pass[vf0]`
    );
    currentVideoLabel = '[vf0]';
    if (glintInputIdx !== null) {
      const gSpeed = Math.max(120, lightSweepSpeedPxPerSec);
      filterParts.push(
        `[${glintInputIdx}:v]format=rgba,${fullLoop},split[gl1][gl2];${currentVideoLabel}[gl1]overlay=x='mod(t*${gSpeed},${width})-130':y='14':eof_action=pass[vf1];[vf1][gl2]overlay=x='W-mod(t*${gSpeed},${width})-130':y='H-30':eof_action=pass[vf]`
      );
      currentVideoLabel = '[vf]';
    }
  }

  // Brand Logo Watermark Overlay (non-broadcast templates)
  if (logoInputIdx !== null) {
    filterParts.push(
      `[${logoInputIdx}:v]format=rgba,colorchannelmixer=aa=${watermarkOpacity.toFixed(2)},${fullLoop}[wm];${currentVideoLabel}[wm]overlay=${watermarkOverlayX}:${watermarkOverlayY}:eof_action=pass[vwm]`
    );
    currentVideoLabel = '[vwm]';
  }

  if (assPath) {
    const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
    filterParts.push(
      `${currentVideoLabel}ass='${escapedAss}':fontsdir='/usr/share/fonts/truetype/noto',format=yuv420p[outv]`
    );
  } else {
    filterParts.push(`${currentVideoLabel}format=yuv420p[outv]`);
  }

  let audioMapLabel: string | null = null;
  if (voiceInputIdx !== null && bgmInputIdx !== null) {
    filterParts.push(
      `[${voiceInputIdx}:a]apad=whole_dur=${exactTotalDur.toFixed(3)},atrim=0:${exactTotalDur.toFixed(3)},volume=1.15[va];[${bgmInputIdx}:a]apad=whole_dur=${exactTotalDur.toFixed(3)},atrim=0:${exactTotalDur.toFixed(3)},volume=0.14[ba];[va][ba]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[outa]`
    );
    audioMapLabel = '[outa]';
  } else if (voiceInputIdx !== null) {
    filterParts.push(
      `[${voiceInputIdx}:a]apad=whole_dur=${exactTotalDur.toFixed(3)},atrim=0:${exactTotalDur.toFixed(3)},loudnorm=I=-14:TP=-1.5:LRA=11[outa]`
    );
    audioMapLabel = '[outa]';
  } else if (bgmInputIdx !== null) {
    filterParts.push(
      `[${bgmInputIdx}:a]apad=whole_dur=${exactTotalDur.toFixed(3)},atrim=0:${exactTotalDur.toFixed(3)},loudnorm=I=-14:TP=-1.5:LRA=11[outa]`
    );
    audioMapLabel = '[outa]';
  }

  return {
    inputArgs,
    filterParts,
    videoMapLabel: '[outv]',
    audioMapLabel,
    srtInputIdx,
    exactTotalDur,
    totalFrames,
    slideFrameCounts,
  };
}
