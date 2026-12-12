export interface HeroAudienceRole {
  id: 'baby' | 'mom' | 'elder' | 'self';
  label: string;
  textClassName: string;
  dotClassName: string;
}

/**
 * 首页副标题纵向滚轮轮播角色（面向全家庭乳品场景）
 * 配色均针对暖奶白背景 (#f5f4ef) 做了高对比度调校（WCAG AA+），纯静态 Tailwind 类便于打包扫描
 */
export const HERO_AUDIENCE_ROLES: readonly HeroAudienceRole[] = [
  {
    id: 'baby',
    label: '宝宝',
    textClassName: 'text-[#1f6b4f]',
    dotClassName: 'bg-[#1f6b4f]'
  },
  {
    id: 'mom',
    label: '宝妈',
    textClassName: 'text-[#b5485d]',
    dotClassName: 'bg-[#b5485d]'
  },
  {
    id: 'elder',
    label: '长辈',
    textClassName: 'text-[#9a5b13]',
    dotClassName: 'bg-[#9a5b13]'
  },
  {
    id: 'self',
    label: '自己',
    textClassName: 'text-[#1f5d7a]',
    dotClassName: 'bg-[#1f5d7a]'
  }
] as const;

export const HERO_ROLE_ROTATE_INTERVAL_MS = 2600;

export interface HeroRoleRollerState {
  activeIndex: number;
  prevIndex: number | null;
  stepKey: number;
}

export function createInitialRoleRollerState(): HeroRoleRollerState {
  return {
    activeIndex: 0,
    prevIndex: null,
    stepKey: 0
  };
}

/**
 * 纯函数推进纵向滚轮切换：无缝循环「宝宝 → 宝妈 → 长辈 → 自己 → 宝宝」
 */
export function advanceRoleRollerState(
  state: HeroRoleRollerState,
  totalRoles: number = HERO_AUDIENCE_ROLES.length
): HeroRoleRollerState {
  if (totalRoles <= 1) {
    return state;
  }
  const safeCurrent = ((state.activeIndex % totalRoles) + totalRoles) % totalRoles;
  const nextIndex = (safeCurrent + 1) % totalRoles;
  return {
    activeIndex: nextIndex,
    prevIndex: safeCurrent,
    stepKey: state.stepKey + 1
  };
}
