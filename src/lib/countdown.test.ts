import test from "node:test";
import assert from "node:assert/strict";
import { computeChristmasCountdown, getZonedMidnightUtc, padTwo } from "./countdown.ts";

test("computes exact Christmas Eve midnight countdown in UTC", () => {
  const dec24Noon = Date.UTC(2026, 11, 24, 12, 0, 0);
  const snap = computeChristmasCountdown(dec24Noon, "UTC");
  assert.equal(snap.isChristmasDay, false);
  assert.equal(snap.isChristmasEve, true);
  assert.equal(snap.targetYear, 2026);
  assert.equal(snap.days, 0);
  assert.equal(snap.hours, 12);
  assert.equal(snap.minutes, 0);
  assert.equal(snap.seconds, 0);
});

test("detects Christmas Day across timezones accurately", () => {
  // Dec 24, 2026 16:30 UTC is already Dec 25, 2026 01:30 in Asia/Seoul (UTC+9)
  const instant = Date.UTC(2026, 11, 24, 16, 30, 0);
  const seoul = computeChristmasCountdown(instant, "Asia/Seoul");
  const london = computeChristmasCountdown(instant, "Europe/London");

  assert.equal(seoul.isChristmasDay, true);
  assert.equal(seoul.totalSecondsRemaining, 0);
  assert.equal(london.isChristmasDay, false);
  assert.equal(london.hours, 7);
  assert.equal(london.minutes, 30);
});

test("rolls target year forward on Dec 26", () => {
  const dec26 = Date.UTC(2026, 11, 26, 8, 0, 0);
  const snap = computeChristmasCountdown(dec26, "UTC");
  assert.equal(snap.isChristmasDay, false);
  assert.equal(snap.targetYear, 2027);
  assert.ok(snap.days >= 363 && snap.days <= 365);
});

test("getZonedMidnightUtc handles EST offset cleanly", () => {
  const midnightNy = getZonedMidnightUtc(2026, 12, 25, "America/New_York");
  // Dec 25 00:00 EST (UTC-5) === Dec 25 05:00 UTC
  assert.equal(midnightNy, Date.UTC(2026, 11, 25, 5, 0, 0));
});

test("padTwo pads single digits with leading zero", () => {
  assert.equal(padTwo(0), "00");
  assert.equal(padTwo(7), "07");
  assert.equal(padTwo(24), "24");
  assert.equal(padTwo(120), "120");
});
