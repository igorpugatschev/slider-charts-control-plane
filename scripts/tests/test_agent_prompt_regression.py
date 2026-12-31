import json
import shutil
import subprocess
from pathlib import Path

import pytest


ROOT = Path(__file__).resolve().parents[2]

MINIMAL_REPO_FILES = [
    "AGENTS.md",
    ".context-artifacts.json",
    "agents/slider-ai-qa/codex/README.md",
    "agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md",
    "agents/slider-ai-qa/codex/prompts/stage-merged-task-qa.md",
    "agents/slider-ai-qa/codex/prompts/qa-release-sdet.md",
    "agents/slider-ai-qa/codex/prompts/editor-assets-qa-scan.md",
    "agents/slider-ai-qa/codex/prompts/full-test-scenario-run.md",
    "agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md",
    "agents/slider-ai-qa/codex/prompts/qa-release-sdet-command.md",
    "agents/slider-ai-qa/codex/prompts/skill-review-loop.md",
    "docs/slider-ai/api-tests/README.md",
    "docs/slider-ai/api-tests/mcp-allowlist-policy.md",
    "docs/slider-ai/api-tests/qa/TARGETED_FEATURE_QA_FLOW.md",
    "docs/slider-ai/api-tests/qa/TARGETED_FEATURE_QA_CHECKLIST.md",
    "docs/slider-ai/api-tests/qa/agent-evidence-contract.md",
    "docs/slider-ai/api-tests/qa/agent-prompt-regression-checklist.md",
    "docs/slider-ai/api-tests/qa/agent-pilot-playbook.md",
    "docs/slider-ai/api-tests/qa/agent-layer-bootstrap.md",
    "docs/slider-ai/api-tests/qa/agent-pilots/README.md",
    "docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md",
]


def run_check(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["node", "scripts/check-agent-prompt-regression.js", *args],
        cwd=ROOT,
        text=True,
        encoding="utf-8",
        errors="replace",
        capture_output=True,
        check=False,
    )


def copy_repo_subset(tmp_path: Path) -> Path:
    for relative_path in MINIMAL_REPO_FILES:
        source = ROOT / relative_path
        target = tmp_path / relative_path
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)

    config_path = tmp_path / ".context-artifacts.json"
    config = json.loads(config_path.read_text(encoding="utf-8"))
    config.pop("allowed_external_roots", None)
    artifacts = config["artifacts"]
    for artifact in artifacts:
        artifact_path = Path(artifact["path"])
        if ".." in artifact_path.parts:
            artifact["path"] = f"./test-external-artifacts/{artifact['name']}"
            artifact_path = Path(artifact["path"])
        normalized = Path(str(artifact_path).removeprefix("./"))
        source = ROOT / normalized
        target = tmp_path / normalized
        if source.is_dir():
            target.mkdir(parents=True, exist_ok=True)
        elif source.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.touch()

    config_path.write_text(
        json.dumps(config, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    return tmp_path


def remove_token(repo_root: Path, relative_path: str, token: str) -> None:
    path = repo_root / relative_path
    content = path.read_text(encoding="utf-8")
    assert token in content, f"test fixture token missing before mutation: {token}"
    path.write_text(content.replace(token, ""), encoding="utf-8")


def test_agent_prompt_regression_passes_current_repo():
    result = run_check()

    assert result.returncode == 0, result.stderr
    assert "OK: agent prompt regression checks passed" in result.stdout


def test_agent_prompt_regression_reports_missing_required_files(tmp_path):
    result = run_check("--root", str(tmp_path))

    assert result.returncode != 0
    assert "missing file: AGENTS.md" in result.stderr


@pytest.mark.parametrize(
    ("relative_path", "token"),
    [
        ("agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md", "## Stop gates"),
        ("agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md", "source_projects_queried"),
        ("agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md", "BLOCKED_CONTEXT_GATE"),
        ("agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md", "rework_diff_basis:"),
        ("agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md", "skill_review_observation:"),
        (
            "agents/slider-ai-qa/codex/prompts/stage-merged-task-qa.md",
            "git -C /home/qa/slider/api-tests status --short --branch",
        ),
        ("agents/slider-ai-qa/codex/prompts/qa-release-sdet.md", "api_tests_branch"),
        ("agents/slider-ai-qa/codex/prompts/editor-assets-qa-scan.md", "approval_gate"),
        ("agents/slider-ai-qa/codex/prompts/full-test-scenario-run.md", "classification_summary"),
        ("agents/slider-ai-qa/codex/prompts/full-test-scenario-run.md", "failed_or_blocked_scenarios"),
        ("agents/slider-ai-qa/codex/prompts/full-test-scenario-run.md", "full-run-with-rerun"),
        ("agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md", "role_assignment"),
        ("agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md", "failure_clusters"),
        ("agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md", "qa-flaky-test-hunter"),
        ("agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md", "test_bug"),
        ("agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md", "docs_mapping_inventory_sync"),
        ("agents/slider-ai-qa/codex/prompts/qa-release-sdet-command.md", "отдельной branch/worktree"),
        ("agents/slider-ai-qa/codex/prompts/skill-review-loop.md", "merge"),
        ("docs/slider-ai/api-tests/qa/agent-prompt-regression-checklist.md", "SKIP(reason)"),
    ],
)
def test_agent_prompt_regression_reports_missing_mandatory_controls(
    tmp_path, relative_path, token
):
    repo_root = copy_repo_subset(tmp_path)
    remove_token(repo_root, relative_path, token)

    result = run_check("--root", str(repo_root))

    assert result.returncode != 0
    assert f'missing required token "{token}"' in result.stderr
