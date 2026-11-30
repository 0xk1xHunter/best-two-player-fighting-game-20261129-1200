// The deterministic screenshot scenes behind ?shot=start|play|end. Each one
// plays the real rules forward from a fresh match, driven by simple bots
// (walk into range, then trade punches, kicks and specials; the end scene's
// second bot barely fights back, so the match ends in a K.O.), so every frame
// is what a real game looks like and the same seed always gives the same one.
import { STEP } from './config.js';
import { resetMatch, stepWorld } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function blankInput() {
  return { left: false, right: false, up: false, down: false, block: false, punch: false, kick: false, special: false };
}

/** A bot that walks toward its foe and attacks in range; `aggression` 0..1. */
function botInput(world, index, aggression) {
  const me = world.fighters[index];
  const foe = world.fighters[1 - index];
  const input = blankInput();
  const dist = Math.abs(foe.x - me.x);
  const r = world.rng;
  if (me.state === 'hit' || me.state === 'block' || me.state === 'ko') return input;
  if (dist > 130) {
    if (foe.x > me.x) input.right = true;
    else input.left = true;
    if (r() < 0.01) input.up = true;
    return input;
  }
  if (r() < 0.08 * aggression) input.block = true;
  if (r() < 0.05) input.down = true;
  const roll = r();
  if (roll < 0.30 * aggression) input.punch = true;
  else if (roll < 0.48 * aggression) input.kick = true;
  else if (roll < 0.52 * aggression && me.meter >= 50) input.special = true;
  else if (roll < 0.56 * aggression && me.meter >= 50) input.special = true;
  return input;
}

/** Step the world `seconds` forward with both bots fighting. */
function spar(world, seconds, agg1, agg2) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, botInput(world, 0, agg1), botInput(world, 1, agg2));
    if (world.phase === 'match') break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title screen over the idle arena.
 * play: a mid-fight moment, both fighters trading blows.
 * end: the match decided — a K.O. and the winner screen.
 */
export function stageShot(name, world) {
  resetMatch(world);
  if (name !== 'play' && name !== 'end') {
    // Let the title background settle for a few frames.
    for (let i = 0; i < 40; i += 1) world.tick += 1;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    spar(world, 9, 1.0, 0.9);
    return { screen: SCREEN_PLAY };
  }
  // end: Pyra presses the attack while Gale barely defends, so the match
  // ends in a K.O. within the simulated time.
  spar(world, 90, 1.0, 0.15);
  if (world.phase !== 'match') {
    // A stubborn draw or a long match: keep sparring until it ends.
    spar(world, 120, 1.0, 0.0);
  }
  return { screen: SCREEN_PLAY };
}
