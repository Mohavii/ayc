// Local preview of public/ with the same short URLs as the live site:
// /a-propos serves a-propos.html. Run: node scripts/dev-server.js
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "public");
const PORT = Number(process.env.PORT) || 5173;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp4": "video/mp4",
};

const isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile();

function resolve(pathname) {
  const base = path.join(ROOT, pathname);
  if (base !== ROOT && !base.startsWith(ROOT + path.sep)) return null;
  const candidates = pathname.endsWith("/")
    ? [path.join(base, "index.html")]
    : [base, base + ".html", path.join(base, "index.html")];
  return candidates.find(isFile) || null;
}

http.createServer((req, res) => {
  const [rawPath, query] = req.url.split("?");
  let pathname;
  try { pathname = decodeURIComponent(rawPath); } catch { pathname = "\0"; }
  let file = pathname.includes("\0") ? null : resolve(pathname);

  // Folder pages need the trailing slash for their relative links to work.
  if (file && !pathname.endsWith("/") && file === path.join(ROOT, pathname, "index.html")) {
    const location = "/" + rawPath.replace(/^\/+/, "") + "/" + (query ? "?" + query : "");
    res.writeHead(301, { Location: location });
    return res.end();
  }

  const status = file ? 200 : 404;
  file = file || path.join(ROOT, "404.html");
  res.writeHead(status, {
    "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-cache",
  });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file).on("error", () => res.destroy()).pipe(res);
}).listen(PORT, "127.0.0.1", () => console.log(`http://127.0.0.1:${PORT}`));
