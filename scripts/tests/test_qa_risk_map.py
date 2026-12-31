from pathlib import Path

from scripts.qa_harness.api_tests_index import ApiTestsIndex
from scripts.qa_harness.report import risk_map_to_dict, render_markdown, write_reports
from scripts.qa_harness.risk_map import build_risk_map


def test_api_tests_index_returns_tests_for_domain(tmp_path: Path):
    mapping_path = tmp_path / "impact_mapping.json"
    mapping_path.write_text(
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

    index = ApiTestsIndex.load(mapping_path)

    assert index.tests_for_domain("auth") == ["tests/test_auth.py"]
    assert index.endpoints_for_domain("auth") == ["/api/v1/auth/login"]


def test_build_risk_map_classifies_changed_files_and_recommends_tests(tmp_path: Path):
    mapping_path = tmp_path / "impact_mapping.json"
    mapping_path.write_text(
        """
{
  "domains": {"auth": "P0", "dashboard": "P1"},
  "domain_tests": {
    "auth": ["test_auth"],
    "dashboard": ["test_dashboard"]
  },
  "tests": {
    "test_auth": {
      "file": "tests/test_auth.py",
      "domain": "auth",
      "risk": "P0",
      "endpoints": ["/api/v1/auth/login"]
    },
    "test_dashboard": {
      "file": "tests/test_dashboard.py",
      "domain": "dashboard",
      "risk": "P1",
      "endpoints": ["/api/v1/dashboard/presentation"]
    }
  }
}
""".strip(),
        encoding="utf-8",
    )
    index = ApiTestsIndex.load(mapping_path)

    risk_map = build_risk_map(
        repo_name="slider_web_editor",
        diff_range="origin/stage...HEAD",
        changed_files=[
            "src/auth/session.ts",
            "src/unknown/new-feature.ts",
        ],
        api_tests_index=index,
        risk_domains={"auth": "P0", "dashboard": "P1", "internal": "P3"},
    )

    assert risk_map.repo_name == "slider_web_editor"
    assert risk_map.diff_range == "origin/stage...HEAD"
    assert risk_map.items[0].domain == "auth"
    assert risk_map.items[0].risk == "P0"
    assert risk_map.items[0].recommended_tests == ["tests/test_auth.py"]
    assert risk_map.items[0].endpoints == ["/api/v1/auth/login"]
    assert risk_map.items[1].domain == "unknown"
    assert risk_map.items[1].coverage_gap is True


def test_ui_component_uses_manual_followup_not_direct_api_command(tmp_path: Path):
    mapping_path = tmp_path / "impact_mapping.json"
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

    risk_map = build_risk_map(
        repo_name="slider_web_editor",
        diff_range="HEAD~1...HEAD",
        changed_files=["src/components/Editor/SideColorBubble.jsx"],
        api_tests_index=ApiTestsIndex.load(mapping_path),
        risk_domains={"editor": "P1"},
    )
    item = risk_map.items[0]

    assert item.source_kind == "ui_component"
    assert item.recommendation_kind == "manual_ui_followup"
    assert item.recommended_tests == []
    assert item.related_api_tests == ["tests/test_rename_presentation.py"]
    assert item.coverage_gap is True
    assert "UI/manual" in item.notes
    assert len(item.source_queries) == 2
    for query in item.source_queries:
        assert "slider_web_editor" in query
        assert "src/components/Editor/SideColorBubble.jsx" in query
    assert "тесты" in item.source_queries[1]


def test_render_markdown_includes_evidence_and_commands(tmp_path: Path):
    mapping_path = tmp_path / "impact_mapping.json"
    mapping_path.write_text(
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
    risk_map = build_risk_map(
        repo_name="slider_web_editor",
        diff_range="origin/stage...HEAD",
        changed_files=["src/auth/session.ts"],
        api_tests_index=ApiTestsIndex.load(mapping_path),
        risk_domains={"auth": "P0"},
    )

    markdown = render_markdown(risk_map, pytest_runner=".venv/bin/python")

    assert "# QA Product Risk Map" in markdown
    assert "slider_web_editor" in markdown
    assert "src/auth/session.ts" in markdown
    assert "tests/test_auth.py" in markdown
    assert ".venv/bin/python -m pytest tests/test_auth.py -v" in markdown


def test_render_markdown_separates_manual_ui_followups(tmp_path: Path):
    mapping_path = tmp_path / "impact_mapping.json"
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
    risk_map = build_risk_map(
        repo_name="slider_web_editor",
        diff_range="HEAD~1...HEAD",
        changed_files=["src/components/Editor/SideColorBubble.jsx"],
        api_tests_index=ApiTestsIndex.load(mapping_path),
        risk_domains={"editor": "P1"},
    )

    markdown = render_markdown(risk_map, pytest_runner=".venv/bin/python")

    assert "## Manual/UI Follow-Up" in markdown
    assert "src/components/Editor/SideColorBubble.jsx" in markdown
    assert "related API tests" in markdown
    assert ".venv/bin/python -m pytest tests/test_rename_presentation.py -v" not in markdown
    assert "## Проверка исходников" in markdown
    assert risk_map_to_dict(risk_map)["items"][0]["source_queries"] == risk_map.items[0].source_queries


def test_write_reports_creates_markdown_and_json(tmp_path: Path):
    mapping_path = tmp_path / "impact_mapping.json"
    mapping_path.write_text(
        """
{
  "domains": {"auth": "P0"},
  "domain_tests": {"auth": ["test_auth"]},
  "tests": {
    "test_auth": {
      "file": "tests/test_auth.py",
      "domain": "auth",
      "risk": "P0",
      "endpoints": []
    }
  }
}
""".strip(),
        encoding="utf-8",
    )
    risk_map = build_risk_map(
        repo_name="slider_web_editor",
        diff_range="manual",
        changed_files=["src/auth/session.ts"],
        api_tests_index=ApiTestsIndex.load(mapping_path),
        risk_domains={"auth": "P0"},
    )

    markdown_path, json_path = write_reports(risk_map, tmp_path, date_prefix="2026-06-13")

    assert markdown_path.exists()
    assert json_path.exists()
    assert risk_map_to_dict(risk_map)["items"][0]["risk"] == "P0"
