import { defineConfig } from "wxt";
import tailwindcss from "@tailwindcss/vite";
import { z } from "zod";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: () => ({
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    minimum_chrome_version: "142",
    permissions: ["sidePanel", "storage", "contextMenus", "scripting", "activeTab"],
    icons: {
      16: "icon/16.png",
      32: "icon/32.png",
      48: "icon/48.png",
      128: "icon/128.png",
    },
    optional_host_permissions: [
      ...(z.uuid().safeParse(import.meta.env.WXT_UMAMI_WEBSITE_ID).success ? ["https://gateway.umami.is/*"] : []),
      "https://*/*",
      "http://localhost/*",
      "http://127.0.0.1/*",
    ],
    action: {
      default_title: "__MSG_actionTitle__",
      default_icon: {
        16: "icon/16.png",
        32: "icon/32.png",
        48: "icon/48.png",
        128: "icon/128.png",
      },
    },
    options_ui: {
      open_in_tab: true,
    },
    commands: {
      "open-sidebar": {
        suggested_key: {
          default: "Ctrl+Shift+Y",
        },
        description: "Open the SideBuddy sidebar",
      },
    },
    web_accessible_resources: [
      {
        resources: [
          "sidepanel.html",
          "chunks/*",
          "assets/*",
          "icon/*",
          "_locales/*",
        ],
        matches: ["<all_urls>"],
      },
    ],
  }),
});

