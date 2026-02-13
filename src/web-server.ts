import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { runMuseBoard } from "./agent.js";
import { safeResolve } from "./fs.js";
import {
  buildPreviewUrl,
  InputError,
  extractSummaryFromPythonStdout,
  parseGeneratePayload,
  resolveOutputDirectory,
  type GeneratePayload,
} from "./web-api.js";

const host = process.env.MUSEBOARD_UI_HOST ?? "127.0.0.1";
const port = Number.parseInt(process.env.MUSEBOARD_UI_PORT ?? "4173", 10);
const defaultMaxIterations = Number.parseInt(process.env.MUSEBOARD_MAX_ITERATIONS ?? "6", 10);

if (Number.isNaN(port) || port < 1 || port > 65535) {
  throw new Error("MUSEBOARD_UI_PORT must be a valid port number");
}

if (Number.isNaN(defaultMaxIterations) || defaultMaxIterations < 1) {
  throw new Error("MUSEBOARD_MAX_ITERATIONS must be a positive integer");
}

const uiDir = path.resolve(process.cwd(), "web");
const outputBaseDir = path.resolve(process.cwd(), process.env.MUSEBOARD_UI_OUTPUT_BASE ?? "ui-output");
const jsonLimitBytes = 1_000_000;

const routeToFile = new Map<string, string>([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/styles.css", "styles.css"],
  ["/app.js", "app.js"],
]);

function sendJson(response: ServerResponse, statusCode: number, payload: unknown) {
  const body = JSON.stringify(payload);
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  response.end(body);
}

function sendText(response: ServerResponse, statusCode: number, payload: string, contentType: string) {
  response.writeHead(statusCode, {
    "Content-Type": `${contentType}; charset=utf-8`,
    "Content-Length": Buffer.byteLength(payload),
  });
  response.end(payload);
}

function sendBytes(response: ServerResponse, statusCode: number, payload: Buffer, contentType: string) {
  response.writeHead(statusCode, {
    "Content-Type": contentType,
    "Content-Length": payload.byteLength,
  });
  response.end(payload);
}

function contentTypeFor(fileName: string): string {
  const extension = path.extname(fileName).toLowerCase();
  switch (extension) {
    case ".html":
      return "text/html";
    case ".css":
      return "text/css";
    case ".js":
      return "application/javascript";
    case ".json":
      return "application/json";
    case ".svg":
      return "image/svg+xml";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    default:
      return "text/plain";
  }
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  return await new Promise((resolve, reject) => {
    const chunks: string[] = [];
    let bytes = 0;
    let closed = false;

    request.setEncoding("utf8");

    request.on("data", (chunk: string) => {
      if (closed) {
        return;
      }

      bytes += Buffer.byteLength(chunk);
      if (bytes > jsonLimitBytes) {
        closed = true;
        reject(new InputError("Request body exceeds 1MB limit"));
        request.destroy();
        return;
      }

      chunks.push(chunk);
    });

    request.on("end", () => {
      if (closed) {
        return;
      }

      try {
        const body = chunks.join("").trim();
        resolve(body.length === 0 ? {} : JSON.parse(body));
      } catch {
        reject(new InputError("Request body must be valid JSON"));
      }
    });

    request.on("error", (error) => {
      if (closed) {
        return;
      }

      reject(error);
    });
  });
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function resolvePythonExecutable(): Promise<string> {
  if (process.env.PYTHON_BIN && process.env.PYTHON_BIN.trim().length > 0) {
    return process.env.PYTHON_BIN.trim();
  }

  const localVenvUnix = path.resolve(process.cwd(), ".venv", "bin", "python");
  if (await fileExists(localVenvUnix)) {
    return localVenvUnix;
  }

  const localVenvWindows = path.resolve(process.cwd(), ".venv", "Scripts", "python.exe");
  if (await fileExists(localVenvWindows)) {
    return localVenvWindows;
  }

  return "python3";
}

async function runPythonGeneration(payload: GeneratePayload, outputDir: string) {
  const pythonExecutable = await resolvePythonExecutable();

  const args = [
    "-m",
    "museboard.cli",
    "--out",
    outputDir,
    "--name",
    payload.name,
    "--audience",
    payload.audience,
    "--tone",
    payload.tone,
    "--cta",
    payload.cta,
    "--brief",
    payload.brief,
    "--model",
    payload.model,
    "--max-iterations",
    String(defaultMaxIterations),
  ];

  if (payload.verbose) {
    args.push("--verbose");
  }

  return await new Promise<{ summary: string; logs: string }>((resolve, reject) => {
    const child = spawn(pythonExecutable, args, {
      cwd: process.cwd(),
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });

    child.on("error", (error) => {
      reject(error);
    });

    child.on("close", (code) => {
      if (code !== 0) {
        const details = stderr.trim() || stdout.trim() || `exit code ${code}`;
        reject(new Error(`Python backend failed: ${details}`));
        return;
      }

      resolve({
        summary: extractSummaryFromPythonStdout(stdout),
        logs: stdout.trim(),
      });
    });
  });
}

function validateApiKey() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new InputError("ANTHROPIC_API_KEY is required before triggering generation");
  }
}

async function handleGeneration(request: IncomingMessage, response: ServerResponse) {
  validateApiKey();

  const requestBody = await readJsonBody(request);
  const payload = parseGeneratePayload(requestBody);
  const output = resolveOutputDirectory(outputBaseDir, payload);

  await fs.mkdir(output.absolute, { recursive: true });

  if (payload.backend === "typescript") {
    const final = await runMuseBoard({
      model: payload.model,
      baseDir: output.absolute,
      projectName: payload.name,
      audience: payload.audience,
      tone: payload.tone,
      cta: payload.cta,
      brief: payload.brief,
      verbose: payload.verbose,
      maxIterations: defaultMaxIterations,
    });

    const textBlock = final.content.find((block) => block.type === "text");

    sendJson(response, 200, {
      ok: true,
      backend: "typescript",
      outputDirectory: output.absolute,
      outputKey: output.relative,
      previewUrl: buildPreviewUrl(output.relative),
      summary: textBlock?.text ?? "",
      usage: final.usage ?? null,
    });
    return;
  }

  const pyResult = await runPythonGeneration(payload, output.absolute);

  sendJson(response, 200, {
    ok: true,
    backend: "python",
    outputDirectory: output.absolute,
    outputKey: output.relative,
    previewUrl: buildPreviewUrl(output.relative),
    summary: pyResult.summary,
    logs: pyResult.logs,
  });
}

async function serveGenerated(requestPath: string, response: ServerResponse) {
  const prefix = "/generated/";
  if (!requestPath.startsWith(prefix)) {
    sendText(response, 404, "Not Found", "text/plain");
    return;
  }

  const remainder = requestPath.slice(prefix.length);
  const separator = remainder.indexOf("/");
  if (separator <= 0) {
    sendText(response, 404, "Not Found", "text/plain");
    return;
  }

  let outputKey: string;
  let relativeFilePath: string;

  try {
    outputKey = decodeURIComponent(remainder.slice(0, separator));
    relativeFilePath = decodeURIComponent(remainder.slice(separator + 1));
  } catch {
    sendText(response, 400, "Invalid preview path encoding", "text/plain");
    return;
  }

  if (!relativeFilePath || relativeFilePath.trim().length === 0) {
    sendText(response, 404, "Not Found", "text/plain");
    return;
  }

  const relative = path.join(outputKey, relativeFilePath);
  let absolute: string;
  try {
    absolute = safeResolve(outputBaseDir, relative);
  } catch {
    sendText(response, 404, "Generated file not found", "text/plain");
    return;
  }

  try {
    const file = await fs.readFile(absolute);
    sendBytes(response, 200, file, contentTypeFor(relativeFilePath));
  } catch {
    sendText(response, 404, "Generated file not found", "text/plain");
  }
}

async function serveStatic(requestPath: string, response: ServerResponse) {
  const fileName = routeToFile.get(requestPath);
  if (!fileName) {
    sendText(response, 404, "Not Found", "text/plain");
    return;
  }

  const absolute = path.join(uiDir, fileName);

  try {
    const file = await fs.readFile(absolute, "utf8");
    sendText(response, 200, file, contentTypeFor(fileName));
  } catch {
    sendText(response, 500, `Missing UI asset: ${fileName}`, "text/plain");
  }
}

function handleError(response: ServerResponse, error: unknown) {
  if (error instanceof InputError) {
    sendJson(response, 400, { ok: false, error: error.message });
    return;
  }

  if (error instanceof Error) {
    sendJson(response, 500, { ok: false, error: error.message });
    return;
  }

  sendJson(response, 500, { ok: false, error: "Unexpected server error" });
}

const server = http.createServer(async (request, response) => {
  const method = request.method ?? "GET";
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? `${host}:${port}`}`);

  try {
    if (method === "GET") {
      if (url.pathname.startsWith("/generated/")) {
        await serveGenerated(url.pathname, response);
        return;
      }
      await serveStatic(url.pathname, response);
      return;
    }

    if (method === "POST" && url.pathname === "/api/generate") {
      await handleGeneration(request, response);
      return;
    }

    sendText(response, 404, "Not Found", "text/plain");
  } catch (error) {
    handleError(response, error);
  }
});

server.listen(port, host, () => {
  console.log(`MuseBoard UI running on http://${host}:${port}`);
  console.log(`Output base directory: ${outputBaseDir}`);
});
