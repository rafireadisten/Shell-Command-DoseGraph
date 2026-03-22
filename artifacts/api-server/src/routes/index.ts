import { Router, type IRouter } from "express";
import healthRouter from "./health";
import drugsRouter from "./drugs";
import dosesRouter from "./doses";
import profilesRouter from "./profiles";

const router: IRouter = Router();

router.use(healthRouter);
router.use(drugsRouter);
router.use(dosesRouter);
router.use(profilesRouter);

export default router;
