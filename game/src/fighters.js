// Fighter state. A fighter is a plain object the world steps every tick: where
// it stands, how it moves, what state it is in, and the attack it is doing.
// States: idle, walk, jump, crouch, attack, special, hit, block, ko, win.
import { ARENA, ATTACKS, FIGHTER_DEFS, MAX_HP, MAX_METER, SPECIAL_COST } from './config.js';

export const STATE = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', CROUCH: 'crouch',
  ATTACK: 'attack', SPECIAL: 'special', HIT: 'hit', BLOCK: 'block',
  KO: 'ko', WIN: 'win',
};

export function createFighter(index) {
  const def = FIGHTER_DEFS[index];
  return {
    index,
    def,
    x: def.startX,
    y: ARENA.floorY,
    vx: 0,
    vy: 0,
    width: 62,
    height: 112,
    facing: index === 0 ? 1 : -1,
    onGround: true,
    hp: MAX_HP,
    meter: 0,
    wins: 0,
    state: STATE.IDLE,
    stateT: 0,
    attackName: null,
    attackT: 0,
    attackHasHit: false,
    blocking: false,
    crouching: false,
    flash: 0,
    walkPhase: 0,
  };
}

/** Height while standing; crouching shortens the hurtbox. */
export function fighterHeight(f) {
  return f.crouching || f.state === STATE.CROUCH ? 72 : 112;
}

/** Can this fighter start a new action right now? */
export function canAct(f) {
  return f.state === STATE.IDLE || f.state === STATE.WALK || f.state === STATE.CROUCH || f.state === STATE.JUMP;
}

/** Start a normal attack; returns true when it began. */
export function startAttack(f, name) {
  if (!canAct(f)) return false;
  f.state = STATE.ATTACK;
  f.stateT = 0;
  f.attackName = name;
  f.attackT = 0;
  f.attackHasHit = false;
  f.vx = 0;
  return true;
}

/** Start the fighter's special; returns true when it began. */
export function startSpecial(f) {
  if (!canAct(f) || f.meter < SPECIAL_COST) return false;
  f.meter -= SPECIAL_COST;
  f.state = STATE.SPECIAL;
  f.stateT = 0;
  f.attackName = 'special';
  f.attackT = 0;
  f.attackHasHit = false;
  f.vx = 0;
  return true;
}

/** The attack definition for the move the fighter is currently doing. */
export function currentAttack(f) {
  if (f.state === STATE.ATTACK) return ATTACKS[f.attackName];
  if (f.state === STATE.SPECIAL) {
    return {
      startup: f.def.specialStartup,
      active: 6,
      recover: f.def.specialRecover,
      range: f.def.specialKind === 'dash' ? 150 : 0,
      damage: f.def.specialDamage,
      hitstun: 22,
      blockstun: 12,
      knockback: 320,
      height: 'mid',
    };
  }
  return null;
}

/** Total frames of the current attack. */
export function attackLength(f) {
  const a = currentAttack(f);
  return a ? a.startup + a.active + a.recover : 0;
}

/** True while the current attack is in its active (can-hit) window. */
export function attackIsActive(f) {
  const a = currentAttack(f);
  return a !== null && f.attackT >= a.startup && f.attackT < a.startup + a.active;
}

/** Gain meter, capped at the max. */
export function gainMeter(f, amount) {
  f.meter = Math.min(MAX_METER, f.meter + amount);
}
