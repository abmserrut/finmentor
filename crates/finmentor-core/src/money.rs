use std::str::FromStr;

use rust_decimal::{Decimal, RoundingStrategy};
use serde_json::Value;

use crate::{CoreError, CoreResult};

pub fn parse_decimal(value: &Value) -> CoreResult<Decimal> {
    let raw = match value {
        Value::String(value) => value.clone(),
        Value::Number(value) => value.to_string(),
        _ => {
            return Err(CoreError::InvalidInput(
                "expected a decimal string or number".to_owned(),
            ))
        }
    };

    Decimal::from_str(raw.trim())
        .map_err(|_| CoreError::InvalidInput(format!("invalid decimal: {raw}")))
}

pub fn round_money(value: Decimal) -> Decimal {
    value.round_dp_with_strategy(2, RoundingStrategy::MidpointAwayFromZero)
}

pub fn format_money(value: Decimal) -> String {
    let rounded = round_money(value);
    if rounded.is_zero() {
        "0.00".to_owned()
    } else {
        format!("{rounded:.2}")
    }
}

pub fn percent(value: &Value) -> CoreResult<Decimal> {
    Ok(parse_decimal(value)? / Decimal::ONE_HUNDRED)
}
