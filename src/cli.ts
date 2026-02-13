import { Command } from "commander";
import fs from "node:fs/promises";
import path from "node:path";
import { runMuseBoard } from "./agent.js";

function assertEnv(name: string) {
  if (!process.env[name]) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
}

function parsePositiveInt(value: string, label: string): number {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 1) {
    throw new Error(`${label} must be a positive integer`);
  }
  return parsed;
}

async function main() {
  const program = new Command();

  program
    .name("museboard")
    .description("Brief to content pack and interactive prototype")
    .requiredOption("--out <dir>", "Output directory")
    .requiredOption("--name <name>", "Project or brand name")
    .requiredOption("--audience <audience>", "Target audience")
    .requiredOption("--tone <tone>", "Tone of voice")
    .requiredOption("--cta <cta>", "Primary CTA text")
    .requiredOption("--brief <brief>", "Short brief")
    .option("--model <model>", "Claude model alias", "claude-sonnet-4-5")
    .option("--max-iterations <count>", "Maximum tool loop iterations", "6")
    .option("--verbose", "Print intermediate Claude messages", false);

  program.parse(process.argv);
  const options = program.opts<{
    out: string;
    name: string;
    audience: string;
    tone: string;
    cta: string;
    brief: string;
    model: string;
    maxIterations: string;
    verbose: boolean;
  }>();

  assertEnv("ANTHROPIC_API_KEY");

  const outDir = path.resolve(options.out);
  const maxIterations = parsePositiveInt(options.maxIterations, "max-iterations");
  await fs.mkdir(outDir, { recursive: true });

  console.log(`\nMuseBoard writing to: ${outDir}`);
  console.log(`Model: ${options.model}\n`);
  console.log(`Max iterations: ${maxIterations}\n`);

  const final = await runMuseBoard({
    model: options.model,
    baseDir: outDir,
    projectName: options.name,
    audience: options.audience,
    tone: options.tone,
    cta: options.cta,
    brief: options.brief,
    verbose: options.verbose,
    maxIterations,
  });

  const finalText = final.content.find((block) => block.type === "text");
  if (finalText) {
    console.log(`\n=== Final summary ===\n${finalText.text}`);
  }

  console.log(`\nOpen: ${path.join(outDir, "prototype", "index.html")}`);
  if (final.usage) {
    console.log("\nUsage:", final.usage);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
