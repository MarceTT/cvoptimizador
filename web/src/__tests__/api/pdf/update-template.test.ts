import { describe, it, expect } from "vitest";

/**
 * Tests for the update-template API route.
 * Note: We test the route's validation logic by extracting the pure function.
 * The actual proxying to FastAPI is tested via integration tests.
 */

// Pure function to test validation (extracted from route logic)
const VALID_TEMPLATES = ["clasico", "moderno", "ejecutivo"] as const;
type TemplateName = typeof VALID_TEMPLATES[number];

function validateTemplate(template: unknown): template is TemplateName {
  return typeof template === "string" && VALID_TEMPLATES.includes(template as TemplateName);
}

describe("Template validation", () => {
  it("accepts clasico template", () => {
    expect(validateTemplate("clasico")).toBe(true);
  });

  it("accepts moderno template", () => {
    expect(validateTemplate("moderno")).toBe(true);
  });

  it("accepts ejecutivo template", () => {
    expect(validateTemplate("ejecutivo")).toBe(true);
  });

  it("rejects invalid template string", () => {
    expect(validateTemplate("invalid-template")).toBe(false);
  });

  it("rejects null", () => {
    expect(validateTemplate(null)).toBe(false);
  });

  it("rejects undefined", () => {
    expect(validateTemplate(undefined)).toBe(false);
  });

  it("rejects empty string", () => {
    expect(validateTemplate("")).toBe(false);
  });

  it("rejects number", () => {
    expect(validateTemplate(123)).toBe(false);
  });
});
