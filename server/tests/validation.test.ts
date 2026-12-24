import { describe, it, expect } from "vitest";
import {
  updateDonationSchema,
  createContactMessageSchema,
} from "../src/utils/validation.js";

describe("updateDonationSchema", () => {
  it("accepts admin updates that do not mark a donation paid", () => {
    expect(updateDonationSchema.safeParse({ status: "PENDING" }).success).toBe(true);
    expect(updateDonationSchema.safeParse({ status: "FAILED" }).success).toBe(true);
  });

  it("does not allow admin updates to mark a donation completed", () => {
    expect(updateDonationSchema.safeParse({ status: "COMPLETED" }).success).toBe(false);
  });

  it("rejects invalid status values and unknown fields", () => {
    expect(updateDonationSchema.safeParse({ status: "REFUNDED" }).success).toBe(false);
    expect(updateDonationSchema.safeParse({ status: "FAILED", amount: 10 }).success).toBe(false);
  });

  it("rejects malformed receipt URLs", () => {
    expect(updateDonationSchema.safeParse({ status: "FAILED", receiptUrl: "not-a-url" }).success).toBe(false);
  });
});

describe("createContactMessageSchema", () => {
  const validMessage = {
    firstName: "דוד",
    lastName: "כהן",
    email: "david@example.com",
    phone: "0501234567",
    message: "אני רוצה לשמוע פרטים נוספים על העמותה, תודה רבה.",
  };

  it("accepts a valid submission", () => {
    const result = createContactMessageSchema.safeParse(validMessage);
    expect(result.success).toBe(true);
  });

  it("rejects a message that is too short", () => {
    const result = createContactMessageSchema.safeParse({ ...validMessage, message: "היי" });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid email address", () => {
    const result = createContactMessageSchema.safeParse({ ...validMessage, email: "not-an-email" });
    expect(result.success).toBe(false);
  });

  it("rejects a non-Israeli-formatted phone number", () => {
    const result = createContactMessageSchema.safeParse({ ...validMessage, phone: "12345" });
    expect(result.success).toBe(false);
  });
});
