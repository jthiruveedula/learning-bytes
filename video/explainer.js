// 60 s storage-04 explainer, "Which commit won?". Plan: docs/roadmap.md, "Pilot B".
// Every claim comes from tracks/01-storage/storage-04-delta-lake-log.html.
const DURATION = 60;

const head = (title, line) => { text(title, 48, 62, 56, { weight: 800, max: 1184 }); if (line) text(line, 48, 126, 36, { color: INK2, max: 1184 }); };
function file(x, y, w, h, name, col, fill, o = {}) {
  box(x, y, w, h, fill, col, 14, 4);
  text(name, x + w / 2, y + h / 2 + 1, o.size || 36, { align: 'center', mono: true, color: col, max: w - 16 });
}
function arrow(x1, y1, x2, y2, col) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 6;
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - 14 * Math.cos(a), y2 - 14 * Math.sin(a)); c.stroke();
  c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - 22 * Math.cos(a - 0.45), y2 - 22 * Math.sin(a - 0.45));
  c.lineTo(x2 - 22 * Math.cos(a + 0.45), y2 - 22 * Math.sin(a + 0.45)); c.fill();
}
const pill = (x, y, w, s, col, fill, size = 36) => { box(x, y, w, 62, fill, col, 31); text(s, x + w / 2, y + 32, size, { align: 'center', color: col, weight: 700, max: w - 24 }); };

const SCENES = [
  [0, 6, t => {
    head('Two green runs.');
    [['job A', 48], ['job B', 660]].forEach(([n, x], i) => alpha(rise(t, 0.3 + i * 0.5), () => {
      box(x, 120, 572, 150, OK_L, OK);
      text('✓ ' + n, x + 32, 165, 40, { color: OK, weight: 800 });
      text('Job succeeded.', x + 32, 228, 48, { weight: 700 });
    }));
    alpha(rise(t, 2.4), () => {
      box(48, 300, 1184, 130, WHITE, BAD);
      text('SELECT * FROM orders WHERE order_id = 4217;', 76, 340, 32, { mono: true, max: 1130 });
      text('0 rows', 76, 394, 46, { mono: true, color: BAD, weight: 800 });
    });
    alpha(rise(t, 3.5), () => {
      text('About 0.3% of yesterday’s orders are gone.', 640, 482, 44, { align: 'center', weight: 800, color: BAD });
      text('A composite case. Figures are illustrative.', 640, 540, 34, { align: 'center', color: INK2 });
    });
  }],
  [6, 16, t => {
    head('A commit is one new file', 'Creating the next numbered JSON file is the commit.');
    text('orders/_delta_log/', 48, 200, 40, { mono: true, weight: 700 });
    ['00000000000000000004.json', '00000000000000000005.json', '00000000000000000006.json'].forEach((n, i) =>
      alpha(rise(t, 6.4 + i * 0.6), () => file(48, 236 + i * 86, 680, 70, n, PURPLE, PURPLE_L)));
    alpha(rise(t, 9.4), () => {
      c.setLineDash([14, 10]); box(48, 494, 680, 70, WHITE, BLUE, 14, 4); c.setLineDash([]);
      text('00000000000000000007.json', 388, 530, 36, { align: 'center', mono: true, color: BLUE });
      arrow(830, 529, 744, 529, BLUE);
      text('next version', 846, 530, 40, { color: BLUE, weight: 800 });
    });
    alpha(rise(t, 11), () => {
      box(784, 236, 448, 208, WHITE, LINE);
      text('Each line is an action:', 808, 280, 32, { color: INK2 });
      text('add a file', 808, 346, 40, { mono: true, color: TEAL });
      text('remove a file', 808, 406, 40, { mono: true, color: BAD });
    });
  }],
  [16, 28, t => {
    head('Two writers, one table', 'Two Spark clusters append to orders on S3.');
    [['Job A', 48, TEAL, TEAL_L, 'holds order 4217'], ['Job B', 660, BLUE, BLUE_L, 'other new orders']].forEach(([n, x, col, fill, what], i) => {
      box(x, 166, 572, 398, WHITE, col);
      text(n, x + 30, 212, 48, { color: col, weight: 800 });
      text(what, x + 542, 212, 34, { align: 'right', color: INK2 });
      alpha(rise(t, 17.2 + i * 0.3), () => pill(x + 28, 252, 516, 'reads version 6', col, fill));
      alpha(rise(t, 19.8 + i * 0.3), () => pill(x + 28, 330, 516, 'writes Parquet files', col, fill));
      alpha(rise(t, 22.4 + i * 0.3), () => pill(x + 28, 408, 516, 'is there a 7.json? No.', col, fill));
      alpha(rise(t, 24.8 + i * 0.3), () => text('prepares 7.json', x + 286, 520, 40, { align: 'center', mono: true, color: col, weight: 700 }));
    });
  }],
  [28, 36, t => {
    head('Both PUTs return 200 OK', 'Not told to refuse overwrites, S3 keeps the last write.');
    const a = rise(t, 28.5, 1), b = rise(t, 31, 1.2);
    pill(48, 176, 360, 'Job A: 200 OK', TEAL, TEAL_L);
    alpha(rise(t, 31), () => pill(872, 176, 360, 'Job B: 200 OK', BLUE, BLUE_L));
    text('_delta_log/', 640, 312, 34, { align: 'center', mono: true, color: INK2 });
    box(330, 340, 620, 122, GREY_L, LINE);
    // both writes land on one name; which one is kept stays hidden until after the pause card
    alpha(a * (1 - b), () => file(348, 356, 584, 90, '7.json', TEAL, TEAL_L, { size: 44 }));
    alpha(b, () => file(348, 356, 584, 90, '7.json  (one kept)', INK, WHITE, { size: 44 }));
    if (a < 1) arrow(230, 250, 330, 370, TEAL);
    if (b > 0 && b < 1) arrow(1050, 250, 950, 370, BLUE);
    alpha(rise(t, 33), () => {
      text('Old default S3 log store: safe inside one driver,', 640, 505, 36, { align: 'center', weight: 700 });
      text('not across two clusters.', 640, 552, 36, { align: 'center', weight: 700 });
    });
  }],
  [36, 40, t => {
    box(140, 100, 1000, 420, AMBER_L, AMBER, 28, 6);
    text('PAUSE', 640, 180, 40, { align: 'center', color: AMBER_D, weight: 800 });
    text('Which commit won?', 640, 292, 88, { align: 'center', weight: 800 });
    text('Guess now.', 640, 400, 60, { align: 'center', color: INK2 });
    box(340, 462, 600, 16, WHITE, null, 8);
    box(340, 462, 600 * clamp(1 - (t - 36) / 4) + 1, 16, AMBER, null, 8);
  }],
  [40, 48, t => {
    head('Job B’s commit replaced job A’s', 'Version 7 lists only job B’s files.');
    file(390, 168, 500, 76, '7.json  (job B)', BLUE, BLUE_L);
    const g = rise(t, 41.6, 1);
    arrow(760, 250, 930, 320, BLUE);
    box(660, 326, 572, 128, BLUE_L, BLUE);
    text('Job B’s Parquet files', 946, 368, 40, { align: 'center', color: BLUE, weight: 800 });
    text('in the table', 946, 418, 34, { align: 'center', color: INK2 });
    box(48, 326, 572, 128, g > 0.5 ? GREY_L : TEAL_L, g > 0.5 ? GREY : TEAL);
    text('Job A’s Parquet files', 334, 368, 40, { align: 'center', color: g > 0.5 ? INK2 : TEAL, weight: 800 });
    text(g > 0.5 ? '4217 is here, but unlisted' : 'one holds 4217', 334, 418, 34, { align: 'center', color: INK2 });
    alpha(rise(t, 43.5), () => {
      text('Still in the folder. VACUUM would delete them', 640, 508, 36, { align: 'center', weight: 700 });
      text('after retention (7 days by default). Recover first.', 640, 554, 36, { align: 'center', weight: 700 });
    });
  }],
  [48, 52, t => {
    head('First, repair');
    box(48, 140, 1184, 170, BAD_L, BAD);
    text('1. Stop the second writer', 84, 196, 54, { weight: 800, color: BAD });
    text('One writer at a time, until all commit safely.', 84, 264, 36, { max: 1110 });
    alpha(rise(t, 49.2), () => {
      box(48, 340, 1184, 170, OK_L, OK);
      text('2. Re-run job A’s batch from source', 84, 396, 54, { weight: 800, color: OK, max: 1110 });
      text('A new commit: 4217 comes back, counted once.', 84, 464, 36, { max: 1110 });
    });
  }],
  [52, 60.1, t => {
    head('Then pick one way to commit', 'On S3. Use it for every writer on the table.');
    [['S3 writes with If-None-Match: *', 'delta-rs, or delta-spark 4.5.0+ on Hadoop 3.4.2+', TEAL, TEAL_L],
     ['One shared commit service', 'S3DynamoDBLogStore: same DynamoDB table and region', BLUE, BLUE_L],
     ['A catalog', 'It ratifies each commit', PURPLE, PURPLE_L]].forEach(([n, s, col, fill], i) => alpha(rise(t, 52.2 + i * 0.7), () => {
      box(48, 162 + i * 110, 1184, 100, fill, col);
      text(n, 76, 195 + i * 110, 42, { color: col, weight: 800 });
      text(s, 76, 237 + i * 110, 36, { max: 1130 });
    }));
    alpha(rise(t, 54.8), () => pill(240, 500, 800, 'Never mix them on one table.', BAD, BAD_L, 40));
  }],
];

function seek(t) {
  clear();
  for (const [a, b, draw] of SCENES) if (t >= a && t < b)
    alpha(Math.min(rise(t, a, 0.3) + (a === 0 ? 1 : 0), 1) * (b > 60 ? 1 : 1 - rise(t, b - 0.25, 0.25)), () => draw(t));
}
