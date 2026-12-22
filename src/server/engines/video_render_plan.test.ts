import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_VIDEO_FPS,
  buildDiyaActiveIntervals,
  buildFfmpegEnableExpr,
  buildStaticLoopFilter,
  buildVideoFilterPlan,
  computeParticleOverlayOpacity,
  shouldShowDiyaOnSlide,
} from './video_render_plan';

test('defaults video frame rate to 24 fps', () => {
  assert.equal(DEFAULT_VIDEO_FPS, 24);
});

test('shouldShowDiyaOnSlide hides diya on hook and closing 3-rashi slides only', () => {
  assert.equal(shouldShowDiyaOnSlide('hook_3rashi'), false);
  assert.equal(shouldShowDiyaOnSlide('closing_3rashi'), false);
  assert.equal(shouldShowDiyaOnSlide('single'), true);
  assert.equal(shouldShowDiyaOnSlide('remedy_focus'), true);
  assert.equal(shouldShowDiyaOnSlide(undefined), true);
});

test('computeParticleOverlayOpacity softens particles over foreground cards without hiding them', () => {
  assert.equal(computeParticleOverlayOpacity(0.85, false), 0.85);
  assert.equal(computeParticleOverlayOpacity(0.85, true), 0.53);
  assert.equal(computeParticleOverlayOpacity(0.95, true), 0.55);
  assert.equal(computeParticleOverlayOpacity(0.25, true), 0.18);
});

test('buildStaticLoopFilter uses zero-based repeat count and exact frame rate PTS', () => {
  assert.equal(buildStaticLoopFilter(1, 24), 'loop=loop=0:size=1:start=0,setpts=N/(24*TB)');
  assert.equal(buildStaticLoopFilter(72, 24), 'loop=loop=71:size=1:start=0,setpts=N/(24*TB)');
});

test('buildDiyaActiveIntervals merges adjacent non-hook/closing slides accurately', () => {
  const intervals = buildDiyaActiveIntervals(
    [
      { slideVariant: 'hook_3rashi' },
      { slideVariant: 'single' },
      { slideVariant: 'single' },
      { slideVariant: 'closing_3rashi' },
    ],
    [48, 72, 24, 48],
    24
  );
  assert.deepEqual(intervals, [{ start: 2, end: 6 }]);
  assert.equal(buildFfmpegEnableExpr(intervals), 'between(t,2.000,6.000)');
});

test('broadcast Choice B plan avoids -loop 1, runs colorchannelmixer before loop, and places particles over fgall', () => {
  const plan = buildVideoFilterPlan({
    width: 1080,
    height: 1920,
    fps: 24,
    isBroadcastReel: true,
    animateBackdrop: false,
    kenBurnsStep: 0,
    kenBurnsZoomMax: 1,
    backdropPath: '/tmp/backdrop.png',
    slides: [
      { path: '/tmp/fg_00.png', duration: 2, slideVariant: 'hook_3rashi' },
      { path: '/tmp/fg_01.png', duration: 3, slideVariant: 'single' },
    ],
    decorPath: '/tmp/decor.png',
    decorRotationDegPerSec: 4.5,
    decorCenterOffsetX: 196,
    decorCenterOffsetY: 320,
    particlePath: '/tmp/particles.png',
    particleSpeedPxPerSec: 46,
    particleSwayPx: 14,
    particleOpacity: 0.85,
    particlesOverForeground: true,
    diyaGlowPath: '/tmp/diya_glow.png',
    diyaGlowX: 400,
    diyaGlowY: 1200,
    ctaPulsePath: '/tmp/cta_pulse.png',
    ctaPulseX: 380,
    ctaPulseY: 1600,
    voicePath: '/tmp/voice.wav',
    bgmPath: '/tmp/bgm.wav',
    srtPath: '/tmp/sub.srt',
  });

  assert.equal(plan.inputArgs.includes('-loop'), false);
  assert.ok(plan.inputArgs.includes('-framerate') && plan.inputArgs.includes('24'));
  assert.equal(plan.totalFrames, 120);
  assert.equal(plan.exactTotalDur, 5);
  assert.equal(plan.audioMapLabel, '[outa]');
  assert.ok(plan.srtInputIdx !== null);

  const joined = plan.filterParts.join(';');
  // Background scaled once before loop
  assert.ok(joined.includes('scale=1080:1920:flags=lanczos,setsar=1,format=yuv420p,loop=loop=119:size=1:start=0'));
  // Particles alpha-scaled once before loop with Choice B softened opacity
  assert.ok(joined.includes('format=rgba,colorchannelmixer=aa=0.53,loop=loop=119:size=1:start=0'));
  // Z-order: decor -> fgall -> particles -> diya_glow -> cta_pulse
  const idxDecor = joined.indexOf('[vdec]');
  const idxFg = joined.indexOf('[vfg]');
  const idxParticles = joined.indexOf('[vp]');
  const idxDiyaGlow = joined.indexOf('[vdyg]');
  const idxCta = joined.indexOf('[vcta]');
  assert.ok(idxDecor > -1 && idxDecor < idxFg);
  assert.ok(idxFg < idxParticles);
  assert.ok(idxParticles < idxDiyaGlow);
  assert.ok(idxDiyaGlow < idxCta);
  // Diya glow only enabled on slide 1 (2.000s to 5.000s)
  assert.ok(joined.includes("enable='between(t,2.000,5.000)'"));
});

test('non-broadcast plan preserves zoompan, fade transitions, particles behind fgall, frame, glint, watermark, and ASS', () => {
  const plan = buildVideoFilterPlan({
    width: 1080,
    height: 1920,
    fps: 24,
    isBroadcastReel: false,
    animateBackdrop: true,
    kenBurnsStep: 0.0006,
    kenBurnsZoomMax: 1.08,
    backdropPath: '/tmp/bg.png',
    slides: [
      { path: '/tmp/fg_00.png', duration: 2 },
      { path: '/tmp/fg_01.png', duration: 2 },
    ],
    particlePath: '/tmp/particles.png',
    particleOpacity: 0.72,
    particlesOverForeground: false,
    framePath: '/tmp/frame.png',
    glintPath: '/tmp/glint.png',
    logoPath: '/tmp/logo.png',
    assPath: '/tmp/sub.ass',
  });

  assert.equal(plan.inputArgs.includes('-loop'), false);
  const joined = plan.filterParts.join(';');
  assert.ok(joined.includes('zoompan='));
  assert.ok(joined.includes('fade=t=out:'));
  assert.ok(joined.includes('fade=t=in:'));
  assert.ok(joined.includes('colorchannelmixer=aa=0.72'));
  assert.ok(joined.indexOf('[vp]') < joined.indexOf('[vfg]'));
  assert.ok(joined.includes('[vf0]'));
  assert.ok(joined.includes('[vf1]'));
  assert.ok(joined.includes('[vwm]'));
  assert.ok(joined.includes("ass='/tmp/sub.ass'"));
});
