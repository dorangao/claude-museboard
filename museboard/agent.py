import os

from anthropic import Anthropic

from museboard.prompts import build_system_prompt, build_user_prompt
from museboard.tools import make_tools


def run_museboard(
    *,
    model: str,
    base_dir: str,
    project_name: str,
    audience: str,
    tone: str,
    cta: str,
    brief: str,
    verbose: bool = False,
    max_iterations: int = 6,
):
    if not os.environ.get("ANTHROPIC_API_KEY"):
        raise RuntimeError("Missing ANTHROPIC_API_KEY")

    client = Anthropic()

    runner = client.beta.messages.tool_runner(
        model=model,
        max_tokens=2500,
        max_iterations=max_iterations,
        system=build_system_prompt(),
        messages=[
            {
                "role": "user",
                "content": build_user_prompt(project_name, audience, tone, cta, brief),
            }
        ],
        tools=make_tools(base_dir),
    )

    final = None
    for message in runner:
        final = message
        if verbose:
            try:
                for block in message.content:
                    if getattr(block, "type", None) == "text":
                        print(f"\n[Claude]\n{block.text}")
                        break
            except Exception:
                pass

    return final
