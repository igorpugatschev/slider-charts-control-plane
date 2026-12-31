import json
import subprocess
import sys
from pathlib import Path

from scripts.qa_risk_map import main


ROOT = Path(__file__).resolve().parents[2]


def test_cli_writes_reports_from_explicit_changed_files(tmp_path: Path):
    config_path = tmp_path / "qa-harness.yaml"
    api_tests = tmp_path / "api-tests"
    codexcli = tmp_path / "CodexCLI"
    source_repo = tmp_path / "slider-web-editor"
    reports = codexcli / "reports"
    api_tests.mkdir()
    codexcli.mkdir()
    source_repo.mkdir()
    (api_tests / ".venv").mkdir()
    (api_tests / ".venv" / "bin").mkdir()
    (api_tests / ".venv" / "bin" / "python").write_text("", encoding="utf-8")
    (api_tests / "impact_mapping.json").write_text(
        """
{
  "domains": {"auth": "P0"},
  "domain_tests": {"auth": ["test_auth"]},
  "tests": {
    "test_auth": {
      "file": "tests/test_auth.py",
      "domain": "auth",
      "risk": "P0",
      "endpoints": ["/api/v1/auth/login"]
    }
  }
}
""".strip(),
        encoding="utf-8",
    )
    config_path.write_text(
        f"""
projects:
  codexcli:
    path: {codexcli}
    writable: true
  api_tests:
    path: {api_tests}
    writable: true
    impact_mapping: impact_mapping.json
  slider_sources:
    writable: false
    repos:
      slider_web_editor: {source_repo}

reports:
  root: {reports}

risk_domains:
  auth: P0
  internal: P3
""".strip(),
        encoding="utf-8",
    )

    exit_code = main(
        [
            "--config",
            str(config_path),
            "--repo",
            "slider_web_editor",
            "--diff-range",
            "manual",
            "--changed-file",
            "src/auth/session.ts",
        ]
    )

    assert exit_code == 0
    json_report = next(reports.glob("*-risk-map-slider_web_editor.json"))
    assert json_report.exists()
    report = json.loads(json_report.read_text(encoding="utf-8"))
    assert report["items"][0]["recommended_tests"] == ["tests/test_auth.py"]
    markdown_report = next(reports.glob("*-risk-map-slider_web_editor.md"))
    assert ".venv/bin/python -m pytest tests/test_auth.py -v" in markdown_report.read_text(
        encoding="utf-8"
    )


def test_cli_script_supports_direct_help_execution():
    result = subprocess.run(
        [sys.executable, "scripts/qa_risk_map.py", "--help"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )

    assert result.returncode == 0
    assert "Slider AI product risk map" in result.stdout
