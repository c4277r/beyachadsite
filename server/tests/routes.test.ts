import { describe, it, expect, vi, beforeAll } from "vitest";
import request from "supertest";

// Mock the Prisma client so these tests never require a real MongoDB
// connection. Only the methods actually exercised below are provided.
vi.mock("../src/lib/prisma.js", () => ({
  prisma: {
    donation: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: "donation-1",
        amount: data.amount,
        status: "PENDING",
        createdAt: new Date(),
      })),
      findMany: vi.fn(async () => []),
      count: vi.fn(async () => 0),
      findUnique: vi.fn(async () => null),
      update: vi.fn(),
      updateMany: vi.fn(async () => ({ count: 0 })),
    },
    $runCommandRaw: vi.fn(async (command: Record<string, unknown>) =>
      command.ping ? { ok: 1 } : { cursor: { firstBatch: [] } }
    ),
    contactMessage: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: "message-1",
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      findMany: vi.fn(async () => []),
      count: vi.fn(async () => 0),
      findUnique: vi.fn(async () => null),
      update: vi.fn(),
      delete: vi.fn(),
    },
    user: {
      findUnique: vi.fn(async () => null),
    },
  },
}));

vi.mock("../src/services/emailService.js", () => ({
  sendContactNotification: vi.fn(async () => {}),
}));

vi.mock("../src/services/kesherService.js", () => ({
  verifyKesherTransaction: vi.fn(),
}));

beforeAll(() => {
  process.env.JWT_SECRET = "test-only-secret-do-not-use-in-production";
  process.env.CLIENT_URL = "http://localhost:5173";
  process.env.ALLOWED_ORIGINS = "";
  process.env.KESHER_WEBHOOK_SECRET = "test-only-kesher-webhook-secret";
});

describe("Public donation submissions", () => {
  it("does not accept public donation submissions", async () => {
    const { default: app } = await import("../src/app.js");
    const { prisma } = await import("../src/lib/prisma.js");

    const res = await request(app)
      .post("/api/donations")
      .send({
        amount: 180,
        paymentType: "CREDIT_CARD",
        donorName: "Test Donor",
        donorEmail: "donor@example.com",
      });

      describe("Kesher payment webhook", () => {
        it("records a donation only after Kesher API confirms the transaction", async () => {
          const { default: app } = await import("../src/app.js");
          const { prisma } = await import("../src/lib/prisma.js");
          const { verifyKesherTransaction } = await import("../src/services/kesherService.js");
          (verifyKesherTransaction as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
            transactionId: "900123",
            amountAgorot: 18000,
            paymentConfirmed: true,
          });

          const res = await request(app)
            .post("/api/webhooks/kesher")
            .set("X-Kesher-Webhook-Secret", process.env.KESHER_WEBHOOK_SECRET!)
            .send({
              NumTransaction: "900123",
              Sum: 180,
              Currency: 1,
              TransactionType: "debit",
            });

          expect(res.status).toBe(200);
          expect(res.body.data.processed).toBe(true);
          expect(prisma.donation.create).toHaveBeenCalledWith({
            data: {
              amount: 18000,
              paymentType: "KESHER_HOSTED",
              status: "COMPLETED",
              transactionId: "900123",
            },
          });
        });

        it("does not create a completed record when Kesher does not confirm payment", async () => {
          const { default: app } = await import("../src/app.js");
          const { prisma } = await import("../src/lib/prisma.js");
          const { verifyKesherTransaction } = await import("../src/services/kesherService.js");
          (verifyKesherTransaction as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
            transactionId: "900124",
            amountAgorot: 18000,
            paymentConfirmed: false,
          });

          const res = await request(app)
            .post("/api/webhooks/kesher")
            .set("X-Kesher-Webhook-Secret", process.env.KESHER_WEBHOOK_SECRET!)
            .send({
              NumTransaction: "900124",
              Sum: 180,
              Currency: 1,
              TransactionType: "debit",
            });

          expect(res.status).toBe(200);
          expect(res.body.data.processed).toBe(false);
          expect(prisma.donation.create).not.toHaveBeenCalled();
        });

        it("rejects a webhook amount that differs from Kesher's verified transaction", async () => {
          const { default: app } = await import("../src/app.js");
          const { prisma } = await import("../src/lib/prisma.js");
          const { verifyKesherTransaction } = await import("../src/services/kesherService.js");
          (verifyKesherTransaction as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
            transactionId: "900125",
            amountAgorot: 18000,
            paymentConfirmed: true,
          });

          const res = await request(app)
            .post("/api/webhooks/kesher")
            .set("X-Kesher-Webhook-Secret", process.env.KESHER_WEBHOOK_SECRET!)
            .send({
              NumTransaction: "900125",
              Sum: 181,
              Currency: 1,
              TransactionType: "debit",
            });

          expect(res.status).toBe(422);
          expect(prisma.donation.create).not.toHaveBeenCalled();
        });

        it("rejects a webhook without the shared secret", async () => {
          const { default: app } = await import("../src/app.js");

          const res = await request(app)
            .post("/api/webhooks/kesher")
            .send({
              NumTransaction: "900126",
              Sum: 180,
              Currency: 1,
              TransactionType: "debit",
            });

          expect(res.status).toBe(401);
        });
      });

    expect(res.status).toBe(401);
    expect(prisma.donation.create).not.toHaveBeenCalled();
  });
});

describe("Public contact submissions", () => {
  it("rejects a message that is too short", async () => {
    const { default: app } = await import("../src/app.js");

    const res = await request(app).post("/api/contact").send({
      firstName: "דוד",
      lastName: "כהן",
      email: "david@example.com",
      phone: "0501234567",
      message: "קצר",
    });

    expect(res.status).toBe(400);
  });

  it("accepts a valid contact submission", async () => {
    const { default: app } = await import("../src/app.js");
    const { sendContactNotification } = await import("../src/services/emailService.js");

    const res = await request(app).post("/api/contact").send({
      firstName: "דוד",
      lastName: "כהן",
      email: "david@example.com",
      phone: "0501234567",
      message: "אני רוצה לשמוע פרטים נוספים על העמותה, תודה רבה מראש.",
    });

    expect(res.status).toBe(201);
    expect(sendContactNotification).toHaveBeenCalledWith(
      expect.objectContaining({ email: "david@example.com", status: "UNREAD" })
    );
  });
});

describe("CORS configuration", () => {
  it("falls back to CLIENT_URL when ALLOWED_ORIGINS is blank", async () => {
    const { default: app } = await import("../src/app.js");
    const res = await request(app).get("/health").set("Origin", "http://localhost:5173");

    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
  });
});

describe("Database health check", () => {
  it("returns ready only after MongoDB responds to ping", async () => {
    const { default: app } = await import("../src/app.js");
    const { prisma } = await import("../src/lib/prisma.js");
    (prisma.$runCommandRaw as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: 1 });

    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(prisma.$runCommandRaw).toHaveBeenLastCalledWith({ ping: 1 });
  });

  it("returns 503 when MongoDB cannot be reached", async () => {
    const { default: app } = await import("../src/app.js");
    const { prisma } = await import("../src/lib/prisma.js");
    (prisma.$runCommandRaw as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error("database connection failed")
    );

    const res = await request(app).get("/health");

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ ok: false, message: "Database unavailable" });
  });
});

describe("Unauthorized admin access", () => {
  it("blocks listing donations without a token", async () => {
    const { default: app } = await import("../src/app.js");
    const res = await request(app).get("/api/donations");
    expect(res.status).toBe(401);
  });

  it("blocks looking up a single donation without a token (would otherwise leak donor info)", async () => {
    const { default: app } = await import("../src/app.js");
    const res = await request(app).get("/api/donations/some-id");
    expect(res.status).toBe(401);
  });

  it("blocks an attempted public status change on a donation", async () => {
    const { default: app } = await import("../src/app.js");
    const { prisma } = await import("../src/lib/prisma.js");

    const res = await request(app)
      .patch("/api/donations/some-id")
      .send({ status: "COMPLETED" });

    expect(res.status).toBe(401);
    expect(prisma.donation.update).not.toHaveBeenCalled();
  });

  it("does not allow editors to update donation payment status", async () => {
    const { default: app } = await import("../src/app.js");
    const { signAuthToken } = await import("../src/middleware/auth.js");
    const { prisma } = await import("../src/lib/prisma.js");
    const token = signAuthToken({ sub: "editor-1", role: "EDITOR" });

    const res = await request(app)
      .patch("/api/donations/donation-1")
      .set("Authorization", "Bearer " + token)
      .send({ status: "COMPLETED" });

    expect(res.status).toBe(403);
    expect(prisma.donation.update).not.toHaveBeenCalled();
  });

  it("blocks listing contact messages without a token", async () => {
    const { default: app } = await import("../src/app.js");
    const res = await request(app).get("/api/contact");
    expect(res.status).toBe(401);
  });

  it("blocks deleting a contact message without a token", async () => {
    const { default: app } = await import("../src/app.js");
    const res = await request(app).delete("/api/contact/some-id");
    expect(res.status).toBe(401);
  });

  it("blocks admin routes with a garbage token", async () => {
    const { default: app } = await import("../src/app.js");
    const res = await request(app)
      .get("/api/donations")
      .set("Authorization", "Bearer invalid");
    expect(res.status).toBe(401);
  });
});

describe("Admin pagination and donation statistics", () => {
  it("limits donation results to 20 and returns page metadata", async () => {
    const { default: app } = await import("../src/app.js");
    const { signAuthToken } = await import("../src/middleware/auth.js");
    const { prisma } = await import("../src/lib/prisma.js");
    const token = signAuthToken({ sub: "admin-1", role: "ADMIN" });

    const res = await request(app)
      .get("/api/donations?page=2")
      .set("Authorization", "Bearer " + token)

    expect(res.status).toBe(200);
    expect(prisma.donation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 20 })
    );
    expect(res.body.pagination).toEqual({ page: 2, pageSize: 20, total: 0, totalPages: 0 });
  });

  it("limits contact messages to 20 and returns page metadata", async () => {
    const { default: app } = await import("../src/app.js");
    const { signAuthToken } = await import("../src/middleware/auth.js");
    const { prisma } = await import("../src/lib/prisma.js");
    const token = signAuthToken({ sub: "admin-1", role: "ADMIN" });

    const res = await request(app)
      .get("/api/contact?page=3")
      .set("Authorization", "Bearer " + token)

    expect(res.status).toBe(200);
    expect(prisma.contactMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 40, take: 20 })
    );
    expect(res.body.pagination).toEqual({ page: 3, pageSize: 20, total: 0, totalPages: 0 });
  });

  it("uses database aggregation for donation statistics", async () => {
    const { default: app } = await import("../src/app.js");
    const { signAuthToken } = await import("../src/middleware/auth.js");
    const { prisma } = await import("../src/lib/prisma.js");
    const token = signAuthToken({ sub: "admin-1", role: "ADMIN" });
    (prisma.$runCommandRaw as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      cursor: {
        firstBatch: [
          {
            totals: [{
              totalDonations: 3,
              completedDonations: 2,
              pendingDonations: 1,
              totalAmount: 36000,
              averageDonation: 18000,
            }],
            paymentTypes: [{ _id: "CREDIT_CARD", totalAmount: 36000 }],
          },
        ],
      },
    });

    const res = await request(app)
      .get("/api/donations/stats/overview")
      .set("Authorization", "Bearer " + token)

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      totalDonations: 3,
      completedDonations: 2,
      pendingDonations: 1,
      totalAmount: 360,
      averageDonation: 180,
      paymentTypeBreakdown: { CREDIT_CARD: 360 },
    });
    expect(prisma.$runCommandRaw).toHaveBeenCalledWith(
      expect.objectContaining({ aggregate: "donations" })
    );
  });
});

describe("Donation completion status", () => {
  it("rejects manual completion without verified provider confirmation", async () => {
    const { default: app } = await import("../src/app.js");
    const { signAuthToken } = await import("../src/middleware/auth.js");
    const { prisma } = await import("../src/lib/prisma.js");
    const token = signAuthToken({ sub: "admin-1", role: "ADMIN" });

    const res = await request(app)
      .patch("/api/donations/donation-1")
      .set("Authorization", "Bearer " + token)
      .send({ status: "COMPLETED" });

    expect(res.status).toBe(400);
    expect(prisma.donation.update).not.toHaveBeenCalled();
  });

  it("does not downgrade an already completed donation", async () => {
    const { default: app } = await import("../src/app.js");
    const { signAuthToken } = await import("../src/middleware/auth.js");
    const { prisma } = await import("../src/lib/prisma.js");
    const token = signAuthToken({ sub: "admin-1", role: "ADMIN" });
    (prisma.donation.findUnique as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      id: "donation-1",
      status: "COMPLETED",
    });

    const res = await request(app)
      .patch("/api/donations/donation-1")
      .set("Authorization", "Bearer " + token)
      .send({ status: "FAILED" });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("COMPLETED");
    expect(prisma.donation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "donation-1", status: { not: "COMPLETED" } } })
    );
  });
});
