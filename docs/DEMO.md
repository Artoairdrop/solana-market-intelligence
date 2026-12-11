# Demo Guide

## Objective

Demonstrate how CoinGecko market data and Solana mainnet account checks are combined into an asset research dashboard.

## Before the demo

1. Install Node.js and project dependencies.
2. Configure the CoinGecko API key in `.env`.
3. Ensure `.env` is not included in the repository or screen recording.
4. Confirm internet access to CoinGecko and Solana mainnet RPC.

## Run the pipeline

```bash
npm install
npm start
npm run verify:mints
npm run enrich
npm run analyze
npm run historical
npm run dashboard
```

Open:

http://127.0.0.1:4173/

## Suggested walkthrough

### 1. Market overview

Show total assets, 24-hour gainers and losers, and the median market movement.

Explain that these values are snapshots from CoinGecko market data.

### 2. Solana mint checks

Show the mint-check status and explain the difference between:

- Verified candidate mint account
- Unverified candidate
- Native SOL, which does not require an SPL mint

Clarify that the check is not a token security audit.

### 3. Historical trends

Select an asset and show its seven-day price history, percentage change, and daily-return sample standard deviation.

Explain that the prices are aggregated CoinGecko data, not an on-chain oracle feed.

### 4. Statistical review watchlist

Show the assets flagged by the MAD-based checks.

Explain that the flags identify unusual observations for further investigation and do not prove manipulation or fraud.

### 5. Asset explorer

Search for an asset and inspect its market metrics, mint status, and available information.

## Demo integrity

- Use the actual generated reports.
- Show report timestamps.
- Do not describe snapshots as continuous real-time streaming.
- Do not claim that the application executes trades or transactions.
- Do not describe mint checks as proof that a token is safe.
- Do not expose API credentials during the presentation.
