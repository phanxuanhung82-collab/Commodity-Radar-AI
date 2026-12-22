"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { registry, getContract, validateRegistry } = require("../api/contract-registry");

test("registry contains exactly the 25 configured continuous symbols", () => {
  assert.equal(registry.length, 25);
  assert.equal(new Set(registry.map((x) => x.continuousSymbol)).size, 25);
});

test("all reference records have positive contract and tick specifications", () => {
  assert.deepEqual(validateRegistry(registry), []);
  for (const item of registry) {
    assert.ok(item.contractSize > 0);
    assert.ok(item.tickSize > 0);
    assert.ok(item.tickValue > 0);
    assert.ok(Math.abs(item.tickSize * item.contractSize - item.tickValue) < 1e-8, item.continuousSymbol);
  }
});

test("continuous symbols are not treated as verified month contracts", () => {
  for (const item of registry) {
    assert.equal(item.vendorMonthMapping, "UNVERIFIED");
    assert.equal(item.contractMonth, null);
    assert.equal(item.expiryDate, null);
    assert.equal(item.initialMargin, null);
    assert.equal(item.maintenanceMargin, null);
  }
});

test("special mappings remain explicit", () => {
  assert.equal(getContract("BZ=F").exchangeProductCode, "B");
  assert.equal(getContract("LBS=F").exchangeProductCode, "LBR");
  assert.equal(getContract("ZW=F").exchangeProductCode, "ZW");
  assert.equal(getContract("KE=F").exchangeProductCode, "KE");
});

test("unknown continuous symbols return null", () => {
  assert.equal(getContract("UNKNOWN=F"), null);
});

test("validator rejects duplicate symbols and invalid contract sizes", () => {
  const bad = [
    { ...registry[0], contractSize: 0 },
    { ...registry[0] }
  ];
  const errors = validateRegistry(bad);
  assert.ok(errors.some((x) => x.startsWith("INVALID_CONTRACT_SIZE:")));
  assert.ok(errors.includes("MISSING_OR_DUPLICATE_CONTINUOUS_SYMBOL"));
});
