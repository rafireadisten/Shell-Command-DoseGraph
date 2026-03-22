import { pgTable, serial, text, real, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const drugsTable = pgTable("drugs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  genericName: text("generic_name").notNull(),
  drugClass: text("drug_class").notNull(),
  maxDailyDoseMg: real("max_daily_dose_mg").notNull(),
  maxSingleDoseMg: real("max_single_dose_mg").notNull(),
  unit: text("unit").notNull().default("mg"),
  source: text("source").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDrugSchema = createInsertSchema(drugsTable).omit({ id: true, createdAt: true });
export type InsertDrug = z.infer<typeof insertDrugSchema>;
export type Drug = typeof drugsTable.$inferSelect;
