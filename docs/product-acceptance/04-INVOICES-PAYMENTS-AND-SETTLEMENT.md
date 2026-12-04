# 04 — Invoices, Payments & Settlement

## 1. Invoice Creation & Management (`/admin/finance/invoices/new`, `/admin/finance/invoices`)
- **Creation:** Customer search/autofill, Project/Agreement/Billing Occurrence import, mixed timelines (`ONE_TIME`, `WEEKLY`, `MONTHLY`, `YEARLY`), flat/percentage & line/invoice discounts, GST (`INTRA_STATE` CGST+SGST / `INTER_STATE` IGST) or non-GST, Save Draft / Preview / Issue (`PENDING`), Duplicate into Draft.
- **PDF (`/api/admin/invoices/[id]/pdf`):** Multi-page A4 PDF (`invoice-pdf.ts`) using immutable `companySnapshot` & `customerSnapshot` (visually verified across 2+ pages).
- **List & Drill-Down (`/admin/finance/invoices`):** Expandable row details (line items, GST breakup, payments), **Download PDF**, **Print/Preview**, **Issue Draft** (`issueDraftInvoice`), **Duplicate into Draft** (`duplicateInvoiceToDraft`), and **Cancel Unpaid Invoice** (`cancel_invoice_atomic`).
- **Batch 2 Verification (`verify-batch2.mjs`):** Concurrent occurrence invoicing (1 idempotent invoice), ₹60k Advance + ₹20k allocation + ₹25k Bank + ₹15k UPI (3 receipts, ₹0 balance), ₹75k Credit 3-part settlement (same invoice number), ₹60k EMI concurrent invoicing + Consolidated Statement PDF, and multi-page Invoice PDF all passed.

## 2. Payments, Advances, Credit & EMI
- **Payments (`/admin/finance/payments`):** `record_payment_atomic` supports Cash, Card, UPI/QR, Bank Transfer, Cheque, and split payments with `idempotency_key`.
- **Advances (`/admin/finance/advances`):** `advance_orders` + `advance_instalments`, `settle_advance_instalment_atomic`, `allocate_advance_to_invoice_atomic`.
- **Credit (`/admin/finance/credit-emi`):** `CREDIT` invoices retain original invoice number across multiple partial payments (`CREDIT_INSTALLMENT`), tracked in `0-30`, `31-60`, `61-90`, `90+` ageing buckets.
- **EMI (`/admin/finance/credit-emi` & `/api/admin/emi/[id]/consolidated-pdf`):** Calculator, exact paise rounding, persistent instalments, `generate_emi_instalment_invoice_atomic` (`1` unique invoice per instalment), `recordEmiInstalmentCollection`, and non-duplicate Consolidated EMI Settlement Statement PDF (local, uncommitted).

## 3. Acceptance Cases
| Test ID | Objective | Navigation & Action | Expected Result & Status |
|---|---|---|---|
| **INV-01** | Issue mixed-timeline GST invoice + PDF | `/admin/finance/invoices/new` -> Issue -> Download PDF | `PENDING` invoice + multi-page PDF with snapshots. **IMPLEMENTED** |
| **PAY-01** | Split payment settlement | `/admin/finance/payments` -> Cash + UPI_QR | `paid_paise` updated atomically; `balance_paise=0` -> `PAID`. **IMPLEMENTED** |
| **ADV-01** | Advance collection & invoice allocation | `/admin/finance/advances` -> Settle -> Allocate | Advance settled; invoice balance reduced without double-count. **IMPLEMENTED** |
| **EMI-01** | ₹60,000 EMI + 5 invoices + Consolidated PDF | `/admin/finance/credit-emi` -> Create -> Invoice -> Collect -> Statement | 5 unique invoices; Consolidated Statement PDF unlocked on settlement. **IMPLEMENTED** (Local) |

---

## Part 1 Remediation Additions (`RUN-P1-001`, 2026-12-04)

- **Line-Item Dates & Discounts (`P1.1–P1.2`):** `/admin/finance/invoices/new` supports per-line `startDate`/`endDate` and `NONE | FLAT_RUPEE | PERCENTAGE` discounts (`20261204000006`, integer-paise server calculation in `createInvoice` / `updateDraftInvoice`, rendered in `invoice-pdf.ts`).
- **Inline Confirmed Split Payments (`P1.3`):** Multi-mode split payment builder executes `record_payment_atomic` only on non-`DRAFT` issuance when `confirmSplitPayments` is explicitly checked.
- **Invoice List Filters, Export & Draft Edit (`P1.4–P1.5`):** `/admin/finance/invoices` supports `paymentMode`, `customerId`, `dateFrom`, `dateTo`, `minAmountPaise`, `maxAmountPaise`, `gstFilter`, formula-safe filtered CSV export, Print, and `Edit Draft` (`/admin/finance/invoices/new?draftId=...`).
- **Advance & EMI Schedule Controls (`P1.6–P1.7`):** `editAdvanceOrder` (`/admin/finance/advances`) preserves `PAID` instalments and audits edits; `amendEmiSchedule` and `settleEmiEarly` (`/admin/finance/credit-emi`) manage active EMI plans. Verified via `verify-part1.mjs` and `test-part1-invoice.pdf`.
