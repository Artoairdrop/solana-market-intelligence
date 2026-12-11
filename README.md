# Solana Market Intelligence

A CoinGecko-powered market analytics and Solana mint-verification dashboard.

Solana Market Intelligence combines CoinGecko market data with Solana mainnet account checks to help users explore ecosystem assets, compare market movements, inspect historical trends, and review statistical outliers.

## Features

- Fetches asset market data from the CoinGecko Pro API.
- Discovers assets through CoinGecko category metadata.
- Checks Solana mint account ownership and initialized mint layout.
- Separates native SOL from SPL token mint checks.
- Calculates 24-hour gainers, losers, market ratios, and descriptive momentum.
- Flags statistical outliers using robust median absolute deviation (MAD).
- Retrieves seven-day historical market data for up to 20 assets.
- Calculates seven-day price change and daily-return sample standard deviation.
- Provides a local dashboard with asset search, filters, charts, and watchlists.
- Exports JSON and Markdown reports.


## How CoinGecko API is used

CoinGecko API is a core data source. The pipeline uses its Solana ecosystem category metadata to discover assets, market endpoints for current price and market metrics, and historical endpoints for seven-day price observations. These data power the dashboard, gainers and losers, market comparisons, and historical analysis.

Market prices are aggregated CoinGecko data, not Solana oracle prices or direct on-chain trades. See the [CoinGecko attribution guide](https://brand.coingecko.com/resources/attribution-guide).

## How Solana is used

The project queries Solana mainnet through JSON-RPC to inspect candidate mint accounts. It checks account ownership against the SPL Token and Token-2022 programs and validates the initialized mint layout. Native SOL is handled separately because it does not have an SPL mint account.

This is an on-chain account check, not a token security audit. It does not prove that a token is legitimate, liquid, safe, or free from malicious authorities.

## Hackathon build scope (December 2026)

The submission build includes the integrated CoinGecko market-data pipeline, Solana mainnet mint-account checks, seven-day historical analysis, the interactive research dashboard, and automated tests. Dashboard XSS regression tests and historical-chart validation were added during this build period.

## Demo video

Watch the recorded project walkthrough: [Solana Market Intelligence – Hackathon Demo](https://youtube.com/shorts/Q0bhAOiLzZw).

The video is hosted on YouTube. Confirm its visibility is **Unlisted** or **Public** before submitting so judges can access it; a Private video cannot be viewed by judges.

## Demo screenshots

The following screenshots are genuine captures of the running dashboard.

### Market overview
![Market overview](docs/screenshots/Screenshot_2026-12-11-20-34-31-63_40deb401b9ffe8e1df2f1cc5ba480b12.jpg)

### Asset analysis
![Asset analysis](docs/screenshots/Screenshot_2026-12-11-20-34-53-56_40deb401b9ffe8e1df2f1cc5ba480b12.jpg)

### Statistical review
![Statistical review](docs/screenshots/Screenshot_2026-12-11-20-35-00-34_40deb401b9ffe8e1df2f1cc5ba480b12.jpg)

### Historical chart
![Historical chart](docs/screenshots/Screenshot_2026-12-11-20-35-15-56_40deb401b9ffe8e1df2f1cc5ba480b12.jpg)
## Technology

- Node.js
- CoinGecko Pro API
- Solana mainnet JSON-RPC
- HTML, CSS, and JavaScript dashboard
- dotenv

## Requirements

- Node.js 18 or newer
- npm
- CoinGecko API key with access to the required endpoints
- Internet access

## Installation

```bash
git clone https://github.com/Artoairdrop/solana-market-intelligence.git
cd solana-market-intelligence
npm install
cp .env.example .env
```

Edit `.env` locally:

```env
COINGECKO_API_KEY=YOUR_API_KEY
```

Never publish `.env` or expose the API key in screenshots, logs, source code, or commits.

## Run the data pipeline

Run these commands in order:

```bash
# 1. Fetch current market data and Solana epoch
npm start

# 2. Verify candidate Solana mint accounts
npm run verify:mints

# 3. Combine market data with mint verification
npm run enrich

# 4. Calculate market statistics and outlier flags
npm run analyze

# 5. Retrieve seven-day historical market data
npm run historical
```

Generated reports are written to `reports/`.

## Start the dashboard

```bash
npm run dashboard
```

Open this address in a browser on the same device:

http://127.0.0.1:4173/

The dashboard server binds to localhost and is intended for local demonstration.

If port 4173 is already in use, stop the existing dashboard process before starting another instance.

## Main outputs

| File | Description |
|---|---|
| solana-mint-verification.json | Results of candidate mint account checks |
| solana-market-intelligence-verified.json | Market data enriched with mint status |
| solana-market-analysis.json | Market metrics, gainers, losers, and outlier watchlist |
| solana-historical-analysis.json | Seven-day historical analysis |
| solana-market-analysis.md | Human-readable market report |
| solana-historical-analysis.md | Human-readable historical report |

Generated reports are local outputs and are excluded from Git by default.

## Important methodology notes

- CoinGecko category membership does not prove that an asset is native to Solana.
- Mint verification checks account ownership against the SPL Token and Token-2022 programs and checks the initialized mint layout.
- Native SOL does not require an SPL mint account.
- Mint verification is not a token security audit.
- Volume divided by market capitalization is not a direct liquidity measurement.
- MAD outlier flags are statistical review signals, not proof of fraud or manipulation.
- Historical prices are aggregated CoinGecko market data, not Solana on-chain oracle prices.
- Daily-return standard deviation is a sample statistic and is not annualized.
- Results are snapshots generated at the displayed timestamps, not guaranteed real-time streaming data.

## Limitations

This project is a market research and analytics tool. It does not execute trades, submit transactions, manage wallets, predict guaranteed returns, or certify token safety.

See [Methodology](docs/METHODOLOGY.md), [Architecture](docs/ARCHITECTURE.md), and [Demo Guide](docs/DEMO.md).

## Security

- Keep API keys in `.env`.
- Do not commit `.env`.
- Do not share private keys or wallet seed phrases.
- Review generated files before publishing.
- Use a trusted RPC endpoint and validate external API responses.

## License

Add the license required by your project or hackathon submission before public distribution.
