import { type Drug, type DoseEntry } from "@workspace/api-client-react";

export interface DrugPair {
  label: string;
  description: string;
  drugA: Drug;
  drugB: Drug;
}

export const DRUG_PAIRS: DrugPair[] = [
  {
    label: "NSAIDs — Ibuprofen & Naproxen",
    description: "Non-steroidal anti-inflammatory drugs commonly used for pain and inflammation.",
    drugA: {
      id: -1,
      name: "Ibuprofen",
      genericName: "ibuprofen",
      drugClass: "NSAID",
      maxDailyDoseMg: 3200,
      maxSingleDoseMg: 800,
      unit: "mg",
      source: "FDA",
      notes: "OTC max daily dose is 1200 mg; 3200 mg is the prescription ceiling.",
    },
    drugB: {
      id: -2,
      name: "Naproxen",
      genericName: "naproxen",
      drugClass: "NSAID",
      maxDailyDoseMg: 1500,
      maxSingleDoseMg: 500,
      unit: "mg",
      source: "FDA",
      notes: "OTC (naproxen sodium) max is 660 mg/day; prescription ceiling is 1500 mg.",
    },
  },
  {
    label: "Statins — Atorvastatin & Rosuvastatin",
    description: "HMG-CoA reductase inhibitors used to lower cholesterol levels.",
    drugA: {
      id: -3,
      name: "Atorvastatin",
      genericName: "atorvastatin",
      drugClass: "Statin",
      maxDailyDoseMg: 80,
      maxSingleDoseMg: 80,
      unit: "mg",
      source: "FDA",
      notes: "Taken once daily. Higher doses increase risk of myopathy.",
    },
    drugB: {
      id: -4,
      name: "Rosuvastatin",
      genericName: "rosuvastatin",
      drugClass: "Statin",
      maxDailyDoseMg: 40,
      maxSingleDoseMg: 40,
      unit: "mg",
      source: "FDA",
      notes: "Taken once daily. Maximum dose is 40 mg in most patients.",
    },
  },
  {
    label: "Beta-Blockers — Metoprolol & Atenolol",
    description: "Selective beta-1 adrenergic antagonists used for hypertension and heart failure.",
    drugA: {
      id: -5,
      name: "Metoprolol Succinate",
      genericName: "metoprolol",
      drugClass: "Beta-Blocker",
      maxDailyDoseMg: 400,
      maxSingleDoseMg: 200,
      unit: "mg",
      source: "FDA",
      notes: "Extended-release formulation. May be given in divided doses.",
    },
    drugB: {
      id: -6,
      name: "Atenolol",
      genericName: "atenolol",
      drugClass: "Beta-Blocker",
      maxDailyDoseMg: 200,
      maxSingleDoseMg: 100,
      unit: "mg",
      source: "FDA",
      notes: "Usually taken once or twice daily. Adjust for renal impairment.",
    },
  },
  {
    label: "ACE Inhibitors — Lisinopril & Enalapril",
    description: "Angiotensin-converting enzyme inhibitors used for hypertension and heart failure.",
    drugA: {
      id: -7,
      name: "Lisinopril",
      genericName: "lisinopril",
      drugClass: "ACE Inhibitor",
      maxDailyDoseMg: 80,
      maxSingleDoseMg: 80,
      unit: "mg",
      source: "FDA",
      notes: "Taken once daily. Doses above 40 mg rarely provide additional benefit.",
    },
    drugB: {
      id: -8,
      name: "Enalapril",
      genericName: "enalapril",
      drugClass: "ACE Inhibitor",
      maxDailyDoseMg: 40,
      maxSingleDoseMg: 20,
      unit: "mg",
      source: "FDA",
      notes: "May be given in once or twice-daily dosing.",
    },
  },
];

function seededRandom(seed: number): () => number {
  let s = seed;
  return function () {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 4294967296;
  };
}

function randomChoice<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

interface GenerateOptions {
  drug: Drug;
  seed: number;
}

export function generateDoseHistory({ drug, seed }: GenerateOptions): DoseEntry[] {
  const rng = seededRandom(seed);
  const entries: DoseEntry[] = [];

  const endDate = new Date();
  const startDate = new Date();
  startDate.setFullYear(startDate.getFullYear() - 3);

  const isOnceDaily = drug.maxSingleDoseMg === drug.maxDailyDoseMg;

  const isStatin = drug.drugClass === "Statin";
  const isNsaid = drug.drugClass === "NSAID";
  const isAce = drug.drugClass === "ACE Inhibitor";
  const isBeta = drug.drugClass === "Beta-Blocker";

  const stdDoseOptions: number[] = [];
  const step = drug.maxSingleDoseMg / 4;
  for (let d = step; d <= drug.maxSingleDoseMg; d += step) {
    stdDoseOptions.push(Math.round(d));
  }

  let currentDate = new Date(startDate);
  let dosePhase = 0;

  let currentStdDose = stdDoseOptions[Math.floor(stdDoseOptions.length / 2)];

  let idCounter = (drug.id * -10000) - 1;
  const dailyTotals = new Map<string, number>();

  while (currentDate <= endDate) {
    const dayOfYear = Math.floor((currentDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const yearFraction = dayOfYear / (3 * 365);

    if (dayOfYear % 90 === 0) {
      dosePhase = Math.floor(rng() * 3);
      if (rng() < 0.4) {
        const idx = Math.min(stdDoseOptions.length - 1, Math.max(0, Math.floor(stdDoseOptions.length * yearFraction)));
        currentStdDose = stdDoseOptions[idx];
      }
    }

    const gapChance = isNsaid ? 0.15 : isAce || isBeta ? 0.04 : 0.06;
    if (rng() < gapChance) {
      const gapDays = Math.floor(rng() * (isNsaid ? 21 : 7)) + 2;
      currentDate = new Date(currentDate.getTime() + gapDays * 24 * 60 * 60 * 1000);
      continue;
    }

    let dosesPerDay: number;
    if (isOnceDaily || isStatin || isAce) {
      dosesPerDay = 1;
    } else if (isBeta) {
      dosesPerDay = rng() < 0.5 ? 1 : 2;
    } else if (isNsaid) {
      dosesPerDay = dosePhase === 0 ? 2 : dosePhase === 1 ? 3 : 4;
    } else {
      dosesPerDay = 2;
    }

    const doseHours: number[] = [];
    if (dosesPerDay === 1) {
      doseHours.push(isStatin || isAce ? 21 + Math.floor(rng() * 2) : 8 + Math.floor(rng() * 3));
    } else if (dosesPerDay === 2) {
      doseHours.push(8 + Math.floor(rng() * 2), 20 + Math.floor(rng() * 2));
    } else if (dosesPerDay === 3) {
      doseHours.push(8 + Math.floor(rng() * 2), 13 + Math.floor(rng() * 2), 20 + Math.floor(rng() * 2));
    } else {
      doseHours.push(7 + Math.floor(rng() * 2), 12 + Math.floor(rng() * 2), 17 + Math.floor(rng() * 2), 21 + Math.floor(rng() * 2));
    }

    for (const hour of doseHours) {
      const noise = rng() < 0.15 ? (rng() < 0.5 ? -step : step) : 0;
      const rawAmount = currentStdDose + noise;
      const amountMg = Math.max(step, Math.min(drug.maxSingleDoseMg, rawAmount));

      const minuteOffset = Math.floor(rng() * 30);
      const takenAt = new Date(currentDate);
      takenAt.setHours(hour, minuteOffset, 0, 0);

      if (takenAt > endDate) continue;

      const dateKey = `${currentDate.getFullYear()}-${currentDate.getMonth()}-${currentDate.getDate()}`;
      const dailyTotalSoFar = dailyTotals.get(dateKey) ?? 0;

      const percentOfMaxSingle = (amountMg / drug.maxSingleDoseMg) * 100;
      const estimatedDailyTotal = dailyTotalSoFar + amountMg;
      const percentOfMaxDaily = (estimatedDailyTotal / drug.maxDailyDoseMg) * 100;

      dailyTotals.set(dateKey, estimatedDailyTotal);

      entries.push({
        id: idCounter--,
        drugId: drug.id,
        drugName: drug.name,
        amountMg,
        percentOfMaxSingle,
        percentOfMaxDaily,
        takenAt,
        notes: undefined,
      });
    }

    currentDate = new Date(currentDate.getTime() + 24 * 60 * 60 * 1000);
  }

  return entries;
}

export interface GeneratedDataset {
  drugA: Drug;
  drugB: Drug;
  dosesA: DoseEntry[];
  dosesB: DoseEntry[];
}

export function generateDataset(pair: DrugPair): GeneratedDataset {
  const seedA = pair.drugA.id * -7331;
  const seedB = pair.drugB.id * -1337;
  return {
    drugA: pair.drugA,
    drugB: pair.drugB,
    dosesA: generateDoseHistory({ drug: pair.drugA, seed: seedA }),
    dosesB: generateDoseHistory({ drug: pair.drugB, seed: seedB }),
  };
}
