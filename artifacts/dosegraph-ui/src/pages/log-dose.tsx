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
  amountMg: number;
  percentOfMaxDaily: number;
  percentOfMaxSingle: number;
  takenAt: string;
  notes?: string;
};

function nowLocalDatetime(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  return d.toISOString().slice(0, 16);
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const items = payload.filter((p: any) => p.value !== null && p.value !== undefined);
  return (
    <div style={{
      background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10,
      padding: "10px 14px", fontSize: 12, maxWidth: 240,
      boxShadow: "0 4px 16px rgba(0,0,0,0.1)",
    }}>
      <div style={{ fontWeight: 700, marginBottom: 6, color: "#334155", fontSize: 11 }}>{label}</div>
      {items.map((p: any) => (
        <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
          <span style={{
            display: "inline-block", width: 10, height: 10,
            borderRadius: "50%", background: p.color, flexShrink: 0,
          }} />
          <span style={{ color: "#475569", flex: 1 }}>{p.name}</span>
          <span style={{
            fontWeight: 700, marginLeft: 8,
            color: p.value >= 100 ? "#dc2626" : p.value >= 75 ? "#d97706" : "#16a34a",
          }}>
            {typeof p.value === "number" ? `${p.value.toFixed(1)}%` : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function LogDose() {
  const [drugs, setDrugs] = useState<Drug[]>([]);
  const [doses, setDoses] = useState<DoseEntry[]>([]);
  const [search, setSearch] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedDrug, setSelectedDrug] = useState<Drug | null>(null);
  const [amount, setAmount] = useState("");
  const [takenAt, setTakenAt] = useState(nowLocalDatetime());
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchDrugs = async () => {
    const res = await fetch(`${BASE}/api/drugs`);
    if (res.ok) setDrugs(await res.json());
  };

  const fetchDoses = async () => {
    const res = await fetch(`${BASE}/api/doses`);
    if (res.ok) setDoses(await res.json());
  };

  useEffect(() => {
    fetchDrugs();
    fetchDoses();
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = drugs.filter((d) =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    d.genericName.toLowerCase().includes(search.toLowerCase()) ||
    d.drugClass.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 12);

  const selectDrug = (d: Drug) => {
    setSelectedDrug(d);
    setSearch(d.name);
    setShowDropdown(false);
  };

  const showStatus = (text: string, ok: boolean) => {
    setStatus({ text, ok });
    setTimeout(() => setStatus(null), 3500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDrug) { showStatus("Select a medication from the list.", false); return; }
    if (!amount || Number(amount) <= 0) { showStatus("Enter a valid dose amount.", false); return; }
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE}/api/doses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          drugId: selectedDrug.id,
          amountMg: Number(amount),
          takenAt: new Date(takenAt).toISOString(),
          notes: notes.trim() || undefined,
        }),
      });
      if (res.ok) {
        showStatus(`✓ Logged ${amount} ${selectedDrug.unit} of ${selectedDrug.name}`, true);
        setAmount("");
        setNotes("");
        setTakenAt(nowLocalDatetime());
        await fetchDoses();
      } else {
        const err = await res.json();
        showStatus(err.error ?? "Failed to log dose.", false);
      }
    } catch {
      showStatus("Network error. Please try again.", false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    await fetch(`${BASE}/api/doses/${id}`, { method: "DELETE" });
    await fetchDoses();
  };

  // ── Build chart data ──────────────────────────────────────────────
  const allDrugNames = [...new Set(doses.map((d) => d.drugName))];
  const colorMap: Record<string, string> = {};
  allDrugNames.forEach((n, i) => { colorMap[n] = COLORS[i % COLORS.length]; });

  // Group by time label, one point per dose (chronological)
  const chartData = doses.map((d) => {
    const point: Record<string, string | number | null> = {
      time: formatTime(d.takenAt),
    };
    // Set all drugs to null by default, fill in this drug's value
    allDrugNames.forEach((n) => { point[n] = null; });
    point[d.drugName] = parseFloat(d.percentOfMaxDaily.toFixed(1));
    return point;
  });

  const inputCls: React.CSSProperties = {
    width: "100%", padding: "9px 12px", border: "1px solid #e2e8f0",
    borderRadius: 8, fontSize: 14, boxSizing: "border-box",
    background: "#fff", outline: "none",
  };

  return (
    <Layout>
      <div style={{ maxWidth: 900, margin: "0 auto", fontFamily: "system-ui, Arial, sans-serif" }}>

        {/* ── Header ── */}
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", margin: 0 }}>Log a Dose</h1>
          <p style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>
            Record a medication dose taken now or at a specific time. Each entry is charted as % of FDA maximum daily dose.
          </p>
        </div>

        {/* ── Form card ── */}
        <div style={{
          background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16,
          padding: "24px 28px", marginBottom: 32,
          boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
        }}>
          <form onSubmit={handleSubmit}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>

              {/* Drug search */}
              <div style={{ position: "relative" }} ref={dropdownRef}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 6 }}>
                  Medication *
                </label>
                <input
                  style={inputCls}
                  placeholder="Search drug name or class…"
                  value={search}
                  autoComplete="off"
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setSelectedDrug(null);
                    setShowDropdown(true);
                  }}
                  onFocus={() => setShowDropdown(true)}
                />
                {showDropdown && filtered.length > 0 && (
                  <div style={{
                    position: "absolute", top: "100%", left: 0, right: 0, zIndex: 100,
                    background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, marginTop: 2,
                    boxShadow: "0 8px 24px rgba(0,0,0,0.12)", maxHeight: 260, overflowY: "auto",
                  }}>
                    {filtered.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => selectDrug(d)}
                        style={{
                          display: "block", width: "100%", textAlign: "left",
                          padding: "9px 14px", border: "none", background: "none",
                          cursor: "pointer", borderBottom: "1px solid #f1f5f9",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13, color: "#1e293b" }}>{d.name}</div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>
                          {d.genericName} · {d.drugClass} · max {d.maxDailyDoseMg} {d.unit}/day
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {selectedDrug && (
                  <div style={{
                    marginTop: 6, fontSize: 12, color: "#16a34a", fontWeight: 600,
                    display: "flex", alignItems: "center", gap: 4,
                  }}>
                    ✓ {selectedDrug.genericName} — max {selectedDrug.maxDailyDoseMg} {selectedDrug.unit}/day
                  </div>
                )}
              </div>

              {/* Amount */}
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 6 }}>
                  Dose Amount ({selectedDrug?.unit ?? "mg"}) *
                </label>
                <input
                  style={inputCls}
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder={`e.g. ${selectedDrug?.maxSingleDoseMg ?? 10}`}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                {selectedDrug && amount && Number(amount) > 0 && (
                  <div style={{ marginTop: 6, fontSize: 12, fontWeight: 600,
                    color: (Number(amount) / selectedDrug.maxDailyDoseMg * 100) >= 100 ? "#dc2626"
                      : (Number(amount) / selectedDrug.maxDailyDoseMg * 100) >= 75 ? "#d97706" : "#16a34a",
                  }}>
                    {((Number(amount) / selectedDrug.maxDailyDoseMg) * 100).toFixed(1)}% of daily max
                  </div>
                )}
              </div>

              {/* Timestamp */}
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 6 }}>
                  Date &amp; Time Taken
                </label>
                <input
                  style={inputCls}
                  type="datetime-local"
                  value={takenAt}
                  onChange={(e) => setTakenAt(e.target.value)}
                />
              </div>

              {/* Notes */}
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 6 }}>
                  Notes (optional)
                </label>
                <input
                  style={inputCls}
                  placeholder="e.g. with food, PRN for pain…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  padding: "10px 28px", borderRadius: 8, border: "none",
                  background: "#2563eb", color: "#fff", fontWeight: 700,
                  fontSize: 14, cursor: submitting ? "not-allowed" : "pointer",
                  opacity: submitting ? 0.7 : 1,
                }}
              >
                {submitting ? "Logging…" : "+ Log Dose"}
              </button>
              {status && (
                <div style={{
                  padding: "8px 16px", borderRadius: 20, fontSize: 13, fontWeight: 600,
                  background: status.ok ? "#dcfce7" : "#fee2e2",
                  color: status.ok ? "#15803d" : "#dc2626",
                  border: `1px solid ${status.ok ? "#86efac" : "#fca5a5"}`,
                }}>
                  {status.text}
                </div>
              )}
            </div>
          </form>
        </div>

        {/* ── Chart ── */}
        {doses.length > 0 && (
          <div style={{
            background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16,
            padding: "20px 8px 12px 0", marginBottom: 32,
            boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
          }}>
            <div style={{ paddingLeft: 20, marginBottom: 12 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", margin: 0 }}>
                Dose Log — % of FDA Max Daily Dose
              </h2>
              <p style={{ fontSize: 12, color: "#64748b", marginTop: 3 }}>
                Each point is a logged dose · {doses.length} total entr{doses.length !== 1 ? "ies" : "y"}
              </p>
            </div>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={chartData} margin={{ top: 8, right: 28, left: 0, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  interval="preserveStartEnd"
                  angle={-30}
                  textAnchor="end"
                  height={48}
                />
                <YAxis
                  unit="%"
                  domain={[0, 110]}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  width={52}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <ReferenceLine
                  y={100}
                  stroke="#dc2626"
                  strokeDasharray="5 3"
                  strokeWidth={1.5}
                  label={{ value: "Max dose", position: "insideTopRight", fontSize: 11, fill: "#dc2626", dy: -4 }}
                />
                <ReferenceLine
                  y={75}
                  stroke="#d97706"
                  strokeDasharray="5 3"
                  strokeWidth={1}
                  label={{ value: "75%", position: "insideTopRight", fontSize: 10, fill: "#d97706", dy: -4 }}
                />
                {allDrugNames.map((name) => (
                  <Line
                    key={name}
                    type="monotone"
                    dataKey={name}
                    stroke={colorMap[name]}
                    strokeWidth={2.5}
                    dot={{ r: 5, strokeWidth: 2, fill: "#fff", stroke: colorMap[name] }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* ── Dose log table ── */}
        {doses.length > 0 && (
          <div style={{
            background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16,
            overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
          }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #f1f5f9" }}>
              <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: 0 }}>
                Dose History
              </h2>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ background: "#f8fafc" }}>
                    {["Time Taken", "Medication", "Amount", "% of Daily Max", "% of Single Max", "Notes", ""].map((h) => (
                      <th key={h} style={{
                        padding: "10px 14px", textAlign: "left", fontWeight: 700,
                        color: "#475569", fontSize: 12, whiteSpace: "nowrap",
                        borderBottom: "1px solid #e2e8f0",
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...doses].reverse().map((d) => {
                    const dailyColor = d.percentOfMaxDaily >= 100 ? "#dc2626"
                      : d.percentOfMaxDaily >= 75 ? "#d97706" : "#16a34a";
                    const singleColor = d.percentOfMaxSingle >= 100 ? "#dc2626"
                      : d.percentOfMaxSingle >= 75 ? "#d97706" : "#16a34a";
                    return (
                      <tr key={d.id} style={{ borderBottom: "1px solid #f1f5f9" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        <td style={{ padding: "10px 14px", color: "#475569", whiteSpace: "nowrap" }}>
                          {formatTime(d.takenAt)}
                        </td>
                        <td style={{ padding: "10px 14px" }}>
                          <div style={{ fontWeight: 600, color: "#1e293b" }}>{d.drugName}</div>
                        </td>
                        <td style={{ padding: "10px 14px", color: "#334155", whiteSpace: "nowrap" }}>
                          {d.amountMg} mg
                        </td>
                        <td style={{ padding: "10px 14px", fontWeight: 700, color: dailyColor, whiteSpace: "nowrap" }}>
                          {d.percentOfMaxDaily.toFixed(1)}%
                        </td>
                        <td style={{ padding: "10px 14px", fontWeight: 700, color: singleColor, whiteSpace: "nowrap" }}>
                          {d.percentOfMaxSingle.toFixed(1)}%
                        </td>
                        <td style={{ padding: "10px 14px", color: "#64748b", maxWidth: 200 }}>
                          {d.notes ?? "—"}
                        </td>
                        <td style={{ padding: "10px 14px" }}>
                          <button
                            onClick={() => handleDelete(d.id)}
                            style={{
                              background: "none", border: "none", cursor: "pointer",
                              color: "#ef4444", fontSize: 16, padding: "2px 6px",
                              borderRadius: 4,
                            }}
                            title="Delete entry"
                          >
                            ✕
                          </button>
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
          <div style={{
            display: "flex", flexDirection: "column", alignItems: "center",
            justifyContent: "center", height: 200, background: "#f8fafc",
            border: "2px dashed #e2e8f0", borderRadius: 16, color: "#94a3b8",
          }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>💊</div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>No doses logged yet</div>
            <div style={{ fontSize: 13, marginTop: 4 }}>Use the form above to record your first entry.</div>
          </div>
        )}
      </div>
    </Layout>
  );
}
