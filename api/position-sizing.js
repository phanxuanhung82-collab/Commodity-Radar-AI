"use strict";

/**
 * NEXT245 — fail-closed position sizing calculator.
 * Pure calculation only: no broker, order, or execution integration.
 */

const { getPositionSizingGate } = require("./contract-registry");

function finitePositive(value) {
  return Number.isFinite(value) && value > 0;
}

function calculatePositionSizing(input = {}) {
  const blocks = [];
  const contract = input.contract;
  const gate = getPositionSizingGate(contract);
  if (!gate.allowed) blocks.push(...gate.reasons);

  const { capital, riskRate, entry, stop, tickSize, tickValue, costsPerContract = 0,
    availableMargin, marginPerContract, portfolioRiskRemaining,
    priceTimestamp, now = Date.now(), maxPriceAgeMs = 15 * 60 * 1000,
    dataQualityStatus, accountCurrency, contractCurrency, fxRate } = input;

  if (!finitePositive(capital)) blocks.push("CAPITAL_INVALID");
  if (!finitePositive(riskRate) || riskRate > 1) blocks.push("RISK_RATE_INVALID");
  if (!finitePositive(entry)) blocks.push("ENTRY_PRICE_INVALID");
  if (!finitePositive(stop)) blocks.push("STOP_PRICE_INVALID");
  if (finitePositive(entry) && finitePositive(stop) && entry === stop) blocks.push("STOP_DISTANCE_ZERO");
  if (!finitePositive(tickSize)) blocks.push("TICK_SIZE_INVALID");
  if (!finitePositive(tickValue)) blocks.push("TICK_VALUE_INVALID");
  if (!Number.isFinite(costsPerContract) || costsPerContract < 0) blocks.push("COSTS_INVALID");
  if (dataQualityStatus !== "PASS") blocks.push("DATA_QUALITY_NOT_PASS");
  if (!Number.isFinite(priceTimestamp) || !Number.isFinite(now) ||
      now - priceTimestamp < 0 || now - priceTimestamp > maxPriceAgeMs) {
    blocks.push("PRICE_STALE_OR_TIMESTAMP_INVALID");
  }

  let conversion = 1;
  if (accountCurrency && contractCurrency && accountCurrency !== contractCurrency) {
    if (!finitePositive(fxRate)) blocks.push("FX_RATE_MISSING_OR_INVALID");
    else conversion = fxRate;
  }

  const riskBudget = finitePositive(capital) && finitePositive(riskRate)
    ? capital * riskRate : null;
  const stopTicks = finitePositive(entry) && finitePositive(stop) && finitePositive(tickSize)
    ? Math.abs(entry - stop) / tickSize : null;
  const riskPerContractNative = stopTicks !== null && finitePositive(tickValue) &&
    Number.isFinite(costsPerContract) && costsPerContract >= 0
    ? stopTicks * tickValue + costsPerContract : null;
  const riskPerContract = riskPerContractNative === null ? null : riskPerContractNative * conversion;

  if (!finitePositive(availableMargin)) blocks.push("AVAILABLE_MARGIN_INVALID");
  if (!finitePositive(marginPerContract)) blocks.push("MARGIN_PER_CONTRACT_INVALID");
  if (!finitePositive(portfolioRiskRemaining)) blocks.push("PORTFOLIO_RISK_REMAINING_INVALID");

  if (blocks.length) {
    return { status: "BLOCK", allowed: false, reasons: [...new Set(blocks)],
      riskBudget, stopTicks, riskPerContract, quantity: 0 };
  }

  const riskQty = Math.floor(riskBudget / riskPerContract);
  const marginQty = Math.floor(availableMargin / marginPerContract);
  const portfolioQty = Math.floor(portfolioRiskRemaining / riskPerContract);
  const quantity = Math.max(0, Math.min(riskQty, marginQty, portfolioQty));
  const caps = {
    risk: riskQty,
    margin: marginQty,
    portfolioRisk: portfolioQty
  };
  const bindingLimit = Object.keys(caps).find((key) => caps[key] === quantity) || null;
  if (quantity < 1) {
    return { status: "BLOCK", allowed: false, reasons: ["QUANTITY_ZERO_OR_BUDGET_INSUFFICIENT"],
      riskBudget, stopTicks, riskPerContract, caps, quantity: 0 };
  }
  return { status: "PASS", allowed: true, reasons: [], riskBudget,
    stopTicks, riskPerContract, caps, bindingLimit, quantity,
    estimatedRisk: quantity * riskPerContract,
    estimatedMargin: quantity * marginPerContract };
}

module.exports = { calculatePositionSizing };
