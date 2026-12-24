import { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { ApiError, asyncHandler } from "../middleware/errorHandler.js";
import { KesherWebhookInput } from "../utils/validation.js";
import { verifyKesherTransaction } from "../services/kesherService.js";

export const handleKesherWebhook = asyncHandler(async (req: Request, res: Response) => {
  const event: KesherWebhookInput = req.body;
  const transaction = await verifyKesherTransaction(event.NumTransaction);
  const webhookAmountAgorot = Math.round(event.Sum * 100);

  if (transaction.amountAgorot !== webhookAmountAgorot) {
    throw new ApiError(422, "הסכום בהודעת Kesher אינו תואם לסכום המאומת");
  }

  if (!transaction.paymentConfirmed) {
    res.status(200).json({
      success: true,
      data: { processed: false, reason: "payment-not-confirmed" },
    });
    return;
  }

  const existingDonation = await prisma.donation.findUnique({
    where: { transactionId: transaction.transactionId },
  });

  if (existingDonation) {
    if (existingDonation.amount !== transaction.amountAgorot) {
      throw new ApiError(409, "סכום העסקה אינו תואם לרשומת התרומה הקיימת");
    }

    if (existingDonation.status !== "COMPLETED") {
      await prisma.donation.update({
        where: { id: existingDonation.id },
        data: { status: "COMPLETED" },
      });
    }
  } else {
    try {
      await prisma.donation.create({
        data: {
          amount: transaction.amountAgorot,
          paymentType: "KESHER_HOSTED",
          status: "COMPLETED",
          transactionId: transaction.transactionId,
        },
      });
    } catch (error) {
      if (!isUniqueTransactionConflict(error)) throw error;

      const concurrentDonation = await prisma.donation.findUnique({
        where: { transactionId: transaction.transactionId },
      });
      if (!concurrentDonation || concurrentDonation.amount !== transaction.amountAgorot) {
        throw new ApiError(409, "לא ניתן להתאים את העסקה לרשומת תרומה");
      }
      if (concurrentDonation.status !== "COMPLETED") {
        await prisma.donation.update({
          where: { id: concurrentDonation.id },
          data: { status: "COMPLETED" },
        });
      }
    }
  }

  res.status(200).json({ success: true, data: { processed: true } });
});

function isUniqueTransactionConflict(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}
