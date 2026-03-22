import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

type Medication = {
  drug: string;
  dose: number;
  frequency: number;
  maxDose: number;
};

export default function Prototype() {
  const [meds, setMeds] = useState<Medication[]>([]);
  const [form, setForm] = useState({
    drug: "",
    dose: 0,
    frequency: 1,
    maxDose: 100,
  });

  const addMed = () => {
    setMeds([...meds, form]);
  };

  const computePercent = (m: Medication) => {
    return ((m.dose * m.frequency) / m.maxDose) * 100;
  };

  const buildGraphData = () => {
    const days = ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"];

    return days.map((day) => {
      let total = 0;

      meds.forEach((m) => {
        total += computePercent(m);
      });

      return {
        day,
        total,
      };
    });
  };

  const data = buildGraphData();

  return (
    <div style={{ padding: 20, fontFamily: "Arial" }}>
      <h1>DoseGraph Prototype</h1>

      <div style={{ display: "flex", gap: 40 }}>
        {/* INPUT PANEL */}
        <div>
          <h2>Add Medication</h2>

          <input
            placeholder="Drug"
            onChange={(e) => setForm({ ...form, drug: e.target.value })}
          />
          <br />

          <input
            type="number"
            placeholder="Dose"
            onChange={(e) =>
              setForm({ ...form, dose: Number(e.target.value) })
            }
          />
          <br />

          <input
            type="number"
            placeholder="Frequency/day"
            onChange={(e) =>
              setForm({ ...form, frequency: Number(e.target.value) })
            }
          />
          <br />

          <input
            type="number"
            placeholder="Max dose"
            onChange={(e) =>
              setForm({ ...form, maxDose: Number(e.target.value) })
            }
          />
          <br />

          <button onClick={addMed}>Add</button>
        </div>

        {/* OUTPUT PANEL */}
        <div>
          <h2>Medications</h2>

          {meds.map((m, i) => (
            <div key={i} style={{ marginBottom: 10 }}>
              <strong>{m.drug}</strong><br />
              % Max Dose: {computePercent(m).toFixed(1)}%
            </div>
          ))}

          <h2>Total Exposure</h2>

          <LineChart width={400} height={250} data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="day" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="total" />
          </LineChart>
        </div>
      </div>
    </div>
  );
}
