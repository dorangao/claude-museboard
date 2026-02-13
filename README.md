# MuseBoard

MuseBoard is a Claude SDK starter project that turns a short brief into:

- A structured content pack: `content/content-pack.json`
- A dependency-free static prototype:
  - `prototype/index.html`
  - `prototype/styles.css`
  - `prototype/app.js`
- A generated `README.md` in the output directory describing assumptions

It demonstrates:

- Claude Messages API
- Tool use with an SDK tool runner
- Strictly typed local file tools
- Path sandboxing (`baseDir` + relative-path enforcement)
- Optional UI trigger layer that can dispatch to either backend

## Prerequisites

- Node.js 20+
- Python 3.10+
- `ANTHROPIC_API_KEY` environment variable

```bash
export ANTHROPIC_API_KEY="your-key"
```

## Node.js (TypeScript) usage

Install dependencies:

```bash
npm install
```

Run:

```bash
npm run museboard -- \
  --out ./demo-output \
  --name "Orbital Coffee" \
  --audience "remote workers" \
  --tone "optimistic, crisp" \
  --cta "Start a free trial" \
  --brief "A landing page for a coffee subscription that ships rotating single-origin beans and includes a brew guide." \
  --max-iterations 6
```

Open:

- `demo-output/prototype/index.html`

## Python usage

Install dependencies:

```bash
pip install -r requirements.txt
# optional editable install
pip install -e .
```

Run:

```bash
python -m museboard.cli \
  --out ./demo-output \
  --name "Orbital Coffee" \
  --audience "remote workers" \
  --tone "optimistic, crisp" \
  --cta "Start a free trial" \
  --brief "A landing page for a coffee subscription that ships rotating single-origin beans and includes a brew guide." \
  --max-iterations 6
```

## UI usage (trigger TypeScript or Python backend)

Install Node dependencies:

```bash
npm install
```

Install Python dependencies for the Python backend route:

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/pip install -e .
```

Start the UI server:

```bash
npm run museboard-ui
```

Open:

- `http://127.0.0.1:4173`

Then fill the brief and click either:

- `Generate with TypeScript`
- `Generate with Python`

After a successful run, the UI now renders the generated `prototype/index.html` inline in a preview frame and also provides an "open in new tab" link.

Notes:

- UI-generated output defaults under `./ui-output`.
- Set `PYTHON_BIN` if you need a non-default Python executable.
- Use `MUSEBOARD_MAX_ITERATIONS` (default `6`) to cap tool loop iterations in UI-triggered runs.
- Existing CLI commands remain unchanged.

## Tests

TypeScript:

```bash
npm test
npm run typecheck
```

Python:

```bash
pytest -q
```

Current tests cover:

- Path traversal rejection (`safeResolve` / `safe_resolve`)
- JSON writer output validity and parent directory creation
- UI payload parsing and output-directory safety helpers

## Security boundary

Local tools only accept relative paths under the provided output directory.

- Absolute paths are rejected.
- Traversal (`../`) is rejected.
- All writes resolve to `baseDir`.
