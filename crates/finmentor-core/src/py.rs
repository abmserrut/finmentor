use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use serde_json::{json, Value};

use crate::amount_parser::{parse_numeric_amount as parse_amount, AmountFormat};
use crate::budget;
use crate::dates;
use crate::debt;
use crate::money::{format_money, parse_decimal};
use crate::payroll;

fn input_error(message: impl std::fmt::Display) -> PyErr {
    PyValueError::new_err(message.to_string())
}

fn run_json(
    py: Python<'_>,
    input_json: &str,
    operation: fn(&Value) -> crate::CoreResult<Value>,
) -> PyResult<String> {
    let input: Value = serde_json::from_str(input_json).map_err(|error| input_error(error))?;
    let result = py.detach(move || operation(&input).map(|value| value.to_string()));
    result.map_err(input_error)
}

#[pyfunction]
fn compute_budget_summary(py: Python<'_>, input_json: &str) -> PyResult<String> {
    run_json(py, input_json, budget::compute_budget_summary)
}

#[pyfunction]
fn compute_payroll(py: Python<'_>, input_json: &str) -> PyResult<String> {
    run_json(py, input_json, payroll::compute_payroll)
}

#[pyfunction]
fn simulate_debt_payoff(py: Python<'_>, input_json: &str) -> PyResult<String> {
    run_json(py, input_json, debt::simulate_debt_payoff)
}

#[pyfunction]
fn timestamp_to_local_date(py: Python<'_>, timestamp: &str, time_zone: &str) -> PyResult<String> {
    let timestamp = timestamp.to_owned();
    let time_zone = time_zone.to_owned();
    py.detach(move || dates::timestamp_to_local_date(&timestamp, &time_zone))
        .map_err(input_error)
}

#[pyfunction]
fn excel_date_to_iso(year: i32, month: u32, day: u32) -> PyResult<String> {
    dates::excel_date_to_iso(year, month, day).map_err(input_error)
}

#[pyfunction]
fn excel_components_to_iso(
    year: i32,
    month: u32,
    day: u32,
    hour: u32,
    minute: u32,
) -> PyResult<String> {
    dates::excel_components_to_iso(year, month, day, hour, minute).map_err(input_error)
}

#[pyfunction]
fn normalize_date_input(raw: &str, order_hint: Option<&str>) -> PyResult<Option<String>> {
    dates::normalize_date_input(raw, order_hint.unwrap_or("dmy")).map_err(input_error)
}

#[pyfunction]
fn parse_numeric_amount(raw: &str, format: Option<&str>) -> PyResult<Option<String>> {
    let format = AmountFormat::parse(format.unwrap_or("auto")).map_err(input_error)?;
    let amount = parse_amount(raw, format).map_err(input_error)?;
    Ok(amount.map(format_money))
}

#[pyfunction]
#[pyo3(signature = (date, transaction_type, amount, description, order_hint=None))]
fn build_transaction_fingerprint(
    date: &str,
    transaction_type: &str,
    amount: &str,
    description: &str,
    order_hint: Option<&str>,
) -> PyResult<String> {
    let amount = json!(amount);
    dates::build_transaction_fingerprint(
        date,
        transaction_type,
        &amount,
        description,
        order_hint.unwrap_or("dmy"),
    )
    .map_err(input_error)
}

#[pyfunction]
fn round_money(value: &str) -> PyResult<String> {
    let decimal = parse_decimal(&json!(value)).map_err(input_error)?;
    Ok(format_money(decimal))
}

#[pymodule]
fn finmentor_core(module: &Bound<'_, PyModule>) -> PyResult<()> {
    module.add_function(wrap_pyfunction!(compute_budget_summary, module)?)?;
    module.add_function(wrap_pyfunction!(compute_payroll, module)?)?;
    module.add_function(wrap_pyfunction!(simulate_debt_payoff, module)?)?;
    module.add_function(wrap_pyfunction!(timestamp_to_local_date, module)?)?;
    module.add_function(wrap_pyfunction!(excel_date_to_iso, module)?)?;
    module.add_function(wrap_pyfunction!(excel_components_to_iso, module)?)?;
    module.add_function(wrap_pyfunction!(normalize_date_input, module)?)?;
    module.add_function(wrap_pyfunction!(parse_numeric_amount, module)?)?;
    module.add_function(wrap_pyfunction!(build_transaction_fingerprint, module)?)?;
    module.add_function(wrap_pyfunction!(round_money, module)?)?;
    Ok(())
}
