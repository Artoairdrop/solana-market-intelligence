# Methodology

## 1. Market data collection

The collector uses CoinGecko Pro API endpoints to retrieve category metadata and market information.

The market dataset includes fields such as:

- Asset ID, name, and symbol
- USD price
- 24-hour percentage change
- Market capitalization
- 24-hour trading volume
- Market capitalization rank

Assets are deduplicated by CoinGecko asset ID.

Category membership is a discovery mechanism. It does not establish that every listed asset is natively issued on Solana.

## 2. Solana mint account checks

CoinGecko platform metadata is used to identify candidate Solana mint addresses.

The verifier requests account information from Solana mainnet using `getMultipleAccounts` with finalized commitment.

A candidate passes the implemented check when:

1. The account exists.
2. Its owner is the SPL Token Program or Token-2022 Program.
3. The account data is at least 82 bytes.
4. The initialized byte at offset 45 is set to 1.

Native SOL is treated separately because it is not an SPL token mint.

A passing result confirms only the implemented account-owner and initialized-layout checks. It does not establish token legitimacy, authority configuration, liquidity, market integrity, or safety.

Assets without a candidate address are not automatically invalid; they remain unverified by this procedure.

## 3. Market ratios

The volume-to-market-cap ratio is:

```text
24-hour trading volume / market capitalization
```

This is a comparative market activity metric. It is not a direct measure of order-book depth, slippage, executable liquidity, or available reserves.

## 4. Robust outlier scoring

The analysis calculates the median and median absolute deviation (MAD) for:

- 24-hour price changes
- Volume-to-market-cap ratios

The robust score is:

```text
0.6745 * (value - median) / MAD
```

The implementation flags an unusual price movement when the absolute robust score is at least 3.5. It flags an unusual volume ratio when the positive robust score is at least 3.5.

A separate flag is applied when volume-to-market-cap is at least 1.

These are review signals. A flagged asset is not necessarily manipulated, fraudulent, or unsafe. Stablecoins and assets with unusual trading activity can also be flagged.

## 5. Momentum assessment

The project assigns descriptive labels using 24-hour price change and volume-to-market-cap ratio.

These labels summarize observed data. They are not predictive models and do not indicate guaranteed future performance.

## 6. Historical analysis

The historical script requests seven days of CoinGecko market-chart data for up to 20 assets selected by market capitalization.

Seven-day price change:

```text
((last observed price - first observed price) / first observed price) * 100
```

Daily-return sample standard deviation is calculated from consecutive observed price returns.

It is not annualized volatility. The number of observations can vary depending on API response data.

Historical prices are aggregated CoinGecko market data. They are not necessarily prices observed directly on Solana.

## 7. Time and freshness

Each report records a generation timestamp. Results represent the data returned during that run. Users should rerun the pipeline to obtain a newer snapshot.

## 8. Limitations

- API availability and rate limits can affect collection.
- CoinGecko category coverage can change.
- Cross-chain and wrapped assets may appear in ecosystem categories.
- Account-layout checks are not a comprehensive token audit.
- Volume and market capitalization do not reveal actual executable liquidity.
- Statistical outliers require human review and additional evidence.
- Historical analysis is limited to the requested period and selected assets.

The project is intended for research and exploration, not investment advice.
