(function () {
  const CONSENT_KEY = "cabinfit_consent_v2";
  const LOG_KEY = "cabinfit_event_log_v1";
  const MAX_EVENTS = 40;

  const cfg = window.__SITE_CONFIG__ || {
    tracking: {},
    monetization: {},
    basePath: ""
  };

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = window.gtag || gtag;

  // Google Consent Mode v2: default denied until visitor chooses
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
    functionality_storage: "granted",
    security_storage: "granted",
    wait_for_update: 500
  });

  function readConsent() {
    try {
      const raw = localStorage.getItem(CONSENT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveConsent(state) {
    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ ...state, updatedAt: new Date().toISOString() }));
    } catch {
      // ignore storage errors
    }
  }

  function appendEventLog(name, params) {
    try {
      const raw = localStorage.getItem(LOG_KEY);
      const list = raw ? JSON.parse(raw) : [];
      list.unshift({
        ts: new Date().toISOString(),
        event: name,
        path: window.location.pathname,
        params: params || {}
      });
      localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(0, MAX_EVENTS)));
    } catch {
      // ignore storage errors
    }
  }

  function trackEvent(name, params) {
    const payload = { ...(params || {}), page_path: window.location.pathname };
    appendEventLog(name, payload);
    if (cfg.tracking && cfg.tracking.ga4MeasurementId && typeof window.gtag === "function") {
      window.gtag("event", name, payload);
    }
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      window.goatcounter.count({
        path: "event/" + name,
        title: name,
        event: true
      });
    }
  }

  let scriptsLoaded = { ga4: false, clarity: false, goatcounter: false, adsense: false };

  function loadGA4() {
    const id = cfg.tracking && cfg.tracking.ga4MeasurementId;
    if (!id || scriptsLoaded.ga4) return;
    scriptsLoaded.ga4 = true;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    document.head.appendChild(s);
    gtag("js", new Date());
    gtag("config", id, { anonymize_ip: true });
  }

  function loadClarity() {
    const id = cfg.tracking && cfg.tracking.clarityProjectId;
    if (!id || scriptsLoaded.clarity) return;
    scriptsLoaded.clarity = true;
    (function (c, l, a, r, i, t, y) {
      c[a] =
        c[a] ||
        function () {
          (c[a].q = c[a].q || []).push(arguments);
        };
      t = l.createElement(r);
      t.async = 1;
      t.src = "https://www.clarity.ms/tag/" + i;
      y = l.getElementsByTagName(r)[0];
      y.parentNode.insertBefore(t, y);
    })(window, document, "clarity", "script", id);
  }

  function loadGoatCounter() {
    const site = cfg.tracking && cfg.tracking.goatcounterSite;
    if (!site || scriptsLoaded.goatcounter) return;
    scriptsLoaded.goatcounter = true;
    const s = document.createElement("script");
    s.async = true;
    s.dataset.goatcounter = "https://" + site.replace(/^https?:\/\//, "").replace(/\/+$/, "") + "/count";
    s.src = "//gc.zgo.at/count.js";
    document.head.appendChild(s);
  }

  function activateAdSense() {
    const pub = cfg.monetization && cfg.monetization.adsensePublisherId;
    const slots = document.querySelectorAll(".ad-slot-wrap");
    if (!pub) {
      slots.forEach((el) => el.setAttribute("data-ad-active", "false"));
      return;
    }
    if (!scriptsLoaded.adsense) {
      scriptsLoaded.adsense = true;
      const s = document.createElement("script");
      s.async = true;
      s.crossOrigin = "anonymous";
      s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(pub);
      document.head.appendChild(s);
    }
    slots.forEach((wrap) => {
      const slotName = wrap.getAttribute("data-ad-slot-name");
      const slotId = cfg.monetization.adsenseSlots && cfg.monetization.adsenseSlots[slotName];
      wrap.setAttribute("data-ad-active", "true");
      const box = wrap.querySelector(".ad-slot-box");
      if (box && !box.querySelector("ins.adsbygoogle")) {
        const ins = document.createElement("ins");
        ins.className = "adsbygoogle";
        ins.style.display = "block";
        ins.setAttribute("data-ad-client", pub);
        if (slotId) ins.setAttribute("data-ad-slot", slotId);
        ins.setAttribute("data-ad-format", "auto");
        ins.setAttribute("data-full-width-responsive", "true");
        box.innerHTML = "";
        box.appendChild(ins);
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch {
          // AdSense initializes asynchronously
        }
      }
    });
  }

  function applyConsent(choice) {
    const granted = choice && choice.analytics ? "granted" : "denied";
    const adsGranted = choice && choice.ads ? "granted" : "denied";
    gtag("consent", "update", {
      ad_storage: adsGranted,
      ad_user_data: adsGranted,
      ad_personalization: adsGranted,
      analytics_storage: granted
    });
    // GoatCounter is cookieless privacy analytics
    loadGoatCounter();
    if (choice && choice.analytics) {
      loadGA4();
      loadClarity();
    }
    if (choice && choice.ads) {
      activateAdSense();
    }
  }

  function buildAmazonUrl(query) {
    const tag = cfg.monetization && cfg.monetization.amazonAffiliateTag;
    const base = "https://www.amazon.com/s?k=" + encodeURIComponent(query);
    return tag ? base + "&tag=" + encodeURIComponent(tag) : base;
  }

  function appendUtm(url, campaign, content) {
    if (!url) return "#";
    try {
      const u = new URL(url);
      if (!u.searchParams.has("utm_source")) u.searchParams.set("utm_source", "cabinfit");
      if (!u.searchParams.has("utm_medium")) u.searchParams.set("utm_medium", "affiliate_tool");
      if (campaign && !u.searchParams.has("utm_campaign")) u.searchParams.set("utm_campaign", campaign);
      if (content && !u.searchParams.has("utm_content")) u.searchParams.set("utm_content", content);
      return u.toString();
    } catch {
      return url;
    }
  }

  function hydrateAffiliateLinks() {
    document.querySelectorAll("[data-affiliate-partner]").forEach((link) => {
      const partner = link.getAttribute("data-affiliate-partner");
      const query = link.getAttribute("data-amazon-query");
      const placement = link.getAttribute("data-affiliate-placement") || "inline";
      if (partner === "amazon" && query) {
        link.setAttribute("href", buildAmazonUrl(query));
      } else if (partner === "insurance" && cfg.monetization.affiliateInsuranceUrl) {
        link.setAttribute("href", appendUtm(cfg.monetization.affiliateInsuranceUrl, "travel_insurance", placement));
      } else if (partner === "esim" && cfg.monetization.affiliateEsimUrl) {
        link.setAttribute("href", appendUtm(cfg.monetization.affiliateEsimUrl, "travel_esim", placement));
      } else if (partner === "luggage" && cfg.monetization.affiliateLuggageUrl) {
        const tag = cfg.monetization.amazonAffiliateTag;
        let href = cfg.monetization.affiliateLuggageUrl;
        if (tag && href.includes("amazon.com") && !href.includes("tag=")) {
          href += (href.includes("?") ? "&" : "?") + "tag=" + encodeURIComponent(tag);
        }
        link.setAttribute("href", href);
      }

      if (!link.dataset.affBound) {
        link.dataset.affBound = "1";
        link.addEventListener("click", () => {
          trackEvent("affiliate_click", {
            partner,
            placement,
            label: link.getAttribute("data-affiliate-label") || link.textContent.trim().slice(0, 60)
          });
        });
      }
    });
  }

  function initConsentBanner() {
    const existing = readConsent();
    const banner = document.getElementById("consent-banner");
    if (existing) {
      applyConsent(existing);
      if (banner) banner.hidden = true;
      return;
    }
    // Load privacy-first cookieless counter immediately if configured
    loadGoatCounter();
    if (!banner) return;
    banner.hidden = false;

    const acceptBtn = document.getElementById("consent-accept");
    const essentialBtn = document.getElementById("consent-essential");
    if (acceptBtn) {
      acceptBtn.addEventListener("click", () => {
        const choice = { analytics: true, ads: true };
        saveConsent(choice);
        applyConsent(choice);
        banner.hidden = true;
        trackEvent("consent_updated", { mode: "accept_all" });
      });
    }
    if (essentialBtn) {
      essentialBtn.addEventListener("click", () => {
        const choice = { analytics: false, ads: false };
        saveConsent(choice);
        applyConsent(choice);
        banner.hidden = true;
        trackEvent("consent_updated", { mode: "essential_only" });
      });
    }
  }

  function initTrackingStatusPage() {
    const root = document.getElementById("tracking-status-app");
    if (!root) return;

    const rows = [
      ["Google Analytics 4 (GA4)", cfg.tracking.ga4MeasurementId || "Not set (set GA4_MEASUREMENT_ID repo var)", Boolean(cfg.tracking.ga4MeasurementId)],
      ["Microsoft Clarity (Free Heatmaps)", cfg.tracking.clarityProjectId || "Not set (set CLARITY_PROJECT_ID repo var)", Boolean(cfg.tracking.clarityProjectId)],
      ["GoatCounter (Free Cookieless Analytics)", cfg.tracking.goatcounterSite || "Not set (set GOATCOUNTER_SITE repo var)", Boolean(cfg.tracking.goatcounterSite)],
      ["Google Search Console Verification", cfg.tracking.gscVerification ? "Meta tag active" : "Not set (set GSC_VERIFICATION repo var)", Boolean(cfg.tracking.gscVerification)],
      ["Google AdSense Publisher ID", cfg.monetization.adsensePublisherId || "Not set (set ADSENSE_PUBLISHER_ID repo var)", Boolean(cfg.monetization.adsensePublisherId)],
      ["Amazon Associates Affiliate Tag", cfg.monetization.amazonAffiliateTag || "Not set (set AMAZON_AFFILIATE_TAG repo var)", Boolean(cfg.monetization.amazonAffiliateTag)]
    ];

    const tbody = document.getElementById("status-config-rows");
    if (tbody) {
      tbody.innerHTML = rows
        .map(
          ([label, val, ok]) =>
            `<tr><td><strong>${label}</strong></td><td class="mono">${val}</td><td><span class="badge ${ok ? "badge-pass" : "badge-warn"}">${ok ? "Active" : "Pending ID"}</span></td></tr>`
        )
        .join("");
    }

    function renderLogs() {
      const logBody = document.getElementById("status-event-log");
      if (!logBody) return;
      let list = [];
      try {
        list = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
      } catch {
        list = [];
      }
      if (!list.length) {
        logBody.innerHTML = '<tr><td colspan="4">No events logged yet. Use any calculator or click "Fire Test Events" above.</td></tr>';
        return;
      }
      logBody.innerHTML = list
        .map(
          (item) =>
            `<tr><td class="mono">${item.ts.replace("T", " ").slice(0, 19)}</td><td><strong>${item.event}</strong></td><td class="mono">${item.path}</td><td class="mono">${JSON.stringify(item.params)}</td></tr>`
        )
        .join("");
    }

    renderLogs();
    const testBtn = document.getElementById("btn-fire-test-events");
    if (testBtn) {
      testBtn.addEventListener("click", () => {
        const allowRemote = new URLSearchParams(window.location.search).get("debug") === "1";
        if (allowRemote) {
          trackEvent("tool_calculated", { tool: "diagnostics_check", sample: true });
          trackEvent("affiliate_click", { partner: "amazon", placement: "diagnostics_test" });
        } else {
          appendEventLog("local_diagnostics_check", { note: "Local only. Append ?debug=1 to send to GA4." });
        }
        renderLogs();
      });
    }
    const clearBtn = document.getElementById("btn-clear-event-log");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        localStorage.removeItem(LOG_KEY);
        renderLogs();
      });
    }
  }

  window.CabinFitTracking = {
    trackEvent,
    buildAmazonUrl,
    hydrateAffiliateLinks,
    openConsent: function () {
      localStorage.removeItem(CONSENT_KEY);
      initConsentBanner();
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    initConsentBanner();
    hydrateAffiliateLinks();
    initTrackingStatusPage();
    const manageLink = document.getElementById("manage-cookies-link");
    if (manageLink) {
      manageLink.addEventListener("click", (e) => {
        e.preventDefault();
        window.CabinFitTracking.openConsent();
      });
    }
  });
})();
