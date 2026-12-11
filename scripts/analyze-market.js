const fs = require("fs");
const path = require("path");

const dir = path.resolve(__dirname, "../reports");
const input = path.join(dir, "solana-market-intelligence-verified.json");

if (!fs.existsSync(input)) {
  console.error("File laporan terverifikasi tidak ditemukan:", input);
  process.exit(1);
}

const report = JSON.parse(fs.readFileSync(input, "utf8"));
const assets = report.market_analysis || [];

if (!assets.length) {
  console.error("Tidak ada data aset untuk dianalisis.");
  process.exit(1);
}

const num = v => v === null || v === undefined || v === "" ? null : (Number.isFinite(Number(v)) ? Number(v) : null);

function median(values) {
  const a = values.filter(Number.isFinite).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

const prepared = assets.map(a => {
  const change = num(a.change_24h_percent);
  const volume = num(a.volume_24h_usd);
  const cap = num(a.market_cap_usd);

  const ratio = volume !== null && cap > 0 ? volume / cap : null;

  return {
    id: a.id,
    name: a.name,
    symbol: a.symbol,
    price_usd: num(a.price_usd),
    change_24h_percent: change,
    market_cap_usd: cap,
    volume_24h_usd: volume,
    volume_market_cap_ratio: ratio,
    market_cap_rank: num(a.market_cap_rank),
    mint_status: a.id === "solana" ? "native_asset_no_mint_required" : (a.solana_mint_verification?.status || "not_verified"),
    mint_address: a.solana_mint_verification?.mint || null,
    original_signal: a.signal || "UNKNOWN"
  };
});

const changes = prepared
  .map(a => a.change_24h_percent)
  .filter(Number.isFinite);

const ratios = prepared
  .map(a => a.volume_market_cap_ratio)
  .filter(Number.isFinite);

const changeMedian = median(changes);
const changeMAD = median(
  changes.map(v => Math.abs(v - changeMedian))
);

const ratioMedian = median(ratios);
const ratioMAD = median(
  ratios.map(v => Math.abs(v - ratioMedian))
);

function robustScore(value, center, mad) {
  if (!Number.isFinite(value) || !Number.isFinite(center) ||
      !Number.isFinite(mad) || mad === 0) return null;
  return 0.6745 * (value - center) / mad;
}

for (const a of prepared) {
  const flags = [];

  a.price_change_robust_score =
    robustScore(a.change_24h_percent, changeMedian, changeMAD);

  a.volume_ratio_robust_score =
    robustScore(a.volume_market_cap_ratio, ratioMedian, ratioMAD);

  if (a.price_change_robust_score !== null &&
      Math.abs(a.price_change_robust_score) >= 3.5) {
    flags.push("UNUSUAL_PRICE_MOVEMENT");
  }

  if (a.volume_ratio_robust_score !== null &&
      a.volume_ratio_robust_score >= 3.5) {
    flags.push("UNUSUAL_VOLUME_RATIO");
  }

  if (a.volume_market_cap_ratio !== null &&
      a.volume_market_cap_ratio >= 1) {
    flags.push("HIGH_VOLUME_TO_MARKET_CAP");
  }

  if (a.mint_status !== "verified" && a.mint_status !== "native_asset_no_mint_required") {
    flags.push("MINT_NOT_VERIFIED");
  }

  a.anomaly_flags = flags;

  const change = a.change_24h_percent;
  const ratio = a.volume_market_cap_ratio;

  if (change !== null && change >= 5 && ratio !== null && ratio >= 0.1) {
    a.momentum_assessment = "STRONG_POSITIVE";
  } else if (change !== null && change > 0) {
    a.momentum_assessment = "POSITIVE";
  } else if (change !== null && change <= -5) {
    a.momentum_assessment = "NEGATIVE";
  } else if (change !== null && change < 0) {
    a.momentum_assessment = "WEAK_NEGATIVE";
  } else {
    a.momentum_assessment = "NEUTRAL_OR_UNAVAILABLE";
  }
}

const byChange = (a, b) =>
  (b.change_24h_percent ?? -Infinity) -
  (a.change_24h_percent ?? -Infinity);

const gainers = [...prepared].filter(a =>
  a.change_24h_percent !== null
).sort(byChange).slice(0, 10);

const losers = [...prepared].filter(a =>
  a.change_24h_percent !== null
).sort((a, b) =>
  a.change_24h_percent - b.change_24h_percent
).slice(0, 10);

const unusual = prepared.filter(a => a.anomaly_flags.length > 0);

const summary = {
  total_assets: prepared.length,
  verified_mints: prepared.filter(a => a.mint_status === "verified").length,
  unverified_mints: prepared.filter(a => a.mint_status === "not_verified").length,
  native_assets_no_mint_required: prepared.filter(a => a.mint_status === "native_asset_no_mint_required").length,
  positive_24h: prepared.filter(a => a.change_24h_percent > 0).length,
  negative_24h: prepared.filter(a => a.change_24h_percent < 0).length,
  neutral_or_missing_24h: prepared.filter(a =>
    a.change_24h_percent === null || a.change_24h_percent === 0
  ).length,
  unusual_assets: unusual.length,
  median_24h_change_percent: changeMedian,
  median_volume_market_cap_ratio: ratioMedian
};

const output = {
  generated_at: new Date().toISOString(),
  project: "Solana Market Intelligence",
  methodology: {
    momentum: "Descriptive assessment using 24h price change and volume/market-cap ratio.",
    volume_ratio: "24h trading volume divided by market capitalization; not a direct liquidity measurement.",
    anomaly_detection: "Robust median absolute deviation score, threshold absolute score >= 3.5.",
    volatility: "Not calculated; historical time-series data is not available in this snapshot."
  },
  summary,
  top_gainers: gainers,
  top_losers: losers,
  anomaly_watchlist: unusual,
  assets: prepared
};

const jsonPath = path.join(dir, "solana-market-analysis.json");
fs.writeFileSync(jsonPath, JSON.stringify(output, null, 2));

function pct(v) {
  return v === null ? "N/A" : `${v.toFixed(2)}%`;
}
function usd(v) {
  return v === null ? "N/A" :
    "$" + v.toLocaleString("en-US", { maximumFractionDigits: 2 });
}
function table(rows) {
  if (!rows.length) return "_Tidak ada data._";
  return [
    "| Aset | Perubahan 24 jam | Volume/Market Cap | Mint |",
    "|---|---:|---:|---|",
    ...rows.map(a =>
      `| ${a.name} (${a.symbol}) | ${pct(a.change_24h_percent)} | ${a.volume_market_cap_ratio === null ? "N/A" : (a.volume_market_cap_ratio * 100).toFixed(2) + "%"} | ${a.mint_status} |`
    )
  ].join("\n");
}

const md = [
  "# Solana Market Intelligence — Market Analysis",
  "",
  `Generated: ${output.generated_at}`,
  "",
  "## Ringkasan",
  "",
  `- Total aset dianalisis: ${summary.total_assets}`,
  `- Mint terverifikasi: ${summary.verified_mints}`,
  `- Mint belum terverifikasi: ${summary.unverified_mints}`,
  `- Aset naik 24 jam: ${summary.positive_24h}`,
  `- Aset turun 24 jam: ${summary.negative_24h}`,
  `- Aset dengan tanda anomali: ${summary.unusual_assets}`,
  `- Median perubahan harga: ${pct(summary.median_24h_change_percent)}`,
  `- Median rasio volume/market cap: ${summary.median_volume_market_cap_ratio === null ? "N/A" : (summary.median_volume_market_cap_ratio * 100).toFixed(2) + "%"}`,
  "",
  "## Top 10 Gainers",
  "",
  table(gainers),
  "",
  "## Top 10 Losers",
  "",
  table(losers),
  "",
  "## Anomaly Watchlist",
  "",
  unusual.length
    ? unusual.map(a =>
        `- **${a.name} (${a.symbol})**: ${a.anomaly_flags.join(", ")}`
      ).join("\n")
    : "Tidak ada anomali berdasarkan ambang yang digunakan.",
  "",
  "## Metodologi dan batasan",
  "",
  "- Momentum dihitung secara deskriptif dari perubahan harga 24 jam dan rasio volume/market cap.",
  "- Rasio volume/market cap bukan ukuran likuiditas langsung.",
  "- Anomali menggunakan robust median absolute deviation dengan ambang 3,5.",
  "- Snapshot satu waktu tidak cukup untuk menghitung volatilitas historis.",
  "- Verifikasi mint tidak membuktikan token aman, sah, atau bebas risiko.",
  "- Data pasar dapat berubah dan hasil ini bukan rekomendasi investasi.",
  ""
].join("\n");

const mdPath = path.join(dir, "solana-market-analysis.md");
fs.writeFileSync(mdPath, md);

console.log("\n=== ANALISIS SELESAI ===");
console.log("Aset dianalisis:", summary.total_assets);
console.log("Mint terverifikasi:", summary.verified_mints);
console.log("Gainers:", gainers.length);
console.log("Losers:", losers.length);
console.log("Anomali ditandai:", unusual.length);
console.log("JSON:", jsonPath);
console.log("Markdown:", mdPath);
