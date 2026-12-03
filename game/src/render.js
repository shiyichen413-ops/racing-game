// Duskline Grand Prix — canvas renderer.
// Classic segment-projection road: each segment is projected from camera
// space into screen space, then road, rumble strips and grass-side aprons
// are painted far-to-near as quads. Sprites (props and rival cars) ride on
// their segment's projected scale. All art is drawn with canvas paths —
// there are no image assets anywhere in the game.

import { SEG_LEN } from './track.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const ROAD_HALF = 1150;        // road half-width in world units
const CAM_HEIGHT = 1080;       // camera height above the road surface
const DRAW_AHEAD = 150;        // segments drawn in front of the camera
export const CAM_DEPTH = 0.84; // camera depth, tuned for the 1280x800 view

const SKY_TOP = '#2d1b4e';
const SKY_MID = '#8a3b6e';
const SKY_LOW = '#e2703a';
const SEA = '#274b73';

function project(seg, camX, camY, camZ, width, height) {
  for (const p of [seg.p1, seg.p2]) {
    p.camera.x = (p.world.x || 0) - camX;
    p.camera.y = p.world.y - camY;
    p.camera.z = p.world.z - camZ;
    const scale = CAM_DEPTH / Math.max(1, p.camera.z);
    p.screen.scale = scale;
    p.screen.x = Math.round(width / 2 + (scale * p.camera.x * width) / 2);
    p.screen.y = Math.round(height / 2 - (scale * p.camera.y * height) / 2);
    p.screen.w = Math.round((scale * ROAD_HALF * width) / 2);
  }
}

function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

// The dusk backdrop: gradient sky, a low sun with a soft halo, two parallax
// ridges (headland and skyline) that slide against the steering, and a band
// of sea on the right-hand side of the circuit.
function paintBackdrop(ctx, width, height, skyShift, hillShift) {
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(0.55, SKY_MID);
  sky.addColorStop(1, SKY_LOW);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const sunX = width * 0.68 + skyShift * 0.4;
  const sunY = height * 0.40;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,196,110,0.85)');
  halo.addColorStop(1, 'rgba(255,196,110,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();

  ridge(ctx, width, height, 0.52, 46, hillShift * 0.6, '#4a2358');
  ridge(ctx, width, height, 0.60, 30, hillShift * 1.15, '#33183f');

  ctx.fillStyle = SEA;
  ctx.fillRect(0, height * 0.585, width, height * 0.045);
  ctx.fillStyle = 'rgba(255,170,90,0.35)';
  ctx.fillRect(0, height * 0.60, width, 3);
}

function ridge(ctx, width, height, baseRatio, amp, shift, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, height * baseRatio + amp);
  const step = 160;
  for (let x = -step; x <= width + step; x += step) {
    const px = x - (((shift % step) + step) % step);
    const py = height * baseRatio + Math.sin((x + shift) * 0.011) * amp * 0.4 - ((x * 37) % 53) * 0.35;
    ctx.lineTo(px, py);
  }
  ctx.lineTo(width, height * baseRatio + amp + 60);
  ctx.lineTo(0, height * baseRatio + amp + 60);
  ctx.closePath();
  ctx.fill();
}

// One road slice: shoulder apron, rumble strip and asphalt, plus a centre
// line on alternate bands. The start segment is painted as a chequered line.
function paintSegment(ctx, width, seg, isStartLine) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const r1 = p1.w / 6, r2 = p2.w / 6;
  const apron = seg.band ? '#7a4436' : '#83503c';
  ctx.fillStyle = seg.band ? '#5d3a63' : '#66406a';
  ctx.fillRect(0, p2.y, width, p1.y - p2.y);
  quad(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, apron);
  quad(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, apron);
  const rum = seg.band ? '#e8e3da' : '#c33d2e';
  quad(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rum);
  quad(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rum);
  quad(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, '#3c3f46');
  if (isStartLine) {
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const t1 = i / cells, t2 = (i + 1) / cells;
      const xa1 = p1.x - p1.w + 2 * p1.w * t1, xa2 = p1.x - p1.w + 2 * p1.w * t2;
      const xb1 = p2.x - p2.w + 2 * p2.w * t1, xb2 = p2.x - p2.w + 2 * p2.w * t2;
      quad(ctx, xa1, p1.y, xa2, p1.y, xb2, p2.y, xb1, p2.y, i % 2 ? '#15161a' : '#f2efe8');
    }
  } else if (seg.band) {
    const l1 = p1.w / 42, l2 = p2.w / 42;
    quad(ctx, p1.x - l1, p1.y, p1.x + l1, p1.y, p2.x + l2, p2.y, p2.x - l2, p2.y, 'rgba(240,235,220,0.75)');
  }
}

// Roadside props, painted as flat-shaded canvas shapes at the segment's
// projected scale. Palms lean over the road, lamps carry a lit head, the
// gantry spans the whole road on two posts with a chequered banner.
function paintProp(ctx, prop, seg) {
  const s = seg.p1.screen;
  const scale = s.scale;
  const baseX = s.x + prop.side * s.w;
  const baseY = s.y;
  // On-screen height from the prop's world height at this depth.
  const WORLD_H = { palm: 470, lamp: 430, rock: 130, board: 260, gantry: 620 };
  const h = scale * (WORLD_H[prop.kind] || 300) * (VIEW_H / 2);
  if (prop.kind === 'palm') {
    ctx.strokeStyle = '#5a4030';
    ctx.lineWidth = Math.max(1, h * 0.045);
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(baseX + h * 0.10, baseY - h * 0.6, baseX + h * 0.22, baseY - h);
    ctx.stroke();
    ctx.strokeStyle = '#2e7d46';
    ctx.lineWidth = Math.max(1, h * 0.03);
    for (let f = 0; f < 6; f++) {
      const a = Math.PI * (0.08 + f * 0.17);
      ctx.beginPath();
      ctx.moveTo(baseX + h * 0.22, baseY - h);
      ctx.quadraticCurveTo(
        baseX + h * 0.22 + Math.cos(a) * h * 0.34, baseY - h - Math.sin(a) * h * 0.22,
        baseX + h * 0.22 + Math.cos(a) * h * 0.52, baseY - h + h * 0.12);
      ctx.stroke();
    }
  } else if (prop.kind === 'lamp') {
    ctx.strokeStyle = '#22242c';
    ctx.lineWidth = Math.max(1, h * 0.035);
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(baseX, baseY - h * 0.95);
    ctx.lineTo(baseX - Math.sign(prop.side) * h * 0.22, baseY - h * 0.95);
    ctx.stroke();
    ctx.fillStyle = '#ffd98c';
    ctx.beginPath();
    ctx.arc(baseX - Math.sign(prop.side) * h * 0.24, baseY - h * 0.93, Math.max(1.2, h * 0.045), 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === 'rock') {
    ctx.fillStyle = '#6e5a6b';
    ctx.beginPath();
    ctx.moveTo(baseX - h * 0.3, baseY);
    ctx.lineTo(baseX - h * 0.1, baseY - h * 0.42);
    ctx.lineTo(baseX + h * 0.18, baseY - h * 0.3);
    ctx.lineTo(baseX + h * 0.32, baseY);
    ctx.closePath();
    ctx.fill();
  } else if (prop.kind === 'board') {
    const bw = h * 0.52, bh = h * 0.34;
    ctx.fillStyle = '#20222a';
    ctx.fillRect(baseX - bw / 2, baseY - bh * 2.1, bw, bh);
    ctx.fillStyle = '#f4f1e8';
    ctx.font = `bold ${Math.max(6, bh * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(prop.label || '', baseX, baseY - bh * 1.72);
    ctx.fillStyle = '#20222a';
    ctx.fillRect(baseX - 2, baseY - bh * 1.1, 4, bh * 1.1);
  } else if (prop.kind === 'gantry') {
    const topY = baseY - h * 1.55;
    ctx.fillStyle = '#26262e';
    ctx.fillRect(s.x - s.w * 1.25, topY, 10, baseY - topY);
    ctx.fillRect(s.x + s.w * 1.25 - 10, topY, 10, baseY - topY);
    ctx.fillRect(s.x - s.w * 1.25, topY, s.w * 2.5, h * 0.30);
    const cells = 14;
    for (let i = 0; i < cells; i++) {
      ctx.fillStyle = i % 2 ? '#14151a' : '#f2efe8';
      const cx = s.x - s.w * 1.25 + (s.w * 2.5 * i) / cells;
      ctx.fillRect(cx, topY + h * 0.05, (s.w * 2.5) / cells, h * 0.09);
      ctx.fillStyle = i % 2 ? '#f2efe8' : '#14151a';
      ctx.fillRect(cx, topY + h * 0.16, (s.w * 2.5) / cells, h * 0.09);
    }
  }
}

// A rear-three-quarter open-top racer drawn from paths: wide rear tyres, a
// rounded body, roll hoop, rear wing and two round tail lights. `w` is the
// car's on-screen width; colours come from the entry's paint choice.
export function paintCar(ctx, cx, baseY, w, paint, opts = {}) {
  const h = w * 0.52;
  const bodyTop = baseY - h * 0.62;
  ctx.fillStyle = 'rgba(10,8,16,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY, w * 0.52, h * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17181d';
  ctx.fillRect(cx - w * 0.50, baseY - h * 0.34, w * 0.17, h * 0.34);
  ctx.fillRect(cx + w * 0.33, baseY - h * 0.34, w * 0.17, h * 0.34);
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.44, baseY);
  ctx.lineTo(cx - w * 0.40, bodyTop);
  ctx.quadraticCurveTo(cx, bodyTop - h * 0.16, cx + w * 0.40, bodyTop);
  ctx.lineTo(cx + w * 0.44, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(paint, -28);
  ctx.fillRect(cx - w * 0.46, baseY - h * 0.10, w * 0.92, h * 0.10);
  // cockpit + driver helmet
  ctx.fillStyle = '#101116';
  ctx.beginPath();
  ctx.ellipse(cx, bodyTop - h * 0.02, w * 0.20, h * 0.15, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = opts.helmet || '#f2f0e9';
  ctx.beginPath();
  ctx.arc(cx, bodyTop - h * 0.10, w * 0.075, 0, Math.PI * 2);
  ctx.fill();
  // rear wing
  ctx.fillStyle = shade(paint, -40);
  ctx.fillRect(cx - w * 0.40, baseY - h * 0.98, w * 0.80, h * 0.09);
  ctx.fillRect(cx - w * 0.30, baseY - h * 0.90, w * 0.05, h * 0.24);
  ctx.fillRect(cx + w * 0.25, baseY - h * 0.90, w * 0.05, h * 0.24);
  // tail lights + plate
  ctx.fillStyle = opts.brake ? '#ff5a4a' : '#c22f24';
  ctx.beginPath();
  ctx.arc(cx - w * 0.30, baseY - h * 0.22, w * 0.045, 0, Math.PI * 2);
  ctx.arc(cx + w * 0.30, baseY - h * 0.22, w * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#efe9dc';
  ctx.fillRect(cx - w * 0.09, baseY - h * 0.30, w * 0.18, h * 0.15);
  ctx.fillStyle = '#22242c';
  ctx.font = `bold ${Math.max(5, w * 0.075)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.number || '', cx, baseY - h * 0.225);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

// Full frame: backdrop, then road slices far-to-near with clipping, props
// and rival cars painted back-to-front on their segments, then the player's
// own car low in the frame, nudged by steering and bounce.
export function renderScene(ctx, view) {
  const { circuit, position, playerX, playerY, rivals, skyShift, hillShift, playerPaint, playerNumber, steer, bounce } = view;
  const width = VIEW_W, height = VIEW_H;
  paintBackdrop(ctx, width, height, skyShift, hillShift);

  const base = circuit.segments[Math.floor(position / SEG_LEN) % circuit.count];
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const camY = playerY + CAM_HEIGHT;
  let maxY = height;
  let x = 0;
  let dx = -(base.curve * basePct);
  const drawn = [];

  for (let n = 0; n < DRAW_AHEAD; n++) {
    const seg = circuit.segments[(base.index + n) % circuit.count];
    const looped = seg.index < base.index;
    const camZ = position - (looped ? circuit.length : 0);
    project(seg, playerX * ROAD_HALF - x, camY, camZ, width, height);
    x += dx;
    dx += seg.curve;
    seg.clipY = maxY;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawn.push(seg);
    maxY = seg.p1.screen.y;
  }

  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i];
    paintSegment(ctx, width, seg, seg.index === 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, seg.clipY);
    ctx.clip();
    for (const prop of seg.props) paintProp(ctx, prop, seg);
    for (const car of seg.cars) {
      const s = seg.p1.screen;
      const carW = s.scale * 330 * (VIEW_W / 2);
      paintCar(ctx, s.x + car.offset * s.w, s.y, carW, car.paint, { number: car.number, brake: car.braking });
    }
    ctx.restore();
  }

  const carW = width * 0.30;
  const carX = width / 2 + steer * width * 0.012;
  const carY = height * 0.985 + bounce;
  paintCar(ctx, carX, carY, carW, playerPaint, { number: playerNumber, helmet: '#ffd23e', brake: view.braking });
}
