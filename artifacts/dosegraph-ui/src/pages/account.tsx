import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import toast from "react-hot-toast";
import { Share2, Save, ChevronRight, Pill, User, AlertCircle } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Drug = {
  id: number;
  name: string;
  genericName: string;
  drugClass: string;
  maxDailyDoseMg: number;
  maxSingleDoseMg: number;
  unit: string;
  source: string;
  notes?: string;
};

type DoseEntry = {
  id: number;
  drugId: number;
  drugName: string;
  drugUnit: string;
  amountMg: number;
  percentOfMaxDaily: number;
  percentOfMaxSingle: number;
  takenAt: string;
  dateEnd: string | null;
  ongoing: boolean;
  notes?: string;
};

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

async function fetchDrugs(): Promise<Drug[]> {
  const res = await fetch(`${BASE}/api/drugs`);
  if (!res.ok) throw new Error("Failed to fetch drugs");
  return res.json();
}

async function fetchDoses(): Promise<DoseEntry[]> {
  const res = await fetch(`${BASE}/api/doses`);
  if (!res.ok) throw new Error("Failed to fetch doses");
  return res.json();
}

async function fetchProfiles(): Promise<SavedProfile[]> {
  const res = await fetch(`${BASE}/api/profiles`);
  if (!res.ok) throw new Error("Failed to fetch profiles");
  return res.json();
}

async function saveSnapshot(body: {
  name: string;
  timeframeStart: string;
  timeframeEnd: string;
  medications: MedRow[];
}): Promise<SavedProfile> {
  const res = await fetch(`${BASE}/api/profiles`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Failed to save snapshot");
  return res.json();
}

function pctColor(pct: number) {
  if (pct >= 100) return { text: "#dc2626", bg: "#fef2f2", border: "#fca5a5" };
  if (pct >= 75) return { text: "#d97706", bg: "#fffbeb", border: "#fde68a" };
  return { text: "#16a34a", bg: "#f0fdf4", border: "#86efac" };
}

function DevModeBadge() {
  return (
    <span style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 4,
      background: "#fef3c7",
      border: "1px solid #fbbf24",
      color: "#92400e",
      borderRadius: 20,
      padding: "2px 8px",
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: "0.05em",
      textTransform: "uppercase",
      lineHeight: 1.4,
    }}>
      <span style={{ fontSize: 9 }}>⚠</span>
      DEV
    </span>
  );
}

export default function Account() {
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const [showShareTooltip, setShowShareTooltip] = useState(false);
  const [savingSnapshot, setSavingSnapshot] = useState(false);

  const { data: drugs = [], isLoading: drugsLoading } = useQuery({
    queryKey: ["drugs"],
    queryFn: fetchDrugs,
  });

  const { data: doses = [], isLoading: dosesLoading } = useQuery({
    queryKey: ["doses"],
    queryFn: fetchDoses,
  });

  const { data: profiles = [], isLoading: profilesLoading } = useQuery({
    queryKey: ["profiles"],
    queryFn: fetchProfiles,
  });

  const snapshotMutation = useMutation({
    mutationFn: saveSnapshot,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      toast.success("Snapshot saved successfully!");
    },
    onError: () => {
      toast.error("Failed to save snapshot.");
    },
  });

  const loading = drugsLoading || dosesLoading;

  const today = new Date().toISOString().split("T")[0];

  const isActiveDose = (dose: DoseEntry): boolean => {
    if (dose.ongoing) return true;
    if (dose.dateEnd && dose.dateEnd.split("T")[0] >= today) return true;
    return false;
  };

  const activeDoses = doses.filter(isActiveDose);

  const latestDoseByDrug: Record<number, DoseEntry> = {};
  for (const dose of activeDoses) {
    const existing = latestDoseByDrug[dose.drugId];
    if (!existing || new Date(dose.takenAt) > new Date(existing.takenAt)) {
      latestDoseByDrug[dose.drugId] = dose;
    }
  }

  const activeMedications = drugs
    .map((drug) => ({ drug, dose: latestDoseByDrug[drug.id] ?? null }))
    .filter(({ dose }) => dose !== null) as { drug: Drug; dose: DoseEntry }[];

  const handleSaveSnapshot = async () => {
    const name = window.prompt("Enter a name for this snapshot:", `Snapshot ${new Date().toLocaleDateString()}`);
    if (!name || !name.trim()) return;

    setSavingSnapshot(true);
    try {
      const medications: MedRow[] = activeMedications.map(({ drug, dose }) => ({
        drug: drug.name,
        dose: String(dose.amountMg),
        frequency: "1",
        maxDose: String(drug.maxDailyDoseMg),
        dateStart: dose.takenAt.split("T")[0],
        dateEnd: dose.dateEnd ?? today,
        ongoing: dose.ongoing,
      }));

      const startDates = medications.map((m) => m.dateStart).filter(Boolean);
      const timeframeStart = startDates.length > 0
        ? startDates.reduce((a, b) => (a < b ? a : b))
        : today;

      await snapshotMutation.mutateAsync({
        name: name.trim(),
        timeframeStart,
        timeframeEnd: today,
        medications,
      });
    } finally {
      setSavingSnapshot(false);
    }
  };

  return (
    <Layout>
      <div style={{ maxWidth: 840, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
            <div>
              <h1 style={{ fontSize: 28, fontWeight: 800, color: "#0f172a", margin: 0, lineHeight: 1.2 }}>
                Account
              </h1>
              <p style={{ fontSize: 14, color: "#64748b", marginTop: 6, lineHeight: 1.5 }}>
                Your active medications and saved profiles
              </p>
            </div>

            {/* Action buttons */}
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              {/* Save Snapshot */}
              <button
                onClick={handleSaveSnapshot}
                disabled={savingSnapshot || activeMedications.length === 0}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 18px",
                  borderRadius: 10,
                  border: "none",
                  background: activeMedications.length === 0 ? "#e2e8f0" : "#2563eb",
                  color: activeMedications.length === 0 ? "#94a3b8" : "#fff",
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: activeMedications.length === 0 ? "not-allowed" : "pointer",
                  transition: "all 0.15s",
                  opacity: savingSnapshot ? 0.7 : 1,
                }}
              >
                <Save style={{ width: 16, height: 16 }} />
                {savingSnapshot ? "Saving…" : "Save Snapshot"}
              </button>

              {/* Share button (DEV MODE) */}
              <div style={{ position: "relative" }}>
                <button
                  onClick={() => setShowShareTooltip((v) => !v)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "10px 18px",
                    borderRadius: 10,
                    border: "1px solid #fbbf24",
                    background: "#fefce8",
                    color: "#92400e",
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: "pointer",
                    transition: "all 0.15s",
                  }}
                >
                  <Share2 style={{ width: 16, height: 16 }} />
                  Share
                  <DevModeBadge />
                </button>

                {showShareTooltip && (
                  <div
                    style={{
                      position: "absolute",
                      top: "calc(100% + 8px)",
                      right: 0,
                      background: "#fff",
                      border: "1px solid #fbbf24",
                      borderRadius: 12,
                      padding: "14px 16px",
                      minWidth: 240,
                      boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                      zIndex: 100,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <AlertCircle style={{ width: 16, height: 16, color: "#d97706", flexShrink: 0 }} />
                      <span style={{ fontWeight: 700, color: "#92400e", fontSize: 13 }}>Coming Soon</span>
                    </div>
                    <p style={{ fontSize: 12, color: "#78350f", lineHeight: 1.5, margin: 0 }}>
                      Sharing via link, QR code, and clipboard is in development.
                      This feature is not yet available.
                    </p>
                    <button
                      onClick={() => setShowShareTooltip(false)}
                      style={{
                        marginTop: 10,
                        padding: "4px 12px",
                        borderRadius: 6,
                        border: "1px solid #fbbf24",
                        background: "#fef3c7",
                        color: "#92400e",
                        fontWeight: 600,
                        fontSize: 12,
                        cursor: "pointer",
                      }}
                    >
                      Got it
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: My Medications */}
        <section style={{ marginBottom: 40 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <div style={{ background: "#eff6ff", borderRadius: 8, padding: "6px 8px" }}>
              <Pill style={{ width: 18, height: 18, color: "#2563eb" }} />
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", margin: 0 }}>
              My Medications
            </h2>
            {!loading && (
              <span style={{
                background: "#f1f5f9",
                color: "#64748b",
                borderRadius: 20,
                padding: "2px 10px",
                fontSize: 12,
                fontWeight: 600,
              }}>
                {activeMedications.length}
              </span>
            )}
          </div>

          {loading ? (
            <div style={{
              background: "#f8fafc", border: "2px dashed #e2e8f0", borderRadius: 14,
              padding: "40px 24px", textAlign: "center", color: "#94a3b8", fontSize: 14,
            }}>
              Loading medications…
            </div>
          ) : activeMedications.length === 0 ? (
            <div style={{
              background: "#f8fafc", border: "2px dashed #e2e8f0", borderRadius: 14,
              padding: "40px 24px", textAlign: "center", color: "#94a3b8", fontSize: 14,
            }}>
              No dose entries logged yet. Use the Log Dose page to add your first entry.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {activeMedications.map(({ drug, dose }) => {
                const pct = Math.round(dose.percentOfMaxDaily * 10) / 10;
                const col = pctColor(pct);
                return (
                  <div
                    key={drug.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 16,
                      background: "#fff",
                      border: "1px solid #e2e8f0",
                      borderRadius: 12,
                      padding: "14px 18px",
                      borderLeft: `4px solid ${col.text}`,
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color: "#1e293b" }}>{drug.name}</div>
                      <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                        {drug.genericName} · {drug.drugClass}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color: "#1e293b" }}>
                        {dose.amountMg} {drug.unit}
                      </div>
                      <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                        {dose.ongoing ? "Ongoing" : `Until ${dose.dateEnd?.split("T")[0] ?? "—"}`}
                      </div>
                    </div>
                    <div
                      style={{
                        background: col.bg,
                        border: `1px solid ${col.border}`,
                        borderRadius: 8,
                        padding: "6px 12px",
                        textAlign: "center",
                        flexShrink: 0,
                        minWidth: 64,
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: 16, color: col.text }}>{pct}%</div>
                      <div style={{ fontSize: 10, color: col.text, opacity: 0.8 }}>of max daily</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 2: My Profiles */}
        <section>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <div style={{ background: "#f0fdf4", borderRadius: 8, padding: "6px 8px" }}>
              <User style={{ width: 18, height: 18, color: "#16a34a" }} />
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", margin: 0 }}>
              My Profiles
            </h2>
            {!profilesLoading && (
              <span style={{
                background: "#f1f5f9",
                color: "#64748b",
                borderRadius: 20,
                padding: "2px 10px",
                fontSize: 12,
                fontWeight: 600,
              }}>
                {profiles.length}
              </span>
            )}
          </div>

          {profilesLoading ? (
            <div style={{
              background: "#f8fafc", border: "2px dashed #e2e8f0", borderRadius: 14,
              padding: "40px 24px", textAlign: "center", color: "#94a3b8", fontSize: 14,
            }}>
              Loading profiles…
            </div>
          ) : profiles.length === 0 ? (
            <div style={{
              background: "#f8fafc", border: "2px dashed #e2e8f0", borderRadius: 14,
              padding: "40px 24px", textAlign: "center", color: "#94a3b8", fontSize: 14,
            }}>
              No profiles saved yet. Use "Save Snapshot" above to create your first one.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {profiles.map((profile) => {
                const medCount = profile.medications.filter(
                  (m) => m.drug.trim() && Number(m.maxDose) > 0
                ).length;
                const createdDate = new Date(profile.createdAt).toLocaleDateString();
                return (
                  <div
                    key={profile.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 16,
                      background: "#fff",
                      border: "1px solid #e2e8f0",
                      borderRadius: 12,
                      padding: "14px 18px",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color: "#1e293b" }}>{profile.name}</div>
                      <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                        {profile.timeframeStart} → {profile.timeframeEnd}
                        {" · "}
                        {medCount} medication{medCount !== 1 ? "s" : ""}
                        {" · "}
                        Saved {createdDate}
                      </div>
                    </div>
                    <button
                      onClick={() => navigate(`/profiles?profile=${profile.id}`)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 14px",
                        borderRadius: 8,
                        border: "1px solid #e2e8f0",
                        background: "#f8fafc",
                        color: "#334155",
                        fontWeight: 600,
                        fontSize: 13,
                        cursor: "pointer",
                        transition: "all 0.15s",
                        flexShrink: 0,
                      }}
                    >
                      Open in Profile Viewer
                      <ChevronRight style={{ width: 14, height: 14 }} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
