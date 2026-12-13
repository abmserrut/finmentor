use finmentor_core::amount_parser::{parse_numeric_amount, AmountFormat};
use finmentor_core::budget::compute_budget_summary;
use finmentor_core::dates::{
    build_transaction_fingerprint, excel_components_to_iso, normalize_date_input,
    timestamp_to_local_date,
};
use finmentor_core::debt::simulate_debt_payoff;
use finmentor_core::money::{format_money, parse_decimal};
use finmentor_core::payroll::compute_payroll;
use serde_json::{json, Value};

const GOLDEN_FIXTURES: &str = include_str!("../../../packages/contracts/golden-fixtures.json");

fn assert_expected(actual: &Value, expected: &Value, case_id: &str) {
    let expected_object = expected
        .as_object()
        .unwrap_or_else(|| panic!("{case_id}: expected fixture value must be an object"));
    for (key, expected_value) in expected_object {
        let actual_value = actual
            .get(key)
            .unwrap_or_else(|| panic!("{case_id}: missing output field {key}"));
        if expected_value.is_object() {
            assert_expected(actual_value, expected_value, case_id);
        } else {
            assert_eq!(
                actual_value, expected_value,
                "{case_id}: mismatched field {key}"
            );
        }
    }
}

fn fixtures() -> Value {
    serde_json::from_str(GOLDEN_FIXTURES).expect("golden fixtures JSON must parse")
}

#[test]
fn all_golden_fixture_vectors_match() {
    let fixtures = fixtures();
    let suites = fixtures["suites"]
        .as_object()
        .expect("fixtures contain suites");
    let mut cases_run = 0;

    for case in suites["budgetPeriods"].as_array().unwrap() {
        let actual = compute_budget_summary(&case["input"]).expect("budget fixture computes");
        assert_expected(&actual, &case["expected"], case["id"].as_str().unwrap());
        cases_run += 1;
    }

    for case in suites["localDatesAndDedupe"].as_array().unwrap() {
        let input = &case["input"];
        let actual = match case["kind"].as_str().unwrap() {
            "timestamp_to_local_date" => json!({
                "localDate": timestamp_to_local_date(
                    input["timestamp"].as_str().unwrap(),
                    input["timeZone"].as_str().unwrap()
                ).expect("timestamp converts")
            }),
            "excel_date_components" => json!({
                "localDate": excel_components_to_iso(
                    input["year"].as_i64().unwrap() as i32,
                    input["month"].as_u64().unwrap() as u32,
                    input["day"].as_u64().unwrap() as u32,
                    input["hour"].as_u64().unwrap() as u32,
                    input["minute"].as_u64().unwrap() as u32
                ).expect("Excel components convert")
            }),
            "date_string_normalize" => json!({
                "localDate": normalize_date_input(
                    input["raw"].as_str().unwrap(),
                    input["orderHint"].as_str().unwrap()
                ).expect("date normalizes").expect("date is valid")
            }),
            "date_string_normalize_variants" => json!({
                "dmy": normalize_date_input(input["raw"].as_str().unwrap(), "dmy")
                    .expect("date normalizes").expect("date is valid"),
                "mdy": normalize_date_input(input["raw"].as_str().unwrap(), "mdy")
                    .expect("date normalizes").expect("date is valid")
            }),
            "dedupe_fingerprint" => {
                let existing = &input["existing"];
                let incoming = &input["incoming"];
                let existing_fingerprint = build_transaction_fingerprint(
                    existing["date"].as_str().unwrap(),
                    existing["type"].as_str().unwrap(),
                    &existing["amount"],
                    existing["description"].as_str().unwrap(),
                    "dmy",
                )
                .expect("existing transaction fingerprints");
                let incoming_fingerprint = build_transaction_fingerprint(
                    incoming["date"].as_str().unwrap(),
                    incoming["type"].as_str().unwrap(),
                    &incoming["amount"],
                    incoming["description"].as_str().unwrap(),
                    "dmy",
                )
                .expect("incoming transaction fingerprints");
                json!({
                    "fingerprint": incoming_fingerprint,
                    "isDuplicate": existing_fingerprint == incoming_fingerprint
                })
            }
            kind => panic!("unsupported date fixture kind: {kind}"),
        };
        assert_expected(&actual, &case["expected"], case["id"].as_str().unwrap());
        cases_run += 1;
    }

    for case in suites["amountParsing"].as_array().unwrap() {
        let mut actual = serde_json::Map::new();
        for (name, format) in [
            ("auto", AmountFormat::Auto),
            ("dot_decimal", AmountFormat::DotDecimal),
            ("comma_decimal", AmountFormat::CommaDecimal),
        ] {
            let parsed = parse_numeric_amount(case["raw"].as_str().unwrap(), format)
                .expect("valid parser format");
            let value = parsed.map(format_money).map_or(Value::Null, Value::String);
            actual.insert(name.to_owned(), value);
        }
        assert_expected(
            &Value::Object(actual),
            &case["expected"],
            case["id"].as_str().unwrap(),
        );
        cases_run += 1;
    }

    for suite_name in ["flatRatePayroll", "panamaPayroll"] {
        for case in suites[suite_name].as_array().unwrap() {
            let actual = compute_payroll(&case["input"]).expect("payroll fixture computes");
            assert_expected(&actual, &case["expected"], case["id"].as_str().unwrap());
            cases_run += 1;
        }
    }

    for case in suites["debtPayoff"].as_array().unwrap() {
        let actual = simulate_debt_payoff(&case["input"]).expect("debt fixture computes");
        assert_expected(&actual, &case["expected"], case["id"].as_str().unwrap());
        cases_run += 1;
    }

    assert_eq!(cases_run, 25, "all 25 golden fixture vectors are exercised");
}

#[test]
fn all_period_includes_every_transaction() {
    let mut input = fixtures()["suites"]["budgetPeriods"][0]["input"].clone();
    input["period"] = json!("all");
    let result = compute_budget_summary(&input).expect("all-period summary computes");
    assert_eq!(result["housingUtilities"], "1440.00");
    assert_eq!(result["groceries"], "475.00");
    assert_eq!(result["monthlyIncome"], "3360.00");
}

#[test]
fn midpoint_rounding_is_away_from_zero() {
    assert_eq!(
        format_money(parse_decimal(&json!("1.005")).unwrap()),
        "1.01"
    );
    assert_eq!(
        format_money(parse_decimal(&json!("-1.005")).unwrap()),
        "-1.01"
    );
}
