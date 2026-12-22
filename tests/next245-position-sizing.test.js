"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { calculatePositionSizing } = require("../api/position-sizing");

const verifiedContract = {
  vendorMonthMapping: "VERIFIED",
  contractMonth: "2027-02",
  expiryDate: "2027-02-20",
  firstNoticeDate: "2027-02-10",
  rollRule: "VERIFIED",
  initialMargin: 1000,
  maintenanceMargin: 800,
  status: "VERIFIED_EXECUTABLE"
};

function validInput(overrides = {}) {
  return {
    contract: verifiedContract,
    capital: 100000,
    riskRate: 0.01,
    entry: 100,
    stop: 95,
    tickSize: 0.5,
    tickValue: 10,
    costsPerContract: 2,
    availableMargin: 5000,
    marginPerContract: 1000,
    portfolioRiskRemaining: 500,
    priceTimestamp: 100000,
    now: 100001,
    dataQualityStatus: "PASS",
    accountCurrency: "USD",
    contractCurrency: "USD",
    ...overrides
  };
}

test("blocks when contract month is unverified or missing", () => {
  const result = calculatePositionSizing(validInput({ contract: { ...verifiedContract, contractMonth: null } }));
  assert.equal(result.status, "BLOCK");
  assert.ok(result.reasons.includes("CONTRACT_MONTH_MISSING"));
});

test("blocks when margin metadata is missing", () => {
  const result = calculatePositionSizing(validInput({ contract: { ...verifiedContract, initialMargin: null } }));
  assert.ok(result.reasons.includes("INITIAL_MARGIN_MISSING"));
});

test("blocks invalid stop and zero stop distance", () => {
  assert.ok(calculatePositionSizing(validInput({ stop: 0 })).reasons.includes("STOP_PRICE_INVALID"));
  assert.ok(calculatePositionSizing(validInput({ stop: 100 })).reasons.includes("STOP_DISTANCE_ZERO"));
});

test("blocks when data quality is not PASS or price is stale", () => {
  assert.ok(calculatePositionSizing(validInput({ dataQualityStatus: "PASS_WITH_WARNINGS" })).reasons.includes("DATA_QUALITY_NOT_PASS"));
  assert.ok(calculatePositionSizing(validInput({ priceTimestamp: 1, now: 1000000 })).reasons.includes("PRICE_STALE_OR_TIMESTAMP_INVALID"));
});

test("blocks missing FX conversion for different currencies", () => {
  const result = calculatePositionSizing(validInput({ accountCurrency: "VND", contractCurrency: "USD" }));
  assert.ok(result.reasons.includes("FX_RATE_MISSING_OR_INVALID"));
});

test("calculates quantity and applies risk, margin and portfolio caps", () => {
  const result = calculatePositionSizing(validInput());
  assert.equal(result.status, "PASS");
  assert.equal(result.quantity, 4);
  assert.equal(result.caps.risk, 9);
  assert.equal(result.caps.margin, 5);
  assert.equal(result.caps.portfolioRisk, 4);
});

test("blocks when quantity is zero due to insufficient margin", () => {
  const result = calculatePositionSizing(validInput({ availableMargin: 999 }));
  assert.equal(result.status, "BLOCK");
  assert.ok(result.reasons.includes("QUANTITY_ZERO_OR_BUDGET_INSUFFICIENT"));
});

test("never creates or routes an order", () => {
  const result = calculatePositionSizing(validInput());
  assert.equal(Object.hasOwn(result, "order"), false);
  assert.equal(Object.hasOwn(result, "orderId"), false);
});
