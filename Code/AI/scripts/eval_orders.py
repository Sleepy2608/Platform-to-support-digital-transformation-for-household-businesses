"""Evaluate Vietnamese order extraction accuracy against eval_orders_vi.json.

Supports:
  - heuristic: offline fallback parser (zero API cost, instant baseline)
  - bai: live B.ai LLM client (requires BAI_API_KEY and BAI_MODEL in Code/AI/.env)

Never prints API keys or raw provider credentials.
"""

from __future__ import annotations

import argparse
import asyncio
from collections import defaultdict
import json
from pathlib import Path
import sys
import unicodedata
from typing import Any

AI_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_ROOT))

from src.config import get_settings
from src.models import ExtractedOrder
from src.services.bai_client import BaiClient
from src.services.heuristic_parser import parse_order_heuristic

DEFAULT_DATASET = AI_ROOT / "tests" / "eval_orders_vi.json"

UNIT_ALIASES = {
    "th": "thùng",
    "l": "lít",
    "g": "gói",
    "b": "bao",
    "c": "cây",
    "kilogam": "kg",
    "ki lô gam": "kg",
}


def _strip_accents(value: str) -> str:
    normalized = unicodedata.normalize("NFD", value)
    without_marks = "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")
    return without_marks.replace("đ", "d").replace("Đ", "D")


def _norm(value: str | None) -> str:
    if not value:
        return ""
    return " ".join(_strip_accents(value).casefold().split())


def _norm_unit(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = " ".join(value.casefold().split())
    return UNIT_ALIASES.get(cleaned, cleaned)


def _qty_matches(expected: float | int | None, actual: Any) -> bool:
    if expected is None:
        return actual is None
    if actual is None:
        return False
    return abs(float(expected) - float(actual)) < 1e-6


def _customer_matches(expected: str | None, actual: str | None) -> bool:
    if expected is None:
        return actual is None
    if actual is None:
        return False
    return _norm(expected) in _norm(actual)


def _items_match(expected_items: list[dict[str, Any]], actual_items: list[Any]) -> bool:
    if len(expected_items) != len(actual_items):
        return False
    remaining = list(actual_items)
    for exp in expected_items:
        matched_idx = None
        exp_name = _norm(exp.get("product_name_contains"))
        exp_qty = exp.get("quantity")
        exp_unit = _norm_unit(exp.get("unit"))
        for idx, act in enumerate(remaining):
            act_name = _norm(act.product_name)
            act_unit = _norm_unit(act.unit)
            if (
                (not exp_name or exp_name in act_name)
                and _qty_matches(exp_qty, act.quantity)
                and (exp_unit is None and act_unit is None or exp_unit == act_unit)
            ):
                matched_idx = idx
                break
        if matched_idx is None:
            return False
        remaining.pop(matched_idx)
    return True


def score_case(case: dict[str, Any], result: ExtractedOrder) -> dict[str, Any]:
    exp = case["expected"]
    intent_ok = result.intent == exp["intent"]
    payment_ok = result.payment_type == exp["payment_type"]
    customer_ok = _customer_matches(exp.get("customer_name"), result.customer_name)
    items_ok = _items_match(exp.get("items", []), result.items)
    ambiguity_ok = (len(result.ambiguities) > 0) == bool(exp.get("expect_ambiguity", False))
    negated_debt_violation = case["category"] == "negated_debt" and result.payment_type == "DEBT"

    exact = intent_ok and payment_ok and customer_ok and items_ok and (
        ambiguity_ok if exp.get("expect_ambiguity") else True
    )
    return {
        "id": case["id"],
        "category": case["category"],
        "exact": exact,
        "intent_ok": intent_ok,
        "payment_ok": payment_ok,
        "customer_ok": customer_ok,
        "items_ok": items_ok,
        "ambiguity_ok": ambiguity_ok,
        "negated_debt_violation": negated_debt_violation,
        "expected": exp,
        "actual": result.model_dump(mode="json"),
    }


def load_dataset(path: Path = DEFAULT_DATASET, category: str | None = None) -> list[dict[str, Any]]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    cases = payload["cases"]
    if category:
        cases = [c for c in cases if c["category"] == category]
    return cases


async def run_eval(
    mode: str = "heuristic",
    dataset_path: Path = DEFAULT_DATASET,
    category: str | None = None,
) -> dict[str, Any]:
    cases = load_dataset(dataset_path, category=category)
    if not cases:
        raise ValueError(f"No evaluation cases found for category={category!r}")

    client = None
    if mode == "bai":
        settings = get_settings()
        client = BaiClient(settings)

    results: list[dict[str, Any]] = []
    for case in cases:
        if mode == "heuristic":
            parsed = parse_order_heuristic(case["text"])
        elif mode == "bai":
            assert client is not None
            parsed = await client.parse_order(case["text"])
        else:
            raise ValueError(f"Unsupported mode: {mode}")
        results.append(score_case(case, parsed))

    total = len(results)
    by_cat: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "exact": 0})
    for row in results:
        by_cat[row["category"]]["total"] += 1
        if row["exact"]:
            by_cat[row["category"]]["exact"] += 1

    summary = {
        "mode": mode,
        "total": total,
        "exact_match": sum(1 for r in results if r["exact"]),
        "exact_rate": round(sum(1 for r in results if r["exact"]) / total, 4),
        "intent_rate": round(sum(1 for r in results if r["intent_ok"]) / total, 4),
        "payment_rate": round(sum(1 for r in results if r["payment_ok"]) / total, 4),
        "customer_rate": round(sum(1 for r in results if r["customer_ok"]) / total, 4),
        "items_rate": round(sum(1 for r in results if r["items_ok"]) / total, 4),
        "negated_debt_violations": sum(1 for r in results if r["negated_debt_violation"]),
        "by_category": {
            cat: {
                "exact": stats["exact"],
                "total": stats["total"],
                "rate": round(stats["exact"] / stats["total"], 4),
            }
            for cat, stats in sorted(by_cat.items())
        },
        "failures": [r for r in results if not r["exact"]],
    }
    return summary


def _print_summary(report: dict[str, Any]) -> None:
    print(f"Mode: {report['mode']} | Cases: {report['total']}")
    print(
        f"Exact: {report['exact_match']}/{report['total']} ({report['exact_rate'] * 100:.1f}%) | "
        f"Intent: {report['intent_rate'] * 100:.1f}% | "
        f"Payment: {report['payment_rate'] * 100:.1f}% | "
        f"Customer: {report['customer_rate'] * 100:.1f}% | "
        f"Items: {report['items_rate'] * 100:.1f}%"
    )
    print(f"Negated-debt violations (assigned DEBT): {report['negated_debt_violations']}")
    print("\nBreakdown by category:")
    for cat, stats in report["by_category"].items():
        print(f"  - {cat:15s}: {stats['exact']:2d}/{stats['total']:2d} ({stats['rate'] * 100:.1f}%)")
    if report["failures"]:
        print(f"\nFailed cases ({len(report['failures'])}):")
        for f in report["failures"]:
            flags = []
            if not f["intent_ok"]:
                flags.append("intent")
            if not f["payment_ok"]:
                flags.append("payment")
            if not f["customer_ok"]:
                flags.append("customer")
            if not f["items_ok"]:
                flags.append("items")
            if f["negated_debt_violation"]:
                flags.append("DEBT_LEAK")
            print(f"  - {f['id']} ({f['category']}): failed {', '.join(flags)}")


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=["heuristic", "bai"], default="heuristic")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--category", type=str, default=None)
    parser.add_argument("--json-out", type=Path, default=None)
    parser.add_argument("--min-score", type=float, default=None)
    args = parser.parse_args()

    report = asyncio.run(run_eval(mode=args.mode, dataset_path=args.dataset, category=args.category))
    _print_summary(report)

    if args.json_out:
        args.json_out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\nSaved report to {args.json_out}")

    if args.min_score is not None and report["exact_rate"] < args.min_score:
        print(f"\nFAIL: exact_rate {report['exact_rate']:.4f} < min_score {args.min_score:.4f}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
