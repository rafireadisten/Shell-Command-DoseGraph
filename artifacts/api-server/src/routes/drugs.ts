import { Router, type IRouter } from "express";
import { db, drugsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateDrugBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/drugs", async (req, res) => {
  try {
    const drugs = await db.select().from(drugsTable).orderBy(drugsTable.name);
    res.json(drugs);
  } catch (err) {
    req.log.error({ err }, "Failed to list drugs");
    res.status(500).json({ error: "Failed to list drugs" });
  }
});

router.post("/drugs", async (req, res) => {
  try {
    const parsed = CreateDrugBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [drug] = await db.insert(drugsTable).values(parsed.data).returning();
    res.status(201).json(drug);
  } catch (err) {
    req.log.error({ err }, "Failed to create drug");
    res.status(500).json({ error: "Failed to create drug" });
  }
});

router.get("/drugs/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const [drug] = await db.select().from(drugsTable).where(eq(drugsTable.id, id));
    if (!drug) {
      res.status(404).json({ error: "Drug not found" });
      return;
    }
    res.json(drug);
  } catch (err) {
    req.log.error({ err }, "Failed to get drug");
    res.status(500).json({ error: "Failed to get drug" });
  }
});

export default router;
