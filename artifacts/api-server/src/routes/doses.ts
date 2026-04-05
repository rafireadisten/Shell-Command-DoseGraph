import { Router, type IRouter } from "express";
import { db, dosesTable, drugsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { LogDoseBody, ListDosesQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/doses", async (req, res) => {
  try {
    const query = ListDosesQueryParams.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: query.error.message });
      return;
    }

    const rows = await db
      .select({
        id: dosesTable.id,
        drugId: dosesTable.drugId,
        drugName: drugsTable.name,
        drugUnit: drugsTable.unit,
        amountMg: dosesTable.amountMg,
        maxDailyDoseMg: drugsTable.maxDailyDoseMg,
        maxSingleDoseMg: drugsTable.maxSingleDoseMg,
        route: dosesTable.route,
        frequency: dosesTable.frequency,
        dateStart: dosesTable.dateStart,
        dateEnd: dosesTable.dateEnd,
        ongoing: dosesTable.ongoing,
        takenAt: dosesTable.takenAt,
        notes: dosesTable.notes,
      })
      .from(dosesTable)
      .innerJoin(drugsTable, eq(dosesTable.drugId, drugsTable.id))
      .where(query.data.drugId ? eq(dosesTable.drugId, query.data.drugId) : undefined)
      .orderBy(dosesTable.takenAt);

    const entries = rows.map((r) => ({
      id: r.id,
      drugId: r.drugId,
      drugName: r.drugName,
      drugUnit: r.drugUnit,
      amountMg: r.amountMg,
      percentOfMaxDaily: r.maxDailyDoseMg > 0 ? (r.amountMg / r.maxDailyDoseMg) * 100 : 0,
      percentOfMaxSingle: r.maxSingleDoseMg > 0 ? (r.amountMg / r.maxSingleDoseMg) * 100 : 0,
      route: r.route ?? null,
      frequency: r.frequency ?? null,
      dateStart: r.dateStart ?? null,
      dateEnd: r.dateEnd ?? null,
      ongoing: r.ongoing,
      takenAt: r.takenAt.toISOString(),
      notes: r.notes ?? undefined,
    }));

    res.json(entries);
  } catch (err) {
    req.log.error({ err }, "Failed to list doses");
    res.status(500).json({ error: "Failed to list doses" });
  }
});

router.post("/doses", async (req, res) => {
  try {
    const body = {
      ...req.body,
      takenAt: req.body.dateStart
        ? new Date(req.body.dateStart)
        : req.body.takenAt
          ? new Date(req.body.takenAt)
          : new Date(),
    };
    const parsed = LogDoseBody.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const [drug] = await db.select().from(drugsTable).where(eq(drugsTable.id, parsed.data.drugId));
    if (!drug) {
      res.status(404).json({ error: "Drug not found" });
      return;
    }

    const ongoing = req.body.ongoing !== false && req.body.ongoing !== "false";
    const dateEnd = ongoing ? null : (req.body.dateEnd ?? null);
    const dateStart = req.body.dateStart ?? null;
    const route = req.body.route?.trim() || null;
    const frequency = req.body.frequency?.trim() || null;

    const [dose] = await db
      .insert(dosesTable)
      .values({
        drugId: parsed.data.drugId,
        amountMg: parsed.data.amountMg,
        route,
        frequency,
        dateStart,
        dateEnd,
        ongoing,
        takenAt: new Date(parsed.data.takenAt),
        notes: parsed.data.notes,
      })
      .returning();

    res.status(201).json({
      id: dose.id,
      drugId: dose.drugId,
      drugName: drug.name,
      drugUnit: drug.unit,
      amountMg: dose.amountMg,
      percentOfMaxDaily: drug.maxDailyDoseMg > 0 ? (dose.amountMg / drug.maxDailyDoseMg) * 100 : 0,
      percentOfMaxSingle: drug.maxSingleDoseMg > 0 ? (dose.amountMg / drug.maxSingleDoseMg) * 100 : 0,
      route: dose.route ?? null,
      frequency: dose.frequency ?? null,
      dateStart: dose.dateStart ?? null,
      dateEnd: dose.dateEnd ?? null,
      ongoing: dose.ongoing,
      takenAt: dose.takenAt.toISOString(),
      notes: dose.notes ?? undefined,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to log dose");
    res.status(500).json({ error: "Failed to log dose" });
  }
});

router.delete("/doses/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    await db.delete(dosesTable).where(eq(dosesTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete dose");
    res.status(500).json({ error: "Failed to delete dose" });
  }
});

export default router;
