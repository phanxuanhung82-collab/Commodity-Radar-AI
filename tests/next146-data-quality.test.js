"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { applyDataQualityGate } = require("../api/radar");

const now = new Date("2026-12-21T12:00:00.000Z");
const base = {
  symbol: "TEST",
  provider: "Aethereal Data CSV",
  rows: 250,
  latest: { date: "2026-12-21", open: 100, high: 105, low: 98, close: 103, volume: 1000 },
  previous: { date: "2026-12-18", open: 98, high: 101, low: 97, close: 100, volume: 900 },
  score: 75,
  signal: "STRONG",
  quality: { invalidOHLC: 0, duplicateDates: 0, zeroVolume: 0, largeDailyMove: 0 }
};

test("historical invalid OHLC rows excluded from valid history become warnings, not blockers", () => {
  const result = applyDataQualityGate({ ...base, quality: { ...base.quality, invalidOHLC: 18 } }, now);
  assert.equal(result.dataQualityGate.eligible, true);
  assert.equal(result.dataQualityGate.status, "PASS_WITH_WARNINGS");
  assert.ok(result.dataQualityGate.warnings.includes("HISTORICAL_INVALID_OHLC_ROWS_EXCLUDED"));
  assert.equal(result.score, 75);
});

test("historical duplicate dates removed during normalization become warnings", () => {
  const result = applyDataQualityGate({ ...base, quality: { ...base.quality, duplicateDates: 2 } }, now);
  assert.equal(result.dataQualityGate.eligible, true);
  assert.ok(result.dataQualityGate.warnings.includes("DUPLICATE_DATES_REMOVED_DURING_NORMALIZATION"));
});

test("historical large moves do not block a normal latest bar", () => {
  const result = applyDataQualityGate({ ...base, quality: { ...base.quality, largeDailyMove: 4 } }, now);
  assert.equal(result.dataQualityGate.eligible, true);
  assert.ok(result.dataQualityGate.warnings.includes("HISTORICAL_LARGE_MOVES_REVIEWED"));
});

test("latest daily move above 20 percent requires review and blocks", () => {
  const item = { ...base, latest: { ...base.latest, high: 130, close: 125 } };
  const result = applyDataQualityGate(item, now);
  assert.equal(result.dataQualityGate.eligible, false);
  assert.ok(result.dataQualityGate.reasons.includes("LATEST_LARGE_MOVE_REVIEW_REQUIRED"));
  assert.equal(result.score, null);
});

test("stale latest data blocks", () => {
  const item = { ...base, latest: { ...base.latest, date: "2026-12-10" } };
  const result = applyDataQualityGate(item, now);
  assert.equal(result.dataQualityGate.eligible, false);
  assert.ok(result.dataQualityGate.reasons.includes("STALE_OVER_7_DAYS"));
});

test("fewer than 200 valid bars blocks", () => {
  const result = applyDataQualityGate({ ...base, rows: 199 }, now);
  assert.equal(result.dataQualityGate.eligible, false);
  assert.ok(result.dataQualityGate.reasons.includes("HISTORY_UNDER_200_VALID_BARS"));
});

test("unranked Yahoo fallback remains blocked", () => {
  const result = applyDataQualityGate({ ...base, provider: "Yahoo Finance fallback" }, now);
  assert.equal(result.dataQualityGate.eligible, false);
  assert.ok(result.dataQualityGate.reasons.includes("FALLBACK_SOURCE_UNRANKED"));
});

test("invalid latest OHLC blocks even when history is otherwise clean", () => {
  const item = { ...base, latest: { ...base.latest, high: 99 } };
  const result = applyDataQualityGate(item, now);
  assert.equal(result.dataQualityGate.eligible, false);
  assert.ok(result.dataQualityGate.reasons.includes("NO_VALID_LATEST_OHLC"));
});

test("latest positive volume passes the volume gate", () => {
  const result = applyDataQualityGate(base, now);
  assert.equal(result.dataQualityGate.volumeStatus, "VALID");
  assert.equal(result.dataQualityGate.eligible, true);
});

test("latest zero volume blocks and is classified separately", () => {
  const result = applyDataQualityGate({ ...base, latest: { ...base.latest, volume: 0 } }, now);
  assert.equal(result.dataQualityGate.volumeStatus, "ZERO_VOLUME");
  assert.ok(result.dataQualityGate.reasons.includes("ZERO_VOLUME"));
  assert.equal(result.dataQualityGate.eligible, false);
  assert.equal(result.score, null);
  assert.equal(result.signal, "BLOCKED · DATA QUALITY");
});

test("latest missing or null volume blocks as MISSING_VOLUME", () => {
  for (const volume of [null, undefined, ""]) {
    const latest = { ...base.latest, volume };
    if (volume === undefined) delete latest.volume;
    const result = applyDataQualityGate({ ...base, latest }, now);
    assert.equal(result.dataQualityGate.volumeStatus, "MISSING_VOLUME");
    assert.ok(result.dataQualityGate.reasons.includes("MISSING_VOLUME"));
    assert.equal(result.dataQualityGate.eligible, false);
  }
});

test("latest negative or non-finite volume blocks as INVALID_VOLUME", () => {
  for (const volume of [-1, "not-a-number", Infinity]) {
    const result = applyDataQualityGate({ ...base, latest: { ...base.latest, volume } }, now);
    assert.equal(result.dataQualityGate.volumeStatus, "INVALID_VOLUME");
    assert.ok(result.dataQualityGate.reasons.includes("INVALID_VOLUME"));
    assert.equal(result.dataQualityGate.eligible, false);
  }
});
