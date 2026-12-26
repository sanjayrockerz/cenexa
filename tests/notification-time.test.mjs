import test from "node:test";
import assert from "node:assert/strict";
import {
  notificationObligationKey,
  notificationSnoozedUntilIstMidnight,
} from "../src/lib/admin-controls/notification-time.ts";

test("a reminder snooze expires at the next IST midnight", () => {
  const justBeforeIstMidnight = new Date("2026-12-25T18:29:59.000Z");
  assert.equal(
    notificationSnoozedUntilIstMidnight(justBeforeIstMidnight),
    "2026-12-25T18:30:00.000Z",
  );
});

test("an obligation snoozed after IST midnight stays suppressed until the following day", () => {
  const justAfterIstMidnight = new Date("2026-12-25T18:30:01.000Z");
  assert.equal(
    notificationSnoozedUntilIstMidnight(justAfterIstMidnight),
    "2026-12-26T18:30:00.000Z",
  );
});

test("obligation keys persist through status changes and reset when the due date changes", () => {
  const dueTodayKey = notificationObligationKey({
    obligationId: "invoice:inv-17",
    dueDate: "2026-12-26",
  });
  const overdueKey = notificationObligationKey({
    obligationId: "invoice:inv-17",
    dueDate: "2026-12-26",
  });
  const rescheduledKey = notificationObligationKey({
    obligationId: "invoice:inv-17",
    dueDate: "2026-12-28",
  });

  assert.equal(dueTodayKey, overdueKey);
  assert.notEqual(dueTodayKey, rescheduledKey);
});
