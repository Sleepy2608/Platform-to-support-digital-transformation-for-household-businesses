"""Tests for the Vietnamese order extraction evaluation dataset and runner."""

import asyncio
import json
from pathlib import Path
import unittest

from scripts.eval_orders import DEFAULT_DATASET, load_dataset, run_eval


REQUIRED_CATEGORIES = {
    "standard",
    "abbreviations",
    "no_diacritics",
    "multi_unit",
    "negated_debt",
    "other_and_edge",
}
VALID_INTENTS = {"CREATE_ORDER", "OTHER"}
VALID_PAYMENTS = {"CASH", "TRANSFER", "DEBT", "UNKNOWN"}


class VietnameseEvalDatasetTests(unittest.TestCase):
    def test_dataset_size_schema_and_categories(self):
        raw_text = DEFAULT_DATASET.read_text(encoding="utf-8")
        self.assertNotIn("\u2014", raw_text)
        self.assertNotIn("\u2013", raw_text)

        payload = json.loads(raw_text)
        cases = payload["cases"]
        self.assertGreaterEqual(len(cases), 30)
        self.assertLessEqual(len(cases), 50)

        ids = [c["id"] for c in cases]
        self.assertEqual(len(ids), len(set(ids)), "Duplicate case IDs found")

        categories = {c["category"] for c in cases}
        self.assertTrue(REQUIRED_CATEGORIES.issubset(categories))

        for case in cases:
            self.assertTrue(case["text"].strip(), f"Empty text in {case['id']}")
            exp = case["expected"]
            self.assertIn(exp["intent"], VALID_INTENTS, case["id"])
            self.assertIn(exp["payment_type"], VALID_PAYMENTS, case["id"])
            self.assertIsInstance(exp["items"], list, case["id"])
            if case["category"] == "negated_debt":
                self.assertNotEqual(exp["payment_type"], "DEBT", case["id"])

    def test_category_filter_returns_only_requested_category(self):
        filtered = load_dataset(Path(DEFAULT_DATASET), category="negated_debt")
        self.assertGreaterEqual(len(filtered), 5)
        self.assertTrue(all(c["category"] == "negated_debt" for c in filtered))

    def test_heuristic_eval_runner_executes_cleanly(self):
        report = asyncio.run(run_eval(mode="heuristic"))
        self.assertEqual(report["total"], len(load_dataset()))
        self.assertGreaterEqual(report["intent_rate"], 0.9)
        self.assertGreaterEqual(report["exact_rate"], 0.35)


if __name__ == "__main__":
    unittest.main()
