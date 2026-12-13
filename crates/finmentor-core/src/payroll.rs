use rust_decimal::Decimal;
use serde_json::{json, Value};

use crate::money::{format_money, parse_decimal, percent, round_money};
use crate::{CoreError, CoreResult};

fn field_decimal(input: &Value, field: &str, default: Decimal) -> CoreResult<Decimal> {
    input
        .get(field)
        .map(parse_decimal)
        .transpose()
        .map(|value| value.unwrap_or(default))
}

fn cycle_multiplier(pay_cycle: &str) -> Decimal {
    match pay_cycle {
        "quincenal" | "semimonthly" => Decimal::from(2),
        "biweekly" => Decimal::from(26) / Decimal::from(12),
        "weekly" => Decimal::from(52) / Decimal::from(12),
        "monthly_14" => Decimal::from(14) / Decimal::from(12),
        "monthly_13" => Decimal::from(13) / Decimal::from(12),
        _ => Decimal::ONE,
    }
}

fn annual_payments(input: &Value) -> CoreResult<Decimal> {
    let payments = input
        .get("annualPaymentsCount")
        .and_then(Value::as_u64)
        .unwrap_or(12);
    if !matches!(payments, 12..=14) {
        return Err(CoreError::InvalidInput(
            "annualPaymentsCount must be 12, 13, or 14".to_owned(),
        ));
    }
    Ok(Decimal::from(payments))
}

fn extra_deductions(input: &Value, gross_monthly: Decimal) -> CoreResult<(Decimal, Decimal)> {
    let mut fixed = Decimal::ZERO;
    let mut percentage = Decimal::ZERO;
    for deduction in input
        .get("extraDeductions")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        let value = deduction
            .get("value")
            .ok_or_else(|| CoreError::InvalidInput("deduction is missing value".to_owned()))?;
        let amount = parse_decimal(value)?;
        match deduction.get("type").and_then(Value::as_str) {
            Some("fixed") => fixed += amount,
            Some("percent") => percentage += gross_monthly * amount / Decimal::from(100),
            Some(kind) => {
                return Err(CoreError::InvalidInput(format!(
                    "unsupported deduction type: {kind}"
                )))
            }
            None => {
                return Err(CoreError::InvalidInput(
                    "deduction is missing type".to_owned(),
                ))
            }
        }
    }
    Ok((round_money(fixed), round_money(percentage)))
}

fn flat_calculation(
    input: &Value,
    gross_per_cycle: Decimal,
    payments: Decimal,
    cycles_per_month: Decimal,
) -> CoreResult<Value> {
    let flat_rate = percent(
        input
            .get("flatIncomeTaxPct")
            .ok_or_else(|| CoreError::InvalidInput("missing flatIncomeTaxPct".to_owned()))?,
    )?;
    let social_rate = input
        .get("socialSecurityPct")
        .map(percent)
        .transpose()?
        .unwrap_or(Decimal::ZERO);
    let education_rate = input
        .get("educationalInsurancePct")
        .map(percent)
        .transpose()?
        .unwrap_or(Decimal::ZERO);

    let gross_cycle = round_money(gross_per_cycle);
    let gross_monthly = round_money(gross_cycle * cycles_per_month);
    let single_month_gross = if input.get("payCycle").and_then(Value::as_str) == Some("monthly_14")
    {
        gross_cycle
    } else {
        gross_monthly
    };
    let annual_base = single_month_gross * payments;
    let annual_tax = round_money(annual_base * flat_rate);
    let equivalent_month_tax = annual_tax / payments;
    let tax_monthly = round_money(
        equivalent_month_tax
            * if input.get("payCycle").and_then(Value::as_str) == Some("monthly_14") {
                Decimal::from(14) / Decimal::from(12)
            } else {
                Decimal::ONE
            },
    );
    let tax_per_cycle = round_money(tax_monthly / cycles_per_month);
    let social_monthly = round_money(gross_monthly * social_rate);
    let education_monthly = round_money(gross_monthly * education_rate);
    let (extra_fixed, extra_percent) = extra_deductions(input, gross_monthly)?;
    let raw_deductions =
        social_monthly + education_monthly + tax_monthly + extra_fixed + extra_percent;
    let deductions_capped = raw_deductions > gross_monthly;
    let overflow_monthly = round_money((raw_deductions - gross_monthly).max(Decimal::ZERO));
    let deductions = raw_deductions.min(gross_monthly);
    let net_monthly = round_money(gross_monthly - deductions);
    let net_per_cycle = round_money(net_monthly / cycles_per_month);

    Ok(json!({
        "grossPerCycle": format_money(gross_cycle),
        "netPerCycle": format_money(net_per_cycle),
        "grossMonthly": format_money(gross_monthly),
        "netMonthly": format_money(net_monthly),
        "annualTaxableBase": format_money(annual_base),
        "annualIncomeTax": format_money(annual_tax),
        "incomeTaxPerCycle": format_money(tax_per_cycle),
        "incomeTaxMonthly": format_money(tax_monthly),
        "socialSecurityMonthly": format_money(social_monthly),
        "educationalInsuranceMonthly": format_money(education_monthly),
        "extraFixedMonthly": format_money(extra_fixed),
        "extraPercentMonthly": format_money(extra_percent),
        "extraDeductionsMonthly": format_money(extra_fixed + extra_percent),
        "totalDeductionsMonthly": format_money(deductions),
        "overflowMonthly": format_money(overflow_monthly),
        "deductionsCapped": deductions_capped,
        "isReachable": true
    }))
}

fn progressive_panama_tax(annual_base: Decimal) -> (Decimal, &'static str) {
    let first_limit = Decimal::from(11_000);
    let second_limit = Decimal::from(50_000);
    if annual_base <= first_limit {
        (Decimal::ZERO, "0%")
    } else if annual_base <= second_limit {
        (
            round_money((annual_base - first_limit) * Decimal::new(15, 2)),
            "15%",
        )
    } else {
        (
            round_money(
                (second_limit - first_limit) * Decimal::new(15, 2)
                    + (annual_base - second_limit) * Decimal::new(25, 2),
            ),
            "25%",
        )
    }
}

fn panama_calculation(
    input: &Value,
    payments: Decimal,
    cycles_per_month: Decimal,
) -> CoreResult<Value> {
    let gross_monthly = round_money(field_decimal(input, "grossMonthly", Decimal::ZERO)?);
    let gross_per_cycle = round_money(gross_monthly / cycles_per_month);
    let single_month_gross = if input.get("payCycle").and_then(Value::as_str) == Some("monthly_14")
    {
        gross_monthly * Decimal::from(12) / Decimal::from(14)
    } else {
        gross_monthly
    };
    let annual_base = round_money(single_month_gross * payments);
    let (annual_tax, tax_bracket) = progressive_panama_tax(annual_base);
    let income_tax_monthly = round_money(annual_tax / payments);
    let social_rate = input
        .get("socialSecurityPct")
        .map(percent)
        .transpose()?
        .unwrap_or(Decimal::new(975, 4));
    let education_rate = input
        .get("educationalInsurancePct")
        .map(percent)
        .transpose()?
        .unwrap_or(Decimal::new(125, 4));
    let thirteenth_social_rate = input
        .get("thirteenthSocialSecurityPct")
        .map(percent)
        .transpose()?
        .unwrap_or(Decimal::new(725, 4));
    let social_monthly = round_money(gross_monthly * social_rate);
    let education_monthly = round_money(gross_monthly * education_rate);
    let (extra_fixed, extra_percent) = extra_deductions(input, gross_monthly)?;
    let extra_total = extra_fixed + extra_percent;
    let raw_total_deductions =
        social_monthly + education_monthly + income_tax_monthly + extra_total;
    let deductions_capped = raw_total_deductions > gross_monthly;
    let overflow_monthly = round_money((raw_total_deductions - gross_monthly).max(Decimal::ZERO));
    let total_deductions = raw_total_deductions.min(gross_monthly);
    let net_monthly = round_money(gross_monthly - total_deductions);
    let net_per_cycle = round_money(net_monthly / cycles_per_month);

    let thirteenth = if payments == Decimal::from(13) {
        let annual_gross = gross_monthly;
        let annual_social = round_money(annual_gross * thirteenth_social_rate);
        let annual_tax_share = income_tax_monthly;
        let annual_net = round_money(annual_gross - annual_social - annual_tax_share);
        let installment_gross = round_money(annual_gross / Decimal::from(3));
        let installment_social = round_money(annual_social / Decimal::from(3));
        let installment_tax = round_money(annual_tax_share / Decimal::from(3));
        Some(json!({
            "annualGross": format_money(annual_gross),
            "annualSocialSecurity": format_money(annual_social),
            "annualEducationalInsurance": "0.00",
            "annualIncomeTaxShare": format_money(annual_tax_share),
            "annualNet": format_money(annual_net),
            "installmentGross": format_money(installment_gross),
            "installmentSocialSecurity": format_money(installment_social),
            "installmentEducationalInsurance": "0.00",
            "installmentIncomeTaxShare": format_money(installment_tax),
            "installmentNet": format_money(round_money(annual_net / Decimal::from(3)))
        }))
    } else {
        None
    };

    let mut result = json!({
        "grossPerCycle": format_money(gross_per_cycle),
        "grossMonthly": format_money(gross_monthly),
        "netPerCycle": format_money(net_per_cycle),
        "netMonthly": format_money(net_monthly),
        "annualTaxableBase": format_money(annual_base),
        "taxBracket": tax_bracket,
        "annualIncomeTax": format_money(annual_tax),
        "incomeTaxMonthly": format_money(income_tax_monthly),
        "socialSecurityMonthly": format_money(social_monthly),
        "educationalInsuranceMonthly": format_money(education_monthly),
        "extraFixedMonthly": format_money(extra_fixed),
        "extraPercentMonthly": format_money(extra_percent),
        "extraDeductionsMonthly": format_money(extra_total),
        "totalDeductionsMonthly": format_money(total_deductions),
        "overflowMonthly": format_money(overflow_monthly),
        "deductionsCapped": deductions_capped,
        "isReachable": true
    });
    if let Some(thirteenth) = thirteenth {
        result["thirteenthMonth"] = thirteenth;
    }
    Ok(result)
}

pub fn compute_payroll(input: &Value) -> CoreResult<Value> {
    let pay_cycle = input
        .get("payCycle")
        .and_then(Value::as_str)
        .unwrap_or("monthly_12");
    let cycles_per_month = cycle_multiplier(pay_cycle);
    let payments = annual_payments(input)?;
    if input.get("countryCode").and_then(Value::as_str) == Some("PA")
        && input
            .get("useProgressivePanamaIsr")
            .and_then(Value::as_bool)
            .unwrap_or(false)
    {
        return panama_calculation(input, payments, cycles_per_month);
    }

    let input_mode = input
        .get("inputMode")
        .and_then(Value::as_str)
        .unwrap_or("gross");
    let amount = field_decimal(input, "amountPerCycle", Decimal::ZERO)?;
    let gross_per_cycle = if input_mode == "net" {
        if amount < Decimal::ZERO {
            return Err(CoreError::InvalidInput(
                "net amount cannot be negative".to_owned(),
            ));
        }
        let target = round_money(amount);
        let mut low = 0_i64;
        let mut high = 100_000_000_000_i64;
        for _ in 0..64 {
            if low >= high {
                break;
            }
            let middle = low + (high - low) / 2;
            let candidate = Decimal::new(middle, 2);
            let calculated = flat_calculation(input, candidate, payments, cycles_per_month)?;
            let net = parse_decimal(&calculated["netPerCycle"])?;
            if net >= target {
                high = middle;
            } else {
                low = middle + 1;
            }
        }
        let candidate = Decimal::new(low, 2);
        let calculated = flat_calculation(input, candidate, payments, cycles_per_month)?;
        if parse_decimal(&calculated["netPerCycle"])? != target {
            let mut unreachable = calculated;
            unreachable["isReachable"] = Value::Bool(false);
            return Ok(unreachable);
        }
        candidate
    } else if input_mode == "gross" {
        amount
    } else {
        return Err(CoreError::InvalidInput(
            "inputMode must be gross or net".to_owned(),
        ));
    };

    flat_calculation(input, gross_per_cycle, payments, cycles_per_month)
}
