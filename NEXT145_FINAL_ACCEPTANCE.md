# NEXT145 — Final Audit & Preview Acceptance

## Scope and safety
- Final milestone for the current Commodity Radar AI delivery sequence.
- All changes are isolated to branch `next145-final-acceptance`.
- Production branch and Production deployment were not changed.
- No trading orders are placed by this QA work.

## Changes in NEXT145
- Hardened `api/intraday.js`: rejects invalid/non-positive OHLC, impossible high/low ranges, invalid or negative volume, invalid timestamps, and duplicate timestamps before returning candles.
- Added response quality counters: sourceRows, invalidOHLC, invalidVolume, invalidTimestamp, duplicateTimestamp, acceptedRows.
- Keeps missing volume as zero (provider may omit volume); no synthetic price candles are created.

## Evidence collected
- NEXT144 commit: `248be4304685327c9121189e6b22e514d98447c3`.
- NEXT144 Vercel Preview deployment: `READY`, target `preview`, URL:
  https://commodity-radar-ai-next85-lxt0v20ma-phanxuanhung82-4667.vercel.app
- GitHub combined commit status for NEXT144: Vercel = success.
- GitHub Actions push workflow runs returned an empty list for NEXT144.
- Vercel runtime log query for NEXT144 Preview, last 50 minutes, levels warning/error/fatal: no matching logs found. This is not proof of functional correctness or that every route was exercised.
- Static source checks on NEXT144 confirmed the Android QA panel, run/export buttons, timeframe and indicator checks, manual touch-test disclosure, and NEXT145 checklist are present.
- NEXT144 code was not subjected to a physical Android touch/pinch test.

### NEXT145 live Preview checks (2026-12-21)
- NEXT145 Vercel Preview deployment: READY, target preview, deployment ID dpl_9xX656uV1csoBsBZGEF4P7vBUSRD.
- Preview URL: https://commodity-radar-ai-next85-9rfvlklj9-phanxuanhung82-4667.vercel.app
- GitHub combined commit status for NEXT145: Vercel = success. GitHub Actions push workflow runs: none returned.
- Root page: HTTP 200.
- /api/radar?years=5: HTTP 200, 25 symbols returned, 23 have at least 200 bars. Aggregate quality summary reports 768 invalid OHLC rows, 0 duplicate dates, 1,473 zero-volume rows, and 16 large daily moves.
- Per-symbol Data Quality Gate: 11 PASS, 14 BLOCK. BLOCK reasons include missing history (CC=F and LBS=F), fallback/unranked provider (CT=F, ZM=F, ZL=F, KE=F, OJ=F, HE=F, GF=F), and large-move review flags (NG=F, HO=F, SI=F, HG=F, ZW=F). Flags can overlap.
- Intraday API for GC=F returned HTTP 200 on 1m, 5m, 15m, 1h and 4h; counts returned were 7,385 / 13,441 / 4,494 / 13,738 / 3,719 respectively. 4h is aggregated from 1h.
- Intraday quality filtering rejected 1,769/9,154 (1m), 3,423/16,864 (5m), 1,129/5,623 (15m), and 3,655/17,393 (1h) source rows as invalid OHLC; no invalid timestamps, duplicate timestamps, or invalid-volume rows were reported in these samples. This is a meaningful source-data rejection rate; inspect provider null/partial bars and chart gaps before treating intraday as fully accepted.
- Invalid symbol request returned HTTP 400 as expected.
- Preview runtime logs query for the last 50 minutes at warning/error/fatal levels returned no matching logs. This is not proof that every route was exercised or bug-free.

## Acceptance status
- Source integrity / branch isolation: PASS (changes committed only to the feature branch).
- NEXT144 and NEXT145 Preview builds: PASS (Vercel READY; Vercel commit status success).
- Root and tested API routes: PASS for HTTP response/shape checks only.
- Data quality acceptance across 25 symbols: BLOCKED / CONDITIONAL (11 PASS, 14 BLOCK; 2 symbols have no history and fallback symbols remain unranked).
- Intraday data acceptance: CONDITIONAL; source bars are filtered, but invalid OHLC rejection rates are substantial and need provider-level investigation.
- Physical Android interaction (back, pinch zoom, pan, rotate, indicator toggles): MANUAL ACCEPTANCE REQUIRED.
- Full browser interaction and visual regression: NOT RUN.

## Manual acceptance checklist
1. Open the NEXT145 Preview URL after its deployment becomes READY.
2. Load Radar and verify the 25-symbol universe audit; do not interpret missing provider data as a passing result.
3. Open a symbol with history; test 1D/1W/1M and 4H/1H/15m/5m/1m. Confirm missing provider data produces a clear error rather than fabricated candles.
4. Run Android UI & Chart QA; resolve any BLOCK results.
5. On a physical Android device, test back/list, pinch zoom, horizontal pan, fit chart, fullscreen, timeframe changes, indicator toggles, and screen rotation.
6. Exercise one API intraday request and verify the returned `quality` counters; confirm malformed candles are excluded.
7. Record any failure with symbol, timeframe, timestamp, screenshot, and API response.

## Final decision
NEXT145 code audit is complete as a source-level milestone. Overall product acceptance remains **CONDITIONAL** until NEXT145 Preview is READY and the manual Android and live API checks above are completed. Do not promote to Production based solely on this document.
