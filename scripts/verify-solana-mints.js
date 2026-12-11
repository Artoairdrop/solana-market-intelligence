const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

const ENV_PATH = path.resolve(__dirname, "../.env");
const KEY = dotenv.parse(fs.readFileSync(ENV_PATH, "utf8"))
  .COINGECKO_API_KEY;

const RPC = "https://api.mainnet-beta.solana.com";
const BASE = "https://pro-api.coingecko.com/api/v3";

const TOKEN_PROGRAMS = new Set([
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"
]);

async function main() {
  if (!KEY) throw new Error("API key tidak ditemukan di .env");

  const dir = path.resolve(__dirname, "../reports");

  const files = fs.readdirSync(dir)
    .filter(f => f.endsWith(".json") &&
      f !== "solana-mint-verification.json")
    .map(name => ({
      name,
      time: fs.statSync(path.join(dir, name)).mtimeMs
    }))
    .sort((a, b) => b.time - a.time);

  if (!files.length) throw new Error("Laporan JSON tidak ditemukan");

  const reportFile = files[0].name;
  const report = JSON.parse(
    fs.readFileSync(path.join(dir, reportFile), "utf8")
  );

  const ids = new Set();

  function walk(value) {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (typeof value.id === "string") ids.add(value.id);
    Object.values(value).forEach(walk);
  }

  walk(report);

  console.log("Laporan:", reportFile);
  console.log("ID aset ditemukan:", ids.size);
  console.log("Key dibaca langsung dari .env:", Boolean(KEY));

  const url = new URL(`${BASE}/coins/list`);
  url.searchParams.set("include_platform", "true");
  url.searchParams.set("x_cg_pro_api_key", KEY);

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`CoinGecko HTTP ${response.status}: ${
      (await response.text()).slice(0, 300)
    }`);
  }

  const coins = await response.json();

  const candidates = coins
    .filter(c => ids.has(c.id) && c.platforms?.solana)
    .map(c => ({
      id: c.id,
      name: c.name,
      mint: c.platforms.solana
    }))
    .filter(c => typeof c.mint === "string" && c.mint.length > 20);

  console.log("Aset dengan alamat Solana:", candidates.length);

  let valid = 0;
  let invalid = 0;
  const results = [];

  for (let i = 0; i < candidates.length; i += 100) {
    const batch = candidates.slice(i, i + 100);

    const rpc = await fetch(RPC, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getMultipleAccounts",
        params: [
          batch.map(c => c.mint),
          {encoding: "base64", commitment: "finalized"}
        ]
      })
    });

    if (!rpc.ok) throw new Error(`Solana RPC HTTP ${rpc.status}`);

    const result = await rpc.json();
    if (result.error) throw new Error(JSON.stringify(result.error));

    batch.forEach((coin, index) => {
      const account = result.result.value[index];
      let isMint = false;

      if (account && TOKEN_PROGRAMS.has(account.owner)) {
        const data = Buffer.from(account.data[0], "base64");
        isMint = data.length >= 82 && data[45] === 1;
      }

      if (isMint) valid++;
      else invalid++;

      results.push({
        ...coin,
        verified: isMint,
        owner: account?.owner || null
      });

      console.log(
        isMint ? "VALID " : "CHECK ",
        coin.name, "|", coin.mint
      );
    });
  }

  const output = {
    report: reportFile,
    checkedAt: new Date().toISOString(),
    candidates: candidates.length,
    valid,
    unverified: invalid,
    results
  };

  fs.writeFileSync(
    path.join(dir, "solana-mint-verification.json"),
    JSON.stringify(output, null, 2)
  );

  console.log("\n===== HASIL VERIFIKASI =====");
  console.log("Kandidat:", candidates.length);
  console.log("Mint valid:", valid);
  console.log("Tidak terverifikasi:", invalid);
  console.log("Laporan: reports/solana-mint-verification.json");
}

main().catch(err => {
  console.error("GAGAL:", err.message);
  process.exitCode = 1;
});
