import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyKesherTransaction } from "../src/services/kesherService.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("verifyKesherTransaction", () => {
  it("accepts only a matching, successful ILS debit from Kesher", async () => {
    vi.stubEnv("KESHER_API_USERNAME", "test-user");
    vi.stubEnv("KESHER_API_PASSWORD", "test-password");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      Code: 0,
      Data: {
        TransactionResponseData: {
          NumTransaction: "900123",
          Total: 18000,
          Currency: 1,
          TransactionType: "debit",
          CreditStatus: { Code: 0, Description: "OK", Status: true },
          KesherStatus: { Code: 4, Description: "עבר בהצלחה" },
        },
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await verifyKesherTransaction("900123");

    expect(result).toEqual({
      transactionId: "900123",
      amountAgorot: 18000,
      paymentConfirmed: true,
    });
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(String(init?.body))).toEqual({
      Json: {
        func: "GetTranData",
        password: "test-password",
        userName: "test-user",
        transactionNum: "900123",
      },
      format: "json",
    });
  });

  it("rejects a response for a different transaction", async () => {
    vi.stubEnv("KESHER_API_USERNAME", "test-user");
    vi.stubEnv("KESHER_API_PASSWORD", "test-password");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      Data: {
        TransactionResponseData: {
          NumTransaction: "other-transaction",
          Total: 18000,
          Currency: 1,
          TransactionType: "debit",
          CreditStatus: { Status: true },
        },
      },
    }), { status: 200 })));

    await expect(verifyKesherTransaction("900123")).rejects.toMatchObject({ statusCode: 422 });
  });

  it("does not treat conflicting provider statuses as a successful payment", async () => {
    vi.stubEnv("KESHER_API_USERNAME", "test-user");
    vi.stubEnv("KESHER_API_PASSWORD", "test-password");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      Data: {
        TransactionResponseData: {
          NumTransaction: "900123",
          Total: 18000,
          Currency: 1,
          TransactionType: "debit",
          CreditStatus: { Code: 5, Description: "Failed", Status: false },
          KesherStatus: { Code: 4, Description: "עבר בהצלחה" },
        },
      },
    }), { status: 200 })));

    const result = await verifyKesherTransaction("900123");

    expect(result.paymentConfirmed).toBe(false);
  });

  it("fails closed when credentials are not configured", async () => {
    vi.stubEnv("KESHER_API_USERNAME", "");
    vi.stubEnv("KESHER_API_PASSWORD", "");

    await expect(verifyKesherTransaction("900123")).rejects.toMatchObject({ statusCode: 503 });
  });
});
