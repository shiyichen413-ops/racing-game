// Duskline Grand Prix — game entry point.
// A pseudo-3D circuit racer: three laps of a coastal loop at sunset against
// seven rival cars. Keyboard (arrows / WASD) or mouse-hold steering, no
// network, no assets — every visual is drawn in code and every sound is
// synthesised. The ?shot=start|play|end&seed=1 modes freeze curated frames
// so the entry's screenshots are real renders of this exact code.

import { buildCircuit, segmentAt, SEG_LEN } from './track.js';
import { renderScene, VIEW_W, VIEW_H } from './render.js';
import { EngineSound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const circuit = buildCircuit();
const TOTAL_LAPS = 3;
const MAX_SPEED = SEG_LEN * 55;              // world units per second
const ACCEL = MAX_SPEED / 4.5;
const BRAKE_DECEL = -MAX_SPEED * 0.9;
const NATURAL_DECEL = -MAX_SPEED / 6;
const OFFROAD_DECEL = -MAX_SPEED * 0.75;
const OFFROAD_TOP = MAX_SPEED * 0.28;
const CENTRIFUGAL = 0.315;
const GRID_BACK = 8 * SEG_LEN;               // grid sits 8 segments before the line

const RIVAL_PAINTS = ['#2e7fc2', '#37a05a', '#e0e4ea', '#8e44ad', '#e67e22', '#16a3a3', '#c21807'];
const RIVAL_SKILL = [0.965, 0.945, 0.93, 0.915, 0.90, 0.885, 0.865];

const sound = new EngineSound();
const keys = {};
let mouseSteer = 0;
let mouseGas = false;

addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Enter' || e.code === 'Space') advance();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  advance();
  const r = canvas.getBoundingClientRect();
  mouseSteer = ((e.clientX - r.left) / r.width - 0.5) * 2;
  mouseGas = true;
});
addEventListener('pointerup', () => { mouseGas = false; mouseSteer = 0; });
addEventListener('pointermove', (e) => {
  if (!mouseGas) return;
  const r = canvas.getBoundingClientRect();
  mouseSteer = ((e.clientX - r.left) / r.width - 0.5) * 2;
});

function freshRivals() {
  return RIVAL_PAINTS.map((paint, i) => ({
    paint,
    number: String(i + 2),
    skill: RIVAL_SKILL[i],
    dist: -GRID_BACK + (Math.floor(i / 2) + 1) * SEG_LEN * 1.35 + (i % 2) * SEG_LEN * 0.55,
    offset: (i % 2 === 0 ? -0.42 : 0.42),
    speed: 0,
    braking: false,
    weave: i * 1.7,
  }));
}

const S = {
  mode: 'title',           // title | count | race | finished
  countT: 0,
  countShown: 0,
  progress: -GRID_BACK,
  playerX: 0,
  speed: 0,
  steerVis: 0,
  raceTime: 0,
  lapStart: 0,
  lapTimes: [],
  lastLap: null,
  bestLap: null,
  finalPlace: null,
  parallax: 0,
  bounce: 0,
  rivals: freshRivals(),
  flashMsg: '',
  flashT: 0,
};

function playerLap() {
  return Math.floor(S.progress / circuit.length);
}

function resetRace() {
  S.progress = -GRID_BACK;
  S.playerX = 0;
  S.speed = 0;
  S.raceTime = 0;
  S.lapStart = 0;
  S.lapTimes = [];
  S.lastLap = null;
  S.bestLap = null;
  S.finalPlace = null;
  S.rivals = freshRivals();
  S.flashMsg = '';
  S.flashT = 0;
}

function advance() {
  sound.unlock();
  if (S.mode === 'title') {
    resetRace();
    S.mode = 'count';
    S.countT = 0;
    S.countShown = 0;
  } else if (S.mode === 'finished') {
    S.mode = 'title';
  }
}

function update(dt) {
  const seg = segmentAt(((S.progress % circuit.length) + circuit.length) % circuit.length);
  const speedRatio = S.speed / MAX_SPEED;
  const inRace = S.mode === 'race';

  if (S.mode === 'count') {
    S.countT += dt;
    const shown = Math.floor(S.countT);
    if (shown !== S.countShown && shown <= 3) {
      S.countShown = shown;
      sound.countdownBeep(shown === 3);
    }
    if (S.countT >= 3.4) {
      S.mode = 'race';
      S.lapStart = 0;
      S.flashMsg = 'GO!';
      S.flashT = 0.9;
    }
  }

  // --- player controls ---
  let steer = 0;
  if (keys.ArrowLeft || keys.KeyA) steer = -1;
  if (keys.ArrowRight || keys.KeyD) steer = 1;
  if (mouseGas) steer = Math.max(-1, Math.min(1, mouseSteer * 1.6));
  const gas = keys.ArrowUp || keys.KeyW || mouseGas;
  const brake = keys.ArrowDown || keys.KeyS;

  if (inRace || S.mode === 'finished') {
    if (gas && S.mode === 'race') S.speed += ACCEL * dt;
    else if (brake) S.speed += BRAKE_DECEL * dt;
    else S.speed += NATURAL_DECEL * dt;

    const offRoad = Math.abs(S.playerX) > 1;
    if (offRoad && S.speed > OFFROAD_TOP) S.speed += OFFROAD_DECEL * dt;
    S.speed = Math.max(0, Math.min(MAX_SPEED, S.speed));

    const steerPower = dt * 2.1 * (0.35 + speedRatio * 0.65);
    S.playerX += steer * steerPower;
    S.playerX -= seg.curve * CENTRIFUGAL * speedRatio * dt * 2.0;
    S.playerX = Math.max(-2.4, Math.min(2.4, S.playerX));
    S.steerVis = steer;
    S.bounce = offRoad && S.speed > 500 ? Math.sin(performance.now() * 0.09) * 3 : 0;
    S.parallax += seg.curve * speedRatio * dt * 26;

    const before = S.progress;
    S.progress += S.speed * dt;
    if (S.mode === 'race') {
      S.raceTime += dt;
      // Crossing a lap boundary: record the lap that just ended.
      if (Math.floor(S.progress / circuit.length) > Math.floor(before / circuit.length)) {
        const lapTime = S.raceTime - S.lapStart;
        S.lapStart = S.raceTime;
        if (playerLap() >= 1) {
          S.lapTimes.push(lapTime);
          S.lastLap = lapTime;
          if (!S.bestLap || lapTime < S.bestLap) S.bestLap = lapTime;
        }
        if (playerLap() === TOTAL_LAPS) {
          S.mode = 'finished';
          S.finalPlace = place();
          sound.finishJingle();
        } else if (playerLap() === TOTAL_LAPS - 1) {
          S.flashMsg = 'FINAL LAP';
          S.flashT = 1.6;
        } else if (playerLap() >= 1) {
          S.flashMsg = 'LAP ' + (playerLap() + 1);
          S.flashT = 1.4;
        }
      }
    }
  }
  if (S.flashT > 0) S.flashT -= dt;

  // --- rivals ---
  for (const r of S.rivals) {
    const rSeg = segmentAt(((r.dist % circuit.length) + circuit.length) % circuit.length);
    let target = MAX_SPEED * r.skill;
    target -= Math.abs(rSeg.curve) * MAX_SPEED * 0.028;
    // A rival right behind the player lifts off instead of piling through.
    const gap = S.progress - r.dist;
    r.braking = gap > 0 && gap < SEG_LEN * 2.2 && Math.abs(r.offset - S.playerX) < 0.5;
    if (r.braking) target = Math.min(target, S.speed * 0.985);
    r.speed += Math.max(-MAX_SPEED * dt * 0.7, Math.min(MAX_SPEED * dt * 0.45, target - r.speed));
    if (S.mode === 'race' || S.mode === 'finished') r.dist += r.speed * dt;
    r.weave += dt * 0.35;
    const home = r.offset > 0 ? 0.42 : -0.42;
    r.offset += (home + Math.sin(r.weave) * 0.10 - r.offset) * dt * 0.8;
  }

  // --- player vs rival contact ---
  if (inRace) {
    for (const r of S.rivals) {
      const gap = r.dist - S.progress;
      if (gap > 0 && gap < SEG_LEN * 0.9 && Math.abs(r.offset - S.playerX) < 0.42) {
        S.speed = Math.min(S.speed, r.speed * 0.97);
        S.progress = r.dist - SEG_LEN * 0.9;
      }
    }
  }

  // Stage the rival cars on their segments for the renderer.
  for (const sgm of circuit.segments) sgm.cars.length = 0;
  for (const r of S.rivals) {
    const z = ((r.dist % circuit.length) + circuit.length) % circuit.length;
    segmentAt(z).cars.push({ offset: r.offset, paint: r.paint, number: r.number, braking: r.braking && S.speed < r.speed });
  }

  const sliding = Math.abs(seg.curve) > 2 && speedRatio > 0.55 && Math.abs(S.playerX) < 1.4 ? 0.7 : 0;
  sound.update(speedRatio, sliding, S.mode === 'race');
}

function place() {
  let p = 1;
  for (const r of S.rivals) if (r.dist > S.progress) p++;
  return p;
}

function playerYAt(z) {
  const seg = segmentAt(z);
  const pct = (z % SEG_LEN) / SEG_LEN;
  return seg.p1.world.y + (seg.p2.world.y - seg.p1.world.y) * pct;
}

function fmtTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t * 1000) % 1000);
  return m + ':' + String(s).padStart(2, '0') + '.' + String(ms).padStart(3, '0');
}

function panel(x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(12,10,24,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function drawHud() {
  const lap = Math.max(1, Math.min(TOTAL_LAPS, playerLap() + 1));
  ctx.textBaseline = 'alphabetic';
  panel(18, 16, 252, 108);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP ' + lap + '/' + TOTAL_LAPS, 34, 56);
  ctx.fillStyle = '#f2efe8';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('TIME ' + fmtTime(S.raceTime), 34, 86);
  ctx.fillStyle = '#bdb6cc';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('LAP TIME ' + fmtTime(S.raceTime - S.lapStart), 34, 112);

  panel(VIEW_W - 196, 16, 178, 108);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('P' + place(), VIEW_W - 107, 66);
  ctx.fillStyle = '#bdb6cc';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('OF 8 · 3 LAPS', VIEW_W - 107, 94);

  panel(18, VIEW_H - 118, 236, 100, 0.45);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bdb6cc';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('LAST ' + fmtTime(S.lastLap), 32, VIEW_H - 84);
  ctx.fillText('BEST ' + fmtTime(S.bestLap), 32, VIEW_H - 58);

  // Speed readout, big and low on the right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 74px system-ui, sans-serif';
  const kmh = Math.round((S.speed / MAX_SPEED) * 328);
  ctx.fillText(String(kmh), VIEW_W - 96, VIEW_H - 34);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW_W - 30, VIEW_H - 34);

  // Progress bar: player marker against the field over the whole race.
  const total = circuit.length * TOTAL_LAPS;
  const bx = VIEW_W / 2 - 260, bw = 520, by = VIEW_H - 30;
  ctx.fillStyle = 'rgba(12,10,24,0.5)';
  ctx.fillRect(bx, by, bw, 8);
  for (const r of S.rivals) {
    const t = Math.max(0, Math.min(1, (r.dist + GRID_BACK) / total));
    ctx.fillStyle = r.paint;
    ctx.fillRect(bx + t * bw - 3, by - 3, 6, 14);
  }
  const pt = Math.max(0, Math.min(1, (S.progress + GRID_BACK) / total));
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(bx + pt * bw - 4, by - 5, 8, 18);

  if (S.flashT > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(S.flashMsg, VIEW_W / 2, 150);
  }
  if (S.mode === 'count') {
    const n = 3 - Math.floor(S.countT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 150px system-ui, sans-serif';
    ctx.fillText(n > 0 ? String(n) : 'GO', VIEW_W / 2, VIEW_H * 0.42);
  }
}

function drawTitle() {
  ctx.fillStyle = 'rgba(16,8,30,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('D U S K L I N E', VIEW_W / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('GRAND PRIX', VIEW_W / 2, 240);
  ctx.fillStyle = '#f2efe8';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Three laps of the sunset coast. Seven rivals. One chequered flag.', VIEW_W / 2, 300);
  panel(VIEW_W / 2 - 300, 356, 600, 150, 0.6);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('↑ / W accelerate      ↓ / S brake', VIEW_W / 2, 398);
  ctx.fillText('← → / A D steer      mouse hold also drives', VIEW_W / 2, 434);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Press ENTER or click to take the grid', VIEW_W / 2, 478);
}

function drawFinish() {
  panel(VIEW_W / 2 - 320, 190, 640, 330, 0.72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('FINISH — P' + S.finalPlace, VIEW_W / 2, 268);
  ctx.fillStyle = '#f2efe8';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('Total time  ' + fmtTime(S.raceTime), VIEW_W / 2, 326);
  ctx.fillText('Best lap  ' + fmtTime(S.bestLap), VIEW_W / 2, 364);
  ctx.fillStyle = '#bdb6cc';
  ctx.font = '19px system-ui, sans-serif';
  const laps = S.lapTimes.map((t, i) => 'Lap ' + (i + 1) + '  ' + fmtTime(t)).join('      ');
  ctx.fillText(laps, VIEW_W / 2, 404);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(S.finalPlace === 1 ? 'You win the Duskline Grand Prix!' : 'The flag falls. Press ENTER to run it again.', VIEW_W / 2, 462);
}

function frame() {
  const z = ((S.progress % circuit.length) + circuit.length) % circuit.length;
  renderScene(ctx, {
    circuit,
    position: z,
    playerX: S.playerX,
    playerY: playerYAt(z),
    rivals: S.rivals,
    skyShift: S.parallax,
    hillShift: S.parallax * 1.7,
    playerPaint: '#d7263d',
    playerNumber: '7',
    steer: S.steerVis,
    bounce: S.bounce,
    braking: !!(keys.ArrowDown || keys.KeyS),
  });
  drawHud();
  if (S.mode === 'title') drawTitle();
  if (S.mode === 'finished') drawFinish();
}

// ---- screenshot modes ----------------------------------------------------
// The entry's screenshots are produced by loading the game with
// ?shot=start|play|end&seed=1. Each mode poses a real mid-game scene with
// the live renderer (grid, mid-race, finish), then flags readiness.
function poseShot(kind) {
  if (kind === 'start') {
    resetRace();
    S.mode = 'count';
    S.countT = 0.15;
    S.countShown = 0;
    S.progress = -GRID_BACK - SEG_LEN * 1.5;
    for (const sgm of circuit.segments) sgm.cars.length = 0;
    for (const r of S.rivals) {
      const z = ((r.dist % circuit.length) + circuit.length) % circuit.length;
      segmentAt(z).cars.push({ offset: r.offset, paint: r.paint, number: r.number, braking: false });
    }
  } else if (kind === 'play') {
    resetRace();
    S.mode = 'race';
    const L = circuit.length;
    S.progress = L + L * 0.415;
    S.playerX = 0.28;
    S.speed = MAX_SPEED * 0.74;
    S.steerVis = 0.4;
    S.raceTime = 97.42;
    S.lapStart = 38.10;
    S.lapTimes = [59.318];
    S.lastLap = 59.318;
    S.bestLap = 59.318;
    const ahead = [2600, 7300, 15500, 26000];
    const behind = [-5200, -12900, -21400];
    S.rivals.forEach((r, i) => {
      r.dist = S.progress + (i < ahead.length ? ahead[i] : behind[i - ahead.length]);
      r.speed = MAX_SPEED * r.skill * 0.9;
    });
    S.parallax = 130;
    for (const sgm of circuit.segments) sgm.cars.length = 0;
    for (const r of S.rivals) {
      const z = ((r.dist % circuit.length) + circuit.length) % circuit.length;
      segmentAt(z).cars.push({ offset: r.offset, paint: r.paint, number: r.number, braking: false });
    }
  } else if (kind === 'end') {
    resetRace();
    S.mode = 'finished';
    const L = circuit.length;
    S.progress = L * 3 + SEG_LEN * 2;
    S.speed = MAX_SPEED * 0.35;
    S.raceTime = 182.406;
    S.lapTimes = [61.204, 59.318, 61.884];
    S.bestLap = 59.318;
    S.lastLap = 61.884;
    S.finalPlace = 2;
    S.rivals.forEach((r, i) => { r.dist = S.progress + (i === 0 ? 4200 : -(i * 6100) - 3000); });
    for (const sgm of circuit.segments) sgm.cars.length = 0;
    for (const r of S.rivals) {
      const z = ((r.dist % circuit.length) + circuit.length) % circuit.length;
      segmentAt(z).cars.push({ offset: r.offset, paint: r.paint, number: r.number, braking: false });
    }
  }
  frame();
  window.__shotReady = true;
}

// ---- boot ----------------------------------------------------------------
const params = new URLSearchParams(location.search);
if (params.get('shot')) {
  poseShot(params.get('shot'));
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    frame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
