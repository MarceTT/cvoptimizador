/**
 * Cleanup utilities for expired PDFs and rate limit records.
 *
 * These functions should be called periodically (e.g., via cron job or edge function).
 * For MVP, they can be triggered manually or via an admin endpoint.
 */

import { prisma } from "./db";
import { cleanupRateLimits } from "./rate-limit";

const PDF_RETENTION_DAYS = 7;

interface CleanupResult {
  expiredOptimizations: number;
  deletedPdfs: number;
  cleanedRateLimits: number;
  errors: string[];
}

/**
 * Clean up expired PDFs from storage.
 *
 * Finds optimizations with:
 * - pdf_storage_path is set
 * - expires_at is in the past
 *
 * Then clears the storage path reference.
 * NOTE: For MVP, PDFs are stored locally by FastAPI. In production with S3/GCS,
 * add the actual file deletion logic here.
 */
export async function cleanupExpiredPdfs(): Promise<{
  deleted: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let deleted = 0;

  try {
    // Find expired optimizations with PDFs
    const expiredOpts = await prisma.optimization.findMany({
      where: {
        pdf_storage_path: { not: null },
        expires_at: { lt: new Date() },
      },
      select: { id: true, pdf_storage_path: true },
    });

    if (expiredOpts.length === 0) {
      return { deleted: 0, errors };
    }

    // Clear storage path for each expired optimization
    for (const opt of expiredOpts) {
      if (!opt.pdf_storage_path) continue;

      try {
        // TODO: In production, delete the actual file from S3/GCS here
        // For MVP with local storage, FastAPI handles cleanup

        // Clear the storage path reference
        await prisma.optimization.update({
          where: { id: opt.id },
          data: { pdf_storage_path: null },
        });

        deleted++;
      } catch (error) {
        errors.push(`Error processing ${opt.id}: ${error}`);
      }
    }

    return { deleted, errors };
  } catch (error) {
    errors.push(`Unexpected error: ${error}`);
    return { deleted: 0, errors };
  }
}

/**
 * Run all cleanup tasks.
 *
 * This is the main entry point for the cleanup job.
 */
export async function runCleanup(): Promise<CleanupResult> {
  const result: CleanupResult = {
    expiredOptimizations: 0,
    deletedPdfs: 0,
    cleanedRateLimits: 0,
    errors: [],
  };

  // 1. Clean up expired PDFs
  const pdfCleanup = await cleanupExpiredPdfs();
  result.deletedPdfs = pdfCleanup.deleted;
  result.errors.push(...pdfCleanup.errors);

  // 2. Clean up rate limit records
  try {
    result.cleanedRateLimits = await cleanupRateLimits();
  } catch (error) {
    result.errors.push(`Rate limit cleanup error: ${error}`);
  }

  // 3. Count expired optimizations (for reporting)
  try {
    const count = await prisma.optimization.count({
      where: {
        expires_at: { lt: new Date() },
      },
    });

    result.expiredOptimizations = count;
  } catch (error) {
    result.errors.push(`Count error: ${error}`);
  }

  return result;
}

/**
 * Mark pending transactions as failed if they're older than 10 minutes.
 *
 * This handles cases where users abandon the WebPay flow.
 */
export async function expirePendingTransactions(): Promise<number> {
  const cutoff = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes ago

  try {
    const result = await prisma.payment.updateMany({
      where: {
        status: "pending",
        created_at: { lt: cutoff },
      },
      data: { status: "failed" },
    });

    return result.count;
  } catch (error) {
    console.error("Error expiring pending transactions:", error);
    return 0;
  }
}
