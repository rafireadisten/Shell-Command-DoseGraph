import { pgTable, serial, text, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const medicationRowSchema = z.object({
  drug: z.string(),
  dose: z.string(),
  frequency: z.string(),
  maxDose: z.string(),
  dateStart: z.string(),
  dateEnd: z.string(),
  ongoing: z.boolean(),
});

export type MedicationRow = z.infer<typeof medicationRowSchema>;

export const profilesTable = pgTable("medication_profiles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  timeframeStart: text("timeframe_start").notNull(),
  timeframeEnd: text("timeframe_end").notNull(),
  medications: jsonb("medications").notNull().$type<MedicationRow[]>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertProfileSchema = createInsertSchema(profilesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type Profile = typeof profilesTable.$inferSelect;
