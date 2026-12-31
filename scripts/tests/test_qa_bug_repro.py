import json
from pathlib import Path

from scripts.qa_bug_repro import main
from scripts.qa_harness.bug_repro import (
    build_bug_reproducer,
    derive_test_filename,
    parse_bug_report,
)


def test_parse_bug_report_extracts_structured_fields(tmp_path: Path):
    bug_file = tmp_path / "BUG-123.md"
    bug_file.write_text(
        """
# BUG-123: Rename presentation returns 500

Endpoint: POST /api/v1/presentation/rename
Payload: {"name": "new title"}
Expected: HTTP 200 and changed title
Actual: HTTP 500
""".strip(),
        encoding="utf-8",
    )

    report = parse_bug_report(bug_file)

    assert report.ticket == "BUG-123"
    assert report.endpoint == "/api/v1/presentation/rename"
    assert report.method == "POST"
    assert report.expected == "HTTP 200 and changed title"
    assert report.actual == "HTTP 500"


def test_build_bug_reproducer_generates_failing_pytest_scaffold(tmp_path: Path):
    bug_file = tmp_path / "BUG-123.md"
    bug_file.write_text(
        """
# BUG-123: Rename presentation returns 500

Endpoint: POST /api/v1/presentation/rename
Expected: HTTP 200 and changed title
Actual: HTTP 500
""".strip(),
        encoding="utf-8",
    )
    mapping_path = tmp_path / "impact_mapping.json"
    (tmp_path / ".venv/bin").mkdir(parents=True)
    (tmp_path / ".venv/bin/python").write_text("", encoding="utf-8")
    mapping_path.write_text(
        """
{
  "domains": {"editor": "P1"},
  "domain_tests": {"editor": ["test_rename_presentation"]},
  "tests": {
    "test_rename_presentation": {
      "file": "tests/test_rename_presentation.py",
      "domain": "editor",
      "risk": "P1",
      "endpoints": ["/api/v1/presentation/rename"]
    }
  }
}
""".strip(),
        encoding="utf-8",
    )

    result = build_bug_reproducer(
        bug_file=bug_file,
        domain="editor",
        api_tests_path=tmp_path,
        impact_mapping_path=mapping_path,
        ticket="BUG-123",
    )

    assert result.target_test_path == tmp_path / "tests/test_editor_regression_bug_123.py"
    assert "pytest.fail" in result.test_source
    assert "BUG-123" in result.test_source
    assert "/api/v1/presentation/rename" in result.test_source
    assert result.related_tests == ["tests/test_rename_presentation.py"]
    assert ".venv/bin/python -m pytest tests/test_editor_regression_bug_123.py -v" in result.command


def test_bug_reproducer_scaffold_escapes_bug_text_for_valid_python(tmp_path: Path):
    bug_file = tmp_path / "BUG-124.md"
    bug_file.write_text(
        '''
# BUG-124: Endpoint returns """broken""" title

Endpoint: POST /api/v1/presentation/"rename"
Expected: HTTP 200 with """quoted""" title
Actual: HTTP 500 with "Syntax?"
'''.strip(),
        encoding="utf-8",
    )
    mapping_path = tmp_path / "impact_mapping.json"
    mapping_path.write_text('{"domains": {"editor": "P1"}, "domain_tests": {}, "tests": {}}', encoding="utf-8")

    result = build_bug_reproducer(
        bug_file=bug_file,
        domain="editor",
        api_tests_path=tmp_path,
        impact_mapping_path=mapping_path,
        ticket="BUG-124",
    )

    compile(result.test_source, str(result.target_test_path), "exec")
    assert "pytest.fail" in result.test_source


def test_derive_test_filename_is_stable():
    assert derive_test_filename("editor", "BUG-123") == "test_editor_regression_bug_123.py"
    assert derive_test_filename("payment", "PAY 42!") == "test_payment_regression_pay_42.py"


def test_cli_dry_run_writes_preview_report_without_test_file(tmp_path: Path):
    codexcli = tmp_path / "CodexCLI"
    api_tests = tmp_path / "api-tests"
    codexcli.mkdir()
    api_tests.mkdir()
    (api_tests / ".venv/bin").mkdir(parents=True)
    (api_tests / ".venv/bin/python").write_text("", encoding="utf-8")
    (api_tests / "impact_mapping.json").write_text(
        """
{
  "domains": {"editor": "P1"},
  "domain_tests": {"editor": ["test_rename_presentation"]},
  "tests": {
    "test_rename_presentation": {
      "file": "tests/test_rename_presentation.py",
      "domain": "editor",
      "risk": "P1",
      "endpoints": ["/api/v1/presentation/rename"]
    }
  }
}
""".strip(),
        encoding="utf-8",
    )
    config_path = tmp_path / "qa-harness.yaml"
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
      slider_web_editor: {tmp_path / "slider-web-editor"}

reports:
  root: {codexcli / "reports"}

risk_domains:
  editor: P1
""".strip(),
        encoding="utf-8",
    )
    bug_file = tmp_path / "BUG-123.md"
    bug_file.write_text(
        """
# BUG-123: Rename presentation returns 500

Endpoint: POST /api/v1/presentation/rename
Expected: HTTP 200 and changed title
Actual: HTTP 500
""".strip(),
        encoding="utf-8",
    )

    exit_code = main(
        [
            "--config",
            str(config_path),
            "--bug-file",
            str(bug_file),
            "--domain",
            "editor",
            "--ticket",
            "BUG-123",
        ]
    )

    assert exit_code == 0
    assert not (api_tests / "tests/test_editor_regression_bug_123.py").exists()
    report_path = next((codexcli / "reports").glob("*-bug-repro-BUG-123.json"))
    report = json.loads(report_path.read_text(encoding="utf-8"))
    assert report["mode"] == "dry-run"
    assert report["related_tests"] == ["tests/test_rename_presentation.py"]


def test_cli_write_creates_test_file_when_explicitly_requested(tmp_path: Path):
    codexcli = tmp_path / "CodexCLI"
    api_tests = tmp_path / "api-tests"
    codexcli.mkdir()
    api_tests.mkdir()
    (api_tests / "impact_mapping.json").write_text(
        """
{"domains": {"editor": "P1"}, "domain_tests": {}, "tests": {}}
""".strip(),
        encoding="utf-8",
    )
    config_path = tmp_path / "qa-harness.yaml"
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
      slider_web_editor: {tmp_path / "slider-web-editor"}

reports:
  root: {codexcli / "reports"}

risk_domains:
  editor: P1
""".strip(),
        encoding="utf-8",
    )
    bug_file = tmp_path / "BUG-123.md"
    bug_file.write_text(
        """
# BUG-123

Endpoint: POST /api/v1/presentation/rename
Expected: HTTP 200
Actual: HTTP 500
""".strip(),
        encoding="utf-8",
    )

    exit_code = main(
        [
            "--config",
            str(config_path),
            "--bug-file",
            str(bug_file),
            "--domain",
            "editor",
            "--ticket",
            "BUG-123",
            "--write",
        ]
    )

    assert exit_code == 0
    assert (api_tests / "tests/test_editor_regression_bug_123.py").exists()
