import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const forbidden = [
  "GOOGLE_PRIVATE_KEY",
  "BEGIN PRIVATE KEY",
  "BEGIN RSA PRIVATE KEY",
  "GOOGLE_SERVICE_ACCOUNT_EMAIL",
  "ya29.",
];

function walk(dir, files = []) {
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

function scan(dir) {
  const hits = [];
  for (const file of walk(dir)) {
    if (!/\.(js|css|html|map|ts|tsx|json)$/.test(file)) continue;
    const text = readFileSync(file, "utf8");
    for (const needle of forbidden) {
      if (text.includes(needle)) hits.push(`${file}: ${needle}`);
    }
  }
  return hits;
}

const srcHits = scan(path.join(root, "src"));
if (srcHits.length > 0) {
  console.error("Frontend source contains forbidden secret markers:");
  for (const hit of srcHits) console.error(`- ${hit}`);
  process.exit(1);
}

const distDir = path.join(root, "dist");
if (!existsSync(distDir)) {
  const build = spawnSync("npm", ["run", "build"], { cwd: root, stdio: "inherit", shell: true });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const distHits = scan(distDir);
if (distHits.length > 0) {
  console.error("Frontend bundle contains forbidden secret markers:");
  for (const hit of distHits) console.error(`- ${hit}`);
  process.exit(1);
}

console.log("Frontend source and bundle contain no Google credential markers.");
