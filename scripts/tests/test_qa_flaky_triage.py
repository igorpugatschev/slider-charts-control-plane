from pathlib import Path

from scripts.qa_flaky_triage import main
from scripts.qa_harness.flaky_triage import classify_failure, parse_junit_history, triage_flaky


def write_junit(path: Path, status: str, message: str = "") -> None:
    body = ""
    if status == "failed":
        body = f'<failure message="{message}">trace</failure>'
    elif status == "broken":
        body = f'<error message="{message}">trace</error>'
    path.write_text(
        f"""
<testsuites>
  <testsuite name="tests/test_auth.py">
    <testcase name="test_login">
      {body}
    </testcase>
  </testsuite>
</testsuites>
""".strip(),
        encoding="utf-8",
    )


def test_parse_junit_history_collects_statuses(tmp_path: Path):
    history = tmp_path / ".history-junit"
    history.mkdir()
    write_junit(history / "junit-1.xml", "passed")
    write_junit(history / "junit-2.xml", "failed", "HTTP 500")

    runs = parse_junit_history(history)

    assert runs["tests/test_auth.py::test_login"].statuses == ["passed", "failed"]
    assert runs["tests/test_auth.py::test_login"].messages == ["", "HTTP 500"]


def test_classify_failure_requires_evidence_for_product_bug():
    assert classify_failure(["HTTP 500 from /api/v1/auth/login"]) == "product_bug_candidate"
    assert classify_failure(["Timeout while waiting for response"]) == "env"
    assert classify_failure(["Fixture user not found"]) == "data"
    assert classify_failure(["assert call_count == 1"]) == "test_bug"
    assert classify_failure(["failed once"]) == "flaky_infra"


def test_triage_flaky_reports_candidates_without_overclaiming_product_bug(tmp_path: Path):
    history = tmp_path / ".history-junit"
    history.mkdir()
    write_junit(history / "junit-1.xml", "passed")
    write_junit(history / "junit-2.xml", "failed", "Timeout while waiting")

    report = triage_flaky(history)

    assert report.items[0].classification == "env"
    assert report.items[0].product_bug_evidence is False
    assert "Do not claim product bug without stronger evidence." in report.items[0].recommendation


def test_triage_flaky_does_not_mark_500_as_product_bug_without_evidence(tmp_path: Path):
    history = tmp_path / ".history-junit"
    history.mkdir()
    write_junit(history / "junit-1.xml", "passed")
    write_junit(history / "junit-2.xml", "failed", "HTTP 500 expected 200")

    report = triage_flaky(history)

    assert report.items[0].classification == "product_bug_candidate"
    assert report.items[0].product_bug_evidence is False
    assert "Do not claim product bug without stronger evidence." in report.items[0].recommendation


def test_cli_writes_flaky_report(tmp_path: Path):
    codexcli = tmp_path / "CodexCLI"
    api_tests = tmp_path / "api-tests"
    reports = codexcli / "reports"
    history = tmp_path / ".history-junit"
    codexcli.mkdir()
    api_tests.mkdir()
    history.mkdir()
    write_junit(history / "junit-1.xml", "passed")
    write_junit(history / "junit-2.xml", "failed", "HTTP 500")
    (api_tests / "impact_mapping.json").write_text("{}", encoding="utf-8")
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
""".strip(),
        encoding="utf-8",
    )

    exit_code = main(["--config", str(config_path), "--history-dir", str(history)])

    assert exit_code == 0
    assert next(reports.glob("*-flaky-triage.json")).exists()
    assert "product_bug_candidate" in next(reports.glob("*-flaky-triage.md")).read_text(encoding="utf-8")
