import { Router, type IRouter } from "express";
import healthRouter from "./health";
import drugsRouter from "./drugs";
import dosesRouter from "./doses";

const router: IRouter = Router();

router.use(healthRouter);
router.use(drugsRouter);
router.use(dosesRouter);

export default router;
