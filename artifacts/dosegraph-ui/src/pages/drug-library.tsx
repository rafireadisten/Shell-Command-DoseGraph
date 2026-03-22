import * as React from "react";
import { useState } from "react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { AddDrugForm } from "@/components/forms/add-drug-form";
import { useListDrugs } from "@workspace/api-client-react";
import { Plus, Shield, Loader2, Info } from "lucide-react";

export function DrugLibrary() {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const { data: drugs, isLoading } = useListDrugs();

  return (
    <Layout>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Drug Library</h1>
          <p className="text-muted-foreground mt-1 text-sm">Manage medications and their clinical safety limits.</p>
        </div>
        <Button onClick={() => setIsAddModalOpen(true)} className="gap-2 shadow-lg shadow-primary/20">
          <Plus className="h-4 w-4" />
          Add Drug
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : !drugs || drugs.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-border">
          <Shield className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-foreground mb-2">No drugs in library</h3>
          <p className="text-muted-foreground mb-6">Add a medication to start tracking doses against clinical limits.</p>
          <Button onClick={() => setIsAddModalOpen(true)} variant="outline">Add First Drug</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {drugs.map(drug => (
            <Card key={drug.id} className="hover:shadow-lg transition-all duration-300 hover:-translate-y-1 overflow-hidden group">
              <div className="h-2 w-full bg-gradient-to-r from-primary to-emerald-400" />
              <CardHeader className="pb-4">
                <div className="flex justify-between items-start mb-2">
                  <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">{drug.drugClass}</Badge>
                  <span className="text-xs font-semibold text-muted-foreground bg-muted px-2 py-1 rounded-md">{drug.source}</span>
                </div>
                <CardTitle className="text-2xl">{drug.name}</CardTitle>
                <p className="text-muted-foreground text-sm italic">{drug.genericName}</p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 bg-muted/30 p-4 rounded-xl mb-4 border border-border/50">
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Max Single</p>
                    <p className="text-lg font-bold text-foreground">
                      {drug.maxSingleDoseMg} <span className="text-xs text-muted-foreground">{drug.unit}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Max Daily</p>
                    <p className="text-lg font-bold text-foreground">
                      {drug.maxDailyDoseMg} <span className="text-xs text-muted-foreground">{drug.unit}</span>
                    </p>
                  </div>
                </div>
                {drug.notes && (
                  <div className="flex items-start gap-2 text-sm text-muted-foreground bg-blue-50/50 p-3 rounded-lg border border-blue-100/50">
                    <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <p>{drug.notes}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Medication"
        description="Enter drug details and clinical maximum dose limits."
      >
        <AddDrugForm onSuccess={() => setIsAddModalOpen(false)} />
      </Modal>
    </Layout>
  );
}
