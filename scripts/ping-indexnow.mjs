import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

const key = (process.env.INDEXNOW_KEY || "").trim();
if (!key) {
  console.log("Set INDEXNOW_KEY env var (and host <key>.txt at site root) to submit URLs to IndexNow (Bing + ChatGPT Search).");
  process.exit(0);
}

const sitemapPath = path.join(DIST, "sitemap.xml");
if (!fs.existsSync(sitemapPath)) {
  console.error("dist/sitemap.xml not found. Run `node scripts/build.mjs` first.");
  process.exit(1);
}

const xml = fs.readFileSync(sitemapPath, "utf8");
const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]);
if (!urls.length) process.exit(0);

const host = new URL(urls[0]).host;
const keyLocation = `${new URL(urls[0]).origin}/${key}.txt`;

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key, keyLocation, urlList: urls })
});
console.log(`[IndexNow] Submitted ${urls.length} URLs for ${host} -> HTTP ${res.status}`);
