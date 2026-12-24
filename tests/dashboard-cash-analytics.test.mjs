import test from "node:test";
import assert from "node:assert/strict";
import { calculateDashboardCashAnalytics, rollingTwelveMonthRange } from "../src/lib/admin-controls/dashboard-cash-analytics.ts";

const inv = (id, { total = 10000, paid = 0, balance = total - paid, date = "2026-12-02", due = "2026-12-31", status = paid ? "PART_PAID" : "PENDING", type = "TAX_INVOICE", division = "WEB_DEV", advanceApplied = 0 } = {}) => ({ id, invoiceNumber: id, customerId: "c1", customerName: "Northstar Studio", businessDivision: division, invoiceType: type, status, totalPaise: total, paidPaise: paid, balancePaise: balance, issueDate: date, dueDate: due, advanceAppliedPaise: advanceApplied });
const pay = (id, invoiceId, amount, date = "2026-12-10", allocationType = "DIRECT_INVOICE", division = "WEB_DEV") => ({ id, paymentNumber: id, invoiceId, advanceId: allocationType === "ADVANCE_DEPOSIT" ? "a1" : undefined, customerId: "c1", businessDivision: division, amountPaise: amount, paymentMode: "BANK_TRANSFER", paymentDate: date, allocationType });
const advance = (id = "a1", { received = 0, balance = 10000, division = "WEB_DEV" } = {}) => ({ id, advanceNumber: id, customerId: "c1", businessDivision: division, totalOrderValuePaise: received + balance, receivedPaise: received, balancePaise: balance, status: balance ? "PARTLY_PAID" : "SETTLED", createdAt: "2026-12-01", instalments: [] });
const expense = (id, { amount = 5000, paid = amount, date = "2026-12-10", division = "WEB_DEV", web = 50, digital = 50, status = paid === amount ? "PAID" : paid ? "PART_PAID" : "INCURRED_UNPAID" } = {}) => ({ id, expenseNumber: id, category: "SOFTWARE", vendorName: "Vendor", businessDivision: division, amountPaise: amount, paidPaise: paid, expenseDate: date, paymentStatus: status, sharedWebDevPercent: web, sharedDigitalMktPercent: digital });
const refund = (id, amount, mode = "BANK_TRANSFER", date = "2026-12-12", status = "PROCESSED") => ({ id, refundNumber: id, invoiceId: "i1", invoiceNumber: "i1", customerId: "c1", customerName: "Northstar Studio", businessDivision: "WEB_DEV", refundAmountPaise: amount, refundMode: mode, reason: "Correction", status, processedAt: date });
const calc = (data = {}, options = {}) => calculateDashboardCashAnalytics({ invoices: [], payments: [], advances: [], advanceAllocations: [], expenses: [], refunds: [], payrollPayouts: [], otherPayouts: [], ...data }, { division: "WEB_DEV", from: "2026-12-01", to: "2026-12-31", asOfDate: "2026-12-23", now: new Date("2026-12-23T06:00:00Z"), ...options });

test("FIN-01 and FIN-02: unpaid and partial invoice collection stay separate from face value", () => {
  assert.equal(calc({ invoices: [inv("i1")] }).taxInvoiceCollections.receivedPaise, 0);
  assert.equal(calc({ invoices: [inv("i1")] }).outstanding.totalPaise, 10000);
  const partial = calc({ invoices: [inv("i1", { paid: 5000, balance: 5000 })], payments: [pay("p1", "i1", 5000)] });
  assert.equal(partial.taxInvoiceCollections.receivedPaise, 5000);
  assert.equal(partial.outstanding.totalPaise, 5000);
});
test("FIN-03 to FIN-05: full, split and grouped invoice receipts sum exact valid allocations", () => {
  assert.equal(calc({ invoices: [inv("i1", { total: 10000, paid: 10000, balance: 0, status: "PAID" })], payments: [pay("p1", "i1", 10000)] }).taxInvoiceCollections.receivedPaise, 10000);
  const result = calc({ invoices: [inv("i1", { total: 10000, paid: 5000, balance: 5000 }), inv("i2", { total: 20000, paid: 20000, balance: 0, status: "PAID" }), inv("i3", { total: 15000 })], payments: [pay("p1", "i1", 2000), pay("p2", "i1", 3000), pay("p3", "i2", 20000)] });
  assert.equal(result.taxInvoiceCollections.receivedPaise, 25000);
  assert.equal(result.outstanding.totalPaise, 20000);
});
test("FIN-06 and FIN-07: collections use receipt date, not invoice issue date", () => {
  const oldInvoice = inv("i1", { date: "2026-11-20" });
  assert.equal(calc({ invoices: [oldInvoice], payments: [pay("p1", "i1", 2500, "2026-12-02")] }).taxInvoiceCollections.receivedPaise, 2500);
  assert.equal(calc({ invoices: [inv("i2", { date: "2026-12-10" })], payments: [pay("p2", "i2", 4000, "2027-01-03")] }).taxInvoiceCollections.receivedPaise, 0);
});
test("FIN-08 to FIN-11: advance cash remains one receipt when allocations are applied later", () => {
  const result = calc({ invoices: [inv("i1", { paid: 0, balance: 5000, advanceApplied: 5000 })], advances: [advance("a1", { received: 5000, balance: 5000 })], payments: [pay("p1", "i1", 5000, "2026-11-30", "ADVANCE_DEPOSIT")], advanceAllocations: [{ advanceId: "a1", invoiceId: "i1", amountPaise: 5000, createdAt: "2026-12-12" }] });
  assert.equal(result.advances.receivedPaise, 0);
  assert.equal(result.advances.appliedPaise, 5000);
  assert.equal(result.taxInvoiceCollections.receivedPaise, 0);
  assert.equal(result.outstanding.totalPaise, 5000);
});
test("project settlements count as cash before invoicing and are counted once after reconciliation", () => {
  const unallocated = { ...pay("settlement", undefined, 300000), projectId: "project-1", projectPaymentType: "SETTLEMENT", allocationType: "ADVANCE_SETTLEMENT" };
  const before = calc({ payments: [unallocated] });
  assert.equal(before.taxInvoiceCollections.receivedPaise, 0);
  assert.equal(before.cashProfit.unallocatedProjectSettlementsPaise, 300000);
  assert.equal(before.cashProfit.netCashProfitPaise, 300000);
  const after = calc({ invoices: [inv("final", { total: 300000, paid: 300000, balance: 0 })], payments: [{ ...unallocated, invoiceId: "final", allocationType: "DIRECT_INVOICE" }] });
  assert.equal(after.taxInvoiceCollections.receivedPaise, 300000);
  assert.equal(after.cashProfit.unallocatedProjectSettlementsPaise, 0);
  assert.equal(after.cashProfit.netCashProfitPaise, 300000);
});
test("FIN-12 and FIN-13: cash refunds reduce profit; credit-only refunds do not", () => {
  const cash = calc({ invoices: [inv("i1", { paid: 5000, balance: 5000 })], payments: [pay("p1", "i1", 5000)], refunds: [refund("r1", 1000)] });
  assert.equal(cash.cashProfit.netCashProfitPaise, 4000);
  const credit = calc({ invoices: [inv("i1", { paid: 5000, balance: 5000 })], payments: [pay("p1", "i1", 5000)], refunds: [refund("r2", 1000, "CREDIT_NOTE")] });
  assert.equal(credit.cashProfit.netCashProfitPaise, 5000);
});
test("FIN-14 and FIN-15: unpaid expense is excluded and partial payment includes only the paid part", () => {
  const result = calc({ expenses: [expense("e1", { amount: 5000, paid: 0 }), expense("e2", { amount: 8000, paid: 3000 })] });
  assert.equal(result.expenses.paidPaise, 3000);
  assert.equal(result.expenses.unpaidPaise, 10000);
});
test("FIN-16: the current expense ledger uses the recorded expense date for partial-settlement periods", () => {
  const result = calc({ expenses: [expense("e1", { amount: 10000, paid: 5000, date: "2026-11-30" })] });
  assert.equal(result.expenses.paidPaise, 0);
});
test("FIN-17 and FIN-18: actual payroll and contractor payouts count separately; accruals are not cash costs", () => {
  const result = calc({ invoices: [inv("i1", { paid: 5000, balance: 5000 })], payments: [pay("p1", "i1", 5000)], payrollPayouts: [{ id: "w1", amountPaise: 1500, entryDate: "2026-12-05", businessDivision: "WEB_DEV", engagementType: "FULL_TIME" }, { id: "w2", amountPaise: 2000, entryDate: "2026-12-06", businessDivision: "WEB_DEV", engagementType: "CONTRACT" }] });
  assert.equal(result.cashProfit.payrollPaidPaise, 1500);
  assert.equal(result.cashProfit.contractorPaidPaise, 2000);
  assert.equal(result.cashProfit.netCashProfitPaise, 1500);
});
test("FIN-19: reversed payments and cancelled invoices are excluded by the authorized ledger readers", () => {
  const result = calc({ invoices: [inv("i1", { status: "CANCELLED" }), inv("i2")], payments: [pay("p1", "i1", 10000)] });
  assert.equal(result.taxInvoiceCollections.receivedPaise, 0);
  assert.equal(result.outstanding.totalPaise, 10000);
});
test("FIN-20 and FIN-21: cash profit reconciles positive and negative balances exactly", () => {
  assert.equal(calc({ invoices: [inv("i1", { paid: 50000, balance: 0 })], payments: [pay("p1", "i1", 50000)], expenses: [expense("e1", { amount: 15000 })] }).cashProfit.netCashProfitPaise, 35000);
  assert.equal(calc({ invoices: [inv("i1", { paid: 5000, balance: 5000 })], payments: [pay("p1", "i1", 5000)], expenses: [expense("e1", { amount: 10000 })] }).cashProfit.netCashProfitPaise, -5000);
});
test("FIN-22, FIN-23 and FIN-24: zero, shared and combined division handling", () => {
  assert.equal(calc().cashProfit.netCashProfitPaise, 0);
  const shared = expense("e1", { amount: 10001, paid: 10001, division: "SHARED", web: 60, digital: 40 });
  assert.equal(calc({ expenses: [shared] }, { division: "WEB_DEV" }).expenses.paidPaise, 6001);
  assert.equal(calc({ expenses: [shared] }, { division: "DIGITAL_MKT" }).expenses.paidPaise, 4000);
  assert.equal(calc({ expenses: [shared] }, { division: "COMBINED" }).expenses.paidPaise, 10001);
});
test("FIN-25 and FIN-32: large paise values stay exact and refunds are not subtracted twice", () => {
  const result = calc({ invoices: [inv("i1", { paid: 9000000000001, total: 9000000000001, balance: 0 })], payments: [pay("p1", "i1", 9000000000001)], refunds: [refund("r1", 1001)], expenses: [expense("e1", { amount: 1000 })] });
  assert.equal(result.cashProfit.netCashProfitPaise, 8999999998000);
  assert.equal(result.cashProfit.totalPaidCostsPaise, 1000);
});
test("FIN-27 to FIN-29: annual trend always has 12 consecutive months and real zero months", () => {
  const months = rollingTwelveMonthRange(new Date("2027-01-04T12:00:00+05:30"));
  assert.equal(months.length, 12);
  assert.equal(months[0].key, "2026-02");
  assert.equal(months.at(-1).key, "2027-01");
  const result = calc({ invoices: [inv("i1", { date: "2026-12-02", paid: 5000, balance: 5000 })], payments: [pay("p1", "i1", 5000)] });
  assert.equal(result.annualTrend.length, 12);
  assert.equal(result.annualTrend.find((month) => month.key === "2026-11").invoiceCollectionsPaise, 0);
  assert.equal(result.annualTrend.find((month) => month.key === "2026-12").invoiceCollectionsPaise, 5000);
});
test("invoice issue period does not change the independently rolling annual range", () => {
  assert.equal(calc({}, { from: "2026-12-10", to: "2026-12-12" }).annualTrend.length, 12);
});
test("outstanding ageing partitions all current balances into due and overdue bands", () => {
  const result = calc({ invoices: [inv("i1", { due: "2026-11-23" }), inv("i2", { due: "2026-11-22", total: 20000 }), inv("i3", { due: "2026-10-23", total: 30000 }), inv("i4", { due: "2026-12-24", total: 40000 })] });
  assert.equal(result.outstanding.overdue1To30Paise, 10000);
  assert.equal(result.outstanding.overdue31To60Paise, 20000);
  assert.equal(result.outstanding.overdueOver60Paise, 30000);
  assert.equal(result.outstanding.notYetDuePaise, 40000);
  assert.equal(result.outstanding.totalPaise, 100000);
});
