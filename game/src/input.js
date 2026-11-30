// Keyboard input for both players. Each player has a held-state object and an
// edge-triggered "pressed" object that the world consumes once per step, so a
// tap of punch is one punch even if the key is held across several frames.
// Player 1: A/D move, W jump, S crouch/block, F punch, G kick, H special.
// Player 2: arrows move/jump/crouch, , punch, . kick, / special; holding Down
// blocks. Enter confirms, P pauses, M mutes.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  punch: 'KeyF', kick: 'KeyG', special: 'KeyH',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  punch: 'Comma', kick: 'Period', special: 'Slash',
};

function blankInput() {
  return { left: false, right: false, up: false, down: false, block: false, punch: false, kick: false, special: false };
}

export function createInput() {
  const held = new Set();
  const p1 = blankInput();
  const p2 = blankInput();
  let actions = 0;

  function refresh(player, keys) {
    player.left = held.has(keys.left);
    player.right = held.has(keys.right);
    player.up = held.has(keys.up);
    player.down = held.has(keys.down);
    // Holding Down is block; crouching is the same key, the world decides.
    player.block = held.has(keys.down);
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    held.add(event.code);
    refresh(p1, P1_KEYS);
    refresh(p2, P2_KEYS);
    if (event.code === P1_KEYS.punch) p1.punch = true;
    if (event.code === P1_KEYS.kick) p1.kick = true;
    if (event.code === P1_KEYS.special) p1.special = true;
    if (event.code === P2_KEYS.punch) p2.punch = true;
    if (event.code === P2_KEYS.kick) p2.kick = true;
    if (event.code === P2_KEYS.special) p2.special = true;
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
  }

  function onKeyUp(event) {
    held.delete(event.code);
    refresh(p1, P1_KEYS);
    refresh(p2, P2_KEYS);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    p1,
    p2,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    // Clear the edge-triggered attack flags after the world has consumed them.
    consumeEdges() {
      p1.punch = p1.kick = p1.special = false;
      p2.punch = p2.kick = p2.special = false;
    },
  };
}
