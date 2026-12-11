/* global document */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const root = process.cwd();
const html = path.join(root, "docs/store-assets/marketing.html");
const output = path.join(root, "docs/store-assets");
const edge =
  process.env.EDGE_PATH ??
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

await mkdir(output, { recursive: true });

const browser = await chromium.launch({
  executablePath: edge,
  headless: true,
});

try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });

  for (const language of ["zh", "en"]) {
    for (const size of ["small", "large"]) {
      const width = size === "small" ? 440 : 1400;
      const height = size === "small" ? 280 : 560;
      await page.setViewportSize({ width, height });
      await page.goto(`${pathToFileURL(html)}?lang=${language}&size=${size}`);
      await page.evaluate(() => document.fonts.ready);
      await page.locator("#banner").screenshot({
        path: path.join(output, `${language}-${size}.png`),
      });
    }
  }
} finally {
  await browser.close();
}
