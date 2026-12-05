import { describe, expect, it } from "vitest";
import apiSource from "../lib/api.ts?raw";
import {
  adminApi,
  evaluationApi,
  linkedinApi,
  profileApi,
  resumeApi,
  settingsApi,
  subjectsApi,
} from "../lib/api";

describe("Batch 3 Frontend API Client Types & Contracts", () => {
  it("contains no `any` type annotations in src/lib/api.ts", () => {
    expect(apiSource).not.toMatch(/:\s*any\b/);
    expect(apiSource).not.toMatch(/\bas\s+any\b/);
    expect(apiSource).not.toMatch(/<\s*any\b/);
  });

  it("exposes typed client methods for Batch 3 backend endpoints", () => {
    expect(typeof evaluationApi.getBySession).toBe("function");
    expect(typeof adminApi.getAuditLogs).toBe("function");
    expect(typeof resumeApi.downloadPdf).toBe("function");
    expect(typeof resumeApi.delete).toBe("function");
    expect(typeof linkedinApi.downloadPdf).toBe("function");
    expect(typeof subjectsApi.addBookmark).toBe("function");
    expect(typeof profileApi.uploadPhoto).toBe("function");
    expect(typeof settingsApi.exportData).toBe("function");
    expect(typeof settingsApi.deleteAccount).toBe("function");
  });
});
