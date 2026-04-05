import * as React from "react";
import { useState } from "react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { DoseChart } from "@/components/dose-chart";
import { LogDoseForm } from "@/components/forms/log-dose-form";
import {
  useListDrugs,
  useListDoses,
  useDeleteDose,
  getListDosesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer, Legend,
} from "recharts";
import { format } from "date-fns";
import { Plus, Activity, Trash2, Loader2, FlaskConical } from "lucide-react";
import { toast } from "react-hot-toast";

// ── Demo data: hypothetical T2DM + HTN + Hyperlipidemia patient ────────────
const DEMO_DRUGS = [
  { name: "Metformin",    dose: "2000 mg",  route: "Oral (PO)", freq: "BID",  maxDaily: "2550 mg", pct: 78.4, color: "#2563eb" },
  { name: "Lisinopril",   dose: "40 mg",    route: "Oral (PO)", freq: "QD",   maxDaily: "40 mg",   pct: 100,  color: "#dc2626" },
  { name: "Atorvastatin", dose: "80 mg",    route: "Oral (PO)", freq: "QD",   maxDaily: "80 mg",   pct: 100,  color: "#d97706" },
];

const DEMO_CHART = [
  { month: "Jan '26", Metformin: 19.6, Lisinopril: 12.5, Atorvastatin: 25.0 },
  { month: "Feb '26", Metformin: 39.2, Lisinopril: 25.0, Atorvastatin: 25.0 },
  { month: "Mar '26", Metformin: 78.4, Lisinopril: 50.0, Atorvastatin: 50.0 },
  { month: "Apr '26", Metformin: 78.4, Lisinopril: 50.0, Atorvastatin: 50.0 },
  { month: "May '26", Metformin: 78.4, Lisinopril: 100.0, Atorvastatin: 50.0 },
  { month: "Jun '26", Metformin: 78.4, Lisinopril: 100.0, Atorvastatin: 100.0 },
];

function pctColor(p: number) {
  return p >= 100 ? "#dc2626" : p >= 75 ? "#d97706" : "#16a34a";
}

function DemoTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 14px", fontSize: 12, boxShadow: "0 4px 16px rgba(0,0,0,0.1)" }}>
      <div style={{ fontWeight: 700, color: "#334155", marginBottom: 6, fontSize: 11 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: p.color, display: "inline-block", flexShrink: 0 }} />
          <span style={{ color: "#475569", flex: 1 }}>{p.name}</span>
          <span style={{ fontWeight: 700, color: pctColor(p.value), marginLeft: 8 }}>{p.value.toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

function DemoSection() {
  return (
    <div style={{
      background: "linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)",
      border: "1px solid #bfdbfe", borderRadius: 16,
      padding: "24px 28px", marginBottom: 32,
    }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <FlaskConical size={18} color="#2563eb" />
            <span style={{ fontSize: 11, fontWeight: 800, color: "#2563eb", textTransform: "uppercase" as const, letterSpacing: "0.07em" }}>
              Hypothetical Demo Profile
            </span>
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: 0 }}>
            Patient A — T2DM · Hypertension · Hyperlipidemia
          </h2>
          <p style={{ fontSize: 13, color: "#64748b", marginTop: 3 }}>
            6-month dose titration · 3 medications · % of FDA max daily dose
          </p>
        </div>
        <span style={{
          background: "#dbeafe", color: "#1d4ed8", border: "1px solid #93c5fd",
          borderRadius: 20, padding: "4px 12px", fontSize: 11, fontWeight: 700,
        }}>
          Illustrative only
        </span>
      </div>

      {/* Chart */}
      <div style={{ background: "#fff", borderRadius: 12, padding: "16px 8px 8px 0", marginBottom: 20, border: "1px solid #e2e8f0" }}>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={DEMO_CHART} margin={{ top: 8, right: 28, left: 0, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748b" }} />
            <YAxis
              unit="%" domain={[0, 115]} width={52}
              tick={{ fontSize: 11, fill: "#64748b" }}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip content={<DemoTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
            <ReferenceLine y={100} stroke="#dc2626" strokeDasharray="5 3" strokeWidth={1.5}
              label={{ value: "FDA max", position: "insideTopRight", fontSize: 11, fill: "#dc2626", dy: -4 }} />
            <ReferenceLine y={75} stroke="#d97706" strokeDasharray="4 3" strokeWidth={1}
              label={{ value: "75%", position: "insideTopRight", fontSize: 10, fill: "#d97706", dy: -4 }} />
            {DEMO_DRUGS.map((d) => (
              <Line
                key={d.name}
                type="stepAfter"
                dataKey={d.name}
                stroke={d.color}
                strokeWidth={2.5}
                dot={{ r: 5, strokeWidth: 2, fill: "#fff", stroke: d.color }}
                activeDot={{ r: 7 }}
                isAnimationActive={true}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Medication list */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
        {DEMO_DRUGS.map((d) => (
          <div key={d.name} style={{
            background: "#fff", border: `1px solid ${d.pct >= 100 ? "#fca5a5" : "#e2e8f0"}`,
            borderLeft: `4px solid ${d.color}`, borderRadius: 10, padding: "12px 14px",
          }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "#0f172a", marginBottom: 2 }}>{d.name}</div>
            <div style={{ fontSize: 12, color: "#475569", marginBottom: 8 }}>
              {d.dose} · {d.route} · {d.freq}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 11, color: "#94a3b8" }}>Max: {d.maxDaily}/day</span>
              <span style={{
                fontWeight: 800, fontSize: 15,
                color: pctColor(d.pct),
              }}>
                {d.pct.toFixed(1)}%
              </span>
            </div>
            <div style={{ marginTop: 6, height: 6, background: "#f1f5f9", borderRadius: 4, overflow: "hidden" }}>
              <div style={{
                height: "100%", borderRadius: 4,
                width: `${Math.min(d.pct, 100)}%`,
                background: pctColor(d.pct),
                transition: "width 0.8s ease",
              }} />
            </div>
            {d.pct >= 100 && (
              <div style={{ fontSize: 11, color: "#dc2626", fontWeight: 700, marginTop: 5 }}>
                ⚠ At FDA maximum
              </div>
            )}
          </div>
        ))}
      </div>

      <p style={{ fontSize: 11, color: "#94a3b8", marginTop: 14, textAlign: "center" as const }}>
        Step-function chart shows dose titration over time. Use <strong>Log Dose</strong> in the nav to enter your own medication orders.
      </p>
    </div>
  );
}

// ── Main Dashboard ─────────────────────────────────────────────────────────
export function Dashboard() {
  const [selectedDrugId, setSelectedDrugId] = useState<number | undefined>(undefined);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);

  const queryClient = useQueryClient();
  const { data: drugs, isLoading: isLoadingDrugs } = useListDrugs();

  React.useEffect(() => {
    if (drugs && drugs.length > 0 && selectedDrugId === undefined) {
      setSelectedDrugId(drugs[0].id);
    }
  }, [drugs, selectedDrugId]);

  const { data: doses, isLoading: isLoadingDoses } = useListDoses(
    { drugId: selectedDrugId },
    { query: { enabled: !!selectedDrugId } }
  );

  const deleteMutation = useDeleteDose();

  const handleDeleteDose = async (id: number) => {
    if (confirm("Are you sure you want to delete this dose record?")) {
      try {
        await deleteMutation.mutateAsync({ id });
        queryClient.invalidateQueries({ queryKey: getListDosesQueryKey() });
        toast.success("Dose deleted.");
      } catch {
        toast.error("Failed to delete dose.");
      }
    }
  };

  const selectedDrug = drugs?.find(d => d.id === selectedDrugId);

  if (isLoadingDrugs) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-full">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Dose Tracking</h1>
          <p className="text-muted-foreground mt-1 text-sm">Monitor medication intake against FDA safety limits.</p>
        </div>
        <Button onClick={() => setIsLogModalOpen(true)} className="gap-2 shadow-lg shadow-primary/20">
          <Plus className="h-4 w-4" />
          Log Dose
        </Button>
      </div>

      {/* ── Demo section ── */}
      <DemoSection />

      {/* ── Your data section ── */}
      {drugs && drugs.length > 0 && (
        <>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 14 }}>
            Your Logged Data
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
            <Card className="lg:col-span-1 border-primary/20 bg-gradient-to-b from-white to-primary/5">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Activity className="h-5 w-5 text-primary" />
                  Active Medication
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <select
                    className="w-full h-11 rounded-xl border-2 border-primary/20 bg-white px-3 font-semibold text-primary focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all cursor-pointer"
                    value={selectedDrugId || ""}
                    onChange={(e) => setSelectedDrugId(Number(e.target.value))}
                  >
                    {drugs.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                {selectedDrug && (
                  <div className="space-y-4 pt-2">
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-border/50">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Max Single Dose</p>
                      <p className="text-2xl font-display font-bold text-foreground">
                        {selectedDrug.maxSingleDoseMg}<span className="text-sm font-medium text-muted-foreground ml-1">{selectedDrug.unit}</span>
                      </p>
                    </div>
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-border/50">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Max Daily Dose</p>
                      <p className="text-2xl font-display font-bold text-foreground">
                        {selectedDrug.maxDailyDoseMg}<span className="text-sm font-medium text-muted-foreground ml-1">{selectedDrug.unit}</span>
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader className="pb-2">
                <CardTitle>Dose Timeline</CardTitle>
                <CardDescription>Visualization of doses relative to safety limits</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingDoses ? (
                  <div className="h-[400px] flex items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : selectedDrug && doses ? (
                  <DoseChart drug={selectedDrug} doses={doses} />
                ) : null}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent Logs</CardTitle>
              <CardDescription>Detailed history for {selectedDrug?.name}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-muted-foreground uppercase bg-muted/50 rounded-lg">
                    <tr>
                      <th className="px-6 py-4 font-semibold rounded-tl-lg rounded-bl-lg">Time Taken</th>
                      <th className="px-6 py-4 font-semibold">Amount</th>
                      <th className="px-6 py-4 font-semibold">% Max Single</th>
                      <th className="px-6 py-4 font-semibold">% Max Daily</th>
                      <th className="px-6 py-4 font-semibold rounded-tr-lg rounded-br-lg text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoadingDoses ? (
                      <tr><td colSpan={5} className="text-center py-8 text-muted-foreground">Loading logs...</td></tr>
                    ) : !doses || doses.length === 0 ? (
                      <tr><td colSpan={5} className="text-center py-12 text-muted-foreground bg-white/50 border-b border-border/50">No doses logged for this medication.</td></tr>
                    ) : (
                      [...doses].sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()).map((dose) => (
                        <tr key={dose.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors group">
                          <td className="px-6 py-4 font-medium">{format(new Date(dose.takenAt), "MMM d, yyyy h:mm a")}</td>
                          <td className="px-6 py-4 font-bold text-primary">{dose.amountMg} {selectedDrug?.unit}</td>
                          <td className="px-6 py-4">
                            <Badge variant={dose.percentOfMaxSingle >= 100 ? "destructive" : dose.percentOfMaxSingle >= 75 ? "warning" : "success"}>
                              {Math.round(dose.percentOfMaxSingle)}%
                            </Badge>
                          </td>
                          <td className="px-6 py-4">
                            <Badge variant={dose.percentOfMaxDaily >= 100 ? "destructive" : dose.percentOfMaxDaily >= 75 ? "warning" : "success"}>
                              {Math.round(dose.percentOfMaxDaily)}%
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <Button
                              variant="ghost" size="icon"
                              onClick={() => handleDeleteDose(dose.id)}
                              className="opacity-0 group-hover:opacity-100 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {(!drugs || drugs.length === 0) && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-muted-foreground text-sm">
            Go to <strong>Log Dose</strong> to start entering your own medication orders.
          </p>
        </div>
      )}

      <Modal
        isOpen={isLogModalOpen}
        onClose={() => setIsLogModalOpen(false)}
        title="Log a Dose"
        description="Record your medication intake. Limits will be calculated automatically."
      >
        <LogDoseForm
          drugs={drugs || []}
          preselectedDrugId={selectedDrugId}
          onSuccess={() => setIsLogModalOpen(false)}
        />
      </Modal>
    </Layout>
  );
}
