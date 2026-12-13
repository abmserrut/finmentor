import json
from pathlib import Path

import pytest

import finmentor_core


FIXTURE_PATH = (
    Path(__file__).resolve().parents[3]
    / "packages"
    / "contracts"
    / "golden-fixtures.json"
)
FIXTURES = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
CASES = [
    (suite_name, case)
    for suite_name, suite in FIXTURES["suites"].items()
    for case in suite
]


def assert_expected_subset(actual: dict, expected: dict) -> None:
    for key, value in expected.items():
        if isinstance(value, dict):
            assert_expected_subset(actual[key], value)
        else:
            assert actual[key] == value


@pytest.mark.parametrize(("suite_name", "case"), CASES, ids=[case["id"] for _, case in CASES])
def test_golden_fixture(suite_name: str, case: dict) -> None:
    if suite_name == "budgetPeriods":
        actual = json.loads(finmentor_core.compute_budget_summary(json.dumps(case["input"])))
    elif suite_name == "localDatesAndDedupe":
        input_data = case["input"]
        kind = case["kind"]
        if kind == "timestamp_to_local_date":
            actual = {
                "localDate": finmentor_core.timestamp_to_local_date(
                    input_data["timestamp"], input_data["timeZone"]
                )
            }
        elif kind == "excel_date_components":
            actual = {
                "localDate": finmentor_core.excel_components_to_iso(
                    input_data["year"],
                    input_data["month"],
                    input_data["day"],
                    input_data["hour"],
                    input_data["minute"],
                )
            }
        elif kind == "date_string_normalize":
            actual = {
                "localDate": finmentor_core.normalize_date_input(
                    input_data["raw"], input_data["orderHint"]
                )
            }
        elif kind == "date_string_normalize_variants":
            actual = {
                order: finmentor_core.normalize_date_input(input_data["raw"], order)
                for order in ("dmy", "mdy")
            }
        elif kind == "dedupe_fingerprint":
            existing = input_data["existing"]
            incoming = input_data["incoming"]
            existing_fingerprint = finmentor_core.build_transaction_fingerprint(
                existing["date"],
                existing["type"],
                existing["amount"],
                existing["description"],
            )
            incoming_fingerprint = finmentor_core.build_transaction_fingerprint(
                incoming["date"],
                incoming["type"],
                incoming["amount"],
                incoming["description"],
            )
            actual = {
                "fingerprint": incoming_fingerprint,
                "isDuplicate": existing_fingerprint == incoming_fingerprint,
            }
        else:
            raise AssertionError(f"unhandled date fixture kind: {kind}")
    elif suite_name == "amountParsing":
        actual = {
            format_name: finmentor_core.parse_numeric_amount(case["raw"], format_name)
            for format_name in ("auto", "dot_decimal", "comma_decimal")
        }
    elif suite_name in ("flatRatePayroll", "panamaPayroll"):
        actual = json.loads(finmentor_core.compute_payroll(json.dumps(case["input"])))
    elif suite_name == "debtPayoff":
        actual = json.loads(finmentor_core.simulate_debt_payoff(json.dumps(case["input"])))
    else:
        raise AssertionError(f"unhandled fixture suite: {suite_name}")

    assert_expected_subset(actual, case["expected"])


def test_fixture_file_contains_all_25_vectors() -> None:
    assert len(CASES) == 25
