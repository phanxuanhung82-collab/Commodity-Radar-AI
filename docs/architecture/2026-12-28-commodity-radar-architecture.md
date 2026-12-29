# Commodity Radar AI — Architecture & Acceptance Blueprint
Date: 2026-12-28
Status: Design baseline for Preview; not a production approval.

## 1. Scope
Commodity Radar AI covers international commodity references, futures contracts, macro drivers and Vietnamese domestic prices. These are distinct price domains and must never be merged into one untyped series.

## 2. Target architecture
1. Provider adapters: Trading Economics, CME-authorized feeds, Databento datasets, World Bank, and separately validated domestic sources.
2. Ingestion: scheduled historical pulls and streaming only where licensed and operationally justified.
3. Canonical model: instrument, venue, contract month, currency, unit, timezone, session calendar, source timestamp and observation timestamp.
4. Quality gate: schema, freshness, duplicate, gap, OHLC invariants, unit/currency validation, contract identity and source status.
5. Storage: PostgreSQL for metadata and normalized observations; evaluate TimescaleDB only after measured volume/retention needs.
6. Analytics: returns, volatility, term structure, basis, macro relationships and radar scores.
7. API/UI: read-only Preview dashboards first; signals remain non-executable until acceptance tests pass.

## 3. Price-domain separation
- Spot/reference price.
- Exchange-traded futures by exact contract month.
- Continuous futures series, with roll methodology explicitly stored.
- Domestic physical price with location, grade/specification, tax and quote timestamp.
- Indicative converted price. FX and unit conversion must be labelled theoretical and must not be presented as a local executable quote.

Required keys: instrument_id, venue, contract_id (nullable only for spot), price_type, currency, unit, timestamp, source_id, source_timestamp, quality_status.

## 4. Provider policy
- CME: use only products and redistribution rights covered by the account/license.
- Databento: dataset/symbol coverage must be verified before implementation; IFUS.IMPACT alone is not evidence of broad commodity coverage.
- Trading Economics: verify endpoint coverage, update cadence, plan limits and redistribution terms.
- World Bank: use as periodic historical benchmark, not intraday feed.
- Domestic sources: record exact market/location/grade and quote type; never infer a nationwide price from one dealer quote.
- CSV/Yahoo fallback: clearly marked fallback/unranked; never silently promote to primary or trading-grade.

## 5. Existing code disposition
Keep provider adapters only after verifying actual endpoint, authentication, schema and entitlement. Refactor adapters behind a common interface. Keep current Preview UI as a prototype. Review api/radar.js and api/domestic-prices.js for typed price domains and quality propagation. Do not treat a successful Vercel deployment as data validation.

## 6. Minimum API contract
- GET /api/commodities
- GET /api/quotes?instrument=&priceType=
- GET /api/futures?root=&expiry=
- GET /api/commodity-radar
- GET /api/macro
- GET /api/domestic-prices?location=&grade=
- GET /api/data-health

Every response includes asOf, source, sourceTimestamp, unit, currency, qualityStatus and fallback flag where applicable.

## 7. Storage entities
instruments; venues; contracts; data_sources; observations; ingestion_runs; provider_health; data_quality_events; radar_scores; macro_observations; domestic_quotes; backtest_runs.

Raw provider payloads should be retained separately from normalized observations where license and retention terms permit.

## 8. Acceptance gates
- Contract identity and units verified for every futures series.
- No cross-contract or spot/futures mixing.
- Unit and FX conversions pass deterministic test vectors.
- Freshness and missing-data thresholds are explicit per provider.
- Fallback state is visible and excluded from trusted ranking unless separately approved.
- Historical benchmark comparisons record source and frequency limitations.
- Backtests include roll costs, fees, slippage and survivorship/availability constraints where applicable.
- No production promotion until data rights, credentials, monitoring and tests are reviewed.

## 9. Security and operations
Secrets stay in Vercel environment variables; never commit credentials. Add timeouts, bounded retries, rate limits, provider circuit breakers and structured logs. Persist health and quality events server-side before relying on cross-device history.

## 10. Open decisions before implementation
Confirm licensed data plans and symbols, domestic quote providers, retention/redistribution permissions, update cadence, expected instrument count and acceptable operating budget.
