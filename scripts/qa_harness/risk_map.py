from __future__ import annotations

from dataclasses import dataclass

from .api_tests_index import ApiTestsIndex


@dataclass(frozen=True)
class RiskMapItem:
    changed_file: str
    domain: str
    risk: str
    source_kind: str
    recommendation_kind: str
    recommended_tests: list[str]
    related_api_tests: list[str]
    endpoints: list[str]
    coverage_gap: bool
    notes: str
    source_queries: list[str]


@dataclass(frozen=True)
class RiskMap:
    repo_name: str
    diff_range: str
    items: list[RiskMapItem]


def classify_domain(changed_file: str, risk_domains: dict[str, str]) -> str:
    lowered = changed_file.lower()
    for domain in risk_domains:
        if domain != "internal" and domain in lowered:
            return domain
    return "unknown"


def classify_source_kind(changed_file: str) -> str:
    lowered = changed_file.lower()
    if "/__tests__/" in lowered or lowered.endswith((".test.ts", ".test.tsx", ".spec.ts", ".spec.tsx")):
        return "product_test"
    if lowered.endswith((".jsx", ".tsx", ".ts", ".js")) and any(
        token in lowered for token in ["/components/", "/pages/", "/views/", "/editor/"]
    ):
        return "ui_component"
    if any(token in lowered for token in ["api", "route", "controller", "serializer", "schema"]):
        return "api_candidate"
    return "unknown"


def build_source_queries(repo_name: str, changed_file: str, domain: str) -> list[str]:
    return [
        f"Проверь влияние {changed_file} в {repo_name} на API и интерфейс области {domain}",
        f"Найди вызывающие компоненты и тесты для {changed_file} в {repo_name}",
    ]


def build_risk_map(
    repo_name: str,
    diff_range: str,
    changed_files: list[str],
    api_tests_index: ApiTestsIndex,
    risk_domains: dict[str, str],
) -> RiskMap:
    items = []

    for changed_file in changed_files:
        domain = classify_domain(changed_file, risk_domains)
        risk = risk_domains.get(domain, "P3")
        source_kind = classify_source_kind(changed_file)
        related_tests = api_tests_index.tests_for_domain(domain)
        endpoints = api_tests_index.endpoints_for_domain(domain)
        direct_api_recommendation = source_kind in {"api_candidate", "unknown"} and bool(related_tests)
        tests = related_tests if direct_api_recommendation else []
        recommendation_kind = "direct_api_tests" if direct_api_recommendation else "manual_ui_followup"
        notes = (
            "Direct API pytest recommendation from impact_mapping.json."
            if direct_api_recommendation
            else "UI/manual follow-up required; related API tests are context, not direct coverage."
        )
        items.append(
            RiskMapItem(
                changed_file=changed_file,
                domain=domain,
                risk=risk,
                source_kind=source_kind,
                recommendation_kind=recommendation_kind,
                recommended_tests=tests,
                related_api_tests=related_tests,
                endpoints=endpoints,
                coverage_gap=not direct_api_recommendation,
                notes=notes,
                source_queries=build_source_queries(repo_name, changed_file, domain),
            )
        )

    return RiskMap(repo_name=repo_name, diff_range=diff_range, items=items)
