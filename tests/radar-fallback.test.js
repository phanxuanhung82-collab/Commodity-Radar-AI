"use strict";
const assert = require("node:assert/strict");
const handler = require("../api/radar");

async function main() {
  const originalFetch = global.fetch;
  const now = Date.UTC(2025, 0, 1);
  const timestamps = Array.from({ length: 220 }, (_, i) => Math.floor((now + i * 86400000) / 1000));
  const closes = timestamps.map((_, i) => 100 + i * 0.1);
  let calls = 0;
  global.fetch = async (url) => {
    calls++;
    if (String(url).includes("dataset.aethereal.top")) {
      return { ok: false, status: 503, text: async () => "unavailable" };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        chart: { result: [{
          timestamp: timestamps,
          indicators: { quote: [{
            open: closes.map(x => x - 0.2),
            high: closes.map(x => x + 0.5),
            low: closes.map(x => x - 0.5),
            close: closes,
            volume: closes.map(() => 100000)
          }] }
        }] }
      })
    };
  };

  const response = {
    headers: {},
    code: 200,
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; }
  };

  try {
    await handler({ method: "GET", query: { years: "3" } }, response);
    assert.equal(response.code, 200, "fallback request should return HTTP 200");
    assert.equal(response.body.ok, true);
    assert.equal(response.body.provider, "Yahoo Finance fallback");
    assert.equal(response.body.sourceManager.fallbackQueried, 25);
    assert.equal(response.body.sourceManager.decisions.length, 25);
    assert.equal(response.body.sourceManager.backupSelected, 25);
    assert.ok(calls >= 26, "CSV and Yahoo requests should have been attempted");
    console.log("commodity-radar-fallback: PASS");
  } finally {
    global.fetch = originalFetch;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
