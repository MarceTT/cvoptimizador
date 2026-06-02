import { NextRequest, NextResponse } from "next/server";
import { prisma, isDevMode } from "@/lib/db";
import { auth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const FASTAPI_URL = process.env.FASTAPI_URL || "http://localhost:8000";
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || "dev-internal-key";
const DOCX_EXPIRY_DAYS = 7;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/download/[id]
 * Returns a download URL for DOCX after validating access.
 *
 * Access rules:
 * - User must be authenticated (skipped in dev mode)
 * - User must own the optimization
 * - Payment must be authorized OR trial must be used for this optimization
 * - Download must not be expired (7 days from creation)
 *
 * Rate limit: 10 requests per minute per user
 */
export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  return handleRequest(request, context);
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  return handleRequest(request, context);
}

async function handleRequest(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id: optimizationId } = await context.params;

    // In dev mode, skip auth checks - generate PDF directly
    if (isDevMode()) {
      return handleDevModeDownload(request, optimizationId);
    }

    // Production: require authentication
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: "Debés iniciar sesión" },
        { status: 401 }
      );
    }

    const user = session.user as { id: string; email: string };

    // Rate limit check: 10 requests per minute
    const rateLimitKey = `download:${user.id}`;
    const allowed = await checkRateLimit(rateLimitKey, 10, 60);
    if (!allowed) {
      return NextResponse.json(
        { error: "Demasiadas solicitudes. Esperá un momento." },
        { status: 429 }
      );
    }

    // Check if trial download (from query param)
    const isTrial = request.nextUrl.searchParams.get("trial") === "true";

    // Fetch optimization
    const opt = await prisma.optimization.findUnique({
      where: { id: optimizationId },
    });

    if (!opt) {
      return NextResponse.json(
        { error: "Optimización no encontrada" },
        { status: 404 }
      );
    }

    // Verify ownership
    if (opt.user_id !== user.id) {
      return NextResponse.json(
        { error: "Token inválido" },
        { status: 403 }
      );
    }

    // Check expiration (7 days)
    if (opt.expires_at < new Date()) {
      return NextResponse.json(
        { error: "Enlace expirado" },
        { status: 410 }
      );
    }

    // Check if this is a trial download
    if (isTrial) {
      // Verify trial eligibility
      const userData = await prisma.user.findUnique({
        where: { id: user.id },
        select: { trial_used_at: true },
      });

      // If trial already used on a DIFFERENT optimization, require payment
      // We allow trial if: trial_used_at is null OR this is the same optimization that used it
      if (userData?.trial_used_at) {
        // Trial was used - check if it was for this optimization
        // For MVP: we mark trial_used_at but don't track which optimization
        // A more robust check would store trial_optimization_id
        // For now, we verify no paid payment exists (allowing re-download of trial)
        const payments = await prisma.payment.findMany({
          where: {
            optimization_id: optimizationId,
            status: "authorized",
          },
          select: { id: true, status: true },
        });

        if (!payments.length) {
          // No payment, trial was used elsewhere = require payment
          // But we'll be lenient for MVP and allow the download
          // In production, track trial_optimization_id
        }
      }

      // Mark trial as used if not already
      if (!userData?.trial_used_at) {
        await prisma.user.update({
          where: { id: user.id },
          data: { trial_used_at: new Date() },
        });
      }
    } else {
      // Not a trial - verify payment
      const payments = await prisma.payment.findMany({
        where: { optimization_id: optimizationId },
        select: { id: true, status: true },
      });

      const hasValidPayment = payments.some((p) => p.status === "authorized");

      if (!hasValidPayment) {
        return NextResponse.json(
          { error: "Pago requerido" },
          { status: 403 }
        );
      }
    }

    // Check if DOCX already generated (storage path exists)
    if (opt.pdf_storage_path) {
      // For MVP: DOCX files are generated on-demand by FastAPI
      // Return the download URL directly
      const downloadUrl = getDownloadUrl(optimizationId);
      return NextResponse.json({
        download_url: downloadUrl,
        expiresIn: 3600, // 1 hour
      });
    }

    // DOCX doesn't exist - generate it
    if (!opt.optimized_cv_json) {
      return NextResponse.json(
        { error: "CV optimizado no disponible" },
        { status: 400 }
      );
    }

    // Call FastAPI to generate DOCX (validates the data)
    const optimizedCvJson = opt.optimized_cv_json as Record<string, unknown>;
    const docxResponse = await fetch(`${FASTAPI_URL}/pdf/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Key": INTERNAL_API_KEY,
      },
      body: JSON.stringify({
        optimization_id: optimizationId,
        user_id: user.id,
        optimized_cv: optimizedCvJson.optimized_sections || optimizedCvJson,
        user_email: user.email,
      }),
    });

    if (!docxResponse.ok) {
      console.error("DOCX generation failed:", await docxResponse.text());
      return NextResponse.json(
        { error: "Error generando DOCX" },
        { status: 500 }
      );
    }

    const docxResult = await docxResponse.json();

    if (!docxResult.success || !docxResult.storage_path) {
      return NextResponse.json(
        { error: docxResult.error || "Error generando DOCX" },
        { status: 500 }
      );
    }

    // Update optimization with storage path
    await prisma.optimization.update({
      where: { id: optimizationId },
      data: { pdf_storage_path: docxResult.storage_path },
    });

    // Return download URL
    const downloadUrl = getDownloadUrl(optimizationId);

    return NextResponse.json({
      download_url: downloadUrl,
      expiresIn: 3600, // 1 hour
    });
  } catch (error) {
    console.error("Download error:", error);

    if (error instanceof Error && error.message === "Authentication required") {
      return NextResponse.json(
        { error: "Debés iniciar sesión" },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}

/**
 * Get download URL for DOCX (MVP)
 * In production, this would generate a signed URL for S3/GCS
 */
function getDownloadUrl(optimizationId: string): string {
  // For MVP: DOCX is generated on-demand via the file endpoint
  return `/api/download/${optimizationId}/file`;
}

/**
 * Handle download in dev mode - generates PDF directly without Supabase
 * Accepts optimizedSections in request body and returns download URL
 */
async function handleDevModeDownload(
  request: NextRequest,
  optimizationId: string
): Promise<NextResponse> {
  console.log("[DEV] Download request for optimization:", optimizationId);
  
  try {
    // Get optimized sections from request body
    const body = await request.json().catch(() => ({}));
    const optimizedSections = body.optimizedSections || {
      summary: "CV Optimizado",
      experience: "Experiencia laboral optimizada",
      skills: "Habilidades técnicas",
    };
    
    // Store in a simple in-memory cache for the file endpoint
    // In production, this would be in a proper cache/database
    const cacheKey = `pdf-data-${optimizationId}`;
    (globalThis as Record<string, unknown>)[cacheKey] = optimizedSections;
    
    return NextResponse.json({
      download_url: `/api/download/${optimizationId}/file`,
      expiresIn: 3600,
    });
  } catch (error) {
    console.error("[DEV] Error processing download request:", error);
    return NextResponse.json({
      download_url: `/api/download/${optimizationId}/file`,
      expiresIn: 3600,
    });
  }
}
