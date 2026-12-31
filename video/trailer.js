// 30 s Storage track trailer. Plan: docs/roadmap.md, "Pilot A".
const DURATION = 30;
const F = 1040, CX = 640, CY = 388;
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

// Camera path: Catmull-Rom through [time, position, look-at] keys.
const KEYS = [
  [4.0, [-10, 6, -30], [0, 0, 0]],
  [5.6, [-3, 3.6, -19], [0, 0, 0]],
  [8.4, [3, 3.6, -18], [1, 0, 0]],
  [10.2, [38, 3.2, -19], [40, 0, 0]],
  [12.6, [41, 1.8, -16], [40, 0, 0]],
  [14.4, [78, -0.5, -20], [80, -0.6, 0]],
  [17.4, [82, 2.5, -19], [80, 0.4, 0]],
  [19.2, [119, 3.5, -19], [120, 0, 0]],
  [21.6, [122, 3.5, -18], [120, 0, 0]],
  [23.0, [160, 5, -24], [160, 0, 0]],
  [23.8, [164, 5, -24], [162, 0, 0]],
  [24.6, [198, 4, -20], [200, 0, 0]],
  [26.6, [201, 4, -21], [200, 0, 0]],
];
function catmull(t, k) {
  let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
  const u = clamp((t - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]));
  const p = j => KEYS[clamp(j, 0, KEYS.length - 1)][k];
  // tangents scaled by segment time so speed stays continuous between uneven keys
  const tan = j => { const a = clamp(j - 1, 0, KEYS.length - 1), b = clamp(j + 1, 0, KEYS.length - 1);
    return p(b).map((v, n) => (v - p(a)[n]) / (KEYS[b][0] - KEYS[a][0]) * (KEYS[i + 1][0] - KEYS[i][0]) * 0.5); };
  const m0 = tan(i), m1 = tan(i + 1), u2 = u * u, u3 = u2 * u;
  return p(i).map((v, n) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0[n] + (-2 * u3 + 3 * u2) * p(i + 1)[n] + (u3 - u2) * m1[n]);
}

let cam, faces, tags;
function project(p) {
  const d = sub3(p, cam.pos), z = dot(d, cam.f);
  return [CX + F * dot(d, cam.r) / z, CY - F * dot(d, cam.u) / z, z];
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v * k)).join(',')})`; }
// axis-aligned box centred on (x, y, z)
function cube(x, y, z, w, h, d, col, a = 1) {
  if (a <= 0 || Math.abs(x - cam.pos[0]) > 45) return;
  const P = (i, j, k) => [x + i * w / 2, y + j * h / 2, z + k * d / 2];
  const sides = [
    [[P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1)], [0, 0, -1], 1],
    [[P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1)], [0, 1, 0], 1.12],
    [[P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], [0, -1, 0], 0.6],
    [[P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), P(-1, -1, 1)], [-1, 0, 0], 0.76],
    [[P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1)], [1, 0, 0], 0.76],
  ];
  for (const [pts, nrm, k] of sides) {
    if (dot(nrm, sub3(pts[0], cam.pos)) >= 0) continue;
    const s = pts.map(project);
    if (s.some(v => v[2] < 1)) continue;
    faces.push({ s, col: shade(col, Math.min(k, 1)), z: s.reduce((m, v) => m + v[2], 0) / 4, a });
  }
}
function line3(p, q, col) {
  const a = project(p), b = project(q);
  if (a[2] < 1 || b[2] < 1 || Math.abs(p[0] - cam.pos[0]) > 45) return;
  faces.push({ s: [a, b], line: col, z: Math.max(a[2], b[2]) + 0.6, a: 1 });
}
// a flat label pinned to a world point, drawn on top, never smaller than it reads on a phone
function tag(p, s, col = INK, a = 1, size = 38) {
  const q = project(p);
  if (q[2] < 1 || a <= 0 || Math.abs(p[0] - cam.pos[0]) > 30) return;
  tags.push({ q, s, col, a, size });
}
function flush() {
  faces.sort((a, b) => b.z - a.z);
  for (const f of faces) alpha(f.a, () => {
    c.beginPath(); f.s.forEach((v, i) => i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1]));
    if (f.line) { c.strokeStyle = f.line; c.lineWidth = 4; c.stroke(); return; }
    c.closePath(); c.fillStyle = f.col; c.fill(); c.strokeStyle = 'rgba(11,16,32,.45)'; c.lineWidth = 1.5; c.stroke();
  });
  for (const g of tags) alpha(g.a, () => {
    c.font = `700 ${g.size}px ${SANS}`;
    const w = c.measureText(g.s).width + 24;
    const x = clamp(g.q[0], w / 2 + 16, 1264 - w / 2);
    box(x - w / 2, g.q[1] - g.size * 0.72, w, g.size * 1.44, WHITE, g.col, 10, 2.5);
    text(g.s, x, g.q[1] + 1, g.size, { align: 'center', weight: 700, color: g.col });
  });
}

function world(t) {
  // 01 object storage: three buckets holding objects
  [[-6, '#c2410c', 'S3'], [0, '#1d4ed8', 'GCS'], [6, '#0369a1', 'ADLS Gen2']].forEach(([x, col, name], i) => {
    cube(x, -2.6, 0, 4.4, 0.4, 4, col);
    cube(x, -0.9, 1.8, 4.4, 3, 0.4, col);
    cube(x - 2, -0.9, 0, 0.4, 3, 3.2, col); cube(x + 2, -0.9, 0, 0.4, 3, 3.2, col);
    for (let n = 0; n < 4; n++) cube(x - 0.9 + (n % 2) * 1.8, -1.8 + (n >> 1) * 1.4, -0.4, 1.2, 1, 1.2, i === 0 && n === 2 ? AMBER : GREY_L);
    tag([x, -3.7, -2], name, col);
  });
  tag([-6.9, 0.2, -2], '4217', AMBER_D);
  // 02 one Parquet file: three row groups of four column chunks, then the footer
  const cols = [TEAL, BLUE, PURPLE, '#0369a1'];
  for (let g = 0; g < 3; g++) for (let k = 0; k < 4; k++)
    cube(40 - 4.6 + k * 2.6, 2.3 - g * 1.9, 0, 2.3, 1.5, 2.6, g === 1 && k === 0 ? AMBER : cols[k]);
  cube(40 - 0.7, -3.3, 0, 10.2, 0.7, 2.8, INK2);
  tag([48, 0.4, -1.4], 'row group', TEAL);
  tag([32.6, 2.3, -1.4], 'column chunk', BLUE);
  tag([46.6, -3.3, -1.4], 'footer', INK);
  // 03 Iceberg metadata tree, climbed from data files up to the catalog pointer
  const N = (x, y, col, w = 2.6) => cube(80 + x, y, 0, w, 0.9, 1.4, col);
  const L = (x1, y1, x2, y2) => line3([80 + x1, y1, 0], [80 + x2, y2, 0], GREY);
  [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].forEach((x, i) => { N(x, -3.4, i === 1 ? AMBER : TEAL, 2.2); L(x, -3, [-4.5, 0, 4.5][i >> 1], -1.6); });
  [-4.5, 0, 4.5].forEach(x => { N(x, -1.5, PURPLE); L(x, -1.1, 0, 0.1); });
  N(0, 0.3, BLUE); L(0, 0.7, 0, 1.5); N(0, 1.8, '#0369a1'); L(0, 2.2, 0, 2.9); N(0, 3.1, '#c2410c', 2);
  tag([86.6, 3.1, -1], 'catalog pointer', '#c2410c');
  tag([86.6, 1.8, -1], 'metadata.json', '#0369a1');
  tag([86.6, 0.3, -1], 'manifest list', BLUE);
  tag([87.4, -1.5, -1], 'manifests', PURPLE);
  tag([80, -4.55, -1], 'data files', TEAL);
  // 04 numbered commit files; 7.json is replaced and the 4217 block drops out
  const lost = rise(t, 20.3, 0.9);
  for (let v = 4; v <= 7; v++) {
    const x = 120 + (v - 5.5) * 4.4;
    cube(x, -1.6, 0, 3.6, 2.2, 1, v === 7 && lost > 0.5 ? BLUE : PURPLE);
    tag([x, -1.6, -0.8], `${v}.json`, v === 7 && lost > 0.5 ? BLUE : PURPLE);
    cube(x, 0.9, 0, 2, 1.5, 1, TEAL, v === 7 ? lost : 1);
  }
  cube(126.6, 0.9 - 4 * lost, -1.5 - 2 * lost, 2.2, 1.7, 1, AMBER, 1 - lost);
  tag([126.6, 2.6, -1.5], '4217', AMBER_D, 1 - lost);
  tag([126.6, 2.6, -1.5], '4217 gone', BAD, lost);
  // 05 four table formats side by side
  [[-7.8, 'Iceberg', '#0369a1'], [-2.6, 'Delta', TEAL], [2.6, 'Hudi', '#c2410c'], [7.8, 'Paimon', PURPLE]].forEach(([x, name, col]) => {
    for (let n = 0; n < 4; n++) cube(160 + x, -2.6 + n * 1.25, 0, 3.6, 0.95, 2, col);
    tag([160 + x, 2.6, -1], name, col);
  });
  // 06 small files merging into three
  const m = rise(t, 24.7, 1.3);
  for (let n = 0; n < 48; n++) {
    const sx = -8.5 + (n % 12) * 1.55, sy = -2.7 + (n >> 2) % 4 * 1.5 + (n % 3) * 0.2, tx = -5.5 + (n % 3) * 5.5;
    cube(200 + sx + (tx - sx) * m, sy + (-0.5 - sy) * m, (n % 4) * 0.5, 0.8, 0.8, 0.5, TEAL, 1 - rise(m, 0.85, 0.15));
  }
  for (let n = 0; n < 3; n++) cube(194.5 + n * 5.5, -0.5, 0, 4.4, 4, 2, TEAL, rise(m, 0.8, 0.2));
}

// heading for each leg of the flight
const HEADS = [
  [4, 9, '01 · Object storage', 'A table is files in a bucket'],
  [9, 13.3, '02 · Parquet', 'Row groups and column chunks'],
  [13.3, 18.2, '03 · Iceberg', 'A metadata tree makes files a table'],
  [18.2, 22.3, '04 · Delta Lake', 'Numbered commit files in _delta_log/'],
  [22.3, 24.2, '05 · Table formats', 'Same idea, four machines'],
  [24.2, 26, '06 · Small files', 'Compaction: many small files, few big ones'],
];

function ticket(x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  box(-270, -80, 540, 160, AMBER_L, AMBER, 18, 4);
  text('ORDER', -238, -32, 34, { color: AMBER_D, weight: 700 });
  text('4217', -238, 30, 70, { weight: 800 });
  text('129.00', 232, 30, 52, { align: 'right', mono: true });
  c.restore();
}

function seek(t) {
  clear();
  const pos = catmull(t, 1), at = catmull(t, 2), f = norm(sub3(at, pos)), r = norm(cross([0, 1, 0], f));
  cam = { pos, f, r, u: cross(f, r) };
  faces = []; tags = [];
  if (t >= 4 && t < 26.4) {
    alpha(rise(t, 4, 0.5) * (1 - rise(t, 25.9, 0.5)), () => { world(t); flush(); });
    for (const [a, b, title, line] of HEADS) if (t >= a && t < b) alpha(rise(t, a, 0.35) * (1 - rise(t, b - 0.3, 0.3)), () => {
      box(24, 24, 1232, 148, 'rgba(255,255,255,.94)', LINE);
      text(title, 56, 72, 58, { weight: 800, max: 1180 });
      text(line, 56, 134, 40, { color: INK2, max: 1180 });
    });
  }
  alpha(1 - rise(t, 3.6, 0.4), () => {
    ticket(640, 150, 1);
    text('One order.', 640, 344, 84, { align: 'center', weight: 800 });
    text('Where does it actually live?', 640, 450, 70, { align: 'center', weight: 800, color: BLUE, max: 1200 });
  });
  alpha(rise(t, 26.1, 0.5), () => {
    text('STORAGE TRACK', 640, 80, 40, { align: 'center', color: TEAL, weight: 800 });
    text('Seven lessons.', 640, 186, 92, { align: 'center', weight: 800 });
    text('Find out where 4217 went.', 640, 296, 70, { align: 'center', weight: 800, color: BLUE, max: 1200 });
    ticket(640, 460, 0.9);
  });
}
