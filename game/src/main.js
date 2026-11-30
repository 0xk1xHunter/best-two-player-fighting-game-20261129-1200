// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between three screens:
// title, play and paused; inside play the world runs its own rounds and
// ends on a winner screen with a rematch key.
//
// ?seed=N fixes the random stream. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BELL, EVENT_BLOCK, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_MATCH, EVENT_SPECIAL, resetMatch, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    resetMatch(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.play('bell');
    announce('Round 1. Pyra versus Gale. Fight!');
  }

  function playEvents(events) {
    if (events & EVENT_HIT) audio.play('punch');
    if (events & EVENT_BLOCK) audio.play('block');
    if (events & EVENT_JUMP) audio.play('jump');
    if (events & EVENT_SPECIAL) audio.play('special');
    if (events & EVENT_BELL) audio.play('bell');
    if (events & EVENT_KO) audio.play('ko');
    if (events & EVENT_MATCH) {
      audio.play('win');
      const w = world.fighters[world.winner];
      announce(`${w.def.name} wins the match, ${w.wins} rounds to ${world.fighters[1 - world.winner].wins}. Press Enter for a rematch.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) startMatch();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY && world.phase === 'match') startMatch();
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.tick += 1;
      return;
    }
    const events = stepWorld(world, input.p1, input.p2);
    input.consumeEdges();
    playEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen);
  }

  canvas.addEventListener('click', () => {
    audio.unlock();
    if (screen === SCREEN_TITLE) startMatch();
    else if (screen === SCREEN_PLAY && world.phase === 'match') startMatch();
  });

  // Leaving the tab pauses a running fight rather than letting it play unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Pyra versus Gale. Press Enter or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
