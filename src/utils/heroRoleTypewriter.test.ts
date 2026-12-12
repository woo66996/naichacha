import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HERO_AUDIENCE_ROLES,
  HERO_ROLE_ROTATE_INTERVAL_MS,
  HeroRoleRollerState,
  advanceRoleRollerState,
  createInitialRoleRollerState
} from './heroRoleTypewriter';

describe('heroRoleTypewriter — 首页副标题纵向滚轮角色切换状态机', () => {
  it('defines 4 distinct family roles with unique text and dot color classes', () => {
    assert.deepEqual(
      HERO_AUDIENCE_ROLES.map((r) => r.label),
      ['宝宝', '宝妈', '长辈', '自己']
    );
    const uniqueTextColors = new Set(HERO_AUDIENCE_ROLES.map((r) => r.textClassName));
    const uniqueDotColors = new Set(HERO_AUDIENCE_ROLES.map((r) => r.dotClassName));
    assert.equal(uniqueTextColors.size, 4);
    assert.equal(uniqueDotColors.size, 4);
    assert.ok(HERO_ROLE_ROTATE_INTERVAL_MS >= 2000);
  });

  it('cycles seamlessly through 宝宝 → 宝妈 → 长辈 → 自己 → 宝宝 while tracking prevIndex and stepKey', () => {
    let state: HeroRoleRollerState = createInitialRoleRollerState();
    assert.equal(state.activeIndex, 0);
    assert.equal(state.prevIndex, null);
    assert.equal(state.stepKey, 0);

    const visited: string[] = [HERO_AUDIENCE_ROLES[state.activeIndex].label];
    for (let i = 1; i <= 4; i++) {
      const prevExpected: number = state.activeIndex;
      state = advanceRoleRollerState(state);
      assert.equal(state.prevIndex, prevExpected);
      assert.equal(state.stepKey, i);
      visited.push(HERO_AUDIENCE_ROLES[state.activeIndex].label);
    }

    assert.deepEqual(visited, ['宝宝', '宝妈', '长辈', '自己', '宝宝']);
  });
});
