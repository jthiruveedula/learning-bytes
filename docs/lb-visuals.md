# Shared visual patterns (`lb-visuals`)

Five patterns for lessons that need fewer words and more pictures. Files: `assets/lb-visuals.css` and `assets/lb-visuals.js`, about 13 KB together, with no dependencies and no network requests. Why these five, and which lessons need them most: [learning-audit.md](learning-audit.md).

## Add to a lesson

In the lesson's `<head>`, after its own `<style>`:

```html
<link rel="stylesheet" href="lb-visuals.css">
<script src="lb-visuals.js"></script>
```

Use bare filenames, like the favicon links: `scripts/build.sh` flattens lessons and `assets/` into one folder. Keep the script in `<head>` and not `defer`red. It sets `html.lbv-js` before the body is drawn, so the page lays out once in its final shape.

Every pattern is a box with class `lbv` plus its own class. Interactive ones also carry `data-lbv="<kind>"`; the script finds them on `DOMContentLoaded`. For content added later, call `lbVisuals.init(container)`.

Colors and fonts come from the lesson's own variables (`--ink`, `--line`, `--deep`, `--av`, `--ok`, `--bad`, `--sans`, `--mono`). A lesson without them gets the same defaults.

## 1. Step-through diagram: `lbv-steps`

One diagram, revealed a step at a time, with one caption per step. Use it for anything with an order: a write path, a shuffle, a checkpoint.

```html
<figure class="lbv lbv-steps" data-lbv="steps">
  <div class="lbv-stage">
    <svg viewBox="0 0 640 220" role="img" aria-label="Spark job: driver plans stages, executors run tasks">
      <g data-step="1"><rect .../><text ...>Driver</text></g>
      <g data-step="2">...</g>
    </svg>
  </div>
  <ol class="lbv-steplist">
    <li>The driver turns your code into a plan.</li>
    <li>...</li>
  </ol>
</figure>
```

- `data-step="n"` (1-based) on any SVG group. Groups up to the current step are shown; the current one gets an accent outline on its first child.
- Captions are the `<li>`s, in order. Only the current one shows, in an `aria-live` region.
- Without JS, the whole diagram and the full numbered list show.
- Keys: Back and Next buttons; ← → Home End while focus is inside the figure.
- Budget: up to 7 steps and 35 words per caption. Size the `viewBox` so text is at least 12 px at 343 px wide (a 640-wide `viewBox` needs `font-size="23"` or more).

## 2. Predict, then reveal: `lbv-predict`

Ask before you explain.

```html
<div class="lbv lbv-predict" data-lbv="predict" data-answer="b">
  <p class="lbv-q">One task holds 40% of the rows. How long does the stage take?</p>
  <fieldset><legend class="lbv-sr">Your guess</legend>
    <label><input type="radio" value="a"> About as long as the other tasks</label>
    <label><input type="radio" value="b"> As long as that one task</label>
  </fieldset>
  <div class="lbv-answer"><p>A stage ends when its slowest task ends...</p></div>
</div>
```

- `data-answer` is the `value` of the right radio. Leave radio `name` out; the script sets a unique one.
- "Lock in my guess" is enabled after a choice. "Just show me" reveals without guessing. Afterwards, the right and wrong choices are tagged in words, not only color, and focus moves to the answer.
- Without JS, the answer is shown under the choices.

## 3. Before / after toggle: `lbv-compare`

Two or three states of one thing: before and after the fix, or option A against option B.

```html
<div class="lbv lbv-compare" data-lbv="compare" aria-label="AQE off vs on">
  <div class="lbv-panels">
    <section class="lbv-panel" data-label="AQE off">
      <p>...</p>
      <ul class="lbv-stats"><li><small>Stage time</small><b>58 min</b></li></ul>
    </section>
    <section class="lbv-panel" data-label="AQE on">...</section>
  </div>
</div>
```

- Each panel's `data-label` becomes a tab. Tabs follow the ARIA tabs pattern: ← → Home End move and select.
- All panels share one grid cell, so the box is as tall as the tallest panel and does not jump when you switch.
- Without JS, the panels are stacked.

## 4. Numbers at scale: `lbv-scale`

Magnitudes side by side. The number is always printed; the bar only helps the eye.

```html
<figure class="lbv lbv-scale" data-lbv="scale" data-scale="log">
  <ul>
    <li data-v="1" data-tone="ok"><span class="lbv-k">Read from memory</span><span class="lbv-v">~0.1 µs</span></li>
    <li data-v="100000" data-tone="bad"><span class="lbv-k">Cross-region round trip</span><span class="lbv-v">~100 ms</span></li>
  </ul>
  <figcaption>Log scale: each step is ten times the last.</figcaption>
</figure>
```

- `data-v` is the number used for bar width (any unit, same unit for all rows). Add `data-scale="log"` when values span orders of magnitude, and say so in the caption.
- `data-tone`: `ok`, `warn` or `bad`. It is only a color; put the meaning in the text.
- To set a width yourself, use `style="--w:40%"`.

## 5. Incident timeline: `lbv-timeline`

The running story: a normal day, what broke, the repair. Static; no script needed.

```html
<ol class="lbv lbv-timeline" aria-label="The nightly job that missed its SLA">
  <li data-phase="normal"><time>01:00</time><span class="lbv-phase">Normal</span><p>The job starts on 40 Spot nodes.</p></li>
  <li data-phase="broke"><time>02:10</time><span class="lbv-phase">Broke</span><p>...</p></li>
  <li data-phase="fix"><time>Next day</time><span class="lbv-phase">Fix</span><p>...</p></li>
</ol>
```

- `data-phase`: `normal`, `broke` or `fix`, which sets the dot color. The `lbv-phase` label says the same in words.
- 4–8 events, about 30 words each.

## Rules

- Text at least 12 px on a 375 px phone, controls at least 44 px tall.
- Every SVG gets `role="img"` and an `aria-label` that states what it shows.
- Composite or illustrative stories say so in the text. Numbers that come from a source link to it.
- Only opacity is animated, and nothing is under `prefers-reduced-motion: reduce`.
- Hidden panels and answers print.
- Print shows every step, with the full numbered list.
- A control that is about to be disabled or removed hands keyboard focus on first.

## Folded reference sections

`lb-learner.js` folds `#clouds`, `#numbers`, `#incidents` and `#interview` on lesson pages to the heading and a button. Page HTML does not change: the section gets the class `lb-fold` (plus `lb-folded` while closed) and nothing is wrapped, so section anchors still match.

- A section with an `input`, `select`, `textarea`, `canvas` or `.simctl` stays open. `#lab` is never folded.
- It opens from a link or hash to it or anything inside it, when the learner scrolls or focuses there (`LBLearner.openFold(node)`), and before printing.
- Without JS everything is open. Folding hides on screen only, so print shows all.
