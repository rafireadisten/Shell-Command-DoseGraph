/**
 * DoseGraph — Standalone Server
 * Engine: Node.js >= 18  |  Dependency: express (only)
 * Storage: JSON files in ./data/  (no database required)
 * Run:  npm install && node server.js
 * Dev:  node --watch server.js
 */

const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Paths ────────────────────────────────────────────────────────────────────
const DATA_DIR    = path.join(__dirname, "data");
const DRUGS_FILE  = path.join(DATA_DIR, "drugs.json");
const DOSES_FILE  = path.join(DATA_DIR, "doses.json");
const PROF_FILE   = path.join(DATA_DIR, "profiles.json");

// ─── Helpers: JSON file read/write ────────────────────────────────────────────
function readJSON(file, fallback = []) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

function nextId(arr) {
  return arr.length === 0 ? 1 : Math.max(...arr.map((x) => x.id)) + 1;
}

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ─── DRUGS API ────────────────────────────────────────────────────────────────

// GET /api/drugs  — list all drugs, optional ?q= search
app.get("/api/drugs", (req, res) => {
  let drugs = readJSON(DRUGS_FILE);
  const q = (req.query.q || "").toLowerCase();
  if (q) {
    drugs = drugs.filter((d) =>
      d.name.toLowerCase().includes(q) ||
      d.genericName.toLowerCase().includes(q) ||
      d.drugClass.toLowerCase().includes(q)
    );
  }
  res.json(drugs);
});

// POST /api/drugs  — add a new drug
app.post("/api/drugs", (req, res) => {
  const { name, genericName, drugClass, maxDailyDose, maxSingleDose, unit, notes } = req.body;
  if (!name || !maxDailyDose) {
    return res.status(400).json({ error: "name and maxDailyDose are required" });
  }
  const drugs = readJSON(DRUGS_FILE);
  const drug = {
    id: nextId(drugs),
    name: name.trim(),
    genericName: (genericName || name).trim(),
    drugClass: (drugClass || "Other").trim(),
    maxDailyDose: Number(maxDailyDose),
    maxSingleDose: Number(maxSingleDose || maxDailyDose),
    unit: (unit || "mg").trim(),
    notes: notes || "",
  };
  drugs.push(drug);
  writeJSON(DRUGS_FILE, drugs);
  res.status(201).json(drug);
});

// DELETE /api/drugs/:id
app.delete("/api/drugs/:id", (req, res) => {
  const id = Number(req.params.id);
  const drugs = readJSON(DRUGS_FILE).filter((d) => d.id !== id);
  writeJSON(DRUGS_FILE, drugs);
  res.status(204).send();
});

// ─── DOSES API ────────────────────────────────────────────────────────────────

// GET /api/doses  — list doses, includes % of max calculated
app.get("/api/doses", (req, res) => {
  const doses = readJSON(DOSES_FILE);
  const drugs = readJSON(DRUGS_FILE);
  const drugMap = Object.fromEntries(drugs.map((d) => [d.id, d]));

  const entries = doses.map((dose) => {
    const drug = drugMap[dose.drugId] || {};
    const pctDaily  = drug.maxDailyDose  > 0 ? (dose.amountMg / drug.maxDailyDose)  * 100 : 0;
    const pctSingle = drug.maxSingleDose > 0 ? (dose.amountMg / drug.maxSingleDose) * 100 : 0;
    return {
      ...dose,
      drugName:          drug.name          || "Unknown",
      unit:              drug.unit          || "mg",
      maxDailyDose:      drug.maxDailyDose  || 0,
      maxSingleDose:     drug.maxSingleDose || 0,
      percentOfMaxDaily:  parseFloat(pctDaily.toFixed(2)),
      percentOfMaxSingle: parseFloat(pctSingle.toFixed(2)),
    };
  });

  // Optional filter by drugId
  const drugId = req.query.drugId;
  res.json(drugId ? entries.filter((e) => String(e.drugId) === String(drugId)) : entries);
});

// POST /api/doses  — log a dose
app.post("/api/doses", (req, res) => {
  const { drugId, amountMg, takenAt, notes } = req.body;
  if (!drugId || !amountMg) {
    return res.status(400).json({ error: "drugId and amountMg are required" });
  }
  const drugs = readJSON(DRUGS_FILE);
  const drug = drugs.find((d) => d.id === Number(drugId));
  if (!drug) return res.status(404).json({ error: "Drug not found" });

  const doses = readJSON(DOSES_FILE);
  const dose = {
    id: nextId(doses),
    drugId: Number(drugId),
    amountMg: Number(amountMg),
    takenAt: takenAt || new Date().toISOString(),
    notes: notes || "",
    createdAt: new Date().toISOString(),
  };
  doses.push(dose);
  writeJSON(DOSES_FILE, doses);

  res.status(201).json({
    ...dose,
    drugName:           drug.name,
    unit:               drug.unit,
    percentOfMaxDaily:  parseFloat(((dose.amountMg / drug.maxDailyDose) * 100).toFixed(2)),
    percentOfMaxSingle: parseFloat(((dose.amountMg / drug.maxSingleDose) * 100).toFixed(2)),
  });
});

// DELETE /api/doses/:id
app.delete("/api/doses/:id", (req, res) => {
  const id = Number(req.params.id);
  const doses = readJSON(DOSES_FILE).filter((d) => d.id !== id);
  writeJSON(DOSES_FILE, doses);
  res.status(204).send();
});

// ─── PROFILES API ─────────────────────────────────────────────────────────────

// GET /api/profiles
app.get("/api/profiles", (req, res) => {
  res.json(readJSON(PROF_FILE));
});

// POST /api/profiles  — save a new profile
app.post("/api/profiles", (req, res) => {
  const { name, timeframeStart, timeframeEnd, medications } = req.body;
  if (!name) return res.status(400).json({ error: "name is required" });

  const profiles = readJSON(PROF_FILE);
  const profile = {
    id: nextId(profiles),
    name: name.trim(),
    timeframeStart: timeframeStart || "",
    timeframeEnd:   timeframeEnd   || "",
    medications:    medications    || [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  profiles.push(profile);
  writeJSON(PROF_FILE, profiles);
  res.status(201).json(profile);
});

// PUT /api/profiles/:id  — update a profile
app.put("/api/profiles/:id", (req, res) => {
  const id = Number(req.params.id);
  const profiles = readJSON(PROF_FILE);
  const idx = profiles.findIndex((p) => p.id === id);
  if (idx === -1) return res.status(404).json({ error: "Profile not found" });

  const { name, timeframeStart, timeframeEnd, medications } = req.body;
  profiles[idx] = {
    ...profiles[idx],
    name:           name           ?? profiles[idx].name,
    timeframeStart: timeframeStart ?? profiles[idx].timeframeStart,
    timeframeEnd:   timeframeEnd   ?? profiles[idx].timeframeEnd,
    medications:    medications    ?? profiles[idx].medications,
    updatedAt: new Date().toISOString(),
  };
  writeJSON(PROF_FILE, profiles);
  res.json(profiles[idx]);
});

// DELETE /api/profiles/:id
app.delete("/api/profiles/:id", (req, res) => {
  const id = Number(req.params.id);
  const profiles = readJSON(PROF_FILE).filter((p) => p.id !== id);
  writeJSON(PROF_FILE, profiles);
  res.status(204).send();
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`DoseGraph running at http://localhost:${PORT}`);
  console.log(`Data stored in: ${DATA_DIR}`);
});
