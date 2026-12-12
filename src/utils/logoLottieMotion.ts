/**
 * 类 Lottie (After Effects Graph Editor) 60fps 连续物理曲线引擎
 * 通过解析重力加速度 + 欠阻尼简谐弹簧 + 贝塞尔 Trim Path 驱动 SVG 节点，
 * 消除传统 CSS 多段 keyframes 的速度折点与生硬停顿，保证 60/120Hz 全程丝滑。
 */
export const LOGO_MOTION_DURATION_MS = 1680;

export const LOGO_DOT_CENTER_X = 22.8;
export const LOGO_DOT_CENTER_Y = 11.2;
export const LOGO_DOT_RADIUS = 1.4;

export interface LogoMotionFrame {
  /** 牛奶水滴相对落点的垂直位移（SVG 坐标单位，负值为上方） */
  dropTranslateY: number;
  /** 牛奶水滴水平缩放（围绕底部锚点 (16, 24.4)） */
  dropScaleX: number;
  /** 牛奶水滴垂直缩放（围绕底部锚点 (16, 24.4)） */
  dropScaleY: number;
  /** 牛奶水滴透明度 */
  dropOpacity: number;
  /** 勾号 Trim Path 绘制进度 0 → 1 */
  checkProgress: number;
  /** 勾号透明度 */
  checkOpacity: number;
  /** 右上方点睛元素缩放（先放大成四角星 ~3.05×，再柔顺收缩回 1.0 圆点） */
  dotScale: number;
  /** 右上方点睛元素形态插值：0 = 锋锐饱满四角星 ✦，1 = 几何正圆 ● */
  dotMorph: number;
  /** 右上方点睛元素旋转角度（度） */
  dotRotationDeg: number;
  /** 右上方点睛元素透明度 */
  dotOpacity: number;
  /** 右上方点睛元素色值（星芒绽放时微提亮为香槟金，收束成圆点后回归暖金 #e6b85c） */
  dotFill: string;
  /** 收束定格微晕缩放 */
  haloScale: number;
  /** 收束定格微晕透明度 */
  haloOpacity: number;
  /** 是否已完成全部入场动效 */
  done: boolean;
}

function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

/**
 * 标准三次贝塞尔 Y 采样（近似 Lottie/AE Graph Editor 曲线）
 */
function cubicBezierY(t: number, p1y: number, p2y: number): number {
  const u = 1 - t;
  return 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t;
}

function lerpGoldColor(morph: number): string {
  const m = clamp01(morph);
  // 星芒香槟金 #f7d883 (247, 216, 131) → 定格暖金 #e6b85c (230, 184, 92)
  const r = Math.round(247 + (230 - 247) * m);
  const g = Math.round(216 + (184 - 216) * m);
  const b = Math.round(131 + (92 - 131) * m);
  return `rgb(${r},${g},${b})`;
}

/**
 * 生成从「四角星 ✦ (morph=0)」连续平滑形变到「正圆 ● (morph=1)」的 SVG Path
 * 采用 4 段对称三次贝塞尔曲线，顶点拓扑恒定，实现真正零闪烁的 Lottie 路径形变。
 */
export function buildStarToDotPath(
  cx: number,
  cy: number,
  r: number,
  morph: number
): string {
  const m = clamp01(morph);
  const CIRCLE_KAPPA = 0.55228475;
  // 0.14 在 31~35px 小图标尺寸下兼顾星芒锐度与抗锯齿清晰度，避免尖端发虚
  const STAR_WAIST = 0.14;

  // a: 切线方向控制柄偏移（星形尖角为 0，正圆为 kappa * r）
  const a = CIRCLE_KAPPA * m * r;
  // b: 径向控制柄距离（星形内收至 0.14r 形成凹弧星芒，正圆外扩至 1.0r）
  const b = (STAR_WAIST + (1 - STAR_WAIST) * m) * r;

  const fmt = (n: number) => n.toFixed(3);

  const topX = fmt(cx);
  const topY = fmt(cy - r);
  const rightX = fmt(cx + r);
  const rightY = fmt(cy);
  const bottomX = fmt(cx);
  const bottomY = fmt(cy + r);
  const leftX = fmt(cx - r);
  const leftY = fmt(cy);

  return [
    `M${topX} ${topY}`,
    `C${fmt(cx + a)} ${fmt(cy - b)} ${fmt(cx + b)} ${fmt(cy - a)} ${rightX} ${rightY}`,
    `C${fmt(cx + b)} ${fmt(cy + a)} ${fmt(cx + a)} ${fmt(cy + b)} ${bottomX} ${bottomY}`,
    `C${fmt(cx - a)} ${fmt(cy + b)} ${fmt(cx - b)} ${fmt(cy + a)} ${leftX} ${leftY}`,
    `C${fmt(cx - b)} ${fmt(cy - a)} ${fmt(cx - a)} ${fmt(cy - b)} ${topX} ${topY}`,
    'Z'
  ].join('');
}

/**
 * 根据时间 t (ms) 精确计算每一帧的 SVG 物理变换参数
 * 时间轴（总长 1680ms，各段自然交叠 Follow-Through，零速度折点）：
 *  - 0–130ms：仅盾牌静驻，确立稳重边界
 *  - 130–430ms：水滴受重力自然加速下落（顺速度柔和拉伸）
 *  - 430–920ms：触底进入连续欠阻尼液滴弹簧（微压扁 → 轻回弹 → 渐近静止，C∞ 无折点）
 *  - 550–960ms：趁液滴回弹势能，勾号以 Lottie Trim Path 丝滑一笔描出
 *  - 800–1150ms：顺勾号右上笔锋，右上方先绽放为一颗清晰放大的香槟金四角星 ✦（缩放至 3.05×）并轻旋微驻
 *  - 1150–1660ms：四角星优雅收缩并经由贝塞尔路径形变（morph 0 → 1）丝滑化为当前的暖金圆点 ●（带微晕定格）
 */
export function evaluateLogoMotionFrame(elapsedMs: number): LogoMotionFrame {
  if (elapsedMs >= LOGO_MOTION_DURATION_MS) {
    return {
      dropTranslateY: 0,
      dropScaleX: 1,
      dropScaleY: 1,
      dropOpacity: 1,
      checkProgress: 1,
      checkOpacity: 1,
      dotScale: 1,
      dotMorph: 1,
      dotRotationDeg: 0,
      dotOpacity: 1,
      dotFill: '#e6b85c',
      haloScale: 2.35,
      haloOpacity: 0,
      done: true
    };
  }

  const t = Math.max(0, elapsedMs);

  // 1. 牛奶水滴：重力下落 (130ms → 430ms) + 欠阻尼弹簧液滴回弹 (430ms → 920ms)
  const DROP_START = 130;
  const DROP_IMPACT = 430;
  const DROP_SETTLE_END = 920;

  let dropTranslateY = -17.5;
  let dropScaleX = 0.88;
  let dropScaleY = 1.14;
  let dropOpacity = 0;

  if (t >= DROP_START && t < DROP_IMPACT) {
    const p = clamp01((t - DROP_START) / (DROP_IMPACT - DROP_START));
    // 纯重力加速下落（easeInQuad 混合轻微缓入），速度连续增大
    const fallCurve = p * p * (0.72 + 0.28 * p);
    dropTranslateY = -17.5 * (1 - fallCurve);

    // 速度越快，液滴沿下落方向越微拉长；临近触底前平滑收拢
    const stretch = Math.sin(p * Math.PI * 0.85);
    dropScaleX = 1 - 0.11 * stretch;
    dropScaleY = 1 + 0.15 * stretch;
    dropOpacity = clamp01(p / 0.26);
  } else if (t >= DROP_IMPACT) {
    const u = clamp01((t - DROP_IMPACT) / (DROP_SETTLE_END - DROP_IMPACT));
    // 欠阻尼简谐振荡：sin(ωu) * exp(-ζu) 在 u=0 处为 0，无缝衔接触底瞬间
    const envelope = Math.exp(-5.4 * u);
    const wave = Math.sin(u * Math.PI * 2.55);
    const squash = wave * envelope;
    // 在末尾 12% 施加平滑归零包络，保证最终精确静止在 1.0
    const tailFade = u > 0.88 ? 1 - (u - 0.88) / 0.12 : 1;
    const damped = squash * tailFade;

    dropTranslateY = 0.65 * Math.max(0, damped);
    dropScaleX = 1 + 0.115 * damped;
    dropScaleY = 1 - 0.105 * damped;
    dropOpacity = 1;
  }

  // 2. 勾号 Trim Path（550ms → 960ms，Lottie 经典 Easy Ease 丝滑手写笔触）
  const CHECK_START = 550;
  const CHECK_END = 960;
  let checkProgress = 0;
  let checkOpacity = 0;

  if (t > CHECK_START) {
    const p = clamp01((t - CHECK_START) / (CHECK_END - CHECK_START));
    // 单层 Lottie Easy-Ease (轻起笔 → 中段流畅加速 → 收笔柔缓减速)
    checkProgress = cubicBezierY(p, 0.22, 0.98);
    checkOpacity = clamp01(p / 0.12);
  }

  // 3. 右上方点睛：先绽放为放大的四角星 ✦ (800ms → 1065ms) + 短暂星芒微驻 (1065ms → 1150ms)，
  //    再柔顺形变为圆点 ● (1150ms → 1660ms)
  const STAR_START = 800;
  const STAR_PEAK = 1065;
  const STAR_HOLD_END = 1150;
  const DOT_SETTLE_END = 1660;
  const MORPH_START = 1150;
  const MORPH_END = 1525;
  const STAR_PEAK_SCALE = 3.05;

  let dotScale = 0;
  let dotMorph = 0;
  let dotRotationDeg = -22;
  let dotOpacity = 0;

  if (t > STAR_START) {
    dotOpacity = clamp01((t - STAR_START) / 50);

    if (t <= STAR_PEAK) {
      // 子阶段 A：四角星轻盈绽放至放大峰值（峰值斜率为 0，C1 连续衔接）
      const p = clamp01((t - STAR_START) / (STAR_PEAK - STAR_START));
      const bloomEase = cubicBezierY(p, 0.48, 1.0);
      dotScale = STAR_PEAK_SCALE * bloomEase;
      dotMorph = 0;
      dotRotationDeg = -22 * (1 - cubicBezierY(p, 0.34, 1.0));
    } else if (t <= STAR_HOLD_END) {
      // 子阶段 A2：85ms 舒缓微驻，让放大四角星清晰印入视野（零突变呼吸感）
      const h = clamp01((t - STAR_PEAK) / (STAR_HOLD_END - STAR_PEAK));
      dotScale = STAR_PEAK_SCALE * (1 + 0.02 * Math.sin(h * Math.PI));
      dotMorph = 0;
      dotRotationDeg = 0;
    } else {
      // 子阶段 B：二阶欠阻尼谐振从放大峰值（3.05×，初速为 0）平滑回落并轻弹定格于 1.0×
      const q = clamp01((t - STAR_HOLD_END) / (DOT_SETTLE_END - STAR_HOLD_END));
      const damping = 5.7;
      const omega = 4.6;
      const springResidual =
        Math.exp(-damping * q) *
        (Math.cos(omega * q) + (damping / omega) * Math.sin(omega * q));
      const tailFade = q > 0.88 ? 1 - (q - 0.88) / 0.12 : 1;
      dotScale = Math.max(0.86, 1 + (STAR_PEAK_SCALE - 1) * springResidual * tailFade);

      // 连续贝塞尔路径形变：四角星 ✦ (0) → 正圆 ● (1)
      const mProgress = clamp01((t - MORPH_START) / (MORPH_END - MORPH_START));
      dotMorph = cubicBezierY(mProgress, 0.24, 0.96);

      // 随形变柔和轻旋 20°，令星芒内收更具灵动余韵
      dotRotationDeg = 20 * cubicBezierY(mProgress, 0.35, 0.95);
    }
  }

  // 4. 在四角星收束落定成圆点瞬间散开的克制微光晕（1340ms → 1670ms，不遮挡四角星清晰轮廓）
  const HALO_START = 1340;
  const HALO_END = 1670;
  let haloScale = 1.0;
  let haloOpacity = 0;

  if (t > HALO_START && t < HALO_END) {
    const u = clamp01((t - HALO_START) / (HALO_END - HALO_START));
    const scaleEase = 1 - Math.pow(1 - u, 2.5);
    haloScale = 1.0 + 1.35 * scaleEase;
    const fadeIn = clamp01(u / 0.22);
    const fadeOut = Math.pow(1 - u, 1.8);
    haloOpacity = 0.38 * fadeIn * fadeOut;
  }

  return {
    dropTranslateY,
    dropScaleX,
    dropScaleY,
    dropOpacity,
    checkProgress,
    checkOpacity,
    dotScale,
    dotMorph,
    dotRotationDeg,
    dotOpacity,
    dotFill: lerpGoldColor(dotMorph),
    haloScale,
    haloOpacity,
    done: false
  };
}
