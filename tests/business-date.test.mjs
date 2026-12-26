import test from "node:test";
import assert from "node:assert/strict";
import {
  addBusinessCalendarDays,
  getBusinessDateString,
  normalizeAdminDateRange,
} from "../src/lib/admin-controls/date-range.ts";
import { notificationDueState } from "../src/lib/admin-controls/notification-time.ts";

test("business date follows Asia/Kolkata across UTC midnight", () => {
  assert.equal(getBusinessDateString(new Date("2026-12-14T20:00:00.000Z")), "2026-12-15");
  assert.equal(getBusinessDateString(new Date("2026-12-15T00:00:00.000Z")), "2026-12-15");
});

test("date defaults and presets keep calendar boundaries in the business timezone", () => {
  const now = new Date("2026-12-14T20:00:00.000Z");
  assert.deepEqual(normalizeAdminDateRange("TODAY", now), { from: "2026-12-15", to: "2026-12-15" });
  assert.deepEqual(normalizeAdminDateRange("THIS_WEEK", now), { from: "2026-12-14", to: "2026-12-20" });
  assert.equal(addBusinessCalendarDays("2026-12-15", 30), "2027-01-14");
});

test("notification due state keeps due-today distinct from overdue", () => {
  assert.equal(notificationDueState("2026-12-15", "2026-12-15", "2026-12-18"), "DUE_TODAY");
  assert.equal(notificationDueState("2026-12-14", "2026-12-15", "2026-12-18"), "OVERDUE");
  assert.equal(notificationDueState("2026-12-17", "2026-12-15", "2026-12-18"), "UPCOMING");
  assert.equal(notificationDueState("2026-12-19", "2026-12-15", "2026-12-18"), "OUTSIDE_WINDOW");
  assert.equal(notificationDueState(undefined, "2026-12-15", "2026-12-18"), "UNDATED");
});
