# 06 — Refunds & Invoice Corrections (Priority Module B)

## 1. Current Architecture & Controls
- **Database RPCs (`20261203000004`, `20261203000008`, `20261204000001`, `20261204000002`):**
  - `process_refund_atomic(p_invoice_id, p_amount_paise, p_refund_mode, p_reason, p_payment_id)`: Locks `invoices` row (`FOR UPDATE`), validates `p_amount_paise > 0` and `<= paid_paise` (and optional `p_payment_id`), inserts `refunds` (`RFD-000001`), updates `refunded_paise` & `refund_status` (`PARTIALLY_REFUNDED`/`FULLY_REFUNDED`), reduces `paid_paise`, recomputes `balance_paise`, sets `invoices.status = 'REFUNDED'` (if `v_paid = 0`) or `'PART_PAID'`, and automatically inserts `REVERSAL_ADJUSTMENT` rows in `referral_commissions` proportionally.
  - `process_advance_refund_atomic(p_advance_id, p_amount_paise, p_refund_mode, p_reason)`: Refunds unallocated `advance_orders.received_paise` atomically.
  - `reverse_payment_atomic(p_payment_id, p_reason)`: Reverses an erroneously recorded payment without creating a cash refund.
  - `cancel_invoice_atomic(p_invoice_id)`: Locks `invoices` row, rejects if `paid_paise > 0` or `advance_applied_paise > 0`, sets `status = 'CANCELLED'`, `balance_paise = 0`, and releases `billing_occurrences` back to `'ELIGIBLE'`.
- **UI & Server Actions:**
  - `src/lib/data/refunds.ts` (`getRefunds`, `createRefund`, `createAdvanceRefund`, `reversePaymentEntry`)
  - `src/lib/pdf/credit-note-pdf.ts` & `/api/admin/refunds/[id]/pdf` (Credit Note / Refund Voucher PDF)
  - `src/app/admin/finance/invoices/page.tsx` (**Cancel Unpaid Invoice** action button)
  - `src/app/admin/finance/refunds/page.tsx` (`INVOICE_REFUND` with payment selector & refundable cap, `ADVANCE_REFUND`, `PAYMENT_REVERSAL`, PDF download link, search/mode/date filters).

## 2. Remediations Implemented & Verified (`verify-modules-1-3.mjs`)
1. **Credit Note / Refund Voucher PDF:** `/api/admin/refunds/[id]/pdf` renders single-page PDF via `generateCreditNotePdf`; visually verified (`test-credit-note.pdf`).
2. **Unpaid Invoice Cancellation UI:** `invoices/page.tsx` exposes `Cancel Unpaid Invoice` (`XCircle`) calling `cancelInvoice(inv.id)` when `paidPaise === 0`.
3. **Distinct Refund Status & Payment Linkage:** `invoices.refunded_paise` + `refund_status` (`NONE|PARTIALLY_REFUNDED|FULLY_REFUNDED`) and `refunds.payment_id` / `advance_order_id` / `refund_type`.
4. **Automatic Referral Commission Reversal:** Verified in `verify-modules-1-3.mjs` (`₹10,000` refund on `₹50,000` invoice automatically reversed `₹2,000` commission).
5. **Direct Advance Refunds & Payment Reversals:** `process_advance_refund_atomic` (fixed column names in `20261204000002`) and `reverse_payment_atomic` wired into `refunds/page.tsx`.
6. **Refund Dashboard Filters & Guards:** Search, mode, and date-range filters plus client-side refundable cap validation.

## 3. Acceptance Test Cases (Priority B)

| Test ID | Objective | Prerequisite & Nav | Steps & Expected Result | Status |
|---|---|---|---|---|
| **RFD-01** | Full Refund of Paid Invoice | Paid `₹10,000` invoice (`INV-TEST-02`) -> `/admin/finance/refunds` | Click `Issue Refund / Credit Note` -> Select `INV-TEST-02`, `₹10,000`, `BANK_TRANSFER`, reason -> Submit. `refunds` row `RFD-...` created; `invoices.paid_paise=0`, `status='REFUNDED'`; `dashboard-metrics.ts` deducts `₹10,000` from net collections/P&L. | **IMPLEMENTED** |
| **RFD-02** | Partial Refund Validation & Balance | Paid `₹10,000` invoice -> Issue `₹3,000` refund | `paid_paise` becomes `₹7,000`, `balance_paise` becomes `₹3,000`, `status='PART_PAID'`. | **IMPLEMENTED** |
| **RFD-03** | Over-Refund & Zero-Paid Rejection | Unpaid `₹10,000` invoice (`paid_paise=0`) or `₹15,000` refund on `₹10,000` paid | `process_refund_atomic` raises `'Refund exceeds collected amount'`; `0` refund rows inserted. **Negative:** Invalid amount `<= 0` rejected by Zod & RPC. | **IMPLEMENTED** |
| **RFD-04** | Concurrent Refund Race Protection | Two simultaneous `₹8,000` refund requests on `₹10,000` paid invoice | `SELECT ... FOR UPDATE` serializes; first succeeds (`paid_paise=2000`), second fails `'Refund exceeds collected amount'`. | **IMPLEMENTED** |
| **RFD-05** | Unpaid Invoice Cancellation & Occurrence Release | Unpaid `PENDING` invoice in `/admin/finance/invoices` | Click **Cancel Unpaid Invoice** -> `status='CANCELLED'`, `0` refunds created, occurrence returns to `'ELIGIBLE'`. | **IMPLEMENTED** (Local) |
| **RFD-06** | Download Credit Note / Refund Voucher PDF | Processed `RFD-...` row in `/admin/finance/refunds` | Click download Credit Note / Refund Voucher PDF (`/api/admin/refunds/[id]/pdf`). | **IMPLEMENTED** (Local; PDF visually verified) |
| **RFD-07** | Automatic Referral Reversal on Refund | Paid invoice with `referral_commissions` accrual -> Issue refund | Referral partner `balance_paise` reduced automatically by `REVERSAL_ADJUSTMENT`. | **IMPLEMENTED** (Local; verified in `verify-modules-1-3.mjs`) |
