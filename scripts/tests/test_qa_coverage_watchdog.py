import json
from pathlib import Path

from scripts.qa_coverage_watchdog import main
from scripts.qa_harness.coverage_watchdog import (
    analyze_coverage,
    collect_documented_endpoints,
    render_backlog_section,
)


def write_mapping(path: Path) -> None:
    path.write_text(
        json.dumps(
            {
                "domains": {"auth": "P0", "user": "P0", "editor": "P1"},
                "tests": {
                    "test_auth": {
                        "file": "tests/test_auth.py",
                        "domain": "auth",
                        "risk": "P0",
                        "endpoints": ["/api/v1/auth/login"],
                    },
                    "test_editor_smoke": {
                        "file": "tests/test_editor_smoke.py",
                        "domain": "editor",
                        "risk": "P1",
                        "endpoints": [],
                    },
                },
                "endpoint_index": {
                    "/api/v1/auth/login": {
                        "domain": "auth",
                        "risk": "P0",
                        "test_files": ["tests/test_auth.py"],
                    },
                    "/api/v1/auth/logout": {
                        "domain": "auth",
                        "risk": "P0",
                        "test_files": ["tests/test_missing.py"],
                    },
                    "/api/v1/auth/refresh": {
                        "domain": "auth",
                        "risk": "P0",
                        "test_files": ["tests/test_auth.py", "tests/test_deleted.py"],
                    },
                },
            },
            indent=2,
        ),
        encoding="utf-8",
    )


def test_collect_documented_endpoints_from_docs(tmp_path: Path):
    doc = tmp_path / "openapi.yaml"
    doc.write_text(
        """
paths:
  /api/v1/auth/login:
    post: {}
  /api/v1/user/me:
    get: {}
""".strip(),
        encoding="utf-8",
    )

    assert collect_documented_endpoints([doc]) == {
        "/api/v1/auth/login",
        "/api/v1/user/me",
    }


def test_analyze_coverage_finds_gaps_and_stale_mapping(tmp_path: Path):
    api_tests = tmp_path / "api-tests"
    mapping_path = api_tests / "impact_mapping.json"
    (api_tests / "tests").mkdir(parents=True)
    (api_tests / "tests/test_auth.py").write_text("def test_auth(): pass\n", encoding="utf-8")
    (api_tests / "tests/test_editor_smoke.py").write_text("def test_editor(): pass\n", encoding="utf-8")
    write_mapping(mapping_path)
    doc = tmp_path / "postman.json"
    doc.write_text('{"url": "/api/v1/user/me"}', encoding="utf-8")

    report = analyze_coverage(mapping_path, api_tests, [doc])

    assert "/api/v1/user/me" in report.documented_unmapped_endpoints
    assert report.stale_endpoints[0].endpoint == "/api/v1/auth/logout"
    assert report.tests_without_endpoint_mapping == ["tests/test_editor_smoke.py"]
    assert any(gap.domain == "user" and gap.risk == "P0" for gap in report.p0_p1_gaps)


def test_analyze_coverage_reports_partially_stale_mapping(tmp_path: Path):
    api_tests = tmp_path / "api-tests"
    mapping_path = api_tests / "impact_mapping.json"
    (api_tests / "tests").mkdir(parents=True)
    (api_tests / "tests/test_auth.py").write_text("def test_auth(): pass\n", encoding="utf-8")
    (api_tests / "tests/test_editor_smoke.py").write_text("def test_editor(): pass\n", encoding="utf-8")
    write_mapping(mapping_path)

    report = analyze_coverage(mapping_path, api_tests, [])

    assert report.partial_stale_endpoints[0].endpoint == "/api/v1/auth/refresh"
    assert report.partial_stale_endpoints[0].missing_test_files == ["tests/test_deleted.py"]


def test_render_backlog_section_contains_actionable_rows(tmp_path: Path):
    api_tests = tmp_path / "api-tests"
    mapping_path = api_tests / "impact_mapping.json"
    (api_tests / "tests").mkdir(parents=True)
    (api_tests / "tests/test_auth.py").write_text("def test_auth(): pass\n", encoding="utf-8")
    (api_tests / "tests/test_editor_smoke.py").write_text("def test_editor(): pass\n", encoding="utf-8")
    write_mapping(mapping_path)
    report = analyze_coverage(mapping_path, api_tests, [])

    section = render_backlog_section(report)

    assert "Coverage Watchdog" in section
    assert "/api/v1/auth/logout" in section
    assert "tests/test_editor_smoke.py" in section


def test_cli_writes_report_and_optional_backlog(tmp_path: Path):
    codexcli = tmp_path / "CodexCLI"
    api_tests = tmp_path / "api-tests"
    reports = codexcli / "reports"
    backlog = codexcli / "AUTOMATION_BACKLOG.md"
    (codexcli / "docs").mkdir(parents=True)
    (api_tests / "tests").mkdir(parents=True)
    (api_tests / "tests/test_auth.py").write_text("def test_auth(): pass\n", encoding="utf-8")
    (api_tests / "tests/test_editor_smoke.py").write_text("def test_editor(): pass\n", encoding="utf-8")
    write_mapping(api_tests / "impact_mapping.json")
    backlog.write_text("# Automation Backlog\n", encoding="utf-8")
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
  root: {reports}

risk_domains:
  auth: P0
  user: P0
  editor: P1
""".strip(),
        encoding="utf-8",
    )

    exit_code = main(
        [
            "--config",
            str(config_path),
            "--backlog",
            str(backlog),
            "--update-backlog",
        ]
    )

    assert exit_code == 0
    assert next(reports.glob("*-coverage-watchdog.json")).exists()
    assert "Coverage Watchdog" in next(reports.glob("*-coverage-watchdog.md")).read_text(
        encoding="utf-8"
    )
    assert "Coverage Watchdog" in backlog.read_text(encoding="utf-8")
