#!/usr/bin/env node
// Mobile Lighthouse check of the home page and the three pilot lessons.
// Usage: node scripts/lighthouse.mjs <built-site-dir>
// Each page gets RUNS runs, one at a time and page by page in turn, so one busy
// moment on the machine cannot take down every run of the same page. The median
// is compared with MIN. Accessibility and best practices fail the check.
// Performance depends on how busy the machine is, so it only warns.
// One failing accessibility audit (low contrast, say) still scores about 97, so
// an accessibility audit that fails in most runs of a page fails the check too.
// Set CHROME_PATH if Chrome is not installed in the usual place.
import { execFile } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import zlib from "node:zlib";

const VERSION = "13.9.1";
const RUNS = 3;
const MIN = 90;
const PAGES = [
  "index",
  "storage-04-delta-lake-log",
  "engines-06-managed-spark",
  "genai-01-vector-indexes",
];
const CATEGORIES = [
  ["performance", false],
  ["accessibility", true],
  ["best-practices", true],
];
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".mp4": "video/mp4",
};

const site = process.argv[2];
if (!site) {
  console.error("usage: node scripts/lighthouse.mjs <built-site-dir>");
  process.exit(2);
}

// The built site is flat, and GitHub Pages serves text with gzip.
const server = http.createServer((req, res) => {
  const name = path.basename(req.url.split("?")[0]) || "index.html";
  let body;
  try {
    body = readFileSync(path.join(site, name));
  } catch {
    res.writeHead(404).end();
    return;
  }
  const type = TYPES[path.extname(name)] || "application/octet-stream";
  const headers = { "content-type": type };
  if (/^(text|application\/json|image\/svg)/.test(type)) {
    body = zlib.gzipSync(body);
    headers["content-encoding"] = "gzip";
  }
  res.writeHead(200, headers).end(body);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;
const tmp = mkdtempSync(path.join(os.tmpdir(), "lighthouse-"));
const run = promisify(execFile);

async function audit(page) {
  const out = path.join(tmp, "report.json");
  rmSync(out, { force: true });
  await run(
    "npx",
    [
      "--yes",
      `lighthouse@${VERSION}`,
      `${base}/${page}.html`,
      `--only-categories=${CATEGORIES.map(([id]) => id).join(",")}`,
      "--chrome-flags=--headless=new",
      "--output=json",
      `--output-path=${out}`,
      "--quiet",
    ],
    { timeout: 180_000, maxBuffer: 16 * 1024 * 1024 },
  );
  const report = JSON.parse(readFileSync(out, "utf8"));
  if (report.runtimeError) throw new Error(report.runtimeError.message);
  return report;
}

// A crashed or half-finished run is tried once more; twice in a row is a failure.
async function scores(page) {
  for (let attempt = 1; ; attempt++) {
    try {
      const report = await audit(page);
      const got = {};
      for (const [id] of CATEGORIES) {
        const score = report.categories[id].score;
        if (score === null) throw new Error(`no ${id} score`);
        got[id] = Math.round(score * 100);
      }
      got.tbt = Math.round(report.audits["total-blocking-time"].numericValue);
      const failing = (id) =>
        report.categories[id].auditRefs
          .filter((ref) => ref.weight && report.audits[ref.id].score === 0)
          .map((ref) => ref.id);
      got.a11y = failing("accessibility");
      got.other = failing("best-practices");
      return got;
    } catch (error) {
      if (attempt === 2) throw new Error(`${page}: ${error.message}`);
      console.log(`${page}: run failed, trying again`);
    }
  }
}

const results = new Map(PAGES.map((page) => [page, []]));
try {
  for (let i = 1; i <= RUNS; i++) {
    for (const page of PAGES) {
      const got = await scores(page);
      results.get(page).push(got);
      console.log(
        `run ${i}/${RUNS} ${page}: ${CATEGORIES.map(([id]) => `${id} ${got[id]}`).join(", ")} (blocking time ${got.tbt} ms)`,
      );
    }
  }
} finally {
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}

const report = (level, message) =>
  console.log(
    process.env.GITHUB_ACTIONS === "true"
      ? `::${level}::${message}`
      : `${level.toUpperCase()} ${message}`,
  );
const table = [
  `| Page | ${CATEGORIES.map(([id]) => id).join(" | ")} |`,
  `|---|${CATEGORIES.map(() => "---|").join("")}`,
];
let failed = false;
for (const [page, runs] of results) {
  const cells = CATEGORIES.map(([id, blocks]) => {
    const all = runs.map((r) => r[id]);
    const median = [...all].sort((a, b) => a - b)[Math.floor(RUNS / 2)];
    if (median < MIN) {
      const message = `${page}: ${id} median ${median} is below ${MIN} (runs ${all.join(", ")})`;
      if (blocks) failed = true;
      report(blocks ? "error" : "warning", message);
    }
    return `${median} (${all.join(", ")})`;
  });
  table.push(`| ${page} | ${cells.join(" | ")} |`);
  const audits = [...new Set(runs.flatMap((r) => [...r.a11y, ...r.other]))];
  for (const id of audits) {
    if (runs.filter((r) => r.a11y.includes(id)).length > RUNS / 2) {
      failed = true;
      report("error", `${page}: accessibility audit "${id}" fails`);
    }
  }
  if (audits.length) console.log(`${page}: audits with findings: ${audits.join(", ")}`);
}

const summary = `Lighthouse ${VERSION}, mobile, median of ${RUNS} (all runs)\n\n${table.join("\n")}\n`;
console.log(`\n${summary}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
console.log(failed ? "Lighthouse check failed" : "Lighthouse check passed");
process.exit(failed ? 1 : 0);
