import fs from "node:fs/promises";
import path from "node:path";

export function safeResolve(baseDir: string, relPath: string): string {
  if (!relPath || relPath.trim() === "") {
    throw new Error("Path cannot be empty");
  }

  if (path.isAbsolute(relPath)) {
    throw new Error(`Absolute paths are not allowed: ${relPath}`);
  }

  const base = path.resolve(baseDir);
  const candidate = path.resolve(base, path.normalize(relPath));
  const relative = path.relative(base, candidate);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Path traversal is not allowed: ${relPath}`);
  }

  return candidate;
}

export async function writeTextFile(
  baseDir: string,
  relPath: string,
  content: string,
  overwrite = true,
): Promise<{ status: "written" | "skipped"; fullPath: string }> {
  const fullPath = safeResolve(baseDir, relPath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });

  if (!overwrite) {
    try {
      await fs.access(fullPath);
      return { status: "skipped", fullPath };
    } catch {
      // File does not exist.
    }
  }

  await fs.writeFile(fullPath, content, "utf8");
  return { status: "written", fullPath };
}

export async function writeJsonFile(
  baseDir: string,
  relPath: string,
  data: unknown,
  pretty = true,
): Promise<string> {
  const fullPath = safeResolve(baseDir, relPath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });

  const json = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
  await fs.writeFile(fullPath, `${json}\n`, "utf8");

  return fullPath;
}
