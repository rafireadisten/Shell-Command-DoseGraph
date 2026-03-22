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
};

const emptyRow = (): MedRow => ({ drug: "", dose: "", frequency: "", maxDose: "" });

const COLORS = [
  "#2563eb", "#16a34a", "#dc2626", "#d97706", "#7c3aed",
  "#0891b2", "#db2777", "#65a30d", "#ea580c", "#6366f1",
];

const DAYS = ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"];

export default function Prototype() {
  const [rows, setRows] = useState<MedRow[]>(
    Array.from({ length: MAX_ENTRIES }, emptyRow)
  );

  const updateRow = (i: number, field: keyof MedRow, value: string) => {
    const updated = [...rows];
    updated[i] = { ...updated[i], [field]: value };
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

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "4px 6px",
    border: "1px solid #cbd5e1",
    borderRadius: 4,
    fontSize: 13,
    boxSizing: "border-box",
  };

  return (
    <div style={{ padding: 24, fontFamily: "Arial, sans-serif", maxWidth: 960 }}>
      <h1 style={{ marginBottom: 4 }}>DoseGraph Prototype</h1>
      <p style={{ color: "#64748b", marginBottom: 20, fontSize: 14 }}>
        Enter up to 10 medications. Fill in any row — the chart updates automatically.
      </p>

      {/* INPUT TABLE */}
      <div style={{ overflowX: "auto", marginBottom: 32 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#f1f5f9" }}>
              <th style={{ padding: "8px 10px", textAlign: "left", border: "1px solid #e2e8f0", width: 30 }}>#</th>
              <th style={{ padding: "8px 10px", textAlign: "left", border: "1px solid #e2e8f0" }}>Drug / Medication Name</th>
              <th style={{ padding: "8px 10px", textAlign: "left", border: "1px solid #e2e8f0", width: 100 }}>Dose (mg)</th>
              <th style={{ padding: "8px 10px", textAlign: "left", border: "1px solid #e2e8f0", width: 120 }}>Freq / day</th>
              <th style={{ padding: "8px 10px", textAlign: "left", border: "1px solid #e2e8f0", width: 130 }}>Max Dose (mg)</th>
              <th style={{ padding: "8px 10px", textAlign: "left", border: "1px solid #e2e8f0", width: 110 }}>% of Max</th>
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

              return (
                <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                  <td style={{ padding: "6px 10px", border: "1px solid #e2e8f0", color: COLORS[i], fontWeight: 700 }}>
                    {i + 1}
                  </td>
                  <td style={{ padding: "6px 8px", border: "1px solid #e2e8f0" }}>
                    <input
                      style={inputStyle}
                      placeholder={`Medication ${i + 1}`}
                      value={row.drug}
                      onChange={(e) => updateRow(i, "drug", e.target.value)}
                    />
                  </td>
                  <td style={{ padding: "6px 8px", border: "1px solid #e2e8f0" }}>
                    <input
                      style={inputStyle}
                      type="number"
                      min={0}
                      placeholder="0"
                      value={row.dose}
                      onChange={(e) => updateRow(i, "dose", e.target.value)}
                    />
                  </td>
                  <td style={{ padding: "6px 8px", border: "1px solid #e2e8f0" }}>
                    <input
                      style={inputStyle}
                      type="number"
                      min={1}
                      placeholder="1"
                      value={row.frequency}
                      onChange={(e) => updateRow(i, "frequency", e.target.value)}
                    />
                  </td>
                  <td style={{ padding: "6px 8px", border: "1px solid #e2e8f0" }}>
                    <input
                      style={inputStyle}
                      type="number"
                      min={1}
                      placeholder="100"
                      value={row.maxDose}
                      onChange={(e) => updateRow(i, "maxDose", e.target.value)}
                    />
                  </td>
                  <td style={{ padding: "6px 10px", border: "1px solid #e2e8f0", fontWeight: 600, color: pctColor }}>
                    {pct !== null ? `${pct.toFixed(1)}%` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* CHART */}
      <h2 style={{ marginBottom: 12 }}>Dose Exposure (7-Day View)</h2>
      {activeMeds.length === 0 ? (
        <p style={{ color: "#94a3b8", fontStyle: "italic" }}>
          Fill in at least one row above to see the graph.
        </p>
      ) : (
        <LineChart width={700} height={300} data={graphData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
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
              strokeWidth={2}
              dot={false}
            />
          ))}
        </LineChart>
      )}
    </div>
  );
}
