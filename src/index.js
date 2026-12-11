require("dotenv").config({ override: true });

const fs = require("node:fs");
const path = require("node:path");

const KEY = process.env.COINGECKO_API_KEY;
const BASE = "https://pro-api.coingecko.com/api/v3";
const RPC = "https://api.mainnet-beta.solana.com";
const MAX_CATEGORIES = 6;
const PER_PAGE = 100;

async function requestJSON(url, options = {}) {
  const response = await fetch(url, options);
  const raw = await response.text();
  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(`Respons bukan JSON (HTTP ${response.status}): ${raw.slice(0, 300)}`);
  }
  if (!response.ok) {
    const detail = data?.error || data?.status?.error_message || raw.slice(0, 300);
    throw new Error(`HTTP ${response.status} ${response.statusText}: ${JSON.stringify(detail)}`);
  }
  return data;
}

async function cg(endpoint, params = {}) {
  const url = new URL(BASE + endpoint);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return requestJSON(url.toString(), {
    headers: { "x-cg-pro-api-key": KEY, accept: "application/json" }
  });
}

async function getSolanaCategories() {
  // This endpoint returns category_id (unlike /coins/categories, which returns id).
  const categories = await cg("/coins/categories/list");
  if (!Array.isArray(categories)) {
    throw new Error("Format /coins/categories/list tidak sesuai: respons bukan array");
  }

  const matches = categories.filter(item =>
    typeof item.name === "string" &&
    /solana/i.test(item.name) &&
    typeof item.category_id === "string" &&
    item.category_id.length > 0
  );

  if (!matches.length) {
    throw new Error("Tidak ada kategori dengan nama Solana pada /coins/categories/list");
  }

  // Prefer broad ecosystem categories; if absent, query the available Solana-named categories.
  const preferred = matches.filter(item =>
    /ecosystem|chain|network/i.test(item.name)
  );
  const chosen = (preferred.length ? preferred : matches).slice(0, MAX_CATEGORIES);

  console.log("Kategori yang dipakai:");
  chosen.forEach(item => console.log(` - ${item.name} [${item.category_id}]`));
  return chosen;
}

async function getMarketsForCategory(category) {
  return cg("/coins/markets", {
    vs_currency: "usd",
    category: category.category_id,
    order: "market_cap_desc",
    per_page: PER_PAGE,
    page: 1,
    sparkline: false,
    price_change_percentage: "24h"
  });
}

async function getAllSolanaMarkets(categories) {
  const results = await Promise.allSettled(categories.map(getMarketsForCategory));
  const byId = new Map();
  const failures = [];

  results.forEach((result, index) => {
    const category = categories[index];
    if (result.status === "fulfilled" && Array.isArray(result.value)) {
      for (const coin of result.value) {
        if (coin && coin.id) byId.set(coin.id, coin);
      }
    } else {
      failures.push({
        category: category.name,
        error: result.reason?.message || "Unknown error"
      });
    }
  });

  if (!byId.size) {
    throw new Error(
      "Semua permintaan market gagal. " +
      failures.map(item => `${item.category}: ${item.error}`).join(" | ")
    );
  }

  const coins = [...byId.values()]
    .sort((a, b) => (b.market_cap || 0) - (a.market_cap || 0))
    .slice(0, 100);

  return { coins, failures };
}

async function getSolanaNetwork() {
  const result = await requestJSON(RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getEpochInfo",
      params: []
    })
  });
  if (result.error) throw new Error(`Solana RPC: ${JSON.stringify(result.error)}`);
  return result.result;
}

function classify(change) {
  if (change >= 5) return "STRONG MOMENTUM";
  if (change >= 1) return "POSITIVE";
  if (change <= -5) return "HIGH VOLATILITY";
  if (change <= -1) return "NEGATIVE";
  return "NEUTRAL";
}

function analyze(coins) {
  return coins.map(coin => {
    const change = Number(coin.price_change_percentage_24h ?? 0);
    return {
      id: coin.id,
      name: coin.name,
      symbol: String(coin.symbol || "").toUpperCase(),
      price_usd: coin.current_price,
      change_24h_percent: Number(change.toFixed(2)),
      market_cap_usd: coin.market_cap,
      volume_24h_usd: coin.total_volume,
      market_cap_rank: coin.market_cap_rank,
      signal: classify(change)
    };
  });
}

function fmt(value) {
  if (value === null || value === undefined) return "N/A";
  return Number(value).toLocaleString("en-US", { maximumFractionDigits: 8 });
}

async function main() {
  if (!KEY) {
    throw new Error("COINGECKO_API_KEY tidak ditemukan. Isi .env secara lokal; jangan kirim API key ke chat atau GitHub.");
  }

  console.log("\nSOLANA MARKET INTELLIGENCE");
  console.log("=========================");

  console.log("\n[1/4] Mengambil daftar kategori CoinGecko...");
  const categories = await getSolanaCategories();

  console.log("\n[2/4] Mengambil market data kategori Solana...");
  const { coins, failures } = await getAllSolanaMarkets(categories);
  console.log(`Token unik berhasil diambil: ${coins.length}`);

  console.log("\n[3/4] Memeriksa status jaringan Solana...");
  const network = await getSolanaNetwork();

  console.log("\n[4/4] Membuat analisis dan laporan...");
  const analysis = analyze(coins);
  const generatedAt = new Date().toISOString();
  const report = {
    generated_at: generatedAt,
    project: "Solana Market Intelligence",
    data_source: "CoinGecko Analyst API",
    categories: categories.map(({ name, category_id }) => ({ name, category_id })),
    solana_network: {
      epoch: network.epoch,
      slot: network.absoluteSlot,
      slot_index: network.slotIndex,
      slots_in_epoch: network.slotsInEpoch
    },
    category_fetch_warnings: failures,
    token_count: analysis.length,
    market_analysis: analysis,
    methodology: "Descriptive 24-hour price-change thresholds; not a prediction model.",
    disclaimer: "Research only. Not financial advice. Market data can be delayed or incomplete."
  };

  fs.mkdirSync("reports", { recursive: true });
  const stamp = generatedAt.replace(/[:.]/g, "-");
  const jsonPath = path.join("reports", `solana-${stamp}.json`);
  const mdPath = path.join("reports", `solana-${stamp}.md`);

  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));

  const markdown = [
    "# Solana Market Intelligence Report",
    "",
    `Generated: ${generatedAt}`,
    `Data source: ${report.data_source}`,
    `Categories: ${categories.map(c => c.name).join(", ")}`,
    "",
    "## Solana network snapshot",
    `- Epoch: ${network.epoch}`,
    `- Absolute slot: ${network.absoluteSlot}`,
    `- Slot index: ${network.slotIndex}`,
    `- Slots in epoch: ${network.slotsInEpoch}`,
    "",
    "## Token market analysis",
    "| Token | Price USD | 24h change | Market cap USD | Volume 24h USD | Signal |",
    "|---|---:|---:|---:|---:|---|",
    ...analysis.map(c =>
      `| ${c.name} (${c.symbol}) | ${fmt(c.price_usd)} | ${c.change_24h_percent}% | ${fmt(c.market_cap_usd)} | ${fmt(c.volume_24h_usd)} | ${c.signal} |`
    ),
    "",
    "## Data quality notes",
    `- Unique assets analyzed: ${analysis.length}`,
    `- Category request failures: ${failures.length}`,
    ...failures.map(f => `- ${f.category}: ${f.error}`),
    "",
    "## Methodology",
    "Signals are descriptive labels based only on reported 24-hour percentage change. They are not buy/sell recommendations and do not predict future prices.",
    "",
    "Research only. Not financial advice."
  ].join("\n");

  fs.writeFileSync(mdPath, markdown);
  console.log("\nSUCCESS");
  console.log(`Token dianalisis: ${analysis.length}`);
  console.log(`Solana epoch: ${network.epoch}`);
  console.log(`JSON: ${jsonPath}`);
  console.log(`Markdown: ${mdPath}`);
}

main().catch(error => {
  console.error("\nFAILED:", error.message);
  process.exitCode = 1;
});
