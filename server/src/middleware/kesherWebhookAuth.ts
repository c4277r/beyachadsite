import { timingSafeEqual } from "node:crypto";
import { Request, Response, NextFunction } from "express";
import { ApiError } from "./errorHandler.js";

export const authenticateKesherWebhook = (req: Request, _res: Response, next: NextFunction) => {
  const configuredSecret = process.env.KESHER_WEBHOOK_SECRET;
  const suppliedSecret = req.get("x-kesher-webhook-secret");

  if (!configuredSecret || !suppliedSecret) {
    return next(new ApiError(401, "הבקשה אינה מורשית"));
  }

  const configuredBuffer = Buffer.from(configuredSecret);
  const suppliedBuffer = Buffer.from(suppliedSecret);
  const matches =
    configuredBuffer.length === suppliedBuffer.length &&
    timingSafeEqual(configuredBuffer, suppliedBuffer);

  if (!matches) {
    return next(new ApiError(401, "הבקשה אינה מורשית"));
  }

  next();
};
