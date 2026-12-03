import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

const core = require(path.join(ROOT, "src/scripts/core.js"));
const airlines = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/airlines.json"), "utf8"));

// 1. Unit-test baggage fit math (including rotation awareness & weight)
{
  // 55x35x20 cm bag fits Ryanair Priority (55x40x20 cm, 10 kg) even if rotated as 20x55x35
  const pass = core.evaluateBagFit([20, 55, 35], 8, [55, 40, 20], 10);
  assert.equal(pass.fits, true, "Rotated 55x35x20 bag should fit 55x40x20");
  assert.equal(pass.sizeFits, true);
  assert.equal(pass.weightFits, true);

  // 56x36x23 cm US bag exceeds Ryanair 20 cm depth limit
  const failDepth = core.evaluateBagFit([56, 36, 23], 8, [55, 40, 20], 10);
  assert.equal(failDepth.fits, false, "23 cm depth must fail Ryanair 20 cm limit");
  assert.equal(failDepth.sizeFits, false);
  assert.ok(failDepth.maxExcessCm >= 2.9);

  // Dimensions fit Emirates (55x38x22) but 9 kg fails 7 kg cap
  const failWt = core.evaluateBagFit([54, 36, 20], 9, [55, 38, 22], 7);
  assert.equal(failWt.fits, false);
  assert.equal(failWt.sizeFits, true);
  assert.equal(failWt.weightFits, false);
  assert.equal(failWt.weightExcessKg, 2);
}

// 2. Unit-test Schengen 90/180 rolling window math
{
  // Official worked example: Jan 10 to Feb 28, 2026 = 50 inclusive days (22 in Jan + 28 in Feb)
  const stays = [{ entry: "2026-01-10", exit: "2026-02-28" }];
  const res = core.evaluateSchengenStays(stays, "2026-05-01");
  assert.equal(res.usedDays, 50, "Jan 10–Feb 28 must be 50 inclusive days");
  assert.equal(res.remainingDays, 40);
  assert.equal(res.compliant, true);

  // Entering May 1 with 50 days used -> max consecutive stay is 40 days (leaving June 9)
  const maxRes = core.computeMaxStayFromEntry(stays, "2026-05-01");
  assert.equal(maxRes.maxConsecutiveDays, 40);
  assert.equal(maxRes.lastLegalExitIso, "2026-06-09");

  // Full 90-day consecutive stay Jan 1–Mar 31 (2026 non-leap: 31+28+31 = 90)
  const fullStay = [{ entry: "2026-01-01", exit: "2026-03-31" }];
  const checkFull = core.evaluateSchengenStays(fullStay, "2026-03-31");
  assert.equal(checkFull.usedDays, 90);
  assert.equal(checkFull.remainingDays, 0);
  assert.equal(checkFull.compliant, true);

  // Earliest entry for another 10-day trip must wait until Jan 1 drops out (180 days later: June 30)
  const earliest = core.computeEarliestEntryForDuration(fullStay, 10, "2026-04-01");
  assert.equal(earliest.earliestEntryIso, "2026-06-30");
}

// 3. Unit-test 4x6 passport sheet layout math
{
  const us = core.computeSheetLayout(50.8, 50.8, 300);
  assert.equal(us.count, 6, "US 2x2 in must tile 6 photos on 4x6 sheet");
  const eu = core.computeSheetLayout(35, 45, 300);
  assert.equal(eu.count, 8, "EU/UK 35x45 mm must tile 8 photos on 4x6 sheet");
  const ca = core.computeSheetLayout(50, 70, 300);
  assert.equal(ca.count, 4, "Canada 50x70 mm must tile 4 photos on 4x6 sheet");
}

// 4. Audit dataset & built HTML output
assert.ok(airlines.length >= 50, `Expected >= 50 airlines, got ${airlines.length}`);
const slugs = new Set(airlines.map((a) => a.slug));
assert.equal(slugs.size, airlines.length, "Airline slugs must be unique");

function walkHtml(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkHtml(p));
    else if (entry.name.endsWith(".html")) out.push(p);
  }
  return out;
}

const htmlFiles = walkHtml(DIST);
assert.ok(htmlFiles.length >= 58, `Expected >= 58 HTML files, got ${htmlFiles.length}`);

const seenTitles = new Set();
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const rel = path.relative(DIST, file);

  const titleMatch = /<title>([^<]+)<\/title>/.exec(html);
  assert.ok(titleMatch, `Missing <title> in ${rel}`);
  assert.ok(!seenTitles.has(titleMatch[1]), `Duplicate <title> "${titleMatch[1]}" in ${rel}`);
  seenTitles.add(titleMatch[1]);

  assert.ok(/<meta name="description" content="[^"]{30,}"/.test(html), `Weak/missing meta description in ${rel}`);
  const h1Count = (html.match(/<h1[\s>]/g) || []).length;
  assert.equal(h1Count, 1, `Expected exactly 1 <h1> in ${rel}, got ${h1Count}`);
  assert.ok(html.includes('rel="canonical"'), `Missing canonical link in ${rel}`);
  assert.ok(html.includes("monetization.js"), `Missing monetization.js in ${rel}`);
  assert.ok(html.includes('id="consent-banner"'), `Missing consent banner in ${rel}`);
  const expectedCss = process.env.SITE_BASE_PATH === "/" ? 'href="/assets/main.css"' : `href="${(process.env.SITE_BASE_PATH && process.env.SITE_BASE_PATH.trim()) || "/cabinfit"}/assets/main.css"`;
  assert.ok(html.includes(expectedCss), `Missing expected stylesheet ${expectedCss} in ${rel}`);
  assert.ok(html.includes('property="og:image"'), `Missing og:image in ${rel}`);
  assert.ok(html.includes('name="twitter:card" content="summary_large_image"'), `Missing summary_large_image card in ${rel}`);
  assert.ok(html.includes('id="mobile-nav-toggle"'), `Missing mobile nav toggle in ${rel}`);

  // Validate JSON-LD blocks
  const ldRegex = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let m;
  while ((m = ldRegex.exec(html)) !== null) {
    assert.doesNotThrow(() => JSON.parse(m[1]), `Invalid JSON-LD in ${rel}`);
  }
}

for (const reqFile of [
  "sitemap.xml",
  "robots.txt",
  "ads.txt",
  "llms.txt",
  "llms-full.txt",
  "manifest.webmanifest",
  "data/airlines.json",
  ".nojekyll",
  "404.html",
  "assets/main.css",
  "assets/core.js",
  "assets/app.js",
  "assets/monetization.js",
  "assets/favicon.svg",
  "assets/og-image.png"
]) {
  assert.ok(fs.existsSync(path.join(DIST, reqFile)), `Missing required output file: ${reqFile}`);
}

const robots = fs.readFileSync(path.join(DIST, "robots.txt"), "utf8");
assert.ok(robots.includes("OAI-SearchBot") && robots.includes("PerplexityBot") && robots.includes("llms.txt"), "robots.txt missing AI search crawler directives");
assert.doesNotThrow(() => JSON.parse(fs.readFileSync(path.join(DIST, "data/airlines.json"), "utf8")), "Invalid data/airlines.json");
assert.doesNotThrow(() => JSON.parse(fs.readFileSync(path.join(DIST, "manifest.webmanifest"), "utf8")), "Invalid manifest.webmanifest");

const sitemap = fs.readFileSync(path.join(DIST, "sitemap.xml"), "utf8");
assert.ok(sitemap.includes("/airlines/ryanair/"), "sitemap missing ryanair page");
assert.ok(sitemap.includes("/tools/schengen-90-180-calculator/"), "sitemap missing schengen page");
assert.ok(!sitemap.includes("/tracking-status/"), "noindex tracking-status must not be in sitemap");

console.log(`[CabinFit] Verification PASSED: ${htmlFiles.length} HTML pages audited, all math, SEO, GEO (llms.txt) & mobile invariants verified.`);
