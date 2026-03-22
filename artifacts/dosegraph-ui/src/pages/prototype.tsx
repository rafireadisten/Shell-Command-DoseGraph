import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";

const MAX_ENTRIES = 10;

type MedRow = {
  drug: string;
  dose: string;
  frequency: string;
  maxDose: string;
  dateStart: string;
  dateEnd: string;
  ongoing: boolean;
};

const emptyRow = (): MedRow => ({
  drug: "",
  dose: "",
  frequency: "",
  maxDose: "",
  dateStart: "",
  dateEnd: "",
  ongoing: false,
});

const COLORS = [
  "#2563eb", "#16a34a", "#dc2626", "#d97706", "#7c3aed",
  "#0891b2", "#db2777", "#65a30d", "#ea580c", "#6366f1",
];

const DAYS = ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"];

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "4px 6px",
  border: "1px solid #cbd5e1",
  borderRadius: 4,
  fontSize: 12,
  boxSizing: "border-box",
  background: "#fff",
};

const disabledInputStyle: React.CSSProperties = {
  ...inputStyle,
  background: "#f1f5f9",
  color: "#94a3b8",
  cursor: "not-allowed",
};

const thStyle: React.CSSProperties = {
  padding: "8px 8px",
  textAlign: "left",
  border: "1px solid #e2e8f0",
  whiteSpace: "nowrap",
  fontSize: 12,
  fontWeight: 600,
  color: "#475569",
};

const tdStyle: React.CSSProperties = {
  padding: "5px 6px",
  border: "1px solid #e2e8f0",
  verticalAlign: "middle",
};

export default function Prototype() {
  const [rows, setRows] = useState<MedRow[]>(
    Array.from({ length: MAX_ENTRIES }, emptyRow)
  );

  const updateRow = (i: number, field: keyof MedRow, value: string | boolean) => {
    const updated = [...rows];
    updated[i] = { ...updated[i], [field]: value };
    if (field === "ongoing" && value === true) {
      updated[i].dateEnd = "";
    }
    setRows(updated);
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

  const graphData = DAYS.map((day) => {
    const point: Record<string, string | number> = { day };
    activeMeds.forEach((m) => {
      point[m.drug] = parseFloat(computePercent(m).toFixed(1));
    });
    return point;
  });

  const today = new Date().toISOString().split("T")[0];

  return (
    <div style={{ padding: 24, fontFamily: "Arial, sans-serif" }}>
      <h1 style={{ marginBottom: 4 }}>DoseGraph Prototype</h1>
      <p style={{ color: "#64748b", marginBottom: 20, fontSize: 14 }}>
        Enter up to 10 medications. Toggle <strong>Ongoing</strong> for current active medications — this clears the end date.
      </p>

      {/* INPUT TABLE */}
      <div style={{ overflowX: "auto", marginBottom: 32 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 900 }}>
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
              const pctColor =
                pct === null ? "#94a3b8"
                : pct >= 100 ? "#dc2626"
                : pct >= 75 ? "#d97706"
                : "#16a34a";

              const rowBg = i % 2 === 0 ? "#fff" : "#f8fafc";

              return (
                <tr key={i} style={{ background: rowBg }}>
                  {/* # */}
                  <td style={{ ...tdStyle, color: COLORS[i], fontWeight: 700, textAlign: "center" }}>
                    {i + 1}
                  </td>

                  {/* Drug name */}
                  <td style={tdStyle}>
                    <input
                      style={inputStyle}
                      placeholder={`Medication ${i + 1}`}
                      value={row.drug}
                      onChange={(e) => updateRow(i, "drug", e.target.value)}
                    />
                  </td>

                  {/* Dose */}
                  <td style={tdStyle}>
                    <input
                      style={inputStyle}
                      type="number"
                      min={0}
                      placeholder="0"
                      value={row.dose}
                      onChange={(e) => updateRow(i, "dose", e.target.value)}
                    />
                  </td>

                  {/* Frequency */}
                  <td style={tdStyle}>
                    <input
                      style={inputStyle}
                      type="number"
                      min={1}
                      placeholder="1"
                      value={row.frequency}
                      onChange={(e) => updateRow(i, "frequency", e.target.value)}
                    />
                  </td>

                  {/* Max Dose */}
                  <td style={tdStyle}>
                    <input
                      style={inputStyle}
                      type="number"
                      min={1}
                      placeholder="100"
                      value={row.maxDose}
                      onChange={(e) => updateRow(i, "maxDose", e.target.value)}
                    />
                  </td>

                  {/* Date Start */}
                  <td style={tdStyle}>
                    <input
                      style={inputStyle}
                      type="date"
                      max={today}
                      value={row.dateStart}
                      onChange={(e) => updateRow(i, "dateStart", e.target.value)}
                    />
                  </td>

                  {/* Date End */}
                  <td style={tdStyle}>
                    <input
                      style={row.ongoing ? disabledInputStyle : inputStyle}
                      type="date"
                      min={row.dateStart || undefined}
                      value={row.dateEnd}
                      disabled={row.ongoing}
                      placeholder={row.ongoing ? "Ongoing" : ""}
                      onChange={(e) => updateRow(i, "dateEnd", e.target.value)}
                    />
                  </td>

                  {/* Ongoing toggle */}
                  <td style={{ ...tdStyle, textAlign: "center" }}>
                    <button
                      onClick={() => updateRow(i, "ongoing", !row.ongoing)}
                      title={row.ongoing ? "Currently active / ongoing" : "Mark as ongoing"}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 20,
                        border: "none",
                        cursor: "pointer",
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: "0.03em",
                        background: row.ongoing ? "#16a34a" : "#e2e8f0",
                        color: row.ongoing ? "#fff" : "#64748b",
                        transition: "all 0.15s ease",
                        minWidth: 60,
                      }}
                    >
                      {row.ongoing ? "● Active" : "○ Off"}
                    </button>
                  </td>

                  {/* % of Max */}
                  <td style={{ ...tdStyle, fontWeight: 700, color: pctColor, textAlign: "center" }}>
                    {pct !== null ? `${pct.toFixed(1)}%` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* CHART */}
      <h2 style={{ marginBottom: 4 }}>Dose Exposure (7-Day View)</h2>
      <p style={{ color: "#64748b", fontSize: 13, marginBottom: 12 }}>
        Each line shows a medication's daily dose as a % of its max. Green active-status medications are highlighted.
      </p>
      {activeMeds.length === 0 ? (
        <p style={{ color: "#94a3b8", fontStyle: "italic" }}>
          Fill in at least one row above to see the graph.
        </p>
      ) : (
        <LineChart width={760} height={300} data={graphData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="day" />
          <YAxis unit="%" domain={[0, "auto"]} />
          <Tooltip formatter={(val: number) => `${val}%`} />
          <Legend />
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

      {/* Active medication summary */}
      {activeMeds.some((m) => m.ongoing) && (
        <div style={{ marginTop: 24, padding: "12px 16px", background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 8 }}>
          <strong style={{ color: "#15803d", fontSize: 13 }}>Currently Active (Ongoing)</strong>
          <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 8 }}>
            {activeMeds.filter((m) => m.ongoing).map((m) => (
              <span key={m.drug} style={{
                background: "#dcfce7",
                color: "#15803d",
                border: "1px solid #86efac",
                borderRadius: 12,
                padding: "2px 10px",
                fontSize: 12,
                fontWeight: 600,
              }}>
                ● {m.drug} {m.dateStart ? `(since ${m.dateStart})` : ""}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
