# CabinFit — Global Airline Carry-On Size Checker, Schengen 90/180 & 4×6 Passport Photo Maker

Live URL (Free GitHub Pages): **https://conradhuang.github.io/cabinfit/**

## What's Included
- **52-Airline Carry-On & Personal Item Size Checker** with rotation-aware fitting, cm/in & kg/lb instant conversion, visual SVG gate-sizer overlay, popular suitcase presets, and shareable URLs.
- **52 Programmatic SEO Airline Pages** (`/airlines/<slug>/`) with verified 2026 rules, official links, gate-fee alerts, and `FAQPage` + `BreadcrumbList` JSON-LD.
- **Schengen 90/180-Day Visa Stay Calculator** (`/tools/schengen-90-180-calculator/`) using exact EU rolling 180-day window logic.
- **4×6 Passport & Visa Photo Print Sheet Maker** (`/tools/passport-photo-4x6-maker/`) — 100% browser Canvas API (zero server uploads), 300 DPI JPEG export for 12+ countries.
- **Built-in Free Traffic & Revenue Tracking**: GDPR Consent Mode v2 banner, Google Analytics 4 (`gtag`), Microsoft Clarity, GoatCounter, Google Search Console verification, Google AdSense + auto-generated `ads.txt`, and tracked Travel Affiliate links (Amazon Associates, Travel Insurance, eSIM).
- **Owner Diagnostics Page**: `/tracking-status/` (`noindex, nofollow`).

## Local Build & Verification
```bash
node scripts/build.mjs
node scripts/verify.mjs
```

## Activating Free Traffic Tracking & Monetization (Zero Code Changes)
In your GitHub repository go to **Settings → Secrets and variables → Actions → Variables** and add any of these Repository Variables, then re-run the **Build and Deploy CabinFit** workflow:

| Variable Name | Purpose (100% Free Services) | Example |
| :--- | :--- | :--- |
| `GA4_MEASUREMENT_ID` | Google Analytics 4 traffic & event tracking | `G-XXXXXXXXXX` |
| `CLARITY_PROJECT_ID` | Microsoft Clarity free heatmaps & recordings | `abc123xyz` |
| `GOATCOUNTER_SITE` | GoatCounter free cookieless counter | `cabinfit.goatcounter.com` |
| `GSC_VERIFICATION` | Google Search Console HTML verification token | `google-site-verification-token` |
| `ADSENSE_PUBLISHER_ID` | Activates Google AdSense + writes `/ads.txt` | `ca-pub-1234567890123456` |
| `ADSENSE_SLOT_TOP` / `_MID` / `_BOTTOM` | AdSense Display Ad Slot IDs | `1234567890` |
| `AMAZON_AFFILIATE_TAG` | Tags all Amazon luggage links automatically | `yourtag-20` |
| `AFFILIATE_INSURANCE_URL` | Travel insurance partner affiliate URL | `https://safetywing.com/...` |
| `AFFILIATE_ESIM_URL` | International eSIM affiliate URL | `https://www.airalo.com/...` |
| `SITE_ORIGIN` / `SITE_BASE_PATH` | Set when attaching a custom `.com` domain (`SITE_BASE_PATH=""`) | `https://cabinfit.com` |
