const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const html = fs.readFileSync("dashboard/index.html", "utf8");
const match = html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i);

assert.ok(match, "Dashboard script ditemukan");

const payload = '<img src=x onerror="alert(1)">';
const escaped = '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;';

const elements = {};
function getElement(id) {
  if (!elements[id]) {
    elements[id] = {
      innerHTML: "",
      textContent: "",
      value: id === "historical-select" ? payload : (id === "filter" ? "all" : ""),
      addEventListener() {}
    };
  }
  return elements[id];
}

const report = {
  summary: {
    total_assets: payload,
    verified_mints: 99,
    unverified_mints: 1,
    native_assets_no_mint_required: 1,
    positive_24h: 1,
    negative_24h: 1,
    unusual_assets: 0,
    median_24h_change_percent: 1
  },
  assets: [{
    id: payload,
    name: payload,
    symbol: payload,
    mint_status: "verified",
    price_usd: 1,
    change_24h_percent: 2,
    volume_24h_usd: 100,
    volume_market_cap_ratio: 0.1
  }],
  top_gainers: [{
    symbol: payload,
    change_24h_percent: 2
  }],
  top_losers: [{
    symbol: payload,
    change_24h_percent: -2
  }],
  anomaly_watchlist: [{
    name: payload,
    symbol: payload,
    change_24h_percent: 2,
    anomaly_flags: [payload]
  }],
  generated_at: payload
};

const historical = {
  assets: [{
    id: payload,
    name: payload,
    symbol: payload,
    price_change_7d_percent: 2,
    daily_return_stddev_percent: 1,
    historical_prices: [
      { price_usd: 1 },
      { price_usd: 2 },
      { price_usd: "invalid" },
      { price_usd: 3 }
    ]
  }]
};

const context = {
  document: { getElementById: getElement },
  fetch: async url => ({
    ok: true,
    json: async () => url === "/api/report" ? report : historical
  }),
  console,
  Number,
  String,
  Math,
  Array,
  Object,
  JSON
};

vm.createContext(context);
vm.runInContext(match[1], context);

(async () => {
  await new Promise(resolve => setImmediate(resolve));

  const targets = [
    "metrics",
    "gainers",
    "losers",
    "anomalies",
    "assets",
    "historical-select",
    "historical-table"
  ];

  for (const id of targets) {
    const output = elements[id].innerHTML;
    assert.ok(output.includes(escaped), id + " harus meng-escape payload");
    assert.ok(!output.includes(payload), id + " tidak boleh memuat payload mentah");
  }

  const chart = elements["historical-chart"].innerHTML;
  assert.ok(chart.includes("<svg"), "Grafik SVG harus terbentuk");
  assert.ok(!chart.includes("NaN"), "Grafik tidak boleh berisi NaN");
  assert.ok(!chart.includes("Infinity"), "Grafik tidak boleh berisi Infinity");

  console.log("PASS: XSS payload escaped in all tested dashboard HTML sinks.");
  console.log("PASS: historical chart rejects invalid numeric observations.");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
