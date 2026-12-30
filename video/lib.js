// Shared drawing helpers. Every frame is a pure function of t: no clocks, no randomness.
const c = document.getElementById('c').getContext('2d');
const INK = '#0b1020', INK2 = '#334155', BG = '#f7f8fc', LINE = '#cbd5e1', WHITE = '#ffffff',
  TEAL = '#0f766e', TEAL_L = '#ccfbf1', PURPLE = '#6d28d9', PURPLE_L = '#ede9fe', BLUE = '#4338ca', BLUE_L = '#e0e7ff',
  BAD = '#be123c', BAD_L = '#ffe4e6', OK = '#047857', OK_L = '#d1fae5', AMBER = '#f59e0b', AMBER_D = '#92400e', AMBER_L = '#fef3c7',
  GREY = '#94a3b8', GREY_L = '#e2e8f0';
const SANS = '-apple-system, "Helvetica Neue", Arial, sans-serif', MONO = 'Menlo, "DejaVu Sans Mono", monospace';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
// 0 to 1 as t goes from a to a + d
const rise = (t, a, d = 0.5) => ease((t - a) / d);

function alpha(a, fn) { if (a <= 0) return; c.save(); c.globalAlpha *= clamp(a); fn(); c.restore(); }
function box(x, y, w, h, fill, stroke, r = 16, lw = 3) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function text(s, x, y, size, o = {}) {
  c.font = `${o.weight || 600} ${size}px ${o.mono ? MONO : SANS}`;
  c.fillStyle = o.color || INK; c.textAlign = o.align || 'left'; c.textBaseline = 'middle';
  const w = c.measureText(s).width;
  if (o.max && w > o.max) throw new Error(`text too wide (${Math.round(w)} > ${o.max}): ${s}`);
  c.fillText(s, x, y);
}
function clear() { c.globalAlpha = 1; c.fillStyle = BG; c.fillRect(0, 0, 1280, 720); }
