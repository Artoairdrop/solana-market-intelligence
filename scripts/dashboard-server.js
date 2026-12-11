const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const HTML = path.join(ROOT, "dashboard", "index.html");
const REPORT = path.join(ROOT, "reports", "solana-market-analysis.json");
const HOST = "127.0.0.1";
const PORT = 4173;

const server = http.createServer((req, res) => {
  if (req.url === "/") {
    if (!fs.existsSync(HTML)) {
      res.writeHead(404);
      return res.end("Dashboard HTML tidak ditemukan.");
    }
    res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"});
    return fs.createReadStream(HTML).pipe(res);
  }

  if (req.url === "/api/historical") {
    const file = path.join(ROOT, "reports", "solana-historical-analysis.json");
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end("Historical report missing"); }
    res.writeHead(200, {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});
    return fs.createReadStream(file).pipe(res);
  }
  if (req.url === "/api/report") {
    if (!fs.existsSync(REPORT)) {
      res.writeHead(404, {"Content-Type":"application/json"});
      return res.end(JSON.stringify({error:"Laporan belum dibuat."}));
    }
    res.writeHead(200, {
      "Content-Type":"application/json; charset=utf-8",
      "Cache-Control":"no-store"
    });
    return fs.createReadStream(REPORT).pipe(res);
  }

  res.writeHead(404, {"Content-Type":"text/plain"});
  res.end("Not found");
});

server.listen(PORT, HOST, () => {
  console.log("Dashboard aktif.");
  console.log(`Buka browser Android: http://${HOST}:${PORT}`);
  console.log("Hentikan server dengan Ctrl+C.");
});
