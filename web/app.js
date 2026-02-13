const form = document.getElementById("generator-form");
const statusEl = document.getElementById("status");
const backendEl = document.getElementById("result-backend");
const outputDirEl = document.getElementById("result-dir");
const summaryEl = document.getElementById("result-summary");
const logsEl = document.getElementById("result-logs");
const previewLinkEl = document.getElementById("result-preview-link");
const previewFrameEl = document.getElementById("result-preview-frame");
const runTypeScriptButton = document.getElementById("run-typescript");
const runPythonButton = document.getElementById("run-python");

const buttons = [runTypeScriptButton, runPythonButton];

function setRunningState(running) {
  for (const button of buttons) {
    button.disabled = running;
  }
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", isError);
}

function readFormPayload(backend) {
  const data = new FormData(form);
  return {
    backend,
    name: String(data.get("name") || ""),
    audience: String(data.get("audience") || ""),
    tone: String(data.get("tone") || ""),
    cta: String(data.get("cta") || ""),
    brief: String(data.get("brief") || ""),
    model: String(data.get("model") || "claude-sonnet-4-5"),
    out: String(data.get("out") || ""),
    verbose: data.get("verbose") === "on",
  };
}

function renderResult(result) {
  backendEl.textContent = result.backend || "-";
  outputDirEl.textContent = result.outputDirectory || "-";
  summaryEl.textContent = result.summary || "(empty summary)";
  logsEl.textContent = result.logs || "(no logs returned)";

  const previewUrl = typeof result.previewUrl === "string" ? result.previewUrl : "";
  if (previewUrl) {
    const stamped = `${previewUrl}${previewUrl.includes("?") ? "&" : "?"}t=${Date.now()}`;
    previewLinkEl.href = previewUrl;
    previewLinkEl.textContent = "Open preview in new tab";
    previewFrameEl.src = stamped;
  } else {
    previewLinkEl.removeAttribute("href");
    previewLinkEl.textContent = "Preview unavailable";
    previewFrameEl.removeAttribute("src");
  }
}

async function triggerGeneration(backend) {
  const payload = readFormPayload(backend);

  setRunningState(true);
  setStatus(`Running ${backend} backend...`);
  previewLinkEl.removeAttribute("href");
  previewLinkEl.textContent = "Preview will appear after generation";
  previewFrameEl.removeAttribute("src");

  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const body = await response.json();

    if (!response.ok || !body.ok) {
      throw new Error(body.error || "Generation request failed");
    }

    renderResult(body);
    setStatus(`Completed via ${body.backend} backend.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected UI error";
    setStatus(message, true);
  } finally {
    setRunningState(false);
  }
}

runTypeScriptButton.addEventListener("click", () => {
  void triggerGeneration("typescript");
});

runPythonButton.addEventListener("click", () => {
  void triggerGeneration("python");
});
