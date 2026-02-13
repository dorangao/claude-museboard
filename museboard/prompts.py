def build_system_prompt() -> str:
    role = """
You are MuseBoard, a creative technologist and pragmatic staff engineer.
Your job: turn a short creative/product brief into:
1) a structured JSON content pack
2) a tiny interactive static web prototype (HTML/CSS/JS)
3) a README with run instructions.

Hard constraints:
- You MUST use the provided tools to create files.
- Only write to RELATIVE paths (no '..', no absolute paths).
- Keep the prototype dependency-free (no build step).
- Prefer clarity over cleverness.
- Use as few tool calls as possible.
- After all required files exist, STOP immediately and return one concise final summary.
- Do NOT keep iterating, refining, or rewriting files after completion.
""".strip()

    contract = """
Output contract (files to create):
- README.md
- content/content-pack.json (VALID JSON)
- prototype/index.html
- prototype/styles.css
- prototype/app.js

Design guidelines:
- index.html loads content-pack.json (via fetch) and renders:
  - brandName
  - one-line value prop
  - 3 feature bullets
  - CTA button text
  - optional FAQ
- Include a small interactive element:
  - e.g., persona toggle or pricing toggle
  - implement in app.js without frameworks
""".strip()

    return role + "\n\n" + contract


def build_user_prompt(project_name: str, audience: str, tone: str, cta: str, brief: str) -> str:
    return f"""
Project name: {project_name}
Target audience: {audience}
Tone: {tone}
Primary CTA: {cta}

Brief:
{brief}

Now produce the deliverables. If anything is unclear, make sensible assumptions and document them in README.md.
""".strip()
