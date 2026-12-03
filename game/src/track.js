// Duskline Grand Prix — circuit construction.
// The track is a closed loop of short segments. Each segment knows its curve,
// its end height, whether it sits on a light or dark rumble band, and which
// roadside props stand beside it. Everything is laid out with fixed numbers
// so the circuit is identical on every load (no random placement).

export const SEG_LEN = 200;          // world units per segment
export const RUMBLE = 3;             // segments per rumble-strip band
const TRACK_SEED_BIAS = 7;           // fixed layout offset, never randomised

const segments = [];

function lastY() {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    band: Math.floor(n / RUMBLE) % 2,
    props: [],
    cars: [],
  });
}

// Add a stretch of road: ease in, hold, ease out. length is in segments,
// curve is negative (left) .. positive (right), dy is total height change.
function addRoad(enter, hold, leave, curve, dy) {
  const startY = lastY();
  const endY = startY + dy * SEG_LEN / 100;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++)
    addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++)
    addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++)
    addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

function addStraight(num) { addRoad(num, num, num, 0, 0); }
function addCurve(num, curve, dy = 0) { addRoad(num, num, num, curve, dy); }
function addHill(num, dy) { addRoad(num, num, num, 0, dy); }
function addSCurves() {
  addRoad(25, 25, 25, -2, 0);
  addRoad(25, 25, 25, 3, 10);
  addRoad(25, 25, 25, 2, 0);
  addRoad(25, 25, 25, -3, -10);
}

// Lay out the Duskline coastal circuit: a long start straight past the
// grandstand gantry, a climbing right-hander, S-curves along the cliffs, a
// tight hairpin at the lighthouse point, then a downhill run home.
function layOutCircuit() {
  addStraight(30);            // start / finish straight
  addCurve(28, 2, 6);         // turn 1, gentle right, climbing
  addStraight(14);
  addHill(30, 26);            // cliff climb
  addSCurves();               // the esses along the water
  addCurve(22, -3, -8);       // left sweep down toward the point
  addRoad(16, 14, 16, 5, 0);  // hairpin entry, hard right
  addRoad(12, 10, 12, 6, 4);  // hairpin itself
  addRoad(16, 14, 16, 4, 0);  // hairpin exit
  addHill(28, -30);           // the drop back to sea level
  addCurve(24, -2, 0);        // final left onto the straight
  addStraight(18);
}

// Roadside dressing: palms on the seaward side, lamps and rocks inland,
// distance boards before the heavy braking zones. Deterministic pattern
// driven by the segment index, so every lap looks the same.
function dressRoadsides() {
  for (let n = 0; n < segments.length; n++) {
    const seg = segments[n];
    const k = n + TRACK_SEED_BIAS;
    if (n % 9 === 0) seg.props.push({ kind: 'lamp', side: -1.9 });
    if (n % 11 === 0) seg.props.push({ kind: 'lamp', side: 1.9 });
    if (k % 7 === 0) seg.props.push({ kind: 'palm', side: 2.6 + (k % 3) * 0.5 });
    if (k % 13 === 0) seg.props.push({ kind: 'palm', side: -2.8 });
    if (k % 17 === 0) seg.props.push({ kind: 'rock', side: -3.4 });
    if (k % 19 === 0) seg.props.push({ kind: 'rock', side: 3.6 });
  }
  // Distance boards ahead of the hairpin and the first corner.
  for (const idx of [52, 54, 56]) markBoard(idx, '150');
  for (const idx of [196, 198, 200]) markBoard(idx, '100');
  // The start gantry stands two segments past the line.
  segments[2].props.push({ kind: 'gantry', side: 0 });
}

function markBoard(idx, label) {
  if (segments[idx]) segments[idx].props.push({ kind: 'board', side: 2.1, label });
}

let built = null;

export function buildCircuit() {
  if (built) return built;
  layOutCircuit();
  dressRoadsides();
  built = {
    segments,
    length: segments.length * SEG_LEN,
    count: segments.length,
  };
  return built;
}

export function segmentAt(z) {
  const idx = Math.floor(z / SEG_LEN) % segments.length;
  return segments[(idx + segments.length) % segments.length];
}
