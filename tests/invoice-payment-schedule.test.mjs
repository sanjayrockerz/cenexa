import test from "node:test";
import assert from "node:assert/strict";
import {
  addCalendarMonths,
  buildInvoiceInstalmentSchedule,
  validateInvoiceInstalmentSchedule,
} from "../src/lib/admin-controls/invoice-payment-schedule.ts";
import { getInvoiceRpcUnavailableMessage } from "../src/lib/admin-controls/invoice-rpc-errors.ts";

test("splits ₹45,000 into three exact monthly instalments after a ₹20,000 advance", () => {
  const rows = buildInvoiceInstalmentSchedule(6_500_000, 2_000_000, 3, "2027-01-10");
  assert.deepEqual(rows, [
    { amountPaise: 1_500_000, dueDate: "2027-01-10" },
    { amountPaise: 1_500_000, dueDate: "2027-02-10" },
    { amountPaise: 1_500_000, dueDate: "2027-03-10" },
  ]);
  assert.equal(validateInvoiceInstalmentSchedule(4_500_000, rows), null);
});

test("preserves odd-paise remainders in the final instalment", () => {
  assert.deepEqual(buildInvoiceInstalmentSchedule(1_010, 0, 3, "2027-01-31").map((row) => row.amountPaise), [336, 336, 338]);
});

test("clamps monthly dates and rejects invalid, unordered, or unreconciled schedules", () => {
  assert.equal(addCalendarMonths("2027-01-31", 1), "2027-02-28");
  assert.match(validateInvoiceInstalmentSchedule(100, [
    { amountPaise: 50, dueDate: "2027-03-10" },
    { amountPaise: 50, dueDate: "2027-02-10" },
  ]) || "", /increasing order/);
  assert.match(validateInvoiceInstalmentSchedule(100, [{ amountPaise: 99, dueDate: "2027-02-30" }]) || "", /valid date/);
  assert.match(validateInvoiceInstalmentSchedule(100, [{ amountPaise: 99, dueDate: "2027-03-10" }]) || "", /exactly/);
  assert.throws(() => buildInvoiceInstalmentSchedule(10, 10, 1, "2027-01-01"), /less than the invoice total/);
});

test("explains missing invoice RPCs without implying an invoice was created", () => {
  const missingIssuedRpc = getInvoiceRpcUnavailableMessage(
    "PGRST202",
    "Could not find public.create_invoice_with_issued_number_atomic in the schema cache",
    true,
  );
  assert.match(missingIssuedRpc || "", /issuance is temporarily unavailable/);
  assert.match(missingIssuedRpc || "", /No invoice was created/);

  const missingScheduleRpc = getInvoiceRpcUnavailableMessage("PGRST202", "Function missing", true);
  assert.match(missingScheduleRpc || "", /payment schedules are unavailable/);
  assert.equal(getInvoiceRpcUnavailableMessage("42501", "permission denied", true), null);
});
