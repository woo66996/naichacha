import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOGO_DOT_CENTER_X,
  LOGO_DOT_CENTER_Y,
  LOGO_DOT_RADIUS,
  LOGO_MOTION_DURATION_MS,
  buildStarToDotPath,
  evaluateLogoMotionFrame
} from './logoLottieMotion';

describe('logoLottieMotion — 类 Lottie 60fps 连续物理曲线与四角星形变引擎', () => {
  it('starts with shield only (drop, check, and star/dot hidden at t=0)', () => {
    const f0 = evaluateLogoMotionFrame(0);
    assert.equal(f0.dropOpacity, 0);
    assert.equal(f0.checkProgress, 0);
    assert.equal(f0.checkOpacity, 0);
    assert.equal(f0.dotScale, 0);
    assert.equal(f0.dotMorph, 0);
    assert.equal(f0.dotOpacity, 0);
    assert.equal(f0.done, false);
  });

  it('accelerates droplet downward with stretch, then squashes softly on landing', () => {
    const falling = evaluateLogoMotionFrame(290);
    assert.equal(falling.dropOpacity, 1);
    assert.ok(falling.dropTranslateY < -2);
    assert.ok(falling.dropScaleY > 1.02);
    assert.ok(falling.dropScaleX < 0.98);
    assert.equal(falling.checkProgress, 0);

    // Shortly after impact (430ms): gentle liquid squash
    const impact = evaluateLogoMotionFrame(495);
    assert.ok(impact.dropScaleX > 1.03);
    assert.ok(impact.dropScaleY < 0.97);
  });

  it('draws checkmark smoothly, then blooms into an enlarged 4-point star before morphing into the dot', () => {
    const checkMid = evaluateLogoMotionFrame(720);
    assert.ok(checkMid.checkProgress > 0.3 && checkMid.checkProgress < 0.99);
    assert.equal(checkMid.dotScale, 0);

    // Enlarged 4-point star peak & gleam hold around 1100ms (clean silhouette, no competing halo ring yet)
    const starPeak = evaluateLogoMotionFrame(1100);
    assert.equal(starPeak.dotOpacity, 1);
    assert.equal(starPeak.dotMorph, 0);
    assert.equal(starPeak.haloOpacity, 0);
    assert.ok(starPeak.dotScale > 2.9, `expected enlarged star >2.9x, got ${starPeak.dotScale}`);

    // Mid-morph transition around 1320ms (star smoothly rounding and contracting into dot)
    const morphMid = evaluateLogoMotionFrame(1320);
    assert.ok(
      morphMid.dotMorph > 0.2 && morphMid.dotMorph < 0.9,
      `expected mid morph in (0.2, 0.9), got ${morphMid.dotMorph}`
    );
    assert.ok(
      morphMid.dotScale > 1.05 && morphMid.dotScale < starPeak.dotScale,
      `expected star contracting from peak toward 1.0, got ${morphMid.dotScale}`
    );

    // Subtle settle halo right as star finishes locking into the warm gold dot
    const settleHalo = evaluateLogoMotionFrame(1440);
    assert.ok(settleHalo.haloOpacity > 0.05);
  });

  it('builds distinct 4-cubic-bezier SVG paths for star (morph=0) and exact circle (morph=1)', () => {
    const starPath = buildStarToDotPath(
      LOGO_DOT_CENTER_X,
      LOGO_DOT_CENTER_Y,
      LOGO_DOT_RADIUS,
      0
    );
    const circlePath = buildStarToDotPath(
      LOGO_DOT_CENTER_X,
      LOGO_DOT_CENTER_Y,
      LOGO_DOT_RADIUS,
      1
    );
    assert.notEqual(starPath, circlePath);
    assert.equal((starPath.match(/C/g) || []).length, 4);
    assert.equal((circlePath.match(/C/g) || []).length, 4);
    assert.ok(starPath.startsWith('M22.800 9.800'));
    assert.ok(circlePath.startsWith('M22.800 9.800'));
    assert.ok(starPath.endsWith('Z'));
    assert.ok(circlePath.endsWith('Z'));
  });

  it('settles cleanly to exact resting round dot at or beyond LOGO_MOTION_DURATION_MS', () => {
    const end = evaluateLogoMotionFrame(LOGO_MOTION_DURATION_MS);
    assert.equal(end.done, true);
    assert.equal(end.dropTranslateY, 0);
    assert.equal(end.dropScaleX, 1);
    assert.equal(end.dropScaleY, 1);
    assert.equal(end.dropOpacity, 1);
    assert.equal(end.checkProgress, 1);
    assert.equal(end.dotScale, 1);
    assert.equal(end.dotMorph, 1);
    assert.equal(end.dotRotationDeg, 0);
    assert.equal(end.dotOpacity, 1);
    assert.equal(end.dotFill, '#e6b85c');
    assert.equal(end.haloOpacity, 0);
  });
});
