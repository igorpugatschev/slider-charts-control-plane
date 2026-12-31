import json
from pathlib import Path

from scripts import slider_ai_qa_memory as qa_memory


def test_add_entry_redacts_sensitive_values(tmp_path: Path):
    store = tmp_path / "entries.jsonl"
    args = qa_memory.build_parser().parse_args(
        [
            "--store",
            str(store),
            "add",
            "--type",
            "atom",
            "--title",
            "Auth token observation",
            "--tags",
            "auth,security",
            "--body",
            "Header: Bearer fake-token-abcdefghijklmnopqrstuvwxyz and email user@example.com",
        ]
    )

    assert qa_memory.add_entry(args) == 0

    record = json.loads(store.read_text(encoding="utf-8"))
    assert record["id"].startswith("atom-")
    assert record["tags"] == ["auth", "security"]
    assert "Bearer <redacted>" in record["body"]
    assert "<email>" in record["body"]
    assert "Bearer fake-token" not in record["body"]


def test_search_ranks_title_and_tags(tmp_path: Path):
    store = tmp_path / "entries.jsonl"
    entries = [
        qa_memory.Entry(
            entry_id="scenario-20260516-001",
            entry_type="scenario",
            title="PPTX polling timeout policy",
            body="Upload then poll status and skip transient timeout.",
            tags=["pptx", "polling"],
            source="test",
            created_at="2026-05-16T00:00:00+00:00",
        ),
        qa_memory.Entry(
            entry_id="atom-20260516-001",
            entry_type="atom",
            title="Dashboard smoke",
            body="Dashboard checks presentations list.",
            tags=["dashboard"],
            source="test",
            created_at="2026-05-16T00:00:01+00:00",
        ),
    ]
    qa_memory.write_entries(store, entries)

    loaded = qa_memory.load_entries(store)
    query = qa_memory.tokenize("pptx polling")
    ranked = sorted(
        [(qa_memory.score_entry(entry, query), entry.entry_id) for entry in loaded],
        reverse=True,
    )

    assert ranked[0][1] == "scenario-20260516-001"
    assert ranked[0][0] > ranked[1][0]
