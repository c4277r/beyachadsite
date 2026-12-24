import { z } from "zod";

// =====================================================
// Contact Form Validation
// =====================================================
export const createContactMessageSchema = z.object({
  firstName: z.string().min(1, "שם פרטי חובה").min(2, "שם קצר מדי"),
  lastName: z.string().min(1, "שם משפחה חובה").min(2, "שם קצר מדי"),
  email: z.string().email("כתובת אימייל לא תקינה"),
  phone: z.string().regex(/^05\d{8}$/, "מספר טלפון לא תקין (דוגמה: 0501234567)"),
  message: z.string().min(10, "הודעה חייבת להכיל לפחות 10 תווים").max(2000, "הודעה ארוכה מדי"),
});

export type CreateContactMessageInput = z.infer<typeof createContactMessageSchema>;

export const updateDonationSchema = z.object({
  status: z.enum(["PENDING", "FAILED"]),
  transactionId: z.string().max(200).optional(),
  receiptUrl: z.string().url().max(2048).optional(),
}).strict();

export type UpdateDonationInput = z.infer<typeof updateDonationSchema>;

export const kesherWebhookSchema = z.object({
  NumTransaction: z.string().min(1).max(100),
  Sum: z.number().finite().positive(),
  Currency: z.literal(1),
  TransactionType: z.literal("debit"),
});

export type KesherWebhookInput = z.infer<typeof kesherWebhookSchema>;

// =====================================================
// User (Admin) Validation
// =====================================================
export const createUserSchema = z.object({
  email: z.string().email("כתובת אימייל לא תקינה"),
  password: z.string().min(8, "סיסמה חייבת להכיל לפחות 8 תווים"),
  name: z.string().min(2, "שם חובה"),
  role: z.enum(["ADMIN", "EDITOR"]).default("EDITOR"),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

// =====================================================
// Authentication Validation
// =====================================================
export const loginSchema = z.object({
  email: z.string().email("כתובת אימייל לא תקינה"),
  password: z.string().min(1, "סיסמה חובה"),
});

export type LoginInput = z.infer<typeof loginSchema>;
