/**
 * Database utilities using Prisma
 * 
 * Next.js API routes use Prisma for CRUD operations.
 * FastAPI handles heavy processing (LLM, PDF generation).
 */

import { prisma } from "./prisma";
import type { User, Optimization, Payment, Prisma } from "@prisma/client";

// Re-export prisma for direct access
export { prisma };

/**
 * Check if we're in development mode
 */
export function isDevMode(): boolean {
  return process.env.NODE_ENV === "development";
}

// =============================================================================
// USERS
// =============================================================================

/**
 * Get or create a user by email
 */
export async function getOrCreateUser(email: string): Promise<User> {
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser && !existingUser.deleted_at) {
    return existingUser;
  }

  return prisma.user.create({
    data: {
      email,
      trial_used_at: null,
      deleted_at: null,
    },
  });
}

/**
 * Get user by ID
 */
export async function getUserById(id: string): Promise<User | null> {
  return prisma.user.findUnique({
    where: { id },
  });
}

/**
 * Check if user has used their free trial
 */
export async function hasUsedTrial(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { trial_used_at: true },
  });

  // If user not found or trial_used_at is null, return false
  return user !== null && user.trial_used_at !== null;
}

/**
 * Mark user's trial as used
 */
export async function markTrialUsed(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { trial_used_at: new Date() },
  });
}

// =============================================================================
// OPTIMIZATIONS
// =============================================================================

/**
 * Save optimization result to database
 */
export async function saveOptimization(data: {
  id: string;
  userId?: string;
  originalCvText: string;
  jobDescription: string;
  cargo?: string;
  empresa?: string;
  optimizedCvJson: Prisma.InputJsonValue;
  scoreBefore: number;
  scoreAfter: number;
  keywordsAdded: string[];
  keywordsExisting: string[];
  keywordsMissing: string[];
  suggestions: string[];
}): Promise<Optimization> {
  return prisma.optimization.create({
    data: {
      id: data.id,
      user_id: data.userId,
      original_cv_text: data.originalCvText,
      job_description: data.jobDescription,
      cargo: data.cargo,
      empresa: data.empresa,
      optimized_cv_json: data.optimizedCvJson,
      score_before: data.scoreBefore,
      score_after: data.scoreAfter,
      keywords_added: data.keywordsAdded,
      keywords_existing: data.keywordsExisting,
      keywords_missing: data.keywordsMissing,
      suggestions: data.suggestions,
      status: "completed",
    },
  });
}

/**
 * Get optimization by ID
 */
export async function getOptimization(id: string): Promise<(Optimization & { payments: Payment[] }) | null> {
  return prisma.optimization.findUnique({
    where: { id },
    include: {
      payments: true,
    },
  });
}

/**
 * Update optimization PDF path
 */
export async function updateOptimizationPdfPath(id: string, pdfPath: string): Promise<Optimization> {
  return prisma.optimization.update({
    where: { id },
    data: { pdf_storage_path: pdfPath },
  });
}

// =============================================================================
// PAYMENTS
// =============================================================================

/**
 * Check if optimization has valid payment
 */
export async function hasValidPayment(optimizationId: string): Promise<boolean> {
  const payment = await prisma.payment.findFirst({
    where: {
      optimization_id: optimizationId,
      status: "authorized",
    },
  });

  return payment !== null;
}

/**
 * Create a payment record
 */
export async function createPayment(data: {
  optimizationId: string;
  userId?: string;
  amount?: number;
  idempotencyKey: string;
}): Promise<Payment> {
  return prisma.payment.create({
    data: {
      optimization_id: data.optimizationId,
      user_id: data.userId,
      amount: data.amount ?? 2990,
      idempotency_key: data.idempotencyKey,
      status: "pending",
    },
  });
}

/**
 * Update payment status
 */
export async function updatePaymentStatus(
  id: string,
  status: string,
  webpayData?: { token?: string; order?: string }
): Promise<Payment> {
  return prisma.payment.update({
    where: { id },
    data: {
      status,
      webpay_token: webpayData?.token,
      webpay_order: webpayData?.order,
      confirmed_at: status === "authorized" ? new Date() : undefined,
    },
  });
}

/**
 * Get payment by idempotency key
 */
export async function getPaymentByIdempotencyKey(key: string): Promise<Payment | null> {
  return prisma.payment.findUnique({
    where: { idempotency_key: key },
  });
}
