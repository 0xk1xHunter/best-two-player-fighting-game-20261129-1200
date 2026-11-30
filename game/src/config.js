// Ember Clash — shared constants for the arena, the fighters and the rules.
// One fixed timestep (STEP) drives the whole fight so a replayed input stream
// always gives the same match.
export const STEP = 1 / 60;
export const VIEW = { width: 1280, height: 720 };
export const ARENA = { floorY: 600, left: 70, right: 1210 };
export const GRAVITY = 2100;
export const WALK_SPEED = 270;
export const JUMP_SPEED = 760;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const INTRO_TICKS = 100;
export const ROUND_END_TICKS = 150;
export const MATCH_END_TICKS = 320;

// Attack table: every move is defined by how long it takes to come out
// (startup), how long it can hit (active), how long it takes to recover,
// how far it reaches, and what it does on hit.
export const ATTACKS = {
  punch: { startup: 4, active: 4, recover: 9, range: 82, damage: 6, hitstun: 13, blockstun: 8, knockback: 150, height: 'mid' },
  kick: { startup: 9, active: 5, recover: 16, range: 112, damage: 9, hitstun: 17, blockstun: 11, knockback: 240, height: 'mid' },
  sweep: { startup: 12, active: 4, recover: 20, range: 100, damage: 8, hitstun: 20, blockstun: 10, knockback: 200, height: 'low' },
};

// The two fighters. Pyra throws a fireball; Gale lunges in a storm rush.
// Their specials cost the same meter and deal the same damage, but the
// fireball controls space from range while the rush closes it.
export const FIGHTER_DEFS = [
  {
    id: 'pyra',
    name: 'PYRA',
    title: 'the Ember Brawler',
    skin: '#e8641f',
    skinDark: '#8f2f0c',
    cloth: '#f5b81e',
    hair: '#ff7a1a',
    accent: '#ffb347',
    specialName: 'EMBER WAVE',
    specialKind: 'projectile',
    specialDamage: 14,
    specialStartup: 12,
    specialRecover: 22,
    startX: 380,
  },
  {
    id: 'gale',
    name: 'GALE',
    title: 'the Storm Duelist',
    skin: '#1f9fd6',
    skinDark: '#0c4a72',
    cloth: '#cfe9ff',
    hair: '#7fd4ff',
    accent: '#9be8ff',
    specialName: 'STORM RUSH',
    specialKind: 'dash',
    specialDamage: 16,
    specialStartup: 10,
    specialRecover: 20,
    startX: 900,
  },
];
