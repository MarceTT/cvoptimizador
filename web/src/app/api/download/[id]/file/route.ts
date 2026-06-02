import { NextRequest, NextResponse } from "next/server";
import { prisma, isDevMode } from "@/lib/db";

const FASTAPI_URL = process.env.FASTAPI_URL || "http://localhost:8000";
const DOCX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/download/[id]/file
 * Generates and returns DOCX file directly by proxying to FastAPI
 */
export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  const { id: optimizationId } = await context.params;
  
  console.log("[Download] Generating DOCX for:", optimizationId);

  try {
    // In dev mode without DB, use FastAPI directly with test data
    if (isDevMode()) {
      return handleDevModeDownload(optimizationId);
    }

    // Production: verify the optimization exists and has optimized data
    const opt = await prisma.optimization.findUnique({
      where: { id: optimizationId },
      select: {
        id: true,
        optimized_cv_json: true,
        cargo: true,
      },
    });

    if (!opt) {
      return NextResponse.json(
        { error: "Optimizacion no encontrada" },
        { status: 404 }
      );
    }

    if (!opt.optimized_cv_json) {
      return NextResponse.json(
        { error: "CV optimizado no disponible" },
        { status: 400 }
      );
    }

    // Proxy to FastAPI's download endpoint (now returns DOCX)
    const response = await fetch(
      `${FASTAPI_URL}/pdf/download/${encodeURIComponent(optimizationId)}`,
      {
        method: "GET",
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Download] DOCX generation failed:", errorText);
      return NextResponse.json(
        { error: "Error generando DOCX" },
        { status: 500 }
      );
    }

    // Get DOCX bytes from response
    const docxBuffer = await response.arrayBuffer();

    // Create filename from cargo
    const cargo = opt.cargo || "optimizado";
    const safeCargo = cargo.replace(/\s+/g, "_").slice(0, 30);
    const filename = `CV_${safeCargo}.docx`;

    return new NextResponse(docxBuffer, {
      headers: {
        "Content-Type": DOCX_MIME_TYPE,
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("[Download] DOCX generation error:", error);
    return NextResponse.json(
      { error: "Error generando DOCX" },
      { status: 500 }
    );
  }
}

/**
 * Dev mode: proxy to FastAPI with test optimization ID
 * FastAPI will fetch from dev database and return DOCX
 */
async function handleDevModeDownload(
  optimizationId: string
): Promise<NextResponse> {
  try {
    // Proxy to FastAPI's download endpoint (now returns DOCX)
    const response = await fetch(
      `${FASTAPI_URL}/pdf/download/${encodeURIComponent(optimizationId)}`,
      {
        method: "GET",
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[DEV] DOCX generation failed:", errorText);
      return NextResponse.json(
        { error: "Error generando DOCX" },
        { status: 500 }
      );
    }

    // Get DOCX bytes from response
    const docxBuffer = await response.arrayBuffer();

    return new NextResponse(docxBuffer, {
      headers: {
        "Content-Type": DOCX_MIME_TYPE,
        "Content-Disposition": `attachment; filename="cv-optimizado-${optimizationId.slice(0, 8)}.docx"`,
      },
    });
  } catch (error) {
    console.error("[DEV] DOCX generation error:", error);
    return NextResponse.json(
      { error: "Error generando DOCX" },
      { status: 500 }
    );
  }
}
