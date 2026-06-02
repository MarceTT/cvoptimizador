import { http, HttpResponse } from "msw";
import type { AnalysisResult } from "@cvoptimizador/types";

// Helper to create SSE stream
function createSSEStream(events: Array<{ type: string; data: unknown }>) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const event of events) {
        const line = `data: ${JSON.stringify(event)}\n\n`;
        controller.enqueue(encoder.encode(line));
      }
      controller.close();
    },
  });
  return stream;
}

// Mock analysis result
export const mockAnalysisResult: AnalysisResult = {
  score_before: 45,
  score_after: 85,
  keywords_added: ["TypeScript", "React", "Node.js"],
  keywords_missing: ["Kubernetes", "AWS"],
  optimized_sections: {
    experience: "Optimized experience section",
    skills: "TypeScript, React, Node.js",
    summary: "Optimized professional summary",
  },
  suggestions: ["Add more quantifiable achievements"],
};

export const handlers = [
  // Successful SSE analysis
  http.post("/api/optimize", () => {
    const events = [
      { type: "progress", data: { stage: "extracting", progress: 25 } },
      { type: "progress", data: { stage: "analyzing", progress: 50 } },
      { type: "progress", data: { stage: "optimizing", progress: 75 } },
      { type: "result", data: { id: "test-id", result: mockAnalysisResult } },
    ];

    return new HttpResponse(createSSEStream(events), {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  }),
];
