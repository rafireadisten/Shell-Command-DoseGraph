import * as React from "react";
import { useState, useMemo } from "react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DoseChart } from "@/components/dose-chart";
import { DRUG_PAIRS, generateDataset, type GeneratedDataset } from "@/lib/sample-data-generator";
import { type Drug, type DoseEntry } from "@workspace/api-client-react";
import { format } from "date-fns";
import { FlaskConical, Sparkles, Info, Loader2 } from "lucide-react";

function DrugPanel({ drug, doses }: { drug: Drug; doses: DoseEntry[] }) {
  const recentDoses = useMemo(
    () =>
      [...doses]
        .sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime())
        .slice(0, 30),
    [doses]
  );

  const stats = useMemo(() => {
    const over75Single = doses.filter(d => d.percentOfMaxSingle >= 75).length;
    const over100Single = doses.filter(d => d.percentOfMaxSingle >= 100).length;
    const over100Daily = doses.filter(d => d.percentOfMaxDaily >= 100).length;
    return { total: doses.length, over75Single, over100Single, over100Daily };
  }, [doses]);

  return (
    <div className="flex flex-col gap-4">
      {/* Drug header */}
      <Card className="border-primary/20 bg-gradient-to-b from-white to-primary/5">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle className="text-lg">{drug.name}</CardTitle>
              <CardDescription className="mt-0.5">{drug.drugClass} · {drug.source}</CardDescription>
            </div>
            <Badge variant="outline" className="text-xs shrink-0">{drug.unit}</Badge>
          </div>
        </CardHeader>
        <CardContent className="pb-4">
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div className="bg-white p-3 rounded-xl shadow-sm border border-border/50">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Max Single</p>
              <p className="text-xl font-display font-bold">
                {drug.maxSingleDoseMg}
                <span className="text-xs font-medium text-muted-foreground ml-1">{drug.unit}</span>
              </p>
            </div>
            <div className="bg-white p-3 rounded-xl shadow-sm border border-border/50">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Max Daily</p>
              <p className="text-xl font-display font-bold">
                {drug.maxDailyDoseMg}
                <span className="text-xs font-medium text-muted-foreground ml-1">{drug.unit}</span>
              </p>
            </div>
          </div>
          {drug.notes && (
            <p className="text-xs text-muted-foreground bg-muted/40 rounded-lg px-3 py-2">{drug.notes}</p>
          )}
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        <Card className="border-border/50">
          <CardContent className="p-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Total</p>
            <p className="text-lg font-display font-bold">{stats.total.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">≥75% Single</p>
            <p className="text-lg font-display font-bold text-amber-600">{stats.over75Single.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Exceeded</p>
            <p className="text-lg font-display font-bold text-destructive">{stats.over100Single.toLocaleString()}</p>
          </CardContent>
        </Card>
      </div>

      {/* Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Dose Timeline — Last 200 Entries</CardTitle>
          <CardDescription className="text-xs">Hypothetical doses vs. safety limits</CardDescription>
        </CardHeader>
        <CardContent>
          <DoseChart drug={drug} doses={doses.slice(-200)} />
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Recent Log</CardTitle>
          <CardDescription className="text-xs">
            30 most recent of {doses.length.toLocaleString()} hypothetical entries
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-muted-foreground uppercase bg-muted/50">
                <tr>
                  <th className="px-4 py-3 font-semibold">Time Taken</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">% Single</th>
                  <th className="px-4 py-3 font-semibold">% Daily</th>
                </tr>
              </thead>
              <tbody>
                {recentDoses.map((dose) => (
                  <tr key={dose.id} className="border-b border-border/40 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-2.5 font-medium">
                      {format(new Date(dose.takenAt), "MMM d, yyyy h:mm a")}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-primary">
                      {dose.amountMg} {drug.unit}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={dose.percentOfMaxSingle >= 100 ? "destructive" : dose.percentOfMaxSingle >= 75 ? "warning" : "success"}
                        className="text-xs"
                      >
                        {Math.round(dose.percentOfMaxSingle)}%
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={dose.percentOfMaxDaily >= 100 ? "destructive" : dose.percentOfMaxDaily >= 75 ? "warning" : "success"}
                        className="text-xs"
                      >
                        {Math.round(dose.percentOfMaxDaily)}%
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SampleData() {
  const [selectedPairIndex, setSelectedPairIndex] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [dataset, setDataset] = useState<GeneratedDataset | null>(null);

  const selectedPair = DRUG_PAIRS[selectedPairIndex];

  function handleGenerate() {
    setIsGenerating(true);
    setDataset(null);
    setTimeout(() => {
      const result = generateDataset(selectedPair);
      setDataset(result);
      setIsGenerating(false);
    }, 400);
  }

  return (
    <Layout>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-3xl font-display font-bold text-foreground">Sample Data</h1>
            <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 font-semibold">
              <FlaskConical className="h-3 w-3 mr-1" />
              Hypothetical
            </Badge>
          </div>
          <p className="text-muted-foreground text-sm">
            Generate a realistic 3-year hypothetical dosing history and compare two same-class medications side by side.
          </p>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-5 mb-8">
        <Info className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-amber-800">
          <span className="font-semibold">Hypothetical data only.</span> All medication records generated here are fictional and intended solely to demonstrate DoseGraph's charting and tracking capabilities. This is not real patient data and should not be used for clinical decision-making.
        </div>
      </div>

      {/* Generator Controls */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Generate Example History
          </CardTitle>
          <CardDescription>
            Select a drug class pair, then generate a 3-year hypothetical dosing record for both medications — displayed side by side for comparison.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end">
            <div className="flex-1">
              <label className="block text-sm font-semibold text-foreground mb-2">
                Drug Class Pair
              </label>
              <select
                className="w-full h-11 rounded-xl border-2 border-primary/20 bg-white px-3 font-semibold text-primary focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all cursor-pointer"
                value={selectedPairIndex}
                onChange={(e) => {
                  setSelectedPairIndex(Number(e.target.value));
                  setDataset(null);
                }}
              >
                {DRUG_PAIRS.map((pair, i) => (
                  <option key={i} value={i}>{pair.label}</option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-2">{selectedPair.description}</p>
            </div>
            <Button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="gap-2 shadow-lg shadow-primary/20 sm:self-end h-11 px-6"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isGenerating ? "Generating…" : "Generate"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Side-by-side comparison */}
      {dataset && (
        <>
          <div className="flex items-center gap-3 mb-6">
            <h2 className="font-display text-xl font-bold text-foreground">Side-by-Side Comparison</h2>
            <Badge variant="outline" className="text-primary border-primary/30 bg-primary/5">
              {selectedPair.label}
            </Badge>
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
            <DrugPanel drug={dataset.drugA} doses={dataset.dosesA} />
            <DrugPanel drug={dataset.drugB} doses={dataset.dosesB} />
          </div>
        </>
      )}

      {/* Empty state */}
      {!dataset && !isGenerating && (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="h-20 w-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
            <FlaskConical className="h-10 w-10 text-primary" />
          </div>
          <h2 className="font-display text-2xl font-bold mb-2">Ready to explore</h2>
          <p className="text-muted-foreground max-w-sm">
            Select a drug class pair above and click <span className="font-semibold text-foreground">Generate</span> to create a 3-year hypothetical dosing history shown side by side for both medications.
          </p>
        </div>
      )}
    </Layout>
  );
}
