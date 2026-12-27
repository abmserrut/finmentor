# FinMentor Canonical Financial Specification

- **Version:** `1.0.0`
- **Status:** Normative specification for TypeScript (`src/services/*`), Rust (`finmentor-core`), and Python (`services/api`)
- **Contract Fixtures:** `packages/contracts/golden-fixtures.json` (`schemaVersion: "1.0.0"`)
- **Scope:** Deterministic arithmetic only. LLMs never perform financial math.

---

## 1. Monetary Representation & Rounding Policy

### 1.1 Internal & Wire Representations
- **Minor Units (`cents`):** All deterministic cores represent currency values as signed 64-bit integer minor units (`cents`, scale `10^-2` of the currency unit) or fixed-point `Decimal` (`rust_decimal::Decimal` / Python `decimal.Decimal`).
- **JSON Contract Format:** Cross-runtime contracts serialize exact monetary amounts as base-10 decimal strings with two fractional digits (e.g., `"1234.56"`, `"-45.50"`, `"0.00"`), optionally paired with integer `cents` (`123456`).
- **Supported Currencies:** `USD`, `EUR`, `MXN`, `COP`, `BRL`, `ARS`, `UYU`, `CLP`, `PEN`, `GBP`. Zero-decimal display currencies (`COP`, `CLP`) retain scale `2` internally in contracts and round to whole units only at presentation formatting time.
- **No Uncontrolled Binary Float Drift:** Intermediate accumulations across monthly loops (e.g., debt amortization, payroll withholding splits) MUST NOT accumulate unrounded IEEE-754 binary floats without rounding to cents at each contractual boundary.

### 1.2 Rounding Rule (`HALF_UP`)
- **Canonical Rule:** Round to 2 decimal places (`1 cent`) using **Round Half Away From Zero (`HALF_UP`)**:
  - `round_cents(0.005) = 0.01`
  - `round_cents(-0.005) = -0.01`
  - Negative zero (`-0.00`) MUST normalize to `0.00`.
- **Inverse Solver Tolerance:** Numerical inverse calculations (`Net -> Gross` payroll solving) MUST converge within `<= 0.01` (`1 cent`) of the forward calculation (`Gross -> Net`).

---

## 2. Local Calendar Dates, Normalization & Budget Periods

### 2.1 Canonical Date Format (`YYYY-MM-DD`)
- Every persisted transaction date MUST be a local calendar date in `YYYY-MM-DD` format.
- **Prohibition of UTC Date Shifts:**
  - Recording "today" MUST read local calendar components (`getFullYear()`, `getMonth() + 1`, `getDate()`). Calling `new Date().toISOString().slice(0, 10)` is **forbidden** because negative-offset timezones (e.g., `America/Panama`, `UTC-5`) shift to the next calendar day after `19:00` local time.
  - Converting `Date` objects returned by spreadsheet parsers (e.g., `read-excel-file`) MUST read local calendar components (`getFullYear()`, `getMonth() + 1`, `getDate()`), NEVER `getUTCFullYear()` / `getUTCMonth()` / `getUTCDate()`.
  - ISO timestamps with explicit offsets (e.g., `2026-12-13T23:30:00-05:00`) MUST preserve the date in the timestamp's stated local offset (`2026-12-13`), not convert to UTC (`2026-12-14`).

### 2.2 Date String Normalization & Duplicate Fingerprinting
- `normalizeLocalDate(raw, orderHint)`:
  - `YYYY-MM-DD` or `YYYY/M/D` -> zero-padded `YYYY-MM-DD` after validating calendar bounds (rejecting invalid days such as `2026-02-30`).
  - `DD/MM/YYYY` or `DD-MM-YYYY` (or `MM/DD/YYYY` when `orderHint = 'mdy'` and both parts `<= 12`):
    - If first token `> 12` and second `<= 12` (e.g., `13/12/2026`), parse unambiguously as `DD/MM/YYYY` -> `2026-12-13`.
    - If second token `> 12` and first `<= 12` (e.g., `12/28/2026`), parse unambiguously as `MM/DD/YYYY` -> `2026-12-28`.
    - If both tokens `<= 12`, resolve using `orderHint` (`'dmy'` default for `es-*` regions; `'mdy'` for `en-US`).
- **Deduplication Fingerprint:**
  `fingerprint = "{normalized_YYYY_MM_DD}|{type}|{abs_amount_2dp}|{normalized_description}"`
  where `normalized_description` trims whitespace, strips leading spreadsheet formula escape `'`, collapses internal whitespace to single spaces, and lowercases. Importing `"13/12/2026"` against an existing `"2026-12-13"` entry with identical type, amount, and description MUST match as a duplicate using occurrence-count (multiset) matching.

### 2.3 Period Filtering (`YYYY-MM`) in `computeBudgetSummary`
- **Period Contract:** `computeBudgetSummary(state, period?)` defaults to the current local `YYYY-MM` from `getCurrentLocalPeriod()`. A requested period MUST be canonical `YYYY-MM` (e.g., `"2026-11"`); the explicit value `'all'` opts into the complete transaction history.
- **Strict Window Filtering:** For a `YYYY-MM` period, only transactions where `tx.date.startsWith(period)` (exact `YYYY-MM` prefix match) are included in monthly `txIncome` and monthly category totals (`housingUtilities`, `groceries`, `essentialCommute`, `onDemandMobility`, `healthWellness`, `funFund`, `microLeaks`, `debtPayments`, `businessExpenses`, `recordedSavings`, `txSubscriptions`). The explicit `'all'` option is for deliberate historical aggregation and MUST NOT be used for monthly dashboard KPIs or `buildAnonymizedSummary`.
- **Income Reconciliation Rule:**
  - `baseSalaryMonthly = (profile.mode === 'launchpad') ? 0 : normalizeToMonthly(profile.incomePerCycle, profile.payCycle)`
  - `txIncome = sum(tx.amount for tx in periodTxs if tx.type === 'income')`
  - `monthlyIncome = baseSalaryMonthly > 0 ? max(baseSalaryMonthly, txIncome) : txIncome`
- **Separation from All-Time Totals:** Historical multi-month totals MUST live in a separate function/output (`computeAllTimeSummary`) and MUST NEVER be labeled as monthly KPIs or sent as monthly aggregates in `buildAnonymizedSummary`.
- **UI Default Period Selection:** Default to the current local `YYYY-MM`; if no transactions exist in the current month, select the most recent `YYYY-MM` present in `transactions`. Demo transaction dates are relative to the current local month.

---

## 3. Regional Numeric Amount Parser

### 3.1 Supported Modes
`parseNumericAmount(raw, mode)` accepts `mode in {'auto', 'dot_decimal', 'comma_decimal'}`:
1. Strip currency labels, spaces, and non-numeric characters outside `[0-9.,\-()]`. Reject empty strings (`NaN` / `null`).
2. Detect negativity: leading `-` or enclosing parentheses `(...)` (e.g., `"(45.50)"` -> `-45.50`, `"-12,50"` -> `-12.50`). Reject conflicting or malformed signs.

### 3.2 Disambiguation Rules
- **Mode `dot_decimal` (`.` decimal, `,` thousands):**
  - `,` is valid only as 3-digit thousands grouping (`^\d{1,3}(,\d{3})*(\.\d+)?$` or ungrouped digits before `.`).
  - Examples: `"1,234.56" -> 1234.56`, `"1,234" -> 1234`, `"12,500" -> 12500`, `"(45.50)" -> -45.50`, `"1.234" -> 1.234`.
  - Strings violating `dot_decimal` grouping (e.g., `"-12,50"` or `"1.234,56"`, where `,` has 2 trailing digits) MUST be rejected (`NaN` / `null`) rather than silently shifting magnitude by 100x.
- **Mode `comma_decimal` (`,` decimal, `.` thousands):**
  - `.` is valid only as 3-digit thousands grouping (`^\d{1,3}(\.\d{3})*(,\d+)?$` or ungrouped digits before `,`).
  - Examples: `"1.234,56" -> 1234.56`, `"1.234" -> 1234`, `"-12,50" -> -12.50`, `"1,234" -> 1.234`, `"12,500" -> 12.50`.
  - Strings violating `comma_decimal` grouping (e.g., `"1,234.56"` or `"(45.50)"`, where `.` has 2 trailing digits) MUST be rejected (`NaN` / `null`) to prevent silent 100x scaling errors.
- **Mode `auto` (safe heuristic):**
  - **Both `.` and `,` present:** The **last** separator is the decimal point provided its preceding separator matches 3-digit grouping; the earlier separator is stripped as thousands (`"1,234.56" -> 1234.56`, `"1.234,56" -> 1234.56`).
  - **Only `,` present:**
    - Multiple commas (`"1,234,567"`): thousands -> `1234567`.
    - Single comma followed by **exactly 3 digits** (`"1,234"`, `"12,500"`): thousands -> `1234`, `12500`.
    - Single comma followed by **1 or 2 digits** (`"-12,50"`, `"9,5"`): decimal -> `-12.50`, `9.50`.
  - **Only `.` present:**
    - Multiple dots (`"1.234.567"`): thousands -> `1234567`.
    - Single dot followed by **exactly 3 digits** with integer part (`"1.234"`, `"12.500"`): thousands -> `1234`, `12500`.
    - Single dot followed by **1 or 2 digits** (`"(45.50)"`, `"3.5"`): decimal -> `-45.50`, `3.50`.

---

## 4. Payroll & Tax Engine (Panama & Global Presets)

### 4.1 Pay Cycle Normalization
| `payCycle` | `cyclesPerMonth` | Monthly Normalization (`normalizeToMonthly`) |
|---|---:|---|
| `quincenal` | `2` | `amount * 2` |
| `biweekly` | `26 / 12` | `(amount * 26) / 12` |
| `monthly_12` | `1` | `amount` |
| `monthly_14` | `14 / 12` | `(amount * 14) / 12` |

Let `singleMonthGross = (payCycle === 'monthly_14') ? grossMonthly * (12 / 14) : grossMonthly`.
Let `annualPaymentsCount in {12, 13, 14}` (`getEffectiveAnnualPayments(config)`).

### 4.2 Canonical Flat-Rate Withholding (All Presets Outside Panama)
Applies whenever `useProgressivePanamaIsr === false` or `countryCode !== 'PA'`:
1. **Single Annualization (Fixes 13/14-Pay Double-Multiplication Bug):**
   $$\text{annualTaxableBase} = \text{singleMonthGross} \times \text{annualPaymentsCount}$$
   $$\text{annualIncomeTax} = \text{annualTaxableBase} \times \frac{\text{flatIncomeTaxPct}}{100}$$
   $$\text{taxPerEquivalentMonth} = \frac{\text{annualIncomeTax}}{\text{annualPaymentsCount}}$$
   $$\text{incomeTaxMonthly} = \text{taxPerEquivalentMonth} \times \begin{cases} \frac{14}{12}, & \text{if } \text{payCycle} = \text{monthly\_14} \\ 1, & \text{otherwise} \end{cases}$$
   $$\text{incomeTaxPerCycle} = \frac{\text{incomeTaxMonthly}}{\text{cyclesPerMonth}}$$
   - **Worked Verification (`2000` per pay, `monthly_14`, `14` pays, `15%` flat tax):**
     - `annualTaxableBase = 2000 * 14 = 28000.00`
     - `annualIncomeTax = 28000 * 0.15 = 4200.00` (NEVER `4900.00`)
     - `incomeTaxPerCycle = 4200 / 14 = 300.00` (exact `15%` of `2000`)
     - `incomeTaxMonthly = 4200 / 12 = 350.00` (`350 * 12 = 4200`)
2. **Social Security & Secondary Rate:**
   - `socialSecurityMonthly = grossMonthly * (socialSecurityPct / 100)`
   - `educationalInsuranceMonthly = grossMonthly * (educationalInsurancePct / 100)`
   - Outside Panama, `thirteenthSocialSecurityPct = 0` and `useProgressivePanamaIsr = false` MUST always be enforced.

### 4.3 Panama Salaried Reference Math (Versioned Table: `PA-2025-v1`)
Subject to external legal/tax review; references `Ley 462 de 2025` / `Art. 700 Fiscal Code`:
- **Regular Payroll Deductions (Monthly Equivalent):**
  - Social Security (CSS): `9.75%` of gross (`socialSecurityMonthly = gross * 0.0975`)
  - Educational Insurance (Seguro Educativo): `1.25%` of gross (`educationalInsuranceMonthly = gross * 0.0125`)
  - CSS & Educational Insurance are **not** deducted from the salaried ISR taxable base.
- **Progressive Annual ISR (`computePanamaAnnualIsr`, 13-payment base by default):**
  - `annualTaxableBase = singleMonthGross * annualPaymentsCount`
  - Bracket `0%`: `annualTaxableBase <= 11,000.00` -> `annualTax = 0.00`
  - Bracket `15%`: `11,000.00 < annualTaxableBase <= 50,000.00` -> `annualTax = (annualTaxableBase - 11,000.00) * 0.15`
  - Bracket `25%`: `annualTaxableBase > 50,000.00` -> `annualTax = 5,850.00 + (annualTaxableBase - 50,000.00) * 0.25`
  - Monthly ISR withholding: `incomeTaxMonthly = annualTax / annualPaymentsCount`
- **13th Month (`Décimo Tercer Mes`):**
  - Paid in 3 installments (`April`, `August`, `December`), each `1/3` of `singleMonthGross`.
  - CSS on 13th month: `7.25%` (`annualCss = round_cents(singleMonthGross * 0.0725)`).
  - Educational Insurance on 13th month: **strictly exempt (`0.00`)**.
  - ISR share on 13th month (when `annualPaymentsCount === 13`): `round_cents(annualIsr / 13)`.

### 4.4 Extra Deductions, Capping & Inverse Solver (`Net -> Gross`)
- **Extra Deductions:** Sum `fixed` monthly amounts + `percent` (`grossMonthly * value / 100`).
- **Overflow Capping:** If `rawTotalDeductionsMonthly > grossMonthly`, set `deductionsCapped = true`, `overflowMonthly = round_cents(rawTotalDeductionsMonthly - grossMonthly)`, `totalDeductionsMonthly = grossMonthly`, and `netMonthly = 0.00`.
- **Inverse Solver:** Monotonic binary search over `[0, 1e9]` with `+-0.02` cent neighborhood refinement; returns `isReachable = false` if percentage deductions sum to `>= 100%` (or effective bracket leaves target net unattainable).

---

## 5. Budget Ratios, Gig Economy, Debt Amortization & Investment Ladder

### 5.1 Budget Summary & Hybrid Commute
- **Monthly Income (Base vs. Extra):**
  - `salaryTxIncome = sum(t.amount for t in periodTransactions if t.type == 'income' and t.incomeKind != 'extra')`
  - `extraTxIncome = sum(t.amount for t in periodTransactions if t.type == 'income' and t.incomeKind == 'extra')`
  - For `launchpad` mode (`baseSalaryMonthly == 0`), `monthlyIncome = salaryTxIncome + extraTxIncome`.
  - Otherwise `monthlyIncome = max(baseSalaryMonthly, salaryTxIncome) + extraTxIncome` so extra income adds cleanly while a manually logged paycheck does not double-count base salary. Extraordinary income is never auto-promoted to recurring.
- **Essentials Total:** `essentialsTotal = housingUtilities + groceries + essentialCommute`
  - Essential weekday transit (`commute_essential`) stays protected inside Essentials; on-demand rides/delivery (`commute_ondemand`) stay separate.
- **Subscriptions Rotation:**
  - `activeSubscriptionsMonthly = sum(s.monthlyCost for s in subscriptions if s.activeInRotation)`
  - `pausedSubscriptionsMonthly = sum(s.monthlyCost for s in subscriptions if not s.activeInRotation)`
  - `reclaimedSubscriptionsAnnual = pausedSubscriptionsMonthly * 12`
  - If `subscriptions.length === 0`, fall back to period transactions in `subscriptions` category.
  - Deleting a subscription removes it from active lists and future projections without deleting historical transactions.
- **Freelancer Tax Reserve:** When `profile.mode === 'freelancer'`, `taxReserveRecommended = max(0, (monthlyIncome - businessExpenses) * (businessTaxReserveRate / 100))`, else `0`.
- **Net Monthly Cashflow:** `netMonthlyCashflow = monthlyIncome - totalOutflows - taxReserveRecommended`.
- **Emergency Buffer & Runway:**
  - Essential expense data is available only when `essentialsTotal > 0`.
  - `emergencyBaseline = essentialsTotal + healthWellness * 0.5` when `essentialsTotal > 0`; otherwise `null`.
  - `emergencyMonthsCovered = profile.liquidSavings / emergencyBaseline` when `emergencyBaseline !== null`; otherwise `null`.
  - `survivalRunwayWeeks = profile.liquidSavings / (essentialsTotal / 4.33)` when `essentialsTotal > 0`; otherwise `null`.
  - `null` means missing or insufficient essential expense data (never zero or an artificial `/ 1` estimate). Valid expenses with zero savings return `0`.

### 5.2 Gig Economy Net Earnings (`computeGigNetEarnings`)
- Clamp `platformFeePct` to `[0, 80]`.
- `platformFees = grossMonthly * (clampedFeePct / 100)`
- `operatingCosts = max(0, fuelMonthly) + max(0, maintenanceMonthly)`
- `netBeforeTax = grossMonthly - platformFees - operatingCosts` (may be negative when costs exceed gross).
- `realMarginPct = grossMonthly > 0 ? (netBeforeTax / grossMonthly) * 100 : 0`

### 5.3 Debt Amortization (`simulateDebtPayoff`, 360-Month Horizon)
- **Strategies:**
  - `avalanche`: sort active debts (`balance > 0.01`) by descending `apr` (tie-break: ascending `balance`).
  - `snowball`: sort active debts (`balance > 0.01`) by ascending `balance` (tie-break: descending `apr`).
- **Monthly Step (`month = 1 .. 360`):**
  1. Accrue monthly interest per active debt and round to cents (`HALF_UP`):
     `monthlyInterest = round_cents(balance * (apr / 100) / 12)`; `balance += monthlyInterest`; `totalInterest += monthlyInterest`.
  2. Initialize `pool = max(0, extraMonthlyPayment)`. Pay `min(balance, minPayment)` on each active debt; any already-paid debt or unused remainder of `minPayment` adds to `pool`.
  3. Apply remaining `pool` sequentially along the strategy-sorted active debts (`extraPay = min(balance, pool)`).
- **Explicit 360-Month Unsettled Flag:**
  - If any debt still has `balance > 0.01` after month `360`, return:
    - `monthsToPayoff = 360`
    - `maxMonthsReached = true`
    - `unpaidBalanceAtCap = round_cents(sum(max(0, d.balance)))`
  - Otherwise `maxMonthsReached = false` and `unpaidBalanceAtCap = 0.00`.

### 5.4 Investment Ladder & Stage 3 Lock (`computeInvestmentLadder`)
- `highInterestDebtTotal = sum(d.balance for d in debts if d.apr >= 12 && d.balance > 0)`
- `emergencyMonths = profile.liquidSavings / monthlyEssentials` when `monthlyEssentials > 0`; otherwise `null`.
- When `emergencyMonths` is `null`, Stages 2, 3, and 4 MUST remain locked.
- **Stage Unlock Conditions:**
  - Stage 1 (`unlocked = true`): complete when `highInterestDebtTotal < 50 && emergencyMonths !== null && emergencyMonths >= 1`
  - Stage 2 (`unlocked = stage1Complete`): complete when `stage1Complete && emergencyMonths !== null && emergencyMonths >= 3`
  - Stage 3 (`unlocked = stage2Complete && profile.mode !== 'launchpad'`): locked whenever high-APR debt (`>= 12%`) or `< 3` months emergency buffer remains.
  - Stage 4 (`unlocked = stage2Complete && emergencyMonths !== null && emergencyMonths >= 6 && profile.mode !== 'senior' && profile.mode !== 'launchpad'`).
- **20-Year Fee Drag Benchmark:** Compare 20-year monthly compounding at `7.95%` (`8% - 0.05%` index ETF) vs `6.00%` (`8% - 2.00%` retail bank fund).
- **Bitcoin Satellite Cap:** `btcSatelliteMaxAmount = round(liquidSavings * 0.05)`, `btcStressTestLoss50Pct = round(btcSatelliteMaxAmount * 0.5)`.
