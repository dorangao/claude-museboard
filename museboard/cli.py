import argparse
import os
from pathlib import Path

from museboard.agent import run_museboard


def main() -> None:
    parser = argparse.ArgumentParser(
        description="MuseBoard: brief to prototype and content pack using Claude SDK"
    )
    parser.add_argument("--out", required=True, help="Output directory")
    parser.add_argument("--name", required=True, help="Project or brand name")
    parser.add_argument("--audience", required=True, help="Target audience")
    parser.add_argument("--tone", required=True, help="Tone of voice")
    parser.add_argument("--cta", required=True, help="Primary call to action")
    parser.add_argument("--brief", required=True, help="Short brief")
    parser.add_argument("--model", default="claude-sonnet-4-5", help="Claude model alias")
    parser.add_argument("--max-iterations", type=int, default=6, help="Maximum tool loop iterations")
    parser.add_argument("--verbose", action="store_true", help="Print intermediate Claude messages")

    args = parser.parse_args()

    if not os.environ.get("ANTHROPIC_API_KEY"):
        raise SystemExit("Missing ANTHROPIC_API_KEY")
    if args.max_iterations < 1:
        raise SystemExit("--max-iterations must be a positive integer")

    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"\nMuseBoard writing to: {out_dir}")
    print(f"Model: {args.model}\n")
    print(f"Max iterations: {args.max_iterations}\n")

    final = run_museboard(
        model=args.model,
        base_dir=str(out_dir),
        project_name=args.name,
        audience=args.audience,
        tone=args.tone,
        cta=args.cta,
        brief=args.brief,
        verbose=args.verbose,
        max_iterations=args.max_iterations,
    )

    if final is None:
        raise SystemExit("No final message returned.")

    final_text = ""
    try:
        for block in final.content:
            if getattr(block, "type", None) == "text":
                final_text = block.text
                break
    except Exception:
        pass

    print("\n=== Final summary ===")
    print(final_text)
    print(f"\nOpen: {out_dir / 'prototype' / 'index.html'}")
    if getattr(final, "usage", None) is not None:
        print(f"\nUsage: {final.usage}")


if __name__ == "__main__":
    main()
