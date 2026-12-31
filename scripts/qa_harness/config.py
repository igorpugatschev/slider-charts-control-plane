from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class ProjectConfig:
    path: Path
    writable: bool
    impact_mapping: str | None = None


@dataclass(frozen=True)
class HarnessConfig:
    projects: dict[str, ProjectConfig]
    source_repos: dict[str, Path]
    reports_root: Path
    risk_domains: dict[str, str]


def _parse_scalar(value: str) -> str | bool:
    if value == "true":
        return True
    if value == "false":
        return False
    return value


def _parse_simple_yaml(path: Path) -> dict:
    """Parse the small qa-harness.yaml subset without adding a dependency."""
    root: dict = {}
    stack: list[tuple[int, dict]] = [(-1, root)]

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        if not raw_line.strip() or raw_line.lstrip().startswith("#"):
            continue
        indent = len(raw_line) - len(raw_line.lstrip(" "))
        key, sep, value = raw_line.strip().partition(":")
        if not sep:
            raise ValueError(f"Некорректная строка YAML: {raw_line}")

        while stack and indent <= stack[-1][0]:
            stack.pop()
        current = stack[-1][1]

        if value.strip():
            current[key] = _parse_scalar(value.strip())
        else:
            child: dict = {}
            current[key] = child
            stack.append((indent, child))

    return root


def load_harness_config(path: Path) -> HarnessConfig:
    data = _parse_simple_yaml(path)
    projects_data = data["projects"]

    projects = {
        "codexcli": ProjectConfig(
            path=Path(projects_data["codexcli"]["path"]),
            writable=bool(projects_data["codexcli"]["writable"]),
        ),
        "api_tests": ProjectConfig(
            path=Path(projects_data["api_tests"]["path"]),
            writable=bool(projects_data["api_tests"]["writable"]),
            impact_mapping=str(projects_data["api_tests"]["impact_mapping"]),
        ),
    }
    source_repos = {
        name: Path(repo_path)
        for name, repo_path in projects_data["slider_sources"]["repos"].items()
    }

    return HarnessConfig(
        projects=projects,
        source_repos=source_repos,
        reports_root=Path(data["reports"]["root"]),
        risk_domains=dict(data["risk_domains"]),
    )
