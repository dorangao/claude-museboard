import { describe, expect, it } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { safeResolve, writeJsonFile } from "../src/fs.js";

describe("safeResolve", () => {
  it("allows normal relative paths", () => {
    const base = "/tmp/museboard";
    const full = safeResolve(base, "prototype/index.html");
    expect(full).toContain(path.join(base, "prototype", "index.html"));
  });

  it("rejects absolute paths", () => {
    expect(() => safeResolve("/tmp/museboard", "/etc/passwd")).toThrow();
  });

  it("rejects traversal", () => {
    expect(() => safeResolve("/tmp/museboard", "../secrets.txt")).toThrow();
    expect(() => safeResolve("/tmp/museboard", "a/../../secrets.txt")).toThrow();
  });
});

describe("writeJsonFile", () => {
  it("writes valid JSON and creates parent directories", async () => {
    const base = await fs.mkdtemp(path.join(os.tmpdir(), "museboard-test-"));
    const relPath = "content/content-pack.json";

    await writeJsonFile(base, relPath, { brandName: "Orbital Coffee", tags: ["demo"] });

    const output = await fs.readFile(path.join(base, relPath), "utf8");
    expect(() => JSON.parse(output)).not.toThrow();
    const parsed = JSON.parse(output);
    expect(parsed.brandName).toBe("Orbital Coffee");
  });
});
