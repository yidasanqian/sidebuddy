/* global chrome, document, window, MouseEvent */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { chromium, expect } from "@playwright/test";

const output = path.resolve("docs/store-assets");
await mkdir(output, { recursive: true });

const context = await chromium.launchPersistentContext("", {
  executablePath:
    process.env.EDGE_PATH ??
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  headless: true,
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 2,
  ignoreDefaultArgs: ["--disable-extensions"],
  args: ["--enable-unsafe-extension-debugging"],
});

try {
  const cdp = await context.browser().newBrowserCDPSession();
  const { id } = await cdp.send("Extensions.loadUnpacked", {
    path: path.resolve(".output/chrome-mv3"),
  });
  const options = await context.newPage();
  await options.goto(`chrome-extension://${id}/options.html`);

  for (const language of ["zh", "en"]) {
    await options.evaluate(async (language) => {
      await chrome.storage.local.set({
        settings: {
          language: language === "zh" ? "zh-CN" : "en",
          theme: "light",
          floatingBallEnabled: true,
          selectionToolbarEnabled: true,
          sidePanelFollowTab: true,
          maxPageChars: 20000,
          activeProfileId: null,
          activeModel: null,
          reasoning: "provider-default",
        },
      });
    }, language);
    await options.reload();
    await expect(options.getByRole("heading", {
      name: language === "zh" ? "SideBuddy 设置" : "SideBuddy settings",
      exact: true,
    })).toBeVisible();
    await options.evaluate(() => {
      document.documentElement.style.zoom = "0.8";
    });
    await options.screenshot({
      path: path.join(output, `${language}-settings-1280x800.png`),
      scale: "css",
    });

    const text = language === "zh"
      ? {
          title: "让 AI 跟上你的阅读节奏",
          intro: "在浏览器中阅读、思考和写作，把当前需要的内容交给自己的 AI。",
          selected: "选中网页上的一段文字，就能提问、翻译、总结、改写或解释。保留阅读的位置，让想法顺着上下文继续。",
          heading: "选择适合自己的模型",
          body: "在 SideBuddy 设置中添加模型服务商和 API Key。开启页面上下文后，你可以围绕当前网页提问，或把对话放到独立窗口中继续。",
        }
      : {
          title: "Keep your reading in flow",
          intro: "Read, think and write in your browser with the AI provider you choose.",
          selected: "Select a passage to ask a question, translate, summarize, rewrite or explain. Stay with the page while you explore an idea.",
          heading: "Choose the model that works for you",
          body: "Add a provider and your own API key in SideBuddy settings. Enable page context to ask about the current page, or continue your conversation in a separate window.",
        };
    const page = await context.newPage();
    await page.route("https://sidebuddy.example/guide", (route) => route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><title>SideBuddy guide</title><style>
        *{box-sizing:border-box}body{margin:0;background:#fcfdfc;color:#203e31;font-family:"Segoe UI","Microsoft YaHei",sans-serif}
        header{height:84px;border-bottom:1px solid #dfebe3;padding:26px 72px;font-size:20px;font-weight:600;color:#168552}
        article{width:780px;margin:64px auto}h1{font-size:44px;line-height:1.2;letter-spacing:-1.3px;margin:0 0 22px}
        p{font-size:22px;line-height:1.7;margin:0 0 40px}#passage{margin-top:72px}h2{font-size:26px;margin-top:44px}
        .intro{color:#60806b;font-size:21px}.note{color:#7a9282;font-size:14px;margin-top:58px}
      </style></head><body><header>SideBuddy guide</header><article>
        <h1>${text.title}</h1><p class="intro">${text.intro}</p><p id="passage">${text.selected}</p>
        <h2>${text.heading}</h2><p>${text.body}</p><p class="note">${language === "zh" ? "演示文章 · 实际扩展界面" : "Example article · Actual extension interface"}</p>
      </article></body></html>`,
    }));
    await page.goto("https://sidebuddy.example/guide");
    await expect(page.locator("sidebuddy-ui")).toHaveCount(1);
    await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector("#passage"));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    });
    const toolbar = page.locator("[data-sidebuddy-toolbar]");
    await expect(toolbar).toBeVisible();
    await expect(toolbar.getByRole("button", {
      name: language === "zh" ? "提问" : "Ask",
      exact: true,
    })).toBeVisible();
    await page.screenshot({
      path: path.join(output, `${language}-selection-1280x800.png`),
      scale: "css",
    });
    await page.screenshot({
      path: path.join(output, `${language}-selection-detail.png`),
      clip: { x: 230, y: 130, width: 820, height: 600 },
    });
    await page.close();
  }
} finally {
  await context.close();
}
