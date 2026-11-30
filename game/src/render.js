// Everything on screen: the dusk arena, the two fighters drawn as vector
// characters, hit sparks, the HUD (health, meter, timer, round pips) and the
// title / pause / winner overlays. The renderer only reads the world; it
// never changes it.
import { ARENA, MAX_HP, MAX_METER, VIEW } from './config.js';
import { attackIsActive, fighterHeight, STATE } from './fighters.js';
import { timerSeconds } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawBackground(ctx, tick) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1b1035');
  sky.addColorStop(0.45, '#4a1e52');
  sky.addColorStop(0.72, '#c94b2e');
  sky.addColorStop(1, '#2a1420');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Low sun and its glow.
  const sunX = 640, sunY = 430;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.85)');
  glow.addColorStop(0.4, 'rgba(255, 120, 60, 0.35)');
  glow.addColorStop(1, 'rgba(255, 120, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
  ctx.fill();

  // Mountain ridges.
  ctx.fillStyle = '#2c1740';
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(180, 380); ctx.lineTo(330, 500); ctx.lineTo(520, 360);
  ctx.lineTo(700, 505); ctx.lineTo(880, 390); ctx.lineTo(1060, 510);
  ctx.lineTo(1280, 400); ctx.lineTo(1280, 520); ctx.lineTo(0, 520);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#221031';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(240, 470); ctx.lineTo(480, 555); ctx.lineTo(760, 465);
  ctx.lineTo(1020, 555); ctx.lineTo(1280, 480); ctx.lineTo(1280, 600);
  ctx.lineTo(0, 600);
  ctx.closePath();
  ctx.fill();

  // Arena floor.
  const floor = ctx.createLinearGradient(0, ARENA.floorY, 0, VIEW.height);
  floor.addColorStop(0, '#6b4a2f');
  floor.addColorStop(1, '#3a2415');
  ctx.fillStyle = floor;
  ctx.fillRect(0, ARENA.floorY, VIEW.width, VIEW.height - ARENA.floorY);
  ctx.strokeStyle = 'rgba(255, 200, 120, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, ARENA.floorY + 18 + i * 22);
    ctx.lineTo(VIEW.width, ARENA.floorY + 18 + i * 22);
    ctx.stroke();
  }
  // Centre emblem.
  ctx.strokeStyle = 'rgba(255, 190, 90, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, ARENA.floorY + 55, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, ARENA.floorY + 55, 30, 0, Math.PI * 2);
  ctx.stroke();

  // Stone pillars and braziers at the edges.
  drawPillar(ctx, 60, tick, '#e8641f');
  drawPillar(ctx, 1220, tick, '#1f9fd6');
}

function drawPillar(ctx, x, tick, flameColor) {
  ctx.fillStyle = '#4a3a5e';
  ctx.fillRect(x - 26, 300, 52, ARENA.floorY - 300);
  ctx.fillStyle = '#5d4a78';
  ctx.fillRect(x - 34, 288, 68, 18);
  ctx.fillStyle = '#33254a';
  ctx.fillRect(x - 30, ARENA.floorY - 14, 60, 14);
  // Brazier flame, flickering.
  const flick = Math.sin(tick * 0.35 + x) * 4;
  ctx.fillStyle = '#2c1f3a';
  ctx.fillRect(x - 20, 262, 40, 26);
  const flame = ctx.createLinearGradient(0, 262, 0, 228);
  flame.addColorStop(0, flameColor);
  flame.addColorStop(1, '#ffe08a');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(x - 12, 264);
  ctx.quadraticCurveTo(x - 16, 238 + flick, x, 224 + flick);
  ctx.quadraticCurveTo(x + 16, 238 + flick, x + 12, 264);
  ctx.closePath();
  ctx.fill();
}

function drawFighter(ctx, f, tick) {
  const def = f.def;
  const flash = f.flash > 0;
  const skin = flash ? '#ffffff' : def.skin;
  const cloth = flash ? '#ffe9b0' : def.cloth;
  const dark = flash ? '#ffffff' : def.skinDark;
  const hair = flash ? '#ffffff' : def.hair;

  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === STATE.KO) {
    // Lying flat on the floor.
    ctx.translate(-f.facing * 10, -14);
    ctx.rotate(-f.facing * Math.PI * 0.48);
    ctx.scale(f.facing, 1);
  } else {
    ctx.scale(f.facing, 1);
    if (f.state === STATE.WIN) ctx.translate(0, -Math.abs(Math.sin(f.stateT * 0.12)) * 8);
    if (f.crouching || f.state === STATE.CROUCH) {
      ctx.translate(0, 34);
      ctx.scale(1, 0.62);
    }
  }

  const walkSwing = f.state === STATE.WALK ? Math.sin(f.walkPhase * 0.35) * 12 : 0;
  const inAir = !f.onGround;
  const attack = f.attackName;
  const active = attackIsActive(f);

  // Legs.
  if (f.state === STATE.KO) {
    limb(ctx, -6, -8, -34, -2, 11, dark);
    limb(ctx, 6, -8, 30, -4, 11, dark);
  } else if (attack === 'kick' || attack === 'sweep') {
    const ext = active ? 1 : 0.45;
    const kickY = attack === 'sweep' ? -14 : -52;
    limb(ctx, 0, -56, 10 + 66 * ext, kickY, 12, dark);
    limb(ctx, 0, -56, -14, -2, 11, dark);
  } else if (inAir) {
    limb(ctx, -4, -56, -18, -22, 11, dark);
    limb(ctx, 4, -56, 16, -30, 11, dark);
  } else {
    limb(ctx, -5, -56, -12 + walkSwing, 0, 11, dark);
    limb(ctx, 5, -56, 12 - walkSwing, 0, 11, dark);
  }

  // Torso.
  ctx.fillStyle = cloth;
  rr(ctx, -19, -102, 38, 50, 10);
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(-19, -62, 38, 8);
  // Chest emblem.
  ctx.fillStyle = def.accent;
  ctx.beginPath();
  ctx.arc(0, -82, 7, 0, Math.PI * 2);
  ctx.fill();

  // Back arm.
  limb(ctx, -8, -94, -26, -66, 9, skin);

  // Front arm: punch, block, special thrust, win pose.
  if (f.state === STATE.WIN) {
    limb(ctx, 8, -94, 26, -132, 9, skin);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(26, -134, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (attack === 'punch' || attack === 'special') {
    const ext = active ? 1 : 0.5;
    limb(ctx, 8, -94, 14 + 58 * ext, -88, 10, skin);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(16 + 58 * ext, -88, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.blocking || f.state === STATE.BLOCK) {
    limb(ctx, 8, -94, 34, -84, 10, skin);
    limb(ctx, -4, -94, 30, -70, 10, skin);
    // Guard shimmer.
    ctx.strokeStyle = 'rgba(155, 232, 255, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(38, -80, 22, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  } else {
    limb(ctx, 8, -94, 24, -64, 9, skin);
  }

  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(2, -116, 15, 0, Math.PI * 2);
  ctx.fill();
  // Hair / crest.
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -122, 14, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-12, -126);
  ctx.lineTo(4, -146);
  ctx.lineTo(12, -124);
  ctx.closePath();
  ctx.fill();
  // Headband tails.
  ctx.strokeStyle = def.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-12, -118);
  ctx.quadraticCurveTo(-26, -110 + Math.sin(tick * 0.2) * 3, -30, -100);
  ctx.stroke();
  // Eye.
  ctx.fillStyle = '#1b1035';
  ctx.beginPath();
  ctx.arc(9, -116, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Name tag under the fighter.
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const labelW = ctx.measureText(def.name).width + 18;
  rr(ctx, f.x - labelW / 2, f.y + 8, labelW, 20, 9);
  ctx.fill();
  ctx.fillStyle = def.accent;
  ctx.fillText(def.name, f.x, f.y + 23);
}

function drawProjectiles(ctx, world) {
  for (const p of world.projectiles) {
    const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 26);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, p.color);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    if (p.ring) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function bar(ctx, x, y, w, h, frac, color, bg, flip) {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, 5);
  ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  ctx.fillStyle = color;
  if (fw > 0) {
    if (flip) {
      rr(ctx, x + w - fw, y, fw, h, 5);
      ctx.fill();
    } else {
      rr(ctx, x, y, fw, h, 5);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 5);
  ctx.stroke();
}

function drawHUD(ctx, world) {
  const [f1, f2] = world.fighters;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Names.
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = f1.def.accent;
  ctx.fillText(`${f1.def.name}  ·  ${f1.def.title}`, 40, 42);
  ctx.textAlign = 'right';
  ctx.fillStyle = f2.def.accent;
  ctx.fillText(`${f2.def.title}  ·  ${f2.def.name}`, 1240, 42);
  ctx.textAlign = 'left';

  // Health bars.
  const hpColor = (f) => (f.hp > 50 ? '#58d654' : f.hp > 25 ? '#ffcf3d' : '#ff4b3e');
  bar(ctx, 40, 54, 480, 22, f1.hp / MAX_HP, hpColor(f1), 'rgba(0,0,0,0.6)', false);
  bar(ctx, 760, 54, 480, 22, f2.hp / MAX_HP, hpColor(f2), 'rgba(0,0,0,0.6)', true);

  // Round win pips.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = f1.wins > i ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(56 + i * 24, 92, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f2.wins > i ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1224 - i * 24, 92, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('ROUND WINS', 100, 97);
  ctx.textAlign = 'right';
  ctx.fillText('ROUND WINS', 1180, 97);
  ctx.textAlign = 'left';

  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath();
  ctx.arc(640, 66, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, 66, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(String(timerSeconds(world)), 640, 77);
  ctx.textAlign = 'left';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#ffd23e';
  ctx.textAlign = 'center';
  ctx.fillText(`ROUND ${world.round}`, 640, 116);
  ctx.textAlign = 'left';

  // Special meters.
  bar(ctx, 40, 104, 300, 12, f1.meter / MAX_METER, f1.def.accent, 'rgba(0,0,0,0.6)', false);
  bar(ctx, 940, 104, 300, 12, f2.meter / MAX_METER, f2.def.accent, 'rgba(0,0,0,0.6)', true);
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = f1.meter >= 50 ? '#ffffff' : 'rgba(255,255,255,0.6)';
  ctx.fillText(f1.meter >= 50 ? `${f1.def.specialName} READY  [H]` : 'SPECIAL', 40, 132);
  ctx.textAlign = 'right';
  ctx.fillStyle = f2.meter >= 50 ? '#ffffff' : 'rgba(255,255,255,0.6)';
  ctx.fillText(f2.meter >= 50 ? `${f2.def.specialName} READY  [/]` : 'SPECIAL', 1240, 132);
  ctx.textAlign = 'left';
}

function banner(ctx, big, small, color) {
  ctx.textAlign = 'center';
  ctx.font = `900 84px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(big, 640, 300);
  ctx.fillStyle = color;
  ctx.fillText(big, 640, 300);
  if (small) {
    ctx.font = `bold 26px ${FONT}`;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 6;
    ctx.strokeText(small, 640, 348);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(small, 640, 348);
  }
  ctx.textAlign = 'left';
}

function drawControlsHint(ctx) {
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.textAlign = 'center';
  ctx.fillText('P1: A/D move · W jump · S crouch / block · F punch · G kick · H special      P2: ←/→ move · ↑ jump · ↓ crouch / block · , punch · . kick · / special      P pause · M mute', 640, 706);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, world, tick) {
  drawBackground(ctx, tick);
  // Idle fighters flanking the controls panel, facing each other.
  const [f1, f2] = world.fighters;
  const saved1 = { ...f1 };
  const saved2 = { ...f2 };
  f1.x = 165; f1.y = ARENA.floorY; f1.facing = 1; f1.state = STATE.IDLE;
  f2.x = 1115; f2.y = ARENA.floorY; f2.facing = -1; f2.state = STATE.IDLE;
  for (const [fx, f] of [[165, f1], [1115, f2]]) {
    ctx.save();
    ctx.translate(fx, ARENA.floorY);
    ctx.scale(1.35, 1.35);
    ctx.translate(-fx, -ARENA.floorY);
    drawFighter(ctx, f, tick);
    ctx.restore();
  }
  Object.assign(f1, saved1);
  Object.assign(f2, saved2);

  ctx.textAlign = 'center';
  ctx.font = `900 96px ${FONT}`;
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText('EMBER CLASH', 640, 150);
  const titleGrad = ctx.createLinearGradient(0, 80, 0, 150);
  titleGrad.addColorStop(0, '#ffd23e');
  titleGrad.addColorStop(0.5, '#ff7a1a');
  titleGrad.addColorStop(1, '#ff4b3e');
  ctx.fillStyle = titleGrad;
  ctx.fillText('EMBER CLASH', 640, 150);
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('A two-player fighting game — best of 3 rounds, 60 seconds each', 640, 192);
  ctx.textAlign = 'left';

  // Controls panel.
  ctx.fillStyle = 'rgba(10, 8, 24, 0.72)';
  rr(ctx, 290, 420, 700, 190, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 210, 62, 0.6)';
  ctx.lineWidth = 2;
  rr(ctx, 290, 420, 700, 190, 14);
  ctx.stroke();
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = '#ffd23e';
  ctx.textAlign = 'center';
  ctx.fillText('HOW TO FIGHT', 640, 452);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PYRA — Player 1:  A / D move · W jump · S crouch & block', 640, 486);
  ctx.fillText('F punch · G kick · S+ . kick sweep · H special: EMBER WAVE', 640, 512);
  ctx.fillText('GALE — Player 2:  ← / → move · ↑ jump · ↓ crouch & block', 640, 546);
  ctx.fillText(', punch · . kick · ↓+ . sweep · / special: STORM RUSH', 640, 572);
  ctx.textAlign = 'left';

  const pulse = 0.6 + 0.4 * Math.sin(tick * 0.08);
  ctx.globalAlpha = pulse;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER OR CLICK TO FIGHT', 640, 660);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  banner(ctx, 'PAUSED', 'Press P or Enter to resume', '#ffffff');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function draw(world, screen) {
    const tick = world.tick;
    ctx.save();
    if (world.shake > 0.5) {
      ctx.translate((world.rng() - 0.5) * world.shake, (world.rng() - 0.5) * world.shake);
    }
    if (screen === SCREEN_TITLE) {
      drawTitle(ctx, world, tick);
      ctx.restore();
      return;
    }
    drawBackground(ctx, tick);
    for (const f of world.fighters) drawFighter(ctx, f, tick);
    drawProjectiles(ctx, world);
    drawParticles(ctx, world);
    drawHUD(ctx, world);

    if (world.phase === 'intro') {
      const t = world.phaseT;
      if (t < 60) banner(ctx, `ROUND ${world.round}`, '', '#ffd23e');
      else banner(ctx, 'FIGHT!', '', '#ff4b3e');
    } else if (world.phase === 'end') {
      const w = world.roundWinner;
      if (world.roundReason === 'DRAW') banner(ctx, 'DRAW', 'No round won — fight it again', '#ffffff');
      else if (w !== null) banner(ctx, world.roundReason, `${world.fighters[w].def.name} takes round ${world.round}`, world.fighters[w].def.accent);
    } else if (world.phase === 'match') {
      const w = world.winner;
      if (w !== null) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        banner(ctx, `${world.fighters[w].def.name} WINS!`, `${world.fighters[w].def.title} — ${world.fighters[w].wins} rounds to ${world.fighters[1 - w].wins}`, world.fighters[w].def.accent);
        ctx.font = `bold 24px ${FONT}`;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        const pulse = 0.6 + 0.4 * Math.sin(tick * 0.08);
        ctx.globalAlpha = pulse;
        ctx.fillText('PRESS ENTER FOR A REMATCH', 640, 400);
        ctx.globalAlpha = 1;
        ctx.textAlign = 'left';
      }
    }
    if (screen === SCREEN_PAUSED) drawPaused(ctx);
    else drawControlsHint(ctx);
    ctx.restore();
  }

  return { draw };
}
