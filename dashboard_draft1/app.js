(() => {
  "use strict";

  const APP_ORDER = ["Gojek", "Grab", "Maxim"];
  const ASPECT_ORDER = ["Pengemudi", "Aplikasi", "Harga", "Pembayaran", "Pelayanan", "Lainnya"];
  const PAGE_SIZE = 20;

  const THEME_PATTERNS = [
    { id: "cancel", label: "Cancel / Ditolak Driver", re: /(cancel|cansel|cencel|cancle|batal|batalkan|batalin|dibatalin|tolak|ditolak|menolak|nolak)/i },
    { id: "wait", label: "Jarak Jauh / Waktu Tunggu", re: /(jauh|kejauhan|lama|kelamaan|nunggu|menunggu|telat|lambat|lelet)/i },
    { id: "rain", label: "Cuaca / Hujan", re: /(hujan|ujan|gerimis)/i },
    { id: "expensive", label: "Harga Mahal / Naik", re: /(mahal|kemahalan|melonjak|membengkak|mencekik)/i },
    { id: "promo", label: "Promo / Voucher / Hemat", re: /(promo|voucher|diskon|discon|hemat|goplus|plus|murah|ekonomis|terjangkau)/i },
    { id: "welfare", label: "Potongan & Kesejahteraan Driver", re: /(potongan|goceng|aceng|5rb|5000|kasian|kasihan|sejahtera|komisi|slot|peras|serakah|penjajah)/i },
    { id: "maps", label: "Maps / GPS / Titik Lokasi", re: /(map|maps|gmaps|gps|titik|lokasi|alamat|rute|jalur|nyasar|muter)/i },
    { id: "tech", label: "Bug / Lag / Login / Verifikasi", re: /(bug|ngebug|error|eror|lag|ngelag|lemot|berat|crash|login|verifikasi|vermuk|otp|chat|notif)/i },
    { id: "attitude", label: "Sikap Driver (Ramah vs Kasar)", re: /(ramah|sopan|baik|amanah|santun|kasar|judes|jutek|marah|arogan|songong|attitude|preman|kurang ajar)/i },
    { id: "payment", label: "Pembayaran / E-Wallet / Kembalian", re: /(bayar|pembayaran|tunai|cash|nontunai|qris|paylater|gopay|kaspro|ewallet|wallet|kembalian|tip|tips|refund)/i },
    { id: "safety", label: "Keamanan / Kebersihan / Armada", re: /(aman|safety|helm|bau|rokok|kotor|bersih|rapi|atribut|seragam|plat|nopol|ugal|ngebut)/i }
  ];

  const initialPayload = window.GOJEK_CI_DATA || { meta: {}, records: [] };
  let allRecords = initialPayload.records.slice();

  const state = {
    app: "ALL",
    sentiment: "ALL",
    aspect: "ALL",
    subjectivity: "ALL",
    theme: "ALL",
    keyword: "",
    sort: "id-asc",
    showTranslation: false,
    page: 1,
    churnTab: "gojek_leave"
  };

  const charts = {};

  const dom = {
    kpiGrid: document.getElementById("kpiGrid"),
    ratingGapBadge: document.getElementById("ratingGapBadge"),
    nssBadge: document.getElementById("nssBadge"),
    aspectMatrixBody: document.querySelector("#aspectMatrixTable tbody"),
    churnStatsContainer: document.getElementById("churnStatsContainer"),
    churnQuotesList: document.getElementById("churnQuotesList"),
    vocTableBody: document.getElementById("vocTableBody"),
    filteredCounter: document.getElementById("filteredCounter"),
    paginationInfo: document.getElementById("paginationInfo"),
    pageIndicator: document.getElementById("pageIndicator"),
    prevPageBtn: document.getElementById("prevPageBtn"),
    nextPageBtn: document.getElementById("nextPageBtn"),
    sentimentFilter: document.getElementById("sentimentFilter"),
    aspectFilter: document.getElementById("aspectFilter"),
    subjectivityFilter: document.getElementById("subjectivityFilter"),
    keywordSearch: document.getElementById("keywordSearch"),
    sortSelect: document.getElementById("sortSelect"),
    showTranslationToggle: document.getElementById("showTranslationToggle"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    activeThemePillBar: document.getElementById("activeThemePillBar"),
    activeThemeName: document.getElementById("activeThemeName"),
    clearThemeBtn: document.getElementById("clearThemeBtn"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    iconMoon: document.getElementById("iconMoon"),
    iconSun: document.getElementById("iconSun"),
    csvUploadInput: document.getElementById("csvUploadInput"),
    exportCsvBtn: document.getElementById("exportCsvBtn")
  };

  /* ---------- Utilities ---------- */
  function escHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtInt(n) {
    return Number(n || 0).toLocaleString("id-ID");
  }

  function fmtPct(val, decimals = 1) {
    return (Number(val || 0)).toFixed(decimals).replace(".", ",") + "%";
  }

  function fmtDec(val, decimals = 2) {
    return Number(val || 0).toFixed(decimals).replace(".", ",");
  }

  function getThemeColors() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    return {
      isDark,
      gojek: isDark ? "#22c55e" : "#00aa13",
      gojekFill: isDark ? "rgba(34, 197, 94, 0.18)" : "rgba(0, 170, 19, 0.16)",
      grab: isDark ? "#38bdf8" : "#0284c7",
      grabFill: isDark ? "rgba(56, 189, 248, 0.18)" : "rgba(2, 132, 199, 0.14)",
      maxim: isDark ? "#fbbf24" : "#d97706",
      maximFill: isDark ? "rgba(251, 191, 36, 0.18)" : "rgba(217, 119, 6, 0.15)",
      pos: isDark ? "#34d399" : "#10b981",
      neu: isDark ? "#64748b" : "#94a3b8",
      neg: isDark ? "#f87171" : "#ef4444",
      text: isDark ? "#cbd5e1" : "#475569",
      textStrong: isDark ? "#f1f5f9" : "#0f172a",
      grid: isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(15, 23, 42, 0.08)"
    };
  }

  /* ---------- Filtering ---------- */
  function filterRecords(options = {}) {
    const ignoreApp = Boolean(options.ignoreApp);
    const ignoreAspect = Boolean(options.ignoreAspect);
    const kw = state.keyword.trim().toLowerCase();

    return allRecords.filter((r) => {
      if (!ignoreApp && state.app !== "ALL" && r.app !== state.app) return false;
      if (state.sentiment !== "ALL" && r.sentiment !== state.sentiment) return false;
      if (!ignoreAspect && state.aspect !== "ALL" && !r.aspects.includes(state.aspect)) return false;
      if (state.subjectivity !== "ALL" && String(r.subjectivity) !== state.subjectivity) return false;
      if (state.theme !== "ALL" && !r.themes.includes(state.theme)) return false;
      if (kw) {
        const hay = `${r.review} ${r.translated} ${r.aspects.join(" ")}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }

  function computeAppMetrics(records) {
    const byApp = {};
    APP_ORDER.forEach((app) => {
      const list = records.filter((r) => r.app === app);
      const count = list.length;
      const sumScore = list.reduce((acc, r) => acc + r.score, 0);
      const pos = list.filter((r) => r.sentiment === "Positif").length;
      const neu = list.filter((r) => r.sentiment === "Netral").length;
      const neg = list.filter((r) => r.sentiment === "Negatif").length;
      const stars = [1, 2, 3, 4, 5].map((s) => list.filter((r) => r.score === s).length);
      byApp[app] = {
        count,
        meanScore: count ? sumScore / count : 0,
        pos,
        neu,
        neg,
        posPct: count ? (pos / count) * 100 : 0,
        neuPct: count ? (neu / count) * 100 : 0,
        negPct: count ? (neg / count) * 100 : 0,
        nss: count ? ((pos - neg) / count) * 100 : 0,
        stars,
        starPcts: stars.map((c) => (count ? (c / count) * 100 : 0))
      };
    });
    return byApp;
  }

  /* ---------- Render KPI Strip ---------- */
  function renderKPIs(filtered, benchmarkRecords) {
    const m = computeAppMetrics(benchmarkRecords);
    const totalFiltered = filtered.length;
    const gojek = m.Gojek;
    const grab = m.Grab;
    const maxim = m.Maxim;

    const gapGrab = gojek.meanScore - grab.meanScore;
    const gapMaxim = gojek.meanScore - maxim.meanScore;

    // Find worst negative aspect for Gojek inside current context
    const gojekList = benchmarkRecords.filter((r) => r.app === "Gojek");
    let worstAspect = { name: "—", negPct: 0, mean: 0, count: 0 };
    ASPECT_ORDER.forEach((asp) => {
      const sub = gojekList.filter((r) => r.aspects.includes(asp));
      if (sub.length >= 5) {
        const negPct = (sub.filter((r) => r.sentiment === "Negatif").length / sub.length) * 100;
        const mean = sub.reduce((a, b) => a + b.score, 0) / sub.length;
        if (negPct > worstAspect.negPct) {
          worstAspect = { name: asp, negPct, mean, count: sub.length };
        }
      }
    });

    // Maps complaint comparison
    const mapsRate = {};
    APP_ORDER.forEach((app) => {
      const list = benchmarkRecords.filter((r) => r.app === app);
      const cnt = list.filter((r) => r.themes.includes("maps")).length;
      mapsRate[app] = list.length ? (cnt / list.length) * 100 : 0;
    });

    const nssClass = gojek.nss >= 0 ? "delta-pos" : "delta-neg";
    const gapMaximStr = (gapMaxim >= 0 ? "+" : "") + fmtDec(gapMaxim);
    const gapGrabStr = (gapGrab >= 0 ? "+" : "") + fmtDec(gapGrab);

    dom.ratingGapBadge.textContent = `Gap Gojek vs Maxim: ${gapMaximStr} ★`;
    dom.nssBadge.textContent = `NSS Gojek: ${gojek.nss >= 0 ? "+" : ""}${fmtPct(gojek.nss)}`;

    dom.kpiGrid.innerHTML = `
      <div class="kpi-card kpi-hero">
        <div class="kpi-label">Rating Rata-rata Gojek</div>
        <div class="kpi-value">${fmtDec(gojek.meanScore)} ★</div>
        <div class="kpi-sub">
          <span class="${gapGrab >= 0 ? "delta-pos" : "delta-neg"}">${gapGrabStr} vs Grab (${fmtDec(grab.meanScore)})</span>
          <span>·</span>
          <span class="${gapMaxim >= 0 ? "delta-pos" : "delta-neg"}">${gapMaximStr} vs Maxim (${fmtDec(maxim.meanScore)})</span>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-label">Net Sentiment Score (Gojek)</div>
        <div class="kpi-value ${nssClass}">${gojek.nss >= 0 ? "+" : ""}${fmtPct(gojek.nss)}</div>
        <div class="kpi-sub">
          <span>Grab: <strong>${grab.nss >= 0 ? "+" : ""}${fmtPct(grab.nss)}</strong></span>
          <span>·</span>
          <span>Maxim: <strong class="${maxim.nss >= 0 ? "delta-pos" : "delta-neg"}">${maxim.nss >= 0 ? "+" : ""}${fmtPct(maxim.nss)}</strong></span>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-label">Share of Voice (Cakupan Aktif)</div>
        <div class="kpi-value">${fmtInt(totalFiltered)}</div>
        <div class="kpi-sub">
          <span>Gojek: <strong>${fmtInt(gojek.count)}</strong></span>
          <span>·</span>
          <span>Grab: <strong>${fmtInt(grab.count)}</strong></span>
          <span>·</span>
          <span>Maxim: <strong>${fmtInt(maxim.count)}</strong></span>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-label">Titik Paling Kritis Gojek</div>
        <div class="kpi-value delta-neg">${escHtml(worstAspect.name)}</div>
        <div class="kpi-sub">
          <span class="delta-neg">${fmtPct(worstAspect.negPct)} Negatif</span>
          <span>·</span>
          <span>Skor ${fmtDec(worstAspect.mean)} ★ (${fmtInt(worstAspect.count)} ulasan)</span>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-label">Keunggulan Maps Gojek</div>
        <div class="kpi-value delta-pos">${fmtPct(mapsRate.Gojek)}</div>
        <div class="kpi-sub">
          <span>Isu Maps lebih rendah vs Grab (<strong>${fmtPct(mapsRate.Grab)}</strong>) &amp; Maxim (<strong>${fmtPct(mapsRate.Maxim)}</strong>)</span>
        </div>
      </div>
    `;
  }

  /* ---------- Charts ---------- */
  function destroyChart(key) {
    if (charts[key]) {
      charts[key].destroy();
      charts[key] = null;
    }
  }

  function renderRatingChart(benchmarkRecords) {
    const c = getThemeColors();
    const m = computeAppMetrics(benchmarkRecords);
    const ctx = document.getElementById("ratingDistChart").getContext("2d");
    destroyChart("rating");

    charts.rating = new Chart(ctx, {
      type: "bar",
      data: {
        labels: ["1 ★", "2 ★", "3 ★", "4 ★", "5 ★"],
        datasets: [
          { label: "Gojek", data: m.Gojek.starPcts, backgroundColor: c.gojek, borderRadius: 6, barPercentage: 0.78 },
          { label: "Grab", data: m.Grab.starPcts, backgroundColor: c.grab, borderRadius: 6, barPercentage: 0.78 },
          { label: "Maxim", data: m.Maxim.starPcts, backgroundColor: c.maxim, borderRadius: 6, barPercentage: 0.78 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", labels: { color: c.textStrong, usePointStyle: true, boxWidth: 8, font: { family: "Plus Jakarta Sans", weight: "600", size: 12 } } },
          tooltip: {
            callbacks: {
              label: (item) => `${item.dataset.label}: ${item.raw.toFixed(1)}% (${m[item.dataset.label].stars[item.dataIndex]} ulasan)`
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: c.text, font: { weight: "600" } } },
          y: {
            beginAtZero: true,
            max: 70,
            grid: { color: c.grid },
            ticks: { color: c.text, callback: (v) => v + "%" }
          }
        }
      }
    });
  }

  function renderSentimentChart(benchmarkRecords) {
    const c = getThemeColors();
    const m = computeAppMetrics(benchmarkRecords);
    const ctx = document.getElementById("sentimentChart").getContext("2d");
    destroyChart("sentiment");

    charts.sentiment = new Chart(ctx, {
      type: "bar",
      data: {
        labels: APP_ORDER,
        datasets: [
          { label: "Negatif", data: APP_ORDER.map((a) => m[a].negPct), backgroundColor: c.neg, borderRadius: 4 },
          { label: "Netral", data: APP_ORDER.map((a) => m[a].neuPct), backgroundColor: c.neu, borderRadius: 4 },
          { label: "Positif", data: APP_ORDER.map((a) => m[a].posPct), backgroundColor: c.pos, borderRadius: 4 }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", labels: { color: c.textStrong, usePointStyle: true, boxWidth: 8, font: { family: "Plus Jakarta Sans", weight: "600", size: 12 } } },
          tooltip: {
            callbacks: {
              label: (item) => `${item.dataset.label}: ${item.raw.toFixed(1)}%`
            }
          }
        },
        scales: {
          x: { stacked: true, max: 100, grid: { color: c.grid }, ticks: { color: c.text, callback: (v) => v + "%" } },
          y: { stacked: true, grid: { display: false }, ticks: { color: c.textStrong, font: { weight: "700", size: 13 } } }
        }
      }
    });
  }

  function renderAspectMatrixAndRadar(aspectBenchmarkRecords) {
    const c = getThemeColors();
    const appTotals = {};
    APP_ORDER.forEach((a) => {
      appTotals[a] = aspectBenchmarkRecords.filter((r) => r.app === a).length;
    });

    const radarMeans = { Gojek: [], Grab: [], Maxim: [] };
    const rowsHtml = ASPECT_ORDER.map((aspect) => {
      const stats = {};
      APP_ORDER.forEach((app) => {
        const sub = aspectBenchmarkRecords.filter((r) => r.app === app && r.aspects.includes(aspect));
        const cnt = sub.length;
        const volPct = appTotals[app] ? (cnt / appTotals[app]) * 100 : 0;
        const negPct = cnt ? (sub.filter((r) => r.sentiment === "Negatif").length / cnt) * 100 : 0;
        const mean = cnt ? sub.reduce((a, b) => a + b.score, 0) / cnt : 0;
        stats[app] = { cnt, volPct, negPct, mean };
        radarMeans[app].push(Number(mean.toFixed(2)));
      });

      const bestCompetitorMean = Math.max(stats.Grab.mean, stats.Maxim.mean);
      const gap = stats.Gojek.mean - bestCompetitorMean;
      const gapBadge = gap >= 0
        ? `<span class="heat-chip heat-good">+${fmtDec(gap)} ★</span>`
        : `<span class="heat-chip ${gap <= -0.5 ? "heat-severe" : "heat-high"}">${fmtDec(gap)} ★</span>`;

      const heatClass = (neg) => {
        if (neg >= 70) return "heat-severe";
        if (neg >= 55) return "heat-high";
        if (neg >= 45) return "heat-mid";
        return "heat-good";
      };

      const renderCell = (st) => `
        <div class="cell-metric">
          <div class="cell-top">
            <span>${fmtPct(st.volPct, 0)}</span>
            <span class="heat-chip ${heatClass(st.negPct)}">${fmtPct(st.negPct, 1)} Neg</span>
          </div>
          <small style="color:var(--text-muted)">${fmtDec(st.mean)} ★ (${fmtInt(st.cnt)})</small>
        </div>
      `;

      const selected = state.aspect === aspect ? "selected-row" : "";
      return `
        <tr class="${selected}" data-aspect-row="${escHtml(aspect)}" title="Klik untuk filter ke aspek ${escHtml(aspect)}">
          <td class="aspect-name">${escHtml(aspect)}</td>
          <td>${renderCell(stats.Gojek)}</td>
          <td>${renderCell(stats.Grab)}</td>
          <td>${renderCell(stats.Maxim)}</td>
          <td>${gapBadge}</td>
        </tr>
      `;
    }).join("");

    dom.aspectMatrixBody.innerHTML = rowsHtml;

    // Bind row click
    dom.aspectMatrixBody.querySelectorAll("tr[data-aspect-row]").forEach((tr) => {
      tr.addEventListener("click", () => {
        const asp = tr.getAttribute("data-aspect-row");
        state.aspect = state.aspect === asp ? "ALL" : asp;
        dom.aspectFilter.value = state.aspect;
        state.page = 1;
        updateAll();
      });
    });

    // Radar Chart
    const ctx = document.getElementById("aspectRadarChart").getContext("2d");
    destroyChart("radar");
    charts.radar = new Chart(ctx, {
      type: "radar",
      data: {
        labels: ASPECT_ORDER,
        datasets: [
          {
            label: "Gojek",
            data: radarMeans.Gojek,
            borderColor: c.gojek,
            backgroundColor: c.gojekFill,
            borderWidth: 2.5,
            pointRadius: 3.5,
            pointBackgroundColor: c.gojek
          },
          {
            label: "Grab",
            data: radarMeans.Grab,
            borderColor: c.grab,
            backgroundColor: c.grabFill,
            borderWidth: 2,
            pointRadius: 3,
            pointBackgroundColor: c.grab
          },
          {
            label: "Maxim",
            data: radarMeans.Maxim,
            borderColor: c.maxim,
            backgroundColor: c.maximFill,
            borderWidth: 2,
            pointRadius: 3,
            pointBackgroundColor: c.maxim
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", labels: { color: c.textStrong, usePointStyle: true, boxWidth: 8, font: { weight: "600" } } }
        },
        scales: {
          r: {
            min: 1,
            max: 4.5,
            ticks: { stepSize: 0.5, color: c.text, backdropColor: "transparent", font: { size: 10 } },
            grid: { color: c.grid },
            angleLines: { color: c.grid },
            pointLabels: { color: c.textStrong, font: { size: 12, weight: "700" } }
          }
        }
      }
    });
  }

  function renderThemesChart(benchmarkRecords) {
    const c = getThemeColors();
    const appTotals = {};
    APP_ORDER.forEach((a) => {
      appTotals[a] = benchmarkRecords.filter((r) => r.app === a).length;
    });

    const themeData = THEME_PATTERNS.map((t) => {
      const pcts = {};
      APP_ORDER.forEach((a) => {
        const cnt = benchmarkRecords.filter((r) => r.app === a && r.themes.includes(t.id)).length;
        pcts[a] = appTotals[a] ? (cnt / appTotals[a]) * 100 : 0;
      });
      return { ...t, pcts };
    }).sort((a, b) => Math.max(b.pcts.Gojek, b.pcts.Grab, b.pcts.Maxim) - Math.max(a.pcts.Gojek, a.pcts.Grab, a.pcts.Maxim));

    const ctx = document.getElementById("themesChart").getContext("2d");
    destroyChart("themes");
    charts.themes = new Chart(ctx, {
      type: "bar",
      data: {
        labels: themeData.map((t) => t.label),
        datasets: [
          { label: "Gojek", data: themeData.map((t) => t.pcts.Gojek), backgroundColor: c.gojek, borderRadius: 4 },
          { label: "Grab", data: themeData.map((t) => t.pcts.Grab), backgroundColor: c.grab, borderRadius: 4 },
          { label: "Maxim", data: themeData.map((t) => t.pcts.Maxim), backgroundColor: c.maxim, borderRadius: 4 }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_, elements) => {
          if (elements && elements.length > 0) {
            const idx = elements[0].index;
            const chosen = themeData[idx];
            state.theme = state.theme === chosen.id ? "ALL" : chosen.id;
            state.page = 1;
            updateAll();
            document.getElementById("explorer").scrollIntoView({ behavior: "smooth" });
          }
        },
        plugins: {
          legend: { position: "top", labels: { color: c.textStrong, usePointStyle: true, boxWidth: 8, font: { weight: "600" } } },
          tooltip: {
            callbacks: {
              label: (item) => `${item.dataset.label}: ${item.raw.toFixed(1)}% dari ulasan`
            }
          }
        },
        scales: {
          x: { beginAtZero: true, grid: { color: c.grid }, ticks: { color: c.text, callback: (v) => v + "%" } },
          y: { grid: { display: false }, ticks: { color: c.textStrong, font: { size: 11.5, weight: "600" } } }
        }
      }
    });
  }

  function renderSubjectivityChart(benchmarkRecords) {
    const c = getThemeColors();
    const objNeg = [];
    const subNeg = [];

    APP_ORDER.forEach((app) => {
      const obj = benchmarkRecords.filter((r) => r.app === app && r.subjectivity === 0);
      const sub = benchmarkRecords.filter((r) => r.app === app && r.subjectivity === 1);
      objNeg.push(obj.length ? (obj.filter((r) => r.sentiment === "Negatif").length / obj.length) * 100 : 0);
      subNeg.push(sub.length ? (sub.filter((r) => r.sentiment === "Negatif").length / sub.length) * 100 : 0);
    });

    const ctx = document.getElementById("subjectivityChart").getContext("2d");
    destroyChart("subjectivity");
    charts.subjectivity = new Chart(ctx, {
      type: "bar",
      data: {
        labels: APP_ORDER,
        datasets: [
          { label: "Objektif / Fakta (% Negatif)", data: objNeg, backgroundColor: c.neg, borderRadius: 6, barPercentage: 0.7 },
          { label: "Subjektif / Opini (% Negatif)", data: subNeg, backgroundColor: c.maxim, borderRadius: 6, barPercentage: 0.7 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", labels: { color: c.textStrong, usePointStyle: true, boxWidth: 8, font: { weight: "600", size: 11.5 } } },
          tooltip: {
            callbacks: { label: (item) => `${item.dataset.label}: ${item.raw.toFixed(1)}%` }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: c.textStrong, font: { weight: "700" } } },
          y: { beginAtZero: true, max: 100, grid: { color: c.grid }, ticks: { color: c.text, callback: (v) => v + "%" } }
        }
      }
    });
  }

  /* ---------- Churn & Switching Section ---------- */
  function renderChurnSection(benchmarkRecords) {
    const gojek = benchmarkRecords.filter((r) => r.app === "Gojek");
    const grab = benchmarkRecords.filter((r) => r.app === "Grab");
    const maxim = benchmarkRecords.filter((r) => r.app === "Maxim");

    const gojekChurn = gojek.filter((r) => r.churn);
    const gojekMentionsGrab = gojek.filter((r) => r.mentions.includes("Grab"));
    const gojekMentionsMaxim = gojek.filter((r) => r.mentions.includes("Maxim"));
    const grabMentionsGojek = grab.filter((r) => r.mentions.includes("Gojek"));
    const maximMentionsGojek = maxim.filter((r) => r.mentions.includes("Gojek"));

    const pct = (part, whole) => (whole.length ? fmtPct((part.length / whole.length) * 100) : "0,0%");

    dom.churnStatsContainer.innerHTML = `
      <div class="churn-stat">
        <span class="churn-stat-title">Sinyal Churn pada Gojek</span>
        <span class="churn-stat-num delta-neg">${fmtInt(gojekChurn.length)} <small style="font-size:13px">(${pct(gojekChurn, gojek)})</small></span>
        <span class="churn-stat-sub">Menyebut pindah / uninstall / sebelah</span>
      </div>
      <div class="churn-stat">
        <span class="churn-stat-title">Gojek → Sebut Grab / Maxim</span>
        <span class="churn-stat-num">${fmtInt(gojekMentionsGrab.length)} / ${fmtInt(gojekMentionsMaxim.length)}</span>
        <span class="churn-stat-sub">Grab (${pct(gojekMentionsGrab, gojek)}) · Maxim (${pct(gojekMentionsMaxim, gojek)})</span>
      </div>
      <div class="churn-stat">
        <span class="churn-stat-title">Ulasan Grab Sebut Gojek</span>
        <span class="churn-stat-num" style="color:var(--grab)">${fmtInt(grabMentionsGojek.length)} <small style="font-size:13px">(${pct(grabMentionsGojek, grab)})</small></span>
        <span class="churn-stat-sub">${grabMentionsGojek.filter((r) => r.sentiment === "Negatif").length} ulasan bernada kecewa ke Grab</span>
      </div>
      <div class="churn-stat">
        <span class="churn-stat-title">Ulasan Maxim Sebut Gojek</span>
        <span class="churn-stat-num" style="color:var(--maxim)">${fmtInt(maximMentionsGojek.length)} <small style="font-size:13px">(${pct(maximMentionsGojek, maxim)})</small></span>
        <span class="churn-stat-sub">Sebagian membandingkan akurasi maps &amp; keamanan</span>
      </div>
    `;

    let quotes = [];
    if (state.churnTab === "gojek_leave") {
      quotes = gojek.filter((r) => r.churn || r.mentions.length > 0);
    } else if (state.churnTab === "grab_vs_gojek") {
      quotes = benchmarkRecords.filter((r) => (r.app === "Grab" && r.mentions.includes("Gojek")) || (r.app === "Gojek" && r.mentions.includes("Grab")));
    } else {
      quotes = benchmarkRecords.filter((r) => (r.app === "Maxim" && r.mentions.includes("Gojek")) || (r.app === "Gojek" && r.mentions.includes("Maxim")));
    }

    const sample = quotes.slice(0, 12);
    if (!sample.length) {
      dom.churnQuotesList.innerHTML = `<div class="quote-item"><p class="quote-text">Tidak ada kutipan yang cocok dengan kombinasi filter saat ini.</p></div>`;
      return;
    }

    dom.churnQuotesList.innerHTML = sample.map((r) => `
      <div class="quote-item">
        <div class="quote-meta">
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="app-badge app-${escHtml(r.app)}">${escHtml(r.app)}</span>
            <span class="sent-badge sent-${escHtml(r.sentiment)}">${escHtml(r.sentiment)} (${r.score}★)</span>
          </div>
          <span style="color:var(--text-muted)">${r.aspects.map(escHtml).join(", ")}</span>
        </div>
        <p class="quote-text">"${escHtml(r.review)}"</p>
      </div>
    `).join("");
  }

  /* ---------- VoC Explorer Table ---------- */
  function renderExplorer(filtered) {
    // Active theme pill
    if (state.theme !== "ALL") {
      const th = THEME_PATTERNS.find((t) => t.id === state.theme);
      dom.activeThemeName.textContent = th ? th.label : state.theme;
      dom.activeThemePillBar.classList.remove("hidden");
    } else {
      dom.activeThemePillBar.classList.add("hidden");
    }

    const sorted = filtered.slice().sort((a, b) => {
      if (state.sort === "score-asc") return a.score - b.score || a.id - b.id;
      if (state.sort === "score-desc") return b.score - a.score || a.id - b.id;
      return a.id - b.id;
    });

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;

    const startIdx = (state.page - 1) * PAGE_SIZE;
    const pageRows = sorted.slice(startIdx, startIdx + PAGE_SIZE);

    dom.filteredCounter.textContent = `${fmtInt(total)} / ${fmtInt(allRecords.length)} ulasan`;
    dom.paginationInfo.textContent = total
      ? `Menampilkan ${fmtInt(startIdx + 1)}–${fmtInt(Math.min(startIdx + PAGE_SIZE, total))} dari ${fmtInt(total)} ulasan`
      : "Tidak ada ulasan yang cocok dengan filter";
    dom.pageIndicator.textContent = `Hal ${state.page} / ${totalPages}`;
    dom.prevPageBtn.disabled = state.page <= 1;
    dom.nextPageBtn.disabled = state.page >= totalPages;

    if (!pageRows.length) {
      dom.vocTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:30px;color:var(--text-muted)">Tidak ada data yang cocok. Coba ubah kata kunci atau klik Reset.</td></tr>`;
      return;
    }

    dom.vocTableBody.innerHTML = pageRows.map((r) => {
      const starColor = r.score <= 2 ? "var(--neg)" : r.score === 3 ? "var(--neu)" : "var(--pos)";
      const subjText = r.subjectivity === 1 ? "Subjektif" : "Objektif";
      const transHtml = state.showTranslation && r.translated
        ? `<div class="review-trans">${escHtml(r.translated)}</div>`
        : "";
      return `
        <tr>
          <td class="mono" style="color:var(--text-muted)">${r.id}</td>
          <td><span class="app-badge app-${escHtml(r.app)}">${escHtml(r.app)}</span></td>
          <td><span class="star-badge" style="color:${starColor}">${r.score} ★</span></td>
          <td><span class="sent-badge sent-${escHtml(r.sentiment)}">${escHtml(r.sentiment)}</span></td>
          <td><div class="aspect-chips">${r.aspects.map((a) => `<span class="aspect-chip">${escHtml(a)}</span>`).join("")}</div></td>
          <td><span class="subj-badge subj-${r.subjectivity}">${subjText}</span></td>
          <td>
            <div class="review-body">${escHtml(r.review)}</div>
            ${transHtml}
          </td>
        </tr>
      `;
    }).join("");
  }

  /* ---------- Master Update ---------- */
  function updateAll() {
    const filtered = filterRecords();
    const benchmarkRecords = filterRecords({ ignoreApp: true });
    const aspectBenchmarkRecords = filterRecords({ ignoreApp: true, ignoreAspect: true });

    renderKPIs(filtered, benchmarkRecords);
    renderRatingChart(benchmarkRecords);
    renderSentimentChart(benchmarkRecords);
    renderAspectMatrixAndRadar(aspectBenchmarkRecords);
    renderThemesChart(benchmarkRecords);
    renderSubjectivityChart(benchmarkRecords);
    renderChurnSection(benchmarkRecords);
    renderExplorer(filtered);
  }

  /* ---------- CSV Parser & Exporter ---------- */
  function parseCsvText(text) {
    const rows = [];
    let row = [];
    let val = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          val += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          val += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(val);
          val = "";
        } else if (ch === "\r" && next === "\n") {
          row.push(val);
          rows.push(row);
          row = [];
          val = "";
          i++;
        } else if (ch === "\n" || ch === "\r") {
          row.push(val);
          rows.push(row);
          row = [];
          val = "";
        } else {
          val += ch;
        }
      }
    }
    if (val.length > 0 || row.length > 0) {
      row.push(val);
      rows.push(row);
    }
    return rows;
  }

  function handleCsvUpload(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const rows = parseCsvText(text);
      if (rows.length < 2) {
        alert("File CSV kosong atau format tidak valid.");
        return;
      }
      const headers = rows[0].map((h) => h.trim().toLowerCase());
      const idxOf = (name) => headers.indexOf(name);
      const iScore = idxOf("score");
      const iApp = idxOf("app");
      const iRev = idxOf("review");
      const iTrans = idxOf("translated_review");
      const iSent = idxOf("sentiment");
      const iAsp = idxOf("complaint_aspect");
      const iSubj = idxOf("subjectivity");

      if (iScore < 0 || iApp < 0 || iRev < 0 || iSent < 0) {
        alert("CSV harus memiliki minimal kolom: score, app, review, sentiment.");
        return;
      }

      const parsed = [];
      for (let i = 1; i < rows.length; i++) {
        const cols = rows[i];
        if (!cols || cols.length < 4) continue;
        const rev = (cols[iRev] || "").trim();
        const app = (cols[iApp] || "").trim();
        if (!app || !rev) continue;
        const aspectsRaw = iAsp >= 0 ? cols[iAsp] : "Lainnya";
        const aspects = String(aspectsRaw || "Lainnya").split(",").map((s) => s.trim()).filter(Boolean);
        const themes = THEME_PATTERNS.filter((t) => t.re.test(rev)).map((t) => t.id);
        const mentions = [];
        if (app !== "Gojek" && /\b(gojek|gocar|goride)\b/i.test(rev)) mentions.push("Gojek");
        if (app !== "Grab" && /\b(grab|grabcar|grabbike)\b/i.test(rev)) mentions.push("Grab");
        if (app !== "Maxim" && /\b(maxim|maksim)\b/i.test(rev)) mentions.push("Maxim");

        parsed.push({
          id: i,
          score: parseInt(cols[iScore], 10) || 1,
          app,
          review: rev,
          translated: iTrans >= 0 ? (cols[iTrans] || "").trim() : "",
          sentiment: (cols[iSent] || "Netral").trim(),
          aspects: aspects.length ? aspects : ["Lainnya"],
          subjectivity: iSubj >= 0 ? (parseInt(cols[iSubj], 10) || 0) : 1,
          themes,
          mentions,
          churn: /(pindah|beralih|uninstall|uninstal|sebelah|kompetitor)/i.test(rev)
        });
      }

      if (!parsed.length) {
        alert("Tidak ada baris valid yang berhasil dibaca.");
        return;
      }

      allRecords = parsed;
      state.page = 1;
      updateAll();
      alert(`Berhasil memuat ${parsed.length} ulasan dari ${file.name}.`);
    };
    reader.readAsText(file, "utf-8");
  }

  function exportFilteredCsv() {
    const filtered = filterRecords();
    const escCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["id", "app", "score", "sentiment", "complaint_aspect", "subjectivity", "review", "translated_review"];
    const lines = [header.join(",")].concat(
      filtered.map((r) => [
        r.id,
        escCsv(r.app),
        r.score,
        escCsv(r.sentiment),
        escCsv(r.aspects.join(", ")),
        r.subjectivity,
        escCsv(r.review),
        escCsv(r.translated)
      ].join(","))
    );
    const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gojek-competitor-filtered-${filtered.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /* ---------- Event Bindings ---------- */
  document.querySelectorAll("#appFilterGroup .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#appFilterGroup .seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.app = btn.getAttribute("data-app");
      state.page = 1;
      updateAll();
    });
  });

  dom.sentimentFilter.addEventListener("change", (e) => {
    state.sentiment = e.target.value;
    state.page = 1;
    updateAll();
  });

  dom.aspectFilter.addEventListener("change", (e) => {
    state.aspect = e.target.value;
    state.page = 1;
    updateAll();
  });

  dom.subjectivityFilter.addEventListener("change", (e) => {
    state.subjectivity = e.target.value;
    state.page = 1;
    updateAll();
  });

  let searchTimer = null;
  dom.keywordSearch.addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.keyword = e.target.value;
      state.page = 1;
      updateAll();
    }, 180);
  });

  dom.sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    state.page = 1;
    renderExplorer(filterRecords());
  });

  dom.showTranslationToggle.addEventListener("change", (e) => {
    state.showTranslation = e.target.checked;
    renderExplorer(filterRecords());
  });

  dom.prevPageBtn.addEventListener("click", () => {
    if (state.page > 1) {
      state.page--;
      renderExplorer(filterRecords());
    }
  });

  dom.nextPageBtn.addEventListener("click", () => {
    state.page++;
    renderExplorer(filterRecords());
  });

  dom.clearThemeBtn.addEventListener("click", () => {
    state.theme = "ALL";
    state.page = 1;
    updateAll();
  });

  dom.resetFiltersBtn.addEventListener("click", () => {
    state.app = "ALL";
    state.sentiment = "ALL";
    state.aspect = "ALL";
    state.subjectivity = "ALL";
    state.theme = "ALL";
    state.keyword = "";
    state.page = 1;
    document.querySelectorAll("#appFilterGroup .seg-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-app") === "ALL");
    });
    dom.sentimentFilter.value = "ALL";
    dom.aspectFilter.value = "ALL";
    dom.subjectivityFilter.value = "ALL";
    dom.keywordSearch.value = "";
    updateAll();
  });

  document.querySelectorAll("#churnTabGroup .tab-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#churnTabGroup .tab-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.churnTab = btn.getAttribute("data-churn-tab");
      renderChurnSection(filterRecords({ ignoreApp: true }));
    });
  });

  document.querySelectorAll("[data-quick-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cfg = JSON.parse(btn.getAttribute("data-quick-filter"));
      state.app = cfg.app || "ALL";
      state.aspect = cfg.aspect || "ALL";
      state.theme = cfg.theme || "ALL";
      state.sentiment = "ALL";
      state.subjectivity = "ALL";
      state.keyword = "";
      state.page = 1;

      document.querySelectorAll("#appFilterGroup .seg-btn").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-app") === state.app);
      });
      dom.aspectFilter.value = state.aspect;
      dom.sentimentFilter.value = "ALL";
      dom.subjectivityFilter.value = "ALL";
      dom.keywordSearch.value = "";

      updateAll();
      document.getElementById("explorer").scrollIntoView({ behavior: "smooth" });
    });
  });

  dom.themeToggleBtn.addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    dom.iconMoon.classList.toggle("hidden", next === "dark");
    dom.iconSun.classList.toggle("hidden", next === "light");
    updateAll();
  });

  dom.csvUploadInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) {
      handleCsvUpload(e.target.files[0]);
      e.target.value = "";
    }
  });

  dom.exportCsvBtn.addEventListener("click", exportFilteredCsv);

  // Active nav highlight on scroll
  const navLinks = Array.from(document.querySelectorAll(".nav-pill"));
  const sections = navLinks.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  window.addEventListener("scroll", () => {
    const pos = window.scrollY + 190;
    let current = sections[0]?.id;
    for (const sec of sections) {
      if (sec.offsetTop <= pos) current = sec.id;
    }
    navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + current));
  }, { passive: true });

  // Initial render
  updateAll();
})();
