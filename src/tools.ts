import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { safeResolve, writeJsonFile, writeTextFile } from "./fs.js";

export { safeResolve } from "./fs.js";

const REQUIRED_DELIVERABLES = new Set([
  "README.md",
  "content/content-pack.json",
  "prototype/index.html",
  "prototype/styles.css",
  "prototype/app.js",
]);

function normalizeRelPath(relPath: string): string {
  return path.normalize(relPath).replace(/\\/g, "/");
}

export function makeTools(baseDir: string) {
  const completedDeliverables = new Set<string>();

  const markIfRequired = (relPath: string) => {
    const normalized = normalizeRelPath(relPath);
    if (REQUIRED_DELIVERABLES.has(normalized)) {
      completedDeliverables.add(normalized);
    }
  };

  const allDeliverablesComplete = () => completedDeliverables.size >= REQUIRED_DELIVERABLES.size;

  const completionMessage =
    "All required deliverables are already complete. Stop calling tools and return the final summary now.";

  const mkdir = betaZodTool({
    name: "mkdir",
    description: "Create a directory under the output folder using a relative path.",
    inputSchema: z.object({
      path: z.string().min(1).describe("Relative directory path, for example prototype"),
    }),
    run: async (input) => {
      if (allDeliverablesComplete()) {
        return completionMessage;
      }

      const fullPath = safeResolve(baseDir, input.path);
      await fs.mkdir(fullPath, { recursive: true });
      return `Created directory: ${input.path}`;
    },
  });

  const writeFile = betaZodTool({
    name: "write_file",
    description: "Write a UTF-8 text file under the output folder.",
    inputSchema: z.object({
      path: z.string().min(1).describe("Relative file path"),
      content: z.string().describe("File contents"),
      overwrite: z.boolean().default(true),
    }),
    run: async (input) => {
      if (allDeliverablesComplete()) {
        return completionMessage;
      }

      const result = await writeTextFile(baseDir, input.path, input.content, input.overwrite);
      markIfRequired(input.path);
      if (result.status === "skipped") {
        return `Skipped existing file (overwrite=false): ${input.path}`;
      }
      return `Wrote file: ${input.path} (${input.content.length} chars)`;
    },
  });

  const writeJson = betaZodTool({
    name: "write_json",
    description: "Write JSON under the output folder.",
    inputSchema: z.object({
      path: z.string().min(1).describe("Relative file path, for example content/content-pack.json"),
      data: z.unknown().describe("JSON-serializable value"),
      pretty: z.boolean().default(true),
    }),
    run: async (input) => {
      if (allDeliverablesComplete()) {
        return completionMessage;
      }

      await writeJsonFile(baseDir, input.path, input.data, input.pretty);
      markIfRequired(input.path);
      return `Wrote JSON: ${input.path}`;
    },
  });

  return [mkdir, writeFile, writeJson];
}
