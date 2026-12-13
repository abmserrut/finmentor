use chrono::{DateTime, Datelike, NaiveDate};
use chrono_tz::Tz;
use serde_json::Value;

use crate::money::{format_money, parse_decimal};
use crate::{CoreError, CoreResult};

fn valid_date(year: i32, month: u32, day: u32) -> CoreResult<NaiveDate> {
    if !(1900..=2100).contains(&year) {
        return Err(CoreError::InvalidInput(
            "year must be between 1900 and 2100".to_owned(),
        ));
    }

    NaiveDate::from_ymd_opt(year, month, day)
        .ok_or_else(|| CoreError::InvalidInput("invalid calendar date".to_owned()))
}

pub fn timestamp_to_local_date(timestamp: &str, time_zone: &str) -> CoreResult<String> {
    let parsed = DateTime::parse_from_rfc3339(timestamp)
        .map_err(|_| CoreError::InvalidInput("invalid RFC 3339 timestamp".to_owned()))?;
    let zone = time_zone
        .parse::<Tz>()
        .map_err(|_| CoreError::InvalidInput(format!("invalid IANA time zone: {time_zone}")))?;
    let local = parsed.with_timezone(&zone).date_naive();
    valid_date(local.year(), local.month(), local.day())?;
    Ok(local.format("%Y-%m-%d").to_string())
}

pub fn excel_date_to_iso(year: i32, month: u32, day: u32) -> CoreResult<String> {
    let date = valid_date(year, month, day)?;
    Ok(date.format("%Y-%m-%d").to_string())
}

pub fn excel_components_to_iso(
    year: i32,
    month: u32,
    day: u32,
    hour: u32,
    minute: u32,
) -> CoreResult<String> {
    if hour > 23 || minute > 59 {
        return Err(CoreError::InvalidInput(
            "invalid Excel time components".to_owned(),
        ));
    }
    let date = valid_date(year, month, day)?;
    let _time = date
        .and_hms_opt(hour, minute, 0)
        .ok_or_else(|| CoreError::InvalidInput("invalid Excel time components".to_owned()))?;
    Ok(date.format("%Y-%m-%d").to_string())
}

pub fn normalize_date_input(raw: &str, order_hint: &str) -> CoreResult<Option<String>> {
    if !matches!(order_hint, "dmy" | "mdy") {
        return Err(CoreError::InvalidInput(
            "date order must be dmy or mdy".to_owned(),
        ));
    }

    let value = raw.trim().trim_start_matches('\'');
    let date_part = value.get(..10).unwrap_or(value);
    let candidate = if date_part.len() == 10
        && date_part.as_bytes().get(4) == Some(&b'-')
        && date_part.as_bytes().get(7) == Some(&b'-')
    {
        let year = date_part[0..4].parse::<i32>().ok();
        let month = date_part[5..7].parse::<u32>().ok();
        let day = date_part[8..10].parse::<u32>().ok();
        match (year, month, day) {
            (Some(year), Some(month), Some(day)) => valid_date(year, month, day).ok(),
            _ => None,
        }
    } else {
        let separator = if value.contains('/') {
            '/'
        } else if value.contains('-') {
            '-'
        } else {
            return Ok(None);
        };
        let parts = value.split(separator).collect::<Vec<_>>();
        if parts.len() != 3 {
            return Ok(None);
        }
        let (first, second, third) = (
            parts[0].parse::<u32>().ok(),
            parts[1].parse::<u32>().ok(),
            parts[2].parse::<i32>().ok(),
        );
        match (first, second, third) {
            (Some(first), Some(second), Some(year)) => {
                let (day, month) = if order_hint == "dmy" {
                    (first, second)
                } else {
                    (second, first)
                };
                valid_date(year, month, day).ok()
            }
            _ => None,
        }
    };

    Ok(candidate.map(|date| date.format("%Y-%m-%d").to_string()))
}

pub fn build_transaction_fingerprint(
    date: &str,
    transaction_type: &str,
    amount: &Value,
    description: &str,
    order_hint: &str,
) -> CoreResult<String> {
    let normalized_date = normalize_date_input(date, order_hint)?
        .ok_or_else(|| CoreError::InvalidInput("invalid transaction date".to_owned()))?;
    let parsed_amount = parse_decimal(amount)?.abs();
    let normalized_description = description
        .trim_start_matches('\'')
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase();

    Ok(format!(
        "{normalized_date}|{}|{}|{normalized_description}",
        transaction_type.trim().to_lowercase(),
        format_money(parsed_amount)
    ))
}
