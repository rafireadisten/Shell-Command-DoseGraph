import { useState, useEffect, useRef } from "react";
import { Layout } from "@/components/layout";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
  Legend, ReferenceLine, ResponsiveContainer,
} from "recharts";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const COLORS = [
  "#2563eb", "#16a34a", "#dc2626", "#d97706", "#7c3aed",
  "#0891b2", "#db2777", "#65a30d", "#ea580c", "#6366f1",
  "#0f766e", "#b45309", "#be123c", "#4338ca", "#0369a1",
];

type MedRow = {
  drug: string;
  dose: string;
  frequency: string;
  maxDose: string;
  dateStart: string;
  dateEnd: string;
  ongoing: boolean;
};

type SavedProfile = {
  id: number;
  name: string;
  timeframeStart: string;
  timeframeEnd: string;
  medications: MedRow[];
  createdAt: string;
  updatedAt: string;
};

function computePct(m: MedRow): number {
  const dose = Number(m.dose) || 0;
  const freq = Number(m.frequency) || 1;
  const max = Number(m.maxDose) || 100;
  return parseFloat(((dose * freq) / max * 100).toFixed(1));
}

function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
}

function daysBetween(start: string, end: string, maxDays = 1200): string[] {
  if (!start || !end) return [];
  const days: string[] = [];
  const cur = new Date(start);
  const last = new Date(end);
  while (cur <= last && days.length < maxDays) {
    days.push(cur.toISOString().split("T")[0]);
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

// Build a combined chart dataset from multiple profiles (sorted by date).
// For each day, the "active" profile is the latest one whose timeframeStart <= day.
// Returns {day, Drug1: pct, Drug2: pct, ...} per day, sampled weekly for long ranges.
function buildCombinedData(profiles: SavedProfile[]) {
  if (!profiles.length) return { data: [], drugs: [] as string[] };

  const sorted = [...profiles].sort((a, b) =>
    a.timeframeStart.localeCompare(b.timeframeStart)
  );

  const rangeStart = sorted[0].timeframeStart;
  const rangeEnd = sorted[sorted.length - 1].timeframeEnd;
  const allDays = daysBetween(rangeStart, rangeEnd);

  // Unique drugs that appear in any profile (skip blanks)
  const allDrugs = [
    ...new Set(
      sorted.flatMap((p) =>
        p.medications.filter((m) => m.drug.trim() && Number(m.maxDose) > 0).map((m) => m.drug)
      )
    ),
  ];

  // Sample every N days to keep the chart performant for long ranges
  const totalDays = allDays.length;
  const step = totalDays > 365 ? 7 : totalDays > 60 ? 3 : 1;

  // Profile change dates — mark these so we can add reference lines
  const profileChangeDates = sorted.map((p) => ({
    date: p.timeframeStart,
    name: p.name,
  }));

  const data: Record<string, string | number>[] = [];
  for (let i = 0; i < allDays.length; i += step) {
    const day = allDays[i];
    // Find latest profile whose timeframeStart <= day
    let activeProfile: SavedProfile | null = null;
    for (const p of sorted) {
      if (p.timeframeStart <= day) activeProfile = p;
      else break;
    }
    const point: Record<string, string | number> = { day };
    if (activeProfile) {
      for (const drug of allDrugs) {
        const med = activeProfile.medications.find(
          (m) => m.drug === drug && Number(m.maxDose) > 0
        );
        point[drug] = med ? computePct(med) : 0;
      }
    } else {
      for (const drug of allDrugs) point[drug] = 0;
    }
    data.push(point);
  }

  return { data, drugs: allDrugs, profileChangeDates };
}

// Tooltip that shows all medications nicely
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const items = payload
    .filter((p: any) => (p.value as number) > 0)
    .sort((a: any, b: any) => b.value - a.value);
  return (
    <div style={{
      background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10,
      padding: "10px 14px", fontSize: 12, maxWidth: 260, boxShadow: "0 4px 16px rgba(0,0,0,0.1)",
    }}>
      <div style={{ fontWeight: 700, marginBottom: 6, color: "#334155" }}>{label}</div>
      {items.map((p: any) => (
        <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
          <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: p.color, flexShrink: 0 }} />
          <span style={{ color: "#475569", flex: 1 }}>{p.name}</span>
          <span style={{
            fontWeight: 700, marginLeft: 8,
            color: p.value >= 100 ? "#dc2626" : p.value >= 75 ? "#d97706" : "#16a34a",
          }}>
            {p.value}%
          </span>
        </div>
      ))}
    </div>
  );
}

export default function ProfileViewer() {
  const [profiles, setProfiles] = useState<SavedProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const profileParam = params.get("profile");
    const preselectedId = profileParam ? parseInt(profileParam, 10) : null;

    (async () => {
      try {
        const res = await fetch(`${BASE}/api/profiles`);
        if (res.ok) {
          const data: SavedProfile[] = await res.json();
          setProfiles(data);
          if (preselectedId && data.some((p) => p.id === preselectedId)) {
            setSelectedIds(new Set([preselectedId]));
          } else {
            setSelectedIds(new Set(data.map((p) => p.id)));
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const toggleProfile = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(profiles.map((p) => p.id)));
  const clearAll = () => setSelectedIds(new Set());

  const selected = profiles.filter((p) => selectedIds.has(p.id));
  const { data, drugs, profileChangeDates } = buildCombinedData(selected);

  // Assign stable colors per drug
  const drugColorMap: Record<string, string> = {};
  drugs.forEach((d, i) => { drugColorMap[d] = COLORS[i % COLORS.length]; });

  // Latest % for each drug (last data point)
  const latestPoint = data[data.length - 1];
  const summaryMeds = drugs
    .filter((d) => latestPoint && Number(latestPoint[d]) > 0)
    .map((d) => ({ drug: d, pct: Number(latestPoint?.[d] ?? 0) }))
    .sort((a, b) => b.pct - a.pct);

  // X axis tick interval for readability
  const tickInterval = data.length > 200 ? Math.floor(data.length / 8) :
    data.length > 60 ? Math.floor(data.length / 10) : 0;

  return (
    <Layout>
      <div style={{ display: "flex", gap: 0, minHeight: "calc(100vh - 80px)", fontFamily: "system-ui, Arial, sans-serif" }}>

        {/* ── LEFT PANEL: Profile Selector ── */}
        <aside style={{
          width: 280, flexShrink: 0, borderRight: "1px solid #e2e8f0",
          paddingRight: 24, marginRight: 32,
        }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", marginBottom: 4, marginTop: 0 }}>
            Profiles
          </h2>
          <p style={{ fontSize: 12, color: "#64748b", marginBottom: 16, lineHeight: 1.5 }}>
            Select one or more profiles to combine into a single timeline.
          </p>

          {/* Select all / clear */}
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            <button onClick={selectAll} style={{
              padding: "4px 12px", borderRadius: 6, border: "1px solid #e2e8f0",
              background: "#f8fafc", fontSize: 12, cursor: "pointer", fontWeight: 600, color: "#334155",
            }}>All</button>
            <button onClick={clearAll} style={{
              padding: "4px 12px", borderRadius: 6, border: "1px solid #e2e8f0",
              background: "#f8fafc", fontSize: 12, cursor: "pointer", fontWeight: 600, color: "#334155",
            }}>None</button>
          </div>

          {loading ? (
            <p style={{ fontSize: 13, color: "#94a3b8", fontStyle: "italic" }}>Loading profiles…</p>
          ) : profiles.length === 0 ? (
            <p style={{ fontSize: 13, color: "#94a3b8", fontStyle: "italic" }}>
              No profiles saved yet. Create one in Dose Prototype.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {profiles.map((p) => {
                const isSelected = selectedIds.has(p.id);
                const medCount = p.medications.filter((m) => m.drug.trim() && Number(m.maxDose) > 0).length;
                return (
                  <button
                    key={p.id}
                    onClick={() => toggleProfile(p.id)}
                    style={{
                      display: "flex", flexDirection: "column", alignItems: "flex-start",
                      padding: "10px 14px", borderRadius: 10, border: "none",
                      background: isSelected ? "#eff6ff" : "#f8fafc",
                      outline: isSelected ? "2px solid #2563eb" : "1px solid #e2e8f0",
                      cursor: "pointer", textAlign: "left", transition: "all 0.15s",
                    }}
                  >
                    <div style={{
                      display: "flex", alignItems: "center", gap: 8, width: "100%",
                    }}>
                      <span style={{
                        width: 18, height: 18, borderRadius: 4, border: `2px solid ${isSelected ? "#2563eb" : "#cbd5e1"}`,
                        background: isSelected ? "#2563eb" : "#fff", flexShrink: 0, display: "flex",
                        alignItems: "center", justifyContent: "center",
                      }}>
                        {isSelected && <span style={{ color: "#fff", fontSize: 11, fontWeight: 900 }}>✓</span>}
                      </span>
                      <span style={{ fontWeight: 700, fontSize: 13, color: "#1e293b", flex: 1 }}>{p.name}</span>
                    </div>
                    <div style={{ marginTop: 4, marginLeft: 26, display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 11, color: "#64748b" }}>
                        📅 {p.timeframeStart}
                      </span>
                      <span style={{ fontSize: 11, color: "#64748b" }}>
                        💊 {medCount} med{medCount !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Legend */}
          {drugs.length > 0 && (
            <div style={{ marginTop: 28 }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, color: "#334155", marginBottom: 10 }}>
                Medications in view
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {drugs.map((d) => (
                  <div key={d} style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <span style={{
                      display: "inline-block", width: 20, height: 3,
                      background: drugColorMap[d], borderRadius: 2, flexShrink: 0,
                    }} />
                    <span style={{ fontSize: 12, color: "#334155" }}>{d}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* ── RIGHT PANEL: Chart ── */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ marginBottom: 20 }}>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", margin: 0 }}>
              Medication Timeline
            </h1>
            <p style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>
              % of FDA maximum daily dose · {selected.length} profile{selected.length !== 1 ? "s" : ""} selected
              {data.length > 0 && ` · ${data[0]?.day} → ${data[data.length - 1]?.day}`}
            </p>
          </div>

          {selected.length === 0 ? (
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              height: 360, background: "#f8fafc", border: "2px dashed #e2e8f0",
              borderRadius: 16, color: "#94a3b8", fontSize: 15, fontStyle: "italic",
            }}>
              Select at least one profile on the left to view the chart.
            </div>
          ) : drugs.length === 0 ? (
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              height: 360, background: "#f8fafc", border: "2px dashed #e2e8f0",
              borderRadius: 16, color: "#94a3b8", fontSize: 15, fontStyle: "italic",
            }}>
              No medications with max dose data in the selected profiles.
            </div>
          ) : (
            <>
              {/* Chart */}
              <div style={{
                background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16,
                padding: "20px 8px 12px 0", boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              }}>
                <ResponsiveContainer width="100%" height={420}>
                  <LineChart data={data} margin={{ top: 8, right: 28, left: 0, bottom: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 10, fill: "#64748b" }}
                      interval={tickInterval}
                      angle={-35}
                      textAnchor="end"
                      height={52}
                    />
                    <YAxis
                      unit="%"
                      domain={[0, 110]}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      width={52}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip content={<CustomTooltip />} />

                    {/* Reference lines */}
                    <ReferenceLine
                      y={100}
                      stroke="#dc2626"
                      strokeDasharray="5 3"
                      strokeWidth={1.5}
                      label={{ value: "Max dose (100%)", position: "insideTopRight", fontSize: 11, fill: "#dc2626", dy: -4 }}
                    />
                    <ReferenceLine
                      y={75}
                      stroke="#d97706"
                      strokeDasharray="5 3"
                      strokeWidth={1}
                      label={{ value: "75%", position: "insideTopRight", fontSize: 10, fill: "#d97706", dy: -4 }}
                    />

                    {/* Profile change date markers */}
                    {(profileChangeDates ?? []).map((pc) => (
                      <ReferenceLine
                        key={pc.date}
                        x={pc.date}
                        stroke="#7c3aed"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                        label={{ value: "▲", position: "top", fontSize: 9, fill: "#7c3aed" }}
                      />
                    ))}

                    {/* Medication lines */}
                    {drugs.map((drug) => (
                      <Line
                        key={drug}
                        type="stepAfter"
                        dataKey={drug}
                        stroke={drugColorMap[drug]}
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>

                {/* Profile change markers legend */}
                {(profileChangeDates ?? []).length > 1 && (
                  <div style={{ paddingLeft: 60, paddingTop: 4, display: "flex", gap: 12, flexWrap: "wrap" }}>
                    {(profileChangeDates ?? []).map((pc) => (
                      <span key={pc.date} style={{ fontSize: 11, color: "#7c3aed", display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontSize: 9 }}>▲</span>
                        {pc.date} — {pc.name.replace(/^Patient A — /, "")}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Current snapshot summary cards */}
              {summaryMeds.length > 0 && (
                <div style={{ marginTop: 24 }}>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: "#334155", marginBottom: 12 }}>
                    Latest Snapshot — % of Max Dose
                  </h3>
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
                    gap: 10,
                  }}>
                    {summaryMeds.map(({ drug, pct }) => {
                      const color = drugColorMap[drug];
                      const statusColor = pct >= 100 ? "#dc2626" : pct >= 75 ? "#d97706" : "#16a34a";
                      const statusBg = pct >= 100 ? "#fef2f2" : pct >= 75 ? "#fffbeb" : "#f0fdf4";
                      const statusBorder = pct >= 100 ? "#fca5a5" : pct >= 75 ? "#fde68a" : "#86efac";
                      return (
                        <div key={drug} style={{
                          background: statusBg, border: `1px solid ${statusBorder}`,
                          borderRadius: 10, padding: "10px 12px",
                          borderLeft: `4px solid ${color}`,
                        }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b", marginBottom: 4 }}>{drug}</div>
                          <div style={{ fontSize: 22, fontWeight: 800, color: statusColor }}>{pct}%</div>
                          <div style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>of FDA max</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Risk summary */}
              {summaryMeds.length > 0 && (
                <div style={{ marginTop: 20, display: "flex", gap: 12, flexWrap: "wrap" }}>
                  {[
                    { label: "At max dose (≥ 100%)", bg: "#fef2f2", border: "#fca5a5", text: "#dc2626", filter: (p: number) => p >= 100 },
                    { label: "High dose (75–99%)", bg: "#fffbeb", border: "#fde68a", text: "#d97706", filter: (p: number) => p >= 75 && p < 100 },
                    { label: "Moderate (< 75%)", bg: "#f0fdf4", border: "#86efac", text: "#16a34a", filter: (p: number) => p < 75 && p > 0 },
                  ].map(({ label, bg, border, text, filter }) => {
                    const meds = summaryMeds.filter((m) => filter(m.pct));
                    if (!meds.length) return null;
                    return (
                      <div key={label} style={{ background: bg, border: `1px solid ${border}`, borderRadius: 10, padding: "10px 14px", minWidth: 180 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: text, marginBottom: 6 }}>{label}</div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                          {meds.map((m) => (
                            <span key={m.drug} style={{
                              fontSize: 11, background: "#fff", border: `1px solid ${border}`,
                              borderRadius: 20, padding: "2px 8px", color: text, fontWeight: 600,
                            }}>{m.drug}</span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
