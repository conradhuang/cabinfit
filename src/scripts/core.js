(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CabinFitCore = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  const CM_PER_INCH = 2.54;
  const KG_PER_LB = 0.45359237;

  function toCm(val, unit) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return 0;
    return unit === "in" ? n * CM_PER_INCH : n;
  }

  function fromCm(cm, unit) {
    const n = Number(cm);
    if (!Number.isFinite(n)) return 0;
    return unit === "in" ? n / CM_PER_INCH : n;
  }

  function toKg(val, unit) {
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return null;
    return unit === "lb" ? n * KG_PER_LB : n;
  }

  function fromKg(kg, unit) {
    if (kg == null) return null;
    return unit === "lb" ? kg / KG_PER_LB : kg;
  }

  function formatDim(cmArr, unit) {
    const decimals = unit === "in" ? 1 : 0;
    return cmArr
      .map((v) => {
        const converted = fromCm(v, unit);
        return decimals === 0 ? Math.round(converted).toString() : converted.toFixed(decimals);
      })
      .join(" × ") + (unit === "in" ? " in" : " cm");
  }

  function formatWeight(kg, unit) {
    if (kg == null) return "No published limit";
    const val = fromKg(kg, unit);
    return unit === "lb" ? `${Math.round(val)} lbs` : `${Number(val.toFixed(1))} kg`;
  }

  /**
   * Rotation-aware luggage dimension & weight check.
   * Sorts bag dimensions descending and compares against sorted airline limit dimensions descending.
   */
  function evaluateBagFit(bagCm, bagKg, limitCm, limitKg) {
    const sortedBag = [...bagCm].map((n) => Number(n) || 0).sort((a, b) => b - a);
    const sortedLimit = [...limitCm].map((n) => Number(n) || 0).sort((a, b) => b - a);

    const diffs = sortedBag.map((v, i) => Number((v - sortedLimit[i]).toFixed(2)));
    const maxExcessCm = Math.max(0, ...diffs);
    const sizeFits = maxExcessCm <= 0.15; // 1.5 mm rounding tolerance for inch-to-cm conversion

    let weightFits = true;
    let weightExcessKg = 0;
    if (limitKg != null && bagKg != null && bagKg > 0) {
      weightExcessKg = Number((bagKg - limitKg).toFixed(2));
      weightFits = weightExcessKg <= 0.05;
    }

    let status = "pass";
    if (!sizeFits || !weightFits) {
      status = "fail";
    } else if (sortedLimit.some((lim, i) => lim - sortedBag[i] <= 1.2)) {
      status = "tight";
    }

    return {
      fits: sizeFits && weightFits,
      sizeFits,
      weightFits,
      status,
      sortedBag,
      sortedLimit,
      diffs,
      maxExcessCm,
      weightExcessKg
    };
  }

  // --- Schengen 90/180 Rolling Window Helpers (UTC date arithmetic) ---
  function parseIsoDateUtc(iso) {
    if (!iso || typeof iso !== "string") return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function formatIsoDateUtc(ms) {
    const d = new Date(ms);
    const y = d.getUTCFullYear();
    const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
    const da = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${mo}-${da}`;
  }

  const DAY_MS = 86400000;

  function buildStayDaySet(stays) {
    const days = new Set();
    for (const s of stays || []) {
      const start = parseIsoDateUtc(s.entry);
      const end = parseIsoDateUtc(s.exit);
      if (start == null || end == null || end < start) continue;
      for (let t = start; t <= end; t += DAY_MS) {
        days.add(t);
      }
    }
    return days;
  }

  function countDaysInWindow(daySet, checkMs) {
    const windowStart = checkMs - 179 * DAY_MS;
    let count = 0;
    for (let t = windowStart; t <= checkMs; t += DAY_MS) {
      if (daySet.has(t)) count++;
    }
    return {
      usedDays: count,
      remainingDays: Math.max(0, 90 - count),
      overstayDays: Math.max(0, count - 90),
      windowStartIso: formatIsoDateUtc(windowStart),
      windowEndIso: formatIsoDateUtc(checkMs)
    };
  }

  function evaluateSchengenStays(stays, checkDateIso) {
    const checkMs = parseIsoDateUtc(checkDateIso);
    if (checkMs == null) return null;
    const daySet = buildStayDaySet(stays);
    const summary = countDaysInWindow(daySet, checkMs);

    // Check if any recorded stay day ever violated 90/180
    let maxWindowEver = 0;
    let firstViolationIso = null;
    const sortedDays = Array.from(daySet).sort((a, b) => a - b);
    for (const d of sortedDays) {
      const w = countDaysInWindow(daySet, d);
      if (w.usedDays > maxWindowEver) maxWindowEver = w.usedDays;
      if (w.usedDays > 90 && !firstViolationIso) firstViolationIso = formatIsoDateUtc(d);
    }

    return {
      ...summary,
      maxWindowEver,
      compliant: firstViolationIso === null && summary.overstayDays === 0,
      firstViolationIso
    };
  }

  /**
   * Given existing stays, if entering Schengen on entryDateIso,
   * how many consecutive days can you legally stay without exceeding 90 days in any rolling 180-day window?
   */
  function computeMaxStayFromEntry(stays, entryDateIso) {
    const startMs = parseIsoDateUtc(entryDateIso);
    if (startMs == null) return null;
    const daySet = buildStayDaySet(stays);
    let maxDays = 0;
    for (let offset = 0; offset < 90; offset++) {
      const candidateMs = startMs + offset * DAY_MS;
      daySet.add(candidateMs);
      const res = countDaysInWindow(daySet, candidateMs);
      if (res.usedDays <= 90) {
        maxDays = offset + 1;
      } else {
        break;
      }
    }
    const lastExitIso = maxDays > 0 ? formatIsoDateUtc(startMs + (maxDays - 1) * DAY_MS) : null;
    return {
      entryDateIso,
      maxConsecutiveDays: maxDays,
      lastLegalExitIso: lastExitIso
    };
  }

  /**
   * Finds the earliest entry date on or after searchStartIso that allows a consecutive stay of targetDays (1..90).
   */
  function computeEarliestEntryForDuration(stays, targetDays, searchStartIso) {
    const n = Math.max(1, Math.min(90, Math.round(Number(targetDays) || 1)));
    const startMs = parseIsoDateUtc(searchStartIso);
    if (startMs == null) return null;
    for (let shift = 0; shift <= 185; shift++) {
      const candIso = formatIsoDateUtc(startMs + shift * DAY_MS);
      const res = computeMaxStayFromEntry(stays, candIso);
      if (res && res.maxConsecutiveDays >= n) {
        return {
          targetDays: n,
          earliestEntryIso: candIso,
          exitDateIso: formatIsoDateUtc(startMs + (shift + n - 1) * DAY_MS)
        };
      }
    }
    return null;
  }

  /**
   * Computes optimal tiling of passport photos on a standard 4x6 inch (101.6 x 152.4 mm) 300 DPI sheet.
   */
  function computeSheetLayout(photoWidthMm, photoHeightMm, dpi = 300) {
    const pxPerMm = dpi / 25.4;
    const sheetShortMm = 101.6; // 4 in
    const sheetLongMm = 152.4;  // 6 in
    const eps = 0.05;

    function tryLayout(sw, sh, pw, ph) {
      const cols = Math.floor((sw + eps) / pw);
      const rows = Math.floor((sh + eps) / ph);
      // Add subtle 1.5 mm cutting gutter only when it does not reduce photo count
      const spareX = sw - cols * pw;
      const spareY = sh - rows * ph;
      const gapMm = cols > 1 && rows > 1 && spareX >= (cols - 1) * 1.5 && spareY >= (rows - 1) * 1.5 ? 1.5 : 0;
      return {
        sheetWidthMm: sw,
        sheetHeightMm: sh,
        sheetWidthPx: Math.round(sw * pxPerMm),
        sheetHeightPx: Math.round(sh * pxPerMm),
        photoWidthPx: Math.round(pw * pxPerMm),
        photoHeightPx: Math.round(ph * pxPerMm),
        gapPx: Math.round(gapMm * pxPerMm),
        cols: Math.max(0, cols),
        rows: Math.max(0, rows),
        count: Math.max(0, cols) * Math.max(0, rows),
        rotatedPhoto: pw !== photoWidthMm
      };
    }

    // Try landscape 6x4 sheet with upright & rotated photos
    const a = tryLayout(sheetLongMm, sheetShortMm, photoWidthMm, photoHeightMm);
    const b = tryLayout(sheetLongMm, sheetShortMm, photoHeightMm, photoWidthMm);
    return b.count > a.count ? b : a;
  }

  return {
    CM_PER_INCH,
    KG_PER_LB,
    toCm,
    fromCm,
    toKg,
    fromKg,
    formatDim,
    formatWeight,
    evaluateBagFit,
    parseIsoDateUtc,
    formatIsoDateUtc,
    evaluateSchengenStays,
    computeMaxStayFromEntry,
    computeEarliestEntryForDuration,
    computeSheetLayout
  };
});
