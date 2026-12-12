/**
 * 品牌 Logo 入场动效会话控制器（确保整次页面加载期间严格仅播放一次）
 */
export const LOGO_INTRO_COMMIT_MS = 350;
export const LOGO_INTRO_TOTAL_MS = 1380;

let hasLogoIntroPlayedInSession = false;

export function shouldPlayLogoIntro(options?: {
  animate?: boolean;
  prefersReducedMotion?: boolean;
}): boolean {
  if (options?.animate === false) {
    return false;
  }
  if (options?.prefersReducedMotion) {
    return false;
  }
  return !hasLogoIntroPlayedInSession;
}

export function markLogoIntroPlayed(): void {
  hasLogoIntroPlayedInSession = true;
}

export function hasLogoIntroPlayed(): boolean {
  return hasLogoIntroPlayedInSession;
}

export function resetLogoIntroSession(): void {
  hasLogoIntroPlayedInSession = false;
}
