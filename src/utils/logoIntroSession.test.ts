import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOGO_INTRO_COMMIT_MS,
  LOGO_INTRO_TOTAL_MS,
  hasLogoIntroPlayed,
  markLogoIntroPlayed,
  resetLogoIntroSession,
  shouldPlayLogoIntro
} from './logoIntroSession';

describe('logoIntroSession — Logo 入场动效单次播放会话守卫', () => {
  beforeEach(() => {
    resetLogoIntroSession();
  });

  it('plays once on initial load and suppresses replays after marked played', () => {
    assert.equal(hasLogoIntroPlayed(), false);
    assert.equal(shouldPlayLogoIntro(), true);

    markLogoIntroPlayed();
    assert.equal(hasLogoIntroPlayed(), true);
    assert.equal(shouldPlayLogoIntro(), false);
    assert.equal(shouldPlayLogoIntro({ animate: true }), false);
  });

  it('respects animate=false and prefersReducedMotion=true', () => {
    assert.equal(shouldPlayLogoIntro({ animate: false }), false);
    assert.equal(shouldPlayLogoIntro({ prefersReducedMotion: true }), false);
    assert.equal(hasLogoIntroPlayed(), false);
  });

  it('keeps commit threshold well below total animation duration', () => {
    assert.ok(LOGO_INTRO_COMMIT_MS >= 200);
    assert.ok(LOGO_INTRO_TOTAL_MS > LOGO_INTRO_COMMIT_MS);
  });
});
