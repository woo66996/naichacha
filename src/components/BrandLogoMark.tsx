import React, { useEffect, useId, useRef, useState } from 'react';
import {
  LOGO_INTRO_COMMIT_MS,
  markLogoIntroPlayed,
  shouldPlayLogoIntro
} from '../utils/logoIntroSession';
import {
  LOGO_DOT_CENTER_X,
  LOGO_DOT_CENTER_Y,
  LOGO_DOT_RADIUS,
  LOGO_MOTION_DURATION_MS,
  LogoMotionFrame,
  buildStarToDotPath,
  evaluateLogoMotionFrame
} from '../utils/logoLottieMotion';

/**
 * 站点展示品牌名称集中配置（后续确定正式品牌名后仅需修改此处即可全站联动）
 */
export const BRAND_DISPLAY_NAME = '奶查查';

const RESTING_DOT_PATH = buildStarToDotPath(
  LOGO_DOT_CENTER_X,
  LOGO_DOT_CENTER_Y,
  LOGO_DOT_RADIUS,
  1
);

interface BrandLogoMarkProps {
  className?: string;
  animate?: boolean;
}

function detectPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function applyFrameToSvgNodes(
  frame: LogoMotionFrame,
  nodes: {
    drop: SVGPathElement | null;
    check: SVGPathElement | null;
    dot: SVGPathElement | null;
    halo: SVGCircleElement | null;
  }
) {
  if (nodes.drop) {
    // 围绕水滴底部重心 (16, 24.4) 进行顺滑下落与液滴欠阻尼弹簧形变
    nodes.drop.setAttribute(
      'transform',
      `translate(16 ${(24.4 + frame.dropTranslateY).toFixed(3)}) scale(${frame.dropScaleX.toFixed(4)} ${frame.dropScaleY.toFixed(4)}) translate(-16 -24.4)`
    );
    nodes.drop.setAttribute('opacity', frame.dropOpacity.toFixed(3));
  }

  if (nodes.check) {
    const dashOffset = (1 - frame.checkProgress) * 102;
    nodes.check.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));
    nodes.check.setAttribute('opacity', frame.checkOpacity.toFixed(3));
  }

  if (nodes.dot) {
    const morphedPath =
      frame.dotMorph >= 0.999
        ? RESTING_DOT_PATH
        : buildStarToDotPath(
            LOGO_DOT_CENTER_X,
            LOGO_DOT_CENTER_Y,
            LOGO_DOT_RADIUS,
            frame.dotMorph
          );
    nodes.dot.setAttribute('d', morphedPath);
    nodes.dot.setAttribute('fill', frame.dotFill);
    nodes.dot.setAttribute(
      'transform',
      `translate(${LOGO_DOT_CENTER_X} ${LOGO_DOT_CENTER_Y}) rotate(${frame.dotRotationDeg.toFixed(2)}) scale(${frame.dotScale.toFixed(4)}) translate(${-LOGO_DOT_CENTER_X} ${-LOGO_DOT_CENTER_Y})`
    );
    nodes.dot.setAttribute('opacity', frame.dotOpacity.toFixed(3));
    nodes.dot.setAttribute('data-morph', frame.dotMorph.toFixed(3));
  }

  if (nodes.halo) {
    nodes.halo.setAttribute(
      'transform',
      `translate(${LOGO_DOT_CENTER_X} ${LOGO_DOT_CENTER_Y}) scale(${frame.haloScale.toFixed(4)}) translate(${-LOGO_DOT_CENTER_X} ${-LOGO_DOT_CENTER_Y})`
    );
    nodes.halo.setAttribute('opacity', frame.haloOpacity.toFixed(3));
  }
}

/**
 * 稳重、极简、高识别度的几何品牌徽标（类 Lottie 60fps 物理曲线动效）：
 * 1. 均衡比例森林绿护盾（viewBox 32×34，宽不变、高微增 6%，比例端正不显细长）
 * 2. 页面首次加载严格播放一次四段连续物理入场：
 *    仅盾牌 → 乳白水滴在盾牌内自然重力下落并欠阻尼回弹 → 勾号 Trim Path 一笔描出 → 右上方先绽放放大暖金四角星 ✦ 再丝滑形变为温润圆点 ●
 */
export const BrandLogoMark: React.FC<BrandLogoMarkProps> = ({
  className = 'w-[31px] h-[33px] sm:w-[35px] sm:h-[37px]',
  animate = true
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `brandShieldGrad-${uid}`;
  const clipId = `brandShieldClip-${uid}`;

  const [playIntro] = useState<boolean>(() =>
    shouldPlayLogoIntro({
      animate,
      prefersReducedMotion: detectPrefersReducedMotion()
    })
  );

  const dropRef = useRef<SVGPathElement | null>(null);
  const checkRef = useRef<SVGPathElement | null>(null);
  const dotRef = useRef<SVGPathElement | null>(null);
  const haloRef = useRef<SVGCircleElement | null>(null);

  useEffect(() => {
    const nodes = {
      drop: dropRef.current,
      check: checkRef.current,
      dot: dotRef.current,
      halo: haloRef.current
    };

    if (!playIntro) {
      applyFrameToSvgNodes(evaluateLogoMotionFrame(LOGO_MOTION_DURATION_MS), nodes);
      return;
    }

    // 第 0 帧：仅显示盾牌
    applyFrameToSvgNodes(evaluateLogoMotionFrame(0), nodes);

    // 延迟 350ms 落盘会话标记，既避免 StrictMode 双挂载误吞首次动画，又确保站内返回首页不重播
    const commitTimer = window.setTimeout(() => {
      markLogoIntroPlayed();
    }, LOGO_INTRO_COMMIT_MS);

    let rafId = 0;
    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = now - startTime;
      const frame = evaluateLogoMotionFrame(elapsed);
      applyFrameToSvgNodes(frame, nodes);

      if (!frame.done) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        markLogoIntroPlayed();
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.clearTimeout(commitTimer);
      window.cancelAnimationFrame(rafId);
    };
  }, [playIntro]);

  return (
    <svg
      viewBox="0 0 32 34"
      fill="none"
      aria-hidden="true"
      data-testid="brand-logo-mark"
      data-intro-playing={playIntro ? 'true' : 'false'}
      className={`${className} shrink-0 drop-shadow-[0_1px_2px_rgba(27,57,40,0.22)]`}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="4"
          y1="2"
          x2="28"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2a553d" />
          <stop offset="100%" stopColor="#1b3928" />
        </linearGradient>

        {/* 盾牌内缘裁剪路径：确保牛奶水滴严格在盾牌内部自然滑落 */}
        <clipPath id={clipId}>
          <path d="M16 4.05L25.8 7.75V16.05C25.8 22.25 21.5 27.15 16 29.35C10.5 27.15 6.2 22.25 6.2 16.05V7.75L16 4.05Z" />
        </clipPath>
      </defs>

      {/* 阶段 1：端正稳重的森林绿护盾（宽不变 24，高 29.55，高宽比 1.23） */}
      <path
        d="M16 2.1L27.2 6.35C27.7 6.55 28 7.05 28 7.6V16.2C28 23.6 22.8 29.3 16.5 31.65C16.2 31.78 15.8 31.78 15.5 31.65C9.2 29.3 4 23.6 4 16.2V7.6C4 7.05 4.3 6.55 4.8 6.35L16 2.1Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="M16 4.05L25.8 7.75V16.05C25.8 22.25 21.5 27.15 16 29.35C10.5 27.15 6.2 22.25 6.2 16.05V7.75L16 4.05Z"
        stroke="#fdf9f0"
        strokeOpacity="0.22"
        strokeWidth="1"
      />

      {/* 阶段 2：乳白牛奶水滴（重力加速下落 + 连续欠阻尼弹簧柔弹） */}
      <g clipPath={`url(#${clipId})`}>
        <path
          ref={dropRef}
          data-testid="brand-logo-drop"
          d="M16 9.1C16 9.1 10.6 15.2 10.6 19.0C10.6 22.0 13.0 24.4 16 24.4C19.0 24.4 21.4 22.0 21.4 19.0C21.4 15.2 16 9.1 16 9.1Z"
          fill="#fdf9f0"
          opacity={playIntro ? 0 : 1}
        />
      </g>

      {/* 阶段 3：中间森绿勾号（Lottie Trim Path 丝滑描边） */}
      <path
        ref={checkRef}
        data-testid="brand-logo-check"
        pathLength={100}
        strokeDasharray="102"
        strokeDashoffset={playIntro ? 102 : 0}
        opacity={playIntro ? 0 : 1}
        d="M13.2 18.9L15.2 20.9L19.1 16.6"
        stroke="#234733"
        strokeWidth="2.15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 阶段 4：右上方暖金点睛（先绽放为放大四角星 ✦，再丝滑形变为温润圆点 ●） */}
      <circle
        ref={haloRef}
        cx={LOGO_DOT_CENTER_X}
        cy={LOGO_DOT_CENTER_Y}
        r={LOGO_DOT_RADIUS}
        stroke="#e6b85c"
        strokeWidth="0.75"
        fill="none"
        opacity={0}
      />
      <path
        ref={dotRef}
        data-testid="brand-logo-dot"
        d={RESTING_DOT_PATH}
        fill="#e6b85c"
        opacity={playIntro ? 0 : 1}
      />
    </svg>
  );
};
