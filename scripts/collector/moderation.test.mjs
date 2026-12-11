import test from "node:test";
import assert from "node:assert/strict";
import { isExpiredReport, reportPurgeDate } from "../../src/lib/moderation.js";

test("denúncia resolvida é apagada com 30 dias; aberta nunca expira", () => {
  const DAY = 86400000;
  const t0 = Date.UTC(2026, 0, 1);
  assert.equal(isExpiredReport({ status: "resolved", resolvedAtMs: t0 }, t0 + 29 * DAY), false);
  assert.equal(isExpiredReport({ status: "resolved", resolvedAtMs: t0 }, t0 + 30 * DAY), true);
  assert.equal(isExpiredReport({ status: "open" }, t0 + 999 * DAY), false);
  assert.equal(reportPurgeDate(t0).toISOString(), "2026-01-31T00:00:00.000Z");
});
