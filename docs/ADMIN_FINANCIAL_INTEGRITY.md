# Cenexa Systems — Administrative Financial Integrity Specification

## Overview
This document outlines the strict financial calculation, ledger recording, and precision rules governing the Cenexa Admin Portal across Web Development and Digital Marketing divisions.

---

## 1. Fixed-Precision Decimal Arithmetic
- **Currency Standard**: All monetary values are handled in Indian Rupees (INR / ₹) with precision tracked in exact paise (2 decimal places / cents representation: 1 INR = 100 paise).
- **Rounding Rule**: Standard half-up rounding (`ROUND_HALF_UP`) is applied only upon final invoice total calculation, never on intermediate subtotal line-item evaluations.
- **Database Storage**: Stored as `NUMERIC(14, 2)` or `BIGINT` in paise to eliminate floating-point rounding drifts.

---

## 2. Division Reconciliation Formula
The portal enforces strict mathematical reconciliation across all executive and sub-module screens:

$$\text{Combined Total} = \text{Web Development Total} + \text{Digital Marketing Total}$$

For every KPI, monthly bar/donut point, and table row:
- `Total Revenue` (Combined) = `Web Dev Revenue` + `Digital Mkt Revenue`
- `Collections` (Combined) = `Web Dev Collections` + `Digital Mkt Collections`
- `Outstanding` (Combined) = `Web Dev Outstanding` + `Digital Mkt Outstanding`
- `Total Expenses` (Combined) = `Web Dev Direct Expenses` + `Digital Mkt Direct Expenses` + `Shared Overhead`
- `Net Profit` = `Total Revenue` - `Total Expenses`

---

## 3. Sequential Invoice Numbering & Gap Prevention
- Invoices follow the atomic format `CNX-YYYY-NNNN` (e.g. `INV-2026-0101`).
- Generation is handled via PostgreSQL atomic sequence counters with serial locks to guarantee zero numbering gaps during concurrent invoice drafts.
- Invoices cannot be physically deleted once issued (`POSTED`). Voided invoices receive `CANCELLED` status with credit note generation to preserve the GST audit trail.

---

## 4. Advance Payments vs. Revenue Recognition
- **Advance Invoices**: Monies received before milestone completion are classified as **Advance Liabilities** (`Advances Received`), not recognized revenue.
- **Milestone Recognition**: Revenue is credited to division books only upon client sign-off on the deliverable milestone (e.g. UI Design Approval, Beta Deployment, Ad Campaign Launch).
- **Client Digital Ad Spend**: Client media funds (Meta/Google ad spend) are held in escrow/pass-through accounts and are never recognized as agency service revenue. Agency revenue is strictly the management fee or performance percentage retainer.

---

## 5. Partial Payments & Credit/EMI Allocation
- When a customer submits a partial payment, the amount is allocated to the oldest outstanding invoice (`FIFO` allocation) unless explicitly tagged with an invoice reference.
- Overdue interest and late payment fees are tracked in separate penalty sub-ledgers.
- Outstanding ageing is grouped into 4 strict buckets:
  1. `0–30 Days`: Current / Normal credit terms
  2. `31–60 Days`: Attention / First follow-up
  3. `61–90 Days`: High risk / Escalation notice
  4. `90+ Days`: Critical / Service suspension warning

---

## 6. Audit Trail & Immutability
- Every financial write operation (invoice generation, payment receipt, expense logging, credit note, refund) triggers an automated entry in `public.audit_logs`.
- Database triggers strictly prohibit `UPDATE` or `DELETE` on `audit_logs` and `security_events`.
- Financial records are reproducible at any point in time by replaying historical transaction events.
