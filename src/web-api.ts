import { safeResolve } from "./fs.js";

export type SupportedBackend = "typescript" | "python";

export type GeneratePayload = {
  backend: SupportedBackend;
  out?: string;
  name: string;
  audience: string;
  tone: string;
  cta: string;
  brief: string;
  model: string;
  verbose: boolean;
};

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputError";
  }
}

const DEFAULT_MODEL = "claude-sonnet-4-5";

function asObject(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new InputError("Request body must be a JSON object");
  }
  return input as Record<string, unknown>;
}

function parseRequiredText(value: unknown, fieldName: string, maxLength: number): string {
  if (typeof value !== "string") {
    throw new InputError(`${fieldName} must be a string`);
  }

  const normalized = value.trim();
  if (normalized.length === 0) {
    throw new InputError(`${fieldName} is required`);
  }

  if (normalized.length > maxLength) {
    throw new InputError(`${fieldName} must be ${maxLength} characters or fewer`);
  }

  return normalized;
}

function parseOptionalText(value: unknown, fieldName: string, maxLength: number): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new InputError(`${fieldName} must be a string`);
  }

  const normalized = value.trim();
  if (normalized.length === 0) {
    return undefined;
  }

  if (normalized.length > maxLength) {
    throw new InputError(`${fieldName} must be ${maxLength} characters or fewer`);
  }

  return normalized;
}

function parseBackend(value: unknown): SupportedBackend {
  if (value === "typescript" || value === "python") {
    return value;
  }
  throw new InputError("backend must be either 'typescript' or 'python'");
}

function parseBoolean(value: unknown, fieldName: string, fallback: boolean): boolean {
  if (value === undefined || value === null) {
    return fallback;
  }

  if (typeof value !== "boolean") {
    throw new InputError(`${fieldName} must be a boolean`);
  }

  return value;
}

export function parseGeneratePayload(input: unknown): GeneratePayload {
  const obj = asObject(input);

  const backend = parseBackend(obj.backend);
  const name = parseRequiredText(obj.name, "name", 120);
  const audience = parseRequiredText(obj.audience, "audience", 240);
  const tone = parseRequiredText(obj.tone, "tone", 240);
  const cta = parseRequiredText(obj.cta, "cta", 240);
  const brief = parseRequiredText(obj.brief, "brief", 5000);
  const model = parseOptionalText(obj.model, "model", 120) ?? DEFAULT_MODEL;
  const out = parseOptionalText(obj.out, "out", 180);
  const verbose = parseBoolean(obj.verbose, "verbose", false);

  return {
    backend,
    out,
    name,
    audience,
    tone,
    cta,
    brief,
    model,
    verbose,
  };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

export function defaultOutputDirectory(projectName: string, now = new Date()): string {
  const slug = slugify(projectName) || "museboard";
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  return `${slug}-${stamp}`;
}

export function resolveOutputDirectory(
  outputBaseDir: string,
  payload: Pick<GeneratePayload, "name" | "out">,
  now = new Date(),
): { relative: string; absolute: string } {
  const relative = payload.out?.trim() || defaultOutputDirectory(payload.name, now);
  const absolute = safeResolve(outputBaseDir, relative);
  return { relative, absolute };
}

export function buildPreviewUrl(outputKey: string): string {
  const normalized = outputKey.trim();
  if (normalized.length === 0) {
    throw new InputError("output key cannot be empty");
  }

  return `/generated/${encodeURIComponent(normalized)}/prototype/index.html`;
}

export function extractSummaryFromPythonStdout(stdout: string): string {
  const marker = "=== Final summary ===";
  const markerIndex = stdout.indexOf(marker);
  if (markerIndex === -1) {
    return stdout.trim();
  }

  let summary = stdout.slice(markerIndex + marker.length).trim();
  const openIndex = summary.indexOf("\nOpen:");
  if (openIndex !== -1) {
    summary = summary.slice(0, openIndex).trim();
  }

  return summary;
}
