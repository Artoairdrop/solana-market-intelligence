# Architecture

## Overview

Solana Market Intelligence is a Node.js data pipeline with a local web dashboard.

It combines two independent data sources:

1. CoinGecko Pro API: asset metadata, market prices, market capitalization, trading volume, and historical market observations.
2. Solana mainnet JSON-RPC: network epoch information and account data used for candidate mint checks.

## Data flow

```text
CoinGecko API
     |
     v
src/index.js
     |
     v
Initial market report
     |
     v
scripts/verify-solana-mints.js <---- CoinGecko platform metadata
     |
     v
Solana mainnet RPC
     |
     v
Mint verification report
     |
     v
scripts/enrich-report.js
     |
     v
Enriched market report
     |
     +-----------------------------+
     |                             |
     v                             v
scripts/analyze-market.js   scripts/historical-analysis.js
     |                             |
     v                             v
Market analysis report      Historical analysis report
     |                             |
     +--------------+--------------+
                    |
                    v
          Local dashboard server
                    |
                    v
             dashboard/index.html
```

## Components

### Market data collector

`src/index.js`

- Reads the CoinGecko API key from local environment configuration.
- Requests CoinGecko category metadata.
- Selects relevant Solana ecosystem categories.
- Retrieves market data for category assets.
- Deduplicates assets.
- Reads the current Solana epoch using `getEpochInfo`.
- Writes timestamped JSON and Markdown reports.

### Mint verification

`scripts/verify-solana-mints.js`

- Reads asset identifiers from a generated report.
- Retrieves CoinGecko platform metadata.
- Finds candidate Solana mint addresses.
- Queries Solana mainnet using `getMultipleAccounts`.
- Checks account ownership against supported token programs.
- Checks the initialized mint layout.
- Writes a verification report.

### Report enrichment

`scripts/enrich-report.js`

Combines the market report with mint verification results to produce an enriched dataset for downstream analysis.

### Market analysis

`scripts/analyze-market.js`

Calculates:

- 24-hour price changes.
- Volume-to-market-cap ratios.
- Median and median absolute deviation.
- Robust statistical scores.
- Gainers and losers.
- Descriptive momentum assessments.
- Statistical review flags.

### Historical analysis

`scripts/historical-analysis.js`

Requests seven-day CoinGecko market history for up to 20 assets selected by market capitalization. It calculates seven-day price change and sample standard deviation of observed daily returns.

### Dashboard

`dashboard/index.html` and `scripts/dashboard-server.js`

The local dashboard presents market metrics, historical analysis, gainers, losers, outlier review signals, and asset-level information.

The dashboard reads generated report files through local API routes. It does not independently guarantee live market updates.

## Data boundaries

CoinGecko provides aggregated market information and platform metadata. Solana RPC provides account and network state. These sources serve different purposes and should not be treated as interchangeable.

The project does not currently execute swaps, submit transactions, connect wallets, or provide an on-chain price oracle.
