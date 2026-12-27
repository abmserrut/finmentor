use rust_decimal::Decimal;
use serde_json::{json, Value};

use crate::money::{format_money, parse_decimal, round_money};
use crate::{CoreError, CoreResult};

fn decimal_field(value: &Value, field: &str) -> CoreResult<Decimal> {
    parse_decimal(
        value
            .get(field)
            .ok_or_else(|| CoreError::InvalidInput(format!("missing field: {field}")))?,
    )
}

fn monthly_multiplier(pay_cycle: &str) -> Decimal {
    match pay_cycle {
        "quincenal" | "semimonthly" => Decimal::from(2),
        "biweekly" => Decimal::from(26) / Decimal::from(12),
        "weekly" => Decimal::from(52) / Decimal::from(12),
        "monthly_14" => Decimal::from(14) / Decimal::from(12),
        "monthly_13" => Decimal::from(13) / Decimal::from(12),
        _ => Decimal::ONE,
    }
}

fn period_matches(date: &str, period: &str) -> bool {
    period == "all" || date.get(..7) == Some(period)
}

pub fn compute_budget_summary(input: &Value) -> CoreResult<Value> {
    let period = input
        .get("period")
        .and_then(Value::as_str)
        .ok_or_else(|| CoreError::InvalidInput("period must be supplied explicitly".to_owned()))?;
    if period != "all"
        && (period.len() != 7
            || period.as_bytes().get(4) != Some(&b'-')
            || !period.as_bytes()[..4]
                .iter()
                .all(|byte| byte.is_ascii_digit())
            || !period.as_bytes()[5..]
                .iter()
                .all(|byte| byte.is_ascii_digit())
            || period[5..].parse::<u32>().is_err()
            || !(1..=12).contains(&period[5..].parse::<u32>().unwrap_or_default()))
    {
        return Err(CoreError::InvalidInput(
            "period must be YYYY-MM or all".to_owned(),
        ));
    }

    let profile = input
        .get("profile")
        .ok_or_else(|| CoreError::InvalidInput("missing profile".to_owned()))?;
    let income_per_cycle = decimal_field(profile, "incomePerCycle")?;
    let multiplier = monthly_multiplier(
        profile
            .get("payCycle")
            .and_then(Value::as_str)
            .unwrap_or("monthly_12"),
    );
    let base_monthly_income = income_per_cycle * multiplier;

    let transactions = input
        .get("transactions")
        .and_then(Value::as_array)
        .ok_or_else(|| CoreError::InvalidInput("transactions must be an array".to_owned()))?;
    let mut salary_transaction_income = Decimal::ZERO;
    let mut extra_transaction_income = Decimal::ZERO;
    let mut categories = std::collections::BTreeMap::<String, Decimal>::new();
    for transaction in transactions {
        let date = transaction
            .get("date")
            .and_then(Value::as_str)
            .unwrap_or_default();
        if !period_matches(date, period) {
            continue;
        }
        let amount = decimal_field(transaction, "amount")?.abs();
        let transaction_type = transaction
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or_default();
        if transaction_type == "income" {
            if transaction.get("incomeKind").and_then(Value::as_str) == Some("extra") {
                extra_transaction_income += amount;
            } else {
                salary_transaction_income += amount;
            }
        } else if transaction_type == "expense" {
            let category = transaction
                .get("category")
                .and_then(Value::as_str)
                .unwrap_or("other")
                .to_owned();
            *categories.entry(category).or_default() += amount;
        }
    }
    let monthly_income = if profile.get("mode").and_then(Value::as_str) == Some("launchpad") {
        salary_transaction_income + extra_transaction_income
    } else {
        base_monthly_income.max(salary_transaction_income) + extra_transaction_income
    };

    let category = |name: &str| *categories.get(name).unwrap_or(&Decimal::ZERO);
    let housing = category("housing_utilities");
    let groceries = category("essentials_grocery");
    let essential_commute = category("commute_essential");
    let on_demand_mobility = category("commute_ondemand");
    let health_wellness = category("health_wellness");
    let fun_fund = category("fun_fund");
    let micro_leaks = category("micro_leak");
    let debt_payments = category("debt_payment");
    let business_expenses = category("business_expense");
    let recorded_savings = category("savings");
    let essentials = housing + groceries + essential_commute;

    let subscriptions = input
        .get("subscriptions")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let (active_subscriptions, paused_subscriptions, transaction_subscriptions) =
        if subscriptions.is_empty() {
            (Decimal::ZERO, Decimal::ZERO, category("subscriptions"))
        } else {
            let mut active = Decimal::ZERO;
            let mut paused = Decimal::ZERO;
            for subscription in subscriptions {
                let monthly_cost = decimal_field(&subscription, "monthlyCost")?;
                if subscription
                    .get("activeInRotation")
                    .and_then(Value::as_bool)
                    .unwrap_or(false)
                {
                    active += monthly_cost;
                } else {
                    paused += monthly_cost;
                }
            }
            (active, paused, Decimal::ZERO)
        };

    let active_subscriptions = active_subscriptions + transaction_subscriptions;
    let total_outflows = essentials
        + on_demand_mobility
        + health_wellness
        + fun_fund
        + active_subscriptions
        + micro_leaks
        + debt_payments
        + business_expenses;
    let reserve_rate = profile
        .get("businessTaxReserveRate")
        .map(parse_decimal)
        .transpose()?
        .unwrap_or(Decimal::ZERO);
    let tax_reserve = if profile.get("mode").and_then(Value::as_str) == Some("freelancer") {
        ((monthly_income - business_expenses).max(Decimal::ZERO) * reserve_rate
            / Decimal::from(100))
        .max(Decimal::ZERO)
    } else {
        Decimal::ZERO
    };
    let net_cashflow = round_money(monthly_income - total_outflows - tax_reserve);

    Ok(json!({
        "period": period,
        "monthlyIncome": format_money(monthly_income),
        "housingUtilities": format_money(housing),
        "groceries": format_money(groceries),
        "essentialCommute": format_money(essential_commute),
        "essentialsTotal": format_money(essentials),
        "onDemandMobility": format_money(on_demand_mobility),
        "healthWellness": format_money(health_wellness),
        "funFund": format_money(fun_fund),
        "activeSubscriptionsMonthly": format_money(active_subscriptions),
        "pausedSubscriptionsMonthly": format_money(paused_subscriptions),
        "reclaimedSubscriptionsAnnual": format_money(paused_subscriptions * Decimal::from(12)),
        "microLeaks": format_money(micro_leaks),
        "debtPayments": format_money(debt_payments),
        "businessExpenses": format_money(business_expenses),
        "recordedSavings": format_money(recorded_savings),
        "taxReserveMonthly": format_money(tax_reserve),
        "netMonthlyCashflow": format_money(net_cashflow)
    }))
}
