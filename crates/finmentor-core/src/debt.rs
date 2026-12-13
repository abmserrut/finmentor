use rust_decimal::Decimal;
use serde_json::{json, Value};

use crate::money::{format_money, parse_decimal, round_money};
use crate::{CoreError, CoreResult};

const MAX_MONTHS: usize = 360;

#[derive(Clone)]
struct Debt {
    id: String,
    balance: Decimal,
    apr: Decimal,
    minimum_payment: Decimal,
}

#[derive(Clone, Copy)]
enum Strategy {
    Avalanche,
    Snowball,
}

struct Simulation {
    months: usize,
    interest: Decimal,
    paid: Decimal,
    unpaid_balance: Decimal,
    max_months_reached: bool,
}

fn parse_debts(input: &Value) -> CoreResult<Vec<Debt>> {
    input
        .get("debts")
        .and_then(Value::as_array)
        .ok_or_else(|| CoreError::InvalidInput("debts must be an array".to_owned()))?
        .iter()
        .map(|debt| {
            let required = |field: &str| {
                debt.get(field)
                    .ok_or_else(|| CoreError::InvalidInput(format!("debt missing {field}")))
            };
            let balance = parse_decimal(required("balance")?)?;
            let minimum_payment = parse_decimal(required("minPayment")?)?;
            let apr = parse_decimal(required("apr")?)?;
            if balance < Decimal::ZERO || minimum_payment < Decimal::ZERO || apr < Decimal::ZERO {
                return Err(CoreError::InvalidInput(
                    "debt values cannot be negative".to_owned(),
                ));
            }
            Ok(Debt {
                id: debt
                    .get("id")
                    .and_then(Value::as_str)
                    .unwrap_or_default()
                    .to_owned(),
                balance: round_money(balance),
                apr,
                minimum_payment: round_money(minimum_payment),
            })
        })
        .collect()
}

fn ordered_indices(debts: &[Debt], strategy: Strategy) -> Vec<usize> {
    let mut indices = (0..debts.len()).collect::<Vec<_>>();
    indices.sort_by(|left, right| {
        let ordering = match strategy {
            Strategy::Avalanche => debts[*right]
                .apr
                .cmp(&debts[*left].apr)
                .then_with(|| debts[*left].balance.cmp(&debts[*right].balance)),
            Strategy::Snowball => debts[*left]
                .balance
                .cmp(&debts[*right].balance)
                .then_with(|| debts[*right].apr.cmp(&debts[*left].apr)),
        };
        ordering.then_with(|| debts[*left].id.cmp(&debts[*right].id))
    });
    indices
}

fn simulate(debts: &[Debt], extra_payment: Decimal, strategy: Strategy) -> Simulation {
    let mut balances = debts.iter().map(|debt| debt.balance).collect::<Vec<_>>();
    let minimums = debts
        .iter()
        .map(|debt| debt.minimum_payment)
        .collect::<Vec<_>>();
    let order = ordered_indices(debts, strategy);
    let monthly_budget = minimums.iter().copied().sum::<Decimal>() + extra_payment;
    let mut interest_total = Decimal::ZERO;
    let mut paid_total = Decimal::ZERO;

    for month in 1..=MAX_MONTHS {
        if balances.iter().all(|balance| balance.is_zero()) {
            return Simulation {
                months: month - 1,
                interest: round_money(interest_total),
                paid: round_money(paid_total),
                unpaid_balance: Decimal::ZERO,
                max_months_reached: false,
            };
        }

        for (index, debt) in debts.iter().enumerate() {
            if balances[index].is_zero() {
                continue;
            }
            let interest = round_money(balances[index] * debt.apr / Decimal::from(1200));
            balances[index] += interest;
            interest_total += interest;
        }

        let mut remaining_budget = monthly_budget;
        for index in 0..debts.len() {
            if balances[index].is_zero() || remaining_budget.is_zero() {
                continue;
            }
            let payment = minimums[index].min(balances[index]).min(remaining_budget);
            balances[index] = round_money(balances[index] - payment);
            remaining_budget -= payment;
            paid_total += payment;
        }
        for index in &order {
            if balances[*index].is_zero() || remaining_budget.is_zero() {
                continue;
            }
            let payment = balances[*index].min(remaining_budget);
            balances[*index] = round_money(balances[*index] - payment);
            remaining_budget -= payment;
            paid_total += payment;
        }

        if balances.iter().all(|balance| balance.is_zero()) {
            return Simulation {
                months: month,
                interest: round_money(interest_total),
                paid: round_money(paid_total),
                unpaid_balance: Decimal::ZERO,
                max_months_reached: false,
            };
        }
    }

    let unpaid_balance = round_money(balances.iter().copied().sum());
    Simulation {
        months: MAX_MONTHS,
        interest: round_money(interest_total),
        paid: round_money(paid_total),
        unpaid_balance,
        max_months_reached: unpaid_balance > Decimal::ZERO,
    }
}

fn strategy_result(
    debts: &[Debt],
    extra_payment: Decimal,
    strategy: Strategy,
    baseline: &Simulation,
) -> Value {
    let accelerated = simulate(debts, extra_payment, strategy);
    json!({
        "monthsToPayoff": accelerated.months,
        "totalInterestPaid": format_money(accelerated.interest),
        "totalPaid": format_money(accelerated.paid),
        "baselineMonths": baseline.months,
        "baselineInterest": format_money(baseline.interest),
        "interestSaved": format_money((baseline.interest - accelerated.interest).max(Decimal::ZERO)),
        "monthsSaved": baseline.months.saturating_sub(accelerated.months),
        "maxMonthsReached": accelerated.max_months_reached,
        "unpaidBalanceAtCap": format_money(accelerated.unpaid_balance),
        "baselineMaxMonthsReached": baseline.max_months_reached,
        "baselineUnpaidBalanceAtCap": format_money(baseline.unpaid_balance)
    })
}

pub fn simulate_debt_payoff(input: &Value) -> CoreResult<Value> {
    let debts = parse_debts(input)?;
    let extra_payment = input
        .get("extraMonthlyPayment")
        .map(parse_decimal)
        .transpose()?
        .unwrap_or(Decimal::ZERO);
    if extra_payment < Decimal::ZERO {
        return Err(CoreError::InvalidInput(
            "extra payment cannot be negative".to_owned(),
        ));
    }
    let baseline = simulate(&debts, Decimal::ZERO, Strategy::Avalanche);
    let avalanche = strategy_result(&debts, extra_payment, Strategy::Avalanche, &baseline);
    let snowball = strategy_result(&debts, extra_payment, Strategy::Snowball, &baseline);
    Ok(json!({
        "avalanche": avalanche,
        "snowball": snowball
    }))
}
