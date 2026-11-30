// The fight itself: fixed-step simulation of two fighters, projectiles,
// particles, the round timer and the best-of-3 match flow. Pure logic — it
// knows nothing about the canvas or the keyboard; inputs arrive as plain
// objects, so the same world can be driven by a player, a bot or a replay.
import {
  ARENA, GRAVITY, INTRO_TICKS, JUMP_SPEED, MATCH_END_TICKS, MAX_HP,
  ROUND_END_TICKS, ROUND_TIME, ROUNDS_TO_WIN, STEP, WALK_SPEED,
} from './config.js';
import {
  attackIsActive, attackLength, canAct, createFighter, currentAttack,
  fighterHeight, gainMeter, startAttack, startSpecial, STATE,
} from './fighters.js';
import { pick, range } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;
export const EVENT_JUMP = 32;
export const EVENT_SPECIAL = 64;
export const EVENT_BELL = 128;

const SPARK_COLORS = ['#ffd23e', '#ff9a1f', '#ffffff', '#ff5a1f'];
const BLOCK_COLORS = ['#9be8ff', '#ffffff', '#5ab8ff'];

/** Spawn a burst of sparks at (x, y). */
function burst(world, x, y, colors, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const v = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 60,
      life: range(world.rng, 12, 26),
      maxLife: 26,
      size: range(world.rng, 2, 5),
      color: pick(world.rng, colors),
      grav: 500,
    });
  }
}

/** A short-lived hit effect that never moves the simulation. */
function ring(world, x, y, color) {
  world.particles.push({ x, y, vx: 0, vy: 0, life: 14, maxLife: 14, size: 10, color, grav: 0, ring: true });
}

export function createWorld(rng) {
  const world = {
    rng,
    fighters: [createFighter(0), createFighter(1)],
    projectiles: [],
    particles: [],
    round: 1,
    phase: 'intro',
    phaseT: 0,
    timerFrames: ROUND_TIME * 60,
    hitstop: 0,
    shake: 0,
    winner: null,
    roundWinner: null,
    roundReason: '',
    tick: 0,
  };
  return world;
}

function resetPositions(world) {
  const [a, b] = world.fighters;
  a.x = 380; b.x = 900;
  for (const f of world.fighters) {
    f.y = ARENA.floorY;
    f.vx = 0; f.vy = 0;
    f.hp = MAX_HP;
    f.state = STATE.IDLE;
    f.stateT = 0;
    f.attackName = null;
    f.attackT = 0;
    f.blocking = false;
    f.crouching = false;
    f.flash = 0;
    f.onGround = true;
  }
  world.projectiles.length = 0;
  world.timerFrames = ROUND_TIME * 60;
  world.phase = 'intro';
  world.phaseT = 0;
  world.roundWinner = null;
  world.roundReason = '';
}

export function resetMatch(world) {
  world.round = 1;
  world.winner = null;
  for (const f of world.fighters) {
    f.wins = 0;
    f.meter = 0;
  }
  resetPositions(world);
}

/** Apply a hit to `foe`: damage, stun, knockback, sparks and meter. Returns an event bit. */
function applyHit(world, attacker, foe, attack, blocked) {
  if (blocked) {
    foe.hp = Math.max(1, foe.hp - 1);
    foe.state = STATE.BLOCK;
    foe.stateT = 0;
    foe.vx = attacker.facing * 90;
    gainMeter(foe, 3);
    gainMeter(attacker, 2);
    burst(world, foe.x - attacker.facing * 40, foe.y - 70, BLOCK_COLORS, 8, 260);
    return EVENT_BLOCK;
  }
  foe.hp = Math.max(0, foe.hp - attack.damage);
  foe.state = STATE.HIT;
  foe.stateT = 0;
  foe.flash = 8;
  foe.vx = attacker.facing * attack.knockback;
  foe.vy = attack.height === 'low' ? 0 : 0;
  gainMeter(attacker, 9);
  gainMeter(foe, 4);
  world.hitstop = attack.damage >= 14 ? 7 : 5;
  world.shake = Math.min(14, 5 + attack.damage);
  burst(world, foe.x - attacker.facing * 40, foe.y - 70, SPARK_COLORS, 14, 380);
  ring(world, foe.x - attacker.facing * 40, foe.y - 70, '#ffffff');
  return EVENT_HIT;
}

/** Is `foe` blocking this attack right now? */
function isBlocking(foe, attacker, attack, input) {
  if (!foe.onGround) return false;
  if (foe.state === STATE.HIT || foe.state === STATE.KO) return false;
  if (!input.block) return false;
  // A low sweep beats a standing guard; crouching guard stops it.
  if (attack.height === 'low' && !foe.crouching) return false;
  // The guard only works when facing the attacker.
  return foe.facing === -attacker.facing;
}

function stepFighter(world, f, foe, input) {
  f.stateT += 1;
  if (f.flash > 0) f.flash -= 1;

  // Face the opponent whenever free on the ground.
  if (f.onGround && (f.state === STATE.IDLE || f.state === STATE.WALK || f.state === STATE.CROUCH)) {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  f.crouching = false;
  f.blocking = false;

  switch (f.state) {
    case STATE.HIT:
    case STATE.BLOCK: {
      const stun = f.state === STATE.HIT ? (f.lastHitstun ?? 13) : (f.lastBlockstun ?? 8);
      if (f.stateT >= stun) {
        f.state = STATE.IDLE;
        f.stateT = 0;
        f.vx = 0;
      }
      break;
    }
    case STATE.ATTACK:
    case STATE.SPECIAL: {
      f.attackT += 1;
      const attack = currentAttack(f);
      if (f.state === STATE.SPECIAL && f.def.specialKind === 'dash' && attackIsActive(f)) {
        f.vx = f.facing * 640;
      }
      if (f.state === STATE.SPECIAL && f.def.specialKind === 'projectile' && f.attackT === attack.startup && !f.attackHasHit) {
        f.attackHasHit = true;
        world.projectiles.push({
          x: f.x + f.facing * 55,
          y: f.y - 78,
          vx: f.facing * 470,
          owner: f.index,
          damage: f.def.specialDamage,
          life: 200,
          color: f.def.accent,
        });
        burst(world, f.x + f.facing * 55, f.y - 78, [f.def.accent, '#ffffff'], 8, 200);
      }
      if (f.attackT >= attackLength(f)) {
        f.state = STATE.IDLE;
        f.stateT = 0;
        f.attackName = null;
        f.attackT = 0;
        f.vx = 0;
      }
      break;
    }
    case STATE.KO:
    case STATE.WIN:
      f.vx = 0;
      break;
    default: {
      // Free states: idle, walk, jump, crouch.
      if (f.onGround) {
        if (input.down) {
          f.state = STATE.CROUCH;
          f.crouching = true;
          f.vx = 0;
        } else if (input.left || input.right) {
          const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
          f.vx = dir * WALK_SPEED;
          f.state = STATE.WALK;
          f.walkPhase += 1;
        } else {
          f.vx = 0;
          f.state = STATE.IDLE;
        }
        if (input.block && !input.down) {
          // Standing guard: hold position, guard up.
          f.blocking = true;
          f.vx = 0;
        }
        if (input.up) {
          f.vy = -JUMP_SPEED;
          f.onGround = false;
          f.state = STATE.JUMP;
          f.vx = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * WALK_SPEED * 0.7;
          return EVENT_JUMP;
        }
        if (input.down && input.kick && startAttack(f, 'sweep')) return 0;
        if (input.punch && startAttack(f, 'punch')) return 0;
        if (input.kick && startAttack(f, 'kick')) return 0;
        if (input.special && startSpecial(f)) return EVENT_SPECIAL;
      } else {
        // Air control, no air attacks in this build.
        f.vx = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * WALK_SPEED * 0.7;
      }
      break;
    }
  }
  return 0;
}

function resolveAttack(world, attacker, foe, inputFoe) {
  if (!attackIsActive(attacker) || attacker.attackHasHit) return 0;
  const attack = currentAttack(attacker);
  if (!attack) return 0;
  // The strike reaches `range` in front of the attacker's body.
  const front = attacker.x + attacker.facing * (attacker.width / 2);
  const tip = front + attacker.facing * attack.range;
  const hitLeft = Math.min(front, tip);
  const hitRight = Math.max(front, tip);
  const foeLeft = foe.x - foe.width / 2;
  const foeRight = foe.x + foe.width / 2;
  const foeTop = foe.y - fighterHeight(foe);
  const foeBottom = foe.y;
  const strikeTop = attacker.y - 110;
  const strikeBottom = attacker.y - 20;
  if (hitRight < foeLeft || hitLeft > foeRight) return 0;
  if (strikeBottom < foeTop || strikeTop > foeBottom) return 0;
  attacker.attackHasHit = true;
  const blocked = isBlocking(foe, attacker, attack, inputFoe);
  foe.lastHitstun = attack.hitstun;
  foe.lastBlockstun = attack.blockstun;
  return applyHit(world, attacker, foe, attack, blocked);
}

function resolveProjectile(world, p, foe, inputFoe) {
  const foeLeft = foe.x - foe.width / 2;
  const foeRight = foe.x + foe.width / 2;
  const foeTop = foe.y - fighterHeight(foe);
  if (p.x < foeLeft - 14 || p.x > foeRight + 14 || p.y < foeTop || p.y > foe.y) return 0;
  const attacker = world.fighters[p.owner];
  const attack = { damage: p.damage, hitstun: 22, blockstun: 12, knockback: 320, height: 'mid' };
  const blocked = isBlocking(foe, attacker, attack, inputFoe);
  foe.lastHitstun = attack.hitstun;
  foe.lastBlockstun = attack.blockstun;
  burst(world, p.x, p.y, [p.color, '#ffffff'], 12, 320);
  return applyHit(world, attacker, foe, attack, blocked);
}

function stepParticles(world) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= 1;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vy += (p.grav ?? 0) * STEP;
    if (p.ring) p.size += 2.2;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  if (world.particles.length > 240) world.particles.splice(0, world.particles.length - 240);
}

function endRound(world, winnerIndex, reason) {
  const loser = world.fighters[1 - winnerIndex];
  const winner = world.fighters[winnerIndex];
  world.roundWinner = winnerIndex;
  world.roundReason = reason;
  world.phase = 'end';
  world.phaseT = 0;
  loser.state = STATE.KO;
  loser.stateT = 0;
  loser.vx = 0;
  winner.state = STATE.WIN;
  winner.stateT = 0;
  winner.vx = 0;
  winner.wins += 1;
  world.projectiles.length = 0;
  return EVENT_KO;
}

/** Advance the world one fixed step. `in1`/`in2` are the two players' inputs. Returns event bits. */
export function stepWorld(world, in1, in2) {
  world.tick += 1;
  let events = 0;

  if (world.hitstop > 0) {
    world.hitstop -= 1;
    return 0;
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 0.7);

  stepParticles(world);

  if (world.phase === 'intro') {
    world.phaseT += 1;
    if (world.phaseT >= INTRO_TICKS) {
      world.phase = 'fight';
      world.phaseT = 0;
      events |= EVENT_BELL;
    }
    return events;
  }

  if (world.phase === 'end') {
    world.phaseT += 1;
    for (const f of world.fighters) {
      f.stateT += 1;
      if (f.flash > 0) f.flash -= 1;
    }
    if (world.phaseT >= ROUND_END_TICKS) {
      if (world.roundWinner !== null && world.fighters[world.roundWinner].wins >= ROUNDS_TO_WIN) {
        world.phase = 'match';
        world.phaseT = 0;
        world.winner = world.roundWinner;
        events |= EVENT_MATCH;
      } else {
        world.round += 1;
        resetPositions(world);
        events |= EVENT_ROUND;
      }
    }
    return events;
  }

  if (world.phase === 'match') {
    world.phaseT += 1;
    for (const f of world.fighters) {
      f.stateT += 1;
      if (f.flash > 0) f.flash -= 1;
    }
    return events;
  }

  // phase === 'fight'
  const [f1, f2] = world.fighters;
  events |= stepFighter(world, f1, f2, in1);
  events |= stepFighter(world, f2, f1, in2);

  // Keep the fighters from walking through each other.
  if (f1.onGround && f2.onGround) {
    const overlap = (f1.width / 2 + f2.width / 2 + 6) - Math.abs(f1.x - f2.x);
    if (overlap > 0) {
      const push = overlap / 2;
      const dir = f1.x <= f2.x ? 1 : -1;
      f1.x = Math.max(ARENA.left, f1.x - push * dir);
      f2.x = Math.min(ARENA.right, f2.x + push * dir);
    }
  }

  for (const f of world.fighters) {
    f.vy += GRAVITY * STEP;
    f.x += f.vx * STEP;
    f.y += f.vy * STEP;
    if (f.y >= ARENA.floorY) {
      f.y = ARENA.floorY;
      f.vy = 0;
      if (!f.onGround) {
        f.onGround = true;
        if (f.state === STATE.JUMP) {
          f.state = STATE.IDLE;
          f.stateT = 0;
        }
      }
    }
    f.x = Math.max(ARENA.left, Math.min(ARENA.right, f.x));
  }

  events |= resolveAttack(world, f1, f2, in2);
  events |= resolveAttack(world, f2, f1, in1);

  for (let i = world.projectiles.length - 1; i >= 0; i -= 1) {
    const p = world.projectiles[i];
    p.x += p.vx * STEP;
    p.life -= 1;
    const foe = world.fighters[1 - p.owner];
    if (foe.state !== STATE.KO) {
      const ev = resolveProjectile(world, p, foe, p.owner === 0 ? in2 : in1);
      if (ev) {
        events |= ev;
        world.projectiles.splice(i, 1);
        continue;
      }
    }
    if (p.life <= 0 || p.x < ARENA.left - 40 || p.x > ARENA.right + 40) {
      burst(world, p.x, p.y, [p.color, '#ffffff'], 6, 160);
      world.projectiles.splice(i, 1);
    }
  }

  // Round timer.
  world.timerFrames -= 1;
  if (world.timerFrames <= 0) {
    if (f1.hp === f2.hp) {
      world.roundWinner = null;
      world.roundReason = 'DRAW';
      world.phase = 'end';
      world.phaseT = 0;
      for (const f of world.fighters) { f.state = STATE.IDLE; f.stateT = 0; }
      return events | EVENT_KO;
    }
    const winnerIndex = f1.hp > f2.hp ? 0 : 1;
    return events | endRound(world, winnerIndex, 'TIME UP');
  }

  if (f1.hp <= 0 || f2.hp <= 0) {
    const winnerIndex = f1.hp <= 0 ? 1 : 0;
    return events | endRound(world, winnerIndex, 'K.O.');
  }
  return events;
}

/** Seconds left on the round clock, rounded up. */
export function timerSeconds(world) {
  return Math.max(0, Math.ceil(world.timerFrames / 60));
}
