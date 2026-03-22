import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLogDose, type Drug, getListDosesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";

const logDoseSchema = z.object({
  drugId: z.coerce.number().min(1, "Please select a drug"),
  amountMg: z.coerce.number().min(0.01, "Amount must be greater than 0"),
  takenAt: z.string().min(1, "Please specify when the dose was taken"),
  notes: z.string().optional(),
});

type LogDoseValues = z.infer<typeof logDoseSchema>;

interface LogDoseFormProps {
  drugs: Drug[];
  preselectedDrugId?: number;
  onSuccess: () => void;
}

export function LogDoseForm({ drugs, preselectedDrugId, onSuccess }: LogDoseFormProps) {
  const queryClient = useQueryClient();
  const mutation = useLogDose();

  const { register, handleSubmit, formState: { errors }, watch } = useForm<LogDoseValues>({
    resolver: zodResolver(logDoseSchema),
    defaultValues: {
      drugId: preselectedDrugId || (drugs.length > 0 ? drugs[0].id : 0),
      amountMg: undefined,
      takenAt: new Date().toISOString().slice(0, 16), // local datetime-local format
      notes: "",
    },
  });

  const selectedDrugId = watch("drugId");
  const selectedDrug = drugs.find(d => d.id === Number(selectedDrugId));

  const onSubmit = async (data: LogDoseValues) => {
    try {
      await mutation.mutateAsync({ data });
      queryClient.invalidateQueries({ queryKey: getListDosesQueryKey() });
      toast.success("Dose logged successfully!");
      onSuccess();
    } catch (error) {
      toast.error("Failed to log dose. Please try again.");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="space-y-2">
        <label className="text-sm font-semibold text-foreground">Select Medication</label>
        <select 
          {...register("drugId")}
          className="flex h-12 w-full rounded-xl border-2 border-border bg-white px-4 py-2 text-sm font-medium focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10"
        >
          <option value={0} disabled>Select a drug...</option>
          {drugs.map(drug => (
            <option key={drug.id} value={drug.id}>
              {drug.name} ({drug.genericName})
            </option>
          ))}
        </select>
        {errors.drugId && <p className="text-sm text-destructive font-medium">{errors.drugId.message}</p>}
      </div>

      <div className="space-y-2">
        <label className="text-sm font-semibold text-foreground flex justify-between">
          Amount {selectedDrug && `(${selectedDrug.unit})`}
          {selectedDrug && (
            <span className="text-muted-foreground font-normal">
              Max single: {selectedDrug.maxSingleDoseMg}{selectedDrug.unit}
            </span>
          )}
        </label>
        <Input 
          type="number" 
          step="0.01" 
          placeholder="e.g. 500" 
          {...register("amountMg")} 
        />
        {errors.amountMg && <p className="text-sm text-destructive font-medium">{errors.amountMg.message}</p>}
      </div>

      <div className="space-y-2">
        <label className="text-sm font-semibold text-foreground">Time Taken</label>
        <Input 
          type="datetime-local" 
          {...register("takenAt")} 
        />
        {errors.takenAt && <p className="text-sm text-destructive font-medium">{errors.takenAt.message}</p>}
      </div>

      <div className="space-y-2">
        <label className="text-sm font-semibold text-foreground">Notes (Optional)</label>
        <Input 
          placeholder="How are you feeling?" 
          {...register("notes")} 
        />
      </div>

      <div className="pt-4">
        <Button type="submit" className="w-full" size="lg" isLoading={mutation.isPending}>
          Log Dose
        </Button>
      </div>
    </form>
  );
}
