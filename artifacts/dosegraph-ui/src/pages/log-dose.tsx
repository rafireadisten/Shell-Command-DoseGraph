import { useState, useEffect, useRef } from "react";
import { Layout } from "@/components/layout";
import {
  LineChart, Line, XAxis, YAxis, Tooltip,
  CartesianGrid, ReferenceLine, ResponsiveContainer, Legend,
} from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const COLORS = [
  "#2563eb", "#16a34a", "#dc2626", "#d97706", "#7c3aed",
  "#0891b2", "#db2777", "#65a30d", "#ea580c", "#6366f1",
];

const ROUTES = [
  "Oral (PO)", "Sublingual (SL)", "Intravenous (IV)", "Intramuscular (IM)",
  "Subcutaneous (SQ)", "Inhaled", "Topical", "Transdermal (patch)",
  "Rectal (PR)", "Intranasal", "Ophthalmic", "Otic",
];

const FREQUENCIES = [
  "Once daily (QD)", "Twice daily (BID)", "Three times daily (TID)",
  "Four times daily (QID)", "Every 4 hours (Q4H)", "Every 6 hours (Q6H)",
  "Every 8 hours (Q8H)", "Every 12 hours (Q12H)", "Every other day (QOD)",
  "Weekly", "Twice weekly", "Monthly", "As needed (PRN)", "Once (single dose)",
];

type Drug = {
  id: number; name: string; genericName: string; drugClass: string;
  maxDailyDoseMg: number; maxSingleDoseMg: number; unit: string;
};

type DoseEntry = {
  id: number; drugId: number; drugName: string; drugUnit: string;
  amountMg: number; percentOfMaxDaily: number; percentOfMaxSingle: number;
  route: string | null; frequency: string | null;
  dateStart: string | null; dateEnd: string | null;
  ongoing: boolean; takenAt: string; notes?: string;
};

function todayDate() { return new Date().toISOString().slice(0, 10); }

function parseDate(s: string | null): Date | null {
  if (!s) return null;
  const d = new Date(s + "T00:00:00");
  return isNaN(d.getTime()) ? null : d;
}

function fmtDate(s: string | null) {
  const d = parseDate(s);
  if (!d) return "—";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function fmtDateShort(s: string | null) {
  const d = parseDate(s);
  if (!d) return "—";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "2-digit" });
}

function pctColor(p: number) {
  return p >= 100 ? "#dc2626" : p >= 75 ? "#d97706" : "#16a34a";
}

// ── Build a weekly timeline chart from dose entries ──────────────────────────
function buildTimelineData(doses: DoseEntry[]) {
  if (!doses.length) return { data: [], drugNames: [] };

  const today = new Date(); today.setHours(0, 0, 0, 0);

  // Find overall date range
  let minDate = today, maxDate = today;
  doses.forEach((d) => {
    const s = parseDate(d.dateStart || d.takenAt.slice(0, 10));
    const e = d.ongoing ? today : parseDate(d.dateEnd);
    if (s && s < minDate) minDate = s;
    if (e && e > maxDate) maxDate = e;
  });

  // Generate weekly ticks
  const ticks: Date[] = [];
  const cur = new Date(minDate);
  while (cur <= maxDate) {
    ticks.push(new Date(cur));
    cur.setDate(cur.getDate() + 7);
  }
  if (!ticks.length || ticks[ticks.length - 1] < maxDate) ticks.push(new Date(maxDate));

  const allDrugNames = [...new Set(doses.map((d) => d.drugName))];

  // For each tick, find which dose entries are active and use their pct
  const data = ticks.map((tick) => {
    const row: Record<string, string | number | null> = {
      date: tick.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "2-digit" }),
    };
    allDrugNames.forEach((name) => { row[name] = null; });

    // For each drug, find all entries active at this tick — pick the latest-started one
    allDrugNames.forEach((name) => {
      const candidates = doses.filter((d) => {
        if (d.drugName !== name) return false;
        const s = parseDate(d.dateStart || d.takenAt.slice(0, 10));
        const e = d.ongoing ? today : parseDate(d.dateEnd);
        if (!s) return false;
        return tick >= s && tick <= (e ?? today);
      });
      if (candidates.length) {
        // Use the most recently started entry
        candidates.sort((a, b) => {
          const sa = parseDate(a.dateStart || a.takenAt.slice(0, 10))!.getTime();
          const sb = parseDate(b.dateStart || b.takenAt.slice(0, 10))!.getTime();
          return sb - sa;
        });
        row[name] = parseFloat(candidates[0].percentOfMaxDaily.toFixed(1));
      }
    });
    return row;
  });

  return { data, drugNames: allDrugNames };
}

function TimelineTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const items = payload.filter((p: any) => p.value !== null && p.value !== undefined);
  if (!items.length) return null;
  return (
    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 14px", fontSize: 12, maxWidth: 220, boxShadow: "0 4px 16px rgba(0,0,0,0.10)" }}>
      <div style={{ fontWeight: 700, color: "#334155", marginBottom: 6, fontSize: 11 }}>{label}</div>
      {items.map((p: any) => (
        <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
          <span style={{ width: 9, height: 9, borderRadius: "50%", background: p.color, display: "inline-block", flexShrink: 0 }} />
          <span style={{ color: "#475569", flex: 1 }}>{p.name}</span>
          <span style={{ fontWeight: 700, color: pctColor(p.value) }}>{p.value.toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

const inputCls: React.CSSProperties = {
  width: "100%", padding: "9px 12px", border: "1px solid #cbd5e1",
  borderRadius: 8, fontSize: 14, boxSizing: "border-box", background: "#fff", outline: "none", color: "#1e293b",
};
const disabledInputCls: React.CSSProperties = { ...inputCls, background: "#f1f5f9", color: "#94a3b8", cursor: "not-allowed" };
const selectCls: React.CSSProperties = { ...inputCls, appearance: "none", cursor: "pointer" };
const labelCls: React.CSSProperties = { display: "block", fontSize: 11, fontWeight: 700, color: "#64748b", marginBottom: 5, textTransform: "uppercase" as const, letterSpacing: "0.05em" };
const sectionLabel: React.CSSProperties = { fontSize: 11, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase" as const, letterSpacing: "0.08em", marginBottom: 10, paddingBottom: 6, borderBottom: "1px solid #f1f5f9" };

export default function LogDose() {
  const [drugs, setDrugs] = useState<Drug[]>([]);
  const [doses, setDoses] = useState<DoseEntry[]>([]);
  const [search, setSearch] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedDrug, setSelectedDrug] = useState<Drug | null>(null);
  const [amount, setAmount] = useState("");
  const [route, setRoute] = useState("Oral (PO)");
  const [frequency, setFrequency] = useState("Once daily (QD)");
  const [dateStart, setDateStart] = useState(todayDate());
  const [ongoing, setOngoing] = useState(true);
  const [dateEnd, setDateEnd] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchDrugs = async () => { const r = await fetch(`${BASE}/api/drugs`); if (r.ok) setDrugs(await r.json()); };
  const fetchDoses = async () => { const r = await fetch(`${BASE}/api/doses`); if (r.ok) setDoses(await r.json()); };

  useEffect(() => { fetchDrugs(); fetchDoses(); }, []);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setShowDropdown(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const filtered = drugs.filter((d) =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    d.genericName.toLowerCase().includes(search.toLowerCase()) ||
    d.drugClass.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 12);

  const selectDrug = (d: Drug) => { setSelectedDrug(d); setSearch(d.name); setShowDropdown(false); };
  const showStatus = (text: string, ok: boolean) => { setStatus({ text, ok }); setTimeout(() => setStatus(null), 4000); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDrug) { showStatus("Select a medication.", false); return; }
    if (!amount || Number(amount) <= 0) { showStatus("Enter a valid dose amount.", false); return; }
    if (!dateStart) { showStatus("Enter a start date.", false); return; }
    if (!ongoing && !dateEnd) { showStatus("Enter an end date, or mark as ongoing.", false); return; }
    if (!ongoing && dateEnd && dateEnd < dateStart) { showStatus("End date cannot be before start date.", false); return; }
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE}/api/doses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          drugId: selectedDrug.id,
          amountMg: Number(amount),
          route, frequency, dateStart,
          ongoing,
          dateEnd: ongoing ? null : dateEnd,
          notes: notes.trim() || undefined,
        }),
      });
      if (res.ok) {
        const timeframe = ongoing
          ? `${fmtDate(dateStart)} → ongoing`
          : `${fmtDate(dateStart)} → ${fmtDate(dateEnd)}`;
        showStatus(`✓ ${selectedDrug.name} ${amount}${selectedDrug.unit} · ${timeframe}`, true);
        setAmount(""); setNotes(""); setDateStart(todayDate());
        setOngoing(true); setDateEnd(""); setRoute("Oral (PO)"); setFrequency("Once daily (QD)");
        await fetchDoses();
      } else {
        const err = await res.json();
        showStatus(err.error ?? "Failed to save.", false);
      }
    } catch { showStatus("Network error.", false); }
    finally { setSubmitting(false); }
  };

  const handleDelete = async (id: number) => {
    await fetch(`${BASE}/api/doses/${id}`, { method: "DELETE" });
    await fetchDoses();
  };

  const { data: chartData, drugNames } = buildTimelineData(doses);
  const colorMap: Record<string, string> = {};
  drugNames.forEach((n, i) => { colorMap[n] = COLORS[i % COLORS.length]; });

  const ongoingList = Object.values(
    doses.filter((d) => d.ongoing).reduce((acc, d) => { if (!acc[d.drugName]) acc[d.drugName] = d; return acc; }, {} as Record<string, DoseEntry>)
  );

  // Determine tick interval for chart based on data length
  const tickInterval = chartData.length <= 12 ? 0 : chartData.length <= 26 ? 1 : Math.floor(chartData.length / 12);

  return (
    <Layout>
      <div style={{ maxWidth: 980, margin: "0 auto", fontFamily: "system-ui, Arial, sans-serif" }}>

        {/* Header */}
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", margin: 0 }}>Medication Order Entry</h1>
          <p style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>
            Enter each prescription with its full timeframe — the chart plots dose percentage across the entire duration.
          </p>
        </div>

        {/* ── Form ── */}
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "24px 28px", marginBottom: 28, boxShadow: "0 1px 6px rgba(0,0,0,0.06)" }}>
          <form onSubmit={handleSubmit}>

            {/* Drug & Dose */}
            <div style={sectionLabel}>Drug &amp; Dose</div>
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 14, marginBottom: 16 }}>
              <div style={{ position: "relative" }} ref={dropdownRef}>
                <label style={labelCls}>Drug Name *</label>
                <input style={inputCls} placeholder="Search by name, generic, or drug class…"
                  value={search} autoComplete="off"
                  onChange={(e) => { setSearch(e.target.value); setSelectedDrug(null); setShowDropdown(true); }}
                  onFocus={() => setShowDropdown(true)}
                />
                {showDropdown && filtered.length > 0 && (
                  <div style={{ position: "absolute", top: "100%", left: 0, right: 0, zIndex: 100, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, marginTop: 2, boxShadow: "0 8px 24px rgba(0,0,0,0.12)", maxHeight: 260, overflowY: "auto" }}>
                    {filtered.map((d) => (
                      <button key={d.id} type="button" onClick={() => selectDrug(d)}
                        style={{ display: "block", width: "100%", textAlign: "left", padding: "9px 14px", border: "none", background: "none", cursor: "pointer", borderBottom: "1px solid #f1f5f9" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13, color: "#1e293b" }}>{d.name}</div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>{d.genericName} · {d.drugClass} · max {d.maxDailyDoseMg} {d.unit}/day</div>
                      </button>
                    ))}
                  </div>
                )}
                {selectedDrug && (
                  <div style={{ marginTop: 5, fontSize: 12, color: "#16a34a", fontWeight: 600 }}>
                    ✓ {selectedDrug.genericName} — max {selectedDrug.maxDailyDoseMg} {selectedDrug.unit}/day
                  </div>
                )}
              </div>
              <div>
                <label style={labelCls}>Dose ({selectedDrug?.unit ?? "mg"}) *</label>
                <input style={inputCls} type="number" step="0.01" min="0"
                  placeholder={selectedDrug ? `e.g. ${selectedDrug.maxSingleDoseMg}` : "Amount"}
                  value={amount} onChange={(e) => setAmount(e.target.value)}
                />
                {selectedDrug && amount && Number(amount) > 0 && (
                  <div style={{ marginTop: 5, fontSize: 12, fontWeight: 700, color: pctColor((Number(amount) / selectedDrug.maxDailyDoseMg) * 100) }}>
                    {((Number(amount) / selectedDrug.maxDailyDoseMg) * 100).toFixed(1)}% of daily max
                  </div>
                )}
              </div>
            </div>

            {/* Route & Frequency */}
            <div style={sectionLabel}>Route &amp; Frequency</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
              <div>
                <label style={labelCls}>Route *</label>
                <div style={{ position: "relative" }}>
                  <select style={selectCls} value={route} onChange={(e) => setRoute(e.target.value)}>
                    {ROUTES.map((r) => <option key={r}>{r}</option>)}
                  </select>
                  <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#64748b", fontSize: 12 }}>▼</span>
                </div>
              </div>
              <div>
                <label style={labelCls}>Frequency *</label>
                <div style={{ position: "relative" }}>
                  <select style={selectCls} value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                    {FREQUENCIES.map((f) => <option key={f}>{f}</option>)}
                  </select>
                  <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#64748b", fontSize: 12 }}>▼</span>
                </div>
              </div>
            </div>

            {/* Timeframe */}
            <div style={sectionLabel}>Prescription Timeframe</div>
            <div style={{
              background: ongoing ? "#f0fdf4" : "#fffbeb",
              border: `1px solid ${ongoing ? "#86efac" : "#fde68a"}`,
              borderRadius: 10, padding: "16px 18px", marginBottom: 16,
            }}>
              <div style={{ display: "grid", gridTemplateColumns: "auto 1fr 1fr", gap: 16, alignItems: "start" }}>

                {/* Status toggle */}
                <div>
                  <label style={{ ...labelCls, color: ongoing ? "#15803d" : "#92400e" }}>Status</label>
                  <button type="button"
                    onClick={() => { setOngoing(!ongoing); if (!ongoing) setDateEnd(""); }}
                    style={{
                      padding: "8px 18px", borderRadius: 24, border: "none", cursor: "pointer",
                      fontWeight: 700, fontSize: 13, minWidth: 148, whiteSpace: "nowrap" as const,
                      background: ongoing ? "#16a34a" : "#e2e8f0",
                      color: ongoing ? "#fff" : "#64748b",
                      boxShadow: ongoing ? "0 2px 8px rgba(22,163,74,0.25)" : "none",
                    }}>
                    {ongoing ? "● Active / Ongoing" : "○ Discontinued"}
                  </button>
                  <div style={{ fontSize: 11, marginTop: 5, fontWeight: 500, color: ongoing ? "#16a34a" : "#92400e" }}>
                    {ongoing ? "No end date needed" : "Set end date →"}
                  </div>
                </div>

                {/* Start date */}
                <div>
                  <label style={labelCls}>Start Date *</label>
                  <input style={inputCls} type="date" value={dateStart} onChange={(e) => setDateStart(e.target.value)} />
                  <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>When the prescription began</div>
                </div>

                {/* End date */}
                <div>
                  <label style={{ ...labelCls, color: ongoing ? "#94a3b8" : "#92400e" }}>
                    End Date {ongoing ? "" : "*"}
                  </label>
                  <input
                    style={ongoing ? disabledInputCls : inputCls}
                    type="date" disabled={ongoing}
                    min={dateStart}
                    value={dateEnd} onChange={(e) => setDateEnd(e.target.value)}
                  />
                  <div style={{ fontSize: 11, color: ongoing ? "#94a3b8" : "#64748b", marginTop: 4 }}>
                    {ongoing ? "Still being taken" : "When the prescription ended"}
                  </div>
                </div>
              </div>

              {/* Timeframe preview */}
              {dateStart && (
                <div style={{
                  marginTop: 14, padding: "10px 14px", background: "#fff",
                  border: `1px solid ${ongoing ? "#86efac" : "#fde68a"}`,
                  borderRadius: 8, fontSize: 13, fontWeight: 600,
                  color: ongoing ? "#15803d" : "#92400e",
                  display: "flex", alignItems: "center", gap: 8,
                }}>
                  <span style={{ fontSize: 16 }}>{ongoing ? "📅" : "📆"}</span>
                  <span>
                    {fmtDate(dateStart)}
                    <span style={{ margin: "0 8px", color: "#94a3b8" }}>→</span>
                    {ongoing
                      ? <span style={{ color: "#16a34a" }}>Ongoing ●</span>
                      : dateEnd
                        ? <span>{fmtDate(dateEnd)}</span>
                        : <span style={{ color: "#d97706" }}>End date required</span>
                    }
                  </span>
                  {dateStart && dateEnd && !ongoing && (
                    <span style={{ marginLeft: "auto", fontSize: 11, color: "#64748b", fontWeight: 500 }}>
                      {Math.round((new Date(dateEnd).getTime() - new Date(dateStart).getTime()) / (1000 * 60 * 60 * 24))} days
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Notes */}
            <div style={{ marginBottom: 20 }}>
              <label style={labelCls}>Clinical Notes (optional)</label>
              <input style={inputCls} placeholder="e.g. take with food, avoid grapefruit, titrate per response…"
                value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            {/* Submit */}
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <button type="submit" disabled={submitting} style={{
                padding: "11px 32px", borderRadius: 8, border: "none",
                background: "#2563eb", color: "#fff", fontWeight: 700, fontSize: 14,
                cursor: submitting ? "not-allowed" : "pointer", opacity: submitting ? 0.7 : 1,
              }}>
                {submitting ? "Saving…" : "+ Add Medication Order"}
              </button>
              {status && (
                <div style={{
                  padding: "8px 16px", borderRadius: 20, fontSize: 13, fontWeight: 600,
                  background: status.ok ? "#dcfce7" : "#fee2e2",
                  color: status.ok ? "#15803d" : "#dc2626",
                  border: `1px solid ${status.ok ? "#86efac" : "#fca5a5"}`,
                }}>{status.text}</div>
              )}
            </div>
          </form>
        </div>

        {/* ── Active medications banner ── */}
        {ongoingList.length > 0 && (
          <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 12, padding: "14px 20px", marginBottom: 24 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#15803d", marginBottom: 8 }}>
              ● Active Medications ({ongoingList.length})
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {ongoingList.map((d) => (
                <span key={d.drugName} style={{ background: "#fff", border: "1px solid #86efac", borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: 600, color: "#15803d" }}>
                  {d.drugName} {d.amountMg}{d.drugUnit}
                  {d.frequency ? ` · ${d.frequency}` : ""}
                  <span style={{ color: pctColor(d.percentOfMaxDaily), marginLeft: 6 }}>{d.percentOfMaxDaily.toFixed(1)}%</span>
                  <span style={{ marginLeft: 6, color: "#94a3b8", fontWeight: 400, fontSize: 11 }}>since {fmtDateShort(d.dateStart)}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── Timeline chart ── */}
        {chartData.length > 0 && (
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "20px 8px 12px 0", marginBottom: 28, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
            <div style={{ paddingLeft: 20, marginBottom: 4 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", margin: 0 }}>Prescription Timeline — % of FDA Max Daily Dose</h2>
              <p style={{ fontSize: 12, color: "#64748b", marginTop: 3 }}>
                Each line spans the full timeframe of the prescription · hover to inspect
              </p>
            </div>
            <ResponsiveContainer width="100%" height={310}>
              <LineChart data={chartData} margin={{ top: 12, right: 32, left: 0, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  interval={tickInterval}
                  angle={-30} textAnchor="end" height={52}
                />
                <YAxis
                  unit="%" domain={[0, 115]} width={54}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip content={<TimelineTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 4 }} />
                <ReferenceLine y={100} stroke="#dc2626" strokeDasharray="5 3" strokeWidth={1.5}
                  label={{ value: "FDA max", position: "insideTopRight", fontSize: 11, fill: "#dc2626", dy: -4 }} />
                <ReferenceLine y={75} stroke="#d97706" strokeDasharray="4 3" strokeWidth={1}
                  label={{ value: "75%", position: "insideTopRight", fontSize: 10, fill: "#d97706", dy: -4 }} />
                {drugNames.map((name) => (
                  <Line
                    key={name}
                    type="stepAfter"
                    dataKey={name}
                    stroke={colorMap[name]}
                    strokeWidth={3}
                    dot={false}
                    activeDot={{ r: 6, strokeWidth: 2, fill: "#fff", stroke: colorMap[name] }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* ── Medication orders table ── */}
        {doses.length > 0 && (
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #f1f5f9" }}>
              <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: 0 }}>Medication Orders</h2>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    {["Drug", "Dose", "Route", "Frequency", "Timeframe", "Duration", "% Daily Max", "Status", "Notes", ""].map((h) => (
                      <th key={h} style={{ padding: "10px 14px", textAlign: "left", fontWeight: 700, color: "#475569", fontSize: 11, whiteSpace: "nowrap", borderBottom: "1px solid #e2e8f0", textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...doses].sort((a, b) => {
                    const da = parseDate(a.dateStart || a.takenAt.slice(0, 10))?.getTime() ?? 0;
                    const db2 = parseDate(b.dateStart || b.takenAt.slice(0, 10))?.getTime() ?? 0;
                    return db2 - da;
                  }).map((d) => {
                    const startD = parseDate(d.dateStart || d.takenAt.slice(0, 10));
                    const endD = d.ongoing ? new Date() : parseDate(d.dateEnd);
                    const daysActive = startD && endD
                      ? Math.round((endD.getTime() - startD.getTime()) / (1000 * 60 * 60 * 24))
                      : null;

                    return (
                      <tr key={d.id}
                        style={{ borderBottom: "1px solid #f1f5f9", borderLeft: `3px solid ${colorMap[d.drugName] ?? "#e2e8f0"}` }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        <td style={{ padding: "10px 14px" }}>
                          <div style={{ fontWeight: 700, color: "#1e293b" }}>{d.drugName}</div>
                          <div style={{ fontSize: 11, color: "#64748b" }}>{d.drugUnit}</div>
                        </td>
                        <td style={{ padding: "10px 14px", fontWeight: 600, color: "#334155", whiteSpace: "nowrap" }}>
                          {d.amountMg} {d.drugUnit}
                        </td>
                        <td style={{ padding: "10px 14px", color: "#475569", whiteSpace: "nowrap" }}>{d.route ?? "—"}</td>
                        <td style={{ padding: "10px 14px", color: "#475569", whiteSpace: "nowrap" }}>{d.frequency ?? "—"}</td>

                        {/* Timeframe — the key column */}
                        <td style={{ padding: "10px 14px", whiteSpace: "nowrap" }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
                            {fmtDateShort(d.dateStart || d.takenAt.slice(0, 10))}
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
                            <span style={{ fontSize: 11, color: "#94a3b8" }}>→</span>
                            {d.ongoing
                              ? <span style={{ fontSize: 12, fontWeight: 700, color: "#16a34a" }}>ongoing ●</span>
                              : <span style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>{fmtDateShort(d.dateEnd)}</span>
                            }
                          </div>
                        </td>

                        <td style={{ padding: "10px 14px", color: "#64748b", whiteSpace: "nowrap", fontSize: 12 }}>
                          {daysActive !== null ? (d.ongoing ? `${daysActive}d+` : `${daysActive}d`) : "—"}
                        </td>

                        <td style={{ padding: "10px 14px", fontWeight: 700, color: pctColor(d.percentOfMaxDaily), whiteSpace: "nowrap" }}>
                          {d.percentOfMaxDaily.toFixed(1)}%
                        </td>

                        <td style={{ padding: "10px 14px" }}>
                          <span style={{
                            display: "inline-flex", alignItems: "center", gap: 5,
                            padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700,
                            background: d.ongoing ? "#dcfce7" : "#f1f5f9",
                            color: d.ongoing ? "#15803d" : "#64748b",
                            border: `1px solid ${d.ongoing ? "#86efac" : "#e2e8f0"}`,
                          }}>
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: d.ongoing ? "#16a34a" : "#94a3b8", display: "inline-block" }} />
                            {d.ongoing ? "Active" : "Ended"}
                          </span>
                        </td>

                        <td style={{ padding: "10px 14px", color: "#64748b", maxWidth: 160 }}>{d.notes ?? "—"}</td>
                        <td style={{ padding: "10px 14px" }}>
                          <button onClick={() => handleDelete(d.id)}
                            style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444", fontSize: 16, padding: "2px 6px", borderRadius: 4 }}
                            title="Remove order">✕</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {doses.length === 0 && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 200, background: "#f8fafc", border: "2px dashed #e2e8f0", borderRadius: 16, color: "#94a3b8" }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>📋</div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>No medication orders yet</div>
            <div style={{ fontSize: 13, marginTop: 4 }}>Use the form above to enter your first prescription.</div>
          </div>
        )}
      </div>
    </Layout>
  );
}
