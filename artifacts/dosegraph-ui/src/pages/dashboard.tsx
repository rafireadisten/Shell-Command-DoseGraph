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
import { format } from "date-fns";
import { Plus, Activity, Trash2, ShieldAlert, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

export function Dashboard() {
  const [selectedDrugId, setSelectedDrugId] = useState<number | undefined>(undefined);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  
  const queryClient = useQueryClient();
  
  const { data: drugs, isLoading: isLoadingDrugs } = useListDrugs();
  
  // Auto-select first drug if none selected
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

  if (!drugs || drugs.length === 0) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-[70vh] text-center max-w-md mx-auto">
          <div className="h-20 w-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
            <Activity className="h-10 w-10 text-primary" />
          </div>
          <h2 className="font-display text-3xl font-bold mb-3">Welcome to DoseGraph</h2>
          <p className="text-muted-foreground mb-8 text-lg">
            Track your medication safely. Start by adding a drug to your library to monitor its dosage limits.
          </p>
          <Button onClick={() => window.location.href = '/drugs'} size="lg">
            Go to Drug Library
          </Button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Dose Tracking</h1>
          <p className="text-muted-foreground mt-1 text-sm">Monitor your medication intake against safety limits.</p>
        </div>
        <Button onClick={() => setIsLogModalOpen(true)} className="gap-2 shadow-lg shadow-primary/20">
          <Plus className="h-4 w-4" />
          Log Dose
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
        {/* Drug Selector & Stats */}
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

        {/* Chart */}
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

      {/* Doses Table */}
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
                  [...doses].sort((a,b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()).map((dose) => (
                    <tr key={dose.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors group">
                      <td className="px-6 py-4 font-medium">
                        {format(new Date(dose.takenAt), "MMM d, yyyy h:mm a")}
                      </td>
                      <td className="px-6 py-4 font-bold text-primary">
                        {dose.amountMg} {selectedDrug?.unit}
                      </td>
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
                          variant="ghost" 
                          size="icon" 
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
