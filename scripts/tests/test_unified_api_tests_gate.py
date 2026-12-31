from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[2]


def test_agent_layer_gate_invokes_api_tests_gate():
    gate = (REPO_ROOT / "scripts/check-agent-layer.sh").read_text(encoding="utf-8")

    assert "scripts/check-slider-api-tests.sh" in gate


def test_api_tests_gate_contract_is_enforced():
    gate_path = REPO_ROOT / "scripts/check-slider-api-tests.sh"

    assert gate_path.exists()
    gate = gate_path.read_text(encoding="utf-8")
    assert ".socraticodecontextartifacts.json" not in gate
    assert "scripts/build_impact_mapping.py --check" in gate
    assert "scripts/test_inventory.py --check-docs" in gate
    assert "tests/test_build_impact_mapping.py" in gate
    assert "tests/ --collect-only" in gate
