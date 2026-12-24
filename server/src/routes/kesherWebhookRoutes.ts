import { Router } from "express";
import { handleKesherWebhook } from "../controllers/kesherWebhookController.js";
import { validateRequest } from "../middleware/errorHandler.js";
import { kesherWebhookSchema } from "../utils/validation.js";
import { kesherWebhookLimiter } from "../middleware/rateLimit.js";

const router = Router();

router.post(
  "/",
  kesherWebhookLimiter,
  validateRequest(kesherWebhookSchema),
  handleKesherWebhook
);

export default router;
