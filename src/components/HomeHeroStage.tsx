import React, { useEffect, useState } from 'react';
import { Globe, Heart, ShieldCheck } from 'lucide-react';
import { BRAND_DISPLAY_NAME, BrandLogoMark } from './BrandLogoMark';
import {
  HERO_AUDIENCE_ROLES,
  HERO_ROLE_ROTATE_INTERVAL_MS,
  advanceRoleRollerState,
  createInitialRoleRollerState
} from '../utils/heroRoleTypewriter';

interface HomeHeroStageProps {
  heroImgError: boolean;
  setHeroImgError: (err: boolean) => void;
  setActiveHomeTab: (tab: 'QUERY' | 'RECALLS') => void;
  latestDataCutoffDate: string;
}

export const HomeHeroStage: React.FC<HomeHeroStageProps> = ({
  heroImgError,
  setHeroImgError,
  setActiveHomeTab,
  latestDataCutoffDate
}) => {
  const [rollerState, setRollerState] = useState(() =>
    createInitialRoleRollerState()
  );

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setRollerState((prev) => advanceRoleRollerState(prev));
    }, HERO_ROLE_ROTATE_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, []);

  const activeRole =
    HERO_AUDIENCE_ROLES[rollerState.activeIndex] ?? HERO_AUDIENCE_ROLES[0];
  const prevRole =
    rollerState.prevIndex !== null
      ? HERO_AUDIENCE_ROLES[rollerState.prevIndex]
      : null;

  return (
    <div className="hero-backdrop-stage relative -mx-3 sm:-mx-6 -mt-2 sm:-mt-5 px-3 sm:px-6 pt-3 sm:pt-5 pb-[72px] sm:pb-[76px] overflow-hidden">
      {/* 全景暖光母婴室背景图层（使用用户提供的无字高清原图，四周与底部渐隐过渡至下方查询卡片） */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden"
      >
        {!heroImgError ? (
          <>
            <img
              src="/assets/aistudio/_______________c9df24f1.png"
              alt="暖光母婴室中的配方奶粉罐与安抚小熊背景"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="hero-bg-image-fade w-full h-full object-cover object-[80%_28%] sm:object-[74%_38%] scale-[1.02] sm:scale-100"
            />
            {/* 左侧柔光奶白渐变蒙版：保证文字100%高对比度清晰可读，同时右侧奶粉罐与小熊完整通透呈现 */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#f5f4ef]/98 via-[#f5f4ef]/85 via-55% to-[#f5f4ef]/20 sm:from-[#f5f4ef]/92 sm:via-[#f5f4ef]/42 sm:via-46% sm:to-transparent" />
            {/* 左右两侧与页面背景的无痕融边层（彻底消除竖向切边感） */}
            <div className="hidden sm:block absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#f5f4ef] via-[#f5f4ef]/60 to-transparent" />
            <div className="hidden sm:block absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-[#f5f4ef] via-[#f5f4ef]/55 to-transparent" />
            {/* 底部与页面背景及查询卡片顶部的柔和过渡层 */}
            <div className="absolute inset-x-0 bottom-0 h-24 sm:h-28 bg-gradient-to-t from-[#f5f4ef] via-[#f5f4ef]/88 to-transparent" />
          </>
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#faf6ec] via-[#f6f1e4] to-[#efe7d6]" />
        )}
      </div>

      {/* 内部与下方查询主卡片对齐的净宽容器 */}
      <div className="relative z-10">
        {/* 1. 顶部导航栏（融入暖光舞台顶部，下方留出舒展呼吸间距） */}
        <header className="flex items-center justify-between gap-2 sm:gap-3 pb-4 sm:pb-6">
          {/* Zone 1: 单行品牌标识（集中维护名称与稳重几何护盾徽标） */}
          <a
            href="#home-query-card"
            onClick={(e) => {
              e.preventDefault();
              setActiveHomeTab('QUERY');
            }}
            className="inline-flex items-center gap-2 sm:gap-2.5 text-[16px] sm:text-[19px] font-bold tracking-tight text-[#1c3b2a] whitespace-nowrap shrink-0 no-underline"
          >
            <BrandLogoMark className="w-[31px] h-[33px] sm:w-[35px] sm:h-[37px]" />
            <span>{BRAND_DISPLAY_NAME}</span>
          </a>

          {/* Zone 2: 右侧权威监管源与更新日期说明（移除冗余的官方数据说明按钮，窄屏自适应防溢出） */}
          <div
            data-testid="hero-header-status"
            className="inline-flex items-center gap-1.5 text-[10.5px] sm:text-[12.5px] text-[#4c5249] whitespace-nowrap bg-[#fdfbf7]/88 backdrop-blur-xs px-2 sm:px-3 py-1 rounded-full border border-[#e5decb]/75 min-w-0 max-w-[60vw] sm:max-w-none"
          >
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#2e7d4f] inline-block shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">覆盖中外权威监管源 · {latestDataCutoffDate} 更新</span>
          </div>
        </header>

        {/* 2. 首屏开放式 Hero 主视觉内容区（h1 与 p 紧凑成组，下方信任背书去线化清爽排布） */}
        <section className="pt-1.5 sm:pt-3 pb-2.5 sm:pb-4">
          <div className="max-w-full sm:max-w-[58%]">
            <h1 className="spec-h1 !ml-0 !-mt-[13px] !mb-0 !leading-[1.22] sm:!leading-[1.18] pr-[118px] sm:pr-0 drop-shadow-[0_1px_1px_rgba(255,255,255,0.65)]">
              查一查，放心喝！
            </h1>

            <p
              aria-label="给宝宝、宝妈、长辈、自己喝的奶粉，查一查喝得更放心"
              className="spec-lede !mt-2 sm:!mt-2.5 !mb-0 max-w-[44ch] !text-[14px] sm:!text-[15px] pr-6 sm:pr-0 !leading-[1.85] sm:!leading-[1.85] text-[#323832] drop-shadow-[0_1px_0_rgba(255,255,255,0.55)]"
            >
              <span aria-hidden="true">
                给
                <span
                  data-testid="hero-role-animated"
                  data-role-id={activeRole.id}
                  data-step-key={rollerState.stepKey}
                  className="relative inline-block align-[-0.25em] w-[2.3em] h-[1.36em] mx-[2px] font-semibold"
                >
                  <span className="absolute inset-0 overflow-hidden">
                    {prevRole && rollerState.stepKey > 0 && (
                      <span
                        key={`exit-${rollerState.stepKey}-${prevRole.id}`}
                        className={`hero-role-roll-out absolute inset-0 flex items-center justify-center whitespace-nowrap ${prevRole.textClassName}`}
                      >
                        {prevRole.label}
                      </span>
                    )}
                    <span
                      key={`enter-${rollerState.stepKey}-${activeRole.id}`}
                      className={`${
                        rollerState.stepKey > 0 ? 'hero-role-roll-in' : ''
                      } absolute inset-0 flex items-center justify-center whitespace-nowrap ${activeRole.textClassName}`}
                    >
                      {activeRole.label}
                    </span>
                  </span>
                  <span
                    data-testid="hero-role-dots"
                    className="pointer-events-none absolute -bottom-[5px] left-1/2 -translate-x-1/2 inline-flex items-center gap-[3.5px]"
                  >
                    {HERO_AUDIENCE_ROLES.map((role, idx) => {
                      const isActive = idx === rollerState.activeIndex;
                      return (
                        <span
                          key={role.id}
                          className={`block rounded-full transition-all duration-300 ease-out ${
                            isActive
                              ? `w-[6px] h-[3.5px] ${role.dotClassName}`
                              : 'w-[3.5px] h-[3.5px] bg-[#b9b2a2]/75'
                          }`}
                        />
                      );
                    })}
                  </span>
                </span>
                <span data-testid="hero-role-suffix">
                  喝的奶粉，查一查喝得更放心
                </span>
              </span>
            </p>

            {/* 三项权威信任背书：移动端自带温润柔光底衬防小熊背景干扰，桌面端开放通透排布 */}
            <div className="!mt-[17px] grid grid-cols-3 gap-2 sm:gap-6 max-w-full sm:max-w-[460px] bg-[#f5f4ef]/84 sm:bg-transparent backdrop-blur-[2px] sm:backdrop-blur-none rounded-xl px-2.5 py-2 sm:p-0 border border-[#e5decb]/65 sm:border-0">
              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-6.5 h-6.5 sm:w-8.5 sm:h-8.5 rounded-full bg-[#234733]/10 text-[#234733] inline-flex items-center justify-center shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </span>
                <div className="min-w-0 leading-tight space-y-0.5">
                  <div className="text-[11.5px] sm:text-[13px] font-semibold text-[#1e2c23] truncate">
                    官方数据
                  </div>
                  <div className="text-[10px] sm:text-[11.5px] text-[#5c5a52] truncate">
                    权威可靠
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-6.5 h-6.5 sm:w-8.5 sm:h-8.5 rounded-full bg-[#234733]/10 text-[#234733] inline-flex items-center justify-center shrink-0"
                >
                  <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </span>
                <div className="min-w-0 leading-tight space-y-0.5">
                  <div className="text-[11.5px] sm:text-[13px] font-semibold text-[#1e2c23] truncate">
                    多国信息
                  </div>
                  <div className="text-[10px] sm:text-[11.5px] text-[#5c5a52] truncate">
                    全球覆盖
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-6.5 h-6.5 sm:w-8.5 sm:h-8.5 rounded-full bg-[#234733]/10 text-[#234733] inline-flex items-center justify-center shrink-0"
                >
                  <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </span>
                <div className="min-w-0 leading-tight space-y-0.5">
                  <div className="text-[11.5px] sm:text-[13px] font-semibold text-[#1e2c23] truncate">
                    爱心呵护
                  </div>
                  <div className="text-[10px] sm:text-[11.5px] text-[#5c5a52] truncate">
                    从每一罐开始
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
