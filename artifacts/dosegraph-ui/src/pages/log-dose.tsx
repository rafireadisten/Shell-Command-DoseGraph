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
  "Oral (PO)",
  "Sublingual (SL)",
  "Intravenous (IV)",
  "Intramuscular (IM)",
  "Subcutaneous (SQ)",
  "Inhaled",
  "Topical",
  "Transdermal (patch)",
  "Rectal (PR)",
  "Intranasal",
  "Ophthalmic",
  "Otic",
];

const FREQUENCIES = [
  "Once daily (QD)",
  "Twice daily (BID)",
  "Three times daily (TID)",
  "Four times daily (QID)",
  "Every 4 hours (Q4H)",
  "Every 6 hours (Q6H)",
  "Every 8 hours (Q8H)",
  "Every 12 hours (Q12H)",
  "Every other day (QOD)",
  "Weekly",
  "Twice weekly",
  "Monthly",
  "As needed (PRN)",
  "Once (single dose)",
];

type Drug = {
  id: number;
  name: string;
  genericName: string;
  drugClass: string;
  maxDailyDoseMg: number;
  maxSingleDoseMg: number;
  unit: string;
};

type DoseEntry = {
  id: number;
  drugId: number;
  drugName: string;
  drugUnit: string;
  amountMg: number;
  percentOfMaxDaily: number;
  percentOfMaxSingle: number;
  route: string | null;
  frequency: string | null;
  dateStart: string | null;
  dateEnd: string | null;
  ongoing: boolean;
  takenAt: string;
  notes?: string;
};

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function pctColor(p: number) {
  return p >= 100 ? "#dc2626" : p >= 75 ? "#d97706" : "#16a34a";
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const items = payload.filter((p: any) => p.value !== null && p.value !== undefined);
  return (
    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 14px", fontSize: 12, maxWidth: 240, boxShadow: "0 4px 16px rgba(0,0,0,0.1)" }}>
      <div style={{ fontWeight: 700, marginBottom: 6, color: "#334155", fontSize: 11 }}>{label}</div>
      {items.map((p: any) => (
        <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
          <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: p.color, flexShrink: 0 }} />
          <span style={{ color: "#475569", flex: 1 }}>{p.name}</span>
          <span style={{ fontWeight: 700, marginLeft: 8, color: pctColor(p.value) }}>
            {typeof p.value === "number" ? `${p.value.toFixed(1)}%` : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}

const inputCls: React.CSSProperties = {
  width: "100%", padding: "9px 12px", border: "1px solid #cbd5e1",
  borderRadius: 8, fontSize: 14, boxSizing: "border-box",
  background: "#fff", outline: "none", color: "#1e293b",
};

const disabledInputCls: React.CSSProperties = {
  ...inputCls, background: "#f1f5f9", color: "#94a3b8", cursor: "not-allowed",
};

const selectCls: React.CSSProperties = {
  ...inputCls, appearance: "none", cursor: "pointer",
};

const labelCls: React.CSSProperties = {
  display: "block", fontSize: 11, fontWeight: 700,
  color: "#64748b", marginBottom: 5, textTransform: "uppercase" as const, letterSpacing: "0.05em",
};

const sectionLabel: React.CSSProperties = {
  fontSize: 11, fontWeight: 800, color: "#94a3b8",
  textTransform: "uppercase" as const, letterSpacing: "0.08em",
  marginBottom: 10, paddingBottom: 6, borderBottom: "1px solid #f1f5f9",
};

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
  const showStatus = (text: string, ok: boolean) => { setStatus({ text, ok }); setTimeout(() => setStatus(null), 3500); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDrug) { showStatus("Select a medication from the list.", false); return; }
    if (!amount || Number(amount) <= 0) { showStatus("Enter a valid dose amount.", false); return; }
    if (!ongoing && !dateEnd) { showStatus("Enter an end date or mark as ongoing.", false); return; }
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE}/api/doses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          drugId: selectedDrug.id,
          amountMg: Number(amount),
          route,
          frequency,
          dateStart,
          ongoing,
          dateEnd: ongoing ? null : dateEnd,
          notes: notes.trim() || undefined,
        }),
      });
      if (res.ok) {
        showStatus(`✓ Added ${selectedDrug.name} ${amount} ${selectedDrug.unit} ${route} ${frequency}`, true);
        setAmount(""); setNotes(""); setDateStart(todayDate());
        setOngoing(true); setDateEnd("");
        setRoute("Oral (PO)"); setFrequency("Once daily (QD)");
        await fetchDoses();
      } else {
        const err = await res.json();
        showStatus(err.error ?? "Failed to save.", false);
      }
    } catch { showStatus("Network error. Please try again.", false); }
    finally { setSubmitting(false); }
  };

  const handleDelete = async (id: number) => {
    await fetch(`${BASE}/api/doses/${id}`, { method: "DELETE" });
    await fetchDoses();
  };

  // Chart
  const allDrugNames = [...new Set(doses.map((d) => d.drugName))];
  const colorMap: Record<string, string> = {};
  allDrugNames.forEach((n, i) => { colorMap[n] = COLORS[i % COLORS.length]; });
  const chartData = doses.map((d) => {
    const pt: Record<string, string | number | null> = { time: d.dateStart ? fmtDate(d.dateStart) : formatTime(d.takenAt) };
    allDrugNames.forEach((n) => { pt[n] = null; });
    pt[d.drugName] = parseFloat(d.percentOfMaxDaily.toFixed(1));
    return pt;
  });

  const ongoingList = Object.values(
    doses.filter((d) => d.ongoing).reduce((acc, d) => { if (!acc[d.drugName]) acc[d.drugName] = d; return acc; }, {} as Record<string, DoseEntry>)
  );

  return (
    <Layout>
      <div style={{ maxWidth: 960, margin: "0 auto", fontFamily: "system-ui, Arial, sans-serif" }}>

        {/* Header */}
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", margin: 0 }}>Medication Order Entry</h1>
          <p style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>
            Enter prescriptions as you would in an outpatient chart — drug, dose, route, frequency, and duration.
          </p>
        </div>

        {/* Form card */}
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "24px 28px", marginBottom: 28, boxShadow: "0 1px 6px rgba(0,0,0,0.06)" }}>
          <form onSubmit={handleSubmit}>

            {/* Section: Drug & Dose */}
            <div style={sectionLabel}>Drug &amp; Dose</div>
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 14, marginBottom: 16 }}>

              {/* Drug search */}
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

              {/* Dose amount */}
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

            {/* Section: Route & Frequency */}
            <div style={sectionLabel}>Route &amp; Frequency</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
              <div>
                <label style={labelCls}>Route *</label>
                <div style={{ position: "relative" }}>
                  <select style={selectCls} value={route} onChange={(e) => setRoute(e.target.value)}>
                    {ROUTES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                  <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#64748b", fontSize: 12 }}>▼</span>
                </div>
              </div>
              <div>
                <label style={labelCls}>Frequency *</label>
                <div style={{ position: "relative" }}>
                  <select style={selectCls} value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                    {FREQUENCIES.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                  <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#64748b", fontSize: 12 }}>▼</span>
                </div>
              </div>
            </div>

            {/* Section: Duration */}
            <div style={sectionLabel}>Duration</div>
            <div style={{
              background: ongoing ? "#f0fdf4" : "#fffbeb",
              border: `1px solid ${ongoing ? "#86efac" : "#fde68a"}`,
              borderRadius: 10, padding: "16px 18px", marginBottom: 16,
            }}>
              <div style={{ display: "grid", gridTemplateColumns: "auto 1fr 1fr", gap: 16, alignItems: "start" }}>

                {/* Ongoing toggle */}
                <div>
                  <label style={{ ...labelCls, color: ongoing ? "#15803d" : "#92400e" }}>Status</label>
                  <button type="button" onClick={() => { setOngoing(!ongoing); if (!ongoing) setDateEnd(""); }}
                    style={{
                      padding: "8px 18px", borderRadius: 24, border: "none", cursor: "pointer",
                      fontWeight: 700, fontSize: 13, minWidth: 140, whiteSpace: "nowrap",
                      background: ongoing ? "#16a34a" : "#e2e8f0",
                      color: ongoing ? "#fff" : "#64748b",
                      boxShadow: ongoing ? "0 2px 8px rgba(22,163,74,0.25)" : "none",
                    }}>
                    {ongoing ? "● Active / Ongoing" : "○ Discontinued"}
                  </button>
                </div>

                {/* Start date */}
                <div>
                  <label style={labelCls}>Start Date *</label>
                  <input style={inputCls} type="date" value={dateStart} onChange={(e) => setDateStart(e.target.value)} />
                </div>

                {/* End date */}
                <div>
                  <label style={{ ...labelCls, color: ongoing ? "#94a3b8" : "#92400e" }}>
                    End Date {ongoing ? "(ongoing)" : "*"}
                  </label>
                  <input
                    style={ongoing ? disabledInputCls : inputCls}
                    type="date" disabled={ongoing}
                    value={dateEnd} onChange={(e) => setDateEnd(e.target.value)}
                  />
                </div>
              </div>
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

        {/* Active medications banner */}
        {ongoingList.length > 0 && (
          <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 12, padding: "14px 20px", marginBottom: 24 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#15803d", marginBottom: 8 }}>
              ● Active Medications ({ongoingList.length})
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {ongoingList.map((d) => (
                <span key={d.drugName} style={{ background: "#fff", border: "1px solid #86efac", borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: 600, color: "#15803d" }}>
                  {d.drugName} {d.amountMg}{d.drugUnit} {d.route ? `· ${d.route}` : ""} {d.frequency ? `· ${d.frequency}` : ""}
                  <span style={{ color: pctColor(d.percentOfMaxDaily), marginLeft: 6 }}>{d.percentOfMaxDaily.toFixed(1)}%</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Chart */}
        {doses.length > 0 && (
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "20px 8px 12px 0", marginBottom: 28, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
            <div style={{ paddingLeft: 20, marginBottom: 12 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", margin: 0 }}>Dose History — % of FDA Max Daily Dose</h2>
              <p style={{ fontSize: 12, color: "#64748b", marginTop: 3 }}>{doses.length} order{doses.length !== 1 ? "s" : ""} recorded</p>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData} margin={{ top: 8, right: 28, left: 0, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: "#64748b" }} interval="preserveStartEnd" angle={-25} textAnchor="end" height={48} />
                <YAxis unit="%" domain={[0, 110]} tick={{ fontSize: 11, fill: "#64748b" }} width={52} tickFormatter={(v) => `${v}%`} />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <ReferenceLine y={100} stroke="#dc2626" strokeDasharray="5 3" strokeWidth={1.5} label={{ value: "Max dose", position: "insideTopRight", fontSize: 11, fill: "#dc2626", dy: -4 }} />
                <ReferenceLine y={75} stroke="#d97706" strokeDasharray="5 3" strokeWidth={1} label={{ value: "75%", position: "insideTopRight", fontSize: 10, fill: "#d97706", dy: -4 }} />
                {allDrugNames.map((name) => (
                  <Line key={name} type="monotone" dataKey={name} stroke={colorMap[name]} strokeWidth={2.5}
                    dot={{ r: 5, strokeWidth: 2, fill: "#fff", stroke: colorMap[name] }}
                    connectNulls={false} isAnimationActive={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Medication orders table */}
        {doses.length > 0 && (
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #f1f5f9" }}>
              <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: 0 }}>Medication Orders</h2>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    {["Drug", "Dose", "Route", "Frequency", "% Daily Max", "Start", "End", "Status", "Notes", ""].map((h) => (
                      <th key={h} style={{ padding: "10px 14px", textAlign: "left", fontWeight: 700, color: "#475569", fontSize: 11, whiteSpace: "nowrap", borderBottom: "1px solid #e2e8f0", textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...doses].reverse().map((d) => (
                    <tr key={d.id} style={{ borderBottom: "1px solid #f1f5f9" }}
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
                      <td style={{ padding: "10px 14px", fontWeight: 700, color: pctColor(d.percentOfMaxDaily), whiteSpace: "nowrap" }}>
                        {d.percentOfMaxDaily.toFixed(1)}%
                      </td>
                      <td style={{ padding: "10px 14px", color: "#475569", whiteSpace: "nowrap" }}>{fmtDate(d.dateStart)}</td>
                      <td style={{ padding: "10px 14px", color: "#475569", whiteSpace: "nowrap" }}>{fmtDate(d.dateEnd)}</td>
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
                        <button onClick={() => handleDelete(d.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444", fontSize: 16, padding: "2px 6px", borderRadius: 4 }} title="Remove order">✕</button>
                      </td>
                    </tr>
                  ))}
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
