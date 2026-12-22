"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const radar = require("../api/radar");
const contractsHandler = require("../api/contracts");
const { registry, getPositionSizingGate } = require("../api/contract-registry");

function responseRecorder() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

function yahooPayload(symbol) {
  const now = Date.UTC(2026, 11, 21);
  const timestamps = Array.from({ length: 250 }, (_, i) => Math.floor((now - (249 - i) * 86400000) / 1000));
  const close = timestamps.map((_, i) => 100 + i * 0.05);
  return {
    chart: { result: [{
      meta: { symbol },
      timestamp: timestamps,
      indicators: { quote: [{
        open: close.map(x => x - 0.1),
        high: close.map(x => x + 0.2),
        low: close.map(x => x - 0.2),
        close,
        volume: close.map(() => 1000)
      }] }
    }] }
  };
}

test("primary CSV outage uses Yahoo fallback, returns 25 references and keeps all fallback data unranked", async () => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url) => {
    const value = String(url);
    calls.push(value);
    if (value.includes("dataset.aethereal.top")) throw new Error("simulated primary outage");
    const symbol = decodeURIComponent(value.split("/").pop().split("?")[0]);
    return { ok: true, json: async () => yahooPayload(symbol) };
  };
  try {
    const req = { method: "GET", query: { years: "5" } };
    const res = responseRecorder();
    await radar(req, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.provider, "Yahoo Finance fallback");
    assert.equal(res.body.count, 25);
    assert.equal(res.body.sourceManager.fallbackQueried, 25);
    assert.equal(res.body.sourceManager.primaryRetained, 0);
    assert.equal(res.body.instruments.length, 25);
    assert.equal(res.body.instruments.filter(x => x.contractReference).length, 25);
    assert.ok(res.body.instruments.every(x => x.dataQualityGate.eligible === false));
    assert.ok(res.body.instruments.every(x => x.score === null));
    assert.ok(res.body.instruments.every(x => x.signal === "BLOCKED · DATA QUALITY"));
    assert.ok(res.body.instruments.every(x => x.contractReference.positionSizingAllowed === false));
    assert.ok(res.body.instruments.every(x => x.contractReference.positionSizingBlockReasons.includes("VENDOR_MONTH_MAPPING_UNVERIFIED")));
    assert.equal(calls.filter(x => x.includes("query1.finance.yahoo.com")).length, 25);
  } finally {
    global.fetch = originalFetch;
  }
});

test("all 25 reference contracts fail closed for position sizing until month, expiry and margin are verified", () => {
  assert.equal(registry.length, 25);
  for (const item of registry) {
    const gate = getPositionSizingGate(item);
    assert.equal(gate.allowed, false, item.continuousSymbol);
    assert.ok(gate.reasons.includes("VENDOR_MONTH_MAPPING_UNVERIFIED"));
    assert.ok(gate.reasons.includes("CONTRACT_MONTH_MISSING"));
    assert.ok(gate.reasons.includes("EXPIRY_DATE_MISSING"));
    assert.ok(gate.reasons.includes("INITIAL_MARGIN_MISSING"));
    assert.ok(gate.reasons.includes("MAINTENANCE_MARGIN_MISSING"));
  }
});

test("contracts API explicitly reports zero executable contracts and a block reason for all symbols", async () => {
  const req = { method: "GET" };
  const res = responseRecorder();
  await contractsHandler(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.count, 25);
  assert.equal(res.body.executableCount, 0);
  assert.ok(res.body.instruments.every(x => x.executable === false));
  assert.ok(res.body.instruments.every(x => x.positionSizingGate.allowed === false));
  assert.ok(res.body.instruments.every(x => x.positionSizingGate.reasons.length > 0));
});

test("a missing contract reference is blocked rather than treated as zero-risk", () => {
  const gate = getPositionSizingGate(null);
  assert.equal(gate.allowed, false);
  assert.deepEqual(gate.reasons, ["CONTRACT_REFERENCE_MISSING"]);
});
