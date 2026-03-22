import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateDrug, getListDrugsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";

const addDrugSchema = z.object({
  name: z.string().min(1, "Brand name is required"),
  genericName: z.string().min(1, "Generic name is required"),
  drugClass: z.string().min(1, "Drug class is required"),
  maxDailyDoseMg: z.coerce.number().min(0.1, "Required"),
  maxSingleDoseMg: z.coerce.number().min(0.1, "Required"),
  unit: z.string().min(1, "Unit is required (e.g., mg)"),
  source: z.string().min(1, "Source is required (e.g., FDA)"),
  notes: z.string().optional(),
});

type AddDrugValues = z.infer<typeof addDrugSchema>;

interface AddDrugFormProps {
  onSuccess: () => void;
}

export function AddDrugForm({ onSuccess }: AddDrugFormProps) {
  const queryClient = useQueryClient();
  const mutation = useCreateDrug();

  const { register, handleSubmit, formState: { errors } } = useForm<AddDrugValues>({
    resolver: zodResolver(addDrugSchema),
    defaultValues: {
      unit: "mg",
      source: "FDA",
    },
  });

  const onSubmit = async (data: AddDrugValues) => {
    try {
      await mutation.mutateAsync({ data });
      queryClient.invalidateQueries({ queryKey: getListDrugsQueryKey() });
      toast.success("Drug added to library!");
      onSuccess();
    } catch (error) {
      toast.error("Failed to add drug. Please try again.");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground">Brand Name</label>
          <Input placeholder="e.g. Tylenol" {...register("name")} />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground">Generic Name</label>
          <Input placeholder="e.g. Acetaminophen" {...register("genericName")} />
          {errors.genericName && <p className="text-xs text-destructive">{errors.genericName.message}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-semibold text-foreground">Drug Class</label>
        <Input placeholder="e.g. Analgesic" {...register("drugClass")} />
        {errors.drugClass && <p className="text-xs text-destructive">{errors.drugClass.message}</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground">Max Single Dose</label>
          <Input type="number" step="0.01" placeholder="e.g. 1000" {...register("maxSingleDoseMg")} />
          {errors.maxSingleDoseMg && <p className="text-xs text-destructive">{errors.maxSingleDoseMg.message}</p>}
        </div>
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground">Max Daily Dose</label>
          <Input type="number" step="0.01" placeholder="e.g. 4000" {...register("maxDailyDoseMg")} />
          {errors.maxDailyDoseMg && <p className="text-xs text-destructive">{errors.maxDailyDoseMg.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground">Unit</label>
          <Input placeholder="mg, mcg, g" {...register("unit")} />
          {errors.unit && <p className="text-xs text-destructive">{errors.unit.message}</p>}
        </div>
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground">Source</label>
          <Input placeholder="FDA, LexiComp..." {...register("source")} />
          {errors.source && <p className="text-xs text-destructive">{errors.source.message}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-semibold text-foreground">Notes</label>
        <Input placeholder="Optional guidelines..." {...register("notes")} />
      </div>

      <div className="pt-4">
        <Button type="submit" className="w-full" size="lg" isLoading={mutation.isPending}>
          Save Drug Limits
        </Button>
      </div>
    </form>
  );
}
