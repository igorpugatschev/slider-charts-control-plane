#!/usr/bin/env python3
from __future__ import annotations

import argparse
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scripts.qa_harness.bug_repro import build_bug_reproducer, write_preview_report
from scripts.qa_harness.config import load_harness_config
from scripts.qa_harness.policy import assert_write_allowed


DEFAULT_CONFIG = REPO_ROOT / "docs/slider-ai/api-tests/qa-harness.yaml"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Slider AI bug-to-reproducer scaffold")
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--bug-file", type=Path, required=True)
    parser.add_argument("--domain", required=True)
    parser.add_argument("--ticket", default=None)
    parser.add_argument("--write", action="store_true", help="Write the draft pytest file")
    parser.add_argument("--output-dir", type=Path, default=None)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    config = load_harness_config(args.config)
    api_tests = config.projects["api_tests"]
    if not api_tests.impact_mapping:
        raise SystemExit("В manifest не задан api_tests.impact_mapping")

    output_dir = args.output_dir or config.reports_root
    assert_write_allowed(output_dir, config)

    reproducer = build_bug_reproducer(
        bug_file=args.bug_file,
        domain=args.domain,
        api_tests_path=api_tests.path,
        impact_mapping_path=api_tests.path / api_tests.impact_mapping,
        ticket=args.ticket,
    )

    mode = "write" if args.write else "dry-run"
    if args.write:
        assert_write_allowed(reproducer.target_test_path, config)
        reproducer.target_test_path.parent.mkdir(parents=True, exist_ok=True)
        reproducer.target_test_path.write_text(reproducer.test_source, encoding="utf-8")

    markdown_path, json_path = write_preview_report(reproducer, output_dir, mode=mode)
    print(f"Markdown report: {markdown_path}")
    print(f"JSON report: {json_path}")
    print(f"Target test: {reproducer.target_test_path}")
    print(f"Command: {reproducer.command}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
