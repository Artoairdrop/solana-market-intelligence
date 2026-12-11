const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

const ROOT = path.resolve(__dirname, "..");
const REPORTS = path.join(ROOT, "reports");

const env = dotenv.parse(
  fs.readFileSync(path.join(ROOT, ".env"))
);

const KEY = env.COINGECKO_API_KEY;
const INPUT = path.join(
  REPORTS,
  "solana-market-intelligence-verified.json"
);

const OUTPUT = path.join(
  REPORTS,
  "solana-historical-analysis.json"
);

const MARKDOWN = path.join(
  REPORTS,
  "solana-historical-analysis.md"
);

const BASE = "https://pro-api.coingecko.com/api/v3";
const LIMIT = 20;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function pct(a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === 0) {
    return null;
  }
  return ((b - a) / a) * 100;
}

function standardDeviation(values) {
  if (values.length < 2) return null;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const variance = values.reduce(
    (s, v) => s + Math.pow(v - mean, 2), 0
  ) / (values.length - 1);
  return Math.sqrt(variance);
}

async function fetchHistory(id) {
  const url = new URL(`${BASE}/coins/${encodeURIComponent(id)}/market_chart`);
  url.searchParams.set("vs_currency", "usd");
  url.searchParams.set("days", "7");
  url.searchParams.set("interval", "daily");

  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, {
      headers: { "x-cg-pro-api-key": KEY }
    });

    if (response.ok) return await response.json();

    const body = await response.text();

    if (response.status === 429 || response.status >= 500) {
      await sleep(2000 * (attempt + 1));
      continue;
    }

    throw new Error(`HTTP ${response.status}: ${body.slice(0, 250)}`);
  }

  throw new Error("Gagal setelah beberapa percobaan");
}

async function main() {
  if (!KEY) throw new Error("COINGECKO_API_KEY tidak ditemukan di .env");
  if (!fs.existsSync(INPUT)) throw new Error("File laporan utama tidak ditemukan");

  const source = JSON.parse(fs.readFileSync(INPUT, "utf8"));
  const assets = [...source.market_analysis]
    .filter(a => a.id && Number.isFinite(Number(a.market_cap_usd)))
    .sort((a, b) => Number(b.market_cap_usd) - Number(a.market_cap_usd))
    .slice(0, LIMIT);

  const results = [];
  const errors = [];

  console.log(`Mengambil data historis ${assets.length} aset...`);

  for (let i = 0; i < assets.length; i++) {
    const asset = assets[i];
    console.log(`[${i + 1}/${assets.length}] ${asset.symbol} (${asset.id})`);

    try {
      const data = await fetchHistory(asset.id);
      const prices = (data.prices || [])
        .filter(p => Array.isArray(p) && Number.isFinite(Number(p[1])))
        .map(p => ({ timestamp: p[0], price_usd: Number(p[1]) }));

      if (prices.length < 2) {
        throw new Error("Data historis tidak cukup");
      }

      const first = prices[0].price_usd;
      const last = prices[prices.length - 1].price_usd;

      const returns = [];
      for (let j = 1; j < prices.length; j++) {
        const r = pct(prices[j - 1].price_usd, prices[j].price_usd);
        if (r !== null) returns.push(r);
      }

      const volatility = standardDeviation(returns);

      results.push({
        id: asset.id,
        name: asset.name,
        symbol: asset.symbol,
        price_now_usd: last,
        price_change_7d_percent: pct(first, last),
        daily_return_stddev_percent: volatility,
        observations: prices.length,
        historical_prices: prices,
        source: "CoinGecko Pro API"
      });
    } catch (error) {
      errors.push({ id: asset.id, error: error.message });
      console.log(`  Gagal: ${error.message}`);
    }

    await sleep(1500);
  }

  const report = {
    generated_at: new Date().toISOString(),
    project: "Solana Market Intelligence",
    data_source: "CoinGecko Pro API",
    period: "7 days",
    requested_assets: assets.length,
    successful_assets: results.length,
    failed_assets: errors.length,
    methodology: {
      seven_day_change: "Persentase perubahan dari harga observasi pertama ke terakhir.",
      daily_return_stddev: "Simpangan baku sampel dari perubahan persentase antarobservasi harian; bukan volatilitas tahunan."
    },
    assets: results,
    errors
  };

  fs.writeFileSync(OUTPUT, JSON.stringify(report, null, 2));

  const lines = [
    "# Solana Market Intelligence — Historical Analysis",
    "",
    `Generated: ${report.generated_at}`,
    `Source: ${report.data_source}`,
    `Period: ${report.period}`,
    `Successful assets: ${results.length}/${assets.length}`,
    "",
    "| Asset | 7D change | Daily return std. dev. | Observations |",
    "|---|---:|---:|---:|"
  ];

  for (const a of results) {
    lines.push(
      `| ${a.name} (${a.symbol}) | ${a.price_change_7d_percent?.toFixed(2) ?? "N/A"}% | ${a.daily_return_stddev_percent?.toFixed(3) ?? "N/A"}% | ${a.observations} |`
    );
  }

  lines.push("", "## Errors", "");
  if (!errors.length) lines.push("Tidak ada error.");
  for (const e of errors) lines.push(`- ${e.id}: ${e.error}`);

  lines.push(
    "",
    "Catatan: hasil ini adalah analisis data pasar, bukan prediksi harga atau rekomendasi investasi."
  );

  fs.writeFileSync(MARKDOWN, lines.join("\n"));

  console.log("\n=== SELESAI ===");
  console.log(`Berhasil: ${results.length}/${assets.length}`);
  console.log(`JSON: ${OUTPUT}`);
  console.log(`Markdown: ${MARKDOWN}`);
}

main().catch(error => {
  console.error("ERROR:", error.message);
  process.exitCode = 1;
});
