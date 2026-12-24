import { Router } from "express";
import {
  getAllDonations,
  getDonation,
  updateDonation,
  getDonationStats,
} from "../controllers/donationController.js";
import { validateRequest } from "../middleware/errorHandler.js";
import { updateDonationSchema } from "../utils/validation.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

// =====================================================
// Admin Routes (require a valid staff login)
// =====================================================
// Donation records contain donor details, so every route requires
// authentication and an authorized staff role.
router.use(authenticate, requireRole("ADMIN", "EDITOR"));

// GET /api/donations - Get all donations
router.get("/", getAllDonations);

// GET /api/donations/stats/overview - Get donation statistics
// (must be registered before "/:id" so "stats" isn't treated as an id)
router.get("/stats/overview", getDonationStats);

// GET /api/donations/:id - Get single donation
router.get("/:id", getDonation);

// Admins may mark a record pending or failed, but cannot confirm payment.
// COMPLETED may only be set after provider verification.
router.patch("/:id", requireRole("ADMIN"), validateRequest(updateDonationSchema), updateDonation);

export default router;
