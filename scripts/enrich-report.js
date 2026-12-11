const fs = require("fs");
const path = require("path");

const dir = path.resolve(__dirname, "../reports");
const verification = JSON.parse(
  fs.readFileSync(path.join(dir, "solana-mint-verification.json"), "utf8")
);

const source = path.join(dir, verification.report);
const report = JSON.parse(fs.readFileSync(source, "utf8"));

const byId = new Map(
  (verification.results || []).map(item => [item.id, item])
);

let matched = 0;

function enrich(value) {
  if (!value || typeof value !== "object") return;

  if (Array.isArray(value)) {
    value.forEach(enrich);
    return;
  }

  if (typeof value.id === "string" && byId.has(value.id)) {
    const result = byId.get(value.id);
    value.solana_mint_verification = {
      status: result.verified ? "verified" : "unverified",
      mint: result.mint,
      token_program: result.owner
    };
    matched++;
  }

  Object.values(value).forEach(enrich);
}

enrich(report);

report.solana_verification_summary = {
  candidates: verification.candidates,
  verified: verification.valid,
  unverified: verification.unverified,
  matched_report_objects: matched,
  checked_at: verification.checkedAt
};

const output = path.join(
  dir,
  "solana-market-intelligence-verified.json"
);

fs.writeFileSync(output, JSON.stringify(report, null, 2));

console.log("Laporan gabungan berhasil dibuat.");
console.log("Objek aset yang diperkaya:", matched);
console.log("Mint terverifikasi:", verification.valid);
console.log("File:", output);
