/**
 * DoseGraph — Frontend Logic
 * Engine: Vanilla JS (ES2020+), no framework, no build step
 * APIs:   fetch() to /api/* REST endpoints on the same server
 * Charts: Chart.js 4 loaded from CDN in index.html
 */

"use strict";

// ─── Config ───────────────────────────────────────────────────────────────────
const API = "";          // same origin; prepend "/api" to all calls
const MAX_MED_ROWS = 15;

// Register datalabels plugin globally (loaded from CDN in index.html)
if (typeof ChartDataLabels !== "undefined") {
  Chart.register(ChartDataLabels);
}
const COLORS = [
  "#2563eb","#16a34a","#dc2626","#d97706","#7c3aed",
  "#0891b2","#db2777","#65a30d","#ea580c","#6366f1",
  "#0f766e","#b45309","#be123c","#4338ca","#0369a1",
];

// ─── State ────────────────────────────────────────────────────────────────────
let allDrugs    = [];
let allDoses    = [];
let allProfiles = [];
let selectedDrug      = null;
let loadedProfileId   = null;
let doseChartInst     = null;
let profileChartInst  = null;

const medRows = Array.from({ length: MAX_MED_ROWS }, () => ({
  drug:"", dose:"", frequency:"", maxDose:"",
  dateStart:"", dateEnd:"", ongoing:false,
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────
const $  = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function nowLocal() {
  const d = new Date(); d.setSeconds(0,0);
  return d.toISOString().slice(0,16);
}

function fmtTime(iso) {
  return new Date(iso).toLocaleString(undefined,{
    month:"short",day:"numeric",hour:"2-digit",minute:"2-digit",
  });
}

function pctColor(p) {
  return p >= 100 ? "#dc2626" : p >= 75 ? "#d97706" : "#16a34a";
}

function toast(msg, ok = true) {
  const el = $("#toast");
  el.textContent = msg;
  el.className = "toast " + (ok ? "ok" : "err");
  el.classList.remove("hidden");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add("hidden"), 3500);
}

async function api(method, path, body) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(API + path, opts);
  if (res.status === 204) return null;
  return res.json();
}

// ─── Tab navigation ───────────────────────────────────────────────────────────
$$(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    $$(".nav-btn").forEach((b) => b.classList.remove("active"));
    $$(".tab").forEach((t) => t.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
    if (btn.dataset.tab === "chart")    renderDoseChart();
    if (btn.dataset.tab === "drugs")    renderDrugLibrary();
    if (btn.dataset.tab === "profiles") renderProfileChart();
  });
});

// ─── Boot ─────────────────────────────────────────────────────────────────────
(async function init() {
  $("#taken-at").value = nowLocal();
  buildMedTable();
  setDefaultTimeframe();

  [allDrugs, allDoses, allProfiles] = await Promise.all([
    api("GET", "/api/drugs"),
    api("GET", "/api/doses"),
    api("GET", "/api/profiles"),
  ]);

  renderDoseHistory();
  renderProfileChips();
  renderDrugLibrary();
})();

// ══════════════════════════════════════════════════════════════════════════════
// TAB: LOG DOSE
// ══════════════════════════════════════════════════════════════════════════════

// Drug autocomplete
$("#drug-search").addEventListener("input", function () {
  selectedDrug = null;
  $("#drug-id").value = "";
  $("#drug-confirm").classList.add("hidden");
  $("#pct-preview").classList.add("hidden");
  renderDropdown(this.value.trim());
});

$("#drug-search").addEventListener("focus", function () {
  if (this.value.trim()) renderDropdown(this.value.trim());
});

document.addEventListener("click", (e) => {
  if (!e.target.closest("#drug-ac-wrap")) $("#drug-dropdown").classList.add("hidden");
});

function renderDropdown(q) {
  const dd = $("#drug-dropdown");
  const matches = allDrugs.filter((d) =>
    d.name.toLowerCase().includes(q.toLowerCase()) ||
    d.genericName.toLowerCase().includes(q.toLowerCase()) ||
    d.drugClass.toLowerCase().includes(q.toLowerCase())
  ).slice(0, 10);

  if (!matches.length) { dd.classList.add("hidden"); return; }

  dd.innerHTML = matches.map((d) =>
    `<li data-id="${d.id}">
      <strong>${d.name}</strong>
      <span>${d.genericName} · ${d.drugClass} · max ${d.maxDailyDose} ${d.unit}/day</span>
    </li>`
  ).join("");
  dd.classList.remove("hidden");

  dd.querySelectorAll("li").forEach((li) => {
    li.addEventListener("click", () => {
      selectedDrug = allDrugs.find((d) => d.id === Number(li.dataset.id));
      $("#drug-id").value = selectedDrug.id;
      $("#drug-search").value = selectedDrug.name;
      dd.classList.add("hidden");
      const hint = $("#drug-confirm");
      hint.textContent = `✓ ${selectedDrug.genericName} — max ${selectedDrug.maxDailyDose} ${selectedDrug.unit}/day`;
      hint.className = "field-hint ok";
      hint.classList.remove("hidden");
      $("#unit-label").textContent = `(${selectedDrug.unit})`;
      updatePctPreview();
    });
  });
}

$("#amount").addEventListener("input", updatePctPreview);

function updatePctPreview() {
  const amt = Number($("#amount").value);
  const el = $("#pct-preview");
  if (!selectedDrug || !amt) { el.classList.add("hidden"); return; }
  const pct = (amt / selectedDrug.maxDailyDose) * 100;
  el.textContent = `${pct.toFixed(1)}% of daily max`;
  el.className = "field-hint " + (pct >= 100 ? "err" : pct >= 75 ? "warn" : "ok");
  el.classList.remove("hidden");
}

// Submit
$("#log-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!selectedDrug) { toast("Select a medication from the list.", false); return; }
  const amt = Number($("#amount").value);
  if (!amt) { toast("Enter a valid dose amount.", false); return; }

  const dose = await api("POST", "/api/doses", {
    drugId:   selectedDrug.id,
    amountMg: amt,
    takenAt:  new Date($("#taken-at").value).toISOString(),
    notes:    $("#notes").value.trim() || undefined,
  });

  if (dose.error) { toast(dose.error, false); return; }

  allDoses.push(dose);
  toast(`✓ Logged ${amt} ${selectedDrug.unit} of ${selectedDrug.name}`);
  $("#amount").value = "";
  $("#notes").value = "";
  $("#taken-at").value = nowLocal();
  renderDoseHistory();
});

function buildDrugColorMap() {
  const drugNames = [...new Set(allDoses.map((d) => d.drugName))];
  return Object.fromEntries(drugNames.map((n, i) => [n, COLORS[i % COLORS.length]]));
}

function renderDoseHistory() {
  const tbody = $("#dose-tbody");
  const noMsg = $("#no-doses");

  if (!allDoses.length) {
    tbody.innerHTML = "";
    noMsg.classList.remove("hidden");
    return;
  }
  noMsg.classList.add("hidden");

  const colorMap = buildDrugColorMap();

  tbody.innerHTML = [...allDoses].reverse().map((d) => {
    const drugColor = colorMap[d.drugName] || "#94a3b8";
    return `
    <tr style="border-left:4px solid ${drugColor}">
      <td>${fmtTime(d.takenAt)}</td>
      <td><strong>${d.drugName}</strong></td>
      <td>${d.amountMg} ${d.unit || "mg"}</td>
      <td style="font-weight:700;color:${pctColor(d.percentOfMaxDaily)}">${d.percentOfMaxDaily.toFixed(1)}%</td>
      <td style="font-weight:700;color:${pctColor(d.percentOfMaxSingle)}">${d.percentOfMaxSingle.toFixed(1)}%</td>
      <td>${d.notes || "—"}</td>
      <td><button class="del-btn" data-id="${d.id}">✕</button></td>
    </tr>
  `;
  }).join("");

  tbody.querySelectorAll(".del-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await api("DELETE", `/api/doses/${btn.dataset.id}`);
      allDoses = allDoses.filter((d) => String(d.id) !== String(btn.dataset.id));
      renderDoseHistory();
      if (doseChartInst) renderDoseChart();
    });
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB: CHART (dose log chart)
// ══════════════════════════════════════════════════════════════════════════════

function renderDoseChart() {
  const canvas = $("#dose-chart");
  const noData = $("#no-chart-data");
  const summaryWrap = $("#chart-summary-wrap");

  if (!allDoses.length) {
    canvas.style.display = "none";
    noData.classList.remove("hidden");
    summaryWrap.classList.add("hidden");
    if (doseChartInst) { doseChartInst.destroy(); doseChartInst = null; }
    return;
  }
  canvas.style.display = "";
  noData.classList.add("hidden");

  const drugNames = [...new Set(allDoses.map((d) => d.drugName))];
  const colorMap = buildDrugColorMap();

  // Build datasets — one per drug
  const datasets = drugNames.map((name) => {
    const entries = allDoses.filter((d) => d.drugName === name);
    return {
      label: name,
      data: entries.map((d) => ({ x: fmtTime(d.takenAt), y: d.percentOfMaxDaily })),
      borderColor: colorMap[name],
      backgroundColor: colorMap[name] + "33",
      borderWidth: 2.5,
      pointRadius: 5,
      tension: 0.2,
    };
  });

  // Legend
  const legend = $("#chart-legend");
  legend.innerHTML = drugNames.map((n) =>
    `<span class="chip" style="border-left:4px solid ${colorMap[n]}">${n}</span>`
  ).join("");

  if (doseChartInst) doseChartInst.destroy();
  doseChartInst = new Chart(canvas, {
    type: "line",
    data: { datasets },
    options: {
      responsive: true,
      scales: {
        x: { type: "category", ticks: { font: { size: 11 } } },
        y: {
          min: 0, max: 110,
          ticks: { callback: (v) => v + "%" },
          title: { display: true, text: "% of FDA Max Daily Dose" },
        },
      },
      plugins: {
        annotation: undefined,
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${ctx.raw.y.toFixed(1)}%`,
          },
        },
        legend: { position: "top" },
        datalabels: {
          display: true,
          align: "top",
          anchor: "end",
          color: (ctx) => colorMap[ctx.dataset.label] || "#334155",
          font: { size: 10, weight: "700" },
          formatter: (val) => val && val.y != null ? val.y.toFixed(1) + "%" : "",
          padding: 2,
          clamp: true,
          clip: false,
        },
      },
    },
    plugins: [{
      // Draw reference lines manually
      afterDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea) return;
        [{ y: 100, color: "#dc2626", label: "Max" }, { y: 75, color: "#d97706", label: "75%" }]
          .forEach(({ y, color, label }) => {
            const yPx = scales.y.getPixelForValue(y);
            ctx.save();
            ctx.setLineDash([6, 4]);
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(chartArea.left, yPx);
            ctx.lineTo(chartArea.right, yPx);
            ctx.stroke();
            ctx.fillStyle = color;
            ctx.font = "11px system-ui";
            ctx.fillText(label, chartArea.right - 36, yPx - 4);
            ctx.restore();
          });
      },
    }],
  });

  // Render color-coded summary table
  renderChartSummaryTable(drugNames, colorMap);
}

function renderChartSummaryTable(drugNames, colorMap) {
  const summaryWrap = $("#chart-summary-wrap");
  const tbody = $("#chart-summary-tbody");

  if (!drugNames.length) {
    summaryWrap.classList.add("hidden");
    return;
  }

  summaryWrap.classList.remove("hidden");

  tbody.innerHTML = drugNames.map((name) => {
    const entries = allDoses.filter((d) => d.drugName === name);
    const latest = entries.reduce((a, b) => new Date(a.takenAt) > new Date(b.takenAt) ? a : b);
    const color = colorMap[name] || "#94a3b8";
    const dailyPct = latest.percentOfMaxDaily.toFixed(1);
    const singlePct = latest.percentOfMaxSingle.toFixed(1);
    return `
      <tr>
        <td><span class="color-swatch" style="background:${color}"></span></td>
        <td><strong>${name}</strong></td>
        <td style="font-weight:700;color:${pctColor(latest.percentOfMaxDaily)}">${dailyPct}%</td>
        <td style="font-weight:700;color:${pctColor(latest.percentOfMaxSingle)}">${singlePct}%</td>
      </tr>
    `;
  }).join("");
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB: PROFILES
// ══════════════════════════════════════════════════════════════════════════════

function setDefaultTimeframe() {
  const today = new Date().toISOString().split("T")[0];
  const ago30 = new Date(Date.now() - 30*24*60*60*1000).toISOString().split("T")[0];
  $("#tf-start").value = ago30;
  $("#tf-end").value   = today;
  updateTfDays();
}

function updateTfDays() {
  const s = new Date($("#tf-start").value), e = new Date($("#tf-end").value);
  if (!isNaN(s) && !isNaN(e)) {
    const days = Math.round((e - s) / 86400000) + 1;
    $("#tf-days").textContent = `${days} day${days !== 1 ? "s" : ""}`;
  }
}

$("#tf-start").addEventListener("change", () => { updateTfDays(); renderProfileChart(); });
$("#tf-end").addEventListener("change",   () => { updateTfDays(); renderProfileChart(); });

// Build the 15-row medication table
function buildMedTable() {
  const tbody = $("#med-tbody");
  tbody.innerHTML = medRows.map((r, i) => `
    <tr id="med-row-${i}">
      <td style="color:${COLORS[i]};font-weight:700;text-align:center">${i+1}</td>
      <td><input class="med-inp" data-i="${i}" data-f="drug" type="text" placeholder="Medication ${i+1}" value="${r.drug}" /></td>
      <td><input class="med-inp" data-i="${i}" data-f="dose" type="number" min="0" placeholder="0" value="${r.dose}" style="width:70px" /></td>
      <td><input class="med-inp" data-i="${i}" data-f="frequency" type="number" min="1" placeholder="1" value="${r.frequency}" style="width:55px" /></td>
      <td><input class="med-inp" data-i="${i}" data-f="maxDose" type="number" min="0" placeholder="100" value="${r.maxDose}" style="width:80px" /></td>
      <td><input class="med-inp" data-i="${i}" data-f="dateStart" type="date" value="${r.dateStart}" /></td>
      <td><input class="med-inp" data-i="${i}" data-f="dateEnd" type="date" value="${r.dateEnd}" ${r.ongoing?"disabled":""} /></td>
      <td style="text-align:center">
        <button class="ongoing-btn ${r.ongoing?"on":""}" data-i="${i}">${r.ongoing?"● Active":"○ Off"}</button>
      </td>
      <td style="text-align:center;font-weight:700" id="pct-cell-${i}">${calcPctCell(r)}</td>
    </tr>
  `).join("");

  // Wire inputs
  tbody.querySelectorAll(".med-inp").forEach((inp) => {
    inp.addEventListener("input", () => {
      const i = Number(inp.dataset.i), f = inp.dataset.f;
      medRows[i][f] = inp.value;
      loadedProfileId = null;
      document.getElementById(`pct-cell-${i}`).textContent = calcPctCell(medRows[i]);
      renderProfileChart();
    });
  });

  // Wire ongoing buttons
  tbody.querySelectorAll(".ongoing-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.i);
      medRows[i].ongoing = !medRows[i].ongoing;
      if (medRows[i].ongoing) medRows[i].dateEnd = "";
      loadedProfileId = null;
      buildMedTable();      // re-render to update disabled state
      renderProfileChart();
    });
  });
}

function calcPctCell(r) {
  if (!r.drug || !Number(r.maxDose)) return "—";
  const pct = (Number(r.dose) * (Number(r.frequency) || 1)) / Number(r.maxDose) * 100;
  const color = pctColor(pct);
  return `<span style="color:${color}">${pct.toFixed(1)}%</span>`;
}

// Profile save / load / delete
$("#profile-save-btn").addEventListener("click", async () => {
  const name = $("#profile-name").value.trim();
  if (!name) { toast("Enter a profile name.", false); return; }
  const body = {
    name,
    timeframeStart: $("#tf-start").value,
    timeframeEnd:   $("#tf-end").value,
    medications: medRows,
  };

  let result;
  if (loadedProfileId !== null) {
    result = await api("PUT", `/api/profiles/${loadedProfileId}`, body);
    toast(`Profile "${name}" updated.`);
  } else {
    result = await api("POST", "/api/profiles", body);
    loadedProfileId = result.id;
    $("#profile-save-btn").textContent = "💾 Update";
    toast(`Profile "${name}" saved.`);
  }
  allProfiles = await api("GET", "/api/profiles");
  renderProfileChips();
});

$("#profile-new-btn").addEventListener("click", () => {
  medRows.forEach((r, i) => {
    r.drug=""; r.dose=""; r.frequency=""; r.maxDose="";
    r.dateStart=""; r.dateEnd=""; r.ongoing=false;
  });
  loadedProfileId = null;
  $("#profile-name").value = "";
  $("#profile-save-btn").textContent = "💾 Save New";
  setDefaultTimeframe();
  buildMedTable();
  renderProfileChart();
});

function renderProfileChips() {
  const wrap = $("#profile-list");
  if (!allProfiles.length) { wrap.innerHTML = ""; return; }
  wrap.innerHTML = allProfiles.map((p) => `
    <span class="chip ${loadedProfileId === p.id ? "active" : ""}">
      <button class="chip-load" data-id="${p.id}">📋 ${p.name}</button>
      <button class="chip-del" data-id="${p.id}" data-name="${p.name}">✕</button>
    </span>
  `).join("");

  wrap.querySelectorAll(".chip-load").forEach((btn) => {
    btn.addEventListener("click", () => loadProfile(Number(btn.dataset.id)));
  });
  wrap.querySelectorAll(".chip-del").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm(`Delete profile "${btn.dataset.name}"?`)) return;
      await api("DELETE", `/api/profiles/${btn.dataset.id}`);
      if (loadedProfileId === Number(btn.dataset.id)) {
        loadedProfileId = null;
        $("#profile-save-btn").textContent = "💾 Save New";
      }
      allProfiles = await api("GET", "/api/profiles");
      renderProfileChips();
      toast(`Profile "${btn.dataset.name}" deleted.`);
    });
  });
}

function loadProfile(id) {
  const p = allProfiles.find((x) => x.id === id);
  if (!p) return;
  p.medications.forEach((m, i) => { if (i < MAX_MED_ROWS) Object.assign(medRows[i], m); });
  for (let i = p.medications.length; i < MAX_MED_ROWS; i++) {
    Object.assign(medRows[i], { drug:"",dose:"",frequency:"",maxDose:"",dateStart:"",dateEnd:"",ongoing:false });
  }
  $("#tf-start").value = p.timeframeStart;
  $("#tf-end").value   = p.timeframeEnd;
  $("#profile-name").value = p.name;
  loadedProfileId = id;
  $("#profile-save-btn").textContent = "💾 Update";
  updateTfDays();
  buildMedTable();
  renderProfileChart();
  renderProfileChips();
  toast(`Loaded "${p.name}".`);
}

// Profile chart using Chart.js
function renderProfileChart() {
  const canvas  = $("#profile-chart");
  const noChart = $("#no-profile-chart");
  const start   = $("#tf-start").value;
  const end     = $("#tf-end").value;

  const active = medRows
    .map((r, i) => ({ ...r, i }))
    .filter((r) => r.drug.trim() && Number(r.maxDose) > 0);

  if (!active.length || !start || !end) {
    canvas.style.display = "none";
    noChart.classList.remove("hidden");
    if (profileChartInst) { profileChartInst.destroy(); profileChartInst = null; }
    return;
  }
  canvas.style.display = "";
  noChart.classList.add("hidden");

  // Build days array (max 60)
  const days = [];
  const cur = new Date(start), last = new Date(end);
  while (cur <= last && days.length < 60) {
    days.push(cur.toISOString().split("T")[0]);
    cur.setDate(cur.getDate() + 1);
  }

  const datasets = active.map((m) => {
    const pct = (Number(m.dose) * (Number(m.frequency) || 1)) / Number(m.maxDose) * 100;
    const data = days.map((day) => {
      const inRange =
        (!m.dateStart || day >= m.dateStart) &&
        (m.ongoing || !m.dateEnd || day <= m.dateEnd);
      return inRange ? parseFloat(pct.toFixed(1)) : null;
    });
    return {
      label: m.drug,
      data,
      borderColor: COLORS[m.i % COLORS.length],
      backgroundColor: COLORS[m.i % COLORS.length] + "22",
      borderWidth: m.ongoing ? 3 : 2,
      borderDash: m.ongoing ? [] : [6, 3],
      pointRadius: 0,
      tension: 0,
      spanGaps: false,
    };
  });

  if (profileChartInst) profileChartInst.destroy();
  profileChartInst = new Chart(canvas, {
    type: "line",
    data: { labels: days, datasets },
    options: {
      responsive: true,
      scales: {
        x: { ticks: { maxTicksLimit: 10, font: { size: 10 } } },
        y: {
          min: 0, max: 110,
          ticks: { callback: (v) => v + "%" },
          title: { display: true, text: "% of Max Dose" },
        },
      },
      plugins: {
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${c.raw}%` } },
      },
    },
    plugins: [{
      afterDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea) return;
        [{ y:100, color:"#dc2626", lbl:"Max" }, { y:75, color:"#d97706", lbl:"75%" }].forEach(({ y, color, lbl }) => {
          const yp = scales.y.getPixelForValue(y);
          ctx.save();
          ctx.setLineDash([5,4]);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(chartArea.left, yp);
          ctx.lineTo(chartArea.right, yp);
          ctx.stroke();
          ctx.fillStyle = color;
          ctx.font = "11px system-ui";
          ctx.fillText(lbl, chartArea.right - 30, yp - 4);
          ctx.restore();
        });
      },
    }],
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// TAB: DRUG LIBRARY
// ══════════════════════════════════════════════════════════════════════════════

function renderDrugLibrary(q = "") {
  const drugs = q
    ? allDrugs.filter((d) =>
        d.name.toLowerCase().includes(q) ||
        d.genericName.toLowerCase().includes(q) ||
        d.drugClass.toLowerCase().includes(q)
      )
    : allDrugs;

  const tbody = $("#drug-lib-tbody");
  tbody.innerHTML = drugs.map((d) => `
    <tr>
      <td><strong>${d.name}</strong></td>
      <td>${d.genericName}</td>
      <td>${d.drugClass}</td>
      <td>${d.maxDailyDose} ${d.unit}</td>
      <td>${d.maxSingleDose} ${d.unit}</td>
      <td>${d.unit}</td>
      <td style="color:#64748b;font-size:12px">${d.notes || "—"}</td>
      <td><button class="del-btn drug-del" data-id="${d.id}">✕</button></td>
    </tr>
  `).join("");

  tbody.querySelectorAll(".drug-del").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Remove this drug from the library?")) return;
      await api("DELETE", `/api/drugs/${btn.dataset.id}`);
      allDrugs = await api("GET", "/api/drugs");
      renderDrugLibrary($("#drug-lib-search").value.toLowerCase());
      toast("Drug removed.");
    });
  });
}

$("#drug-lib-search").addEventListener("input", function () {
  renderDrugLibrary(this.value.toLowerCase());
});

$("#add-drug-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  const drug = await api("POST", "/api/drugs", data);
  if (drug.error) { toast(drug.error, false); return; }
  allDrugs.push(drug);
  e.target.reset();
  e.target.querySelector("[name=unit]").value = "mg";
  renderDrugLibrary();
  toast(`Drug "${drug.name}" added.`);
});
