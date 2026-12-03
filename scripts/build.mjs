import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

function loadConfig() {
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, "site.config.json"), "utf8"));
  const env = process.env;
  const rawBasePath =
    env.SITE_BASE_PATH && env.SITE_BASE_PATH.trim() !== ""
      ? env.SITE_BASE_PATH.trim()
      : base.basePath;
  const cleanBasePath = rawBasePath && rawBasePath !== "/" ? "/" + rawBasePath.replace(/^\/+|\/+$/g, "") : "";
  const origin = (env.SITE_ORIGIN && env.SITE_ORIGIN.trim() ? env.SITE_ORIGIN.trim() : base.origin).replace(/\/+$/, "");

  return {
    ...base,
    origin,
    basePath: cleanBasePath,
    contactEmail: env.CONTACT_EMAIL || base.contactEmail,
    tracking: {
      ga4MeasurementId: env.GA4_MEASUREMENT_ID || base.tracking.ga4MeasurementId || "",
      clarityProjectId: env.CLARITY_PROJECT_ID || base.tracking.clarityProjectId || "",
      goatcounterSite: env.GOATCOUNTER_SITE || base.tracking.goatcounterSite || "",
      gscVerification: env.GSC_VERIFICATION || base.tracking.gscVerification || ""
    },
    monetization: {
      adsensePublisherId: env.ADSENSE_PUBLISHER_ID || base.monetization.adsensePublisherId || "",
      adsenseSlots: {
        topBanner: env.ADSENSE_SLOT_TOP || base.monetization.adsenseSlots.topBanner || "",
        midContent: env.ADSENSE_SLOT_MID || base.monetization.adsenseSlots.midContent || "",
        bottomBanner: env.ADSENSE_SLOT_BOTTOM || base.monetization.adsenseSlots.bottomBanner || ""
      },
      amazonAffiliateTag: env.AMAZON_AFFILIATE_TAG || base.monetization.amazonAffiliateTag || "",
      affiliateInsuranceUrl: env.AFFILIATE_INSURANCE_URL || base.monetization.affiliateInsuranceUrl,
      affiliateEsimUrl: env.AFFILIATE_ESIM_URL || base.monetization.affiliateEsimUrl,
      affiliateLuggageUrl: env.AFFILIATE_LUGGAGE_URL || base.monetization.affiliateLuggageUrl,
      proCheckoutUrl: env.PRO_CHECKOUT_URL || base.monetization.proCheckoutUrl || ""
    }
  };
}

const config = loadConfig();
const airlines = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/airlines.json"), "utf8"));
const presets = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/luggage-presets.json"), "utf8"));
const passportSpecs = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/passport-specs.json"), "utf8"));

const bp = config.basePath;
const fullUrl = (p) => `${config.origin}${bp}${p}`;

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cmToInStr(cmArr) {
  return cmArr.map((v) => (v / 2.54).toFixed(1)).join(" × ") + " in";
}

function cmStr(cmArr) {
  return cmArr.join(" × ") + " cm";
}

function kgToLbStr(kg) {
  if (kg == null) return "No published limit";
  return `${kg} kg (${Math.round(kg / 0.45359237)} lbs)`;
}

function writeOut(relPath, content) {
  const dest = path.join(DIST, relPath);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, content, "utf8");
}

function adSlotHtml(slotName) {
  return `
  <div class="ad-slot-wrap" data-ad-slot-name="${slotName}" data-ad-active="false">
    <span class="ad-slot-label">Advertisement</span>
    <div class="ad-slot-box"></div>
  </div>`;
}

function partnerStripHtml(placement) {
  return `
  <section class="partner-strip" aria-labelledby="partner-heading-${placement}">
    <div class="partner-header">
      <div>
        <h2 id="partner-heading-${placement}" class="section-title" style="margin:0;">Travel Essentials Matched to Your Trip</h2>
        <p id="upsell-context-note" class="section-sub" style="margin:4px 0 0;">Avoid gate-check fees, roaming charges, and unexpected medical costs on international flights.</p>
      </div>
      <span class="partner-disclosure">Partner links · <a href="${bp}/affiliate-disclosure/">Affiliate Disclosure</a></span>
    </div>
    <div class="partner-grid">
      <div class="partner-item">
        <div>
          <h3>Universal International Carry-On (55 × 35 × 20 cm)</h3>
          <p>Lightweight cabin spinners engineered to pass strict European &amp; Asian gate sizers without sacrificing packing volume.</p>
        </div>
        <a class="btn btn-secondary btn-sm" href="https://www.amazon.com/s?k=international+carry+on+luggage+21+inch" target="_blank" rel="noopener noreferrer sponsored" data-affiliate-partner="amazon" data-amazon-query="international carry on luggage 21 inch lightweight spinner" data-affiliate-placement="${placement}" data-affiliate-label="Universal Carry-On Luggage">Browse Compliant Bags →</a>
      </div>
      <div class="partner-item">
        <div>
          <h3>Global &amp; Schengen Travel Medical Insurance</h3>
          <p>Instant digital policy letters covering emergency medical care and travel disruptions across 180+ countries.</p>
        </div>
        <a class="btn btn-secondary btn-sm" href="${esc(config.monetization.affiliateInsuranceUrl)}" target="_blank" rel="noopener noreferrer sponsored" data-affiliate-partner="insurance" data-affiliate-placement="${placement}" data-affiliate-label="Travel Medical Insurance">Check Coverage Rates →</a>
      </div>
      <div class="partner-item">
        <div>
          <h3>Instant International eSIM Data</h3>
          <p>Skip airport SIM booths and $10/day carrier roaming fees with regional Europe, Asia, and Global eSIM plans.</p>
        </div>
        <a class="btn btn-secondary btn-sm" href="${esc(config.monetization.affiliateEsimUrl)}" target="_blank" rel="noopener noreferrer sponsored" data-affiliate-partner="esim" data-affiliate-placement="${placement}" data-affiliate-label="International eSIM">Compare eSIM Plans →</a>
      </div>
    </div>
  </section>`;
}

function shareEmbedHtml(canonicalPath, toolTitle) {
  const pageUrl = fullUrl(canonicalPath);
  const embedUrl = `${pageUrl}?embed=1`;
  const iframeSnippet = `<iframe src="${embedUrl}" width="100%" height="760" style="border:1px solid #dfdcdc;border-radius:12px;" loading="lazy" title="${toolTitle}"></iframe><p style="font-size:12px;">Powered by <a href="${pageUrl}" target="_blank" rel="noopener">CabinFit</a></p>`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(toolTitle)}&url=${encodeURIComponent(pageUrl)}`;
  const redditUrl = `https://www.reddit.com/submit?url=${encodeURIComponent(pageUrl)}&title=${encodeURIComponent(toolTitle)}`;
  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`;
  return `
  <section class="share-embed-card" aria-label="Share or embed this free tool">
    <h2 class="section-title" style="margin:0 0 6px;">Share or Embed This Free Calculator</h2>
    <p class="section-sub" style="margin:0 0 12px;">Travel bloggers &amp; trip planners: share this tool or embed an ad-free compact widget on your site with one line of HTML.</p>
    <div class="share-row">
      <button type="button" id="btn-copy-page-url" class="btn btn-secondary btn-sm">Copy Link</button>
      <a class="btn btn-secondary btn-sm" href="${esc(xUrl)}" target="_blank" rel="noopener noreferrer">Share on X</a>
      <a class="btn btn-secondary btn-sm" href="${esc(redditUrl)}" target="_blank" rel="noopener noreferrer">Share on Reddit</a>
      <a class="btn btn-secondary btn-sm" href="${esc(fbUrl)}" target="_blank" rel="noopener noreferrer">Share on Facebook</a>
    </div>
    <label for="embed-code-input" class="sr-only">Embed iframe HTML code</label>
    <div class="embed-code-box">
      <input id="embed-code-input" type="text" readonly value="${esc(iframeSnippet)}" aria-label="Embed iframe HTML code" />
      <button type="button" id="btn-copy-embed" class="btn btn-primary btn-sm">Copy Embed Code</button>
    </div>
  </section>`;
}

function renderLayout({
  title,
  description,
  canonicalPath,
  activeNav = "",
  noindex = false,
  jsonLd = [],
  bodyHtml = "",
  inlineDataScript = ""
}) {
  const canonical = fullUrl(canonicalPath);
  const ogImg = fullUrl("/assets/og-image.png");
  const gscMeta = config.tracking.gscVerification
    ? `<meta name="google-site-verification" content="${esc(config.tracking.gscVerification)}" />`
    : "";
  const adsenseMeta = config.monetization.adsensePublisherId
    ? `<meta name="google-adsense-account" content="${esc(config.monetization.adsensePublisherId)}" />`
    : "";
  const robotsMeta = noindex ? '<meta name="robots" content="noindex, nofollow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />';
  const orgSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: config.siteName,
    url: fullUrl("/"),
    description: config.tagline,
    publisher: {
      "@type": "Organization",
      name: config.siteName,
      url: fullUrl("/"),
      logo: fullUrl("/assets/favicon.svg")
    }
  };
  const allSchemas = noindex ? jsonLd : [orgSchema, ...jsonLd];
  const ldTags = allSchemas
    .map((obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`)
    .join("\n  ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  ${robotsMeta}
  ${gscMeta}
  ${adsenseMeta}
  <meta name="theme-color" content="#12335B" />
  <link rel="canonical" href="${esc(canonical)}" />
  <link rel="icon" type="image/svg+xml" href="${bp}/assets/favicon.svg" />
  <link rel="manifest" href="${bp}/manifest.webmanifest" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${esc(config.siteName)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:image" content="${esc(ogImg)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(ogImg)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="${bp}/assets/main.css" />
  ${ldTags}
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="${bp}/">
        <span class="brand-mark" aria-hidden="true">CF</span>
        <span>${esc(config.siteName)}</span>
      </a>
      <button type="button" id="mobile-nav-toggle" class="nav-toggle" aria-label="Toggle navigation menu" aria-expanded="false" aria-controls="primary-nav">☰</button>
      <nav id="primary-nav" class="nav-links" aria-label="Primary navigation">
        <a href="${bp}/" ${activeNav === "baggage" ? 'aria-current="page"' : ""}>Carry-On Checker</a>
        <a href="${bp}/tools/schengen-90-180-calculator/" ${activeNav === "schengen" ? 'aria-current="page"' : ""}>Schengen 90/180</a>
        <a href="${bp}/tools/passport-photo-4x6-maker/" ${activeNav === "passport" ? 'aria-current="page"' : ""}>4×6 Passport Photo</a>
        <a href="${bp}/about/" ${activeNav === "about" ? 'aria-current="page"' : ""}>About</a>
      </nav>
    </div>
  </header>

  <main class="container">
    ${bodyHtml}
    <p class="embed-attribution">Interactive tool powered by <a href="${esc(canonical)}" target="_blank" rel="noopener">CabinFit</a></p>
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-col">
          <h4>${esc(config.siteName)}</h4>
          <p style="margin:0 0 8px;">Independent, browser-first travel compliance tools verified against official airline and government baggage &amp; visa pages.</p>
          <p style="margin:0;font-size:0.8rem;color:var(--ink-soft);">Data verified: <span class="mono">${esc(config.lastVerifiedDate)}</span></p>
        </div>
        <div class="footer-col">
          <h4>Popular Airlines</h4>
          <ul>
            <li><a href="${bp}/airlines/delta-air-lines/">Delta Carry-On Size</a></li>
            <li><a href="${bp}/airlines/united-airlines/">United Carry-On Size</a></li>
            <li><a href="${bp}/airlines/ryanair/">Ryanair Bag Size</a></li>
            <li><a href="${bp}/airlines/easyjet/">easyJet Cabin Bag</a></li>
            <li><a href="${bp}/airlines/emirates/">Emirates Carry-On</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Free Travel Tools</h4>
          <ul>
            <li><a href="${bp}/">Airline Baggage Size Checker</a></li>
            <li><a href="${bp}/tools/schengen-90-180-calculator/">Schengen 90/180 Calculator</a></li>
            <li><a href="${bp}/tools/passport-photo-4x6-maker/">4×6 Passport Photo Maker</a></li>
            <li><a href="${bp}/data/airlines.json">2026 Airline Data (JSON)</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Trust &amp; Legal</h4>
          <ul>
            <li><a href="${bp}/about/">About CabinFit</a></li>
            <li><a href="${bp}/privacy-policy/">Privacy Policy</a></li>
            <li><a href="${bp}/terms/">Terms of Use</a></li>
            <li><a href="${bp}/affiliate-disclosure/">Affiliate Disclosure</a></li>
            <li><a href="${bp}/contact/">Contact</a></li>
            <li><a href="#" id="manage-cookies-link">Cookie Preferences</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${new Date().getUTCFullYear()} ${esc(config.siteName)}. All calculations run locally in your browser.</span>
        <span>Always confirm final fare allowances directly with your operating carrier before departure.</span>
      </div>
    </div>
  </footer>

  <div id="consent-banner" class="consent-banner" role="dialog" aria-label="Cookie and privacy preferences" hidden>
    <p>We use essential browser storage for your settings and optional cookies for traffic analytics and non-intrusive ads that keep CabinFit free. Read our <a href="${bp}/privacy-policy/">Privacy Policy</a>.</p>
    <div class="consent-actions">
      <button type="button" id="consent-essential" class="consent-btn-essential">Essential Only</button>
      <button type="button" id="consent-accept" class="consent-btn-accept">Accept All</button>
    </div>
  </div>

  <script>window.__SITE_CONFIG__ = ${JSON.stringify({
    siteName: config.siteName,
    origin: config.origin,
    basePath: config.basePath,
    tracking: config.tracking,
    monetization: config.monetization
  })};</script>
  ${inlineDataScript}
  <script src="${bp}/assets/core.js"></script>
  <script src="${bp}/assets/monetization.js"></script>
  <script src="${bp}/assets/app.js"></script>
</body>
</html>`;
}

function checkerWidgetHtml(focusSlug = "") {
  return `
  <section id="baggage-checker-app" data-focus-airline="${esc(focusSlug)}" class="checker-grid" aria-label="Interactive carry-on size checker">
    <div class="panel">
      <div class="control-bar">
        <div class="segmented" role="group" aria-label="Bag allowance type">
          <button type="button" data-mode-btn="carryOn" aria-pressed="true">Overhead Carry-On</button>
          <button type="button" data-mode-btn="personal" aria-pressed="false">Under-Seat Personal</button>
        </div>
        <div class="segmented" role="group" aria-label="Measurement units">
          <button type="button" data-unit-btn="in" aria-pressed="true">Inches / lbs</button>
          <button type="button" data-unit-btn="cm" aria-pressed="false">cm / kg</button>
        </div>
      </div>

      <div class="field" style="margin-bottom:14px;">
        <label for="bag-preset">Quick-Load Popular Suitcase or Backpack</label>
        <select id="bag-preset">
          <option value="">— Enter custom measurements below or choose a model —</option>
        </select>
      </div>

      <div class="form-row">
        <div class="field">
          <label for="bag-height">Height (<span data-unit-label>in</span>)</label>
          <input id="bag-height" type="number" step="0.1" min="1" max="120" value="21.5" />
        </div>
        <div class="field">
          <label for="bag-width">Width (<span data-unit-label>in</span>)</label>
          <input id="bag-width" type="number" step="0.1" min="1" max="120" value="14" />
        </div>
        <div class="field">
          <label for="bag-depth">Depth (<span data-unit-label>in</span>)</label>
          <input id="bag-depth" type="number" step="0.1" min="1" max="120" value="8.5" />
        </div>
      </div>

      <div class="form-row-2" style="align-items:end;">
        <div class="field">
          <label for="bag-weight">Packed Weight — optional (<span data-weight-unit-label>lb</span>)</label>
          <input id="bag-weight" type="number" step="0.5" min="0" max="90" placeholder="e.g. 15" />
        </div>
        <div>
          <button type="button" id="btn-share-bag" class="btn btn-secondary" style="width:100%;">Copy Shareable Link</button>
        </div>
      </div>

      <div class="summary-strip" style="margin-top:18px;margin-bottom:0;">
        <div class="stat-box">
          <div class="stat-label">Airlines Passed</div>
          <div id="stat-pass-count" class="stat-value">--</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Global Fit Rate</div>
          <div id="stat-pass-pct" class="stat-value">--</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Linear (H+W+D)</div>
          <div id="stat-linear-total" class="stat-value">--</div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="field" style="margin-bottom:14px;">
        <label for="sizer-airline-select">Visual Sizer Box Comparison</label>
        <select id="sizer-airline-select"></select>
      </div>
      <div id="focus-verdict-box" style="margin-bottom:14px;padding:12px 14px;background:var(--surface-subtle);border-radius:var(--radius-sm);border:1px solid var(--border);"></div>
      <div class="sizer-stage">
        <div id="sizer-svg-host"></div>
        <p id="sizer-caption" class="sizer-caption"></p>
      </div>
    </div>
  </section>`;
}

// =========================================================
// BUILD PIPELINE
// =========================================================
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, "assets"), { recursive: true });

fs.copyFileSync(path.join(ROOT, "src/styles/main.css"), path.join(DIST, "assets/main.css"));
fs.copyFileSync(path.join(ROOT, "src/scripts/core.js"), path.join(DIST, "assets/core.js"));
fs.copyFileSync(path.join(ROOT, "src/scripts/monetization.js"), path.join(DIST, "assets/monetization.js"));
fs.copyFileSync(path.join(ROOT, "src/scripts/app.js"), path.join(DIST, "assets/app.js"));
fs.copyFileSync(path.join(ROOT, "src/assets/favicon.svg"), path.join(DIST, "assets/favicon.svg"));
fs.copyFileSync(path.join(ROOT, "src/assets/og-image.png"), path.join(DIST, "assets/og-image.png"));

const sitemapUrls = [];
function registerPage(relUrlPath, html, priority = "0.7", includeInSitemap = true) {
  const fileRel = relUrlPath === "/" ? "index.html" : relUrlPath.replace(/^\/+|\/+$/g, "") + "/index.html";
  writeOut(fileRel, html);
  if (includeInSitemap) {
    sitemapUrls.push({ loc: fullUrl(relUrlPath), priority });
  }
}

const airlineDataScript = `<script>window.__AIRLINES__ = ${JSON.stringify(airlines)}; window.__PRESETS__ = ${JSON.stringify(presets)};</script>`;

// 1. HOME PAGE
const homeFaqs = [
  {
    q: "Do airline carry-on dimensions include wheels and handles?",
    a: "Yes. Virtually all airlines measure exterior dimensions from the floor to the top of the retracted handle, including spinner wheels and side pockets. Metal gate sizers enforce exterior measurements."
  },
  {
    q: "What single carry-on size fits almost every airline worldwide?",
    a: "A bag measuring 55 × 35 × 20 cm (21.5 × 13.8 × 7.9 inches) and weighing under 7 kg packed meets the overhead bin rules of more than 90% of global carriers, including strict slim-depth carriers like Ryanair Priority, Korean Air, and Singapore Airlines."
  },
  {
    q: "Why do European and Asian airlines weigh carry-on bags when US airlines usually do not?",
    a: "US legacy carriers (Delta, United, American, Southwest) focus on exterior volume rather than cabin weight. By contrast, European flag carriers (Lufthansa 8 kg, SWISS 8 kg) and Asia-Pacific/Middle East airlines (Emirates, Qatar, EVA Air, Singapore Airlines, AirAsia at 7 kg) routinely weigh cabin bags at check-in or boarding gates."
  },
  {
    q: "Does CabinFit rotate my bag dimensions automatically when checking fit?",
    a: "Yes. CabinFit sorts your bag's three exterior dimensions and compares them against the airline's sorted sizer limits so sideways or flat orientation does not cause false rejections."
  }
];

const homeBody = `
  <section class="hero">
    <p class="hero-kicker">2026 Verified Global Airline Baggage Database</p>
    <h1>Will Your Carry-On Bag Fit? Check ${airlines.length} Airlines Instantly.</h1>
    <p class="hero-sub">Enter your suitcase or backpack exterior dimensions once (including wheels and handles) to compare overhead carry-on and under-seat personal item rules across North America, Europe, Asia-Pacific, and Middle East carriers.</p>
    <div class="hero-meta">
      <span><strong>${airlines.length}</strong> major carriers tracked</span>
      <span>Inches / cm &amp; lbs / kg instant toggle</span>
      <span>100% browser-side · Zero sign-up</span>
    </div>
  </section>

  <aside class="quick-facts" aria-label="2026 Quick Reference Summary">
    <p class="quick-facts-title">2026 Quick Facts · Verified ${esc(config.lastVerifiedDate)}</p>
    <p>A carry-on bag measuring <strong>55 × 35 × 20 cm (21.5 × 13.8 × 7.9 in)</strong> and weighing <strong>7 kg (15.4 lbs) or less</strong> passes over 90% of global overhead limits. For free under-seat personal items on budget carriers (Ryanair, Wizz Air, easyJet, Spirit), keep dimensions within <strong>40 × 25 × 20 cm (15.7 × 9.8 × 7.9 in)</strong>.</p>
  </aside>

  ${adSlotHtml("topBanner")}
  ${checkerWidgetHtml("ryanair")}

  <section class="panel" aria-labelledby="all-airlines-heading">
    <h2 id="all-airlines-heading" class="section-title">All ${airlines.length} Airlines — Live Fit Breakdown</h2>
    <p class="section-sub">Filter by region or search by airline name/IATA code. Click any carrier for its full baggage rule guide.</p>
    <div class="filter-bar">
      <input type="search" id="filter-search" placeholder="Search airline (e.g., Ryanair, Delta, Emirates, ANA)..." aria-label="Search airlines" />
      <select id="filter-region" aria-label="Filter by region">
        <option value="ALL">All Regions</option>
        <option value="North America">North America</option>
        <option value="Europe">Europe</option>
        <option value="Asia-Pacific">Asia-Pacific</option>
        <option value="Middle East">Middle East</option>
        <option value="South America">South America</option>
      </select>
      <select id="filter-fit" aria-label="Filter by fit status">
        <option value="ALL">Show All</option>
        <option value="PASS">Fits Only</option>
        <option value="FAIL">Too Big Only</option>
      </select>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Airline</th>
            <th>Max Dimensions</th>
            <th>Weight Limit</th>
            <th>Status</th>
            <th>Sizer</th>
          </tr>
        </thead>
        <tbody id="airline-results-body"></tbody>
      </table>
    </div>
  </section>

  ${adSlotHtml("midContent")}
  ${partnerStripHtml("home_checker")}
  ${shareEmbedHtml("/", "CabinFit 52-Airline Carry-On Size Checker (2026)")}

  <section class="editorial">
    <article class="prose">
      <h2>How to Measure Your Suitcase So You Never Pay a Gate-Check Fee</h2>
      <p>Gate-check penalties in 2026 range from <strong>$35 USD on US legacy carriers</strong> to <strong>$99 USD on Spirit/Frontier</strong> and <strong>€46–€75 on Ryanair, easyJet, and Wizz Air</strong>. Manufacturers frequently advertise the internal compartment height (e.g., "20-inch spinner") while omitting 2 to 2.5 inches of spinner wheels and top grab handles.</p>
      <h3>3-Step Gate-Proof Measurement Rule</h3>
      <ol>
        <li><strong>Pack the bag first:</strong> Softside bags and travel backpacks bulge 1–2 inches outward once stuffed with laptops and jackets.</li>
        <li><strong>Measure wheel-to-handle:</strong> Stand the suitcase against a wall, place a flat book on top of the retracted handle, and measure straight down to the floor.</li>
        <li><strong>Check the narrowest depth limit on your itinerary:</strong> Multi-leg trips are governed by the strictest carrier. US domestic flights usually allow 23 cm (9 in) depth, while Ryanair, Vueling, Icelandair, Korean Air, and Singapore Airlines cap depth at <strong>20 cm (7.9 in)</strong>.</li>
      </ol>
      <h3>More Free Travel Compliance Tools on CabinFit</h3>
      <ul>
        <li><a href="${bp}/tools/schengen-90-180-calculator/"><strong>Schengen 90/180-Day Visa Stay Calculator</strong></a> — Track rolling 180-day allowances across all 29 Schengen countries and find your earliest safe re-entry date.</li>
        <li><a href="${bp}/tools/passport-photo-4x6-maker/"><strong>Free 4×6 Passport &amp; Visa Photo Print Sheet Maker</strong></a> — Crop and tile US, UK, EU, Canada, Japan, and India passport photos at 300 DPI locally in your browser (zero server upload).</li>
      </ul>
    </article>

    <article class="prose">
      <h2>Frequently Asked Questions</h2>
      <div class="faq-list">
        ${homeFaqs
          .map(
            (f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`
          )
          .join("")}
      </div>
    </article>

    <article class="prose">
      <h2>Browse Individual Airline Baggage Guides (${airlines.length} Carriers)</h2>
      <div class="directory-grid">
        ${airlines
          .map(
            (a) =>
              `<a class="directory-link" href="${bp}/airlines/${a.slug}/"><span>${esc(a.name)}</span><span class="mono" style="color:var(--ink-soft);font-size:0.78rem;">${a.iata}</span></a>`
          )
          .join("")}
      </div>
    </article>
  </section>
`;

registerPage(
  "/",
  renderLayout({
    title: `Airline Carry-On Size Checker (${airlines.length} Airlines, 2026 Rules) | CabinFit`,
    description: `Check whether your carry-on suitcase or personal item fits ${airlines.length} major airlines worldwide. Instant inch/cm converter, visual gate sizer, weight limits, and 2026 fee warnings.`,
    canonicalPath: "/",
    activeNav: "baggage",
    bodyHtml: homeBody,
    inlineDataScript: airlineDataScript,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "CabinFit Airline Carry-On Size Checker",
        url: fullUrl("/"),
        applicationCategory: "TravelApplication",
        operatingSystem: "Any",
        isAccessibleForFree: true,
        dateModified: config.lastVerifiedDate,
        featureList: [
          `Compare carry-on and personal item dimensions across ${airlines.length} global airlines`,
          "Instant inches/cm and lbs/kg conversion",
          "Proportional SVG gate sizer box visualizer",
          "Schengen 90/180-day rolling window visa calculator",
          "300 DPI browser-side 4x6 passport photo print sheet maker"
        ],
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }
      },
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: "2026 Global Airline Carry-On & Personal Item Baggage Size Dataset",
        description: `Verified 2026 overhead carry-on dimensions (cm/in), under-seat personal item limits, weight caps (kg/lb), and basic fare policies for ${airlines.length} major global airlines.`,
        url: fullUrl("/"),
        distribution: {
          "@type": "DataDownload",
          encodingFormat: "application/json",
          contentUrl: fullUrl("/data/airlines.json")
        },
        dateModified: config.lastVerifiedDate,
        creator: { "@type": "Organization", name: config.siteName, url: fullUrl("/") }
      },
      {
        "@context": "https://schema.org",
        "@type": "HowTo",
        name: "How to Check If Your Carry-On Bag Fits an Airline Gate Sizer",
        step: [
          { "@type": "HowToStep", name: "Pack your bag first", text: "Pack clothing and electronics so soft pockets reach realistic exterior depth." },
          { "@type": "HowToStep", name: "Measure exterior wheel-to-handle dimensions", text: "Measure height from floor to top of retracted handle including spinner wheels, plus full width and depth." },
          { "@type": "HowToStep", name: "Enter dimensions into CabinFit", text: "Select inches or cm, toggle Overhead Carry-On or Under-Seat Personal Item, and inspect the live pass/fail status across all 52 airlines." }
        ]
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: homeFaqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a }
        }))
      }
    ]
  }),
  "1.0"
);

// 2. PROGRAMMATIC SEO PAGES: 52 INDIVIDUAL AIRLINE PAGES
for (const a of airlines) {
  const related = airlines.filter((o) => o.region === a.region && o.slug !== a.slug).slice(0, 8);
  const linearCm = a.carryOnCm[0] + a.carryOnCm[1] + a.carryOnCm[2];
  const airlineFaqs = [
    {
      q: `What is the ${a.name} (${a.iata}) carry-on size limit in 2026?`,
      a: `${a.name} allows overhead carry-on bags up to ${cmStr(a.carryOnCm)} (${cmToInStr(a.carryOnCm)}), including wheels and handles, with a weight limit of ${kgToLbStr(a.carryOnKg)}.`
    },
    {
      q: `What is the ${a.name} personal item (under-seat bag) size limit?`,
      a: `${a.name}'s under-seat personal item limit is ${cmStr(a.personalCm)} (${cmToInStr(a.personalCm)}). It must fit completely underneath the seat in front of you.`
    },
    {
      q: `Is an overhead carry-on bag free on ${a.name} Basic Economy fares?`,
      a: a.carryOnIncludedBasic
        ? `Yes. ${a.name} generally includes 1 standard overhead carry-on bag on standard and basic economy tickets, subject to size and weight checks.`
        : `No. On ${a.name}'s lowest Basic/Light fare tiers, only an under-seat personal item (${cmStr(a.personalCm)}) is included for free. Bringing an overhead trolley requires purchasing a bundle or priority add-on.`
    },
    {
      q: `What happens if my bag is too big at the ${a.name} boarding gate?`,
      a: a.gateFeeNote
    }
  ];

  const pageBody = `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="${bp}/">Home</a> / <span>Airlines</span> / <span>${esc(a.name)}</span>
    </nav>

    <section class="hero">
      <p class="hero-kicker">${esc(a.region)} · ${esc(a.type)} Carrier (${esc(a.iata)})</p>
      <h1>${esc(a.name)} Carry-On &amp; Personal Item Size Checker (2026)</h1>
      <p class="hero-sub">Official 2026 cabin baggage limits for ${esc(a.name)}: overhead carry-on <strong>${cmStr(a.carryOnCm)}</strong> (${cmToInStr(a.carryOnCm)}), personal item <strong>${cmStr(a.personalCm)}</strong> (${cmToInStr(a.personalCm)}), weight cap <strong>${kgToLbStr(a.carryOnKg)}</strong>.</p>
    </section>

    <section class="summary-strip" aria-label="${esc(a.name)} official baggage limits">
      <div class="stat-box">
        <div class="stat-label">Overhead Carry-On Max</div>
        <div class="stat-value" style="font-size:1.15rem;">${cmStr(a.carryOnCm)}</div>
        <div class="diff-note mono">${cmToInStr(a.carryOnCm)} · Linear ${linearCm} cm</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Under-Seat Personal Item</div>
        <div class="stat-value" style="font-size:1.15rem;">${cmStr(a.personalCm)}</div>
        <div class="diff-note mono">${cmToInStr(a.personalCm)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Carry-On Weight &amp; Basic Fare</div>
        <div class="stat-value" style="font-size:1.15rem;">${kgToLbStr(a.carryOnKg)}</div>
        <div class="diff-note">${a.carryOnIncludedBasic ? "Included on Basic fares" : "Paid add-on on Basic fares"}</div>
      </div>
    </section>

    ${adSlotHtml("topBanner")}
    ${checkerWidgetHtml(a.slug)}

    <section class="editorial">
      <article class="prose">
        <h2>${esc(a.name)} (${esc(a.iata)}) Baggage Policy Summary &amp; Fee Alert</h2>
        <p>${esc(a.notes)}</p>
        <p><strong>Gate Check Warning:</strong> ${esc(a.gateFeeNote)}</p>
        <div class="table-wrap" style="margin:18px 0;">
          <table class="data-table">
            <thead>
              <tr><th>Allowance Type</th><th>Metric (cm)</th><th>Imperial (in)</th><th>Max Weight</th></tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Overhead Carry-On</strong></td>
                <td class="mono">${cmStr(a.carryOnCm)}</td>
                <td class="mono">${cmToInStr(a.carryOnCm)}</td>
                <td class="mono">${kgToLbStr(a.carryOnKg)}</td>
              </tr>
              <tr>
                <td><strong>Personal Item (Under-Seat)</strong></td>
                <td class="mono">${cmStr(a.personalCm)}</td>
                <td class="mono">${cmToInStr(a.personalCm)}</td>
                <td class="mono">Must fit under seat</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>Verify ticket-specific exceptions on the <a href="${esc(a.policyUrl)}" target="_blank" rel="noopener noreferrer">official ${esc(a.name)} baggage policy page ↗</a> (last reviewed <span class="mono">${esc(config.lastVerifiedDate)}</span>).</p>
      </article>

      ${partnerStripHtml("airline_" + a.slug)}

      <article class="prose">
        <h2>${esc(a.name)} Carry-On FAQs</h2>
        <div class="faq-list">
          ${airlineFaqs.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}
        </div>
      </article>

      <article class="prose">
        <h2>Compare Other ${esc(a.region)} Airlines</h2>
        <div class="directory-grid">
          ${related
            .map(
              (r) =>
                `<a class="directory-link" href="${bp}/airlines/${r.slug}/"><span>${esc(r.name)}</span><span class="mono" style="font-size:0.78rem;color:var(--ink-soft);">${cmStr(r.carryOnCm)}</span></a>`
            )
            .join("")}
        </div>
      </article>
    </section>
  `;

  registerPage(
    `/airlines/${a.slug}/`,
    renderLayout({
      title: `${a.name} (${a.iata}) Carry-On Size Limit & Bag Checker (2026) | CabinFit`,
      description: `Check if your suitcase fits ${a.name} (${a.iata}). 2026 carry-on limit: ${cmStr(a.carryOnCm)} (${cmToInStr(a.carryOnCm)}), personal item ${cmStr(a.personalCm)}, weight ${kgToLbStr(a.carryOnKg)}.`,
      canonicalPath: `/airlines/${a.slug}/`,
      activeNav: "baggage",
      bodyHtml: pageBody,
      inlineDataScript: airlineDataScript,
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: fullUrl("/") },
            { "@type": "ListItem", position: 2, name: `${a.name} Carry-On Size`, item: fullUrl(`/airlines/${a.slug}/`) }
          ]
        },
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: airlineFaqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a }
          }))
        }
      ]
    }),
    "0.8"
  );
}

// 3. SCHENGEN 90/180-DAY CALCULATOR PAGE
const schengenFaqs = [
  {
    q: "How does the Schengen 90/180-day rolling rule work?",
    a: "Non-EU visa-exempt travelers may stay up to 90 days within any rolling 180-day period. On every single day you are in the Schengen Area, border officers look back 180 days (including today) and verify that your total days spent inside Schengen do not exceed 90."
  },
  {
    q: "Do both entry and exit days count toward the 90-day limit?",
    a: "Yes. Both the calendar day you enter the Schengen Zone and the calendar day you depart count as full days of stay. A trip from Friday to Sunday equals 3 Schengen days."
  },
  {
    q: "Which countries are in the Schengen Area in 2026?",
    a: "All 29 Schengen member states: Austria, Belgium, Bulgaria, Croatia, Czechia, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Iceland, Italy, Latvia, Liechtenstein, Lithuania, Luxembourg, Malta, Netherlands, Norway, Poland, Portugal, Romania, Slovakia, Slovenia, Spain, Sweden, and Switzerland. Note that the UK and Ireland are NOT in Schengen."
  },
  {
    q: "Does my 90-day allowance reset automatically on January 1?",
    a: "No. The 180-day window moves forward by one day every day. Days only free up as your older Schengen stays drop out of the trailing 180-day window."
  }
];

const schengenBody = `
  <nav class="breadcrumbs" aria-label="Breadcrumb">
    <a href="${bp}/">Home</a> / <span>Tools</span> / <span>Schengen 90/180 Calculator</span>
  </nav>

  <section class="hero">
    <p class="hero-kicker">EU Rolling Window Visa Planner · 29 Schengen States</p>
    <h1>Schengen 90/180-Day Visa Stay Calculator (2026)</h1>
    <p class="hero-sub">Enter your past and planned European stays to calculate exact days used in the rolling 180-day window, maximum legal stay on your next entry, and earliest safe return date.</p>
  </section>

  ${adSlotHtml("topBanner")}

  <section id="schengen-app" class="checker-grid">
    <div class="panel">
      <div class="control-bar">
        <h2 class="section-title" style="margin:0;">Your Schengen Stays</h2>
        <div style="display:flex;gap:8px;">
          <button type="button" id="btn-add-stay" class="btn btn-primary btn-sm">+ Add Trip</button>
          <button type="button" id="btn-clear-stays" class="btn btn-secondary btn-sm">Clear All</button>
        </div>
      </div>
      <p class="section-sub">Saved privately in your browser only. Entry and exit dates both count as full days.</p>
      <div id="schengen-stays-list" class="stay-list"></div>

      <div class="field" style="margin-top:14px;">
        <label for="schengen-check-date">Reference Check Date (Today or Planned Inspection Date)</label>
        <input id="schengen-check-date" type="date" />
      </div>
    </div>

    <div class="panel">
      <h2 class="section-title">180-Day Rolling Status</h2>
      <div class="summary-strip" style="grid-template-columns:1fr 1fr;">
        <div class="stat-box">
          <div class="stat-label">Days Used (in 180d)</div>
          <div id="schengen-used" class="stat-value">0 / 90</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Days Remaining</div>
          <div id="schengen-remaining" class="stat-value pass">90 days</div>
        </div>
      </div>
      <div class="timeline-bar"><div id="schengen-bar" class="timeline-fill" style="width:0%"></div></div>
      <p class="diff-note mono" style="margin-bottom:12px;">Rolling 180-day window: <span id="schengen-window">--</span></p>
      <p id="schengen-compliance-msg" style="margin:0 0 18px;font-size:0.9rem;"></p>

      <div style="border-top:1px solid var(--border);padding-top:16px;">
        <h3 style="margin:0 0 10px;font-size:1rem;">Next Trip Planners</h3>
        <div class="form-row-2">
          <div class="field">
            <label for="schengen-next-entry">If I enter Schengen on...</label>
            <input id="schengen-next-entry" type="date" />
          </div>
          <div class="field">
            <label for="schengen-target-days">I want a trip of (days)</label>
            <input id="schengen-target-days" type="number" min="1" max="90" value="30" />
          </div>
        </div>
        <p id="schengen-max-stay-out" style="margin:8px 0;font-size:0.9rem;"></p>
        <p id="schengen-earliest-out" style="margin:8px 0 0;font-size:0.9rem;"></p>
      </div>
    </div>
  </section>

  ${partnerStripHtml("schengen_tool")}

  <section class="editorial">
    <article class="prose">
      <h2>Worked Example: Understanding the Rolling 180-Day Rule</h2>
      <p>Suppose you spend <strong>50 days</strong> in Spain from January 10 to February 28, 2026. If you fly back to France on May 1, you have <strong>40 days remaining</strong> (until June 9). However, once July 9 arrives, every single day you spent in January drops off the back of the 180-day window one by one—meaning you can stay continuously without hitting 90 days if your trips are spaced properly.</p>
      <h3>2026 EU Entry/Exit System (EES) Reminder</h3>
      <p>With Europe's automated biometric Entry/Exit System (EES) replacing manual passport stamps, border control software automatically flags even a 1-day overstay. Keep a 2-to-3 day safety buffer in case of flight cancellations or delays.</p>
    </article>

    <article class="prose">
      <h2>Schengen 90/180 Calculator FAQs</h2>
      <div class="faq-list">
        ${schengenFaqs.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}
      </div>
    </article>
  </section>
`;

registerPage(
  "/tools/schengen-90-180-calculator/",
  renderLayout({
    title: "Schengen 90/180-Day Visa Stay Calculator (2026 EU Rolling Window) | CabinFit",
    description: "Free Schengen 90/180-day calculator for 2026. Track rolling 180-day limits across all 29 Schengen countries, calculate max stay on next entry, and find your earliest legal return date.",
    canonicalPath: "/tools/schengen-90-180-calculator/",
    activeNav: "schengen",
    bodyHtml: schengenBody,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "CabinFit Schengen 90/180-Day Calculator",
        url: fullUrl("/tools/schengen-90-180-calculator/"),
        applicationCategory: "TravelApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: schengenFaqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a }
        }))
      }
    ]
  }),
  "0.9"
);

// 4. 4x6 PASSPORT PHOTO PRINT SHEET MAKER PAGE
const passportFaqs = [
  {
    q: "Is my passport photo uploaded to a server?",
    a: "Never. CabinFit crops, scales, and tiles your 300 DPI 4×6 inch sheet entirely inside your own web browser using the HTML5 Canvas API. Your photo never leaves your device."
  },
  {
    q: "How much does it cost to print a 4×6 passport photo sheet at CVS, Walgreens, or Walmart?",
    a: "Standard 4×6 inch photo prints typically cost $0.35 to $0.50 USD at CVS, Walgreens, Walmart, or Target—compared to $16.99 for pharmacy passport photo packages. Make sure to select 'No Cropping / Actual Size' when printing."
  },
  {
    q: "How many passport photos fit on a single 4×6 inch print sheet?",
    a: "US & India 2×2 inch photos fit 6 copies per 4×6 sheet. UK, Schengen EU, Japan, Australia, Taiwan, and South Korea 35×45 mm photos fit 8 copies per 4×6 sheet. Canada 50×70 mm photos fit 4 copies per sheet."
  },
  {
    q: "What lighting and background do I need before using this tool?",
    a: "Stand 2–3 feet in front of a plain white or light neutral wall facing a bright window so there are no shadows behind your head or on your face. Keep a neutral expression with both eyes open and remove glasses."
  }
];

const passportBody = `
  <nav class="breadcrumbs" aria-label="Breadcrumb">
    <a href="${bp}/">Home</a> / <span>Tools</span> / <span>4×6 Passport Photo Maker</span>
  </nav>

  <section class="hero">
    <p class="hero-kicker">100% Browser-Side · Zero Server Upload · 300 DPI Print Ready</p>
    <h1>Free 4×6 Passport &amp; Visa Photo Print Sheet Maker</h1>
    <p class="hero-sub">Crop your portrait to official US, UK, Schengen, Canada, Japan, or India dimensions and tile it onto a 300 DPI 4×6 inch print sheet ready for $0.40 pharmacy printing.</p>
  </section>

  ${adSlotHtml("topBanner")}

  <section id="passport-maker-app" class="panel" style="margin-bottom:24px;">
    <div class="form-row-2" style="margin-bottom:16px;">
      <div class="field">
        <label for="passport-spec-select">1. Select Country &amp; Document Specification</label>
        <select id="passport-spec-select"></select>
      </div>
      <div class="field" style="display:flex;align-items:flex-end;">
        <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;margin-bottom:10px;font-size:0.9rem;color:var(--ink);">
          <input type="checkbox" id="photo-cut-lines" checked style="width:auto;" />
          Include subtle scissor cut lines on 4×6 sheet
        </label>
      </div>
    </div>

    <div id="passport-dropzone" class="dropzone" tabindex="0" role="button" aria-label="Upload portrait photo">
      <input type="file" id="passport-file-input" accept="image/jpeg,image/png,image/webp" hidden />
      <strong>2. Click or drop your portrait photo here (JPG / PNG / WebP)</strong>
      <p style="margin:6px 0 0;font-size:0.86rem;color:var(--ink-muted);">Processed 100% locally in your browser — your face photo is never uploaded to any server.</p>
    </div>

    <div class="slider-group">
      <div class="field">
        <label for="photo-zoom">Zoom</label>
        <input id="photo-zoom" type="range" min="1" max="2.5" step="0.02" value="1.1" />
      </div>
      <div class="field">
        <label for="photo-offset-x">Horizontal Position</label>
        <input id="photo-offset-x" type="range" min="-60" max="60" step="1" value="0" />
      </div>
      <div class="field">
        <label for="photo-offset-y">Vertical Position</label>
        <input id="photo-offset-y" type="range" min="-60" max="60" step="1" value="0" />
      </div>
    </div>

    <div class="photo-workspace">
      <div class="canvas-frame">
        <p style="margin:0 0 8px;font-size:0.82rem;font-weight:700;color:var(--navy);">Single Photo Preview (Align head inside dashed oval)</p>
        <canvas id="crop-preview-canvas"></canvas>
      </div>
      <div class="canvas-frame">
        <p style="margin:0 0 8px;font-size:0.82rem;font-weight:700;color:var(--navy);">4×6 Inch (300 DPI) Printable Sheet Preview</p>
        <canvas id="sheet-preview-canvas"></canvas>
      </div>
    </div>

    <div style="margin-top:18px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;">
      <p id="passport-spec-note" style="margin:0;font-size:0.88rem;color:var(--ink-muted);max-width:66ch;"></p>
      <button type="button" id="btn-download-sheet" class="btn btn-primary">Download 300 DPI 4×6 JPEG</button>
    </div>
  </section>

  ${partnerStripHtml("passport_maker")}

  <section class="editorial">
    <article class="prose">
      <h2>Supported Official Passport &amp; Visa Dimensions</h2>
      <div class="table-wrap" style="margin:14px 0;">
        <table class="data-table">
          <thead><tr><th>Country / Document</th><th>Dimensions</th><th>Background</th></tr></thead>
          <tbody>
            ${passportSpecs
              .map(
                (s) =>
                  `<tr><td><strong>${esc(s.label)}</strong></td><td class="mono">${s.widthMm} × ${s.heightMm} mm</td><td>${esc(s.background)}</td></tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </article>

    <article class="prose">
      <h2>4×6 Passport Photo Print Sheet FAQs</h2>
      <div class="faq-list">
        ${passportFaqs.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}
      </div>
    </article>
  </section>
`;

registerPage(
  "/tools/passport-photo-4x6-maker/",
  renderLayout({
    title: "Free 4×6 Passport & Visa Photo Print Sheet Maker (No Upload, 300 DPI) | CabinFit",
    description: "Create a 300 DPI 4x6 printable passport photo sheet for US (2x2 in), UK, Schengen (35x45 mm), Canada, Japan & India 100% locally in your browser with zero uploads.",
    canonicalPath: "/tools/passport-photo-4x6-maker/",
    activeNav: "passport",
    bodyHtml: passportBody,
    inlineDataScript: `<script>window.__PASSPORT_SPECS__ = ${JSON.stringify(passportSpecs)};</script>`,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "CabinFit 4x6 Passport Photo Print Sheet Maker",
        url: fullUrl("/tools/passport-photo-4x6-maker/"),
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: passportFaqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a }
        }))
      }
    ]
  }),
  "0.9"
);

// 5. LEGAL, TRUST & OWNER DIAGNOSTICS PAGES
const staticPages = [
  {
    path: "/about/",
    nav: "about",
    title: "About CabinFit — Independent Airline Baggage & Visa Compliance Tools",
    desc: "Learn how CabinFit verifies global airline carry-on rules, Schengen 90/180 calculations, and keeps travel tools 100% free and privacy-first.",
    h1: "About CabinFit",
    content: `
      <p>CabinFit builds fast, transparent, browser-first travel compliance utilities so international travelers avoid surprise gate-check penalties, visa overstays, and overpriced pharmacy passport photos.</p>
      <h2>Our Data Verification Methodology</h2>
      <p>Every airline size and weight allowance in our ${airlines.length}-carrier database is cross-checked against official carrier baggage policy pages and linked directly so you can confirm fare-specific rules before flying. Every calculator runs 100% client-side in your browser—we never upload your passport photos or store your travel history on our servers.</p>
      <h2>How CabinFit Stays Free</h2>
      <p>CabinFit is funded by clearly labeled display advertising and affiliate commissions when visitors choose to purchase luggage, travel insurance, or eSIM plans through our partner links. Recommendations never alter our objective baggage dimension calculations.</p>
    `
  },
  {
    path: "/privacy-policy/",
    nav: "",
    title: "Privacy Policy | CabinFit",
    desc: "CabinFit privacy policy covering local browser storage, GDPR/CCPA Consent Mode v2, analytics, and advertising.",
    h1: "Privacy Policy",
    content: `
      <p>Effective Date: ${esc(config.lastVerifiedDate)}</p>
      <h2>1. Local-First Processing</h2>
      <p>All baggage dimension checks, Schengen trip dates, and passport photo crops are processed locally inside your browser. Passport photos are never transmitted to any server.</p>
      <h2>2. Cookies, Consent Mode v2 &amp; Third-Party Services</h2>
      <p>We honor Google Consent Mode v2. By default, advertising and analytics storage remain denied until you grant permission via our consent banner. When accepted, we may use Google Analytics 4, Microsoft Clarity, and Google AdSense to measure aggregate traffic and fund free hosting. You can change your choice anytime using the "Cookie Preferences" link in the footer.</p>
      <h2>3. Your Rights (GDPR &amp; CCPA)</h2>
      <p>Because CabinFit does not maintain user accounts or server databases of personal information, clearing your browser storage removes all saved trip settings immediately. For privacy inquiries, email <a href="mailto:${esc(config.contactEmail)}">${esc(config.contactEmail)}</a>.</p>
    `
  },
  {
    path: "/terms/",
    nav: "",
    title: "Terms of Use | CabinFit",
    desc: "Terms of use and informational disclaimer for CabinFit travel calculators.",
    h1: "Terms of Use",
    content: `
      <p>CabinFit provides airline baggage calculators, Schengen 90/180-day stay estimators, and passport photo layout tools for general planning purposes only.</p>
      <h2>No Legal or Carrier Guarantee</h2>
      <p>Airlines frequently revise fare bundles, aircraft bin dimensions, and weight enforcement policies without advance notice, and immigration officers make final entry determinations. Always verify final rules with your operating airline and official government consulates before traveling.</p>
    `
  },
  {
    path: "/affiliate-disclosure/",
    nav: "",
    title: "Affiliate Disclosure | CabinFit",
    desc: "FTC-compliant affiliate marketing disclosure for CabinFit.",
    h1: "Affiliate Disclosure",
    content: `
      <p>In accordance with FTC guidelines, please assume that links to luggage retailers (including Amazon Associates), travel medical insurance providers, and eSIM providers on CabinFit may be affiliate links.</p>
      <p>If you click a partner link and make a qualifying purchase, CabinFit may earn a small commission at <strong>no additional cost to you</strong>. Affiliate partnerships never influence our airline dimension data or pass/fail verdicts.</p>
    `
  },
  {
    path: "/contact/",
    nav: "",
    title: "Contact & Policy Corrections | CabinFit",
    desc: "Report an updated airline baggage policy or reach the CabinFit team.",
    h1: "Contact CabinFit",
    content: `
      <p>Spotted an airline that just changed its carry-on dimensions or weight limit? Help fellow travelers by sending us the official carrier policy link.</p>
      <p><strong>Email:</strong> <a href="mailto:${esc(config.contactEmail)}">${esc(config.contactEmail)}</a></p>
      <p>Please include the airline name, fare tier, updated dimensions/weight, and official airline URL.</p>
    `
  }
];

for (const sp of staticPages) {
  registerPage(
    sp.path,
    renderLayout({
      title: sp.title,
      description: sp.desc,
      canonicalPath: sp.path,
      activeNav: sp.nav,
      bodyHtml: `
        <section class="hero">
          <h1>${esc(sp.h1)}</h1>
        </section>
        <article class="prose" style="margin-bottom:36px;">${sp.content}</article>
      `
    }),
    "0.4"
  );
}

// 6. OWNER TRACKING & MONETIZATION DIAGNOSTICS PAGE (noindex)
const trackingBody = `
  <section class="hero">
    <p class="hero-kicker">Site Owner Diagnostics · Noindex</p>
    <h1>CabinFit Traffic &amp; Revenue Tracking Status</h1>
    <p class="hero-sub">Verify your free Google Analytics 4, Microsoft Clarity, GoatCounter, Search Console, Google AdSense, and Affiliate configuration in real time.</p>
  </section>

  <section id="tracking-status-app" class="panel" style="margin-bottom:24px;">
    <h2 class="section-title">Active Environment Configuration</h2>
    <div class="table-wrap" style="margin-bottom:20px;">
      <table class="data-table">
        <thead><tr><th>Service</th><th>Configured Value</th><th>Status</th></tr></thead>
        <tbody id="status-config-rows"></tbody>
      </table>
    </div>

    <div class="control-bar">
      <h2 class="section-title" style="margin:0;">Local Event Telemetry Log</h2>
      <div style="display:flex;gap:8px;">
        <button type="button" id="btn-fire-test-events" class="btn btn-primary btn-sm">Fire Test Events</button>
        <button type="button" id="btn-clear-event-log" class="btn btn-secondary btn-sm">Clear Log</button>
      </div>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>Timestamp (UTC)</th><th>Event Name</th><th>Page Path</th><th>Parameters</th></tr></thead>
        <tbody id="status-event-log"></tbody>
      </table>
    </div>
  </section>
`;

registerPage(
  "/tracking-status/",
  renderLayout({
    title: "Tracking & Monetization Diagnostics | CabinFit",
    description: "Owner diagnostics dashboard for analytics and monetization tags.",
    canonicalPath: "/tracking-status/",
    noindex: true,
    bodyHtml: trackingBody
  }),
  "0.1",
  false
);

// 7. 404 PAGE
writeOut(
  "404.html",
  renderLayout({
    title: "Page Not Found | CabinFit",
    description: "The requested CabinFit page could not be found.",
    canonicalPath: "/404.html",
    noindex: true,
    bodyHtml: `
      <section class="hero">
        <h1>404 — Page Not Found</h1>
        <p class="hero-sub">That airline or tool URL does not exist. Jump back to our live carry-on size checker.</p>
        <div style="margin-top:20px;"><a class="btn btn-primary" href="${bp}/">Return to CabinFit Home</a></div>
      </section>
    `
  })
);

// 8. SITEMAP.XML, ROBOTS.TXT, ADS.TXT, .NOJEKYLL
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) =>
      `  <url>\n    <loc>${esc(u.loc)}</loc>\n    <lastmod>${config.lastVerifiedDate}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`
  )
  .join("\n")}
</urlset>
`;
writeOut("sitemap.xml", sitemapXml);

const robotsTxt = `User-agent: *
Allow: /
Disallow: ${bp}/tracking-status/

# Explicitly welcome major search & AI citation crawlers
User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Applebot
Allow: /

Sitemap: ${fullUrl("/sitemap.xml")}
# LLM / AI Citation Directory: ${fullUrl("/llms.txt")}
`;
writeOut("robots.txt", robotsTxt);

// Public machine-readable dataset (earns citations & backlinks)
writeOut(
  "data/airlines.json",
  JSON.stringify(
    {
      source: config.siteName,
      url: fullUrl("/"),
      lastVerified: config.lastVerifiedDate,
      count: airlines.length,
      airlines
    },
    null,
    2
  )
);

// PWA Web Manifest
writeOut(
  "manifest.webmanifest",
  JSON.stringify(
    {
      name: `${config.siteName} — Airline Baggage & Travel Tools`,
      short_name: config.siteName,
      start_url: `${bp}/`,
      display: "standalone",
      background_color: "#F8F7F4",
      theme_color: "#12335B",
      icons: [{ src: `${bp}/assets/favicon.svg`, sizes: "any", type: "image/svg+xml" }]
    },
    null,
    2
  )
);

// GEO / AI Search Discovery Files: llms.txt & llms-full.txt
const llmsTxt = `# ${config.siteName}

> Independent, browser-first international travel compliance tools verified against official airline and government baggage & visa policies (Last verified: ${config.lastVerifiedDate}).

## Core Interactive Tools
- [Airline Carry-On & Personal Item Size Checker (${airlines.length} Airlines)](${fullUrl("/")}): Compare exterior bag dimensions (cm/in) and weight (kg/lb) across ${airlines.length} global airlines with proportional SVG gate-sizer overlay.
- [Schengen 90/180-Day Visa Stay Calculator](${fullUrl("/tools/schengen-90-180-calculator/")}): Exact EU rolling 180-day window calculator covering all 29 Schengen member states, max consecutive stay, and earliest safe return date.
- [4x6 Passport & Visa Photo Print Sheet Maker](${fullUrl("/tools/passport-photo-4x6-maker/")}): 100% browser-side 300 DPI 4x6 printable sheet maker for US, UK, Schengen, Canada, Japan, Australia, India, China, Taiwan, South Korea & Singapore (zero server upload).

## Machine-Readable Data & Full Reference
- [Full Airline Baggage Table & Travel Rules (llms-full.txt)](${fullUrl("/llms-full.txt")})
- [Verified 2026 Global Airline Baggage JSON Dataset](${fullUrl("/data/airlines.json")})
- [XML Sitemap](${fullUrl("/sitemap.xml")})

## Key 2026 Quick Facts
- Universal Carry-On Size (fits 90%+ global carriers): 55 x 35 x 20 cm (21.5 x 13.8 x 7.9 in), <= 7 kg packed.
- Strict Budget Under-Seat Personal Item (Ryanair/Wizz/easyJet/Spirit): 40 x 25 x 20 cm (15.7 x 9.8 x 7.9 in).
- Schengen Rule: Maximum 90 days in any rolling 180-day period across 29 Schengen states; both entry and exit days count as full days.

## Embeddable Widget
Any tool page supports \`?embed=1\` for clean iframe embedding with attribution back to ${fullUrl("/")}.
`;
writeOut("llms.txt", llmsTxt);

const airlineMdRows = airlines
  .map(
    (a) =>
      `| ${a.name} (${a.iata}) | ${a.region} | ${cmStr(a.carryOnCm)} (${cmToInStr(a.carryOnCm)}) | ${kgToLbStr(a.carryOnKg)} | ${cmStr(a.personalCm)} | ${a.carryOnIncludedBasic ? "Yes" : "Paid add-on"} | ${fullUrl(`/airlines/${a.slug}/`)} |`
  )
  .join("\n");

const llmsFullTxt = `# ${config.siteName} — Complete 2026 Verified Reference (llms-full.txt)

Last Verified: ${config.lastVerifiedDate}
Canonical URL: ${fullUrl("/")}
JSON Dataset: ${fullUrl("/data/airlines.json")}

## 1. Global Airline Carry-On & Personal Item Limits (${airlines.length} Airlines)

| Airline (IATA) | Region | Max Carry-On | Weight Cap | Personal Item | Basic Fare Carry-On | Guide URL |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
${airlineMdRows}

## 2. Schengen 90/180-Day Visa Stay Rule (2026)
- Tool URL: ${fullUrl("/tools/schengen-90-180-calculator/")}
- Member States (29): Austria, Belgium, Bulgaria, Croatia, Czechia, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Iceland, Italy, Latvia, Liechtenstein, Lithuania, Luxembourg, Malta, Netherlands, Norway, Poland, Portugal, Romania, Slovakia, Slovenia, Spain, Sweden, Switzerland.
- Counting Method: Inclusive entry and exit days within a trailing 180-day window ending on each day of presence.

## 3. Official Passport & Visa Photo Specs (4x6 Sheet Tiling at 300 DPI)
- Tool URL: ${fullUrl("/tools/passport-photo-4x6-maker/")}
${passportSpecs.map((s) => `- **${s.label}**: ${s.widthMm} x ${s.heightMm} mm · Background: ${s.background} · ${s.notes}`).join("\n")}
`;
writeOut("llms-full.txt", llmsFullTxt);

const pubClean = config.monetization.adsensePublisherId.replace(/^ca-/, "");
const adsTxt = pubClean
  ? `google.com, ${pubClean}, DIRECT, f08c47fec0942fa0\n`
  : `# Replace pub-XXXXXXXXXXXXXXXX with your Google AdSense publisher ID via GitHub Repo Variable ADSENSE_PUBLISHER_ID\n# google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0\n`;
writeOut("ads.txt", adsTxt);
writeOut(".nojekyll", "");

console.log(`[CabinFit] Built ${sitemapUrls.length} indexed pages + llms.txt/llms-full.txt/data/manifest/robots/ads.txt into ${DIST}`);
