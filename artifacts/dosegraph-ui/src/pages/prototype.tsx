import { useState, useEffect, useCallback } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from "recharts";

const MAX_ENTRIES = 10;
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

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

const emptyRow = (): MedRow => ({
  drug: "", dose: "", frequency: "", maxDose: "",
  dateStart: "", dateEnd: "", ongoing: false,
});

const COLORS = [
  "#2563eb", "#16a34a", "#dc2626", "#d97706", "#7c3aed",
  "#0891b2", "#db2777", "#65a30d", "#ea580c", "#6366f1",
];

const today = new Date().toISOString().split("T")[0];
const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

function buildDaysBetween(start: string, end: string): string[] {
  if (!start || !end) return ["Day 1","Day 2","Day 3","Day 4","Day 5","Day 6","Day 7"];
  const s = new Date(start), e = new Date(end);
  const days: string[] = [];
  const cur = new Date(s);
  while (cur <= e && days.length < 60) {
    days.push(cur.toISOString().split("T")[0]);
    cur.setDate(cur.getDate() + 1);
  }
  return days.length ? days : ["Day 1","Day 2","Day 3","Day 4","Day 5","Day 6","Day 7"];
}

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "4px 6px", border: "1px solid #cbd5e1",
  borderRadius: 4, fontSize: 12, boxSizing: "border-box", background: "#fff",
};
const disabledInputStyle: React.CSSProperties = {
  ...inputStyle, background: "#f1f5f9", color: "#94a3b8", cursor: "not-allowed",
};
const thStyle: React.CSSProperties = {
  padding: "8px 8px", textAlign: "left", border: "1px solid #e2e8f0",
  whiteSpace: "nowrap", fontSize: 12, fontWeight: 600, color: "#475569",
};
const tdStyle: React.CSSProperties = {
  padding: "5px 6px", border: "1px solid #e2e8f0", verticalAlign: "middle",
};

export default function Prototype() {
  const [rows, setRows] = useState<MedRow[]>(Array.from({ length: MAX_ENTRIES }, emptyRow));
  const [timeframeStart, setTimeframeStart] = useState(thirtyDaysAgo);
  const [timeframeEnd, setTimeframeEnd] = useState(today);

  // Profile management state
  const [profiles, setProfiles] = useState<SavedProfile[]>([]);
  const [profileName, setProfileName] = useState("");
  const [loadedProfileId, setLoadedProfileId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const showStatus = (text: string, ok: boolean) => {
    setStatusMsg({ text, ok });
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const fetchProfiles = useCallback(async () => {
    setLoadingProfiles(true);
    try {
      const res = await fetch(`${BASE}/api/profiles`);
      if (res.ok) setProfiles(await res.json());
    } finally {
      setLoadingProfiles(false);
    }
  }, []);

  useEffect(() => { fetchProfiles(); }, [fetchProfiles]);

  const updateRow = (i: number, field: keyof MedRow, value: string | boolean) => {
    const updated = [...rows];
    updated[i] = { ...updated[i], [field]: value };
    if (field === "ongoing" && value === true) updated[i].dateEnd = "";
    setRows(updated);
    setLoadedProfileId(null);
  };

  const handleSave = async () => {
    if (!profileName.trim()) { showStatus("Enter a profile name first.", false); return; }
    setSaving(true);
    try {
      const body = {
        name: profileName.trim(),
        timeframeStart,
        timeframeEnd,
        medications: rows,
      };
      let res: Response;
      if (loadedProfileId !== null) {
        res = await fetch(`${BASE}/api/profiles/${loadedProfileId}`, {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (res.ok) showStatus(`Profile "${profileName}" updated.`, true);
      } else {
        res = await fetch(`${BASE}/api/profiles`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (res.ok) {
          const saved: SavedProfile = await res.json();
          setLoadedProfileId(saved.id);
          showStatus(`Profile "${profileName}" saved.`, true);
        }
      }
      if (!res.ok) showStatus("Save failed. Please try again.", false);
      await fetchProfiles();
    } catch {
      showStatus("Network error. Please try again.", false);
    } finally {
      setSaving(false);
    }
  };

  const handleLoad = (profile: SavedProfile) => {
    const loaded = Array.from({ length: MAX_ENTRIES }, (_, i) =>
      profile.medications[i] ?? emptyRow()
    );
    setRows(loaded);
    setTimeframeStart(profile.timeframeStart);
    setTimeframeEnd(profile.timeframeEnd);
    setProfileName(profile.name);
    setLoadedProfileId(profile.id);
    showStatus(`Loaded "${profile.name}".`, true);
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete profile "${name}"?`)) return;
    await fetch(`${BASE}/api/profiles/${id}`, { method: "DELETE" });
    if (loadedProfileId === id) {
      setLoadedProfileId(null);
      setProfileName("");
    }
    await fetchProfiles();
    showStatus(`Profile "${name}" deleted.`, true);
  };

  const handleNew = () => {
    setRows(Array.from({ length: MAX_ENTRIES }, emptyRow));
    setTimeframeStart(thirtyDaysAgo);
    setTimeframeEnd(today);
    setProfileName("");
    setLoadedProfileId(null);
  };

  const activeMeds = rows
    .map((r, i) => ({ ...r, index: i }))
    .filter((r) => r.drug.trim() !== "" && Number(r.maxDose) > 0);

  const computePercent = (r: MedRow) => {
    const dose = Number(r.dose) || 0;
    const freq = Number(r.frequency) || 1;
    const max = Number(r.maxDose) || 100;
    return ((dose * freq) / max) * 100;
  };

  const days = buildDaysBetween(timeframeStart, timeframeEnd);
  const graphData = days.map((day) => {
    const point: Record<string, string | number> = { day };
    activeMeds.forEach((m) => {
      const pct = computePercent(m);
      // Only show dose if within this medication's active date range
      const inRange =
        (!m.dateStart || day >= m.dateStart) &&
        (m.ongoing || !m.dateEnd || day <= m.dateEnd);
      point[m.drug] = inRange ? parseFloat(pct.toFixed(1)) : 0;
    });
    return point;
  });

  return (
    <div style={{ padding: 24, fontFamily: "Arial, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0 }}>DoseGraph Prototype</h1>
          <p style={{ color: "#64748b", margin: "4px 0 0", fontSize: 14 }}>
            Enter up to 10 medications · Save as a named profile · Reload anytime
          </p>
        </div>

        {/* Status badge */}
        {statusMsg && (
          <div style={{
            padding: "6px 14px", borderRadius: 20, fontSize: 13, fontWeight: 600,
            background: statusMsg.ok ? "#dcfce7" : "#fee2e2",
            color: statusMsg.ok ? "#15803d" : "#dc2626",
            border: `1px solid ${statusMsg.ok ? "#86efac" : "#fca5a5"}`,
          }}>
            {statusMsg.text}
          </div>
        )}
      </div>

      {/* ── PROFILE TOOLBAR ── */}
      <div style={{
        display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap",
        background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10,
        padding: "12px 16px", marginBottom: 24,
      }}>
        <span style={{ fontWeight: 700, fontSize: 13, color: "#475569", marginRight: 4 }}>Profile:</span>

        <input
          style={{ ...inputStyle, width: 200, fontSize: 13 }}
          placeholder="Profile name…"
          value={profileName}
          onChange={(e) => setProfileName(e.target.value)}
        />

        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            padding: "5px 14px", borderRadius: 6, border: "none", cursor: "pointer",
            background: loadedProfileId !== null ? "#2563eb" : "#16a34a",
            color: "#fff", fontWeight: 700, fontSize: 13,
            opacity: saving ? 0.6 : 1,
          }}
        >
          {saving ? "Saving…" : loadedProfileId !== null ? "💾 Update" : "💾 Save New"}
        </button>

        <button
          onClick={handleNew}
          style={{
            padding: "5px 14px", borderRadius: 6, border: "1px solid #cbd5e1",
            background: "#fff", cursor: "pointer", fontWeight: 600, fontSize: 13, color: "#475569",
          }}
        >
          ＋ New
        </button>

        {/* Saved profiles list */}
        {profiles.length > 0 && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginLeft: 8 }}>
            <span style={{ fontSize: 12, color: "#94a3b8", alignSelf: "center" }}>Saved:</span>
            {profiles.map((p) => (
              <div
                key={p.id}
                style={{
                  display: "flex", alignItems: "center", gap: 4,
                  background: loadedProfileId === p.id ? "#eff6ff" : "#fff",
                  border: `1px solid ${loadedProfileId === p.id ? "#93c5fd" : "#e2e8f0"}`,
                  borderRadius: 6, padding: "3px 8px", fontSize: 12,
                }}
              >
                <button
                  onClick={() => handleLoad(p)}
                  style={{
                    background: "none", border: "none", cursor: "pointer",
                    fontWeight: loadedProfileId === p.id ? 700 : 500,
                    color: loadedProfileId === p.id ? "#1d4ed8" : "#374151",
                    padding: 0, fontSize: 12,
                  }}
                  title={`Last updated: ${new Date(p.updatedAt).toLocaleDateString()}`}
                >
                  📋 {p.name}
                </button>
                <button
                  onClick={() => handleDelete(p.id, p.name)}
                  style={{
                    background: "none", border: "none", cursor: "pointer",
                    color: "#ef4444", fontSize: 11, padding: "0 2px",
                  }}
                  title="Delete profile"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
        {loadingProfiles && <span style={{ fontSize: 12, color: "#94a3b8" }}>Loading…</span>}
      </div>

      {/* ── TIMEFRAME ── */}
      <div style={{
        display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap",
        marginBottom: 20, padding: "10px 16px",
        background: "#f0f9ff", border: "1px solid #bae6fd", borderRadius: 8,
      }}>
        <span style={{ fontWeight: 700, fontSize: 13, color: "#0369a1" }}>Graph Timeframe:</span>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
          From
          <input
            type="date" value={timeframeStart} max={timeframeEnd}
            style={{ ...inputStyle, width: 140 }}
            onChange={(e) => setTimeframeStart(e.target.value)}
          />
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
          To
          <input
            type="date" value={timeframeEnd} min={timeframeStart} max={today}
            style={{ ...inputStyle, width: 140 }}
            onChange={(e) => setTimeframeEnd(e.target.value)}
          />
        </label>
        <span style={{ fontSize: 12, color: "#0369a1" }}>
          {days.length} day{days.length !== 1 ? "s" : ""} shown
        </span>
      </div>

      {/* ── MEDICATION TABLE ── */}
      <div style={{ overflowX: "auto", marginBottom: 32 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 940 }}>
          <thead>
            <tr style={{ background: "#f1f5f9" }}>
              <th style={{ ...thStyle, width: 28 }}>#</th>
              <th style={{ ...thStyle, minWidth: 160 }}>Drug / Medication Name</th>
              <th style={{ ...thStyle, width: 80 }}>Dose (mg)</th>
              <th style={{ ...thStyle, width: 80 }}>Freq/day</th>
              <th style={{ ...thStyle, width: 100 }}>Max Dose (mg)</th>
              <th style={{ ...thStyle, width: 120 }}>Date Start</th>
              <th style={{ ...thStyle, width: 120 }}>Date End</th>
              <th style={{ ...thStyle, width: 80, textAlign: "center" }}>Ongoing</th>
              <th style={{ ...thStyle, width: 80, textAlign: "center" }}>% of Max</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const pct = row.drug && Number(row.maxDose) > 0 ? computePercent(row) : null;
              const pctColor = pct === null ? "#94a3b8" : pct >= 100 ? "#dc2626" : pct >= 75 ? "#d97706" : "#16a34a";

              return (
                <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                  <td style={{ ...tdStyle, color: COLORS[i], fontWeight: 700, textAlign: "center" }}>{i + 1}</td>
                  <td style={tdStyle}>
                    <input style={inputStyle} placeholder={`Medication ${i + 1}`} value={row.drug}
                      onChange={(e) => updateRow(i, "drug", e.target.value)} />
                  </td>
                  <td style={tdStyle}>
                    <input style={inputStyle} type="number" min={0} placeholder="0" value={row.dose}
                      onChange={(e) => updateRow(i, "dose", e.target.value)} />
                  </td>
                  <td style={tdStyle}>
                    <input style={inputStyle} type="number" min={1} placeholder="1" value={row.frequency}
                      onChange={(e) => updateRow(i, "frequency", e.target.value)} />
                  </td>
                  <td style={tdStyle}>
                    <input style={inputStyle} type="number" min={1} placeholder="100" value={row.maxDose}
                      onChange={(e) => updateRow(i, "maxDose", e.target.value)} />
                  </td>
                  <td style={tdStyle}>
                    <input style={inputStyle} type="date" max={today} value={row.dateStart}
                      onChange={(e) => updateRow(i, "dateStart", e.target.value)} />
                  </td>
                  <td style={tdStyle}>
                    <input
                      style={row.ongoing ? disabledInputStyle : inputStyle}
                      type="date" disabled={row.ongoing}
                      min={row.dateStart || undefined} value={row.dateEnd}
                      onChange={(e) => updateRow(i, "dateEnd", e.target.value)} />
                  </td>
                  <td style={{ ...tdStyle, textAlign: "center" }}>
                    <button
                      onClick={() => updateRow(i, "ongoing", !row.ongoing)}
                      style={{
                        padding: "4px 10px", borderRadius: 20, border: "none", cursor: "pointer",
                        fontSize: 11, fontWeight: 700, minWidth: 60,
                        background: row.ongoing ? "#16a34a" : "#e2e8f0",
                        color: row.ongoing ? "#fff" : "#64748b",
                      }}
                    >
                      {row.ongoing ? "● Active" : "○ Off"}
                    </button>
                  </td>
                  <td style={{ ...tdStyle, fontWeight: 700, color: pctColor, textAlign: "center" }}>
                    {pct !== null ? `${pct.toFixed(1)}%` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── GRAPH ── */}
      <h2 style={{ marginBottom: 4 }}>Dose Exposure — {timeframeStart} → {timeframeEnd}</h2>
      <p style={{ color: "#64748b", fontSize: 13, marginBottom: 12 }}>
        Solid lines = ongoing · Dashed = discontinued · Reference line at 100% = max dose boundary
      </p>
      {activeMeds.length === 0 ? (
        <p style={{ color: "#94a3b8", fontStyle: "italic" }}>Fill in at least one row above to see the graph.</p>
      ) : (
        <LineChart
          width={Math.min(days.length * 28 + 80, 880)}
          height={320}
          data={graphData}
          margin={{ top: 5, right: 24, left: 0, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="day"
            tick={{ fontSize: 10 }}
            interval={Math.max(0, Math.floor(days.length / 10) - 1)}
          />
          <YAxis unit="%" domain={[0, "auto"]} />
          <Tooltip formatter={(val: number) => `${val}%`} />
          <Legend />
          <ReferenceLine y={100} stroke="#dc2626" strokeDasharray="4 2" label={{ value: "Max dose", fontSize: 11, fill: "#dc2626" }} />
          <ReferenceLine y={75} stroke="#d97706" strokeDasharray="4 2" label={{ value: "75%", fontSize: 10, fill: "#d97706" }} />
          {activeMeds.map((m) => (
            <Line
              key={m.drug}
              type="monotone"
              dataKey={m.drug}
              stroke={COLORS[m.index]}
              strokeWidth={m.ongoing ? 3 : 2}
              strokeDasharray={m.ongoing ? undefined : "5 3"}
              dot={false}
            />
          ))}
        </LineChart>
      )}

      {/* ── ACTIVE MED SUMMARY ── */}
      {activeMeds.some((m) => m.ongoing) && (
        <div style={{
          marginTop: 24, padding: "12px 16px",
          background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 8,
        }}>
          <strong style={{ color: "#15803d", fontSize: 13 }}>Currently Active (Ongoing)</strong>
          <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 8 }}>
            {activeMeds.filter((m) => m.ongoing).map((m) => (
              <span key={m.drug} style={{
                background: "#dcfce7", color: "#15803d",
                border: "1px solid #86efac", borderRadius: 12,
                padding: "2px 10px", fontSize: 12, fontWeight: 600,
              }}>
                ● {m.drug}{m.dateStart ? ` (since ${m.dateStart})` : ""}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
