(function () {
  const core = window.CabinFitCore;
  const tracking = window.CabinFitTracking || {
    trackEvent: function () {},
    buildAmazonUrl: function (q) {
      return "https://www.amazon.com/s?k=" + encodeURIComponent(q);
    },
    hydrateAffiliateLinks: function () {}
  };

  function showToast(msg) {
    let el = document.getElementById("cabinfit-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "cabinfit-toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("visible");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("visible"), 2400);
  }

  /* =========================================================
     1. AIRLINE CARRY-ON & PERSONAL ITEM SIZE CHECKER
     ========================================================= */
  function initBaggageChecker() {
    const root = document.getElementById("baggage-checker-app");
    if (!root) return;

    const airlines = window.__AIRLINES__ || [];
    const presets = window.__PRESETS__ || [];
    const basePath = (window.__SITE_CONFIG__ && window.__SITE_CONFIG__.basePath) || "";
    const focusSlug = root.getAttribute("data-focus-airline") || "";

    const state = {
      unit: "in",
      weightUnit: "lb",
      mode: "carryOn", // carryOn | personal
      h: 21.5,
      w: 14,
      d: 8.5,
      weight: "",
      region: "ALL",
      fitFilter: "ALL",
      query: "",
      selectedAirlineSlug: focusSlug || (airlines[0] ? airlines[0].slug : "")
    };

    // Hydrate from URL query params if present
    const params = new URLSearchParams(window.location.search);
    if (params.get("u") === "cm" || params.get("u") === "in") {
      state.unit = params.get("u");
      state.weightUnit = state.unit === "cm" ? "kg" : "lb";
    }
    if (params.get("h")) state.h = Number(params.get("h")) || state.h;
    if (params.get("w")) state.w = Number(params.get("w")) || state.w;
    if (params.get("d")) state.d = Number(params.get("d")) || state.d;
    if (params.get("wt")) state.weight = params.get("wt");
    if (params.get("m") === "personal") state.mode = "personal";

    const hInput = document.getElementById("bag-height");
    const wInput = document.getElementById("bag-width");
    const dInput = document.getElementById("bag-depth");
    const wtInput = document.getElementById("bag-weight");
    const presetSel = document.getElementById("bag-preset");
    const regionSel = document.getElementById("filter-region");
    const fitSel = document.getElementById("filter-fit");
    const searchInput = document.getElementById("filter-search");
    const compareAirlineSel = document.getElementById("sizer-airline-select");

    if (presetSel && presets.length) {
      presets.forEach((p) => {
        const opt = document.createElement("option");
        opt.value = p.id;
        opt.textContent = p.name;
        presetSel.appendChild(opt);
      });
    }

    if (compareAirlineSel && airlines.length) {
      airlines.forEach((a) => {
        const opt = document.createElement("option");
        opt.value = a.slug;
        opt.textContent = `${a.name} (${a.iata})`;
        compareAirlineSel.appendChild(opt);
      });
      compareAirlineSel.value = state.selectedAirlineSlug;
    }

    function syncInputs() {
      if (hInput) hInput.value = Number(state.h).toFixed(1).replace(/\.0$/, "");
      if (wInput) wInput.value = Number(state.w).toFixed(1).replace(/\.0$/, "");
      if (dInput) dInput.value = Number(state.d).toFixed(1).replace(/\.0$/, "");
      if (wtInput) wtInput.value = state.weight;

      document.querySelectorAll("[data-unit-label]").forEach((el) => {
        el.textContent = state.unit;
      });
      document.querySelectorAll("[data-weight-unit-label]").forEach((el) => {
        el.textContent = state.weightUnit;
      });
      document.querySelectorAll("[data-unit-btn]").forEach((btn) => {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-unit-btn") === state.unit ? "true" : "false");
      });
      document.querySelectorAll("[data-mode-btn]").forEach((btn) => {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-mode-btn") === state.mode ? "true" : "false");
      });
    }

    function renderSizerSvg(airline, bagCm, bagKg) {
      const svgHost = document.getElementById("sizer-svg-host");
      const caption = document.getElementById("sizer-caption");
      const verdictBox = document.getElementById("focus-verdict-box");
      if (!svgHost || !airline) return;

      const limitCm = state.mode === "personal" ? airline.personalCm : airline.carryOnCm;
      const limitKg = state.mode === "personal" ? null : airline.carryOnKg;
      const evalRes = core.evaluateBagFit(bagCm, bagKg, limitCm, limitKg);

      // Proportional 2D front + side elevation SVG
      const scale = 2.6; // px per cm
      const limH = evalRes.sortedLimit[0] * scale;
      const limW = evalRes.sortedLimit[1] * scale;
      const limD = evalRes.sortedLimit[2] * scale;

      const bagH = evalRes.sortedBag[0] * scale;
      const bagW = evalRes.sortedBag[1] * scale;
      const bagD = evalRes.sortedBag[2] * scale;

      const maxH = Math.max(limH, bagH, 120) + 54;
      const frontX = 42;
      const sideX = frontX + Math.max(limW, bagW) + 64;
      const totalW = Math.max(380, sideX + Math.max(limD, bagD) + 52);
      const baseY = maxH - 22;

      const fillCol = evalRes.fits ? "rgba(15, 118, 110, 0.22)" : "rgba(185, 28, 28, 0.22)";
      const strokeCol = evalRes.fits ? "#0f766e" : "#b91c1c";

      svgHost.innerHTML = `
        <svg viewBox="0 0 ${Math.round(totalW)} ${Math.round(maxH + 14)}" width="100%" height="215" role="img" aria-label="Proportional comparison of your bag against ${airline.name} sizer">
          <!-- Front View -->
          <text x="${frontX}" y="14" font-size="11" font-family="DM Mono, monospace" fill="#526071">FRONT VIEW (H × W)</text>
          <rect x="${frontX}" y="${baseY - bagH}" width="${bagW}" height="${bagH}" rx="6" fill="${fillCol}" stroke="${strokeCol}" stroke-width="2" />
          <rect x="${frontX}" y="${baseY - limH}" width="${limW}" height="${limH}" rx="4" fill="none" stroke="#12335b" stroke-width="2" stroke-dasharray="6 4" />
          <text x="${frontX}" y="${baseY + 14}" font-size="10.5" font-family="DM Mono, monospace" fill="#12335b">Limit: ${core.formatDim([evalRes.sortedLimit[0], evalRes.sortedLimit[1]], state.unit)}</text>

          <!-- Side View -->
          <text x="${sideX}" y="14" font-size="11" font-family="DM Mono, monospace" fill="#526071">SIDE DEPTH (H × D)</text>
          <rect x="${sideX}" y="${baseY - bagH}" width="${bagD}" height="${bagH}" rx="5" fill="${fillCol}" stroke="${strokeCol}" stroke-width="2" />
          <rect x="${sideX}" y="${baseY - limH}" width="${limD}" height="${limH}" rx="4" fill="none" stroke="#12335b" stroke-width="2" stroke-dasharray="6 4" />
          <text x="${sideX}" y="${baseY + 14}" font-size="10.5" font-family="DM Mono, monospace" fill="#12335b">Depth: ${core.fromCm(evalRes.sortedLimit[2], state.unit).toFixed(state.unit === "in" ? 1 : 0)} ${state.unit}</text>
        </svg>
      `;

      if (caption) {
        const modeLabel = state.mode === "personal" ? "Personal Item (Under-Seat)" : "Overhead Carry-On";
        const diffSummary = evalRes.fits
          ? `Your bag fits ${airline.name}'s ${modeLabel} limit (${core.formatDim(limitCm, state.unit)}).`
          : !evalRes.sizeFits
            ? `Oversized by ${core.fromCm(evalRes.maxExcessCm, state.unit).toFixed(1)} ${state.unit} against ${airline.name}'s ${modeLabel} sizer (${core.formatDim(limitCm, state.unit)}).`
            : `Dimensions fit, but weight exceeds ${airline.name}'s ${core.formatWeight(limitKg, state.weightUnit)} cap by ${core.fromKg(evalRes.weightExcessKg, state.weightUnit).toFixed(1)} ${state.weightUnit}.`;
        caption.textContent = diffSummary;
      }

      if (verdictBox) {
        verdictBox.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
            <strong>${airline.name} (${airline.iata}) — ${state.mode === "personal" ? "Under-Seat Personal Item" : "Overhead Carry-On"}</strong>
            <span class="badge ${evalRes.fits ? (evalRes.status === "tight" ? "badge-warn" : "badge-pass") : "badge-fail"}">
              ${evalRes.fits ? (evalRes.status === "tight" ? "Tight Fit" : "Fits Within Limit") : "Exceeds Limit"}
            </span>
          </div>
          <p style="margin:0;font-size:0.86rem;color:var(--ink-muted);">${airline.gateFeeNote}</p>
        `;
      }
    }

    function render() {
      const bagCm = [core.toCm(state.h, state.unit), core.toCm(state.w, state.unit), core.toCm(state.d, state.unit)];
      const bagKg = core.toKg(state.weight, state.weightUnit);

      let passCount = 0;
      let failCount = 0;
      const evaluated = airlines.map((a) => {
        const limitCm = state.mode === "personal" ? a.personalCm : a.carryOnCm;
        const limitKg = state.mode === "personal" ? null : a.carryOnKg;
        const result = core.evaluateBagFit(bagCm, bagKg, limitCm, limitKg);
        if (result.fits) passCount++;
        else failCount++;
        return { airline: a, limitCm, limitKg, result };
      });

      const pct = airlines.length ? Math.round((passCount / airlines.length) * 100) : 0;
      const statPass = document.getElementById("stat-pass-count");
      const statPct = document.getElementById("stat-pass-pct");
      const statLinear = document.getElementById("stat-linear-total");

      if (statPass) statPass.textContent = `${passCount} / ${airlines.length}`;
      if (statPct) {
        statPct.textContent = `${pct}%`;
        statPct.className = "stat-value " + (pct >= 80 ? "pass" : pct >= 50 ? "warn" : "fail");
      }
      if (statLinear) {
        const linearCm = bagCm[0] + bagCm[1] + bagCm[2];
        const linearVal = core.fromCm(linearCm, state.unit);
        statLinear.textContent = `${linearVal.toFixed(1)} ${state.unit}`;
      }

      // Update focused airline sizer SVG
      const focused = airlines.find((a) => a.slug === state.selectedAirlineSlug) || airlines[0];
      renderSizerSvg(focused, bagCm, bagKg);

      // Update contextual "bag too big" recommendation message
      const upsellBanner = document.getElementById("upsell-context-note");
      if (upsellBanner) {
        if (failCount > 10) {
          upsellBanner.textContent = `Your current dimensions exceed ${failCount} global airlines. Consider a universal 55 × 35 × 20 cm (21.5 × 14 × 8 in) cabin bag to avoid $35–$99 gate-check fees.`;
        } else {
          upsellBanner.textContent = `Your bag fits ${pct}% of tracked global airlines. Keep it protected on international trips with compliant travel gear, eSIM data, and medical coverage.`;
        }
      }

      // Render table rows (if table exists on page)
      const tbody = document.getElementById("airline-results-body");
      if (tbody) {
        const q = state.query.trim().toLowerCase();
        const filtered = evaluated.filter(({ airline, result }) => {
          if (state.region !== "ALL" && airline.region !== state.region) return false;
          if (state.fitFilter === "PASS" && !result.fits) return false;
          if (state.fitFilter === "FAIL" && result.fits) return false;
          if (q && !airline.name.toLowerCase().includes(q) && !airline.iata.toLowerCase().includes(q)) return false;
          return true;
        });

        if (!filtered.length) {
          tbody.innerHTML = '<tr><td colspan="5">No airlines match your current search or filter.</td></tr>';
        } else {
          tbody.innerHTML = filtered
            .map(({ airline, limitCm, limitKg, result }) => {
              const badgeCls = result.fits ? (result.status === "tight" ? "badge-warn" : "badge-pass") : "badge-fail";
              const badgeTxt = result.fits ? (result.status === "tight" ? "Tight Fit" : "Fits") : "Too Big";
              let detail = "";
              if (!result.sizeFits) {
                detail = `+${core.fromCm(result.maxExcessCm, state.unit).toFixed(1)} ${state.unit} over on one side`;
              } else if (!result.weightFits) {
                detail = `+${core.fromKg(result.weightExcessKg, state.weightUnit).toFixed(1)} ${state.weightUnit} overweight`;
              } else if (state.mode === "carryOn" && !airline.carryOnIncludedBasic) {
                detail = "Paid add-on on Basic fares";
              }
              return `
                <tr>
                  <td>
                    <a class="airline-name-cell" href="${basePath}/airlines/${airline.slug}/">
                      <span class="airline-code">${airline.iata}</span>${airline.name}
                    </a>
                    <span class="diff-note">${airline.region} · ${airline.type}</span>
                  </td>
                  <td class="mono">${core.formatDim(limitCm, state.unit)}</td>
                  <td class="mono">${core.formatWeight(limitKg, state.weightUnit)}</td>
                  <td>
                    <span class="badge ${badgeCls}">${badgeTxt}</span>
                    ${detail ? `<span class="diff-note">${detail}</span>` : ""}
                  </td>
                  <td>
                    <button type="button" class="btn btn-secondary btn-sm" data-inspect-slug="${airline.slug}">Visualize</button>
                  </td>
                </tr>
              `;
            })
            .join("");

          tbody.querySelectorAll("[data-inspect-slug]").forEach((btn) => {
            btn.addEventListener("click", () => {
              state.selectedAirlineSlug = btn.getAttribute("data-inspect-slug");
              if (compareAirlineSel) compareAirlineSel.value = state.selectedAirlineSlug;
              render();
              const stage = document.getElementById("sizer-svg-host");
              if (stage) stage.scrollIntoView({ behavior: "smooth", block: "center" });
            });
          });
        }
      }
    }

    function onInputChanged(trackName) {
      state.h = Number(hInput.value) || 0;
      state.w = Number(wInput.value) || 0;
      state.d = Number(dInput.value) || 0;
      state.weight = wtInput ? wtInput.value : "";
      render();
      if (trackName) {
        tracking.trackEvent(trackName, {
          unit: state.unit,
          mode: state.mode,
          airline: state.selectedAirlineSlug
        });
      }
    }

    [hInput, wInput, dInput, wtInput].forEach((inp) => {
      if (inp) {
        inp.addEventListener("input", () => onInputChanged());
        inp.addEventListener("change", () => onInputChanged("tool_calculated"));
      }
    });

    document.querySelectorAll("[data-unit-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("data-unit-btn");
        if (next === state.unit) return;
        const hCm = core.toCm(state.h, state.unit);
        const wCm = core.toCm(state.w, state.unit);
        const dCm = core.toCm(state.d, state.unit);
        const wtKg = core.toKg(state.weight, state.weightUnit);
        state.unit = next;
        state.weightUnit = next === "cm" ? "kg" : "lb";
        state.h = Number(core.fromCm(hCm, next).toFixed(1));
        state.w = Number(core.fromCm(wCm, next).toFixed(1));
        state.d = Number(core.fromCm(dCm, next).toFixed(1));
        state.weight = wtKg != null ? Number(core.fromKg(wtKg, state.weightUnit).toFixed(1)).toString() : "";
        syncInputs();
        render();
      });
    });

    document.querySelectorAll("[data-mode-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mode = btn.getAttribute("data-mode-btn");
        syncInputs();
        render();
        tracking.trackEvent("tool_calculated", { mode: state.mode });
      });
    });

    if (presetSel) {
      presetSel.addEventListener("change", () => {
        const found = presets.find((p) => p.id === presetSel.value);
        if (!found) return;
        state.h = Number(core.fromCm(found.cm[0], state.unit).toFixed(1));
        state.w = Number(core.fromCm(found.cm[1], state.unit).toFixed(1));
        state.d = Number(core.fromCm(found.cm[2], state.unit).toFixed(1));
        syncInputs();
        render();
        tracking.trackEvent("preset_selected", { preset: found.id });
        showToast("Loaded preset: " + found.name);
      });
    }

    if (compareAirlineSel) {
      compareAirlineSel.addEventListener("change", () => {
        state.selectedAirlineSlug = compareAirlineSel.value;
        render();
      });
    }
    if (regionSel) {
      regionSel.addEventListener("change", () => {
        state.region = regionSel.value;
        render();
      });
    }
    if (fitSel) {
      fitSel.addEventListener("change", () => {
        state.fitFilter = fitSel.value;
        render();
      });
    }
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.query = searchInput.value;
        render();
      });
    }

    const shareBtn = document.getElementById("btn-share-bag");
    if (shareBtn) {
      shareBtn.addEventListener("click", () => {
        const u = new URL(window.location.href);
        u.searchParams.set("h", state.h);
        u.searchParams.set("w", state.w);
        u.searchParams.set("d", state.d);
        u.searchParams.set("u", state.unit);
        u.searchParams.set("m", state.mode);
        if (state.weight) u.searchParams.set("wt", state.weight);
        else u.searchParams.delete("wt");
        navigator.clipboard?.writeText(u.toString()).catch(() => {});
        window.history.replaceState({}, "", u.toString());
        showToast("Shareable link copied to clipboard!");
        tracking.trackEvent("share_link_copied", { tool: "baggage_checker" });
      });
    }

    syncInputs();
    render();
  }

  /* =========================================================
     2. SCHENGEN 90/180-DAY VISA STAY CALCULATOR
     ========================================================= */
  function initSchengenCalculator() {
    const root = document.getElementById("schengen-app");
    if (!root) return;

    const STORAGE_KEY = "cabinfit_schengen_stays_v1";
    const todayIso = new Date().toISOString().slice(0, 10);

    let stays = [];
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(saved) && saved.length) stays = saved;
    } catch {
      stays = [];
    }
    if (!stays.length) {
      // Helpful default realistic trip so user sees live math immediately
      const d = new Date();
      const end = new Date(d.getTime() - 20 * 86400000).toISOString().slice(0, 10);
      const start = new Date(d.getTime() - 45 * 86400000).toISOString().slice(0, 10);
      stays = [{ entry: start, exit: end, label: "Previous Europe Trip" }];
    }

    const listEl = document.getElementById("schengen-stays-list");
    const checkDateInput = document.getElementById("schengen-check-date");
    const nextEntryInput = document.getElementById("schengen-next-entry");
    const targetDaysInput = document.getElementById("schengen-target-days");

    if (checkDateInput) checkDateInput.value = todayIso;
    if (nextEntryInput) nextEntryInput.value = todayIso;

    function persist() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stays));
      } catch {
        // ignore
      }
    }

    function renderStays() {
      if (!listEl) return;
      listEl.innerHTML = stays
        .map((s, idx) => {
          const sMs = core.parseIsoDateUtc(s.entry);
          const eMs = core.parseIsoDateUtc(s.exit);
          const days = sMs != null && eMs != null && eMs >= sMs ? Math.round((eMs - sMs) / 86400000) + 1 : 0;
          return `
            <div class="stay-row">
              <div class="field">
                <label for="stay-in-${idx}">Entry Date</label>
                <input id="stay-in-${idx}" type="date" value="${s.entry}" data-stay-idx="${idx}" data-stay-field="entry" />
              </div>
              <div class="field">
                <label for="stay-out-${idx}">Exit Date</label>
                <input id="stay-out-${idx}" type="date" value="${s.exit}" data-stay-idx="${idx}" data-stay-field="exit" />
              </div>
              <div class="mono" style="padding-bottom:10px;font-weight:700;color:var(--navy);">${days}d</div>
              <button type="button" class="btn btn-secondary btn-sm" data-remove-stay="${idx}" style="margin-bottom:2px;">Remove</button>
            </div>
          `;
        })
        .join("");

      listEl.querySelectorAll("input[data-stay-idx]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const i = Number(inp.getAttribute("data-stay-idx"));
          const f = inp.getAttribute("data-stay-field");
          stays[i][f] = inp.value;
          persist();
          renderStays();
          compute();
          tracking.trackEvent("schengen_calculated", { stayCount: stays.length });
        });
      });

      listEl.querySelectorAll("[data-remove-stay]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.getAttribute("data-remove-stay"));
          stays.splice(i, 1);
          persist();
          renderStays();
          compute();
        });
      });
    }

    function compute() {
      const checkDate = checkDateInput ? checkDateInput.value : todayIso;
      const res = core.evaluateSchengenStays(stays, checkDate);
      if (!res) return;

      const usedEl = document.getElementById("schengen-used");
      const remEl = document.getElementById("schengen-remaining");
      const winEl = document.getElementById("schengen-window");
      const barEl = document.getElementById("schengen-bar");
      const statusEl = document.getElementById("schengen-compliance-msg");

      if (usedEl) usedEl.textContent = `${res.usedDays} / 90`;
      if (remEl) {
        remEl.textContent = `${res.remainingDays} days`;
        remEl.className = "stat-value " + (res.remainingDays > 20 ? "pass" : res.remainingDays > 0 ? "warn" : "fail");
      }
      if (winEl) winEl.textContent = `${res.windowStartIso} → ${res.windowEndIso}`;
      if (barEl) {
        const pct = Math.min(100, Math.round((res.usedDays / 90) * 100));
        barEl.style.width = pct + "%";
        barEl.className = "timeline-fill " + (res.usedDays > 90 ? "fail" : res.usedDays >= 75 ? "warn" : "");
      }
      if (statusEl) {
        statusEl.innerHTML = res.compliant
          ? `<span class="badge badge-pass">Compliant</span> You are within the 90-day limit across every rolling 180-day window.`
          : `<span class="badge badge-fail">Overstay Risk</span> First 90-day limit breach detected on <strong class="mono">${res.firstViolationIso || checkDate}</strong>.`;
      }

      // Max stay planner
      const nextEntry = nextEntryInput ? nextEntryInput.value : todayIso;
      const maxRes = core.computeMaxStayFromEntry(stays, nextEntry);
      const maxOut = document.getElementById("schengen-max-stay-out");
      if (maxOut && maxRes) {
        maxOut.innerHTML =
          maxRes.maxConsecutiveDays > 0
            ? `Entering on <strong class="mono">${maxRes.entryDateIso}</strong>, you can stay up to <strong class="mono">${maxRes.maxConsecutiveDays} days</strong> (leave on or before <strong class="mono">${maxRes.lastLegalExitIso}</strong>).`
            : `You have <strong>0 days available</strong> on <span class="mono">${maxRes.entryDateIso}</span>. Use the earliest-entry planner below.`;
      }

      // Earliest entry for target days
      const targetDays = targetDaysInput ? Number(targetDaysInput.value) || 14 : 14;
      const earliest = core.computeEarliestEntryForDuration(stays, targetDays, checkDate);
      const earliestOut = document.getElementById("schengen-earliest-out");
      if (earliestOut && earliest) {
        earliestOut.innerHTML = `For a <strong>${earliest.targetDays}-day trip</strong>, your earliest safe entry date is <strong class="mono">${earliest.earliestEntryIso}</strong> (exiting <strong class="mono">${earliest.exitDateIso}</strong>).`;
      }
    }

    const addBtn = document.getElementById("btn-add-stay");
    if (addBtn) {
      addBtn.addEventListener("click", () => {
        stays.push({ entry: todayIso, exit: todayIso });
        persist();
        renderStays();
        compute();
      });
    }

    const clearBtn = document.getElementById("btn-clear-stays");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        stays = [];
        persist();
        renderStays();
        compute();
      });
    }

    [checkDateInput, nextEntryInput, targetDaysInput].forEach((inp) => {
      if (inp) inp.addEventListener("change", compute);
    });

    renderStays();
    compute();
  }

  /* =========================================================
     3. 4x6 PASSPORT PHOTO PRINT SHEET MAKER (100% LOCAL CANVAS)
     ========================================================= */
  function initPassportPhotoMaker() {
    const root = document.getElementById("passport-maker-app");
    if (!root) return;

    const specs = window.__PASSPORT_SPECS__ || [];
    const specSel = document.getElementById("passport-spec-select");
    const fileInput = document.getElementById("passport-file-input");
    const dropzone = document.getElementById("passport-dropzone");
    const zoomSlider = document.getElementById("photo-zoom");
    const offsetXSlider = document.getElementById("photo-offset-x");
    const offsetYSlider = document.getElementById("photo-offset-y");
    const cropCanvas = document.getElementById("crop-preview-canvas");
    const sheetCanvas = document.getElementById("sheet-preview-canvas");
    const specNoteEl = document.getElementById("passport-spec-note");
    const cutLinesCheck = document.getElementById("photo-cut-lines");

    if (specSel && specs.length) {
      specs.forEach((sp) => {
        const opt = document.createElement("option");
        opt.value = sp.id;
        opt.textContent = sp.label;
        specSel.appendChild(opt);
      });
    }

    let loadedImage = null;

    function currentSpec() {
      return specs.find((s) => s.id === (specSel && specSel.value)) || specs[0];
    }

    function drawPlaceholderPortrait(ctx, w, h) {
      ctx.fillStyle = "#f4f4f2";
      ctx.fillRect(0, 0, w, h);
      // Clean minimalist silhouette guide when no photo uploaded yet
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.37, Math.min(w, h) * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.86, Math.min(w, h) * 0.36, Math.min(w, h) * 0.28, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#475569";
      ctx.font = "600 18px Plus Jakarta Sans, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Upload your photo above", w * 0.5, h * 0.94);
    }

    function renderCanvases() {
      const sp = currentSpec();
      if (!sp || !cropCanvas || !sheetCanvas) return;

      const layout = core.computeSheetLayout(sp.widthMm, sp.heightMm, 300);
      if (specNoteEl) {
        specNoteEl.textContent = `${sp.notes} Layout: ${layout.count} photos (${layout.cols} × ${layout.rows}) on one 4×6 in (1800 × 1200 px, 300 DPI) print sheet.`;
      }

      // 1. Render single cropped photo at 300 DPI
      const singleW = Math.round((sp.widthMm / 25.4) * 300);
      const singleH = Math.round((sp.heightMm / 25.4) * 300);
      cropCanvas.width = singleW;
      cropCanvas.height = singleH;
      const cctx = cropCanvas.getContext("2d");
      cctx.fillStyle = "#ffffff";
      cctx.fillRect(0, 0, singleW, singleH);

      if (loadedImage) {
        const zoom = Number(zoomSlider.value) || 1;
        const ox = Number(offsetXSlider.value) || 0;
        const oy = Number(offsetYSlider.value) || 0;
        const coverScale = Math.max(singleW / loadedImage.width, singleH / loadedImage.height) * zoom;
        const drawW = loadedImage.width * coverScale;
        const drawH = loadedImage.height * coverScale;
        const dx = (singleW - drawW) / 2 + (ox / 100) * singleW * 0.5;
        const dy = (singleH - drawH) / 2 + (oy / 100) * singleH * 0.5;
        cctx.drawImage(loadedImage, dx, dy, drawW, drawH);
      } else {
        drawPlaceholderPortrait(cctx, singleW, singleH);
      }

      // 2. Render 4x6 Print Sheet at 300 DPI (clean without overlay guides)
      sheetCanvas.width = layout.sheetWidthPx;
      sheetCanvas.height = layout.sheetHeightPx;
      const sctx = sheetCanvas.getContext("2d");
      sctx.fillStyle = "#ffffff";
      sctx.fillRect(0, 0, layout.sheetWidthPx, layout.sheetHeightPx);

      const gridW = layout.cols * layout.photoWidthPx + (layout.cols - 1) * layout.gapPx;
      const gridH = layout.rows * layout.photoHeightPx + (layout.rows - 1) * layout.gapPx;
      const startX = Math.round((layout.sheetWidthPx - gridW) / 2);
      const startY = Math.round((layout.sheetHeightPx - gridH) / 2);

      for (let r = 0; r < layout.rows; r++) {
        for (let c = 0; c < layout.cols; c++) {
          const x = startX + c * (layout.photoWidthPx + layout.gapPx);
          const y = startY + r * (layout.photoHeightPx + layout.gapPx);
          if (layout.rotatedPhoto) {
            sctx.save();
            sctx.translate(x + layout.photoWidthPx / 2, y + layout.photoHeightPx / 2);
            sctx.rotate(Math.PI / 2);
            sctx.drawImage(cropCanvas, -layout.photoHeightPx / 2, -layout.photoWidthPx / 2, layout.photoHeightPx, layout.photoWidthPx);
            sctx.restore();
          } else {
            sctx.drawImage(cropCanvas, x, y, layout.photoWidthPx, layout.photoHeightPx);
          }

          if (cutLinesCheck && cutLinesCheck.checked) {
            sctx.strokeStyle = "#cbd5e1";
            sctx.lineWidth = 2;
            sctx.strokeRect(x, y, layout.photoWidthPx, layout.photoHeightPx);
          }
        }
      }

      // Draw subtle biometric head-height guide ONLY on single crop preview AFTER copying clean pixels to sheet
      cctx.save();
      cctx.strokeStyle = "rgba(18, 51, 91, 0.55)";
      cctx.setLineDash([8, 6]);
      cctx.lineWidth = 3;
      const headTop = singleH * 0.12;
      const headBottom = headTop + singleH * ((sp.headRatioMin + sp.headRatioMax) / 2);
      cctx.beginPath();
      cctx.ellipse(singleW / 2, (headTop + headBottom) / 2, singleW * 0.27, (headBottom - headTop) / 2, 0, 0, Math.PI * 2);
      cctx.stroke();
      cctx.restore();
    }

    function handleFile(file) {
      if (!file || !file.type.startsWith("image/")) {
        showToast("Please select a JPG, PNG, or WebP photo.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          loadedImage = img;
          renderCanvases();
          tracking.trackEvent("file_processed", { tool: "passport_photo_4x6", spec: currentSpec().id });
          showToast("Photo loaded locally (never uploaded to any server).");
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }

    if (dropzone && fileInput) {
      dropzone.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", () => handleFile(fileInput.files[0]));
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("dragover");
      });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("dragover");
        if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
      });
    }

    [specSel, zoomSlider, offsetXSlider, offsetYSlider, cutLinesCheck].forEach((el) => {
      if (el) el.addEventListener("input", renderCanvases);
      if (el) el.addEventListener("change", renderCanvases);
    });

    const dlSheetBtn = document.getElementById("btn-download-sheet");
    if (dlSheetBtn) {
      dlSheetBtn.addEventListener("click", () => {
        const sp = currentSpec();
        const link = document.createElement("a");
        link.download = `cabinfit-${sp.id}-4x6-print-sheet-300dpi.jpg`;
        link.href = sheetCanvas.toDataURL("image/jpeg", 0.96);
        link.click();
        tracking.trackEvent("photo_exported", { type: "4x6_sheet", spec: sp.id });
        showToast("Downloaded 300 DPI 4×6 print sheet!");
      });
    }

    renderCanvases();
  }

  function initMobileNav() {
    const toggle = document.getElementById("mobile-nav-toggle");
    const nav = document.getElementById("primary-nav");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  function initEmbedAndShare() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("embed") === "1") {
      document.body.classList.add("embed-mode");
    }

    const copyEmbedBtn = document.getElementById("btn-copy-embed");
    const embedInput = document.getElementById("embed-code-input");
    if (copyEmbedBtn && embedInput) {
      copyEmbedBtn.addEventListener("click", () => {
        embedInput.select();
        navigator.clipboard?.writeText(embedInput.value).catch(() => {});
        showToast("Embed iframe code copied!");
        tracking.trackEvent("embed_code_copied", { path: window.location.pathname });
      });
    }

    const copyPageBtn = document.getElementById("btn-copy-page-url");
    if (copyPageBtn) {
      copyPageBtn.addEventListener("click", () => {
        navigator.clipboard?.writeText(window.location.href).catch(() => {});
        showToast("Page link copied!");
        tracking.trackEvent("share_link_copied", { path: window.location.pathname });
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initMobileNav();
    initEmbedAndShare();
    initBaggageChecker();
    initSchengenCalculator();
    initPassportPhotoMaker();
  });
})();

