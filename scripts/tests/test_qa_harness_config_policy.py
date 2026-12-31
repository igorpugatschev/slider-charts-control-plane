from pathlib import Path

import pytest

from scripts.qa_harness.config import load_harness_config
from scripts.qa_harness.policy import PolicyViolation, assert_write_allowed


ROOT = Path(__file__).resolve().parents[2]


def test_harness_config_loads_project_paths():
    config = load_harness_config(ROOT / "docs/slider-ai/api-tests/qa-harness.yaml")

    assert config.projects["codexcli"].path == Path("/home/qa/CodexCLI")
    assert config.projects["api_tests"].path == Path("/home/qa/slider/api-tests")
    assert config.source_repos["slider_web_editor"] == Path(
        "/Volumes/SliderCS/slider/slider-web-editor"
    )
    assert config.reports_root == ROOT / "docs/slider-ai/api-tests/qa/reports"


def test_policy_blocks_writes_to_product_source_repo():
    config = load_harness_config(ROOT / "docs/slider-ai/api-tests/qa-harness.yaml")

    with pytest.raises(PolicyViolation, match="read-only product source"):
        assert_write_allowed(
            Path("/Volumes/SliderCS/slider/slider-web-editor/src/App.tsx"),
            config,
        )


def test_policy_allows_writes_to_codexcli_reports():
    config = load_harness_config(ROOT / "docs/slider-ai/api-tests/qa-harness.yaml")

    assert_write_allowed(
        ROOT / "docs/slider-ai/api-tests/qa/reports/example.md",
        config,
    )
