use rust_decimal::Decimal;
use std::str::FromStr;

use crate::{CoreError, CoreResult};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum AmountFormat {
    Auto,
    DotDecimal,
    CommaDecimal,
}

impl AmountFormat {
    pub fn parse(value: &str) -> CoreResult<Self> {
        match value {
            "auto" => Ok(Self::Auto),
            "dot_decimal" => Ok(Self::DotDecimal),
            "comma_decimal" => Ok(Self::CommaDecimal),
            _ => Err(CoreError::InvalidInput(format!(
                "unsupported amount format: {value}"
            ))),
        }
    }
}

fn valid_grouping(integer: &str, separator: char) -> bool {
    let groups = integer.split(separator).collect::<Vec<_>>();
    if groups.len() < 2
        || groups[0].is_empty()
        || groups[0].len() > 3
        || !groups[0].bytes().all(|byte| byte.is_ascii_digit())
    {
        return false;
    }
    groups[1..]
        .iter()
        .all(|group| group.len() == 3 && group.bytes().all(|byte| byte.is_ascii_digit()))
}

fn sanitize(raw: &str) -> CoreResult<(String, bool)> {
    let mut value = raw
        .chars()
        .filter(|character| {
            character.is_ascii_digit() || matches!(character, '.' | ',' | '-' | '(' | ')')
        })
        .collect::<String>();
    if value.is_empty() {
        return Err(CoreError::InvalidInput("amount is empty".to_owned()));
    }
    let parenthesized = value.starts_with('(') && value.ends_with(')');
    if parenthesized {
        value = value[1..value.len() - 1].to_owned();
    } else if value.contains('(') || value.contains(')') {
        return Err(CoreError::InvalidInput(
            "unbalanced accounting parentheses".to_owned(),
        ));
    }

    let has_minus = value.starts_with('-');
    if value.starts_with('+')
        || value
            .chars()
            .skip(1)
            .any(|character| matches!(character, '+' | '-'))
    {
        return Err(CoreError::InvalidInput("invalid amount sign".to_owned()));
    }
    if parenthesized && has_minus {
        return Err(CoreError::InvalidInput(
            "amount cannot combine parentheses and a minus sign".to_owned(),
        ));
    }
    if has_minus {
        value.remove(0);
    }
    if value.is_empty()
        || !value
            .bytes()
            .all(|byte| byte.is_ascii_digit() || byte == b'.' || byte == b',')
    {
        return Err(CoreError::InvalidInput(
            "invalid amount characters".to_owned(),
        ));
    }
    Ok((value, parenthesized || has_minus))
}

fn parse_explicit(
    value: &str,
    decimal_separator: char,
    grouping_separator: char,
) -> Option<String> {
    let decimal_parts = value.split(decimal_separator).collect::<Vec<_>>();
    if decimal_parts.len() > 2 {
        return None;
    }
    let (integer, fraction) = if decimal_parts.len() == 2 {
        (decimal_parts[0], Some(decimal_parts[1]))
    } else {
        (value, None)
    };
    if fraction
        .is_some_and(|part| part.is_empty() || !part.bytes().all(|byte| byte.is_ascii_digit()))
    {
        return None;
    }
    let normalized_integer = if integer.contains(grouping_separator) {
        if !valid_grouping(integer, grouping_separator) {
            return None;
        }
        integer.replace(grouping_separator, "")
    } else {
        if integer.is_empty() || !integer.bytes().all(|byte| byte.is_ascii_digit()) {
            return None;
        }
        integer.to_owned()
    };
    Some(match fraction {
        Some(fraction) => format!("{normalized_integer}.{fraction}"),
        None => normalized_integer,
    })
}

fn parse_auto(value: &str) -> Option<String> {
    let last_dot = value.rfind('.');
    let last_comma = value.rfind(',');
    match (last_dot, last_comma) {
        (Some(dot), Some(comma)) => {
            if dot > comma {
                parse_explicit(value, '.', ',')
            } else {
                parse_explicit(value, ',', '.')
            }
        }
        (Some(_), None) => {
            if value.matches('.').count() > 1 {
                return valid_grouping(value, '.').then(|| value.replace('.', ""));
            }
            let (integer, fraction) = value.split_once('.')?;
            if fraction.len() == 3 && valid_grouping(value, '.') {
                Some(value.replace('.', ""))
            } else if !integer.is_empty()
                && integer.bytes().all(|byte| byte.is_ascii_digit())
                && !fraction.is_empty()
                && fraction.bytes().all(|byte| byte.is_ascii_digit())
            {
                Some(value.to_owned())
            } else {
                None
            }
        }
        (None, Some(_)) => {
            if value.matches(',').count() > 1 {
                return valid_grouping(value, ',').then(|| value.replace(',', ""));
            }
            let (integer, fraction) = value.split_once(',')?;
            if fraction.len() == 3 && valid_grouping(value, ',') {
                Some(value.replace(',', ""))
            } else if !integer.is_empty()
                && integer.bytes().all(|byte| byte.is_ascii_digit())
                && !fraction.is_empty()
                && fraction.bytes().all(|byte| byte.is_ascii_digit())
            {
                Some(format!("{integer}.{fraction}"))
            } else {
                None
            }
        }
        (None, None) => (!value.is_empty() && value.bytes().all(|byte| byte.is_ascii_digit()))
            .then(|| value.to_owned()),
    }
}

pub fn parse_numeric_amount(raw: &str, format: AmountFormat) -> CoreResult<Option<Decimal>> {
    let (value, negative) = match sanitize(raw) {
        Ok(parts) => parts,
        Err(_) => return Ok(None),
    };
    let normalized = match format {
        AmountFormat::Auto => parse_auto(&value),
        AmountFormat::DotDecimal => parse_explicit(&value, '.', ','),
        AmountFormat::CommaDecimal => parse_explicit(&value, ',', '.'),
    };
    let Some(normalized) = normalized else {
        return Ok(None);
    };
    let parsed = Decimal::from_str(&normalized).ok();
    Ok(parsed.map(|amount| if negative { -amount } else { amount }))
}
