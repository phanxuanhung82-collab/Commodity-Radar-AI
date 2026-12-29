# Commodity Radar AI — API Contract & Database Schema (NEXT 2.2)
Date: 2026-12-29
Branch: recovery/next140-root-fixes
Status: contract proposal for Preview implementation; not a migration or production approval.

## 1. Contract principles
- Preserve the current public endpoints while introducing versioned, typed contracts.
- Every observation must retain source, source timestamp, retrieval timestamp, currency, unit, price domain and quality state.
- Never combine spot/reference, exact-month futures, continuous futures, domestic physical quotes or indicative conversions into one series.
- A provider fallback is explicit and cannot silently become primary or trusted radar input.
- No credentials, raw authorization headers or private provider URLs in API responses.

## 2. Existing endpoint baseline (verified in current branch)
### GET /api/radar
Current implementation reads the Aethereal CSV and falls back to Yahoo Finance when the primary request fails. It returns instruments, history, provider metadata, quality summaries and a notice. Daily technical fields include EMA21/50/200, RSI14 and ATR14 when sufficient history exists. Yahoo fallback is marked unranked/blocked by data-quality logic. This is a prototype response, not yet a stable public schema.
- Query: years (bounded by current implementation to 3–5).
- Current response fields include: ok, provider, primaryProvider, primaryError (when fallback), frequency, years, from, updatedAt, count, available, qualitySummary, sourceManager, instruments, notice.
- Per-instrument fields include: symbol, name, provider, rows, latest, previous, changePct, history, indicators, score, signal, dataQualityGate and quality.
- Compatibility rule: do not remove existing fields until the UI migration is complete.

### GET /api/domestic-prices
Current implementation fetches coffee purchase quotes from Giacaphe.com and rubber factory SVR CV 50 quotes from the Vietnam Rubber Group portal. Other listed sources are source references only, not live adapters.
- Query parameters are not currently consumed.
- Current response: ok, version, updatedAt, categories, liveQuotes, sourceChecks, policy.
- Quote fields include category, type, product, value, currency, unit, region/company, source, sourceUrl, quoteDate, observedAt, status and note.
- Important: rubber factory quote is not a farm-gate latex purchase price; some quotes are LIVE_UNDATED.

## 3. Canonical response envelope (target)
All new normalized endpoints should return:
```json
{
  "schemaVersion": "1.0",
  "asOf": "ISO-8601 UTC",
  "requestId": "opaque-id",
  "data": [],
  "meta": {
    "sourceCount": 1,
    "qualityStatus": "VERIFIED|DEGRADED|STALE|UNAVAILABLE",
    "fallback": false,
    "warnings": []
  }
}
```
Errors:
```json
{ "schemaVersion":"1.0", "error": { "code":"INVALID_QUERY", "message":"...", "details":{} }, "requestId":"opaque-id" }
```
Use HTTP 400 for invalid parameters, 405 for unsupported methods, 502 for upstream/provider failure, and 503 for unavailable internal dependencies. Do not return HTTP 200 with fabricated or empty-as-valid prices.

## 4. Target normalized endpoints
These are proposed additions; they are not claimed to exist today.

### GET /api/v1/instruments
Query: category?, active?, limit?, cursor?
Returns instrument identity, canonical unit, allowed price domains and supported venues.

### GET /api/v1/quotes
Query: instrumentId or symbol (required), priceType (required), from?, to?, limit?
priceType enum: SPOT_REFERENCE, FUTURE_CONTRACT, CONTINUOUS_FUTURE, DOMESTIC_PHYSICAL, INDICATIVE_CONVERTED.
Each item: observationId, instrumentId, contractId?, priceType, value, currency, unit, venue?, location?, grade?, quoteCondition?, sourceId, sourceTimestamp, observedAt, qualityStatus, fallback, rollMethod?.
Reject ambiguous queries that omit priceType when more than one domain exists.

### GET /api/v1/futures
Query: rootSymbol (required), expiry? (exact YYYY-MM), includeContinuous=false.
Return exact contract identity and expiry. Continuous series must include rollMethod and constituent contract history.

### GET /api/v1/commodity-radar
Query: universe?, priceType?, asOf?
Return scores only for eligible observations. Include scoreVersion, inputObservationIds, computedAt, qualityStatus and exclusionReasons. Fallback/unverified inputs must not be ranked.

### GET /api/v1/macro
Query: indicators?, from?, to?
Return macro observations with publisher, frequency, releaseDate, observationPeriod and units. Do not imply daily/intraday freshness for periodic series.

### GET /api/v1/domestic-prices
Query: category?, type?, location?, grade?, from?, to?
Return physical quotes only where a real adapter has parsed a numeric value. SOURCE_ONLY entries belong in source catalogue, not liveQuotes.

### GET /api/v1/data-health
Return provider status, last successful fetch, latency, latest source timestamp, freshness threshold, failure code, coverage count and check time. Never return secrets.

## 5. Database schema (PostgreSQL target)
Use UUID primary keys, timestamptz for timestamps, numeric for prices/quantities, and explicit units/currencies. This is a logical schema; physical DDL and migrations require review.

### instruments
- id UUID PK
- symbol TEXT NOT NULL
- name TEXT NOT NULL
- category TEXT NOT NULL
- canonical_unit TEXT NOT NULL
- active BOOLEAN NOT NULL DEFAULT true
- created_at, updated_at TIMESTAMPTZ
- UNIQUE(symbol, category)

### venues
- id UUID PK; code TEXT UNIQUE NOT NULL; name TEXT NOT NULL; country_code CHAR(2)

### contracts
- id UUID PK; instrument_id UUID FK; venue_id UUID FK
- contract_code TEXT NOT NULL; expiry_month DATE NOT NULL
- contract_unit TEXT NOT NULL; currency CHAR(3) NOT NULL
- first_notice_date DATE NULL; last_trade_date DATE NULL
- UNIQUE(venue_id, contract_code, expiry_month)

### data_sources
- id UUID PK; code TEXT UNIQUE NOT NULL; display_name TEXT NOT NULL
- source_kind TEXT NOT NULL; base_trust TEXT NOT NULL
- terms_url TEXT NULL; entitlement_status TEXT NOT NULL
- enabled BOOLEAN NOT NULL DEFAULT false

### observations
- id UUID PK; instrument_id UUID FK; contract_id UUID NULL FK; venue_id UUID NULL FK; source_id UUID FK
- price_type TEXT NOT NULL; value NUMERIC(24,8) NOT NULL
- currency CHAR(3) NOT NULL; unit TEXT NOT NULL
- source_timestamp TIMESTAMPTZ NOT NULL; observed_at TIMESTAMPTZ NOT NULL
- quality_status TEXT NOT NULL; is_fallback BOOLEAN NOT NULL DEFAULT false
- raw_payload_ref TEXT NULL; metadata JSONB NOT NULL DEFAULT '{}'
- CHECK price_type in the five enumerated domains
- UNIQUE(source_id, instrument_id, contract_id, price_type, source_timestamp)

### domestic_quotes
- id UUID PK; instrument_id UUID FK; source_id UUID FK
- quote_type TEXT NOT NULL; product_grade TEXT NULL; location TEXT NOT NULL
- value NUMERIC(24,8) NOT NULL; currency CHAR(3) NOT NULL; unit TEXT NOT NULL
- quote_date DATE NULL; observed_at TIMESTAMPTZ NOT NULL
- status TEXT NOT NULL; tax_basis TEXT NULL; delivery_basis TEXT NULL; note TEXT NULL

### ingestion_runs
- id UUID PK; source_id UUID FK; started_at/finished_at TIMESTAMPTZ
- status TEXT NOT NULL; records_seen INTEGER; records_valid INTEGER; error_code TEXT NULL; metrics JSONB

### provider_health
- id UUID PK; source_id UUID FK; checked_at TIMESTAMPTZ NOT NULL
- status TEXT NOT NULL; latency_ms INTEGER NULL; last_source_timestamp TIMESTAMPTZ NULL
- freshness_seconds INTEGER NULL; error_code TEXT NULL; details JSONB

### data_quality_events
- id UUID PK; source_id UUID FK; instrument_id UUID NULL FK
- observation_id UUID NULL FK; event_type TEXT NOT NULL; severity TEXT NOT NULL
- detected_at TIMESTAMPTZ NOT NULL; details JSONB NOT NULL

### radar_scores
- id UUID PK; instrument_id UUID FK; score_version TEXT NOT NULL
- score NUMERIC(8,3) NULL; signal TEXT NOT NULL; computed_at TIMESTAMPTZ NOT NULL
- quality_status TEXT NOT NULL; exclusion_reasons JSONB NOT NULL
- input_observation_ids JSONB NOT NULL

### macro_observations
- id UUID PK; source_id UUID FK; indicator_code TEXT NOT NULL
- observation_period DATE NOT NULL; release_date DATE NULL
- value NUMERIC(24,8) NOT NULL; unit TEXT NOT NULL; currency CHAR(3) NULL
- observed_at TIMESTAMPTZ NOT NULL; quality_status TEXT NOT NULL

### backtest_runs
- id UUID PK; strategy_version TEXT NOT NULL; dataset_snapshot TEXT NOT NULL
- started_at/finished_at TIMESTAMPTZ; parameters JSONB NOT NULL
- costs_model JSONB NOT NULL; metrics JSONB; status TEXT NOT NULL

## 6. Indexes and retention
- observations: (instrument_id, price_type, source_timestamp DESC), (source_id, observed_at DESC), partial index for non-verified quality.
- domestic_quotes: (instrument_id, quote_type, location, observed_at DESC).
- provider_health: (source_id, checked_at DESC).
- data_quality_events: (detected_at DESC, severity).
- radar_scores: (computed_at DESC, score_version, score DESC).
- Raw payload retention is conditional on provider license; store a hash/reference if payload retention is prohibited.
- Partition observations by time only after volume benchmarks justify it. Do not add TimescaleDB pre-emptively.

## 7. Validation and acceptance
1. Contract tests for every endpoint: method, query validation, response schema and error codes.
2. Deterministic tests for unit/FX conversions, rounding, missing FX and invalid unit combinations.
3. Contract-month tests proving no futures month or spot/futures mixing.
4. Freshness and quality gates per provider; fallback always visible and unranked by default.
5. Domestic quote parser fixtures with dated and undated examples; distinguish purchase/factory/retail.
6. Verify source entitlement, symbol coverage, cadence, history depth and redistribution rights before enabling a source.
7. No schema migration or production promotion until reviewed against actual repository persistence and deployment configuration.

## 8. Open implementation decisions
Confirm provider licenses and symbol coverage; source-specific freshness thresholds; canonical units per instrument; domestic location/grade taxonomy; raw payload retention; expected history volume; and whether database persistence will use managed PostgreSQL/Supabase or another approved service.
