"use strict";

/**
 * Contract specifications for the 25 Commodity Radar continuous symbols.
 *
 * IMPORTANT:
 * - These are exchange PRODUCT specifications, not month-specific contracts.
 * - Yahoo continuous symbols are not executable contract identifiers.
 * - Contract month, expiry, first-notice date, roll schedule and margin are
 *   intentionally null/unverified until a vendor + exchange month mapping exists.
 * - Do not use this registry alone for order sizing or order routing.
 */

const VERIFIED_AT = "2026-12-22";
const STATUS = "SPEC_REFERENCE_ONLY";

const rows = [
  ["GC=F", "GC", "COMEX", "Gold", "troy oz", 100, 0.10, "USD", 10, "https://www.cmegroup.com/markets/metals/precious/gold.contractSpecs.html"],
  ["SI=F", "SI", "COMEX", "Silver", "troy oz", 5000, 0.005, "USD", 25, "https://www.cmegroup.com/markets/metals/precious/silver.contractSpecs.html"],
  ["PL=F", "PL", "NYMEX", "Platinum", "troy oz", 50, 0.10, "USD", 5, "https://www.cmegroup.com/markets/metals/precious/platinum.contractSpecs.html"],
  ["PA=F", "PA", "NYMEX", "Palladium", "troy oz", 100, 0.50, "USD", 50, "https://www.cmegroup.com/markets/metals/precious/palladium.contractSpecs.html"],
  ["HG=F", "HG", "COMEX", "Copper", "lb", 25000, 0.0005, "USD", 12.5, "https://www.cmegroup.com/markets/metals/base/copper.contractSpecs.html"],
  ["CL=F", "CL", "NYMEX", "WTI Crude Oil", "barrel", 1000, 0.01, "USD", 10, "https://www.cmegroup.com/markets/energy/crude-oil/light-sweet-crude.contractSpecs.html"],
  ["BZ=F", "B", "ICE_FUTURES_EUROPE", "Brent Crude Oil", "barrel", 1000, 0.01, "USD", 10, "https://www.ice.com/products/219/Brent-Crude-Futures"],
  ["NG=F", "NG", "NYMEX", "Henry Hub Natural Gas", "MMBtu", 10000, 0.001, "USD", 10, "https://www.cmegroup.com/markets/energy/natural-gas/natural-gas.contractSpecs.html"],
  ["RB=F", "RB", "NYMEX", "RBOB Gasoline", "gallon", 42000, 0.0001, "USD", 4.2, "https://www.cmegroup.com/markets/energy/refined-products/rbob-gasoline.contractSpecs.html"],
  ["HO=F", "HO", "NYMEX", "NY Harbor ULSD", "gallon", 42000, 0.0001, "USD", 4.2, "https://www.cmegroup.com/markets/energy/refined-products/heating-oil.contractSpecs.html"],
  ["ZC=F", "ZC", "CBOT", "Corn", "bushel", 5000, 0.0025, "USD", 12.5, "https://www.cmegroup.com/markets/agriculture/grains/corn.contractSpecs.html", "USD per bushel; quote tick 0.25 cent"],
  ["ZW=F", "ZW", "CBOT", "Chicago SRW Wheat", "bushel", 5000, 0.0025, "USD", 12.5, "https://www.cmegroup.com/markets/agriculture/grains/wheat.contractSpecs.html", "USD per bushel; quote tick 0.25 cent"],
  ["ZS=F", "ZS", "CBOT", "Soybeans", "bushel", 5000, 0.0025, "USD", 12.5, "https://www.cmegroup.com/markets/agriculture/grains/soybean.contractSpecs.html", "USD per bushel; quote tick 0.25 cent"],
  ["KC=F", "KC", "ICE_FUTURES_US", "Coffee C Arabica", "lb", 37500, 0.0005, "USD", 18.75, "https://www.ice.com/products/15/Coffee-C-Futures", "USD per lb; quote tick 0.05 cent"],
  ["SB=F", "SB", "ICE_FUTURES_US", "Sugar No. 11", "lb", 112000, 0.0001, "USD", 11.2, "https://www.ice.com/products/23/Sugar-No-11-Futures", "USD per lb; quote tick 0.01 cent"],
  ["CC=F", "CC", "ICE_FUTURES_US", "Cocoa", "metric tonne", 10, 1, "USD", 10, "https://www.ice.com/products/7/Cocoa-Futures"],
  ["CT=F", "CT", "ICE_FUTURES_US", "Cotton No. 2", "lb", 50000, 0.0001, "USD", 5, "https://www.ice.com/products/254/Cotton-No-2-Futures", "USD per lb; quote tick 0.01 cent"],
  ["LE=F", "LE", "CME", "Live Cattle", "lb", 40000, 0.00025, "USD", 10, "https://www.cmegroup.com/markets/agriculture/livestock/live-cattle.contractSpecs.html"],
  ["ZM=F", "ZM", "CBOT", "Soybean Meal", "short ton", 100, 0.10, "USD", 10, "https://www.cmegroup.com/markets/agriculture/oilseeds/soybean-meal.contractSpecs.html"],
  ["ZL=F", "ZL", "CBOT", "Soybean Oil", "lb", 60000, 0.0001, "USD", 6, "https://www.cmegroup.com/markets/agriculture/oilseeds/soybean-oil.contractSpecs.html"],
  ["KE=F", "KE", "CBOT", "KC HRW Wheat", "bushel", 5000, 0.0025, "USD", 12.5, "https://www.cmegroup.com/markets/agriculture/grains/kc-wheat.contractSpecs.html", "USD per bushel; quote tick 0.25 cent"],
  ["OJ=F", "OJ", "ICE_FUTURES_US", "FCOJ-A", "lb solids", 15000, 0.0005, "USD", 7.5, "https://www.ice.com/products/30/FCOJ-A-Futures"],
  ["HE=F", "HE", "CME", "Lean Hogs", "lb", 40000, 0.00025, "USD", 10, "https://www.cmegroup.com/markets/agriculture/livestock/lean-hogs.contractSpecs.html"],
  ["GF=F", "GF", "CME", "Feeder Cattle", "lb", 50000, 0.00025, "USD", 12.5, "https://www.cmegroup.com/markets/agriculture/livestock/feeder-cattle.contractSpecs.html"],
  ["LBS=F", "LBR", "CME", "Lumber", "board feet", 27500, 0.0005, "USD", 13.75, "https://www.cmegroup.com/markets/agriculture/lumber-and-pulp/lumber.contractSpecs.html", "USD per 1,000 board feet; tick $0.50 per 1,000 board feet"]
];

const registry = Object.freeze(rows.map((r) => Object.freeze({
  continuousSymbol: r[0],
  exchangeProductCode: r[1],
  exchange: r[2],
  name: r[3],
  contractUnit: r[4],
  contractSize: r[5],
  tickSize: r[6],
  tickValue: r[8],
  currency: r[7],
  quoteConvention: r[10] || null,
  officialSourceUrl: r[9],
  verifiedAt: VERIFIED_AT,
  status: STATUS,
  vendorMonthMapping: "UNVERIFIED",
  contractMonth: null,
  expiryDate: null,
  firstNoticeDate: null,
  rollRule: "UNVERIFIED",
  initialMargin: null,
  maintenanceMargin: null,
  marginCurrency: null
})));

function getContract(continuousSymbol) {
  return registry.find((item) => item.continuousSymbol === continuousSymbol) || null;
}

function getPositionSizingGate(item) {
  const reasons = [];
  if (!item || typeof item !== "object") return { allowed: false, reasons: ["CONTRACT_REFERENCE_MISSING"] };
  if (item.vendorMonthMapping !== "VERIFIED") reasons.push("VENDOR_MONTH_MAPPING_UNVERIFIED");
  if (!item.contractMonth) reasons.push("CONTRACT_MONTH_MISSING");
  if (!item.expiryDate) reasons.push("EXPIRY_DATE_MISSING");
  if (!item.firstNoticeDate) reasons.push("FIRST_NOTICE_DATE_MISSING");
  if (!item.rollRule || item.rollRule === "UNVERIFIED") reasons.push("ROLL_RULE_UNVERIFIED");
  if (!(Number.isFinite(item.initialMargin) && item.initialMargin > 0)) reasons.push("INITIAL_MARGIN_MISSING");
  if (!(Number.isFinite(item.maintenanceMargin) && item.maintenanceMargin > 0)) reasons.push("MAINTENANCE_MARGIN_MISSING");
  if (item.status !== "VERIFIED_EXECUTABLE") reasons.push("CONTRACT_NOT_VERIFIED_EXECUTABLE");
  return { allowed: reasons.length === 0, reasons };
}

function validateRegistry(items = registry) {
  const errors = [];
  const seen = new Set();
  if (!Array.isArray(items)) return ["REGISTRY_NOT_ARRAY"];
  for (const item of items) {
    if (!item || typeof item !== "object") {
      errors.push("INVALID_RECORD");
      continue;
    }
    const key = item.continuousSymbol;
    if (!key || seen.has(key)) errors.push("MISSING_OR_DUPLICATE_CONTINUOUS_SYMBOL");
    seen.add(key);
    if (!item.exchangeProductCode || !item.exchange || !item.contractUnit) errors.push("MISSING_PRODUCT_IDENTITY:" + (key || "UNKNOWN"));
    if (!(Number.isFinite(item.contractSize) && item.contractSize > 0)) errors.push("INVALID_CONTRACT_SIZE:" + (key || "UNKNOWN"));
    if (!(Number.isFinite(item.tickSize) && item.tickSize > 0)) errors.push("INVALID_TICK_SIZE:" + (key || "UNKNOWN"));
    if (!(Number.isFinite(item.tickValue) && item.tickValue > 0)) errors.push("INVALID_TICK_VALUE:" + (key || "UNKNOWN"));
    if (Number.isFinite(item.tickSize) && Number.isFinite(item.contractSize) && Number.isFinite(item.tickValue) && Math.abs(item.tickSize * item.contractSize - item.tickValue) > 1e-8) errors.push("TICK_VALUE_MISMATCH:" + (key || "UNKNOWN"));
    if (!item.officialSourceUrl || !/^https:\/\//.test(item.officialSourceUrl)) errors.push("MISSING_OFFICIAL_SOURCE:" + (key || "UNKNOWN"));
    if (item.vendorMonthMapping !== "VERIFIED" && (item.contractMonth !== null || item.expiryDate !== null)) errors.push("UNVERIFIED_MONTH_MAPPING_HAS_CONTRACT_DATES:" + key);
  }
  return errors;
}

module.exports = { registry, getContract, validateRegistry, getPositionSizingGate, VERIFIED_AT };
