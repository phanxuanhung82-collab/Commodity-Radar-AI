"use strict";

const { registry, validateRegistry, getPositionSizingGate, VERIFIED_AT } = require("./contract-registry");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "METHOD_NOT_ALLOWED" });
  }

  const errors = validateRegistry(registry);
  const items = registry.map((item) => ({
    ...item,
    executable: false,
    executionBlockReason: "CONTINUOUS_SYMBOL_NOT_MAPPED_TO_VERIFIED_MONTH_CONTRACT",
    positionSizingGate: getPositionSizingGate(item)
  }));

  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(errors.length ? 500 : 200).json({
    ok: errors.length === 0,
    status: errors.length ? "REGISTRY_INVALID" : "REFERENCE_ONLY_NOT_EXECUTABLE",
    verifiedAt: VERIFIED_AT,
    count: items.length,
    executableCount: 0,
    errors,
    instruments: items,
    notice: "Exchange product specifications only. Month mapping, expiry, roll rules and margin are not verified. Do not use for order sizing or routing."
  });
};
