import { describe, expect, it } from "vitest";
import {
  buildPreviewUrl,
  InputError,
  defaultOutputDirectory,
  extractSummaryFromPythonStdout,
  parseGeneratePayload,
  resolveOutputDirectory,
} from "../src/web-api.js";

describe("parseGeneratePayload", () => {
  it("parses valid payload and trims values", () => {
    const payload = parseGeneratePayload({
      backend: "typescript",
      name: "  Orbital Coffee  ",
      audience: " remote workers ",
      tone: " optimistic ",
      cta: " Start now ",
      brief: " build a landing page ",
      model: " claude-sonnet-4-5 ",
      verbose: true,
      out: " orbital-run ",
    });

    expect(payload.backend).toBe("typescript");
    expect(payload.name).toBe("Orbital Coffee");
    expect(payload.model).toBe("claude-sonnet-4-5");
    expect(payload.out).toBe("orbital-run");
    expect(payload.verbose).toBe(true);
  });

  it("rejects unsupported backend", () => {
    expect(() =>
      parseGeneratePayload({
        backend: "go",
        name: "x",
        audience: "x",
        tone: "x",
        cta: "x",
        brief: "x",
      }),
    ).toThrow(InputError);
  });
});

describe("resolveOutputDirectory", () => {
  it("creates deterministic default output directory", () => {
    const now = new Date("2026-02-12T00:00:00.000Z");
    const output = defaultOutputDirectory("Orbital Coffee", now);
    expect(output).toBe("orbital-coffee-2026-02-12T00-00-00-000Z");
  });

  it("rejects traversal output path", () => {
    expect(() =>
      resolveOutputDirectory("/tmp/museboard-ui", { name: "Orbital", out: "../secrets" }),
    ).toThrow();
  });
});

describe("extractSummaryFromPythonStdout", () => {
  it("extracts summary block", () => {
    const stdout = `\n=== Final summary ===\nHello world\n\nOpen: /tmp/demo/prototype/index.html\n`;
    expect(extractSummaryFromPythonStdout(stdout)).toBe("Hello world");
  });
});

describe("buildPreviewUrl", () => {
  it("builds encoded preview URL", () => {
    expect(buildPreviewUrl("brand/demo-1")).toBe(
      "/generated/brand%2Fdemo-1/prototype/index.html",
    );
  });
});
