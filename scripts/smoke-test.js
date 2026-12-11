const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const required = [
  "src/index.js",
  "scripts/verify-solana-mints.js",
  "scripts/enrich-report.js",
  "scripts/analyze-market.js",
  "scripts/historical-analysis.js",
  "scripts/dashboard-server.js",
  "dashboard/index.html",
  "scripts/dashboard-security-test.js",
  "docs/ARCHITECTURE.md",
  "docs/METHODOLOGY.md",
  "docs/DEMO.md",
  ".env.example"
];

let failed = false;

for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) {
    console.error("MISSING:", file);
    failed = true;
  }
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

for (const script of [
  "start", "check", "verify:mints", "enrich",
  "analyze", "historical", "dashboard"
]) {
  if (!pkg.scripts?.[script]) {
    console.error("MISSING npm script:", script);
    failed = true;
  }
}

for (const file of [
  "src/index.js",
  "scripts/verify-solana-mints.js",
  "scripts/enrich-report.js",
  "scripts/analyze-market.js",
  "scripts/historical-analysis.js",
  "scripts/dashboard-server.js"
]) {
  const result = spawnSync(process.execPath, [
    "--check", path.join(root, file)
  ], { encoding: "utf8" });

  if (result.status !== 0) {
    console.error("SYNTAX ERROR:", file, result.stderr);
    failed = true;
  }
}

const ignore = fs.readFileSync(path.join(root, ".gitignore"), "utf8");

if (!/^\.env$/m.test(ignore)) {
  console.error("SECURITY: .env is not ignored");
  failed = true;
}

if (!fs.readFileSync(path.join(root, ".env.example"), "utf8")
  .includes("COINGECKO_API_KEY=")) {
  console.error("CONFIG: API key placeholder missing");
  failed = true;
}


const securityTest = spawnSync(process.execPath, [
  path.join(root, "scripts/dashboard-security-test.js")
], { encoding: "utf8" });

if (securityTest.status !== 0) {
  console.error("DASHBOARD SECURITY TEST FAILED:");
  console.error(securityTest.stdout || "");
  console.error(securityTest.stderr || "");
  failed = true;
} else {
  process.stdout.write(securityTest.stdout);
}

if (failed) process.exit(1);

console.log("PASS: files, npm scripts, syntax and .env ignore checks.");
console.log("NOTE: external APIs and market-data correctness are not tested.");
