import { execFileSync } from "node:child_process";
import console from "node:console";
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { z } from "zod";

const root = fileURLToPath(new URL("../", import.meta.url));
process.chdir(root);
// Explicitly override Vite's .env.local so local and CI release builds use the same input.
const websiteId = process.env.WXT_UMAMI_WEBSITE_ID || "disabled";
if (websiteId !== "disabled" && !z.uuid().safeParse(websiteId).success) {
  throw new Error("WXT_UMAMI_WEBSITE_ID must be a valid UUID or disabled.");
}
const wxtPackage = JSON.parse(await readFile("node_modules/wxt/package.json", "utf8"));
const wxtBin = typeof wxtPackage.bin === "string" ? wxtPackage.bin : wxtPackage.bin.wxt;
execFileSync(process.execPath, [path.resolve("node_modules/wxt", wxtBin), "zip"], {
  stdio: "inherit",
  env: { ...process.env, WXT_UMAMI_WEBSITE_ID: websiteId },
});

const pkg = JSON.parse(await readFile("package.json", "utf8"));
const manifest = JSON.parse(await readFile(".output/chrome-mv3/manifest.json", "utf8"));
if (manifest.manifest_version !== 3 || manifest.version !== pkg.version) {
  throw new Error("Release manifest must be MV3 and match package.json version.");
}
const telemetryConfigured = manifest.optional_host_permissions.includes("https://gateway.umami.is/*");
if (telemetryConfigured !== (websiteId !== "disabled")) {
  throw new Error("Release telemetry configuration differs from the requested build input.");
}
for (const permission of ["sidePanel", "storage", "contextMenus", "scripting", "activeTab"]) {
  if (!manifest.permissions.includes(permission)) throw new Error(`Missing permission: ${permission}`);
}
const files = await readdir(".output/chrome-mv3", { recursive: true });
for (const file of files) {
  if (/(^|[/\\])(\.env[^/\\]*|node_modules|tests?|.*\.(pem|key|map))($|[/\\])/i.test(file)) {
    throw new Error(`Unexpected release file: ${file}`);
  }
}

const output = ".output/edge-submission";
await mkdir(`${output}/site`, { recursive: true });
const zip = await readFile(`.output/${pkg.name}-${pkg.version}-chrome.zip`);
await writeFile(`${output}/extension.zip`, zip);
await writeFile(`${output}/SHA256SUMS.txt`, `${createHash("sha256").update(zip).digest("hex")}  extension.zip\n`);
for (const file of ["store-listing.md", "certification-notes.md", "edge-release.md"]) {
  await cp(`docs/${file}`, `${output}/${file}`);
}
await cp("public/icon/128.png", `${output}/store-logo.png`);
const policy = await readFile("docs/privacy.md", "utf8");
const html = renderToStaticMarkup(createElement(Markdown, { remarkPlugins: [remarkGfm] }, policy));
await writeFile(`${output}/site/privacy.html`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SideBuddy Privacy Policy</title><style>
body{font:16px/1.65 system-ui,sans-serif;max-width:880px;margin:48px auto;padding:0 24px;color:#202620}
h1,h2,h3{line-height:1.25}a{color:#11643f}table{border-collapse:collapse;width:100%;display:block;overflow:auto}
th,td{border:1px solid #cdd5cd;padding:8px 12px;text-align:left}code{overflow-wrap:anywhere}
</style></head><body><main>${html}</main></body></html>\n`);
await writeFile(`${output}/release.json`, `${JSON.stringify({
  version: pkg.version,
  manifest,
  telemetryConfigured,
}, null, 2)}\n`);
console.log(`Edge submission prepared: ${path.resolve(output)}`);
