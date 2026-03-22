import { Router, type IRouter } from "express";
import { db, profilesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { SaveProfileBody, UpdateProfileBody } from "@workspace/api-zod";

const router: IRouter = Router();

const formatProfile = (p: typeof profilesTable.$inferSelect) => ({
  id: p.id,
  name: p.name,
  timeframeStart: p.timeframeStart,
  timeframeEnd: p.timeframeEnd,
  medications: p.medications,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

router.get("/profiles", async (req, res) => {
  try {
    const profiles = await db
      .select()
      .from(profilesTable)
      .orderBy(profilesTable.updatedAt);
    res.json(profiles.map(formatProfile));
  } catch (err) {
    req.log.error({ err }, "Failed to list profiles");
    res.status(500).json({ error: "Failed to list profiles" });
  }
});

router.post("/profiles", async (req, res) => {
  try {
    const parsed = SaveProfileBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input" });
      return;
    }
    const [profile] = await db
      .insert(profilesTable)
      .values({
        name: parsed.data.name,
        timeframeStart: parsed.data.timeframeStart,
        timeframeEnd: parsed.data.timeframeEnd,
        medications: parsed.data.medications as any,
      })
      .returning();
    res.status(201).json(formatProfile(profile));
  } catch (err) {
    req.log.error({ err }, "Failed to save profile");
    res.status(500).json({ error: "Failed to save profile" });
  }
});

router.get("/profiles/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
    const [profile] = await db.select().from(profilesTable).where(eq(profilesTable.id, id));
    if (!profile) { res.status(404).json({ error: "Profile not found" }); return; }
    res.json(formatProfile(profile));
  } catch (err) {
    req.log.error({ err }, "Failed to get profile");
    res.status(500).json({ error: "Failed to get profile" });
  }
});

router.put("/profiles/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
    const parsed = UpdateProfileBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
    const [profile] = await db
      .update(profilesTable)
      .set({
        name: parsed.data.name,
        timeframeStart: parsed.data.timeframeStart,
        timeframeEnd: parsed.data.timeframeEnd,
        medications: parsed.data.medications as any,
        updatedAt: new Date(),
      })
      .where(eq(profilesTable.id, id))
      .returning();
    if (!profile) { res.status(404).json({ error: "Profile not found" }); return; }
    res.json(formatProfile(profile));
  } catch (err) {
    req.log.error({ err }, "Failed to update profile");
    res.status(500).json({ error: "Failed to update profile" });
  }
});

router.delete("/profiles/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
    await db.delete(profilesTable).where(eq(profilesTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete profile");
    res.status(500).json({ error: "Failed to delete profile" });
  }
});

export default router;
