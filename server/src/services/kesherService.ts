import { ApiError } from "../middleware/errorHandler.js";

const KESHER_API_URL = "https://kesherhk.info/ConnectToKesher/ConnectToKesher";
const SUCCESS_KESHER_STATUS_CODES = new Set([4, 11]);

interface ProviderRecord {
  [key: string]: unknown;
}

export interface VerifiedKesherTransaction {
  transactionId: string;
  amountAgorot: number;
  paymentConfirmed: boolean;
}

function isRecord(value: unknown): value is ProviderRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getProviderTransaction(payload: unknown): ProviderRecord {
  if (!isRecord(payload) || !isRecord(payload.Data)) {
    throw new ApiError(502, "תשובת Kesher אינה במבנה הצפוי");
  }

  const transaction = payload.Data.TransactionResponseData;
  if (!isRecord(transaction)) {
    throw new ApiError(502, "תשובת Kesher לא כוללת נתוני עסקה");
  }

  return transaction;
}

function hasConfirmedPayment(transaction: ProviderRecord): boolean {
  const creditStatus = isRecord(transaction.CreditStatus) ? transaction.CreditStatus : null;
  const kesherStatus = isRecord(transaction.KesherStatus) ? transaction.KesherStatus : null;
  const kesherCode = kesherStatus?.Code;
  const creditConfirmed = creditStatus?.Status === true;
  const kesherConfirmed =
    typeof kesherCode === "number" && SUCCESS_KESHER_STATUS_CODES.has(kesherCode);
  const textConfirmed = transaction.Status === "עבר בהצלחה";
  const hasConflictingCreditStatus = creditStatus?.Status === false;
  const hasConflictingKesherStatus =
    typeof kesherCode === "number" && !SUCCESS_KESHER_STATUS_CODES.has(kesherCode);
  const hasConflictingTextStatus =
    typeof transaction.Status === "string" && !textConfirmed;

  return (
    !hasConflictingCreditStatus &&
    !hasConflictingKesherStatus &&
    !hasConflictingTextStatus &&
    (creditConfirmed || kesherConfirmed || textConfirmed)
  );
}

export async function verifyKesherTransaction(
  transactionId: string
): Promise<VerifiedKesherTransaction> {
  const userName = process.env.KESHER_API_USERNAME;
  const password = process.env.KESHER_API_PASSWORD;
  if (!userName || !password) {
    throw new ApiError(503, "אימות תשלומי Kesher עדיין לא הוגדר בשרת");
  }

  let response: Response;
  try {
    response = await fetch(KESHER_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        Json: {
          func: "GetTranData",
          password,
          userName,
          transactionNum: transactionId,
        },
        format: "json",
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError(502, "לא ניתן לאמת את העסקה מול Kesher");
  }

  if (!response.ok) {
    throw new ApiError(502, "Kesher לא הצליחה לאמת את העסקה");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError(502, "Kesher החזירה תשובה לא תקינה");
  }

  const transaction = getProviderTransaction(payload);
  const verifiedId = transaction.NumTransaction;
  const amountAgorot = transaction.Total;
  const currency = transaction.Currency;
  const transactionType =
    typeof transaction.TransactionType === "string"
      ? transaction.TransactionType.toLowerCase()
      : null;

  if (
    String(verifiedId ?? "") !== transactionId ||
    typeof amountAgorot !== "number" ||
    !Number.isSafeInteger(amountAgorot) ||
    amountAgorot <= 0 ||
    currency !== 1 ||
    transactionType !== "debit"
  ) {
    throw new ApiError(422, "פרטי העסקה שהוחזרו מ־Kesher אינם תואמים לעסקת תרומה תקינה");
  }

  return {
    transactionId,
    amountAgorot,
    paymentConfirmed: hasConfirmedPayment(transaction),
  };
}
