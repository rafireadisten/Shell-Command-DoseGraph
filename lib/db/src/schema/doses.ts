import { pgTable, serial, integer, real, timestamp, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { drugsTable } from "./drugs";

export const dosesTable = pgTable("doses", {
  id: serial("id").primaryKey(),
  drugId: integer("drug_id").notNull().references(() => drugsTable.id, { onDelete: "cascade" }),
  amountMg: real("amount_mg").notNull(),
  takenAt: timestamp("taken_at").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDoseSchema = createInsertSchema(dosesTable).omit({ id: true, createdAt: true });
export type InsertDose = z.infer<typeof insertDoseSchema>;
export type DoseEntry = typeof dosesTable.$inferSelect;
