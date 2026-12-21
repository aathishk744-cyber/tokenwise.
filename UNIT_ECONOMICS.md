# Unit Economics

## Status
This document defines a measurement framework. It does not claim actual revenue, margins, customer acquisition cost, or validated savings.

## Core equations
### Estimated customer savings
`monthly_savings = baseline_monthly_cost - optimized_monthly_cost`

`annualized_savings = monthly_savings * 12`

These are estimates based on entered workload assumptions and the application's catalogue. Because current catalogue prices are illustrative, savings are illustrative too.

### Gross margin (when paid usage exists)
`gross_margin = (revenue - variable_costs) / revenue`

Variable costs should include inference/API costs, hosting, database usage, email delivery, payment fees, and other usage-linked costs.

### Customer acquisition cost
`CAC = attributable_sales_and_marketing_spend / new_paying_customers`

### Payback period
`payback_months = CAC / monthly_gross_profit_per_customer`

## Costs to measure
- Gemini API usage for extraction
- Hosting and compute
- Supabase database and authentication
- Email provider fees, if email is added
- Payment processing, if monetization is added
- Support and operational time

## Required instrumentation
Track actual API calls and token usage, infrastructure bills, conversion events, retention, and paid revenue before reporting unit economics.

## Guardrails
Do not present hypothetical savings as realized savings. Do not claim positive unit economics until costs and revenue have been measured over a defined period.
